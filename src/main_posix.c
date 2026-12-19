/* ---------------------------------------------------------------------------
 * main_posix.c —— Linux / macOS 的入口与控制台主循环。
 *
 * 与 src/main.c（Windows）的对应关系：
 *   GetStdHandle / SetConsoleMode      ->  plat_console_init（termios 原始模式）
 *   GetConsoleScreenBufferInfo         ->  plat_console_size（TIOCGWINSZ）
 *   WINDOW_BUFFER_SIZE_EVENT           ->  SIGWINCH（由 term_input_posix.c 转成事件）
 *   WaitForSingleObject+ReadConsoleInputW -> plat_console_read（poll + 转义序列解析）
 *   WriteConsoleA                      ->  write(STDOUT_FILENO)
 *   SetConsoleCtrlHandler              ->  SIGTERM/SIGHUP + atexit 恢复 termios
 *
 * 全局状态、toast、dump 函数在 src/globals.c，两边共用。
 * ------------------------------------------------------------------------- */
#include "common.h"
#include "cli.h"
#include "platform.h"
#include "types.h"
#include "screen.h"
#include "utf8.h"
#include "vt.h"
#include "config.h"
#include "pane.h"
#include "render.h"
#include "session.h"
#include "input.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include "split.h"

#include <signal.h>
#include <unistd.h>

extern int g_dump_enabled;      /* 定义在 src/globals.c */

void host_write(const char *s, int len) {
    int off = 0;
    while (off < len) {
        ssize_t w = write(STDOUT_FILENO, s + off, (size_t)(len - off));
        if (w <= 0) break;
        off += (int)w;
    }
}

static void host_printf(const char *fmt, ...) {
    char buf[4096];
    va_list args;
    va_start(args, fmt);
    int len = vsnprintf(buf, sizeof(buf), fmt, args);
    va_end(args);
    if (len > 0) {
        if (len >= (int)sizeof(buf)) len = (int)sizeof(buf) - 1;
        host_write(buf, len);
    }
}

static void handle_resize(void) {
    int nc = 0, nt = 0;
    if (plat_console_size(&nc, &nt) != 0) return;
    if (nc < 4) nc = 4;
    if (nt < 2) nt = 2;
    int nr = nt - 1;
    if (nc == g_mux.host_cols && nt == g_mux.total_host_rows) return;

    EnterCriticalSection(&g_mux.cs);
    g_mux.host_cols = nc; g_mux.total_host_rows = nt; g_mux.host_rows = nr;
    int pane_cols = nc;
    int split_now = split_is_split();
    for (int i = 0; i < g_mux.pane_count; i++) if (g_mux.panes[i].active) {
        if (!split_now) {
            screen_resize(&g_mux.panes[i].screen, pane_cols, nr);
            if (g_mux.panes[i].scroll_offset > g_mux.panes[i].screen.hist_lines)
                g_mux.panes[i].scroll_offset = g_mux.panes[i].screen.hist_lines;
        }
        g_mux.panes[i].screen.detect_count = 0;
    }
    LeaveCriticalSection(&g_mux.cs);

    /* 分屏下各 pane 的尺寸由分屏矩形决定（渲染帧里的 pane_resize_to 会统一调整）；
     * 非分屏 pane 直接按整屏尺寸通知 pty。 */
    for (int i = 0; i < g_mux.pane_count; i++) if (g_mux.panes[i].active) {
        if (!split_now && g_mux.panes[i].process != NULL_HANDLE &&
            (g_mux.panes[i].conpty_cols != pane_cols || g_mux.panes[i].conpty_rows != nr)) {
            plat_proc_resize(g_mux.panes[i].process, g_mux.panes[i].pipe_in,
                             g_mux.panes[i].pipe_out, pane_cols, nr);
            g_mux.panes[i].conpty_cols = pane_cols;
            g_mux.panes[i].conpty_rows = nr;
        }
    }
    g_mux.needs_redraw = 1;
}

