import assert from "node:assert/strict";
import { parse, serialize, initial, changes } from "./src/config";
const text =
  "; test\r\n[settings]\r\nmouse=yes\r\nMouse = off\r\n[menu]\r\n1 = 示例,foo=a\r\n[keys]\r\nprefix=C-a\r\nsearch = f\r\n[theme]\r\naccent=#ABCDEF\r\nbackground=123456\r\n[unknown]\r\nmouse=true";
const src = parse(text);
assert.equal(src.cfg.mouse, false);
assert.equal(src.cfg.prefix, "C-a");
assert.equal(src.colors.background, "#123456");
assert.equal(serialize(src.cfg, src), text);
assert.equal(
  serialize({ ...src.cfg, mouse: true }, src),
  text.replace("Mouse = off", "Mouse = true"),
);
assert.equal(
  serialize({ ...src.cfg, prefix: "C-b" }, src),
  text.replace("C-a", "C-b"),
);
assert.deepEqual(changes(src.cfg, src), []);
const custom = {
  ...src.cfg,
  scrollback: 500000,
  accent: "#ffeecc",
  session: false,
};
const result = serialize(custom, src);
assert.deepEqual(parse(result).cfg, custom);
assert(!result.replaceAll("\r\n", "").includes("\n"));
assert.deepEqual(parse(serialize(initial)).cfg, initial);
assert.equal(
  parse("mouse=0\n[general]\nscrollback=199\nanim=800\ntheme=constructor")
    .warnings.length,
  3,
);
assert.throws(() => parse("not ini"));
assert.throws(() => parse("[general]\n\0"));
console.log("INI regression checks passed");
