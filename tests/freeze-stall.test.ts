import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_UNLOCKED, CELL, THAW, createWorld, emptyProgress, stepWorld, type HeroId, type MapId, type TowerKind } from "../src/game/engine.ts";

// Issue 1b (phone bot, the Greenhouse, wave 14): a Freeze cannon that fires faster than its freeze
// lasts held the last fruit of a wave frozen for 36 minutes, with no damage tower in reach, so the
// wave never ended. One unbroken freeze now lasts THAW.hold at most, then the fruit walks a moment before
// it can freeze again, so it always creeps on.
function start(map: MapId = "greenhouse", hero: HeroId = "vael") {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), setup: { night: "midnight", map, hero } });
  api.openSetup();
  api.chooseHero(hero);
  api.beginNight();
  api.world.hud.seeds = 99999;
  api.world.hud.lives = 999;
  return api;
}
type Api = ReturnType<typeof start>;

/** Build where it will stand, trying tiles nearest a spot until one takes. */
function buildNear(api: Api, kind: TowerKind, x: number, y: number) {
  const w = api.world;
  const cells: [number, number, number][] = [];
  for (let c = 0; c < 40; c++) for (let r = 0; r < 30; r++) cells.push([c, r, Math.hypot(c * CELL + CELL / 2 - x, r * CELL + CELL / 2 - y)]);
  cells.sort((a, b) => a[2] - b[2]);
  for (const [c, r] of cells) {
    api.chooseBuild(kind);
    api.pointer(c * CELL + CELL / 2, r * CELL + CELL / 2, "down");
    api.dismissSelection();
    const t = w.towers.find((t) => t.kind === kind && t.c === c && t.r === r);
    if (t) return t;
  }
  throw new Error(`no room for ${kind}`);
}

