import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLOSE_TILE_PX, TOUCH_PX, closeUpZoom, edgeTap, phoneMode, phoneRails } from "../src/lib/layout.ts";

// The phone layout's sums and structure. What a finger meets on the real screen (nothing over a tile, 44 px
// buttons, taps and pans) is checked in a browser by scripts/phone-check.ts.
const src = (f: string) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("only a touch screen with a short side of 500 px or less is a phone", () => {
  assert.equal(phoneMode(812, 375, true), "landscape");
  assert.equal(phoneMode(375, 812, true), "portrait");
  assert.equal(phoneMode(812, 375, false), null, "a small desktop window keeps the desktop layout");
  assert.equal(phoneMode(768, 1024, true), null, "a tablet too");
  assert.equal(phoneMode(1920, 1080, false), null);
  assert.equal(phoneMode(0, 0, true), null, "not measured yet");
});

test("the rails fit two 44 px buttons side by side and leave a 16-column board at least 25 px tiles", () => {
  for (const w of [640, 667, 718, 740, 812, 932]) {
    const { left, right } = phoneRails(w);
    assert.ok(left >= 2 * TOUCH_PX + 12 && right >= 2 * TOUCH_PX + 12, `rails at ${w}`);
    assert.ok((w - left - right) / 16 >= 25, `tiles at ${w}`);
  }
});

test("the close-up makes a tile about 45 px, whatever it was", () => {
  for (const tile of [15.5, 22, 34]) assert.ok(Math.abs(tile * closeUpZoom(tile) - CLOSE_TILE_PX) < 0.01);
  assert.ok(closeUpZoom(44) > 1.1, "the button always does something");
});

test("a tap a hair off the board is the edge tile; one further off is not", () => {
  assert.deepEqual(edgeTap(-20, 100, 768, 480, 28), { x: 1, y: 100 });
  assert.deepEqual(edgeTap(780, 490, 768, 480, 28), { x: 767, y: 479 });
  assert.deepEqual(edgeTap(-40, 100, 768, 480, 28), { x: -40, y: 100 });
  assert.deepEqual(edgeTap(300, 100, 768, 480, 28), { x: 300, y: 100 });
});

test("the phone's look lives in one place: PhoneHud names no colour, border or corner of its own for its parts", () => {
  const hud = src("phone/PhoneHud.tsx");
  assert.ok(!/<button\b[^>]*\b(bg-|border|rounded)/.test(hud), "a button styled outside the kit");
  assert.ok(!/\bbg-\[linear-gradient/.test(hud));
  assert.ok(!/\brounded-(lg|xl|md)\b/.test(hud), "corners come from the kit");
});

test("the desktop never gets the phone's parts", () => {
  const game = src("MelonGame.tsx");
  assert.match(game, /const phone = [^\n]*phoneMode\(box\.sw, box\.sh, coarse\) : null;/);
  assert.match(game, /drawRoomBeyond\(.*, phoneRef\.current != null\);/);
  assert.match(game, /phoneRef\.current \? PAN_PAST : 0/);
});
