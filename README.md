# super-termux

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

终端复用器（Terminal Multiplexer）—— 模块化 C 架构，单文件可执行。
在一个终端窗口里管理多个 shell 会话，像 tmux 一样分标签页、分屏、搜历史。

当前版本：**v2.5.2**（正式支持 Windows / Linux / macOS 三个系统）

## 非交互式命令行

无参数启动终端。以下查询不需要 TTY，不读写用户配置或会话；按平台替换可执行文件名即可。

```sh
./termux-linux --help          # -h
./termux-linux --version       # -V
./termux-linux --list-keys     # 动作名 + Tab + 首选默认快捷键（未绑定为空）
./termux-linux --list-keys --labels  # 第三列追加 UTF-8 中文说明
./termux-linux --list-themes   # 每行一个内置名称
./termux-linux --export-theme nord > nord.ini
```

导出包含 `[general]` 的主题名和 `[theme]` 的 16 个 UI 颜色。请按需合并，不要直接覆盖已有配置；显式颜色优先于切换后的内置主题。参数错误返回 2，提示写入 stderr。用 `make cli-posix` 单独运行回归测试。

## 离线终端配置器

`tools/configurator` 是可选的独立网页，不参与原生程序编译。可切换主题与强调色、调整行为和前缀键，按中文、动作名或快捷键搜索默认动作。终端预览是模拟输出，不会启动进程；切换预览系统不会修改配置。

- **已有配置**：导入可信的 UTF-8 无 BOM `termux.ini`（文件最大 1 MiB），或粘贴文本。仅在本地内存处理，刷新前请导出。导入后只更新实际改动的键，重复键以最后出现的位置为准，缺少的键追加在文件末尾的新段内。菜单、注释、自定义绑定和未知字段保留；已有 `[theme]` 显式颜色优先于主题。
- **检查变更**：在「查看配置 → 修改对照」检查改动，可撤销或重置到导入时的状态。无法预览的已知值会提示；自定义动作绑定仅保留，不参与默认键位表显示。修改对照只列出可编辑字段，不是完整的 INI 校验器。
- **导出**：请先备份原文件。未导入时仅生成配置片段，不包含菜单与自定义键位；已导入时请检查完整文件，特别是 `[menu]` 中的启动命令。

```sh
cd tools/configurator
npm ci
npx tsc --noEmit
npx tsx config.test.ts
npm run build
# 用浏览器打开 dist/index.html，可独立离线使用
```

内置数据来自同版本原生 CLI。原生程序更新后，可在该目录运行 `python3 sync.py ../../termux-linux` 刷新；新增主题时需同时维护 `src/App.tsx` 中的显示名与排序。

## 窗格配色编辑器

`tools/palette-editor/index.html` 是可选的单文件离线网页，不参与原生程序编译，也不需要 `npm`——浏览器直接打开即可。它只管 `termux.ini` 的 `[theme]` 段里那 20 个 `pane_*` 键（ANSI 0–15、前景/背景、滚动条滑块/轨道），实时预览改动并导出可合并的 INI 片段。

- **预设**：11 套方案，含原生全部 8 套窗格方案（Campbell、One Half Light/Dark、Solarized Light/Dark、GitHub Light、Dracula、Nord），另有 Tokyo Night、One Dark、Gruvbox Dark 三套扩展。每套 18 个颜色与 `src/theme.c` 的 `g_pane_schemes` 逐项一致（滚动条派生规则也相同：滑块取亮黑、轨道取背景）。
- **导入**：只读 `[theme]` 段的 `pane_*` 行，6 位 hex 可带 `#` 与行尾注释，与原生 `parse_hex6` 同一套语法；缺少的键保持当前值。文件最大 1 MiB、必须是 UTF-8，全部在本地内存处理。
- **导出**：生成 `[theme]` 片段下载为 `super-termux-palette.ini`，请先备份 `termux.ini` 再把片段合并进已有 `[theme]`，不要整段覆盖。编辑器还给出前景/背景的 WCAG 对比度（普通文本 AA ≥ 4.5、AAA ≥ 7），并支持撤销/重做。
- **边界**：预览是模拟输出，不会启动进程；改动只影响窗格默认色、索引色与滚动条，不改变标签栏配色或程序自行输出的真彩色。改完回到 super-termux 按 `Ctrl+B` 再按 `r` 热重载。

## 平台支持

| 系统 | 后端 | 产物 | 状态 |
|---|---|---|---|
| Windows 10 1809+ | ConPTY + `CreateProcessW` | `termux.exe` | ✅ CI 每次构建 |
| Linux (glibc) | `forkpty` + termios raw | `termux-linux` | ✅ CI 每次构建 |
| macOS (Apple silicon / Intel) | `forkpty`（libSystem） | `termux-macos` | ✅ CI 每次构建 |

三个系统共用同一份引擎代码（screen / render / input / split / vt / theme / config …），
只有平台相关的部分抽在平台层：

```
Windows : src/main.c + src/platform_win.c + src/conpty_loader.c
POSIX   : src/main_posix.c + src/platform_posix.c + src/term_input_posix.c
接口    : include/platform.h
```

后端映射：ConPTY ↔ `forkpty`；`ResizePseudoConsole` ↔ `TIOCSWINSZ`；
`WriteConsoleA` ↔ `write(1)`；`ReadConsoleInputW` ↔ termios raw 自解析；
`GetConsoleScreenBufferInfo` ↔ `TIOCGWINSZ`；`WINDOW_BUFFER_SIZE_EVENT` ← `SIGWINCH`；
剪贴板 ↔ OSC 52 + `pbcopy` / `wl-copy` / `xclip`。

> ⚠️ **警告 / 注意事项**：
> 控制台终端**必须配置使用等宽字体**（Monospace Font，例如 *Cascadia Code*、*Consolas*、*JetBrains Mono*、*Fira Code* 等）。
> 使用非等宽字体会导致字符宽度计算偏差、边框排版错位及界面渲染故障。

## 特性

- **多标签页**：每个标签一个独立的 cmd / PowerShell 会话（ConPTY 后端，需 Win10 1809+）
- **GitHub-Dark 风格 UI**：真彩色（24bit）渲染，中文界面
- **标签页染色**：8 色调色板，右键标签 → 改颜色 / 改标题，或 `Ctrl+B t` 轮换
- **鼠标支持**：点击/中键/右键标签操作、滚轮滚动、hover 高亮
- **滚动历史**：10000 行环形滚动缓冲，PgUp/PgDn/滚轮查看
- **Alt 屏幕支持**：nano / vim 等全屏编辑器正常使用，退出后历史完整保留
- **内置帮助**：点击左上角 `termux` 徽标查看
- **分层命令面板**：仅通过 `Ctrl+B :` 打开（同时兼容中文全角冒号 `：`）；普通终端直接进入“操作命令面板”，设置页直接进入“设置命令面板”。每次最多显示 9 个结果，当前窗口始终重新编号为 `1`～`9`（序号用普通文字色，不上色块）；滚轮直接滚动结果列表，选中项跟着页面等量平移、在窗口中的相对位置不变；Tab 在搜索输入框与结果选择框之间切换，输入焦点下数字会继续搜索，结果焦点下数字选择当前可见项。操作面板支持新建终端（子面板内可按名称/命令搜索）、自定义命令行、标题/颜色、历史搜索、panel 切换（按编号或标题）、复制模式、分屏（左右/上下切分、切换窗格、全屏缩放、关闭窗格）、热重载、打开图形化设置、独立 About panel、关闭当前 panel、退出整个 termux，并可切换到设置命令面板；设置面板包含打开操作命令面板、默认启动项、打开 `.ini`、添加 panel 条目（预设/自定义后继续编辑）与菜单项设置。菜单项设置子面板只管理已有条目：Enter 编辑、`Ctrl+↑/↓` 调整位置（搜索期间禁用）、无查询时结果焦点下 `X` 删除；搜索输入焦点下 `U/D` 仍是普通查询字符，有查询时使用 `Ctrl+X` 删除；添加 panel 仍从设置面板的独立入口执行。Esc 返回子面板时会恢复父面板的选择、滚动位置和查询上下文。
- **可配置的键位**：前缀键（默认 `Ctrl+B`）与每个动作的按键都能在 `termux.ini` 的 `[keys]` 段里改，每个动作还能单独设为「不带前缀的直接键」（`noprefix`，设置页键位表里按 `P` 或点 `[前缀]/[直接]` 列切换）；帮助页显示的快捷键跟着配置实时变化
- **右上角状态徽章**：搜索输入框与复制/搜索状态全部收在右上角，不再占用任何一整行终端内容；复制模式与历史搜索都折叠成右上角一枚小徽章（`[复制模式 行选区]` / `[搜索 "err" 3/12]`），鼠标悬停时才向左展开完整操作提示，不再长期占据一整行
- **配色主题**：内置 `github-dark` / `one-dark` / `nord` / `gruvbox-dark` / `dracula`，也可在 `[theme]` 段按语义角色单独覆盖任意一种颜色；`Ctrl+B` → 设置命令面板 → 切换配色主题 可即时轮换
- **行为开关**：`scrollback` 滚动行数、`mouse` 鼠标开关、`copy_on_select` 拖选自动复制、`confirm_on_exit` 退出二次确认、`confirm_on_close` 关闭窗格/标签二次确认、`session` 退出存盘 / 启动恢复
- **退出存盘 / 启动恢复**（`session = on`，v2.3.2 起默认开，`off` 可关）：退出时把每个窗格【已经滚出屏幕的历史 + 当前可见内容】连同标签页与分屏布局（往哪边切、各占几成、当时聚焦在哪一格）写进 `termux.session`（与 `termux.ini` 同目录），下次启动原样读回，并在每段历史前面标一行「── 上次会话的历史 ──」。存的是**带 ANSI 的原文**（v2.3.1）：`ls` 的目录色、报错的红、下划线、真彩进度条都会跟着回来，换主题时索引色仍跟着主题走。**点窗口的 X、注销、关机也会存**（v2.3.1：这几条路以前一次盘都不落）；POSIX 上还能 `kill -USR1 <pid>` 立刻存一份而不退出。**这不是把进程挂在后台**：正在跑的 shell / vim / ssh 不会活过退出，恢复出来的是当时的屏幕文本（真正的「关掉窗口进程不死」需要宿主与后台 worker 之间的通道，另开版本做）。**快照放在哪**（v2.3.2）：写永远写在 exe 同目录的 `termux.session`（写不动则退到 `~/.termux.session`），读则是「exe 目录里所有 `*.session` + 主目录那份」一起比修改时间取最新的 —— 换了 exe 文件名（`termux-2.3.1-windows-x64.exe` 这种）不至于读不到上一次那份。**这次没读回来时会打一行说明**（v2.3.2）：「没有可读的快照」与「有快照但读不认」以前都是静悄悄，和「功能没开」长成同一个样子。存的是**逻辑行**（软换行折下去的续行先并回一行），所以换一台宽度不同的终端再读也不会出现半行或半个汉字；每个窗格上限 4000 行 / 单行 8000 字节 / 整个文件 6 MB，超了就舍旧留新。**每块窗格当时跑的是哪个程序也一起存**（v2.4.1）：`P` 记录里带上启动命令行，恢复时按它重建 —— PowerShell 的窗格回来还是 PowerShell，分屏新建的窗格也继承当前窗格的命令。
- **每个菜单项可配启动默认颜色**：菜单项详情页（以及命令面板的 panel 编辑器）多了一条颜色选择条，`←/→`、数字 `0-8` 或鼠标点选即可指定这一项新建标签页时的颜色，写回 `termux.ini` 的 `color=` 字段
- **图形化设置页**：`Ctrl+B s` 打开，侧栏含「启动 / 条目管理 / 外观·主题 / 键位 / 行为 / 窗格配色」六类；「启动」页只用来选**默认启动项**（表是只读的，`Enter/E/M/数字键` 带去条目管理页，双击直接进该条详细配置），增删改与排序（`[+] 新建条目`、`[P] 预设库`、每行 `[↑][↓][改][删]`、`Ctrl+↑/↓` 调序、`X` 删除）都在**「条目管理」子页**里；主题可即时预览切换、语义色可改十六进制、键位支持**按键录制**，改完即时写回 `termux.ini`。窗口再小也不缺内容：矮终端下每页可上下滚动（**滚轮**或 `↑/↓`，提示行标出行窗口），窄终端下表格按虚拟画布排版、**Shift+滚轮横向滚动**看被挤掉的名称/命令行（聚焦行会自动滚进视口），其余装不下的文字截断为 `...` 并**鼠标悬停浮出完整内容**；改颜色时弹出**居中的十六进制编辑浮层**（色块 + 完整 6 位），任何宽度都不被裁
- **诊断日志**：`TERMUX_DUMP=1` 时输出原始 ConPTY 流 / 渲染输出 / 鼠标事件

## 快捷键

| 快捷键 | 功能 |
|---|---|
| `Ctrl+B :` | 打开命令面板 (Command Palette) |
| `Ctrl+B c` | 新建默认 pane |
| `Ctrl+B +` | 新建 pane 菜单（选已配置项目 / 自定义命令行） |
| `Ctrl+B [` | 进入复制模式（方向键/hjkl 移动、Space/v 选区、`Shift+方向` 行选、`Alt+方向` 块选、`b` 切换行/块、Enter/`Ctrl+C`/y 复制、Esc 退出） |
| `Shift+点击两点` | 直接进入复制模式并选中两点之间（行选）；`Alt+点击两点` 为矩形框选。`Ctrl+C`/Enter 复制并关闭，Esc 退出，其它键退出并把该键发给终端 |
| `Ctrl+B /` | 搜索滚动历史（`U`/`D` 或 `n`/`N` 跳转上一个/下一个匹配，Esc 退出；右上角徽章上的 `[U 上] [D 下] [×]` 也可鼠标点） |
| `Ctrl+B s` | 打开图形化设置页面 (`termux.ini`) |
| `Ctrl+B r` | 热重载配置文件 (`termux.ini`) |
| `Ctrl+B ?` / `h` | 打开 / 关闭帮助 |
| `Ctrl+B n / p` | 下一个 / 上一个 pane |
| `Ctrl+B x` | 关闭当前 panel |
| `Ctrl+B d` | 退出 termux |
| `Ctrl+B t` / `Shift+t` | 轮换标签颜色 |
| `Ctrl+B w` | 打开「切换 panel」可视化面板（按编号或标题选择切换 pane；数字直跳已移除） |
| `Ctrl+B -` / `_` | 分屏：左右切分 / 上下切分（同一标签内多个终端同屏） |
| `Ctrl+B Tab` / `Shift+Tab` | 分屏：切换到下一个 / 上一个窗格 |
| `Ctrl+B ↑/↓/←/→` | 分屏：切换到对应方向的相邻窗格 |
| `Ctrl+B Shift+方向` | 分屏：拖动分隔线调整窗格大小 |
| `Ctrl+B q` | 分屏：关闭当前窗格（同标签只剩一个窗格时关闭整个标签页；可在设置里开启关闭二次确认） |
| `Ctrl+B z` | 分屏：当前窗格全屏缩放 / 还原 |

> 上表是默认键位；前缀键与每个动作的按键都可以在 `termux.ini` 的 `[keys]` 段里改，见下文。

## 鼠标操作

| 操作 | 功能 |
|---|---|
| 左键点击标签 | 切换 pane |
| 左键点击 `×` | 关闭该 pane |
| 右键点击标签 | 改颜色 / 改标题 |
| 中键点击标签 | 关闭该 pane |
| 鼠标左键拖拽 | 框选终端文字，松开自动复制到剪贴板 |
| 点击 `[+]` | 新建 pane（选已配置项目 / 自定义命令行） |
| 点击 `[*]` | 打开图形化设置页面 |
| 点击 `termux` | 打开 / 关闭帮助 |
| 滚轮 | 滚动历史（未开鼠标追踪时） |

## 编译

**Windows**（需要 MinGW-w64；MSVC 也可）

```bat
:: MSVC
cl /O2 /Iinclude src\*.c /Fe:termux.exe /link user32.lib shell32.lib

:: MinGW-w64 (GCC / Make)
make
:: 或手动执行
x86_64-w64-mingw32-gcc -O2 -s -Wall -Wextra -Iinclude src/*.c -o termux.exe -luser32 -lshell32
```

**Linux**

```sh
make linux          # -> ./termux-linux（需要 -lutil 提供 forkpty）
```

**macOS**（必须在 macOS 上编：`forkpty` 在 libSystem、没有 `-lutil`；
`_NSGetExecutablePath` 在 `<mach-o/dyld.h>`。Makefile 里有 `uname -s` 护栏，
在别的系统上跑 `make darwin` 会直接 exit 1，不会产出一个改名的 Linux 二进制冒充）

```sh
make darwin         # -> ./termux-macos
```

**跑测试**

```sh
make check-posix    # POSIX 侧一把梭：编译 + 79+ 条移植不变量 + 4 个单测 + 真 pty 冒烟
make unittest       # 主题 / 键位 / 配置（-Werror）
python3 verify_all.py
```

三个系统的完整检查见 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)。

## 运行

```bat
termux.exe          :: Windows
set TERMUX_DUMP=1   :: 启用诊断日志（termux_dump.log / render_dump.log / mouse_dump.log）
```

```sh
./termux-linux      # Linux
./termux-macos      # macOS
TERMUX_DUMP=1 ./termux-linux
```

## ⚙️ 配置文件 (termux.ini)

- **配置文件路径**：优先读取 `termux.exe` 所在目录下的 `termux.ini`；若不存在则读取 `%USERPROFILE%\.termux.ini`。首次启动会自动生成默认配置文件。
- **热重载**：`Ctrl+B r`（或命令面板的“热重载”）即时生效。`scrollback` 只对之后新建的 pane 生效，其余项立即生效。
- 配置文件分四段：`[general]` 行为、`[theme]` 配色、`[keys]` 键位、`[menu]` 新建菜单。

```ini
# super-termux 配置文件 (UTF-8)

[general]
theme = github-dark        # github-dark | one-dark | nord | gruvbox-dark | dracula
prefix = C-b               # 前缀键：C- = Ctrl，M- = Alt，S- = Shift
scrollback = 10000         # 每个 pane 的滚动历史行数 (200 - 500000)
mouse = true               # 关掉后标签点击 / 拖选 / 滚轮全部停用
copy_on_select = true      # 鼠标拖选松开时自动复制到剪贴板
confirm_on_exit = false    # 退出 termux 前弹出 Y/N 二次确认
confirm_on_close = false   # 关闭窗格 / 标签前弹出 Y/N 二次确认
search_case_sensitive = false  # 历史搜索是否锁定大小写（false = 忽略大小写）
session = true             # 退出时把会话存进 termux.session，下次启动恢复历史与布局（默认 on）
graphics = on              # 图形协议直通：sixel / kitty / iTerm2 的图片序列原样交给宿主终端（off = 照旧丢掉）
graphics_max = 32768       # 单条图形序列的大小上限（KB，4 - 262144）；超限整段丢弃，绝不发半截
conpty_passthrough = auto  # 仅 Windows：要不要给 ConPTY 加 PSEUDOCONSOLE_PASSTHROUGH_MODE（auto | on | off）
anim = normal              # 过渡动画（切页 / 浮层 / 气泡 / 切标签横滑）：off | short(60ms) | normal(110ms)，也可直接写毫秒数(≤600)
default_startup = 0        # 0 = 启动进终端，1 = 启动显示帮助

[theme]
# 按语义角色覆盖任意颜色，只写想改的那几行即可
# accent = #58a6ff
# background = #0d1117

[keys]
# 动作名 = 键位[ noprefix]
# 默认要先按前缀键；加上 noprefix（或 direct）就是不带前缀的直接键
# new-pane = c
# next-theme = T
# copy-mode = F8 noprefix

[menu]
# 序号 = 菜单显示名称, 启动命令行, 启动目录(可选), color=启动默认颜色(可选 1-8)
# 特殊命令 ":custom" 表示打开自定义命令行输入框
# color 省略或写 0 表示跟随默认蓝色
1 = cmd, cmd.exe
2 = PowerShell, powershell.exe, , color=2
3 = 自定义命令行, :custom
# 4 = WSL Ubuntu, wsl.exe -d Ubuntu
# 5 = Git Bash, "C:\Program Files\Git\bin\bash.exe" --login -i
# 6 = 项目终端, cmd.exe, D:\work\myproject
```

