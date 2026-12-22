import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { BOARDS, CELL, createWorld, stepWorld } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });
const { FURNITURE, doorways, opening, signSize } = await import("../src/game/roomMeridian.ts");
const { VIOLET_RUNNER, runnerLook } = await import("../src/game/roomCorporate.ts");
const { roomFrame, roomScene } = await import("../src/game/drawRoom.ts");

const board = BOARDS.meridian;

/** An Acquisitions night in Meridian Nexus, on the board. */
function meridianRun() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("draft");
  api.chooseMap("meridian");
  api.chooseHero("mynxi");
  api.beginNight();
  return api;
}

/** Play a wave with nothing leaking; the choice after it is left on screen. */
function clear(api: ReturnType<typeof meridianRun>) {
  const w = api.world;
  api.startWave();
  for (let i = 0; i < 60 * 240 && w.hud.phase === "combat"; i++) {
    w.enemies.length = 0;
    stepWorld(w, 1 / 60);
  }
}
function choose(api: ReturnType<typeof meridianRun>) {
  const w = api.world;
  if (w.hud.draftOffer.length) api.draftTower(w.hud.draftOffer[0]);
  if (w.hud.offer.length) api.pickUpgrade(w.hud.offer[0].id as Parameters<typeof api.pickUpgrade>[0]);
}

test("Meridian's furniture stands on exactly the board's blocked tiles, once each", () => {
  const drawn: string[] = [];
  for (const f of FURNITURE) for (let c = f.c; c < f.c + f.w; c++) for (let r = f.r; r < f.r + f.h; r++) drawn.push(`${c},${r}`);
  assert.equal(new Set(drawn).size, drawn.length, "no tile twice");
  // Columns 6 and 13 are the partition walls, drawn as walls.
  const blocked = (board.shelves ?? []).map(([c, r]) => `${c},${r}`).filter((k) => !/^(6|13),/.test(k));
  assert.deepEqual([...drawn].sort(), blocked.sort());
});

test("the checkpoints follow the way in, and an opening waits for the choice on screen", () => {
  const api = meridianRun();
  const w = api.world;
  assert.ok(roomScene(w)?.ownExit);
  assert.deepEqual(roomFrame(w), { l: 26, t: 72, r: 26, b: 22 });
  assert.equal(opening(w), null);
  assert.deepEqual(doorways(w), [[13, 2]]);
  for (let n = 1; n <= 4; n++) {
    clear(api);
    choose(api);
  }
  assert.equal(opening(w), null, "nothing has opened yet");
  clear(api);
  // Wave 5 is over: the Archive is open under the rules, but its lights wait for the player's choice.
  assert.deepEqual(doorways(w), [[13, 2], [6, 10]]);
  if (w.hud.offer.length || w.hud.draftOffer.length) assert.equal(opening(w)?.t, 0);
  assert.equal(opening(w)?.wing.id, "archive");
  for (let i = 0; i < 4 && (w.hud.offer.length || w.hud.draftOffer.length); i++) choose(api);
  assert.equal(opening(w)?.wing.id, "archive");
  // The active door is always where the route starts.
  const last = doorways(w).at(-1)!;
  assert.deepEqual([Math.floor(w.points[0].x / CELL), Math.floor(w.points[0].y / CELL)], last);
  // A resumed night just shows its rooms as they are.
  const b = createWorld(() => {}, {});
  assert.equal(b.resumeRun(api.saveRun()!), true);
  assert.equal(opening(b.world), null);
  // Closing them again (a new night) is no opening either.
  api.restartNight();
  assert.equal(opening(w), null);
  assert.deepEqual(doorways(w), [[13, 2]]);
});

test("the wing signs are readable on a phone", () => {
  // A 375 px phone shows the 1108 px room at 0.338; the painted layer's scale is rounded up to a half step.
  const small = signSize(1, 2) * 0.85 * (375 / 1108);
  assert.ok(small >= 10.5, `the small line is ${small.toFixed(1)} px`);
  assert.equal(signSize(1.5, 1), 19);
});

test("Meridian's runner is violet unless the player has their own carpet colour", () => {
  const w = meridianRun().world;
  w.hud.cosmetics = { ...w.hud.cosmetics, carpet: "crimson" };
  assert.equal(runnerLook(w, VIOLET_RUNNER), VIOLET_RUNNER);
  const seen = new Set<string>();
  for (const carpet of ["red", "blue", "green", "black"] as const) {
    w.hud.cosmetics = { ...w.hud.cosmetics, carpet };
    seen.add(runnerLook(w, VIOLET_RUNNER).field);
  }
  assert.equal(seen.size, 4);
  assert.ok(!seen.has(VIOLET_RUNNER.field));
});