/* 移植期调试开关：TERMUX_PORT_DEBUG=<文件> 时，把每条 INPUT_RECORD 和当时
 * 的 prefix_mode 追加写进去。键盘链路出问题时（「按键没反应」）这是唯一能
 * 区分「字节没翻译对」还是「引擎没接住」的手段，所以留在代码里。 */
static FILE *g_port_dbg = NULL;
static void port_dbg(const char *fmt, ...) {
    if (!g_port_dbg) {
        const char *f = getenv("TERMUX_PORT_DEBUG");
        if (!f || !*f) return;
        g_port_dbg = fopen(f, "a");
        if (!g_port_dbg) return;
    }
    va_list ap; va_start(ap, fmt);
    vfprintf(g_port_dbg, fmt, ap);
    va_end(ap);
    fflush(g_port_dbg);
}

/* SIGUSR1 的落盘请求：handler 只置这个标志，handle_input 每轮代为执行
 * （详见 on_usr1_signal 上方注释）。放在这里是为了在使用点之前声明。 */
static volatile sig_atomic_t g_sig_flush = 0;

static void handle_input(void) {
    INPUT_RECORD rec[128];
    ULONGLONG last_render = 0;
    while (g_mux.running) {
        int wait_ms = g_mux.needs_redraw ? 8 : 25;
        int cnt = plat_console_read(rec, 128, wait_ms);
        int has_input = cnt > 0;
        for (int i = 0; i < cnt; i++) {
            if (rec[i].EventType == KEY_EVENT) {
                port_dbg("KEY vk=0x%02X ctrl=0x%08lX uc=U+%04X down=%d prefix=%d\n",
                         (unsigned)rec[i].Event.KeyEvent.wVirtualKeyCode,
                         (unsigned long)rec[i].Event.KeyEvent.dwControlKeyState,
                         (unsigned)(rec[i].Event.KeyEvent.uChar.UnicodeChar & 0xFFFF),
                         (int)rec[i].Event.KeyEvent.bKeyDown, g_mux.prefix_mode);
                handle_key(&rec[i].Event.KeyEvent);
                port_dbg("    after: prefix=%d redraw=%d panes=%d\n",
                         g_mux.prefix_mode, g_mux.needs_redraw, g_mux.pane_count);
            } else if (rec[i].EventType == MOUSE_EVENT) handle_mouse(&rec[i].Event.MouseEvent);
            else if (rec[i].EventType == WINDOW_BUFFER_SIZE_EVENT) handle_resize();
        }

        /* SIGUSR1 落盘：handler 只置位，这里（主循环、非信号上下文）执行。
         * 先清标志再处理 —— 处理期间再来一次信号，下一轮照样能扫到，不丢。 */
        if (g_sig_flush) {
            g_sig_flush = 0;
            session_flush_now(0);
        }

        /* toast 到期自动消失。 */
        if (g_toast_until && GetTickCount64() >= g_toast_until) {
            g_toast_until = 0;
            g_toast_msg[0] = 0;
            g_mux.needs_redraw = 1;
        }

        /* 各 hover 预览的计时（与 Windows 侧一致）。 */
        if (g_hover_preview_pane >= 0 && !g_hover_preview_active &&
            GetTickCount64() - g_hover_preview_start >= 1500) {
            g_hover_preview_active = 1; g_mux.needs_redraw = 1;
        }
        if (g_hover_chooser_idx >= 0 && !g_hover_chooser_active &&
            GetTickCount64() - g_hover_chooser_start >= 1000) {
            g_hover_chooser_active = 1; g_mux.needs_redraw = 1;
        }
        if (g_hover_settings_name_idx >= 0 && !g_hover_settings_name_active &&
            GetTickCount64() - g_hover_settings_name_start >= 1000) {
            g_hover_settings_name_active = 1; g_mux.needs_redraw = 1;
        }
        if (g_hover_settings_cmd_idx >= 0 && !g_hover_settings_cmd_active &&
            GetTickCount64() - g_hover_settings_cmd_start >= 1000) {
            g_hover_settings_cmd_active = 1; g_mux.needs_redraw = 1;
        }

        reap_dead_panes();
        /* v2.4.0：与 Windows 侧（main.c）对齐 —— 挂起的会话快照在「输出静默 150ms」
         * 之后由主循环统一落地。POSIX 这边原来漏了这一句：session_restore() 只把块
         * 挂到 sess_pend 上就返回，没有任何调用点再碰它，于是 Linux/macOS 上恢复的
         * 历史永远不落屏（Windows 上 main.c 每轮都问 session_pump_due，所以只有
         * POSIX 栽）。macOS CI 之前是绿的，只因 runner 没装 libvterm-dev、T 组判据
         * 全被 SKIP；装上就会红。 */
        session_pump_due();
        if (g_mux.active_pane < 0 || !g_mux.panes[g_mux.active_pane].active) {
            int f = -1;
            for (int i = 0; i < g_mux.pane_count; i++) if (g_mux.panes[i].active) { f = i; break; }
            if (f >= 0) g_mux.active_pane = f; else { g_mux.running = 0; break; }
        }
        if (g_mux.needs_redraw) {
            ULONGLONG now = GetTickCount64();
            if (has_input || (now - last_render >= 12)) {
                /* 搜索开着时新到的终端输出要先重算匹配再画（每帧最多一次）。 */
                search_refresh_live();
                port_dbg("RENDER 开始 needs_redraw=%d has_input=%d now=%llu\n",
                         g_mux.needs_redraw, has_input, (unsigned long long)now);
                render_screen();
                port_dbg("RENDER 结束 needs_redraw=%d\n", g_mux.needs_redraw);
                last_render = now;
            }
        }
    }
}

