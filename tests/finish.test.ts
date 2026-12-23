import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { offersReplay, victoryAction } from "../src/game/keys.ts";
import { nudgeIntoView } from "../src/lib/onScreen.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("a victory card says Play again once, whatever the night", () => {
  for (const night of ["midnight", "overflow", "siege", "endless", "draft"] as const) {
    const main = victoryAction(night) === "Play again" ? 1 : 0;
    assert.equal(main + (offersReplay(night) ? 1 : 0), 1, night);
  }
});

test("a tooltip moves just far enough to be whole on the screen", () => {
  const box = (left: number, top: number, w = 200, h = 100) => ({ left, top, right: left + w, bottom: top + h });
  assert.deepEqual(nudgeIntoView(box(50, 50), 800, 600), { x: 0, y: 0 });
  assert.deepEqual(nudgeIntoView(box(700, 550), 800, 600), { x: -108, y: -58 });
  assert.deepEqual(nudgeIntoView(box(-20, -5), 800, 600), { x: 28, y: 13 });
  // Taller than the screen: its top stays in view.
  assert.deepEqual(nudgeIntoView(box(50, 100, 200, 900), 800, 600), { x: 0, y: -92 });
});

test("menus follow the game's own Reduce motion setting, in one place", () => {
  const css = read("src/brass.css") + read("src/styles.css");
  assert.match(css, /\[data-still\] :is\(\*, ::before, ::after\) \{\s*animation: none !important;\s*transition: none !important;/);
  assert.doesNotMatch(css, /@media \(prefers-reduced-motion/, "the setting starts as the system's preference; a second switch could disagree with it");
  assert.match(read("src/components/brass.tsx"), /"data-still": world\.reduced/);
});

test("keyboard focus has one ring, and what can't be pressed one look", () => {
  const css = read("src/brass.css");
  assert.match(css, /\[data-look\] :focus-visible \{\s*outline: 3px solid var\(--b-lamp\)/);
  assert.match(css, /:is\(\.b-btn, \.b-gold, \.b-act, \.b-menu\):is\(:disabled, \[aria-disabled="true"\]\)/);
});
