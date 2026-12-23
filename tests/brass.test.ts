import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const css = src("brass.css");

/** The materials of one look, over the lamplight ones. */
function look(selector: string) {
  const vars = new Map<string, string>();
  for (const s of new Set(["[data-look] {", selector])) {
    const at = css.indexOf(`\n${s}`);
    assert.ok(at >= 0, s);
    for (const [, k, v] of css.slice(at, css.indexOf("}", at)).matchAll(/(--b-[\w-]+): ([^;]+);/g)) vars.set(k, v);
  }
  return vars;
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [name, selector] of [["lamplight", "[data-look] {"], ["corporate", '[data-look="corporate"] {']]) {
  test(`${name}: words and prices are easy to read on every surface`, () => {
    const v = look(selector);
    for (const ground of ["--b-ink", "--b-panel", "--b-raised", "--b-chosen", "--b-deep"])
      for (const ink of ["--b-text", "--b-muted", "--b-gold", "--b-seed"]) {
        const c = contrast(v.get(ink)!, v.get(ground)!);
        assert.ok(c >= 4.5, `${ink} on ${ground}: ${c.toFixed(2)}`);
      }
    for (const stop of v.get("--b-plate")!.match(/#[0-9a-f]{6}/g)!) assert.ok(contrast(v.get("--b-plate-text")!, stop) >= 4.5, `plate at ${stop}`);
  });
}

test("Meridian changes materials only: no second set of parts", () => {
  assert.equal(css.match(/data-look="corporate"/g)!.length, 1);
});

test("Meridian's violet is only up during its own night; everything before a night is lamplight", () => {
  assert.match(src("components/MelonGame.tsx"), /phase !== "poster" \? brassLook\(api\.world, inRun\) : \{\}/);
  assert.match(src("components/brass.tsx"), /night && world\.hud\.map === "meridian" \? "corporate" : "lamplight"/);
});

test("a card taken by click or by number key gets its stamp, and the game never waits for it", () => {
  assert.equal(src("components/CardPicker.tsx").match(/stampPick\(/g)!.length, 2);
  assert.match(src("components/hotkeys.ts"), /stampPick\(action\.index, \(\) => runKeyAction/);
  const stamp = src("components/pickStamp.ts");
  assert.ok(stamp.indexOf("take();") < stamp.indexOf("requestAnimationFrame"));
  assert.match(stamp, /ghost\.inert = true/);
});