### `[keys]` 可绑定的动作

| 动作名 | 说明 | 默认键位 |
|---|---|---|
| `send-prefix` | 把前缀键本身发给当前 pane | 连按两次前缀键 |
| `command-palette` | 打开命令面板 | `:` |
| `new-pane` | 新建默认 pane | `c` |
| `new-pane-menu` | 新建 pane 菜单 | `+` |
| `copy-mode` | 进入复制模式 | `[` |
| `search` | 搜索滚动历史 | `/` |
| `settings` | 打开图形化设置 | `s` |
| `reload-config` | 热重载配置 | `r` |
| `help` | 打开 / 关闭帮助 | `?` / `h` |
| `next-pane` / `prev-pane` | 下一个 / 上一个 pane | `n` / `p` |
| `close-pane` | 关闭当前 pane | `x` |
| `quit` | 退出 termux | `d` |
| `tab-color-next` / `tab-color-prev` | 轮换标签颜色 | `t` / `Shift+t` |
| `switch-panel` | 切换 panel（打开可视化面板，按编号或标题选择） | `w` |
| `next-theme` | 切换下一个配色主题 | 未绑定 |
| `split-horizontal` | 分屏：上下切分 | `_`（Shift+-） |
| `split-vertical` | 分屏：左右切分 | `-` / `|` |
| `split-next` / `split-prev` | 分屏：下一个 / 上一个窗格 | `Tab` / `Shift+Tab` |
| `split-up` / `split-down` / `split-left` / `split-right` | 分屏：按方向切换窗格 | `↑` / `↓` / `←` / `→` |
| `split-resize-up` / `split-resize-down` / `split-resize-left` / `split-resize-right` | 分屏：拖分隔线调整大小 | `Shift+↑/↓/←/→` |
| `split-close` | 分屏：关闭当前窗格 | `q` |
| `split-zoom` | 分屏：当前窗格全屏缩放 / 还原 | `z` |

键位写法：`C-` = Ctrl，`M-`（或 `A-`）= Alt，`S-` = Shift；键名支持单个字符、`F1`-`F24`、
`Space` / `Tab` / `Enter` / `Esc` / `Backspace` / `Up` / `Down` / `Left` / `Right` /
`Home` / `End` / `PgUp` / `PgDn` / `Ins` / `Del`。例如 `prefix = C-a`、`new-pane = F2`、
`close-pane = M-w`。给某个动作写了绑定，它的默认键位就会被顶掉。

### 图形化设置页（`Ctrl+B s`）

不想手写 ini 的话，所有这些都能在设置页里点：

| 侧栏分类 | 能做什么 | 快捷键 |
|---|---|---|
| 启动 (Startup) | 只管「启动时默认打开哪一个」：两个单选项（默认终端 / 内置帮助）＋一行「当前默认启动项」。**条目表已经搬走**（这一页只有 8 行，任何终端高度都不会溢出），要改条目去 `[M]` | `T` 终端、`H` 帮助、`M` 条目管理 |
| **[M] 条目管理** | 条目的**全部**增删改都在这里：标题行写着「当前默认：xxx」，动作条 `[+] 新建条目` / `[P] 预设库` / `[设为默认]`，每行 `[↑] [↓] [改] [删]`（`[改]` 与 `Enter` 进该条详细配置，`X` 删除），`Ctrl+↑/↓` 调序，`S` 把聚焦那条设为启动默认 | 启动页按 `M` / `S`，或侧栏点这一项 |
| 菜单项详细配置 | 单个条目的名称 / 命令行 / 启动目录 / 启动默认颜色。**侧栏不再列 `[1]`-`[9]`**（用户：左侧不要再额外放这些），从条目管理页点行或按 `[改]`/`Enter` 进来 | `Tab` 切换输入框，`Enter` 保存 |
| **外观 / 主题** | 上下选择内置主题，`Enter`/点击**立即应用并写盘**；下方 16 个语义色带色块与十六进制值，`Enter` 进入编辑（6 位 hex），`R` 复位当前项，`Ctrl+R` 清除全部自定义 | 启动页按 `F2` |
| **键位设置** | 第一行是前缀键，下面是全部 17 个动作；`Enter` 或点击 `[改]` 进入**按键录制**（直接按你想要的组合键即可），`R` 或 `[复位]` 恢复默认，`Ctrl+R` 全部复位 | 启动页按 `F3` / `K` |
| **行为开关** | `mouse` / `copy_move_deselect` / `confirm_on_exit` / `confirm_on_close` / `search_case_sensitive` / `session` / `graphics` 七个开关（`graphics` = 图形协议直通，v2.3.6），`scrollback` 用 `←/→` 或 `[-] [+]` 按 1000 步进调整 | 启动页按 `F4` / `B` |
| **窗格配色** | cmd / shell 文字的**默认背景、默认前景**、**滚动条滑块 / 轨道**与黑/红/绿/黄/蓝/紫/青/白及 8 个亮色共 20 项（即 `[theme] pane_*`），两列排布，`↑/↓` 选、`←/→` 换列，`Enter` 输 6 位 hex（预填值一打字就整段替换），`R` 复位当前项回「跟随终端」，`Ctrl+R` 全部清除；改完立即生效并写盘。顶部方案行 `Enter` 弹出**配色方案选择列表**（8 套，每行带实际色块预览，`↑/↓`/数字键选、`Enter` 应用、`Esc` 只关列表）。命令面板里也有 `pane-palette` 入口 | 启动页按 `F5` / `W` |

侧栏用鼠标点，或在任意分类页按 `Ctrl+↑ / Ctrl+↓` 依次切换；`Esc` 从分类页返回启动页。
窗口很窄时右侧表格装不下所有列：**Shift + 滚轮 = 横向滚动**（普通滚轮照旧翻行），表头右端那
9 列是**可拖的横条** `«█───»`（也可以直接拿鼠标拖它），聚焦的那一行会自动滚进视野；按钮
`[↑][↓][改][删]` 钉在视口右端，窄到放不下时按「丢命令行 → 收窄名称列 → 丢 `[↑][↓]` → 丢
`[改][删]`」的顺序让位（丢到底仍可用键盘操作）。
窗口太矮、当前页放不下时，**终端最右一列变成该页的纵向滚动条**（滑块 `█` + 轨道 `│`）：拖滑块、
点轨道按页翻、滚轮照旧；只在「这一页真的溢出」时才出现，所以 80/100/120 列 × 正常高度的基准排版
一格未动。矮到 9 行以下时左侧栏那一排入口自己也摆不下，同样给一根细条子（画在分隔线那一列）。
自定义过的语义色行尾会带 `*`，自定义过的键位 `[复位]` 按钮会变红。
切页与浮层不是硬切：整页 110ms 淡入、浮层自上而下逐行点亮；**切换标签页整页左右滑入**，悬停气泡与底部提示条也跟着淡入 —— 淡入只碰浮层自己占的那几格，框外一格不动（`[general] anim = off` 可关，关掉就是逐字节相同的原样输出）。

### `[theme]` 的 16 个语义角色

| 角色名 | 用途 | 角色名 | 用途 |
|---|---|---|---|
| `background` | 最深背景 / 亮底上的文字 | `accent` | 主强调色（活动标签、边框） |
| `tabbar` | 标签栏背景 | `cyan` | 信息色 / 浅蓝 |
| `panel` | 面板与弹窗背景 | `green` / `green_dark` | 成功、绿色标签 |
| `foreground` | 主文字 | `red` | 危险、关闭按钮 |
| `foreground_dim` | 次要文字 | `orange` / `yellow` | 提示、当前匹配 |
| `white` | 高亮文字 | `purple` / `pink` | 品牌色与彩色标签 |
| `selection` | 选区底色 | | |

界面里所有派生色（各种暗色标签底、hover 底色）都由这 16 个角色按固定比例混合得出，
所以只改 `accent` 一行，活动标签、边框、选中行会一起跟着变。

## 系统要求

- **Windows**：Windows 10 1809 (RS5) 或更高（ConPTY 支持）
- **Linux**：任何带 `forkpty`（libutil / glibc）的发行版
- **macOS**：Apple silicon 或 Intel 均可
- 从真实终端窗口运行（Windows Terminal / cmd / ConEmu / iTerm2 / kitty / GNOME Terminal …）
- **必须使用等宽字体**（如 Cascadia Code, Consolas, JetBrains Mono, Menlo 等），
  否则会出现渲染故障与排版错位

## 开发说明

源码采用模块化架构（`include/` 与 `src/`），无第三方依赖，仅链接 `user32`。
每次改动可一键运行仓库内的全部 Python 回归验证：

```bash
python3 verify_all.py
```

主题与键位模块不依赖任何 Win32 调用，可以直接在本机（含 Linux CI）编译执行真正的 C 单元测试：

```bash
make unittest
# 等价于
gcc -Wall -Wextra -Werror -Itests/stub -Iinclude src/theme.c src/keymap.c tests/test_config.c -o test_config && ./test_config
```

也可以单独运行验证脚本：

```bash
python3 verify_picker.py        # 选色器几何 / 点击 / hover 命中
python3 verify_flow.py          # 弹窗端到端流程
python3 verify_mouse53.py       # 鼠标按钮优先级 / 兜底 / 渲染用色
python3 verify_color8.py        # color=8 渲染用色回归
python3 verify_emoji.py         # Emoji 与字素簇边界测试
python3 verify_ringbuf_asan.py  # 环形缓冲区局部滚动 ASAN 内存安全
python3 verify_screen_state.py  # alt 屏 resize 保留真彩色 / 搜索当前项落点
python3 verify_html_clipboard.py # 复制保留颜色：HTML Format 偏移量 / 真彩色 / Campbell 16 色 / RLE
python3 verify_dirty_render.py   # 脏区渲染：整帧切行比对，未变行 0 输出
python3 verify_search.py          # 滚动历史搜索行为验证
python3 verify_item_color.py       # 菜单项启动默认颜色选择条的渲染/热区一致性
python3 verify_search_box.py       # 搜索输入框只画右上角一小框、不吃整行
python3 verify_palette_search.py   # 新建终端短查询/名称优先搜索回归
python3 verify_input_layout.py     # 输入框背景/末尾字符/光标列回归
python3 verify_cursor_render.py    # 终端输出区域最后一格光标回归
python3 verify_menu_settings.py    # 菜单项设置排序/搜索禁用/删除/模态输入回归
python3 verify_palette_interaction.py # 命令面板焦点/9 项编号/Esc 快照/颜色单元格回归
python3 verify_config_theme.py     # 配置体系：主题参考色板完整性 + keymap/theme C 单元测试
python3 tests/win_console_smoke.py # Windows：真控制台读屏/敲键（图片光标 / 分屏后台刷新 / UI）
```

## 行边界诊断（`TERMUX_VTTRACE`）

VT 解析里的「行边界记账」出错时会表现为**整屏内容错位一两行**（帧日志只能看到结果，看不到模型在哪一列决定换行）。设 `TERMUX_VTTRACE=1` 后，`src/vt.c` 会把下面这些事件逐条写进 `vttrace.log`（带已处理字节数，可与 `termux_dump.log` 的偏移对齐）：

| 行 | 含义 |
|---|---|
| `WRAP off=… x=… y=… cp=U+…` | 自动折行：在哪个字节、哪一列、被哪个码点触发 |
| `LF off=… x=… pending=…` | 显式换行（含 CRLF / 裸 LF） |
| `EL` / `ECH` / `CUP` | 右缘附近（`x >= cols-3`）或带延迟换行的擦除/定位 |
| `PADUNDO off=… x=… y=…` | 右缘那个「疑似填充空格」被撤回（见下面第 10 条） |
| `ALT_ON` / `ALT_OFF` | 进出备用屏 |
| `SYNC_ON` | 应用开始一次同步更新（`ESC[?2026h`） |
| `SYNC_OFF off=… cursor=(x,y) widths=…` | 同步更新结束：模型里每一行「最后一个非空格列」的指纹 |

`SYNC_OFF` 的 `widths` 和 conhost 的实际屏幕对照，就能定位「哪一次更新之后行边界开始偏」。默认不设这个变量时零开销。

`TERMUX_HOSTTRACE=1` 另开一份 `hostwrite.log`：把**每一次**真正写给宿主控制台的字节按顺序记下来（`\e` 转义成字面量便于肉眼读）。它补的正是 `render_dump.log` 看不到的两处 —— 窗口标题那段 `ESC]0;…BEL`（`update_host_title`）与图形直通（`gfx_emit_outbox`）。排查「屏幕上闪出 ANSI 代码」这类问题时，先看这份日志里有没有一条**不完整**的序列（`[w … len …]` 行的末尾断在参数中间），或者两条写之间有没有交错。


## 版本历史

**v2.5.2** —— 新增离线窗格配色编辑器 `tools/palette-editor`：单文件网页，导入/导出 `[theme]` 的 20 个 `pane_*` 键，预设补齐原生全部 8 套窗格方案。

| # | 内容 |
|---|------|
| 1 | **窗格配色编辑器**（`tools/palette-editor/index.html`，新增）：零依赖单文件离线网页，浏览器直接打开。左侧是模拟终端实时预览（含滚动条与像素画背景），右侧按「基础颜色 / 标准色 ANSI 0–7 / 高亮色 ANSI 8–15 / 滚动条」四组编辑 20 个 `pane_*` 键，点色块可输入 6 位 HEX，支持撤销/重做（各 100 步）与一键重置。前景/背景对比度按 WCAG 普通文本公式实时计算并标 AA（≥ 4.5）/ AAA（≥ 7）。 |
| 2 | **预设与原生逐项一致**：11 套预设 = 原生 `src/theme.c` `g_pane_schemes` 的全部 8 套（Campbell、One Half Light、One Half Dark、Solarized Light、Solarized Dark、GitHub Light、Dracula、Nord）+ Tokyo Night / One Dark / Gruvbox Dark 三套扩展。8 套原生方案的 18 个颜色与 C 源码逐字节一致，滚动条派生规则也与 `pane_scheme_slots()` 相同（滑块 = 槽 8 亮黑，轨道 = 背景）；本次顺带修正 Dracula 亮蓝槽位 `#A4A4FF` → `#D6ACFF`，与原生一致。 |
| 3 | **导入/导出**：导入只认 `[theme]` 段的 `pane_*` 行，语法与原生 `parse_hex6` 兼容（6 位 hex、可带 `#`、可带 `#`/`;` 行尾注释），大小写不敏感、缺少的键保持当前值、非法行给出行号错误；文本超 1 MiB 或非 UTF-8 文件直接拒绝。导出 `[theme]` 片段（20 行 `pane_* = #RRGGBB`）可复制或下载为 `super-termux-palette.ini`，合并进已有配置而不覆盖其他段。 |
| 4 | **判据**：`node --check` 通过；jsdom 运行时自检覆盖 11 套预设切换、每套导出恰好 20 个合法 `pane_*` 键、Campbell 前景/背景与原生一致、导入 3 色 + 未触及键保持原值、三条错误路径（非法 hex / 无 pane 键 / 超 1 MiB）、撤销与重做、GitHub Light 对比度判 AAA。页面无任何外部资源引用，全部逻辑在本地内存执行。 |

**v2.5.1** —— 配置器支持导入已有 `termux.ini` 并做增量合并（保留注释、菜单与自定义键位）；`--list-keys` 新增 `--labels` 中文说明列，配置器改为按中文、动作名或快捷键搜索默认动作。

| # | 内容 |
|---|---|
| 1 | **`--list-keys --labels`**：`include/cli.h` 接受可选的第二参数 `--labels`，每行追加第三列——`keymap_action_label()` 给出的 UTF-8 中文说明（如 `new-pane\tCtrl+B c\t新建默认 pane`）。不带该参数时输出与 v2.5.0 逐字节一致，仍是「动作名 + Tab + 首选默认快捷键」，老脚本不受影响；`--list-keys` 后面跟别的东西（`--bad`、多一个参数）仍按参数错误返回 2。`tests/verify_cli.py` 补了对应断言：带 `--labels` 时的前两列与不带时逐项相同、第三列非空且确实含非 ASCII 字符，两条错误路径都返回 2。 |
| 2 | **导入与增量合并**（`tools/configurator/src/config.ts`，新文件）：把已有的 `termux.ini` 拖进来或粘贴文本即可在离线页面里编辑。解析器只认 `[general]` / `[settings]` / `[theme]`（以及 `[keys]` 的 `prefix`），其余段（`[menu]`、`[keys]` 的自定义绑定、未知段）原样保留；键名大小写不敏感、重复键以最后一次出现为准，越界或无法预览的值（如 `scrollback=199`、`anim=800`、未知主题）给行号提示后按默认值显示。序列化时只改真正动过的键，就地替换该行的值并保留原有缩进与行尾（`\r\n` / `\n` 跟随原文），缺失的键追加到文件末尾新建的段里，注释、菜单与自定义绑定一个字都不动。空的、含 NUL 的或带 BOM 的文件直接拒绝。 |
| 3 | **修改对照与撤销**：界面新增「查看配置 → 修改对照」列出所有被改动的可编辑字段，可逐项撤销或整体重置回导入时的状态；切换预览用的系统不再改配置。导出时未导入 = 只给配置片段（不含菜单与自定义键位），已导入 = 给完整文件。 |
| 4 | **键位搜索用上中文标签**：`sync.py` 改为调用 `--list-keys --labels`，把中文说明写进 `src/catalog.json` 的新字段 `labels`（31 个动作，`ensure_ascii=False` 直接存 UTF-8）；配置器的默认动作搜索因此可以按中文、动作名或快捷键命中。`catalog.json` 已按同版本二进制重新同步，与原文件逐字节一致，可复现。 |
| 5 | **判据**：新增 `tools/configurator/config.test.ts`（`node:assert`，走 `npx tsx`），覆盖空行/注释/CRLF 的去留、大小写不敏感的重复键、颜色归一化、只改一个键时其余行逐字节不变、对照列表为空/非空、越界与非法值的三条警告、非法输入的拒绝，以及导出再解析的往返一致；`npx tsc --noEmit` 零报错，`npm run build` 正常产出单文件 `dist/index.html`。 |

**v2.5.0** —— 新增非交互式命令行（`--help` / `--version` / `--list-themes` / `--list-keys` / `--export-theme`），并附带离线终端配置器 `tools/configurator`。

