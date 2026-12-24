import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The tips and the Coming up bar share the top of the board: the bar owns it, the tips sit in a dock
// in the page flow (under the bar, in the side column, or above the build bar on a phone), so they can
// never overlap the bar or the board. Measured by hand at 1920×1080, 1366×768, 1280×720, 1440×900 and
// 375×812 (bounding rects: no overlap). These checks keep the structure that guarantees it.
// Line endings normalised: a Windows checkout (core.autocrlf) has CRLF, and some checks match across lines.
const src = (f: string) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("no tip floats over the board: every tip is a TipCard in the dock, none absolutely placed", () => {
  const tips = src("TutorialHint.tsx");
  assert.ok(!/\babsolute\b/.test(tips), "a tip is positioned absolutely again");
  for (const name of ["TutorialHint", "ChuteTip", "SiegeTip", "ComboTip", "NativesTip"]) {
    const body = tips.slice(tips.indexOf(`export function ${name}(`));
    const end = body.indexOf("\nexport ", 1);
    assert.match(end > 0 ? body.slice(0, end) : body, /<TipCard/, `${name} doesn't use TipCard`);
  }
});

test("the tip dock comes after the Coming up bar and before the board; phones dock it above the build bar", () => {
  const game = src("MelonGame.tsx");
  const bar = game.indexOf("<ComingUpBar");
  const top = game.indexOf('tipDock("top"');
  const canvas = game.indexOf("<canvas");
  assert.ok(bar >= 0 && top > bar && canvas > top, "order: bar, tip dock, board");
  const bottom = game.indexOf('tipDock("bottom"');
  assert.ok(bottom > canvas && bottom < game.lastIndexOf("<BuildFooter"), "phones: the dock sits between the board and the build bar");
  assert.ok(game.includes('tipDock("side"'), "wide layout: the dock is in the side column");
  assert.ok(!/<Tips\b[^>]*\/>\s*\n\s*<canvas/.test(game));
});

test("phones: the back room button leaves the board for the build bar", () => {
  const game = src("MelonGame.tsx");
  assert.match(game, /!wide && !phone && \(!\(narrow \|\| side\) \|\| hud\.workshop != null\) \? <BackRoomTab/);
  assert.match(game, /backRoom=\{narrow[^}]*<BackRoomTab[^>]*compact/);
  // A phone on its side too: the button heads the build column instead of covering the board's right edge.
  assert.match(game, /backRoom=\{side[^}]*<BackRoomTab[^>]*compact keyHint/);
});

test("Mynxi's lesson card sits above the board, never over it or the Coming up bar", () => {
  const tutor = src("MynxiTutor.tsx");
  assert.ok(!/absolute/.test(tutor), "Mynxi's card floats over the board again");
  const game = src("MelonGame.tsx");
  const bar = game.indexOf("<ComingUpBar");
  const box = game.indexOf("{tutorOn && !side && (!phone || (showPlace && hud.workshop == null)) ? <MynxiTutor");
  const canvas = game.indexOf("<canvas");
  assert.ok(bar >= 0 && box > bar && canvas > box, "order: Coming up bar, Mynxi, board");
  // Three places, never two at once: over the board column normally, at the head of the build column on short
  // landscape screens (the side layout), where the board column has no height to spare, and on a phone's
  // back room and between-wave cards above the cards (they open over the whole build side there).
  assert.equal(game.split("<MynxiTutor").length, 4);
  assert.match(game, /\{tutorOn \? <MynxiTutor[^\n]*\n\s*<div className="relative min-h-0 flex-1">/);
  assert.match(game, /const side = [^\n]*&& !phone;/);
  // Capped and scrollable there, so a long lesson never pushes its Next button off a short screen.
  // Keyed on the lesson, so each new lesson starts scrolled to the top.
  assert.match(game, /\{side && tutorOn \? <div key=\{hud\.guide \?\? "tips"\} className="max-h-\[55%\] shrink-0 overflow-y-auto pt-2"><MynxiTutor/);
  assert.ok(game.indexOf("<MynxiTutor") < game.indexOf("<BuildFooter\n            api={api}\n            onGesture={gesture}\n            column\n"), "in the build column, above the build bar");
  // The between-wave card shares the board's box, so it starts below Mynxi too.
  assert.ok(game.indexOf("<CardOverlay") > canvas);
});

test("side layout (a phone on its side): the tips head the build column, not the board column", () => {
  const game = src("MelonGame.tsx");
  assert.match(game, /\{side \? <div className="max-h-\[40%\] shrink-0 overflow-y-auto px-3 pt-2">\{tipDock\("side", "line"\)\}<\/div> : null\}/);
  // The top dock: not on narrow or side layouts, and on a phone only while a tip from the rail is open, on its side.
  assert.ok(game.includes('{showPlace && !column && !narrow && (!phone || (phone === "landscape" && tipOpen)) ? tipDock("top", phone ? "full" : "line") : null}'));
  // The Back room tab never overhangs a short board.
  assert.match(src("Shop.tsx"), /absolute top-1\/2 right-0 z-10 flex max-h-\[calc\(100%-0\.5rem\)\]/);
});

test("a phone on its side: one tip at a time, and the Coming up chips never run under the threat pips", () => {
  assert.ok(src("MelonGame.tsx").includes("phoneland:[&>[data-tip]~[data-tip]]:hidden"));
  const bar = src("ComingUpBar.tsx");
  assert.match(bar, /phoneland:flex-wrap[^"]*phoneland:overflow-x-hidden/);
  assert.match(bar, /data-more-chips/);
});

test("a Dig with a find on a narrow touch screen: the finds get their own row, clear of the close button", () => {
  const hud = src("GameHUD.tsx");
  assert.match(hud, /finds \? "touch:max-sm:flex-wrap/);
  assert.match(hud, /row \? "touch:max-sm:order-last touch:max-sm:basis-full/);
});

test("a phone on its side: a waiting Dig find sits under Start wave, and the column returns to the top for it", () => {
  const hud = src("GameHUD.tsx");
  assert.match(hud, /sticky top-0 [^"]*phoneland:-order-2/);
  assert.match(hud, /touch:flex phoneland:-order-1">/);
  assert.match(hud, /sideFinds \? "phoneland:-order-1"/);
  assert.match(hud, /if \(digUp && bar\.current[^\n]*scrollTop = 0/);
});

test("a touch laptop can pinch the board: the zoom button shows while zoomed, and every night starts unzoomed", () => {
  const game = src("MelonGame.tsx");
  assert.ok(game.includes("showPlace && !hud.menu && (coarse || zoomed) ?"));
  assert.ok(game.includes("viewRef.current.zoom = z > 1.01 ? z : 1;"), "a zoom too small for the button must not stay on");
  assert.match(game, /if \(phase !== "coldopen" && phase !== "select" && phase !== "poster"\) return;\n[^}]*viewRef\.current\.zoom = 1;\n\s*setZoomed\(false\);\n\s*\}, \[phase\]\);/);
});

test("side layout: the pinned Start wave row holds the column's top padding, so it can't sit on the tabs", () => {
  const hud = src("GameHUD.tsx");
  assert.ok(hud.includes('px-3 ${backRoom ? "pb-3" : "py-3"}'), "padding on the scroller pushes the sticky row down");
  assert.match(hud, /"sticky top-0 z-10 flex [^"]*pt-3/);
  assert.match(src("Shop.tsx"), /keyHint \? <kbd [^>]*>B<\/kbd>/);
});
