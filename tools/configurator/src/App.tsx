/// <reference types="vite/client" />
import { useState, useRef, useEffect } from "react";
import {
  Terminal,
  SquareTerminal,
  BookOpen,
  RotateCcw,
  Download,
  Palette,
  SlidersHorizontal,
  Keyboard,
  Check,
  Maximize2,
  Copy,
  FileCode2,
  ChevronDown,
  Monitor,
  X,
  ArrowUpRight,
  Pipette,
  Search,
  Info,
  FileDown,
} from "lucide-react";
import mascot from "./mascot.png";
import data from "./catalog.json";

const repo = "https://github.com/wudream813/super-termux";
const names = {
  "github-dark": "GitHub Dark",
  "one-dark": "One Dark",
  nord: "Nord",
  "gruvbox-dark": "Gruvbox Dark",
  dracula: "Dracula",
};
type Theme = keyof typeof names;
const themes: Theme[] = [
  "dracula",
  "github-dark",
  "one-dark",
  "nord",
  "gruvbox-dark",
];
const colors = [
  "#bd93f9",
  "#79adff",
  "#53d4df",
  "#53df9c",
  "#ffcc66",
  "#ff9b68",
  "#ff79b0",
];
const flags = {
  mouse: "启用鼠标操作",
  session: "退出时保存会话",
  confirm_on_exit: "退出前确认",
  confirm_on_close: "关闭窗格前确认",
  search_case_sensitive: "搜索区分大小写",
  graphics: "图形协议直通",
};
const initial = {
  theme: "dracula" as Theme,
  accent: colors[0],
  anim: "normal",
  prefix: "C-b",
  scrollback: 10000,
  mouse: true,
  session: true,
  confirm_on_exit: false,
  confirm_on_close: false,
  search_case_sensitive: false,
  graphics: true,
};
const tabs = [Palette, SlidersHorizontal, Keyboard];
const systems = { Linux: "bash", macOS: "zsh", Windows: "PowerShell" };
const swatches = [
  "purple",
  "pink",
  "orange",
  "yellow",
  "green",
  "cyan",
] as const;
const patch = import.meta.glob("./changes.patch", {
  query: "?raw",
  import: "default",
  eager: true,
})["./changes.patch"] as string | undefined;
function download(text: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function App() {
  const [cfg, set] = useState(initial);
  const [tab, selectTab] = useState(0);
  const [os, system] = useState<keyof typeof systems>("Linux");
  const [query, search] = useState("");
  const [dialog, show] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const [notice, say] = useState("");
  const [manual, fallback] = useState(false);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
    else modal.current?.close();
  }, [dialog]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => say(""), 2400);
      return () => clearTimeout(id);
    }
  }, [notice]);
  const update = (change: Partial<typeof cfg>) =>
    set((old) => ({ ...old, ...change }));
  const t = data.themes[cfg.theme];
  const ini =
    [
      "[general]",
      `theme = ${cfg.theme}`,
      `prefix = ${cfg.prefix}`,
      `scrollback = ${cfg.scrollback}`,
      ...Object.keys(flags).map(
        (k) => `${k} = ${cfg[k as keyof typeof flags]}`,
      ),
      `anim = ${cfg.anim}`,
      "",
      "[theme]",
      `accent = ${cfg.accent}`,
    ].join("\n") + "\n";
  async function copy() {
    try {
      await navigator.clipboard.writeText(ini);
      say("配置已复制");
    } catch {
      fallback(true);
      show("复制配置");
    }
  }
  const prefix =
    cfg.prefix.replace("C-", "Ctrl+").replace("M-", "Alt+").slice(0, -1) +
    cfg.prefix.slice(-1).toUpperCase();
  const prompt = (
    <>
      <b style={{ color: t.green }}>➜</b>{" "}
      <strong style={{ color: cfg.accent }}>~</strong>{" "}
    </>
  );
  const preview = (
    <div
      className="screen"
      style={{ background: t.background, color: t.foreground }}
    >
      <div>{prompt}fastfetch</div>
      <div className="fetch">
        <img src={mascot} alt="使用终端的像素猫" />
        <div className="specs">
          <strong style={{ color: cfg.accent }}>
            user<span style={{ color: t.foreground }}>@</span>super-termux
          </strong>
          <div style={{ color: t.foreground_dim }}>-----------------</div>
          {Object.entries({
            OS: os,
            Shell: systems[os],
            Terminal: "super-termux",
            Theme: names[cfg.theme],
            Prefix: prefix,
          }).map(([k, v]) => (
            <div key={k}>
              <b style={{ color: cfg.accent }}>{k}</b>: {v}
            </div>
          ))}
          <div className="blocks">
            {[
              t.red,
              t.orange,
              t.yellow,
              t.green,
              t.cyan,
              cfg.accent,
              t.pink,
              t.foreground,
            ].map((c, i) => (
              <i style={{ background: c }} key={i} />
            ))}
          </div>
        </div>
      </div>
      <div>
        {prompt}
        <span className="caret" style={{ background: cfg.accent }} />
      </div>
    </div>
  );
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand flex items-center">
            <span className="logo">
              <Terminal size={24} strokeWidth={2.8} />
            </span>
            super-termux <small>v{data.version}</small>
          </div>
          <nav className="flex items-center">
            <button onClick={() => show("使用指南")}>
              <BookOpen />
              使用指南
            </button>
            <em />
            <a
              href={repo}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub 仓库"
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.34.73-4.04-1.42-4.04-1.42-.54-1.4-1.33-1.76-1.33-1.76-1.1-.75.08-.74.08-.74 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .11-.78.42-1.3.76-1.6-2.66-.3-5.46-1.33-5.46-5.93 0-1.31.47-2.38 1.24-3.22-.13-.31-.54-1.53.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.65.24 2.87.12 3.18a4.64 4.64 0 0 1 1.23 3.22c0 4.61-2.8 5.62-5.47 5.92.43.38.82 1.11.82 2.24v3.34c0 .33.21.71.82.59A12 12 0 0 0 12 .3" />
              </svg>
              <span>GitHub</span>
              <ArrowUpRight size={14} />
            </a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section className="intro flex items-center justify-between">
          <div>
            <h1>终端配置器</h1>
            <p>可视化定制你的 super-termux，实时预览并生成配置文件。</p>
          </div>
          <div className="flex gap-3">
            <button className="btn" onClick={() => show("恢复默认设置")}>
              <RotateCcw />
              重置
            </button>
            <button
              className="btn primary"
              onClick={() => {
                download(ini, "termux.ini");
                say("已导出 termux.ini");
              }}
            >
              <Download />
              导出配置
            </button>
          </div>
        </section>
        <div className="workspace">
          <section className="panel controls">
            <div className="tabs">
              {tabs.map((Icon, i) => (
                <button
                  key={i}
                  aria-pressed={tab === i}
                  onClick={() => selectTab(i)}
                >
                  <Icon />
                  {["外观", "行为", "键位"][i]}
                </button>
              ))}
            </div>
            {tab === 0 ? (
              <>
                <h3>配色主题</h3>
                <div className="themes">
                  {themes.map((n) => (
                    <button
                      key={n}
                      aria-pressed={cfg.theme === n}
                      onClick={() =>
                        update({
                          theme: n,
                          accent:
                            n === "dracula" ? colors[0] : data.themes[n].accent,
                        })
                      }
                    >
                      <i className="radio">
                        {cfg.theme === n && <Check size={12} strokeWidth={3} />}
                      </i>
                      {names[n]}
                      <span className="swatch">
                        {swatches.map((c) => (
                          <i
                            key={c}
                            style={{ background: data.themes[n][c] }}
                          />
                        ))}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="divider" />
                <div className="flex justify-between items-center">
                  <h3>强调色</h3>
                  <code>{cfg.accent.toUpperCase()}</code>
                </div>
                <div className="accents">
                  {colors.map((c) => (
                    <button
                      key={c}
                      style={{ background: c }}
                      aria-label={c}
                      aria-pressed={cfg.accent === c}
                      onClick={() => update({ accent: c })}
                    >
                      {cfg.accent === c && <Check size={16} strokeWidth={3} />}
                    </button>
                  ))}
                  <label
                    title="自定义颜色"
                    style={
                      !colors.includes(cfg.accent)
                        ? { background: cfg.accent, color: "white" }
                        : {}
                    }
                  >
                    <Pipette size={16} />
                    <input
                      aria-label="自定义强调色"
                      type="color"
                      value={cfg.accent}
                      onChange={(e) => update({ accent: e.target.value })}
                    />
                  </label>
                </div>
                <div className="divider" />
                <h3>过渡动画</h3>
                <div className="choices">
                  {["off", "short", "normal"].map((x, i) => (
                    <button
                      key={x}
                      aria-pressed={cfg.anim === x}
                      onClick={() => update({ anim: x })}
                    >
                      {["关闭", "快速", "标准"][i]}
                    </button>
                  ))}
                </div>
              </>
            ) : tab === 1 ? (
              <>
                <h3>滚动历史行数</h3>
                <div className="select">
                  <select
                    value={cfg.scrollback}
                    aria-label="滚动历史行数"
                    onChange={(e) =>
                      update({ scrollback: Number(e.target.value) })
                    }
                  >
                    {[500, 1000, 5000, 10000, 20000, 50000, 100000].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
                <div className="divider" />
                <h3>终端行为</h3>
                {Object.entries(flags).map(([key, label]) => (
                  <button
                    key={key}
                    className="toggle"
                    aria-pressed={cfg[key as keyof typeof flags]}
                    onClick={() =>
                      update({ [key]: !cfg[key as keyof typeof flags] })
                    }
                  >
                    {label}
                    <i />
                  </button>
                ))}
                <p className="note">
                  <Info />
                  会话保存历史与布局，不保留运行中的进程。
                </p>
              </>
            ) : (
              <>
                <h3>前缀键</h3>
                <div className="select">
                  <select
                    value={cfg.prefix}
                    aria-label="前缀键"
                    onChange={(e) => update({ prefix: e.target.value })}
                  >
                    {["b", "a", "g", "q", "w"].map((x) => (
                      <option value={"C-" + x} key={x}>
                        Ctrl+{x.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
                <div className="divider" />
                <h3>快捷键速查</h3>
                <label className="search">
                  <Search />
                  <input
                    value={query}
                    placeholder="搜索动作或快捷键"
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="keys">
                  {Object.entries(data.keys).map(([name, key]) => {
                    const combo = key.split("Ctrl+B").join(prefix) || "未绑定";
                    return (
                      (name + " " + combo)
                        .toLowerCase()
                        .includes(query.toLowerCase()) && (
                        <div key={name}>
                          {name}
                          <kbd>{combo}</kbd>
                        </div>
                      )
                    );
                  })}
                </div>
              </>
            )}
          </section>
          <div className="right">
            <section className="panel preview">
              <div className="bar">
                <h2>
                  <SquareTerminal />
                  实时预览
                  <i />
                </h2>
                <div className="os">
                  <Monitor />
                  {os}
                  <ChevronDown size={14} />
                  <select
                    aria-label="预览操作系统"
                    value={os}
                    onChange={(e) =>
                      system(e.target.value as keyof typeof systems)
                    }
                  >
                    {Object.keys(systems).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <em />
                <button
                  aria-label="放大预览"
                  title="放大预览"
                  onClick={() => show("终端预览")}
                >
                  <Maximize2 />
                </button>
              </div>
              {preview}
            </section>
            <section className="panel code">
              <div className="bar">
                <h2>
                  <FileCode2 />
                  termux.ini
                </h2>
                <button onClick={copy}>
                  <Copy size={15} />
                  复制
                </button>
              </div>
              <div className="lines" tabIndex={0}>
                {ini
                  .trimEnd()
                  .split("\n")
                  .map((s, i) => {
                    const [k, v] = s.split(" = ");
                    return (
                      <div key={i}>
                        <small>{i + 1}</small>
                        {v ? (
                          <>
                            {k} <span>=</span>{" "}
                            <b
                              className={
                                /^\d|true|false/.test(v) ? "value" : ""
                              }
                            >
                              {v}
                            </b>
                          </>
                        ) : (
                          <strong>{k}</strong>
                        )}
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        </div>
        <footer>
          <span>
            <Info />
            预览为示例输出，配置仅在本地生成。
          </span>
          {patch && (
            <button onClick={() => download(patch, "super-termux.patch")}>
              <FileDown />
              下载源码补丁
            </button>
          )}
        </footer>
      </main>
      <dialog
        ref={modal}
        className={dialog === "终端预览" ? "large" : ""}
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === modal.current) show("");
        }}
      >
        <div>
          <div className="bar">
            <h2>{dialog}</h2>
            <button aria-label="关闭" onClick={() => show("")}>
              <X />
            </button>
          </div>
          {dialog === "终端预览" ? (
            preview
          ) : dialog === "恢复默认设置" ? (
            <article>
              将恢复配置器的初始设置，不会修改已下载的文件。
              <div className="flex justify-end gap-3 mt-6">
                <button className="btn" onClick={() => show("")}>
                  取消
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    set(initial);
                    system("Linux");
                    search("");
                    selectTab(0);
                    show("");
                    say("已重置配置");
                  }}
                >
                  确认重置
                </button>
              </div>
            </article>
          ) : dialog === "使用指南" ? (
            <article>
              <h3>1 · 定制与预览</h3>
              选择主题后再调整强调色。系统下拉框仅切换示例输出。行为和快捷键设置会同步到下方配置。
              <h3>2 · 保存配置</h3>导出
              termux.ini，放在可执行文件所在目录。已有配置请先备份，再合并对应字段，以保留自定义菜单和键位。
              <h3>3 · 重载终端</h3>使用当前生效的前缀键（默认 Ctrl+B），再按
              r。滚动历史行数仅对新建窗格生效。<h3>命令行工具</h3>补丁版支持
              --help、--version、--list-themes、--list-keys 和 --export-theme
              nord。
              <a href={repo + "#readme"} target="_blank" rel="noreferrer">
                查看项目文档 <ArrowUpRight />
              </a>
            </article>
          ) : manual ? (
            <article>
              浏览器未授权剪贴板，请手动复制：
              <textarea
                readOnly
                onFocus={(e) => e.target.select()}
                value={ini}
              />
            </article>
          ) : null}
        </div>
      </dialog>
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
    </>
  );
}
export default App;