test("a Freeze cannon can't hold the last fruit of a wave forever", () => {
  const api = start();
  const w = api.world;
  const bend = w.points[3];
  const freeze = buildNear(api, "freeze", bend.x, bend.y);
  api.startWave();
  for (let i = 0; i < 60 * 30 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  // One fruit no shot can kill, standing at the bend under the cannon (the bot's pumpkin).
  const f = w.enemies[0];
  Object.assign(f, { x: bend.x, y: bend.y, wp: 3, hp: 1e9, maxHp: 1e9, guard: "none", shell: 0, boss: false });
  const at = { x: f.x, y: f.y };
  let held = 0;
  let longest = 0;
  for (let i = 0; i < 60 * 30; i++) {
    w.enemies = [f];
    // The worst case: the cannon is always ready to fire again.
    freeze.cd = Math.min(freeze.cd, 0.2);
    stepWorld(w, 1 / 60);
    held = f.slow === 0 ? held + 1 / 60 : 0;
    longest = Math.max(longest, held);
  }
  assert.ok(Math.hypot(f.x - at.x, f.y - at.y) > CELL, `it crept on (${Math.round(Math.hypot(f.x - at.x, f.y - at.y))} px in 30 s)`);
  assert.ok(longest <= THAW.hold + 0.05, `held ${longest.toFixed(2)} s at a stretch (at most ${THAW.hold})`);
});

test("one Freeze hit still holds its full time, and a fresh fruit freezes as before", () => {
  const api = start();
  const w = api.world;
  const bend = w.points[3];
  const freeze = buildNear(api, "freeze", bend.x, bend.y);
  api.startWave();
  for (let i = 0; i < 60 * 30 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  const f = w.enemies[0];
  Object.assign(f, { x: bend.x, y: bend.y, wp: 3, hp: 1e9, maxHp: 1e9, guard: "none", shell: 0, boss: false });
  freeze.cd = 0;
  for (let i = 0; i < 60 && f.freeze <= 0; i++) {
    w.enemies = [f];
    stepWorld(w, 1 / 60);
  }
  assert.ok(Math.abs(f.freeze - 1.45) < 0.03, `frozen by the first hit (${f.freeze.toFixed(2)} s)`);
  // No more shots: it stays held until the hit's time runs out, then walks.
  freeze.cd = 999;
  let still = 0;
  while (f.freeze > 0 && still < 5) {
    w.enemies = [f];
    stepWorld(w, 1 / 60);
    still += 1 / 60;
  }
  assert.ok(Math.abs(still - 1.45) < 0.05, `held ${still.toFixed(2)} s`);
  assert.ok((f.thawT ?? 0) > 0, "thawing");
});

/** Cannons at their own firing rate on fruit that can't die; how far each walked in a minute. */
function minute(map: MapId, wp: number, cannons: number, fruit = 1) {
  const api = start(map);
  const w = api.world;
  const at = { ...w.points[wp] };
  for (let i = 0; i < cannons; i++) buildNear(api, "freeze", at.x, at.y);
  api.startWave();
  for (let i = 0; i < 60 * 30 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  const first = w.enemies[0];
  Object.assign(first, { x: at.x, y: at.y, wp: wp + 1, hp: 1e9, maxHp: 1e9, guard: "none", shell: 0, boss: false });
  const all = Array.from({ length: fruit }, (_, i) => (i ? { ...first, id: 90000 + i } : first));
  let iced = false;
  for (let i = 0; i < 60 * 60; i++) {
    w.enemies = [...all];
    if (map === "basement") w.water = 1;
    stepWorld(w, 1 / 60);
    iced ||= w.ice.length > 0;
  }
  return { iced, walked: Math.min(...all.map((f) => Math.hypot(f.x - at.x, f.y - at.y))) };
}
/** The same with the old rule: no cap and no thaw. */
function uncapped<T>(run: () => T): T {
  const now = { ...THAW };
  Object.assign(THAW, { hold: 999, walk: 0 });
  try {
    return run();
  } finally {
    Object.assign(THAW, now);
  }
}

for (const cannons of [1, 3]) {
  test(`${cannons} Freeze cannon(s) at their normal rate: held for good under the old rule, not now`, () => {
    const before = uncapped(() => minute("greenhouse", 3, cannons)).walked;
    assert.ok(before < CELL, `the old rule stalls it (${Math.round(before)} px)`);
    const { walked } = minute("greenhouse", 3, cannons);
    assert.ok(walked > CELL * 2, `it gets away (${Math.round(walked)} px)`);
  });
}

for (const fruit of [1, 2]) {
  test(`the Basement: ${fruit} fruit in iced water gets away too`, () => {
    const before = uncapped(() => minute("basement", 1, 2, fruit)).walked;
    assert.ok(before < CELL, `the old rule stalls it (${Math.round(before)} px)`);
    const { walked, iced } = minute("basement", 1, 2, fruit);
    assert.ok(iced, "the water did freeze");
    assert.ok(walked > CELL * 2, `it gets away (${Math.round(walked)} px)`);
  });
}

test("a Freeze hit on a thawing fruit still puts out its fire", () => {
  const api = start();
  const w = api.world;
  const bend = w.points[3];
  const freeze = buildNear(api, "freeze", bend.x, bend.y);
  api.startWave();
  for (let i = 0; i < 60 * 30 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  const f = w.enemies[0];
  Object.assign(f, { x: bend.x, y: bend.y, wp: 3, hp: 1e9, maxHp: 1e9, guard: "none", shell: 0, boss: false, speed: 0, thawT: 99, burnT: 99 });
  freeze.cd = 0;
  for (let i = 0; i < 60; i++) {
    w.enemies = [f];
    stepWorld(w, 1 / 60);
  }
  assert.ok((f.doused ?? 0) > 0 && (f.burnT ?? 0) <= 0, "doused");
  assert.ok((f.frost ?? 0) > 0, "and frosted");
  assert.ok(f.freeze <= 0, "but not frozen");
});

// Fuzzer (Acquisitions, the Greenhouse, wave 14): a Creeping Squash sat on its own vine, healing, for good.
// A Freeze cannon and two Bell towers took turns: every hush landed on the ice and started the THAW count
// again, so the freeze never ran out and the fruit never walked. A stop on top of the ice now counts towards
// the same THAW.hold, and it gets its moment's walk after.
test("a Bell between Freeze hits doesn't start the thaw count again", () => {
  const api = start("greenhouse", "mynxi");
  const w = api.world;
  const bend = w.points[3];
  const freeze = buildNear(api, "freeze", bend.x, bend.y);
  const bell = buildNear(api, "bell", bend.x, bend.y);
  api.startWave();
  for (let i = 0; i < 60 * 30 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  const f = w.enemies[0];
  Object.assign(f, { x: bend.x, y: bend.y, wp: 3, hp: 1e9, maxHp: 1e9, guard: "none", shell: 0, boss: false });
  const at = { x: f.x, y: f.y };
  let held = 0;
  let longest = 0;
  let hushes = 0;
  for (let i = 0; i < 60 * 60; i++) {
    w.enemies = [f];
    // The cannon is always ready again; a hush every two seconds (two bells half a ring apart).
    freeze.cd = Math.min(freeze.cd, 0.2);
    bell.cd = i % 120 === 60 ? 0 : 99;
    stepWorld(w, 1 / 60);
    if (i % 120 === 60 && f.stunBy === "bell") hushes++;
    held = f.slow === 0 ? held + 1 / 60 : 0;
    longest = Math.max(longest, held);
  }
  assert.ok(hushes >= 5, `the bell rang on it (${hushes})`);
  assert.ok(Math.hypot(f.x - at.x, f.y - at.y) > CELL * 2, `it crept on (${Math.round(Math.hypot(f.x - at.x, f.y - at.y))} px in 60 s)`);
  // The ice holds THAW.hold at most; a hush landing at the very end can add its own stop.
  assert.ok(longest <= THAW.hold + 1, `held ${longest.toFixed(2)} s at a stretch`);
});
