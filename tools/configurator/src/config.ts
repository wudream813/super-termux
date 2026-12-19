import data from "./catalog.json";

export const names = {
  dracula: "Dracula",
  "github-dark": "GitHub Dark",
  "one-dark": "One Dark",
  nord: "Nord",
  "gruvbox-dark": "Gruvbox Dark",
};
export type Theme = keyof typeof names;
export const flags = {
  mouse: "启用鼠标操作",
  session: "保存并恢复会话",
  confirm_on_exit: "退出前确认",
  confirm_on_close: "关闭窗格前确认",
  search_case_sensitive: "搜索区分大小写",
  graphics: "图形协议直通",
  copy_move_deselect: "移动复制光标时取消选择",
};
export const defaults = {
  theme: "github-dark" as Theme,
  prefix: "C-b",
  scrollback: 10000,
  mouse: true,
  session: true,
  confirm_on_exit: false,
  confirm_on_close: false,
  search_case_sensitive: false,
  graphics: true,
  copy_move_deselect: true,
  anim: "normal",
  accent: "",
};
export type Config = typeof defaults;
export type Key = keyof Config;
export const initial = {
  ...defaults,
  theme: "dracula" as Theme,
  accent: "#bd93f9",
};
const keys = Object.keys(defaults) as Key[];
const own = (obj: object, k: string) =>
  Object.prototype.hasOwnProperty.call(obj, k);
export function parse(text: string) {
  if (!text.trim() || text.includes("\0") || /^\uFEFF/.test(text))
    throw Error("请使用非空的 UTF-8 无 BOM 配置文件");
  const lines = text.split(/\r?\n/);
  const cfg = { ...defaults },
    colors: Record<string, string> = Object.create(null);
  const positions: Partial<Record<Key, number>> = {};
  const warnings: string[] = [];
  let section = "",
    known = false;
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || /^[#;]/.test(line)) return;
    const header = line.match(/^\[([^\]]*)\]/);
    if (header) {
      section = header[1].toLowerCase() || "?";
      known ||= ["settings", "general", "theme", "menu", "keys"].includes(
        section,
      );
      return;
    }
    const eq = line.indexOf("=");
    if (eq < 1) return;
    const k = line.slice(0, eq).trim().toLowerCase() as Key,
      v = line.slice(eq + 1).trim(),
      val = v.toLowerCase();
    if (section === "theme") {
      if (!own(data.themes.nord, k)) return;
      if (/^#?[a-f\d]{6}$/.test(val)) colors[k] = "#" + val.slice(-6);
      else warnings.push(`第 ${i + 1} 行：${k} 颜色无法预览`);
      if (k !== "accent") return;
    } else if (
      !["", "general", "settings"].includes(section) &&
      !(section === "keys" && k === "prefix")
    )
      return;
    else if (k === "accent" || !own(defaults, k)) return;
    known = true;
    positions[k] = i;
    if (k === "theme" && own(names, val)) cfg.theme = val as Theme;
    else if (k === "prefix" && /^[cm]-[a-z]$/i.test(v))
      cfg.prefix = v[0].toUpperCase() + val.slice(1);
    else if (k === "scrollback" && /^\d+$/.test(v) && +v >= 200 && +v <= 500000)
      cfg.scrollback = +v;
    else if (
      k === "anim" &&
      (/^(normal|short|off|none)$/.test(val) || (/^\d+$/.test(v) && +v <= 600))
    )
      cfg.anim = val;
    else if (k === "accent") cfg.accent = colors.accent || "";
    else if (own(flags, k) && /^(true|on|yes|1|false|off|no|0)$/.test(val))
      cfg[k as keyof typeof flags] = /^(true|on|yes|1)$/.test(val);
    else warnings.push(`第 ${i + 1} 行：${k} 不支持预览，使用默认值显示`);
  });
  if (!known) throw Error("未找到 super-termux 配置段或可识别的设置");
  return {
    lines,
    cfg,
    colors,
    positions,
    warnings,
    eol: text.includes("\r\n") ? "\r\n" : "\n",
  };
}
export type Source = ReturnType<typeof parse>;
export function changes(cfg: Config, source?: Source) {
  return keys.filter((k) => cfg[k] !== (source?.cfg ?? initial)[k]);
}
export function serialize(cfg: Config, source?: Source) {
  const lines = source?.lines.slice() ?? [],
    eol = source?.eol ?? "\n";
  const added: string[] = [];
  let last = "";
  for (const k of source ? changes(cfg, source) : keys) {
    const at = source?.positions[k];
    if (at !== undefined) {
      const row = lines[at];
      lines[at] =
        row.slice(0, row.indexOf("=") + 1) +
        (row.split("=")[1].match(/^\s*/)?.[0] ?? "") +
        cfg[k];
    } else {
      const group = k === "accent" ? "theme" : "general";
      if (group !== last) {
        if (last) added.push("");
        added.push(`[${group}]`);
        last = group;
      }
      added.push(`${k} = ${cfg[k]}`);
    }
  }
  if (added.length) lines.push(...added, "");
  return lines.join(eol);
}