/* 被信号打断时也要把 termios 和备用屏还原，否则用户的 shell 会留在原始模式里
 * （不回显、不换行），看起来像「终端坏了」。 */
static void restore_console(void) {
    static int done = 0;
    if (done) return;
    done = 1;
    host_write("\x1b[?1003l\x1b[?1006l\x1b[?1049l\x1b[?25h\x1b[0m", 33);
    plat_console_shutdown();
}

/* 信号里只置位（async-signal-safe）；真正的落盘在主循环里做（handle_input 每
 * 8~25ms 轮询一次 g_sig_flush）。旧实现在 handler 里直接 session_flush_now()：
 * malloc/fopen 不是 async-signal-safe —— 信号若恰好打断主循环持有的 malloc 锁，
 * handler 里再 malloc 就永久死锁；SIGUSR1 又是暴露给用户的功能，这个窗口不是
 * 纯理论（旧注释自认「有意的取舍」，这里改掉）。口径不变：
 *   SIGUSR1   → 存一份、进程继续跑（T9 判据等 3 秒，轮询 25ms 绰绰有余）；
 *   SIGTERM/SIGHUP → running=0，主循环退出后 main 里那句 session_save() 落盘，
 *     仍是「一次写盘」（没人置过 g_sess_exit_flush，session_save 不会被跳过）。 */

static void on_term_signal(int sig) {
    (void)sig;
    InterlockedExchange(&g_mux.running, 0);   /* 原子置位即可，别在 handler 里碰文件 */
}

/* SIGUSR1 = 「立刻存一份，但别退出」（POSIX 专有：Windows 没有信号，那边由
 * ctrl_handler 走同一支 session_flush_now）。落盘动作本身由主循环代做。 */
static void on_usr1_signal(int sig) {
    (void)sig;
    g_sig_flush = 1;
}

