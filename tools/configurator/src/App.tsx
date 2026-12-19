/// <reference types="vite/client" />
import { useState, useRef, useEffect } from "react";
import {
  Terminal,
  BookOpen,
  ArrowUpRight,
  Upload,
  Download,
  Palette,
  SlidersHorizontal,
  Keyboard,
  Check,
  RotateCcw,
  Maximize,
  Minimize,
  Copy,
  FileCode2,
  ChevronDown,
  Monitor,
  X,
  Pipette,
  Search,
  ShieldCheck,
  Undo2,
  Eye,
  FileDiff,
  FolderOpen,
} from "lucide-react";
import mascot from "./mascot.png";
import data from "./catalog.json";
import {
  initial,
  flags,
  names,
  changes,
  parse,
  serialize,
  type Source,
  type Config,
  type Theme,
} from "./config";

const patch = import.meta.glob("./changes.patch", {
  query: "?raw",
  import: "default",
  eager: true,
})["./changes.patch"] as string | undefined;
const accents = [
  "#bd93f9",
  "#7099ff",
  "#4dd5e6",
  "#51d79c",
  "#ffca61",
  "#ff905f",
  "#f579ae",
];
const systems = { Linux: "bash", macOS: "zsh", Windows: "PowerShell" };
const tabs = ["外观", "行为", "键位"];
const format = (v: string) =>
  v
    .replace(/^C-/, "Ctrl+")
    .replace(/^M-/, "Alt+")
    .replace(/[a-z]$/, (s) => s.toUpperCase());