| # | 内容 |
|---|---|
| 1 | **非交互式命令行**：无参数启动仍然是终端复用器；带参数时走 `include/cli.h` 的分发，只打印信息、不建屏幕不碰 ConPTY，也不读写用户配置或会话 —— 因此不需要 TTY、可以在管道或脚本里调用。`-h`/`--help` 打印用法，`-V`/`--version` 打印 `super-termux <版本>`，`--list-themes` 每行一个内置主题名，`--list-keys` 输出「动作名 + Tab + 首选默认快捷键（未绑定为空）」，`--export-theme NAME` 把该主题导成 `[general]` + `[theme]` 的 INI 片段（16 个 UI 颜色，`#rrggbb`）。Windows（`src/main.c`）与 POSIX（`src/main_posix.c`）两个入口都在控制台/PTY 初始化之前分发，行为一致；参数格数不对、未知选项或未知主题（提示写 stderr）一律返回 2，`stdout` 写失败返回 1。 |
| 2 | **离线终端配置器**（`tools/configurator`）：可选的独立网页，不参与原生程序编译。可切换主题与强调色、调整行为项与前缀键、搜索默认动作，并导出 `termux.ini`；预览是模拟输出，不会真的启动进程。内置数据（5 套主题的 16 色、31 个动作的默认键位、版本号）取自同版本原生 CLI 的 `--list-themes` / `--export-theme` / `--list-keys` / `--version`，原生程序更新后在 `tools/configurator` 下运行 `python3 sync.py ../../termux-linux` 即可刷新 `src/catalog.json`；新增主题时需同时维护 `src/App.tsx` 里的显示名与排序。`npm ci && npm run build` 后用浏览器打开 `dist/index.html` 即可离线使用。 |
| 3 | **判据**：`tests/verify_cli.py` 在临时 HOME 下逐条演练上面五个开关，断言 `-h`/`--help`、`-V`/`--version` 输出一致、键位表里 `new-pane` 仍是 `Ctrl+B c`、主题名不重复、每套主题导出的 `[theme]` 恰好 16 个合法 `#rrggbb`（且 `nord` 的 background 为 `#1e232c`）、错误路径返回 2 且 stdout 为空、正常路径不往 stderr 输出，并且**全程不落任何文件**（跑完临时目录里只有可执行文件本身）。Makefile 新增 `cli-posix` 目标并挂进 `check-posix`，三个平台的 CI 与发布流水线因此都会跑到这份回归。 |

**v2.4.4** —— 修复关窗格的秒级停顿、转义序列整数溢出、读线程生命周期与信号异步安全问题。

| # | 内容 |
|---|---|
| 1 | **关闭窗格白等 500ms～2s**：`plat_proc_kill` 的 `waitpid` 不校验 pid，每次关窗格都空转满 500ms；窗格里挂着后台任务（如 `sleep 300 &`）时读线程等不到 EOF，join 白等 2s 超时后 detach，老读线程会变成新窗格的「第二个读者」。现在先确认 pid 归属再发信号（僵尸直接收割、ECHILD 立即返回，绝不向已复用的 pid 补发 SIGKILL），`close_pane` 改为与 Windows bug #32 同序：先关 fd + 杀进程再 join。实测普通关闭 531ms→27ms、带后台任务 2.05s→27ms、自退 503ms→3ms；fd 泄漏探针 Δ=0。 |
| 2 | **转义序列整数溢出（UB）**：`anim_esc` 把帧内真彩色 SGR 参数（`ESC[038;2;RRR;GGG;BBBm`）无界累加进 `r`/`c`，切标签动画即触发（UBSAN 实证 224808107*10）；`osc_num` 与 repaint 解析器同样接受十位数字即溢出。三处统一钳到 9999999（与 `parse_params` 同款），真实行列号远小于该值，行为不变。 |
| 3 | **信号 handler 异步安全**：SIGUSR1/SIGTERM 的 handler 不再直接 `session_flush_now()`（malloc/fopen 非 async-signal-safe，若打断主循环持有的锁会死锁），改为置标志、由主循环（~25ms 轮询）代为落盘。口径不变：SIGUSR1 存一份继续跑，SIGTERM/SIGHUP 退出时一次写盘 —— T9/T9b/T17 判据全部通过。 |
| 4 | **关闭守卫与读线程兜底**：`close_pane` 幂等守卫改为「fd / 进程 / 屏幕全部释放」才算已关，`reap_dead_panes` 对残留资源补一次关闭，堵住自退竞态下的 fd/内存泄漏；读线程成功读到数据后先确认窗格仍活着再写屏幕，防 detach 残线程喂已释放的 ScreenBuffer。`verify_port.py` 的关闭顺序断言同步更新为新不变量。 |

**v2.4.3** —— 恢复分屏时按最终窗格尺寸启动程序，避免 shell 按整屏宽度编辑而导致光标错位。

| # | 内容 |
|---|---|
| 1 | **恢复分屏后启动尺寸竞态**：用户报「有分屏保存的历史时，恢复后光标错位」。发布流程的 Linux 真 PTY 测试发现，bash 首次提示符可能看到整屏 100 列，之后分屏缩到 50 列的通知恰好落在初始化空档；长命令已在窗格换行，bash 却按未换行处理，按行首时只发回车、不回上一行。现在先按快照树用正式的 `split_layout` 计算各叶子最终矩形，再以该尺寸创建屏幕和启动 shell；首个窗格、后台标签页、旧档均覆盖。 |
| 2 | 判据：保留 T2g 的长命令软换行及光标坐标断言；T2h 在多个标签页上用 `stty size` 记录每个 bash 首次提示符前的 PTY 尺寸，确保尺寸从启动开始就正确，而不是依赖事后 resize。 |

**v2.4.2** —— 修复分屏历史恢复后光标与输入文字错位。

| # | 内容 |
|---|---|
| 1 | **分屏恢复后光标错位**（用户报「有分屏保存的历史时，恢复后光标错位」）：分屏正文使用会话恢复的重排网格，光标却仍按屏幕缓冲的物理行定位。现在重排时记住光标所在显示行，分屏帧尾仅在本帧重排成功时使用该行；退回物理渲染和备用屏时仍用原坐标。光标在软换行长行中间时按所在段计算，不再误落在最后一段。 |
| 2 | 判据：真 PTY + libvterm 回放分屏恢复后的画面与宿主光标，覆盖左右/上下布局、两边焦点、焦点切换、长短历史、真实写盘重开，以及软换行后向左移动光标；缺 libvterm 时屏幕判据降级 SKIP。 |

**v2.4.1** —— 会话恢复补上「每块窗格当时跑的是哪个程序」：PowerShell 退出再进来不再是 cmd；并修掉「先关一个标签页、再分屏」之后分屏存不进档。

| # | 内容 |
|---|---|
| 1 | **恢复出来全是 cmd.exe**（用户报「没有保存运行的程序，Powershell 变成 cmd」）：`Pane` 里根本没有「这块窗格是用哪条命令起的」这个字段，快照的 `P` 记录也只存了一个 focus 位 ⇒ 恢复时 `sess_expand()` / `session_restore()` 只能一律用默认 shell（Windows = `cmd.exe`）。现在 `create_pane_shell_with_dir()` 把命令行记在 `Pane.shell_cmd` 上，`P` 记录扩成 `P <focus> <命令行>`（UTF-8、一行一条；旧档没有这一段、老代码读新档也只看第一位 ⇒ 两边都不破），恢复时按片对号入座；分屏新建的窗格也**继承当前窗格的命令**（以前这里同样写死默认 shell ⇒ 在 PowerShell 里一分屏，右边就是 cmd）。启动时那句 `create_pane()` 先用 `session_probe_first_shell()` 问一句「上次第一块窗格用的是哪条命令」—— tab 0 的第一片叶子就是它，等 `session_restore()` 再换已经来不及（进程早起了）。 |
| 2 | **分屏没保存**（用户报，v2.4.0 的 Windows 发布档可复现）：`session_note_now()` 那条「只留更富的一份」本意是给退出流程用的（窗格一个一个关掉，后一次采集只会更少），可它一直在生效 —— 用户先关掉一个标签页（那一刻采的那份 tab 更多），再在剩下那个上分屏，之后无论怎么分屏都被判成「更穷」而不替换，退出写下去的仍是分屏前那一版。实测：v2.4.0 在「关标签页 → 分屏 → 退出」之后存的是**两个单窗格 tab**。现在这条规则只在【退出快照已经采过】之后才生效（`g_sess_teardown`），正常运行时每次都采当下这一份。 |
| 3 | 退出路径的锁：`session_flush_now()` 等锁从 400ms 放宽到 ~2s（`CTRL_CLOSE_EVENT` 系统一共只给 5 秒），等锁期间别的线程不再来抢这把锁（`sess_note()` 认 `g_sess_flushing`）—— 关窗口那一刻 ConPTY 读线程正在收尾（EOF → `pane_mark_dead` → 采集，全都要这把锁），等不到就只能用「上一次采集的那份」，而正常运行时那份多半还是 NULL ⇒ 一个字节都没写下去，盘上留着的是上一轮的旧档。 |
| 4 | 判据：`tests/verify_pane_palette.py` 新增 T2c2（`P` 记录带命令行）、T2e（关标签页再分屏，档里必须是 `v50pp`）、T2f/T2f2（造一份左右两格不同 shell 的档：两格里 `echo $0` 分别打出 `/bin/bash` 与 `/bin/sh`、再存回去命令行与历史都不丢）；T2c 的 focus 断言改成只比第一位（记录格式变了，判据跟着改，不是放宽）。 |

**v2.4.0** —— 会话恢复后的历史与当前输入连成一段：短历史从顶部显示，存盘保留恢复历史和空行，`cls` 能真正清空当前屏幕；同时修复 mdt 滚动错位、渲染光标与跨平台回归问题。

| # | 内容 |
|---|---|
| 1 | 图形直通把宿主光标挪走：帧尾的光标段（CUP + `?25h/l`）原来在 `gfx_emit_outbox()` **之前**发，而每条图形序列自带绝对 CUP、发完不归位 ⇒ 有图片的帧结束后光标停在图片锚点（真机：`cursor=(行9,列0)`，应为 `(行10,列54)`）。现在图片之后把光标段再补发一次（`src/render.c`）。 |
| 2 | 分屏里非活动窗格不刷新：读线程只在 `idx == active_pane` 时点 `needs_redraw` ⇒ 后台窗格（另一边在跑编译）的输出要等你敲键/动鼠标才出现。现在渲染每帧记 `Pane.visible_now`，`render_pane_should_wake()` 对「上一帧确实画在宿主上」的非活动窗格也点重绘；zoom 盖住的、别的标签页的仍然是 0，不白耗 CPU（`src/pane.c` / `src/render.c`）。 |
| 3 | 判据：新增 `verify_gfx_paint.py` + `tests/gfx_paint_harness.c`（真 `render.c` + Win32 替身，17 条断言，变异都被抓住），已挂进 `verify_all.py` 与 `crosscheck-win-harness`；`verify_wide_wrap.py` 里写死的 `/tmp/wrap_chk` 改回 `TemporaryDirectory` 给的目录（Windows 上它原来直接 `PermissionError`）。真机 A/B（同一台机、同一份控制台探针）对两条修复都做了反向对照：不带修复的二进制分别得到「光标留在图片锚点」与「4.5 秒内后台输出一条都不增」。 |
| 4 | 新增 `tests/win_console_smoke.py`（挂进 CI 的 windows 作业）：给 termux 一个自己的**真控制台**（`CreateProcess(CREATE_NO_WINDOW)` + `AttachConsole` + `ReadConsoleOutputW`/`WriteConsoleInputW`），绕开「嵌套 ConPTY 在没有交互控制台的 runner 上把子 shell 绑到宿主控制台」那个环境问题。硬断言：图片之后光标归位（先查 `termux_dump.log` 确认图片真到了，不然平凡通过）、分屏后台刷新、帮助/搜索/命令面板/设置页。 |
| 5 | 分屏/zoom 下 emoji 的右半格被空格擦掉：模型里 emoji 是高低代理两格，分屏逐格渲染轮到低代理那格时走「代理 → 空格」兜底，正好盖在 emoji 的第二列上。现在低代理一律跳过（与 BMP 宽字符次格同口径），判据在 `verify_gfx_paint.py`。 |
| 6 | 换主题后**正文里的 SGR 字面量被改写**：`theme_remap()` 原来全帧线性扫 `038;2;…`，`cat` 本仓库源码（里面有这种字面量）就会把 11 个可见字符改成别的数字。现在只在 `ESC [ … m` 这条 SGR 内部匹配，正文不动；判据加进 `make unittest`。 |
| 7 | 单窗格**没有可回看的行时右列仍被画成滚动条**（分屏路径一直有 `hist>0` 门槛，整屏路径漏了）：鼠标靠近右缘时整列变成滑块、盖住每行最后一个字符，而且因为跨度 0 又拖不动。现在整屏路径也要求有历史。 |
| 8 | resize 后**光标行列**：旧实现先算后并，`cursor_y` 会把 `log` 里还没写入的尾巴当 glyph 读（realloc 未清零）—— 70 列内容从 40 宽拖到 30 宽，光标落在第 1 行而不是第 2 行；`cursor_x` 只做 `>= nc` 夹取，于是总画在行尾。现在先并后算，并按显示宽度重算列号（宽字符算 2 列）；判据在 `verify_resize_history.py` 组 13/14。 |
| 9 | **mdt 滚动时状态行/右缘滚动条错位**（用户报）：写满 120 列后光标处于「延迟换行」态，conhost 的**擦除类**序列（`EL`/`ED`/`ECH`）会把它清掉（下一条字符写回末列），`SGR`/私有模式/BEL 不会（逐条实测）。我们原来一律不清 ⇒ 下一条字符多折一行，整屏内容逐次错开，mdt 的状态行就被拆成两行、右缘出现两条 `│`。现在 `EL`/`ED`/`ECH` 清 `wraparound_pending`；判据在 `verify_wide_wrap.py`（满行 + 各控制序列 + `B` 的落点）。诊断开关见下面「行边界诊断」。 |
| 10 | 同一条 mdt 现象修完后**仍能复现**，继续查出来是**右缘填充空格规则误伤真实内容**：`screen_put_cp` 原来在「左邻是宽字次格 + 光标贴着右缘」时把紧跟着的空格一律丢弃（那是 ConPTY 的排版填充）。可 mdt 的界面正好把「，」摆在 116-117 列、**真空格**在 118 列、再往后是 `SGR` + 边框字符 ⇒ 每行被挤短一列，右缘边框落到 118 列、下一行开头被并进上一行末尾，逐行累积成用户看到的错位（`TERMUX_VTTRACE` 实测一次会话 22 处 `PADUNDO`）。现在改成**延迟定性**：先按普通空格写，下一个事件再判 —— 可打印字符（中间可夹 `SGR`/模式序列）= 内容，保留；换行/光标移动/擦除 = 排版填充，撤回（`screen_erase_range` 擦到行尾会把 `used` 收回去，等价于从未写入）。判据在 `verify_wide_wrap.py` 组 A/B/C/D/E：A 钉住内容空格必须保留（去掉延迟判定立刻红），B/C/D 钉住填充空格必须撤回（去掉撤回立刻红），E 是行中空格的对照。 |
| 11 | 交叉验证手段：本仓库自己的 VT 模型 vs 一份**独立**的参考模拟器（按 conhost 实测语义写的 120×29 回放）。拿用户的 `termux_dump.log` 逐块重放、在每个 `ESC[?2026l` 处比对每行「最后非空格列」：修前 29 个同步点里 20 个不一致，修后只剩 2 个（都是取样时机造成的假差异：mdt 进场前那一帧、以及最后一块里 `?1049l` 之后的画面）。 |
| 12 | **新建一个跑不存在命令的 pane 时，屏幕上闪一下 ANSI 代码**（用户报，形如 `[4;1H`）：`anim` 开着时，切标签的滑入动画会把整帧重写一遍（`anim_slide_fill`）。重写光标段那半段时，行定位 `ESC[r;cH` 被换成了新列号，但循环只 `continue` 没有跳过原序列 ⇒ 原序列剩下的 `[r;cH` 被当正文又抄了一遍，宿主照原样打出来；下一帧重绘再把它盖掉，于是「闪一下就没」。正文段那条路径写的是 `i += L`，所以只有光标段中招 —— 这也解释了为什么只有光标列不为 1（提示符后面）时才出现。修法：替换后 `j += step - 1` 再 `continue`（`src/render.c`）。判据：新增 `verify_anim_frame.py` —— 从 `render.c` 里抽出真实的动画重写四段源码，喂真机形状的整帧（也支持 `--frame <render_dump 里的一帧>`）覆盖 `d = -cols..cols`，断言重写后的帧是合法 VT 流（没有「没有 ESC 的 `[r;cH`」）；变异（去掉那句 `j += step - 1`）立即红。`anim = off` 可绕开，但那是症状不是原因。 |
| 13 | **会话恢复「每次历史都没有内容」**（用户报）：两处叠在一起。①**落地时机**：挂起块原来挂在「窗格第一帧输出」之后，而 ConPTY 起 shell 时先单独来一小块纯模式序列（`ESC[?9001hESC[?1004h`）—— 快照就落在那之后，紧跟着的 `ESC[?25l ESC[2J ESC[H` 整屏重绘把它清空。现在改成等输出**静默 150ms** 再落（硬上限 1.5s 从 arm 起算，持续刷输出的窗格也等得到），落在主循环的 `session_pump_due()` 里。②**落地位置**：v2.3.4 把块写进可见区，而 ConPTY 的光标是**绝对行** ⇒ 用户一敲键，回声落在块尾、shell 的 `ESC[7;1H` 又把提示符打进块中间（真机实测就是这种乱码）。现在整段改成 `screen_prepend_history_text()`：喂临时屏解析成行，再插到 ring 里**可见区之前**，可见区与光标一个字节都不动；`screen_scroll_limit()` 的下界取 `hist_lines`（否则当前会话内容不足一屏时 vo 恒为 0，历史永远滚不到）。③**视图不跳变**：v2.3.4~2.3.8 还会在开屏把视图「摊开」到历史、第一次敲键再跳回底部 —— 用户读作「一敲字符历史就没了」。现在视图就停在实时底部，历史躺在滚动缓冲里，往上滚一格就能看到（滚轮到顶还有余量，就是靠 ② 那条 limit 兜底），敲字没有任何跳变。判据：新增 `verify_session_restore.py`（真控制台 + 真 exe + 造一份 12 行快照）：A 开屏就同时看见恢复历史、本轮 banner 与底部提示符（v2.4.0 口径；v2.3.9 那一版断言的是「历史不占可见区」，已被用户否掉，见 #15）；B 历史不足一屏时轻滚不跳布局；C 敲命令的回声接在历史之后、历史仍在同一屏；D 存盘保留段落空行；E 存盘把历史也写回档里、不重复。`restore_view` 那条锚定通路保留但不再由恢复路径设置。 |
| 14 | **回看历史「一滚动就跳到 / 跳出历史」**（用户报，承接 #13）：两套坐标撞在一起了。实时视图（`scroll_offset==0`）按**物理行**画 —— 内容贴顶，banner 在窗格第 1 行、提示符第 4 行，其余是空行；而 v1.8.52 起的回看路径（`vo>0`）走 `screen_reflow_view` 的**底部锚定**网格 —— 最后一行内容贴在视口底。于是滚一格（滚轮 3 行）整屏内容跳过一次（真机实测 banner 从第 1 行直接跳到第 26 行），历史与本轮输入看着接不上。现在回看也用物理行：视口 = ring 上从 `rel=-vo` 起的窗口，与实时视图同一套坐标 ⇒ 滚一格只挪一格，滚到顶时最老那行历史正好贴在视口第一行，**历史 → 说明行 → 本轮 banner → 提示符**自上而下连续。只有渲染宽度窄于模型宽度（拖动分屏边框）时才退回重排网格，那种场合必须按新宽折行。配套把 `screen_scroll_limit()` 改成「窗口顶端到最老**内容**行」的距离（`screen_content_span` 跳过内容之外的空白），取代原来的 `max(reflow 高度 - 屏高, hist_lines)`：后者是重排显示行口径，与物理行混用正是跳变的来源。判据：新增 `verify_scroll_continuity.py`（真控制台 + 一份 60 行快照 —— 必须比视口高，否则滚轮本来就无处可滚，A 量不到位移）：A 滚一格的位移是几行、连续两格一致（位移用「视口第一行是第几条历史」量，不依赖 banner 还留在屏上；变异回旧路径立刻红：banner 从第 1 行跳到第 26 行）；B 滚到顶时最老历史贴顶、往下逐行连续；C 滚回底回到原位、历史仍与提示符连续可见（v2.4.0 口径，见 #15）。 |
| 15 | **恢复的历史必须与当前输入是「一段」内容**（用户报「历史没有内容」「一敲字符历史就没了」「要能边打字边看到历史」的收尾）：v2.3.9 把快照整段塞进回滚缓冲、视图停在实时底部，结果是**开屏看不见历史、要滚才看到**，而且实时的物理行与回看的 reflow 网格两套坐标（#14 的根因）在恢复场景下又撞了一次。v2.4.0 引入 `ScreenBuffer.session_view` / `Pane.session_view`：一旦插入过恢复历史，整窗就统一走 reflow 视图（`screen_reflow_view`），历史、说明行、本轮 banner、提示符在同一坐标系里连续排列；`screen_scroll_limit()` 在会话视图下改用该网格的显示行单位（`hist_lines` 是物理行数，拿它当上限会滚过头）。排布方向是这个版本之后的返工点，见 #17。 |
| 16 | **存盘把回滚历史整段剪掉**（上一轮实测：退出时 `D HIST-01…` 一行都没写回档，用户读作「历史没有内容」）：`sess_collect_starts()` 用 `last_content < 0` 当「还没遇到内容」的哨兵，可历史行的 rel 本来就是**负数**（`-hist_lines…-1`）⇒ 每遇到一条历史逻辑行就把 `first_content` 重设成它自己，最后只剩可见区那几行入档 —— 恢复出来的历史、以及屏满之后滚进回滚缓冲的内容全部丢失。现在用独立的 `have_last` 标志。判据：`verify_session_restore.py` 的 E1/E2（存档里必须有 `D HIST-01…D HIST-12`、每行只出现一次、说明行不许被当历史存回去）+ F1-F3（拿 E 存出的档再开第二代：老历史与上一轮命令都回来，存回去仍只有一份）。顺带修两处被 v2.4.0 改动带坏的内嵌 harness：`verify_screen_state.py` 的 `ScreenBuffer` 替身缺 `session_view` 字段（编不过，报 `has no member named 'session_view'`）、`verify_cursor_render.py` 的驱动还按旧签名 6 个参数调 `terminal_cursor_position()`（现在多一个 `session_cursor_row`，并补了一条「会话视图按算出的光标行定位」的断言）。 |
| 17 | **历史不足一屏时，prompt 被钉在屏幕最下面**（用户报，承接 #15）：v2.4.0 的会话视图一律**底部锚定** —— 恢复的历史、banner、提示符被压在屏底，上方一片空白，和普通终端「内容从第一行开始、prompt 紧接内容」完全不是一个观感。现在 `screen_reflow_view()` 在内容不足一屏时**贴顶**：先算这趟真正落位的显示行数 `filled`，`filled < rows` 就把视口首行对上内容首行（尾巴空白只多显示几行空白，不算内容）。同时两处「内容下方空白」的口径收紧了：① 扫描从最新往回走，**还没遇到正文时看到的空行一定是内容下方的尾巴空白**（旧的 `screen_content_span` 把最后一条逻辑行一律算到屏底，于是这些尾巴空白也被落位、把内容顶出 grid）；② 删掉循环结束后那句「环顶空行再补一行」—— 若环顶那行 `wrap==0`，循环里最后一次落位已经把它写了，再补一次会在内容上方多一行空白（底部锚定时看不出来，贴顶后就把内容整体压下一行）。光标也改为同源算出：`screen_reflow_view()` 多一个 `cursor_row` 出参（`terminal_cursor_position()` 新增 `session_cursor_row`），光标落在视口里「它所在逻辑行的末行」；光标停在内容下方未落位的空行上时，落在已渲染内容的下方一行。判据：`verify_session_restore.py` A4/A5（光标就在 prompt 那一行、`HIST-01` 是标签栏下第一条内容，不再要求光标贴 `srWindow.Bottom`）+ `verify_screen_state.py` 的 reflow 用例（3 行内容在 6 行视口里落 y0..y2、光标 y3；宽视口 1 行落 y0；软换行合并落 y0）。 |
| 18 | **`cls` 之后内容没清空**（用户报，承接 #15/#17）：`session_view` 一旦在恢复时置上就**永不撤销**，而 `cls`/`clear` 只清 ConPTY 那一侧（cmd 是「EL 逐行 + ED(3) 清滚动缓冲」，MSYS 的 `clear` 是 `ESC[H ESC[2J`）。实时视图却是「恢复历史 + 可见区」的重排网格 ⇒ 可见区被清空后，恢复历史照旧从上方铺满屏幕，用户看到的就是「光标回位了、内容还在」。现在 `ED(2)`（清显示）和 `ED(3)`（清滚动缓冲）都顺手撤销 `session_view`（连同 `session_cursor_row`），视图退回普通实时屏：空屏 + 光标，历史只在回滚缓冲里。`ED(2)` 不动 `hist_lines`（xterm 语义，历史仍可用滚轮翻到）；`ED(3)` 按原样清历史 —— 与 conhost 的 `cls` 一致。判据：`verify_session_restore.py` G1-G3（真控制台 + 真 exe：`cls` 之后屏上没有 `HIST-01`、prompt 回到屏幕上方、光标就在 prompt 那一行）。 |
| 19 | **Linux / macOS 上会话恢复完全不生效**（v2.4.0 开发期引入，只有装了 libvterm-dev 的 Linux CI 量得到）：`session_restore()` 把快照挂到 `sess_pend` 上等「输出静默 150ms」再落地，落地由主循环的 `session_pump_due()` 统一做 —— `src/main.c`（Windows）每轮都问，`src/main_posix.c` 漏了这一句 ⇒ POSIX 上挂起块永远不落屏，退出存盘正常、启动却一片空白。macOS CI 之前是绿的，只因 runner 没装 libvterm-dev、T 组判据全被 SKIP。同时修 `screen_reflow_view()` 的输出网格：内容不足一屏时只写 `filled` 行、其余行留着不写，于是分屏右窗格的下半屏冒出左窗格（realloc 复用的）残字。判据：`make check-posix` 的 `palette-posix`（真 pty + libvterm）在 Linux 上 12 项全绿；`verify_pane_palette.py` 的 T16/T16c/T16d 同步改成 v2.4.0 口径（视图停在实时底部、说明行紧贴实时区、按键不跳变）。 |