int main(int argc, char **argv) {
    if (argc > 1) return cli_run(argc, argv);
    memset(&g_mux, 0, sizeof(g_mux));
    InitializeCriticalSection(&g_mux.cs);

    if (plat_console_init(1) != 0) {
        fprintf(stderr, "termux: 需要在终端里运行（stdin/stdout 都得是 tty）\n");
        DeleteCriticalSection(&g_mux.cs);
        return 1;
    }
    atexit(restore_console);

    int cols = 0, trows = 0;
    if (plat_console_size(&cols, &trows) != 0 || cols <= 0 || trows <= 0) {
        fprintf(stderr, "termux: 取不到终端尺寸\n");
        restore_console();
        DeleteCriticalSection(&g_mux.cs);
        return 1;
    }
    g_mux.host_cols = cols < 4 ? 4 : cols;
    g_mux.total_host_rows = trows < 2 ? 2 : trows;
    g_mux.host_rows = g_mux.total_host_rows - 1;

    g_dump_enabled = getenv("TERMUX_DUMP") != NULL;

    struct sigaction sa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = on_term_signal;
    struct sigaction sa2;
    memset(&sa2, 0, sizeof(sa2));
    sa2.sa_handler = on_usr1_signal;
    sa2.sa_flags = SA_RESTART;               /* 别把正阻塞着的读打断成「有输入」 */
    sigaction(SIGTERM, &sa, NULL);
    sigaction(SIGHUP, &sa, NULL);
    sigaction(SIGUSR1, &sa2, NULL);          /* 手动存盘，不退出 */
    /* SIGINT 不拦：原始模式下 Ctrl+C 是 0x03 字节，要原样转发给前台 shell。 */
    signal(SIGPIPE, SIG_IGN);

    load_config();

    /* 备用屏 + 鼠标追踪（1003 = 任何移动都报，1006 = SGR 扩展坐标）。
     * 关掉括号粘贴：引擎不处理 200~/201~，让它当普通文本进来更省心。 */
    if (g_mouse_enabled)
        host_printf("\x1b[?1049h\x1b[?2004l\x1b[?1003h\x1b[?1006h\x1b[2J\x1b[H\x1b[?25l");
    else
        host_printf("\x1b[?1049h\x1b[?2004l\x1b[2J\x1b[H\x1b[?25l");

    g_mux.running = 1;
    split_reset();
    /* v2.4.1：session = on 时先问一句「上次第一块窗格用的是哪条命令」——tab 0 的第一片
     * 叶子就是这里建的这一块，等 session_restore() 再想换 shell 已经来不及（进程早起了）。
     * 问不到、或那条命令起不来 ⇒ 照旧走 create_pane()。 */
    WCHAR first_shell[256] = { 0 };
    int first = -1, first_cols = 0, first_rows = 0;
    /* v2.4.3：不能等首帧才把首叶子从整屏缩成分屏，否则 shell 已用错误宽度初始化。 */
    session_probe_first_size(&first_cols, &first_rows);
    if (session_probe_first_shell(first_shell, (int)(sizeof(first_shell) / sizeof(first_shell[0]))))
        first = create_pane_shell_sized(first_shell, first_cols, first_rows);
    if (first < 0) first = create_pane_sized(first_cols, first_rows);
    if (first < 0) {
        host_printf("\x1b[31m启动失败：无法创建窗格（检查 $SHELL 是否可执行）\x1b[0m\r\n");
        Sleep(3000);
        restore_console();
        DeleteCriticalSection(&g_mux.cs);
        return 1;
    }
    split_init_tab(first);
    g_mux.active_pane = first;
    if (g_default_startup == 1) g_mux.help_mode = 1;
    /* v2.3.0：`session = on` 时把上次退出前存的历史 + 布局读回来（默认 off ⇒ 直接返回）。
     * 放在首帧之前：恢复是「先建结构再灌文本」，一屏就绪比先闪一下空终端再补内容好。 */
    session_restore();
    g_mux.needs_redraw = 1;
    render_screen();
    handle_input();
    /* 退出钩子只在「最后一个窗格关掉」时到得了这里；SIGKILL / 断线（SIGHUP 已被吞）
     * 到不了 —— 所以这不是常驻进程，只是存盘恢复（与用户定好的口径一致）。 */
    session_save();
    for (int i = 0; i < g_mux.pane_count; i++) close_pane(i);

    restore_console();
    render_cleanup();
    DeleteCriticalSection(&g_mux.cs);
    printf("Bye!\n");
    return 0;
}