function save(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function App() {
  const [source, setSource] = useState<Source>();
  const [history, setHistory] = useState<Config[]>([initial]);
  const cfg = history[history.length - 1],
    base = source?.cfg ?? initial;
  const update = (delta: Partial<Config>) =>
    setHistory((h) => [...h.slice(-99), { ...h[h.length - 1], ...delta }]);
  const [tab, select] = useState(0),
    [os, system] = useState<keyof typeof systems>("Linux"),
    [query, search] = useState("");
  const [full, expand] = useState(false),
    [dialog, show] = useState(""),
    [notice, say] = useState(""),
    [diff, compare] = useState(false);
  const [draft, edit] = useState(""),
    [error, report] = useState(""),
    [manual, fallback] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
    else modal.current?.close();
  }, [dialog]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => say(""), 2500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !dialog) expand(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [dialog]);
  const t = { ...data.themes[cfg.theme], ...source?.colors },
    accent = cfg.accent || t.accent;
  const prefix = format(cfg.prefix),
    ini = serialize(cfg, source),
    changed = changes(cfg, source);
  const keys = Object.entries(data.keys)
    .map(([id, key]) => ({
      id,
      key: key.replace(/Ctrl\+B/g, prefix),
      label: data.labels[id as keyof typeof data.labels],
    }))
    .filter((x) =>
      `${x.id} ${x.label} ${x.key}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  function view(showDiff = false) {
    compare(showDiff);
    fallback(false);
    show("配置预览");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(ini);
      say("配置已复制");
    } catch {
      view();
      fallback(true);
    }
  }
  function download() {
    save(ini, "termux.ini");
    say("已生成 termux.ini");
  }
  function load(src?: Source) {
    setSource(src);
    setHistory([src?.cfg ?? initial]);
    show("");
    edit("");
    select(0);
    search("");
  }
  function importText() {
    try {
      const parsed = parse(draft);
      load(parsed);
      if (parsed.warnings.length) show("导入提示");
      else say("配置已导入");
    } catch (e) {
      report((e as Error).message);
    }
  }
  const prompt = (
    <>
      <b style={{ color: t.green }}>➜</b>{" "}
      <strong style={{ color: t.cyan }}>~</strong>{" "}
    </>
  );
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand">
            <i>
              <Terminal size={23} strokeWidth={2.7} />
            </i>
            super-termux <small>v{data.version}</small>
          </div>
          <nav>
            <button onClick={() => show("使用指南")}>
              <BookOpen />
              使用指南
            </button>
            <em />
            <a
              href="https://github.com/wudream813/super-termux"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub 仓库"
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.34.73-4.04-1.42-4.04-1.42-.54-1.4-1.33-1.76-1.33-1.76-1.08-.74.08-.74.08-.74 1.2.08 1.84 1.24 1.84 1.24 1.08 1.84 2.8 1.32 3.5 1 .1-.78.42-1.3.76-1.6-2.66-.3-5.46-1.33-5.46-5.93 0-1.31.47-2.38 1.24-3.22-.13-.31-.54-1.53.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.25 2.87.12 3.18a4.6 4.6 0 0 1 1.24 3.22c0 4.61-2.8 5.62-5.48 5.92.44.38.82 1.11.82 2.24v3.33c0 .33.22.72.83.6A12 12 0 0 0 12 .3" />
              </svg>
              <span>GitHub</span>
              <ArrowUpRight size={15} />
            </a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section className="intro flex items-center justify-between">
          <div>
            <h1>终端配置器</h1>
            <p>自定义 super-termux 的外观与行为，实时预览并导出配置。</p>
          </div>
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                edit("");
                report("");
                show("导入配置");
              }}
            >
              <Upload />
              导入配置
            </button>
            <button className="btn primary" onClick={download}>
              <Download />
              导出配置
            </button>
          </div>
        </section>
        <div className="workspace">
          <section className="panel controls">
            <div className="tabs">
              {[Palette, SlidersHorizontal, Keyboard].map((Icon, i) => (
                <button
                  key={i}
                  aria-pressed={tab === i}
                  onClick={() => select(i)}
                >
                  <Icon />
                  {tabs[i]}
                </button>
              ))}
            </div>
            {tab === 0 ? (
              <>
                <h3>配色主题</h3>
                <div className="themes">
                  {(Object.keys(names) as Theme[]).map((n) => {
                    const c = data.themes[n];
                    return (
                      <button
                        key={n}
                        aria-pressed={cfg.theme === n}
                        onClick={() => {
                          if (cfg.theme !== n)
                            update({
                              theme: n,
                              ...(!source &&
                              [
                                initial.accent,
                                data.themes[cfg.theme].accent,
                              ].includes(cfg.accent)
                                ? {
                                    accent:
                                      n === "dracula"
                                        ? initial.accent
                                        : c.accent,
                                  }
                                : {}),
                            });
                        }}
                      >
                        <i
                          className="mini"
                          style={{ background: c.background }}
                        >
                          <b style={{ background: c.purple }} />
                          <b style={{ background: c.green }} />
                          <b style={{ background: c.cyan }} />
                        </i>
                        {names[n]}
                        <span className="swatches">
                          {[
                            c.purple,
                            c.pink,
                            c.orange,
                            c.yellow,
                            c.green,
                            c.cyan,
                          ].map((color) => (
                            <i key={color} style={{ background: color }} />
                          ))}
                        </span>
                        <span className="radio">
                          {n === cfg.theme && (
                            <Check size={12} strokeWidth={3.5} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="accent">
                  <h3>
                    强调色 <code>{accent.toUpperCase()}</code>
                  </h3>
                  <div>
                    {accents.map((c) => (
                      <button
                        key={c}
                        aria-label={c}
                        aria-pressed={accent === c}
                        style={{ background: c, color: c }}
                        onClick={() => update({ accent: c })}
                      >
                        {accent === c && (
                          <Check color="white" strokeWidth={3} />
                        )}
                      </button>
                    ))}
                    <label title="自定义强调色">
                      <Pipette />
                      <input
                        type="color"
                        aria-label="自定义强调色"
                        value={accent}
                        onChange={(e) => update({ accent: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              </>
            ) : tab === 1 ? (
              <>
                <h3>终端行为</h3>
                {(Object.keys(flags) as (keyof typeof flags)[]).map((k) => (
                  <button
                    className="option"
                    role="switch"
                    aria-checked={cfg[k]}
                    key={k}
                    onClick={() => update({ [k]: !cfg[k] })}
                  >
                    {flags[k]}
                    <i />
                  </button>
                ))}
                <label className="option">
                  滚动历史（行）
                  <input
                    key={cfg.scrollback}
                    type="number"
                    min={200}
                    max={500000}
                    defaultValue={cfg.scrollback}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                      const n = Math.max(
                        200,
                        Math.min(
                          500000,
                          Math.round(+e.target.value) || cfg.scrollback,
                        ),
                      );
                      e.target.value = String(n);
                      if (n !== cfg.scrollback) update({ scrollback: n });
                    }}
                  />
                </label>
                <label className="option">
                  过渡动画
                  <select
                    value={cfg.anim}
                    onChange={(e) => update({ anim: e.target.value })}
                  >
                    {!["normal", "short", "off"].includes(cfg.anim) && (
                      <option>{cfg.anim}</option>
                    )}
                    <option value="normal">标准</option>
                    <option value="short">快速</option>
                    <option value="off">关闭</option>
                  </select>
                </label>
              </>
            ) : (
              <>
                <label className="option">
                  前缀键
                  <select
                    value={cfg.prefix}
                    onChange={(e) => update({ prefix: e.target.value })}
                  >
                    {["C", "M"]
                      .flatMap((m) =>
                        Array.from(
                          "abcdefghijklmnopqrstuvwxyz",
                          (a) => `${m}-${a}`,
                        ),
                      )
                      .map((v) => (
                        <option value={v} key={v}>
                          {format(v)}
                        </option>
                      ))}
                  </select>
                </label>
                <h3>默认动作 · {keys.length}</h3>
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    placeholder="搜索动作、中文说明或快捷键"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="keylist">
                  {keys.map((k) => (
                    <div key={k.id}>
                      <div>
                        {k.label}
                        <small>{k.id}</small>
                      </div>
                      <code>{k.key || "未绑定"}</code>
                    </div>
                  ))}
                  {!keys.length && <p>未找到匹配的动作</p>}
                </div>
              </>
            )}
          </section>
          <div className="right">
            <section
              className={"terminal" + (full ? " full" : "")}
              style={{ background: t.background, color: t.foreground }}
            >
              <div className="bar">
                <div className="lights">
                  <i />
                  <i />
                  <i />
                </div>
                <span>super-termux — {systems[os]}</span>
                <button
                  aria-label={full ? "退出全屏" : "全屏预览"}
                  onClick={() => expand(!full)}
                >
                  {full ? <Minimize /> : <Maximize />}
                </button>
              </div>
              <div className="screen">
                <div>{prompt}fastfetch</div>
                <div className="fetch">
                  <img src={mascot} alt="使用终端的像素猫" />
                  <div>
                    <strong style={{ color: accent }}>
                      user<span style={{ color: t.foreground }}>@</span>
                      super-termux
                    </strong>
                    <div style={{ color: t.foreground_dim }}>
                      -----------------
                    </div>
                    {Object.entries({
                      OS: os,
                      Shell: systems[os],
                      Terminal: "super-termux",
                      Theme: names[cfg.theme],
                      Prefix: prefix,
                    }).map(([k, v]) => (
                      <div key={k}>
                        <b style={{ color: accent }}>{k}</b>: {v}
                      </div>
                    ))}
                    <div className="blocks">
                      {[
                        t.red,
                        t.orange,
                        t.yellow,
                        t.green,
                        t.cyan,
                        accent,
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
                  <i className="caret" style={{ background: accent }} />
                </div>
              </div>
              <div className="status">
                <span>
                  <i />
                  实时预览
                </span>
                <label>
                  <Monitor />
                  {os}
                  <ChevronDown size={14} />
                  <select
                    aria-label="预览系统"
                    value={os}
                    onChange={(e) =>
                      system(e.target.value as keyof typeof systems)
                    }
                  >
                    {Object.keys(systems).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
            <section className="panel output">
              <i>
                <FileCode2 size={25} />
              </i>
              <div>
                <h2>termux.ini</h2>
                <button className="sub" onClick={() => view(true)}>
                  {source ? "已导入" : "配置文件"} · {changed.length} 项修改
                </button>
              </div>
              <div className="actions">
                <button className="btn" onClick={() => view()}>
                  <Eye />
                  查看配置
                </button>
                <button
                  className="btn"
                  aria-label="复制配置"
                  title="复制配置"
                  onClick={copy}
                >
                  <Copy />
                </button>
              </div>
            </section>
          </div>
        </div>
        <footer>
          <span>
            <ShieldCheck />
            所有配置仅在本地处理
          </span>
          <div>
            {history.length > 1 && (
              <button onClick={() => setHistory((h) => h.slice(0, -1))}>
                <Undo2 />
                撤销
              </button>
            )}
            <button onClick={() => show("重置配置")}>
              <RotateCcw />
              重置配置
            </button>
          </div>
        </footer>
      </main>
      <dialog ref={modal} onCancel={() => show("")}>
        <div className="modalhead">
          <h2>{dialog}</h2>
          <button aria-label="关闭" onClick={() => show("")}>
            <X />
          </button>
        </div>
        {dialog === "使用指南" ? (
          <>
            <h3>1. 选择起点</h3>
            <p>
              从预设开始，或导入可信的 UTF-8 无 BOM
              文件。导入的菜单命令只作为文本保留，使用前请检查内容。
            </p>
            <h3>2. 调整并检查</h3>
            <p>
              终端是模拟预览，系统切换不会写入文件。键位页显示默认动作，不包含导入的自定义绑定。已有
              [theme] 显式颜色优先于主题。点击查看配置可对照修改。
            </p>
            <h3>3. 导出 termux.ini</h3>
            <p>
              先备份旧文件，再将导出的文件放到程序目录。使用前缀键（默认
              Ctrl+B）再按 r 重新加载。页面不会自动保存，刷新前请导出。
            </p>
            {patch && (
              <button
                className="btn"
                onClick={() => save(patch, "super-termux.patch")}
              >
                <Download />
                下载 Git 提交补丁
              </button>
            )}
          </>
        ) : dialog === "导入配置" ? (
          <>
            <p>
              选择或粘贴 UTF-8 无 BOM
              配置。导入后将替换当前工作区，保留原文件的菜单、键位和注释。
            </p>
            <input
              hidden
              type="file"
              accept=".ini,.txt"
              ref={file}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = "";
                try {
                  if (f.size > 1048576) throw Error();
                  edit(
                    new TextDecoder("utf-8", {
                      fatal: true,
                      ignoreBOM: true,
                    }).decode(await f.arrayBuffer()),
                  );
                  report("");
                } catch {
                  report("请选择小于 1 MB 的 UTF-8 文件");
                }
              }}
            />
            <button className="btn" onClick={() => file.current?.click()}>
              <FolderOpen />
              选择文件
            </button>
            <textarea
              value={draft}
              placeholder="在这里粘贴 termux.ini 内容…"
              onChange={(e) => {
                edit(e.target.value);
                report("");
              }}
            />
            {error && <p role="alert">{error}</p>}
            <button className="btn primary" onClick={importText}>
              导入配置
            </button>
          </>
        ) : dialog === "导入提示" ? (
          <>
            <p>以下值在导出时原样保留，除非你修改对应字段。</p>
            {source?.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </>
        ) : dialog === "配置预览" ? (
          <>
            <div className="actions">
              <button
                className="btn"
                aria-pressed={!diff}
                onClick={() => compare(false)}
              >
                完整配置
              </button>
              <button
                className="btn"
                aria-pressed={diff}
                onClick={() => compare(true)}
              >
                <FileDiff />
                修改对照 ({changed.length})
              </button>
            </div>
            {diff ? (
              <pre>
                {changed
                  .map((k) => `${k} : ${base[k] || "继承主题"} → ${cfg[k]}`)
                  .join("\n") || "暂无修改"}
              </pre>
            ) : (
              <>
                <p>
                  {manual
                    ? "浏览器未允许自动复制，请选中文本后手动复制。"
                    : "termux.ini"}
                </p>
                <textarea
                  readOnly
                  onFocus={(e) => e.target.select()}
                  value={ini}
                />
              </>
            )}
            <div className="actions">
              <button className="btn" onClick={copy}>
                <Copy />
                复制配置
              </button>
              <button className="btn primary" onClick={download}>
                <Download />
                导出配置
              </button>
            </div>
          </>
        ) : dialog === "重置配置" ? (
          <>
            <p>
              要放弃当前修改，恢复到{source ? "导入时的配置" : "初始预设"}吗？
            </p>
            <div className="actions">
              <button className="btn" onClick={() => show("")}>
                取消
              </button>
              {source && (
                <button className="btn" onClick={() => load()}>
                  清除导入
                </button>
              )}
              <button className="btn primary" onClick={() => load(source)}>
                确认重置
              </button>
            </div>
          </>
        ) : null}
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
      </dialog>
      {notice && !dialog && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