> ① **零宽码点**（组合符 U+0300–036F、ZWJ、VS16、肤色修饰）在 `screen_put_cp` 里仍占一整格，显示端是 0 宽 ⇒ 帧尾光标列、选区/复制列、reflow 列都会右偏；整行写满时最右几列还会保留上一帧残字。修它要同时动解析器、reflow 与复制三处的坐标口径。
> ② **分屏（含 zoom）下的复制模式 / 历史搜索高亮 / 右上角状态徽章没有画**：`render_split_pane` 只画正文与边框，帧尾 split 分支在 `g_copy_mode` 时直接 `?25l`。键盘仍在移动一个看不见的选区、Enter 仍会复制。要么把选区/高亮搬进分屏路径，要么分屏时禁用复制模式并提示。

**v2.3.6** —— 用户报「不支持传递图形协议」：`img2sixel` / `kitty +kitten icat` / `imgcat` 在本复用器里什么都不出现。原因是这一层把未知序列丢掉，而图形协议（sixel 的 DCS、kitty 的 APC、iTerm2 的 OSC 1337）正好是「未知」的三种。现在解析线程旁边挂一个小判定认出它们、整段原样收下，在主线程发完本帧差分之后按宿主坐标写出去 —— 实时直通，不进历史（滚动或缩放之后图像消失是可接受的口径）。Windows 侧另加 `PSEUDOCONSOLE_PASSTHROUGH_MODE`（0x8）：不加它，in-box conhost 会自己把 sixel 与 kitty 剔掉（微软那边是 issue #1173，至今没放行），我们转发得再干净也到不了宿主；该位只在 Win11 22H2（build 22621）以上存在，所以「带位试建、失败立刻退回不带位」。

| # | 内容 |
|---|---|
| 1 | `src/vt.c`：图形序列采集状态机（三种协议、ST/BEL 两种收尾、`File=` 锚定判定、`graphics_max` 上限、中途出错整段丢弃）+ 每窗格 16 条的转发队列 |
| 2 | `src/render.c`：锁内取出队列并按「本帧该窗格的首行/首列」换算宿主坐标，帧尾统一 `host_write`；不在实时视图（正在回看）就不发 |
| 3 | `[general] graphics` / `graphics_max` / `conpty_passthrough` 三个 ini 键（读得进来、`save_config()` 也写回去），行为页第 7 个开关直接切 `graphics` |
| 4 | `src/conpty_loader.c`：`RtlGetVersion` 取 build 号 + `conpty_passthrough_wanted()` / `conpty_passthrough_tri_from_text()` 两个纯函数（进 `make verify-loader` 的单测），带位失败自动退回 |
| 5 | 判据：`make gfx-posix`（采集状态机 33 条定点断言，无外部依赖）+ `verify_pane_palette.py` T18a-T18f（真 pty 查宿主原始字节流；T18a 拿 v2.3.5 的发布档跑是红的） |

三个坑都是「静默什么都不发生」型的，靠定点单测才当场抓到：① kitty 的载荷态跳到一个 switch 里不存在的状态号（走 `default` 被清态）；② `File=` 的模式串写成大写开头、与统一小写后的输入永远配不上（原来靠「4KB 内没认到才丢」兜住，改成锚定判定后立刻暴露）；③ iTerm2 用 `ESC \` 收尾时忘了把 `\` 一起收进缓冲 ⇒ 发出去的是**没有结尾的 OSC**，宿主的解析器会停在半截上、把之后每行文字都当载荷吃掉。

> **实测补充（2026-11-22，Windows 11 build 26200，in-box conhost）**：`conpty_source.log` 里 `pas=1`（`PSEUDOCONSOLE_PASSTHROUGH_MODE` 已被接受、`CreatePseudoConsole` 成功），但 **DCS（sixel）与 APC（kitty）仍然到不了本进程**：`TERMUX_DUMP=1` 时 `termux_dump.log` 里连一个字节都没有（`ESC P zzz ST` / `ESC _ XYZ ST` 这种最小序列也一样被吞），`WriteFile` 与 `WriteConsoleW` 两条写入路径都试过。只有 iTerm2 的 OSC 1337 能过 —— 而它在 passthrough 关掉时也能过，说明这一位的实际效果在本机为零。结论：**Windows 上目前真能用的只有 iTerm2 协议**；要 sixel/kitty 也通，得把窗格的 ConPTY 换成 Microsoft Terminal 那一份 `conpty.dll`/`OpenConsole.exe`（本仓库的 `TERMUX_CONPTY=dll` / Plan A 路径），改本仓库的代码补不上这一层。Linux/macOS 侧不受影响（pty 是原样字节流）。


**v2.3.5** —— 拿 v2.3.4 上 Windows 真机试过的回报是「这次没有闪一下了，但是没有历史」+「没有记录终端」。顺着这两句查到：v2.3.4 为了「恢复了但还没显示就退出」在 `session_flush_now()` 最上面加了一句会**无条件拿锁**的落地调用，而那支函数正是 Windows `CTRL_CLOSE_EVENT` 处理器里调的 —— 那一刻 ConPTY 读线程多半正持着 `g_mux.cs`，处理器就此挂住，系统几秒钟后强杀进程 ⇒ **一个字都没写**；于是下一次启动既没有历史可恢复（不闪了），也再攒不出快照。

| # | 内容 |
|---|---|
| 退出路径只限时等锁 | `session_pump_pending_all()` 从 `session_flush_now()` 的函数头**挪进 `if (locked)` 里面**（持锁调用，`sess_apply` 重入同一把可重入锁，安全）；拿不到锁就照旧用上一次采集的那份落盘 —— 该函数自己的注释早就写着「死等等于把退出路径挂在锁上」，v2.3.4 亲手违反了它。 |
| 落地不再只认一条读取路径 | 挂起块原本只在「读线程收到该窗格第一帧」那一刻落地；Windows 的 ConPTY 起 shell 时连着来好几帧（首帧 + resize 后整屏重打），任何一帧没走那个调用点，快照就烂在挂起态里 = 「没有历史」。现在主循环每轮问一次 `session_pump_due()`：武装着且过了 400ms 宽限期就地补上（与读线程那条同锁语义；两条都在，谁先到算谁）。 |
| 新判据：静态那条才是 catcher | `tools/check_exit_path_locks.py`（已挂进 `make check-posix`）抽出 `session_flush_now` 的函数体，要求 `TryEnterCriticalSection` 之前不出现无条件 `EnterCriticalSection(`、`session_pump_pending_all()` 只能出现在 `if (locked)` 内、并且这两件事都得还在（不许为了绕开锁把功能整个删掉），另加一条「主循环必须问 `session_pump_due()`」。**拿 v2.3.4 那份 `src/session.c` 跑它是红的**（`session_pump_pending_all() 出现在 if (locked) 之外`），本树绿。行为侧新增 T17：让 shell 正刷 400 行时发信号 ⇒ 进程须几秒内自退且档里有那些行；POSIX 上信号不跑在处理器里，多半挂不住 ⇒ T17 是护栏，catcher 是上面那条静态判据（这点写在这里，不含糊）。 |
| 顺带修的沙箱坑 | 判据依赖的 `tools/vmini` 丢了可执行位 ⇒ `PermissionError`，`chmod +x` 补回（与产品代码无关，记一句免得下次再查）。 |

**v2.3.4** —— 按 Windows Terminal 的做法把「恢复的历史被首帧盖掉 / 必须滚动才看得到」这两条真正修掉：快照**改排在窗格第一帧输出之后**落地，视图**按绝对行锚定**到快照第一行。

| # | 内容 |
|---|---|
| 顺序（治「闪一下就没了」） | Windows 上 shell 起来那一帧，ConPTY 会重绘**整个视口**；快照若是先落进去的那批行，就被这一记原地盖掉 —— 这是 v2.3.0~2.3.3 反复没修好的那一半（Linux 的 pty 不重绘整屏，所以本地判据量不到）。现在 `sess_feed` 不再当场上屏，而是把这块文本**挂起**在该窗格上，等它收到第一帧真输出、并且这一帧已经落屏之后，才接上去（`src/pane.c` 读路径里的 `session_pump_pending`）⇒ 快照成了屏上最后被写入的一批行，没有任何东西再盖它。对标 `microsoft/terminal`：`TermControl::_InitializeTerminal` 是「有 `_restorePath` 就先把 buffer 恢复出来，否则才 `Connection().Start()`」（`TermControl.cpp:1402-1408`）—— 同一条不变量「恢复与首帧不撞车」；我们没把 `create_pane_shell` 拆成「建屏」+「起进程」（两平台各约 150 行启动路径，风险不对等），改排顺序拿到同样的效果，且对任意长度的历史都成立。兜底：`session_save()`/`session_flush_now()` 采集之前先把挂起块落地（否则「恢复了但还没显示就退出」下一轮会丢），窗格关闭时丢弃它。 |
| 绝对行锚（治「要能滚动才看得到」） | 说明行回到块首，视图锚定到它：`Pane.rf_anchor` 存的是**reflow 显示行的绝对下标**，`render_split_pane` 每帧用**当前**内容高度换算成 `scroll_offset`（= WT 的 `UserScrollViewport(viewTop)`：`_scrollOffset = realTop - viewTop`，`Terminal.cpp:1107`；新输出到达时 `_PreserveUserScrollOffset`（`:1096`）按视口位移补偿 —— 我们原先把 vo 一次算死，shell 每出一行视图就被顶偏一行，说明行正好被推出屏外）。换算出的 vo 恒 ≤ `screen_scroll_limit` ⇒ 既不用放宽 render 的 vo 夹取，也不碰 `screen_reflow_height()`「首末内容之外的空白不落位」那条（v1.8.52 靠它避免「历史开头一片空白」）；上一轮「垫一排空行凑 vo」就是撞在这两条上，已作废。 |
| 按键即让位 | 摊开的是**视图**不是模式：按任意键（`write_to_pane`）或滚动一次，就交还实时底部，键本身照常送进 shell，一个字节都不吞（= WT 的 `Terminal::TrySnapOnInput`，`Terminal.cpp:495`，默认开）。`switch_pane` 在锚定期间不再顺手把 vo 清零 —— 否则 `session_restore()` 末尾那一下落焦刚设好的视图就被抹掉。 |
| 这一版终于能在本地量到 | 新增 T16c：用 `$ENV`（dash 交互 shell 的启动脚本）让 shell 在起完提示符之后**自己**输出「`ESC[2J ESC[H` + 逐行 `ESC[r;1H ESC[2K` 重绘 24 行」—— 纯输出侧、不经按键，正是 ConPTY 那一帧的形状。反向对照：拿**已发布的 v2.3.3 Linux 档**跑，这条是**红的**（说明行与最早那行一起没了），新版是绿的。T16 同时翻成「说明行在第一屏第 0~1 行 + 最早那行当场可见」，新增 T16d 钉住「按键后让位、键不吞」。 |
| 没做的（写清楚） | ED(2) 语义仍然按 v1.8.52 的口径「只清视口、不动 scrollback」，没有改成 WT 的 `_EraseAll`（把整页推进 scrollback，`adaptDispatch.cpp:735-753`）—— 那会牵动「ConPTY 重绘 ⇒ 重复入历史」一整串，单独一轮再说。Windows 侧本轮只做到**编译级验证**：交叉链是临时从 apt 缓存里把 `gcc-mingw-w64-x86-64` + `binutils` + `mingw-w64-*-dev` + `mingw-w64-common` 解到一个前缀目录里凑出来的（沙箱装不了系统包），`make all`（`-O2 -Wall -Wextra`）出 `termux.exe` 正常，`make lint-o1` 报 Windows 18 + POSIX 18 个文件 **0 警告**。本轮改动只碰已有的 C 代码路径（没有新 Win32 API），但「闪一下就没了」是否真被治好，最终仍然要你在真机上看一眼。SIGKILL / 崩溃仍然没有快照（退出时写一次）。 |

**v2.3.3** —— 用户回报「运行后闪了一下历史，但马上没了」+「内容过长，能滚动时才看得到那行说明」。这一版把恢复的**说明行挪到历史末尾**（紧贴提示符），长历史第一屏就能看到它，更早的行照旧归 scrollback。

| # | 内容 |
|---|---|
| 说明行的位置 | v2.3.0~2.3.2 把「── 上次会话的历史（共 N 行…）──」写在恢复内容的**最前面**：32 行这种长度，光正文就把 24 行的视口填满，说明行被顶出屏幕 ⇒ 用户要能往上滚才看得到它（原话）。现在改成写在**最后面**：它是恢复出来的最后一行、正对着 shell 的提示符，第一屏必定看得见；屏上同时是最新那几行，更早的在滚动缓冲里（PgUp / 滚轮回看）。判据 T16/T16b 把「第一屏可见 + 老行没被丢」两头钉住。 |
| 没做的那条（写清楚） | 「闪一下就没了」的另外一半在 Windows：ConPTY 在 shell 起来那一帧会重绘**整个视口**，落在视口里的恢复内容会被原地盖掉（Linux 的 pty 不这么干，所以本仓库这套判据量不到）。真正的解法是把灌历史**推迟到窗格第一帧真输出之后**（需要主循环里加一个 pending 钩子），或把整块内容垫进 scrollback 再摊开 —— 后者实测要跨过 `screen_scroll_limit` 的 vo 夹取和 `switch_pane` 的复位，画面会停在半中间，已撤销。这一半留给带 Windows 现场的一轮，不拿「Linux 绿」冒充「Windows 好使」。 |

**v2.3.2** —— 会话恢复的「看不到效果」这一类补三处：`session` 默认改成**开**、快照**按最新那份**发现（换 exe 文件名不再等于丢历史）、没读回来时**在屏上说一行**。

| # | 内容 |
|---|---|
| 默认开 | 用户连着两轮说「没有成功恢复」。现场里最常见的一种解释根本不是 bug：`session` 默认 `off`，没手动开过就一个字节都不写，而「没开」与「坏了」在屏上一模一样。v2.3.0 当时按「不碰任何人的现有行为」选了默认关，这一版反过来：功能默认生效，ini 里 `session = off` 照样能关（值写坏也当开，因为那行存在就说明想开）。 |
| 快照发现 | 写仍然只写 exe 同目录的 `termux.session` 一份（「退出只写一次盘」这条口径没变）；读的时候改成拿「exe 目录里所有 `*.session` + 主目录 `.termux.session`」比最后修改时间取最新。动机：Release 的产物名带版本号（`termux-2.3.1-windows-x64.exe`），换版本 = 换文件名 = 快照落在上一个名字旁边，下一次启动按固定名字找不到 ⇒ 看着像「没存」。POSIX 侧用 `opendir/stat`，Windows 侧用 `FindFirstFileW/GetFileAttributesExW`，同一套判定。 |
| 说了再走 | 三种「什么都没恢复」以前都是静悄悄的：没有快照、快照读不认（版本不认 / 结构坏 / 空档）、目录写不动。现在前两种各打一行说明（`── 会话：…──`），并且这类说明行**存盘时剔掉**，不会被当成历史一轮轮攒下去。判据把「提示行只出现一次、且下一轮不会被当成历史」钉住。 |
| 默认开顺手暴露的 CI 互污 | `session` 默认开之后，凡是【直接跑仓库那支 exe】的判据都会在 exe 旁边留下/读到 `termux.session`：`make check-posix` 里的 lastcol（「满宽行必须原样发到宿主」）就因为多出来的两行把渲染分块位置挪了而红 —— 上一轮跑剩的快照被下一轮灌回屏上。加了个与 `TERMUX_DUMP` 同族的把手 `TERMUX_NO_SESSION=1`（`src/config.c`，只有显式设上才生效，产品路径不动），lastcol / smoke / 非会话那几组跑之前设它；会话那几组用自己的临时目录 + ini，不受影响。`termux.session` / `*.session` 同时进 `.gitignore`（判据跑在仓库根时它真的会出现）。 |

**v2.3.1** —— 会话恢复补两刀：**点 X 关窗口也要存盘**（v2.3.0 只在退出钩子存，那种走法一次都没写 ⇒ 「没有成功恢复」），以及 **快照带上 ANSI 代码**（恢复出来是有颜色的终端，不是素色文本）。

| # | 内容 |
|---|---|
| 关窗口 / 注销也存盘 | 用户：「你这也没有成功恢复啊」。查出来的原因不在读、在写：Windows 的 `ctrl_handler` 只把 `running` 置 0 就 `return TRUE`，而系统在处理器**返回之后**立刻终止进程 —— 主循环还阻塞在 `ReadConsoleInput` 里，末尾那句 `session_save()` 永远到不了 ⇒ 点 X 关窗口时一个字节都没写下去，下次启动自然「没有上次会话」。现在存盘就在处理器里做完（`session_flush_now(1)`），Linux 的 `SIGTERM/SIGHUP` 也走同一支；`for_exit_path` 会记下「这次退出已存过」，退出钩子那一次自动跳过 ⇒ **仍然是一次写盘**。另外多一个 POSIX 把手：`kill -USR1 <pid>` = 立刻存一份但**不退出**，判据靠它端到端验「有界拿锁 + 落盘 + 进程继续跑」这套机制（Windows 没有信号，那边用的就是同一支函数，运行期只有编译级验证）。拿锁只试 200 次 ≈400ms，等不到就用窗格关闭时采过的那份落盘 —— 死等等于把退出挂在别的线程持有的锁上。仍然救不了 `SIGKILL` 与崩溃：那不是「存盘晚一点」，是根本没机会。 |
| 快照带 ANSI 代码 | 用户：「恢复要保存 ANSI 代码」。只存文本的话恢复出来是素色一片，看着就不算恢复。一格的颜色有两处来源（`cells[].Attributes` 的 16 色 + 下划线，和平行的 `fg_rgb/bg_rgb/rgb_valid` 真彩），存的时候按格比这五元组、只在变化处发 SGR。**刻意不借** render.c 的 `emit_attr16`：那条会把 16 色按 `[theme] pane_*` 换成真彩，焊进档里就换不了主题了 —— 存程序原本发的索引色（默认前景发 `39`、默认背景发 `49`），读回来由当前主题重新上色；默认属性一格一个字节都不发，否则满屏 `\e[0;37;40m`。文件格式仍是一行一条记录 ⇒ ESC 写成 `\e`、反斜杠写成 `\`，版本行升到 `s 2`；`s 1` 的老档照旧恢复且**不做转义还原**（否则用户路径里的 `C:\e` 会被当成 ESC）。单行 8000 字节的上限现在把颜色码也算进去。 |
| 长度口径：估大 == 抄到垃圾 | 新写的第一版 `sess_row_text` 返回「转义后的估算长度」（每字节 ×2），调用方拿它当实际长度 `sbuf_add` ⇒ 多出来的那几个字节是缓冲尾巴上的陈旧内容，实测档里存成 `REDMARK77\0DMARK77`。改成返回**实际追加的字节数**；判据 T10 用精确等式钉住（红行 = `\e[0;31;49mREDSAVE61\e[m`，一个多余字节都不许有）。 |

**v2.3.0** —— 加了「退出时保存终端」：`[general] session = on` 之后，退出那一刻把每个窗格的文本历史和标签/分屏布局写进 `termux.session`，下次启动读回来并标一行「上次会话的历史」；顺手把行为页上被无谓挡掉的 `A/B/K/W/M` 换页键还回来。

| # | 内容 |
|---|---|
| 退出存盘 / 启动恢复 | 用户：「关掉终端，里面打过的东西就全没了，能不能后台运行、保存终端」。口径是**先做存盘恢复**（入口 = 设置 → 行为页第 6 个开关 + ini `session`，默认 `off`；真正的常驻后台进程另开版本，本仓库现在一个 socket / 命名管道都没有）。存的东西：每个标签页的锚点色 + 分屏树（`v50pp` 这种前缀式，数字是左/上侧占比）+ 每个窗格的**逻辑行**文本 + 当时聚焦在哪一格。三个不显然的做法：① 采集点不在退出钩子，而在 `pane_mark_dead()` / `close_pane()` 的**开头** —— 窗格的 `ScreenBuffer` 就在 `close_pane` 里被 `screen_free()` 掉，等主循环退出来到退出钩子时历史早没了（第一版就是这样存出一个空文件），所以改成「窗格要被拆掉的那一刻先在内存里留一份，落盘仍只在退出时一次」；② 存逻辑行而不是屏幕物理行，读回时由引擎按新宽度重折 ⇒ 100 列存的历史在 40 列终端里读回来不会腰斩；③ 文本从 `cells[]` 取时要跳过宽字符的**次格**（BMP 宽字符次格是 0、emoji 是低代理），当成空格就会把「汉字」存成「汉 字」，中文历史每轮胀一倍。上限：每窗格 4000 行、单行 8000 字节、整档 6 MB，屏底的空行不进档，上一轮那句说明行也不会被当成历史再存一遍。恢复失败一律当「没有快照」：坏档 / 版本不对 / 树语法错都只影响这一个标签页，绝不让启动挂掉。 |
| 行为页的字母挡位 | v2.2.0 把 `A/B/K/W/M` 列进行为页的「本页已占用」名单，好让换页字母让路 —— 数错了：行为页只认 `ESC/↑↓←→/Space/Enter`，那五个字母在这页什么都不做，结果白挡掉一半换页键（`A` 换不到外观页）。名单删到只剩条目管理页真正占用的 `S/A`，并加判据钉住「行为页上按 `a` 必须换到外观页」。 |

**v2.2.0** —— 启动页补上快捷键（`F1` 与 `S`，顺手修掉 `[A]` 那个假标签）；条目管理页中间那段空缺填掉、动作条与提示行钉在列表底下；「预设方案」点名字改成打开列表；拖动分隔条改成即时重排；`[+] 新建条目` 失色修好。

| # | 内容 |
|---|---|
| 启动页有了快捷键 | 用户：「启动页连个快捷键都没有，`[A] 外观 / 主题` 还是假的」。三件事叠在一起：① 侧栏六行里只有五格写了记号，启动那行是 `  启动 (Startup)`，一个键都没绑；② `[A]` 那行写着记号却从没绑过字母（只有 `F2` 能用）⇒ 画着能按、按了没反应；③ `M/A/K/B/W` 这几个字母**只在启动页**认 ⇒ 进了别的页就按不回来，只能一路 `←/→` 或 `Esc` 退出去重进。现在 `g_settings_nav_letters[]` 把六个字母在所有设置页统一认（`F1..F5` 照旧，任何一页都能按），记号位与侧栏文字共用 `sb_label[]` 一份表 ⇒「画在一处、点在另一处」这一类从根上没有；字母被**当前页**自己用掉时让路（条目管理页的 `S` 仍是「设为启动默认」、`A` 仍是添加，行为页的 `A/B/K/W/M` 仍是单键开关，那两页换页请用 `F1..F5`），判定用 `!is_ctrl && !is_alt`，不动命中判定的输入时序。 |
| 条目管理页那 4 行空缺 | 用户：「条目管理中间有一段很大的空缺」。根因是这一页的行号在**渲染、命中、滚动条、页脚读数**四处各抄了一份常数（表头 / 首条 / 动作条 / 提示行都是写死的数字），首条从第 10 行提到第 6 行之后没人再对齐全套 ⇒ 说明行与表头之间空 4 行。现在 `SETTINGS_MANAGE_HEAD=5 / ITEM0=HEAD+1 / BAR(n)=ITEM0+n+1 / HINT=BAR+1 / TAIL=2` 一份宏，四处都从它推（`settings_manage_row_view`、`settings_manage_natural_at`、`settings_page_band_raw`、`settings_page_mark`），末条行号由条目数现算（`settings_manage_last()`），不再拿 26 硬夹。 |
| 动作条与提示行钉底 | 省行数是对的，但 `[+] 新建条目 / [P] 预设库 / [设为默认]` 与提示行原本算在**可滚内容**里 ⇒ 条目一多它们就滚不出屏（要点新建得先把列表滚到底，而滚到底又被「聚焦行必须可见」的夹取挡在中间）。现在这两行钉在可见带底下（`SETTINGS_MANAGE_TAIL`）：列表短的时刻在末条下面一行，列表长的时刻在倒数第二、最后一行，一行的条目地方都不占。顺带把页脚那截 `(3-9/12)` 的行窗读数收进同一支 `settings_page_vis()` —— 以前只有滚动条那边减了 2 行、读数没减，报出来的带比画面宽两行（照着它去点第 10、11 行，点到的是按钮和提示，不是条目）。 |
| 「预设方案」点名字 | 用户：「点 GitHub Light 也可以打开预览」。以前名字那一段是「直接换到下一个方案」，而 `‹ ›` 两格才是上一个 / 下一个 —— 结果想挑个方案只能一遍遍点、看不见全集。现在点名字 = 打开方案列表浮层并把光标停在**当前**那条上（所见即所朝），`Enter` 应用；只有 `‹ ›` 两格仍算上一个 / 下一个。两格的列位由 `settings_pane_scheme_arrow_col()` 给（`main_left+11 / +28`），渲染与命中同出一处，漂了就红。 |
| 拖动分隔条即时重排 | 用户：「拖动分隔条时改成即时修改渲染」。v2.1 早期为了「一次拖动把 scrollback 从 93 行吃成 0」把两侧一起冻结到松手才 resize，代价是拖动途中画面纹丝不动。现在改成**拖动中就重排，但每 90ms 最多提交一次**（`SPLIT_DRAG_LIVE_MS`），松手时再无条件补最后一次 ⇒ 快速一划不会连着发几十次 `ResizePseudoConsole` / `TIOCSWINSZ`，慢速拖动能实时看到结果；历史不被吃这条仍由 `hist_lines` 与 `scroll_offset` 的原式子守。按用户要求**不加** ini 开关。实测：12×100 分屏后按住分隔线往左拖 6 格，**未松手**右窗格 `stty size` 已经从 50 列变到 57 列，松手后仍是 57（不反弹）；改前的二进制同样三个读数是 50 → 50 → 57。 |
| `[+] 新建条目` 失色 | 用户：「没有前景色、背景色、也没有 hover 色」。不是没写样式：动作条那一行的样式段正好落在窗口左边界那一格上，`hcut()` 的 `used > from` 条件把「从第 0 列起笔的第一段 SGR」整段丢掉 ⇒ 后面所有文字都拿默认色画（`[P] 预设库`、`[设为默认]` 跟着一起失色，hover 换底也看不见）。现在 `hcut()` 把「起点之前已经生效」的那截样式带到裁切结果里，实测未 hover 是 `48;2;033;038;045` 底 + `38;2;063;185;080` 字，划过去底色换成 `63;185;080`。两处颜色都是已登记的主题字面量，没有新增用色。 |
| 回归判据 | `tests/verify_pane_palette.py` 新增 **R20–R24** 共 13 条（R20a 四条按键路径、R20b `S` 不被抢走、R20c 侧栏 `[S]` + 六名同列、R21 两档终端高度、R22 按钮上色与 hover、R23a/b/c、R24 拖动即时重排），全量 **176 条全绿**（4 条 SKIP 是 libvterm 相关的老组）。拿去跑 **v2.1.9** 的二进制（对照用的那份是从 `de58160` 现编的，与 Release 那版源码同源；tag 上多的 `218d2f6` 只动了判据没动 C）⇒ 恰好 12 条红：R20a×4、R20c、R21×2、R22、R23b、R24，加上新排版打红的既有两条（J1 文案、Q7 行窗）；R20b / R23a / R23c 在两版都绿 —— 它们是「别改过头」那一侧的护栏（`S` 仍归本页、箭头列位与命中同源、箭头仍是换方案）。四条被新排版打红的既有判据是**逐条量过屏幕**才改的，不靠放宽不等号变绿：M3 详情页原先传的 `ini=ini3` 其实是 E3 用例剩下的「ini 文件内容」串（里面根本没有 `[menu]` 段 ⇒ 条目数 0），「能不能滚到第 3 个字段」只是碰巧成立，现在自造三条菜单的 fixture 并改判「基线可见标题 + 前三个字段而按钮在带外 / 滚五下标题出屏、按钮进来」；Q3 的「轨道下端」随可见带从第 11 行挪到第 9 行（点第 10、11 行现在点的是按钮与提示）；Q7 改成量「`▶[9]` 停在可见带末行、它下面紧接的一行就是动作条」；J1 认新文案子串。R24 量的不是画面而是**子 pty 的宽度**（`pane_resize_to` 里 `TIOCSWINSZ` 与本地 `screen_resize` 同帧 ⇒ 窗格里 `stty size` 报的列数就是「模型有没有跟上」），拖动途中每一格用一次捕获边界隔开（间隔远大于 90ms 节流）。没装 `libvterm-dev` 的机器一律打 SKIP 而不是崩：`TERMUX_NO_VTERM=1` 本机复跑 50 ok / 55 SKIP / 0 FAIL。 |

**v2.1.9** —— 淡入「只碰浮层自己那几格」；气泡换行重播一次；设置页左栏选中行常态带底色、划过的行也亮，名字一律同列。

| # | 内容 |
|---|---|
| 气泡不再挡旁边 | 用户：「气泡淡入把旁边不该挡的地方挡住了」。v2.1.8 的淡入是**按行**取增益的（`anim_gain(row, …)`，作用域 `anim_row_active` 也只比行号），于是气泡框那一行的**整行**都被混向页面底色：框左边的侧栏正文、框右边的 `[↑][↓][改][删]` 尾巴一起变淡，看起来就像被框盖住。现在浮层登记自己的**列窗口**（气泡记 `left … left+bw-1`，toast 记 `tcol … tcol+box_w-1`），`anim_fade` 解析行定位时把列号也读出来，窗口外的 chunk 一律增益 1000（一格不动）。 |
| 换行要重播一次淡入 | 用户：「悬停提示没有淡入」。上一版为了「不一路闪」刻意让指针扫过多行不重播，结果是**只有第一次**出现看得见动画 —— 已经停在一行上再挪过去就一帧都不淡。现在状态键里带上气泡锚定的那一行（bit 12..16）：从无到有、或换到别的行，都重起一段 110ms 淡入；**同一行里**鼠标再动不改键 ⇒ 不会一个事件闪一次。 |
| 侧栏选中行平时就有底色 | 用户：「设置面板左边要 hover 有颜色」。v2.1.6 曾把侧栏的 hover 底色整条撤掉（「不要一条一个颜色、不要 hover 背景」），做完之后侧栏连一点鼠标反馈都没有。现在按现在的要求改回来：**当前页那一行常态**用 `TH_ACCENT→TH_BG1 45%`（`022;062;128`，右表选中行同款），**鼠标划过的行**用 `TH_BG1`（`022;027;034`），两者同时命中时保留常态色（不让 hover 把「你在哪一页」冲掉）。底色铺满整行到分隔线前一格，分隔线那一列不碰。字色仍是「六个入口同色」—— v2.1.6 这一半保留。两处底色都是**已登记**的主题字面量，没有新增用色 ⇒ 改 `[theme]` 的人会跟着变。 |
| 「▶ 启动」的名字与别条同列 | 侧栏选中别的页时写成 `" ▶" + label+2`，▶ 直接和 `[A]` 挤在一格后面；而启动行拿 1 格的 `%s` 去顶别人 3 格的 `[X]` ⇒ 名字比其余条目靠左两格。现在六个入口一律「两格缩进 + 四格记号位 + 名字」，名字都从第 7 列起。 |
| 回归判据 | **R17**（淡入不得碰气泡列范围外的格子）、**R13c**（toast 同一条款，按横条实际宽度量列窗口）、**R12c** 判据反转成「换到别的行必须重播」、**R18**（一次触发一段：`一次 / 同行再动 / 换行` 三种鼠标序列的「混合帧数」必须分别是 一段 / 仍一段 / 两段）、**R19a–e**（六个入口名字同列；选中行不 hover 也有底色且铺到分隔线前一格；其余入口平时仍不涂底；划过的行才亮底、且不冲掉选中行底色、分隔线那列仍是 `│`；hover 的列范围与命中范围一致）。列窗口与宽度全部从字节流量出来（`┌───┐` 的起止、行尾复位序列之前的可见宽度），不照抄 C 里的公式；宽度一律按**显示列**量 —— CJK 占两格，拿字符下标当列号会差一格（本机就是这么错过一次）。O 组「侧栏那一段只许是侧栏自己的串」原先是手写白名单 + `startswith`，文案一改就整组假红 ⇒ 改成从 `src/render.c` 的 `sb_label[]` 现抽现比，并把「被 `sidebar_clip` 裁过的每个前缀」都算合法（窄终端必然要裁），外来串照旧拦得住。整套判据拿去跑 **v2.1.8** 的二进制 ⇒ 恰好且只有 R12c / R13c / R17 / R18 / R19a / R19b / R19d / R19e **八条红**，与本轮四件事一一对应（R17 越界 chunk 42 个、R13c 越界 7 个、R18 三种序列都是 21 帧、R19a 实测 `[5, 7]` 两列不齐）；R19c「其余入口平时不涂底」在两版上都绿 —— 它是防止改过头的那一条。两条判据自身的毛病也一并记在这儿：① 新增的静态判据在 `rA_ck` 之外直接索引了屏幕行数据（`side0[...]`），没装 libvterm 的机器上那份数据是空的 ⇒ CI 的 macOS runner 上 KeyError 把整个作业带崩（本该打 SKIP），现在屏幕量取不到就走 `ok_side` 空值分支、五条 R19 一律 `[SKIP]`，`TERMUX_NO_VTERM=1` 在本机复跑确认；② `rA_span_cols` 的切片起点带进了一个从 `main()` 漏出来的循环变量，本机不报错却把 toast 横条量成 35 列（真实 27）—— 修完才是第 37~63 列 ⇒ 「判据打出的数必须和另一侧几何对得上」，不然绿也没意义。 |

**v2.1.8** —— 动画补上两处「看不见」的地方：切换标签页整页**左右滑入**，悬停气泡与底部提示条**淡入**；淡入的基准从「向黑压暗」改成「向页面底色混合」。

| # | 内容 |
|---|---|
| 切标签 = 整页横滑 | 用户：「切换标签也要有一个左右滑动的动画」。原先标签切换是瞬间换掉分屏树的根（`split.h`：切标签页只是换 root），0 帧过渡。现在按「新标签在旧标签的左边还是右边」定方向：往后的标签从**右**推进来、往前的从**左**进。做法是在交给帧差之前重写这一帧的正文：每条行定位（`ESC<行>;<列>H`）的列号加上本帧位移，落到屏外的格子直接不发 ⇒ 行宽永远不超过屏宽（不会折行溢出），命中的矩形、输入时序一个字节都没动。只有空格的铺底/清行 chunk 故意不参与位移，所以页面没推进来的那一截是干净的底色，不会露出上一页的残留。位移与亮度共用同一条缓动曲线、同一个 15ms 分片 ⇒ 收尾同帧，不会出现「亮到位了还在滑」。 |
| 淡入改成「向底色混合」 | 用户：「气泡的淡入完全没有看出来」。查下来是两件事叠一起：① 悬停气泡（`render_settings_tooltip`）与底部 toast 原先**一帧动画都没有**（状态键刻意排除 hover，它们按设计就是瞬现瞬隐），② 旧的淡入是「向黑压暗」，小浮层是实心底色画在页面上，压暗 25% 仍然是个完整的框。现在 `c = 底色 + (c - 底色) × 进度`：浮层/气泡第一帧几乎与页面同色，是真的「浮出来」。增益 1000 时该式是整数恒等 ⇒ 静止那一帧逐字节不变；只认 3 位十进制分量的写法，**没有新增字面量颜色**，`g_theme_refs` 不用登记。 |
| 气泡 / toast 只淡它自己那几行 | 状态键加两位「本帧画没画气泡 / toast」，于是从无到有的那一帧起一段 110ms 淡入；指针在行与行之间扫过去不重播（键不变 ⇒ 不会一路闪），消失仍是即时（淡出在终端里只会读成整屏闪一下）。动画期间只重写气泡/toast 占的那几行的颜色数字，其余行一格不动。 |
| 动画触发点上移到帧尾 | v2.1.7 的起动画挂在 `render_settings_panel` 出口，切标签时整帧可能根本没有面板 ⇒ 整段判断移到 `render_screen` 帧尾（`theme_remap` 之后，混合基准才是主题色）。分屏时也不会再出现「一个窗格的分支把状态冲掉 ⇒ 动画自我重启、屏幕永远留暗色」。`[general] anim = off` 时这些代码一帧都不执行。 |
| 回归判据 | `tests/verify_pane_palette.py` 的 **R 组**扩到 26 条判据（24×100 主档 + 12×100 / 24×40 两档，连多档一起跑出 28 行结果）：滑动不数像素，而是拿「整屏文本套一条闭式位移公式」找唯一解（方向与列数一起出来）；淡入用「`off` 与 `normal` 两次捕获的逐行颜色差集合」；「标签栏只跟着亮、不跟着滑」用「按行定位切段之后数可见字节」；再加一条「动画帧的字节流里不许出现 NUL」—— 动画会改写长度，长度与内容不吻合时缓冲尾巴会被当成光标段发给终端（画面看着正常，因为终端把 NUL 吞了，只有数字节才抓得住）。整套判据拿去跑 **v2.1.7** 的二进制 ⇒ 恰好且只有 R8 / R8b / R10b / R11 / R12 / R12b / R12c / R13 八条红；拿去跑本轮修 NUL 之前的那一版 ⇒ 只有 NUL 那条红。判据一律不读 C 的实现细节，也不放宽判据掩盖回归。没装 `libvterm-dev` 的机器（CI 的 macOS runner）上，要拿真实帧回放的屏幕级几条打 SKIP 而不是拿空帧假红、也不是拿 `None == None` 假绿；字节级的两条（CUP 列号、NUL）照常硬判 —— （`TERMUX_NO_VTERM=1` 在本机复现过一遍：SKIP 与硬判的分界正如预期）。`anim` 的毫秒数那条换了两次量法才站得住：① 原来数「最后 12 帧里出现过几种颜色」，慢机器上三档一起撞在窗口上限（CI macOS 实测 7 / 10 / 10）；② 换成「一次翻页 + 整场窗口数压色帧数」，又多出一个假倒挂 —— 时长越长，越多收尾帧「淡到与真色四舍五入相同」就不计数了（macOS 实测 4 / 7 / 6，200ms 反而比 110ms 少）；③ 定稿是分两头量：60 与 110 用压色帧数（两台机器都是 4 < 7），110 与 200 用整场帧数（本机 2 < 6 < 9 ≤ 15，只要求「不少于一秒里一直在重绘」）。两头都写进判据名里，日志上能看出哪一环是按什么量的 | |

**v2.1.7** —— 设置页的过渡动画：切页与浮层不再硬切，改成 ~110ms 淡入，`anim` 可关。

| # | 内容 |
|---|---|
| 为什么是「压暗再亮起」 | 终端没有半透明，也没法往正在绘制的帧里插帧 ⇒ 「淡入」唯一可行的做法是**把这一帧真的写给终端的颜色按一个增益压暗**，再用几帧回到原色。实现只挂在 `render_settings_panel` 的出口一处：状态键（当前页 + 哪个浮层开着）与上一帧不同就起一段过渡，然后把这条尾巴里出现过的 `\x1b[038;2;RRR;GGG;BBB` / `48;2;` 三元组按**所在行**的增益缩放（行号直接从尾巴里的 CUP 读）。缩放是**就地改那 9 个数字、长度一字不变** ⇒ 行尾对齐、限宽开窗、悬停气泡登记一概不动，也没有新增字面量颜色（`g_theme_refs` 的主题反查不受影响）；位数不是 3 位的写法直接放过，最坏是那一处不淡入而不是画花。 |
| 两种曲线 | 左栏入口点击、`F2`–`F5`、`Ctrl+↑/↓`、`Esc` 回启动页、命令面板跳页 ⇒ **整页均匀淡入**，起点 3/5 亮度（压到 1/4 会读成「闪一下黑屏」）。预设库 / 配色方案列表 / 十六进制编辑框出现时 ⇒ **自上而下逐行点亮**：每行一条自己的时间轴，越靠下越晚开始、但都在同一帧收尾，所以收尾不会齐刷刷跳一档。滚动**不加**动画（滚轮本来就是一格一格反馈，加了只觉得迟钝）。 |
| `anim` 开关 | `[general] anim = off \| short \| normal`（默认 `normal`；也可直接写毫秒数，上限 600）。`off` 时整段逻辑一帧都不执行 ⇒ 输出与没有这个功能时逐字节相同。动画期间靠 `needs_redraw` 把主循环的等待降到 8ms、渲染限流 12ms，实测约 8ms 一帧、110ms ≈ 7 档；亮度按 15ms 取整分片，同一片内的多余帧与上一帧逐字节相同，直接被帧差吞掉，不产生额外流量。 |

**v2.1.6** —— 设置页这一轮的六条反馈：滚动条改成**与终端原生滚动条一模一样**（靠近才出现、按距离渐变），左右两栏**全部交给滚动条管理**（不再钉住任何一行），侧栏去掉花色，条目行支持双击进编辑。

| # | 内容 |
|---|---|
| 条子外观照搬终端 | 用户：「滚动条要像正常终端的滚动条一样，有接近时的渐变等等」。设置页那三根条子（右栏纵条、面板底行的横条、极矮档侧栏那根细条）现在与终端正文**共用同一支画笔** `sb_paint_cell()`：指针进入条子 **10 格以内**才画、按距离走 `g_sb_grad[11]` 的 11 档渐变、滑块 = **整格换底色**（不再写 `█` 字符）、指针压在滑块上时整格反白、指针一走整条消失。`g_sb_grad` 与 `sb_custom_thumb/_track` 上移到文件前段，两处共用一份，`[theme] pane_scrollbar_thumb/_track` 的自定义色照样同时生效于终端与设置页。为此把终端侧原本内联的两处绘制（分屏 / 整屏）也改调这支函数 —— 画法是同一份代码，不存在"设置页自己一套样式" |
| 右栏整页横向滚动 | 「右侧太窄没有滚动条」的正解不是"把字挤小"，而是**让被裁掉的部分滚得回来**：右栏每一行先进一块**画布缓冲**（`settings_line_*` 发射器），再按横向偏移开窗写到屏上。画布宽度由本帧最宽一行的自然宽度**自动测出**（不给每页写宽度表），所以横向滚动条的行程与内容一字不差；行尾那三个 `...` 仍在（视觉线索），全文照样有悬停气泡。`Shift+滚轮` 与底行那根横条都能滚，两者共用 `g_settings_hscroll[]`。只有"画布比视口宽 6 列以上"才开横滚 ⇒ 80/100/120 列基准排版零改动 |
| 不钉任何一行 | 「加滚动条指的是完全由滚动条管理」——**左右两栏都是**。左侧栏把「导航选项 / 分隔线 / 启动 / 条目管理 / A / K / B / W / 保存」当成一个 9 行的列表整体滚动（以前「启动」永远占最顶端那行、`[Ctrl+S] 保存配置` 永远钉最后一行）；右栏同理：标题行能滚出顶端，提示行不再被兜到屏幕最后一行。行窗口标记 `(a-b/N)` 只画在提示行身上，提示行滚出屏幕就没有标记 —— 位置改由条子的滑块说明（与终端同一套语义） |
| `-1` 行号的残缺 CSI | 提示行不再钉底之后，"滚出可见区 ⇒ 行号 -1"这条路径第一次真的会被走到：`snprintf("\x1b[%d;%dH", -1, 91)` 生成 `\x1b[-1;91H`，vterm/终端把它当残缺 CSI，屏幕上直接掉出 `;91H(9-17/20)` 这种残渣（12×100 外观页实测）。现在 `settings_scroll_mark()` / `settings_hscroll_mark()` / 画布发射器 `settings_line_begin()` 三处一律拒绝行号 <1，外观页 hex 编辑那一行也自己看住行号 |
| 键位页在窄终端不再甩行 | 40 列时键位页能把 `改]]` 甩进侧栏（v2.1.5 的 `keys_widths()` 用 `avail = host_cols - main_left + 1` 分档，比发射器的真实预算**多算两列**）。口径改成 `vw = host_cols - main_left - 1`，并重新分配列宽：先给「当前键位」列 16（`Ctrl+B Shift+tab` 要 16 列），剩下的都归动作名 ⇒ 60 列起 `[改]`、80 列起 `[改][复位]` 全在视口内；实在挤不下（`vw < 24`）才整行摆到画布上交给横滚。表格单元格另加 `settings_line_text_w()`：长名字截到自己那一格，不再顶歪相邻列（50 列实测 `send-prefix` 压在「当前键位」上） |
| 侧栏去色 | 「条目管理不要不同的颜色和 hover 背景」——按澄清只改**左侧栏**：六个入口一律同色、无 hover 底色，当前在哪一页只由行首那一格 `▶` 说明（`▶` 是替换行首空格画的，宽度一分不增）。右侧条目表格的配色一字未动（`settings_row_style()` 两处共用，故侧栏另写一套，不碰表格） |
| 删掉重复的「默认：终端」 | 侧栏「启动」下面那行删掉 —— 它与条目管理页标题里的「当前默认：xxx」是同一件事。启动页那句「当前默认启动项：…」按澄清保留 |
| 双击进编辑 | 条目管理页里**双击**某一行（`[1] cmd cmd.exe` 那一块）= 直接进那一条的详细配置页；单击仍然只是选中（点在名字上不该顺手把配置页打开），落在 `[↑][↓][改][删]` 上照旧走按钮。启动页那张表同步（`handle_settings_mouse` 的 `DOUBLE_CLICK` 分支），Windows 控制台原生就给双击事件，POSIX 侧 `term_input_posix.c` 用「同按钮 + 同格 + 500ms 内」自己判定 |
| 提示行给标记让位 | 外观 / 键位 / 行为三页的提示行补上 `settings_line_reserve(settings_mark_room(...))`（此前只有条目管理页与启动页有）：行末那截 `(a-b/N)` 是另一支函数贴着右端补的，不让位就会压在最后一个宽字符上（v2.1.4 的老教训，这次是提示行跟着滚之后才暴露出来） |
| 行为页开关行不再甩进侧栏 | 顺手抓到一个真的越界 bug：`render_settings_behavior` 的开关行还是老式整串 `snprintf`（`%-22s` 键名 + **不限量** 的中文说明），窄终端上超出右边界就自动折行，折出来的那一截落在【下一行的行首】⇒ 24x50 实测 r7 开头变成「鼠标支持（标签点击 / 拖选」，把侧栏 `[A] 外观` 整行擦掉（`scrollback` 那行以前传的是 `host_cols + 1`，同样能顶到最后一列）。两处都改走画布发射器 ⇒ 装不下的部分交给横条 |
| 回归判据 | `tests/verify_pane_palette.py`：**Q 组重写为 10 条**并新增逐格背景色判据 `vt_cells()`（滑块是"整格换底色、不写字符"，只看屏幕文本会以为条子没画 —— 这条判据同时把"指针离得远就整条不画"钉死：Q1b/Q4b 两条反向判据）。新增"横条拖着走 = 亮块从左端挪到右端"，改判 K2/M1/M2（提示行不再钉底 ⇒ 标记只在滚到页尾时可见）、N1（侧栏「默认：」行已删 ⇒ 改判 `[M]` 紧贴启动行）、P 组 40 列（`»` 文字标记已被真横条取代 ⇒ 改判"行尾确实有省略号"）。合计 **139 条**全绿（v2.1.5 是 123 条）；老判据一条不红。另加 **14 条「侧栏那一段只允许侧栏自己的字符串」**不变量（7 个页面 × 40/50 列；顺带把「折行盖侧栏」这一整类从「查行宽」的盲区里捞出来 —— 拿 **v2.1.5** 的二进制跑同一套判据共 22 条红，其中 40 列键位页那条直接指出 `r22 = 「改]]    │」`，正是本轮截图里用户看到的甩进侧栏的那一截） |

**v2.1.5** —— 设置页太矮/太窄时右侧面板终于有了**真正的滚动条**（能拖、能点轨道、能左右滚），条目列表则从侧栏与启动页撤掉，全部收进「条目管理」一页。

| # | 内容 |
|---|---|
| 右栏纵向滚动条 | 用户反馈「终端太矮时右侧面板看不全，只能靠滚轮一页页翻，还不知道自己翻到哪了」。现在这一页的可见带被内容超过时，**终端最右一列**画轨道 `│` + 滑块 `█`，可以拖滑块一路到底、也可以点轨道按页翻；内容放得下就**整条不画** ⇒ 80/100/120 列基准零改动。画在「最右一列」是有意的：占用行 = 可见带的最后一行属内容区、标题行在 ≤40 列铺满、侧栏那一列是分隔线本身，三处都试出来有过预算代价，只有「纵条占 `host_cols` 列 + 横条占表头既有标记位」这一组不用多扣任何一格 |
| 标记让位 | 提示行右端的 `(a-b/N)` 以前贴着 `host_cols` 写 ⇒ 条子会把它收尾的 `)` 吃掉（12×100 实测）。改成「这一页要画条子 ⇒ 标记整体左移一格」，判据由 `settings_vbar_visible()` 单点提供（浮层开着时算 0），画条子与让格子共用同一句，不会「让了格子却没条子」或反过来 |
| 右栏横向滚动条 | 40~59 列那一档，表头右端原来只能看的 `«n/m»` 升级成**可拖的横条** `«█───»`（同一份 `SettingsBar` 几何），`Shift+滚轮` 照旧可用 |
| 滚到聚焦位置 | 用户：「聚焦时需要滚动到聚焦位置」。键盘 ↑/↓ 移聚焦行 ⇒ 行窗跟着夹（原本就有，M3/N1 现在测的是新的条目管理页）；**拖条子** ⇒ 条目管理页把聚焦行一起挪到窗口顶端（`settings_page_vset()`），否则条子一松手就被「聚焦行必须可见」那条夹子拽回去，看着就是「拖不动」 |
| 页尾按条目数算 | 条目管理页的可见带末行原先写死 26 行（`SETTINGS_MANAGE_LAST`），条目一多，**动作条与最后几行落在带外 ⇒ 滚多少下都到不了**。改成 `settings_manage_last()` = `12 + 条目数`，渲染、鼠标命中、滚动条三处同源；条子的行程同步放宽到整页（`settings_page_band_widen()`），不再只在「聚焦行附近」活动 |
| 启动页瘦身 | 「设为启动默认」这件事单独占一页太浪费：启动页现在只剩标题 / 说明 / 两个单选项 / 一行「当前默认启动项」/ 提示行（自然行 3..8），**不再列条目表**，任何终端高度都不会溢出（`settings_startup_last()` 从 `12 + 条目数` 改成常量） |
| 侧栏只留导航 | 按「左侧不要再额外放这些」，`[1] cmd` 那一整串条目从侧栏撤掉（连同它的窗口、计数与悬停气泡，删掉那段死代码 3.1 KB）。腾出来的行给底部那一排入口用：`[M] [A] [K] [B] [W]` 紧贴「默认：xxx」往下排，不再中间空一大段。右栏「哪几行要给侧栏让位」的门槛 `yield_row` 单独保留旧行位 —— 窄终端整页排版靠它，一格都动不得（56×18 的老教训） |
| 条目管理页 = 唯一入口 | 动作条从两段变三段：`[+] 新建条目` / `[P] 预设库` / `[设为默认]`；标签与段宽由 `settings_manage_action_label/_span()` 单点提供（渲染画它、鼠标命中也用它，v2.1.4 已为「画在一处、点在另一处」道过歉），命中不再写死 `14/29` 两档。页内 `S` 键 = 把聚焦那条设为启动默认（没聚焦就取第一条，按钮不会是死的），已是默认则不写盘；标题行同步显示「当前默认：xxx」 |
| 极矮档侧栏入口窗口 | 9 行以下的终端里侧栏那一排入口摆不下，老版 `break` 掉画不下的 ⇒ **`[W] 窗格配色` 直接消失，用户再也进不去那一页**。现在按「窗口 + 一根细滚动条」处理：能画几条画几条，条子画在分隔线那一列（`sb_w-1` 是长标签的落点，会啃掉 `[Ctrl+S] 保存配置` 的收尾），滚轮（指针在侧栏）与拖条子都能翻；正常屏高一行都不受影响 |
| 截断还能查全文 | 条目从侧栏撤掉后，长名字只剩右侧表格这一处 ⇒ `render_menu_rows` 给**名称列与命令行列**各登记一条悬停气泡（宽终端那档以前没有），拷贝停在字符边界上（按字节截断会留下半个 UTF-8 序列，渲染成 `?`，框宽还差一列） |
| 回归判据 | `tests/verify_pane_palette.py` 新增 **Q 组** 8 条：12 行条目管理页最右一列有轨道+滑块；拖到底 ⇒ 动作条 `[设为默认]` 露出来且滑块在轨道下端；点轨道下端能翻页；24×80 基准档最右列干净；40 列表头横条滑块贴左端 + 拖到右端；9 行极矮档侧栏细条子 + 滚轮翻出 `[W]`；连按 ↓ 行窗跟着聚焦行走。M3 / N1(3 条) / N3 / N7 的判据随页面搬迁改写（悬停目标行列由屏幕文本反查，不写死行号），P 组的纵向标记不再写死 `(3-23/24)` 而是比对「横滚前后逐字相同」。拿 **v2.1.4** 的二进制跑同一套判据 ⇒ 只有 v2.1.5 新增/改写的这些变红，老判据一条不红 |

**v2.1.4** —— 设置面板右栏在窄终端可以横向滚动，并把条目的增删改收进新的「条目管理」子页。

| # | 内容 |
|---|---|
| 右栏横向滚动（Shift+滚轮） | 40~56 列的终端里，右栏视口只有十几到三十列，「名称列 + 命令行列 + 四个按钮」根本摆不下：以前只能把列一压再压，名称被截成`日常…`、命令行整个消失。现在表格按**虚拟画布**排版（名称 12 + 命令行 30 + `[↑][↓][改][删]`），视口只画其中一段 ⇒ **按住 Shift 滚滚轮即可左右滚**（普通滚轮仍是纵向翻页，互不打扰），行尾用 `«n/m»` 标出横向位置。只有「画布真的比视口宽」的页面才启用（启动项表 / 条目管理表），且 `host_cols ≥ 60` 一律不启用 ⇒ 80/100/120 列基准逐字节零改动 |
| 聚焦自动滚到聚焦位置 | 选中行变化（↑/↓、滚轮、点击）时，把「序号 + 名称」那一段拽进视口：已经看得见就一动不动，看不见才滚；只在**选中行刚变化那一帧**动手，否则用户自己滚出来的位置会被每帧拽回去。名称列滚进视口后按钮让位（按钮钉在视口右端，滚到最右又能拿回来） |
| 新增「[M] 条目管理」子页 | 用户反馈「启动项页一行里塞了 `[+] 添加条目`、`[P] 快速预设库` 和每行的 `[↑][↓][改][删]`，表只剩三列能看」。现在**增删改与排序全部收进独立子页**（列表 + 每行 `[↑][↓][改][删]` + 顶部 `[+] 新建条目`/`[P] 预设库`，`Ctrl+↑/↓` 调序、`X` 删除、`Enter` 进详情），侧栏只留一个 `[M] 条目管理` 入口；「启动」页那张表改为**只读**（只保留「设为启动默认」单选与 ←/→/Space），少一行按钮 ⇒ 同屏能多看两行条目。启动页的 `Enter/E/M/数字键` 直接带去条目管理页选中项，双击仍进该条详细配置 |
| 窄终端的让位阶梯 | 视口放不下时按固定顺序退，而不是随手裁：丢命令行 → 丢掉列间隔 → 收窄名称列（12/8/4）→ 丢 `[↑][↓]` → 连 `[改][删]` 一起丢（退成纯键盘，靠 `M`/`E`/数字键操作）。实测（24 行、条目管理页）：≤46 列「序号 + 名称」，48~58 列加回 `[改][删]`，≥60 列四键 + 命令行全开。列的定义只由 `menu_geom()` 给一次（先按画布定列宽，再按视口挪按钮），表头、表体、鼠标命中三处共用 `settings_menu_table_calc()` ⇒ 不会出现「按钮画在一处、点在另一处」 |
| 行尾标记不再压字 | 提示行右端的 `(a-b/N)` 和表头右端的 `«n/m»` 是**另一支函数**贴着右端补上去的：窄终端下正文被裁到行尾时，标记正好压在最后一个**宽字符的右半格**上，vterm 把那个汉字挤成半角 ⇒ 整行显示宽度反而多出 1 列（32/50/56 列实测会顶到自动折行）。现在标记的落点由 `settings_mark_left()` 一处决定，正文写之前先问它要「让几列」；一列都放不下就整条提示不写（宁缺勿叠）。详情页/条目的动作条文案也收短了（`[+] 新建条目`、`[P] 预设库`） |
| 回归判据 | `tests/verify_pane_palette.py` 新增 **P 组**：40 列（纯键盘档）与 56 列（有按钮档）各验「不折行、不盖侧栏、Shift+滚轮真的改变画面、纵向行窗口标记不变」；O/K/N/M 组的入口按键随新页面改掉（`[改]` 的点击改从条目管理页进，详情页经 `[M]` → `Enter` 进）。把整套判据拿去跑 **v2.1.3** 的二进制 ⇒ 恰好且只有 K1、N1 与 3 条 P 变红（新行为的判据确实咬得住，不是放宽判据掩盖回归）。另在 `cols=28..60 × rows=10/12/18/24/30 × 6 个子页 × 滚轮 0/3` 全档校验「没有任何一行超过终端宽度」；P 组的判据全在 libvterm 回放的真实帧上比列宽，没装 `libvterm-dev` 的机器（macOS runner）明确 SKIP 而不拿空帧假红，条目 ini 里的长路径也改成临时目录，不再写死某台机器的绝对路径 |

**v2.1.3** —— 窄终端（40/50 列）设置页左右两栏互盖、分隔线消失。

| # | 内容 |
|---|---|
| 40 列左右栏互盖 | 用户反馈「终端只有 40 列时，设置页左右两栏互相盖住，中间那条分隔线整段没了」。**右栏**：启动项页的表格（表头/名称列/命令行列/按钮）绕过行宽预算，可用宽度按 `host_cols - main_left + 1` 算（比真实值多 2 列）⇒ 整行超出终端宽度 → 终端自动折行 → 把**下一行的行首**连侧栏条目一起盖掉。**侧栏**：`[A] 外观 / 主题`、`[K] 键位设置`、`[B] 行为开关`、`[W] 窗格配色`、`[Ctrl+S] 保存配置` 这批 18~22 列的写死定宽串，尾部补齐的空格正落在分隔线那一列上，把 `│` 擦成空格。现在表格几何（表头/名称列/命令行列/按钮列/降级档位）统一由 `menu_geom()` 一处决定，名称列**要么整块放下、要么整列丢掉**，不再为塞按钮把它压成 4 列；窄到放不下就依次丢 `[↑][↓]` → 命令行整列 → 按钮（键盘热区仍然可用） |
| 行宽预算 | `settings_line_*` 的段预算原先只记「旧预算 − 段宽」，被裁短的段末尾那格补位空格等于凭空多写 1 列 ⇒ 同样触发折行；右侧正文宽度也统一收到 `host_cols - 1`（最后一列必须留白）。右栏每一行再按左侧栏的实际位置二次限宽：正好压在侧栏底部 `[A][K][B][W]`/保存行上的那些行，正文只允许写到分隔线之前（一列都塞不下就整行不画，滚轮仍能滚进来）。宽终端（`host_cols ≥ 60`）一律不挡 ⇒ 80 列基准逐字节零改动 |
| 热区与画面同源 | 启动项页两个单选项原先按写死的 `main_left+26` / `+29..+51` 判定命中：40 列时「内置帮助」根本没画出来，点那块空白却会改配置，而且 `+51` 已经越过右边界 ⇒ 改为 `settings_startup_radio_spans()` 与渲染共用一份宽度。表格 `[改][删]` 的命中也补上 `settings_menu_show_btn` 门控（按钮被几何降级丢掉时不再吞点击）。行为页 scrollback 那一行的 `[-] 值 [+] (对之后新建的 pane 生效)` 从固定列位改成随行宽预算，窄终端依次丢括注 → `[+]` → `[-]`，不再冲进侧栏 |
| 行窗口标记 | 滚动时贴在行尾的 `(a-b/N)` 位置标记原先也一律贴着 `host_cols` 写 ⇒ 14x30 实测它把侧栏 `[K] 键位设置` 的后半截和 `│` 一起盖掉、最后一个字符被挤出屏幕（`(3-5/12)` 落在 col 36..43）。现在同一套逐行限宽也管它，宽终端不受影响 |
| 回归判据 | `tests/verify_pane_palette.py` 新增 **O 组**（40/50 列 × 6 个子页）：每行显示宽度不得超过终端宽度，且内容越过侧栏宽度的行必须在侧栏列上仍是 `│`。`verify_alignment.py` 对表格两列补齐的判据同步改为「宽度来自 `settings_menu_name_w` / `settings_menu_cmd_w`」。另外在 `cols=18..140` 全档校验菜单表几何总宽不溢出 |

**v2.1.2** —— 设置页侧栏可滚动 + 窄页省略号 + 浮层右框对齐。

| # | 内容 |
|---|---|
| 导航选项可以滚 | 用户反馈「设置中导航选项要可以滚动，而不是省略成 添加(共4项)」。侧栏的菜单项列表原先被截成固定窗口，第 N 项以后永远看不见，`[+]` 那行还被改成「添加(共N项)」这种点不动的死提示 ⇒ 列表改为**可滚动窗口**：滚轮先滚侧栏、滚到头才带动右侧表格的选中项，`PgUp/PgDn` 同样滚窗口，窗口与右侧选中项同步夹取（右侧换行、侧栏跟着挪）；`[+]` 行恢复普通的「添加新条目」，还剩几项只在**真能滚**时由表头 `(a-b/N)` 说明；条目少于窗口容量时窗口按条目数收窄，`[+] [P] [A]…` 紧贴列表末行，侧栏不再空出一段 |
| 窄页标签没有 `…` | 用户反馈「`[用此项新建标签页时的颜色，默认=蓝]` 太窄时没有 … 提示」。菜单项详细配置页里 `3. 启动目录…` / `4. 启动默认颜色…` 两行标签和三个按钮行是裸 `snprintf`，窄终端下把后半个汉字硬切成乱码、按钮行还会溢出到下一行 ⇒ 统一改走 `settings_line_begin/text/text_e/end`，装不下就以 `...` 结尾，按钮行用 `ellip=0`（宁可整段不画，也不留半截命中区） |
| 侧栏悬停提示 | 用户反馈「光标在导航选项中时可触发旁边的悬停提示」。原先侧栏那行借用右侧表格的命中区：鼠标停在侧栏 ⇒ 弹出**右边窗格**的气泡（误触发），而被截断的菜单项名自己没有提示 ⇒ 侧栏逐项登记命中区（只有截断才登记，全文放得下时不弹），命中判定去掉「同一行兜底」，气泡落在源行上时整体推到分隔线右侧的正文区（顶/底框/正文同一列，且不把侧栏各行顶掉）；侧栏名字改为按显示宽度手工截断并补 `...`（不再借用 `%-10s` 式定宽截断） |
| 配色方案右框 | 用户反馈「窗格选择的配色方案右侧没有对齐」。方案浮层的列表行给名称列多记了 1 列，右框 `│` 比顶/底框的 `┐ ┘` 短一格 ⇒ 行内宽度与框宽同源，用屏幕列号 dump 实测 `│@72` 与 `┐@72` 同列 |
| 颜色编辑右框 | 用户反馈「颜色编辑弹出的框右侧没有对齐」。底行的横线从第 1 列起算、顶行从第 0 列起算 ⇒ 右下角 `┘` 比 `┐` 短 1 列（60/44/100 列都差一格）。统一为从 0 起算，并把值行末尾的提示语按同一个框宽补齐 |
| 名字装不下 | `ChooserItem.name` 只有 32 字节 —— 11 个汉字就被切，**保存配置时还把切过的结果写回 ini**（用户看不到任何提示地丢字）⇒ 提到 64 字节，编辑缓冲 `g_edit_name` 与之同源（不再写死 31）。顺带修气泡正文：按字节 `snprintf` 截断会把半个 UTF-8 序列留在串尾（显示成 `?`，框宽也跟着差一格），改为按字符边界逐字拷贝 |
| 判据 | `verify_pane_palette.py` 新增 N 组：12/13 行下侧栏窗口滚进第 4/5 项、24 行下表头不带 `(a-b/N)` 且 `[+]` 紧贴列表末行；50 列详情页四个字段标签都在、`...` ≥ 3 处、按**显示宽度**（`east_asian_width`）逐行 ≤ 50；24×100 悬停给全文且气泡不盖侧栏、停在侧栏空白处不弹邻居气泡；浮层右框用新增的 `VTERM_MEAS_C`（libvterm 回放的**屏幕列号** dump）判 `┐/┘/│` 同列——文本行对比看不出一格之差，之前就是这么漏掉的；60 字节名字 Ctrl+S 后 ini 里仍是完整 20 个字。在 v2.1.1 基线上跑：N1/N3/N5/N7 + K1 共 11 条红，修后全绿（K1 那条原先断言的「添加(共5项)」文案 v2.1.2 已有意去掉，判据同步改为「不再出现死提示」）。`make unittest` 355 项、`lint-o1` 双侧 0 警告、clang `-B linux` 0 诊断 |

**v2.1.1** —— 颜色编辑浮层 + 设置页滚轮 + 色块条限格。

| # | 内容 |
|---|---|
| 过窄时颜色编辑被截断 | 用户反馈「过窄时，颜色编辑被截断」。十六进制编辑框原先嵌在表行里（外观页 `role_col + 21`、窗格页 `col + 22` 起笔），终端一窄整段就跑到屏幕外——看不见色块预览，也看不见自己敲到哪一位。现在按 `Enter`/点色块后弹出**居中的「颜色编辑」浮层**：色块 + 完整 8 位（`#rrggbb`）+ 操作提示，框宽取「正文区放得下多少给多少」，光标直接落在浮层的值段上；正文区窄到连框都放不下时才退回表行内联。此时表行不再重复画编辑框（同一个值不会出现两份） |
| 矮终端设置页无法滚轮 | 用户反馈「终端过矮时，设置右边窗格无法滚轮滚动」。设置页的鼠标处理函数开头就是「不是按下就 return」，滚轮事件整个被丢掉 ⇒ 现在滚轮按页翻滚动量（启动项页 / 外观页 / 键位页 / 行为页 / 窗格配色页 / 菜单项详细配置页各持一份，与 `↑/↓` 用的是同一套滚动量），选中项跟着页面整体平移（和命令面板滚轮的手感一致）；「常用命令行预设」与「窗格配色方案」浮层里滚轮改为移动高亮。hex 编辑中滚轮会先收下当前值（满 6 位即写盘）再滚页 |
| 色块条限格 | 「启动默认颜色」选择条固定 30 列（默认 6 + 8×3），窄终端右侧区放不下时后几格既看不见也点不到 ⇒ 改为按可用宽度决定画几格（行尾留 2 列写 `+N`），渲染与鼠标命中用同一个数；剩余色块仍能用 `←/→` / 数字键取 |
| 判据 | `verify_pane_palette.py` 新增 M 组（12 行外观页滚轮把语义色区滚进可见区，且提示行的行窗口 `(a-b/20)` 起始行随之后移（12 行下不滚动也带 `(3-11/20)`，所以比的是数字、不是「有没有标记」）；滚到底再滚回来必须逐字回到基线那一屏；启动项页第 3 项、详情页第 3 个字段、窗格页最后一项「亮白」滚轮后可见；12×30 / 12×44 / 24×60 三档窄终端下编辑浮层完整显示名称与 `#ab`；浮层光标落在值段之后；40/60/100 列详情页色块条限格与 `+N`）。`verify_item_color.py` 的独立 harness 改调 `render_item_color_row_w(...)`（宽度作参数）并 +1 项限格自证。`make unittest` 355 项、`lint-o1` 双侧 0 警告 |

**v2.1.0** —— 配色方案可挑选 + 截断悬停提示 + 矮终端不裁内容。

| # | 内容 |
|---|---|
| 方案可选 | 用户反馈「窗格配色要可以选择」。v2.0.9 的方案行只有 `‹ 名字 ›` 与 ←/→ 逐个换：看不见有几套、也看不见长什么样。现在 `Enter`（或点行右侧）弹出**方案列表浮层**：8 套方案逐行列出，每行带 8 个**实际色块预览**（背景 / 前景 / 滚动条 / 轨道 + 前 4 个 ANSI 色），`↑/↓` 或数字键选、`Enter` 应用并写盘、`Esc` 只关浮层；鼠标直接点某一行即选中并应用。←/→ 快速切换保留在方案行上 |
| 太窄用 `...` | 用户反馈「有些地方太窄会显示不了」。自适应布局能砍列、能压宽，但砍到极限仍会有装不下的文字（如 60 列下的提示行、窗格页的值段）。现在这些行**就地截断并在行尾留 `...`**，鼠标停在上面时以**跟随鼠标的浮层气泡**给出完整内容（超宽自动折行，最多 3 行）；浮层不遮挡正在输入的状态（编辑 hex / 录制键位 / 其它浮层打开时不弹） |
| 太矮显示不全 | 用户反馈「终端太矮时设置显示不全」。两处根因：① 侧栏是固定行号，12 行终端下 `[A]/[K]/[B]/[W]` 四个入口被挤到屏幕外，连子页都进不去 ⇒ 侧栏改为按高度自适应（先省表头与分隔行，再省 `[P]` 行，菜单项列表按剩余空间截断并在 `[+]` 行标出总项数），四个入口与 `[Ctrl+S]` 永远在屏内；② 外观页（22 行）、行为页、菜单项详细配置页、启动项页的行号是写死的，超出部分直接画到屏幕外 ⇒ 四页各自支持**纵向滚动**，`↑/↓` 越过可见边界时整页跟着走，提示行右端标出行窗口 `(3-11/20)`；渲染与鼠标命中共用同一批行号函数（含十六进制编辑光标，滚出可见区就隐藏光标） |
| 判据 | `verify_pane_palette.py` 新增 J 组（浮层 8 个方案名 + 方框 + 每行色块预览 ≥32；数字键 6 应用 GitHub Light → ini 20 键且 `pane_background = #ffffff`；`Esc` 不写配置；浮层内按键被吞掉不串到槽位表）、K 组（12 行终端下四个入口与保存行都在屏内；5 个菜单项时 `[+]` 行标出总数；外观页连按 ↓ 后语义色区滚进可见区并带 `(a-b/20)` 标记；键位页滚到底末尾动作可见、第 2 个已滚出）、L 组（60 列下提示行确实出现 `...` 且尾部文字不可见 → 悬停后气泡里能看到尾部文字且有框线、气泡贴着鼠标行；100 列不截断则不画气泡）。`verify_settings_ui.py` 补 9 条同源锚点，`make unittest` +5（方案 preview 与 apply 逐项一致、只读不改配置、越界返回全黑）。v2.0.9 二进制跑这套判据：**14 红** |

**v2.0.9** —— 窗格配色预设方案 + 窄终端自适应 + 编辑时光标。

| # | 内容 |
|---|---|
| 预设方案 | 「窗格配色」页顶部新增一行方案选择：`‹ 名字 ›` ←/→ 换、Enter 一键应用（立即生效并写入 ini）。内置 **Campbell / One Half Light / One Half Dark / Solarized Light / Solarized Dark / GitHub Light / Dracula / Nord** 八套，每套一次写满 20 个槽位（滚动条滑块取该方案的亮黑、轨道取背景），应用后仍可逐项改。正中方案时标 `● 已应用`。想要浅色窗格：选 GitHub Light 回车即可 |
| 窄终端 | 用户反馈「太窄会显示不了」。窗格配色页从固定两列改为**按宽度自适应**：装不下两列就单列显示（+ 滚动，右下角标 `(n/20)`）——v2.0.8 在 60 列下右列会折行盖到侧栏和底栏上。所有设置子页的说明/提示行按可用宽度裁剪，并在画设置页时关掉终端自动折行（`?7l`），内容超出就地截断而不再绕行。键位页在窄屏先砍「说明」列、极窄时只留 [改]（[复位] 用 R 键），菜单项页压窄「启动命令行」列、极窄时只留 [改][删]（调序用 Ctrl+↑/↓）——按钮不再被裁到屏幕外 |
| 光标 | 用户反馈「编辑时光标不对」。窗格配色页编辑十六进制时，光标定位代码仍在用**外观页**的角色行/列（角色号是负的槽位编码）⇒ 光标飞到别的行。改为按窗格页自己的行列计算，并对滚出可见区的项隐藏光标 |
| 判据 | `verify_pane_palette.py` 新增 H 组（方案应用 → ini 20 键 + 窗格文字白底；编辑光标紧跟 `#ab` 之后、右列预填 6 位之后；60 列单列滚动后「亮白 (跟随终端)」完整可见）与 I 组（60 列 × 24 行下窗格/键位/菜单项/行为四页的按钮都在屏幕内、且所在行左侧侧栏没被折行内容占掉）。`verify_settings_ui.py` / `verify_alignment.py` 的锚点同步到新的自适应几何函数。`make unittest` +6。v2.0.8 二进制跑这套判据：14 红 |

**v2.0.8** —— 滚动条颜色可自定义 + 窗格配色页中文标签对齐。

| # | 内容 |
|---|---|
| 滚动条颜色 | 用户反馈：设了浅色 `pane_background` 后滚动条「和背景相同」——内置的滚动条渐变是深色系写死的。新增 `[theme] pane_scrollbar`（滑块）/ `pane_scrollbar_track`（轨道底色），整屏与分屏两条渲染路径都改；设了就用恒定色覆盖渐变，轨道「│」字色取轨道与滑块的中间值保证可见；不设时字节不变。设置页「窗格配色」左列第 3、4 行即可改（未设显示「(内置渐变)」） |
| 对齐 | 窗格配色页标签用 `%-16s` 按**字节**补齐，中文标签宽度不一致 ⇒ 「默认前景(字色)」那行的值比其他行偏 2 列。改用 `append_padded_utf8` 按显示宽度补齐 |
| 判据 | `tests/verify_pane_palette.py` 新增 F 组（悬停右缘后滑块发 `48;2;255;0;0`、轨道发 `48;2;0;0;255`，未配时不出现；只配滚动条不影响文字透传；设置页改「滚动条滑块」写入 ini）与 G 组（libvterm 回放整页，左右两列值起始列各自唯一——v2.0.7 二进制为 `{41,43}`/`{78,79}` 红，新版 `45`/`81` 绿）。`make unittest` +4 |

**v2.0.7** —— 设置页新增「窗格配色」子页：`pane_background` 与红/绿/黄/蓝/紫/青/白等 18 项全部可在界面里改。

| # | 内容 |
|---|---|
| 窗格配色页 | 侧栏第六项 `[W] 窗格配色`（启动页 `F5`/`W`，命令面板 `pane-palette`）。左列：默认背景、默认前景、黑…青；右列：白、亮黑…亮白。每项显示色块 + 当前 hex，未设置显示「跟随终端」。`Enter` 复用十六进制编辑框（`g_hex_edit_role` 用负数编码窗格槽位，不动 16 个 UI 角色的逻辑）；`R` 复位单项、`Ctrl+R` 清全部；每次确认都 `save_config()` 落盘并即时重绘 |
| 顺手修 | hex 编辑框进入时预填当前值 6 位，原来必须先退格才能输入；现在第一次打字自动整段替换，退格则保留剩余位（外观页的语义色编辑同样受益） |
| 判据 | `tests/verify_pane_palette.py` 新增 E 组：真 PTY 里 `Ctrl+B s → W → Enter → ffffff → Enter`，断言 ini 出现 `pane_background = #ffffff` 且窗格普通文字底色发 `48;2;255;255;255`；`↓×3 → Enter → ff0000` 只写 `pane_red`、红字发 `38;2;255;0;0`；`R` 复位后 ini 不含该键且回到 `;40`。v2.0.6 二进制跑 E 组 4 条红（无该页），新版全绿。Windows/Linux `-Wall -Wextra` 0 警告 |

**v2.0.6** —— 修 **bug #32**（Windows 点 × 关标签永久卡死）+ 新增窗格 16 色 palette（`[theme] pane_*`）。

| # | 内容 |
|---|---|
| bug #32 | **现象**：Windows 上点标签的 × / `Ctrl+B x` 后整个 termux 无响应。**根因**：跨平台移植（`16a38b9`）改写 `close_pane()` 时把顺序弄反、还漏掉了 `ClosePseudoConsole`：变成 `join(读线程, 2000ms) → CloseHandle(管道) → hpc = NULL`。读线程阻塞在 `ReadFile(pipe_out)` 上，conhost 没被关、写端一直被它持有 ⇒ join 必白等 2 秒；随后对**正被另一线程阻塞读的管道句柄** `CloseHandle`，在 Windows 上会把 `CloseHandle` 自己也挂住 ⇒ 主线程永久卡死。**修法**：恢复移植前顺序 `ClosePseudoConsole → CloseHandle(管道) → join`，并补关 `pi.hThread`（原来只置空，句柄泄漏）。POSIX 分支不变。**限制**：本机无 Windows、CI runner 上 ConPTY 子进程活不下来（见 v2.0.3），此修复**只有代码推理与移植前版本的对照**，没有运行期证据，需真机确认 |
| 窗格 palette | **现象**：改 `[theme] background` 后 cmd 背景仍是黑的。**原因**：`background` 等 16 个角色只管 termux 自己的 UI；cmd 的普通文字是 16 色索引属性（`0x07`），渲染时原样发 `\x1b[0;37;40m`，宿主终端按自己的 palette 画 `40` = 黑，termux 的主题根本看不到它。**新增**：`[theme]` 段的 `pane_foreground` / `pane_background` / `pane_black` … `pane_white` / `pane_bright_black` … `pane_bright_white` 共 18 个键（像 Windows Terminal 的 color scheme），渲染 16 色属性时改发真彩色；**一项都不设时输出一字节不变**。`Ctrl+B r` 热重载生效，`Ctrl+S` 保存不丢。设置页暂无编辑器（角色编辑器绑死在 16 个 UI 角色上），下一版补 |
| 判据 | `tests/verify_pane_palette.py`（`make palette-posix`，进 `check-posix`）真 PTY 起 termux：A 无配置时仍发 `;37;40`；B 配白底深字后发 `48;2;255;255;255` / `38;2;36;41;47`；C `pane_red` 让 SGR 31 发 `38;2;255;0;0`；D libvterm 回放那一行背景真的是 `(255,255,255)`。修前二进制 B/C/D 五条全红。**C 项在开发中抓到一个真 bug**：屏幕属性存的是 Win32 位标志（RED=4）而 `pane_*` 按 ANSI 编号（red=1），第一版没换算，`pane_red` 落到了 `pane_blue`。`make unittest` +13 条覆盖 theme 层 API 与 identity 不被打破 |

浅色窗格示例（写进 `termux.ini`，`Ctrl+B r` 重载）：

```ini
[theme]
pane_background = #ffffff
pane_foreground = #24292f
pane_black = #24292f
pane_bright_black = #57606a
```

**v2.0.5** —— 修 **bug #31**：alt 屏全屏程序（nano / vim）铺满整宽时最后一列显示为空白（Linux 真机报告）。

| | |
|---|---|
| 现象 | termux 里 `nano` 打开 80 列宽文件，每行最后一个字符没了、显示成空白；直接跑 nano 正常 |
| 机理 | 整屏路径每行画完正文后无条件补 `\x1b[0m\x1b[K` 清行尾（v1.8.37 为关闭分屏窗格后右侧残留而加）。正文已写满宿主整宽时，宿主终端光标处于「延迟折行挂起」态、逻辑上仍在末列，`EL(0)` 从末列起清，把刚写的那一格擦掉。**各家终端不一致**：tmux / pyte 保留末列，libvterm（neovim、不少 GUI 终端的内核）擦掉 |
| 修法 | `render.c` 整屏路径：`text_rc < host_cols` 才发 `\x1b[K`；满宽时右缘本就没有残留可清，只发 `\x1b[0m` |
| 判据 | 新增 `tests/verify_lastcol.py`（`make lastcol-posix`，已进 `check-posix`）：真 PTY 起 termux + 模拟满宽 alt 屏程序，① 字节级：满宽行后不紧跟 `\x1b[K`；② 语义级：libvterm 回放后第 80 列是 `E`。修前二进制两条都红（EL 命中 23 处、末列 `' '`），修后全绿。v1.8.37 的场景（关右窗格后左窗格扩宽无残留）复测仍通过 |
| 分屏路径 | 不受影响：`render_split_pane` 逐格铺底不用 `\x1b[K`，分屏里 nano 末列本来就正常（已实测） |

**v2.0.4** —— 第六轮外部审计（Linux 真机 + ASan）：修 **BUG-12** 键名截断，加固 `split_layout` 契约，新增 `-O1` 编译门禁。

审计结论先说：ASan 版二进制跑 5 窗格 + 30 次随机 resize + 灌 2000 行 + 搜索 / 复制 / 设置页 / 逐个关窗格，**零报错**；`make check-posix`、`verify_all.py` 全绿。本版修的是审计找出的唯一真问题和两条加固建议。

| # | 问题 | 修法 | 判据 |
|---|---|---|---|
| BUG-12 | `spec_text` 最长产出 `Ctrl+Alt+Shift+backspace` = 24 字节，`keymap_describe` 内部 `prefix[24]`/`key[24]` 差 1 字节装不下 NUL，帮助页 / 命令面板显示成不存在的 `…backspac`。设置页录键走不到（不追加 `S-`），但手写 `termux.ini` 的 `prefix = C-M-S-backspace` 直通，且 ini 注释就教了这个语法 | `keymap.c` 缓冲 24→40；`render.c` 帮助页 `combo`/`prefix`/`key` 统一 64、`keycol` 80；`g_split_shortcut_buf` 24→64；`pane.c` `close_key` 48→64 | `make unittest` 新增 3 条：改前 `got "…backspac …backspac"` 验红，改后 325 checks 0 failed |
| 契约 | `split_layout` 的 `layout_rec` 在空间不足时 `if (total < 2) total = 2;` 把总量**撑大**而不是收缩，W=1 的父矩形算出右界 3 的子矩形。下游渲染有裁剪所以用户看不见（真 PTY 4 窗格缩到 1×1 再恢复全程存活），但纯函数违反「子矩形 ⊆ 父矩形」 | 改成 `if (total < 0) total = 0;`（收缩） | `verify_split.py` 新增 #30 穷举 23040 个子矩形（越界=0 / 负尺寸=0）+ 自证 5（退回旧写法必须重新变红） |
| 门禁 | GCC 的 `-Wformat-truncation` 在 `-O1` 与 `-O2` 下诊断集合不同，生产/CI 都是 `-O2` 所以从没见过 | 新增 `make lint-o1`（Windows 源码 mingw 交叉 + POSIX 源码本机 cc，只 `-c`、`-Werror`）并接进 Linux CI 作业 | 门禁刚建起来就抓到 `config.c:121`（basename 255 → name 32）和 `pane.c:413`（命令行 512 → 标题 256）两处隐式截断，均改成显式 `%.*s`；退回 `config.c` 修复门禁必须变红 |

**没做的**：审计中期建议 4（极窄时自动只显示活动窗格）、5（清掉 4 个纯镜像测试）、6（会话恢复）留待后续版本。

**v2.0.3** —— 修 **bug #30**：标准输出句柄只写时 termux 直接拒绝启动。

`GetConsoleScreenBufferInfo` 要求句柄带 `GENERIC_READ`，而 `GetStdHandle(STD_OUTPUT_HANDLE)`
拿到的常常是【只写】句柄 —— 这时它返回 0、`GetLastError() = ERROR_INVALID_HANDLE (6)`，
termux 就在启动第一步打印 `cannot query console buffer` 然后 `return 1`。

在 ConPTY 下这是**必然**发生的：子进程拿到的标准 I/O 是 ConDrv 上通用的
`Input`/`Output` 句柄，而不是 `CONIN$`/`CONOUT$`。所以任何把 termux 挂在伪控制台下的
宿主（终端复用器、CI、远程会话）都会看到它一闪就退。

修法是启动时查询失败就另开一个 `CONOUT$`（读写都有）并改用它；输入侧对称补 `CONIN$`
兜底 —— 否则 `SetConsoleMode` 会**静默**失败，表现是「程序在跑但收不到任何按键」，
比启动就报错更难查。两个自己开的句柄在退出时关掉，`GetStdHandle` 拿来的不关。
在源头换掉 `g_mux.hOut` / `g_mux.hIn`，一次覆盖全部三个调用点：

| 位置 | 原来的后果 |
|---|---|
| `src/main.c:43` | resize 时静默 `return` —— 等于 resize 检测失效 |
| `src/main.c:171` | 启动失败（本次暴露的那条） |
| `src/platform_win.c:96` | `plat_console_size` 直接返回 -1 |

普通控制台窗口下标准输出句柄本来就可读，这段分支**不会进入**，现有 Windows 行为不变。

这一版还把 Windows 侧的诊断能力补上了 —— 此前 termux.exe 在真 Windows 上的运行期行为
**完全没有观测手段**，每猜一次要等 CI 3~4 分钟：

- `dump_mark()`（`src/globals.c`，只在设置了 `TERMUX_DUMP` 时生效，正式使用零影响）
  记录启动每一步、ConPTY 送来的每个 `KEY_EVENT`、子 shell 的 spawn 结果与退出码。
- `tests/win_smoke.py` 增加**对照实验**：用同一个驱动直接起裸 `cmd.exe`，
  用来一刀切开「termux 有问题」和「环境有问题」。

**★ 已知限制（不藏着）**：GitHub Actions 的 Windows runner 上 ConPTY 子进程绑不到
伪控制台 —— 裸 `cmd.exe` 结果完全一样（85 字节全是 conhost 自己的初始化，
cmd 本体零输出，横幅跑到了宿主控制台），所以这是**环境限制而非本项目的 bug**。
后果是子 shell 立刻退出、窗格被回收、termux 跟着退出，于是关于页 / 分屏 / resize
这 9 项在该环境下记为 `[SKIP]` 并打印原因，**不是**悄悄算通过。判据是活的：
换到有真交互控制台的机器，对照通过后这 9 项会自动变回硬断言，不需要改代码。

该环境下确实拿到了运行期证据的部分：进程能启动（bug #30 修复后）、渲染出帧、
帮助页出现、帮助页平台串是 Windows 的（**bug #9 首次拿到运行期证据**，
此前只有 `gcc -E` 预处理级证据）、没有串成 Linux / macOS。

**v2.0.2** —— 仓库改名 `win-termux` → **`super-termux`**（已经支持三个系统，
名字里的 `win-` 不再合适）。关于页的仓库链接、生成的 `termux.ini` 头部注释、
README 标题同步更新；`history.md` 和描述历史 bug 的代码注释**保持原样**，
不改写过去的记录。

这一版还补上了 Windows 侧缺失的运行时测试。CI 的 `windows` 作业以前只有
「构建 + 静态检查」，一个运行时测试都没有：

- **主机侧回归**：`make unittest`、`make verify-loader`、`verify_all.py`。这些用
  `tests/stub/windows.h` 替身，不需要真终端。为此把两个只在 Windows 上出现的
  坑收进了 `tests/hbuild.py` 和 Makefile 的 `HOST_EXE_EXT`：MinGW 会给【无扩展名】
  的 `-o` 自动补 `.exe`（`-o foo` 产出 `foo.exe`，脚本随后找 `foo` 就挂），
  以及 MinGW 不支持 `-fsanitize`（现在显式降级并打 `[SKIP-SANITIZER]`，不静默）。
- **真 ConPTY 冒烟测试**：新增 `tests/conpty_drive.py`（`CreatePseudoConsole` +
  `PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE`，接口与 `tests/drive.py` 对齐，读帧的
  方法直接复用）和 `tests/win_smoke.py`。验的是**运行期**证据：关于页/帮助页的
  平台文案（bug #5/#9 以前只做到 `gcc -E` 预处理级）、分屏真的多出窗格、
  resize 之后历史还在 —— 最后一项正是最初那个「resize 丢历史」bug 的老家，
  此前从没有过 Windows 上的自动化复现手段。

**v2.0.1** —— 修正「单文件 C」这个措辞。关于页副标题原来写「基于 …… 的高性能单文件 C
终端复用多标签环境」，「单文件 C」很容易被读成「源码只有一个 C 文件」，而实际是
20 个 `.c` + 18 个 `.h`、约 1.9 万行。真正成立的是**构建产物**是单个可执行文件
（Linux 只依赖 libc，Windows 只链 `user32`/`shell32`）。现在副标题拆成两行：
「基于 …… 的高性能终端复用多标签环境」+「纯 C 实现，单文件可执行」。
GitHub 仓库的 About 与 Topics 同步改为跨平台。

**v2.0.0** —— 正式支持 Windows / Linux / macOS 三个系统。引擎代码三系统共用，
平台相关部分抽到平台层；CI 在三个系统上各跑一遍完整检查并发布二进制。
移植过程中修掉的 7 个真 bug（剪贴板死路、配置路径两层错、宽字符多字搜索、
`plat_write_fd` EAGAIN 丢输入 41%、关于页写死 Windows 文案、命令行不认引号、
启动目录不展开且静默失败）都有验红的回归钉住。

更早的版本详见 [history.md](history.md)。

## 开源协议

本项目基于 [MIT 许可证](LICENSE) 开源。
