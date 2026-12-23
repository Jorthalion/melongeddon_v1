import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { ALL_UNLOCKED, createWorld, emptyProgress, encodeRun, stepWorld, type HeroId, type TowerKind } from "../src/game/engine.ts";
import { FEEDBACK_KINDS, FEEDBACK_LOOK, aimedFruit, chipsFor, feedback, feedbackAsked, isLob, layPips, lobAt, setFeedback, type FeedbackKind } from "../src/game/drawFeedback.ts";

// The drawing files leave ".ts" off some imports (Vite adds it); do the same here so the real drawWorld can run.
registerHooks({
  resolve(spec, ctx, next) {
    // import.meta.env is Vite-only.
    if (spec.endsWith("lib/asset.ts")) return { url: "data:text/javascript,export const asset = (p) => p;", format: "module", shortCircuit: true };
    return next(spec.startsWith(".") && !/\.[a-z]+$/.test(spec) ? `${spec}.ts` : spec, ctx);
  },
});
const { drawWorld } = await import("../src/game/draw.ts");

/** A canvas context that accepts everything and counts what was drawn on it. */
function fakeCtx(width = 768) {
  const calls: Record<string, number> = {};
  const own: Record<string, unknown> = {
    canvas: { width, height: 480, clientWidth: width, clientHeight: 480 },
    getTransform: () => ({ a: width / 768 }),
    measureText: (s: string) => ({ width: s.length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => null,
  };
  const ctx = new Proxy(own, {
    get: (t, k: string) => (k in t ? t[k] : (t[k] = () => void (calls[k] = (calls[k] ?? 0) + 1))),
    set: (t, k: string, v) => ((t[k] = v), true),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

/** The clock the room scenes read. Their dust motes take random numbers on real time (drawRoom.ts), so it has to be fixed too. */
let clock = 0;

/** Run `fn` on a fixed random sequence and clock; returns its result and how many numbers were drawn. */
function seeded<T>(fn: () => T): { out: T; used: number } {
  const real = Math.random;
  const realNow = performance.now;
  clock = 1_000_000;
  performance.now = () => clock;
  let s = 20261222;
  let used = 0;
  Math.random = () => {
    used += 1;
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s / 2 ** 32;
  };
  try {
    return { out: fn(), used };
  } finally {
    Math.random = real;
    performance.now = realNow;
  }
}

const KINDS: TowerKind[] = ["melon", "melon", "mortar", "fire", "freeze", "ballista", "reader", "hive", "spitter", "ink", "mortar", "trebuchet", "honey", "cauldron", "peeler", "fire", "melon", "bookworm"];

/** A scripted night: build, fit in the back room, merge where that's allowed, take the first card, six waves. Drawn throughout. */
function play(looks: FeedbackKind[], hero: HeroId, reduced = false) {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true, setup: { night: "midnight", map: "stacks", hero, difficulty: "normal" } });
  const w = api.world;
  const { ctx, calls } = fakeCtx();
  const seen = { lob: 0, great: 0, fitted: 0 };
  api.openSetup();
  api.chooseHero(hero);
  if (hero === "michael") api.pickArmour("ember");
  api.beginNight();
  w.reduced = reduced;
  w.hud.lives = 999;
  setFeedback(looks, api.statsOf);
  const free: Array<[number, number]> = [];
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.pathCells.has(`${c + a},${r + b}`));
      if (near && !w.pathCells.has(k) && !w.shelfCells.has(k) && !w.vergeCells.has(k)) free.push([c, r]);
    }
  // The run with every look off draws too, so the switches are the only difference.
  const draw = () => {
    clock += 1000 / 60;
    drawWorld(ctx, w);
  };
  let kind = 0;
  for (let step = 0, waves = 0; step < 60 * 420 && !(waves >= 6 && w.hud.phase !== "combat") && w.hud.phase !== "victory" && w.hud.phase !== "defeat"; step++) {
    if (w.hud.phase === "prep") {
      w.hud.seeds = 5000;
      for (let i = 0; i < 4 && free.length; i++) {
        const [c, r] = free.splice(0, 1)[0];
        api.chooseBuild(KINDS[kind++ % KINDS.length]);
        api.pointer(c * 48 + 24, r * 48 + 24, "down");
        api.dismissSelection();
      }
      draw();
      for (const k of ["melon", "mortar"] as const) {
        api.openShop(k);
        for (const m of ["reach", "haste", "wide", "heavy"] as const) api.pickMod(m);
        const before = Object.values(w.hud.fitted).flat().length;
        draw();
        seen.fitted = Math.max(seen.fitted, before);
        api.closeShop();
      }
      for (const t of [...w.towers]) {
        if (!w.towers.includes(t) || api.greatOffer(t.id).partner == null) continue;
        w.hud.selected = t.id;
        api.makeGreat();
        seen.great += 1;
        draw();
      }
      w.hud.selected = w.towers[waves % w.towers.length].id;
      for (let i = 0; i < 90; i++) {
        stepWorld(w, 1 / 60);
        draw();
      }
      api.startWave();
      waves += 1;
    } else if (w.hud.phase === "upgrade") {
      if (w.hud.offer.length) api.pickUpgrade(w.hud.offer[0].id);
      else break;
    } else if (w.hud.phase === "consequence") api.startWave();
    stepWorld(w, 1 / 60);
    if (w.shots.some(isLob)) seen.lob += 1;
    if (step % 2 === 0) draw();
  }
  return { world: encodeRun({ ...w, sfx: [] }), kills: w.runLog.kills, seen, calls };
}

for (const hero of ["mynxi", "michael"] as const)
  test(`a night plays out identically with every look on and off (${hero})`, () => {
    const off = seeded(() => play([], hero));
    assert.equal(seeded(() => play([], hero)).out.world, off.out.world, "the test itself repeats exactly");
    const on = seeded(() => play([...FEEDBACK_KINDS], hero));
    const still = seeded(() => play([...FEEDBACK_KINDS], hero, true));
    const stillOff = seeded(() => play([], hero, true));
    setFeedback([]);
    assert.ok(off.out.kills > 30, `a real night was played (${off.out.kills} pops)`);
    assert.ok(off.out.seen.lob > 0, "mortar shells flew");
    assert.ok(off.out.seen.fitted > 0, "the back room sold something");
    if (hero === "michael") assert.ok(off.out.seen.great > 0, "two towers were merged");
    assert.equal(on.out.world, off.out.world);
    assert.equal(on.used, off.used, "the same number of random numbers");
    for (const look of FEEDBACK_KINDS) assert.equal(seeded(() => play([look], hero)).out.world, off.out.world, look);
    setFeedback([]);
    assert.equal(still.out.world, stillOff.out.world);
    assert.equal(still.used, stillOff.used);
    assert.notDeepEqual(on.out.calls, off.out.calls, "the looks did draw something");
  });

test("every look is off by default, and the address asks for them by name", () => {
  setFeedback([]);
  assert.deepEqual(Object.values(feedback), [false, false, false, false, false]);
  assert.deepEqual(feedbackAsked(""), []);
  assert.deepEqual(feedbackAsked("?feedback=aim,mortar,nonsense"), ["mortar", "aim"]);
  assert.deepEqual(feedbackAsked("?feedback=all"), [...FEEDBACK_KINDS]);
});

test("a lob starts and lands on the floor, and is highest half way", () => {
  const at = (x: number) => lobAt({ x, y: 0, tx: 200, ty: 0 } as never, 0, 0);
  assert.equal(at(0).h, 0);
  assert.equal(at(200).h, 0);
  assert.ok(at(100).h > at(40).h && at(100).h > at(160).h);
  assert.ok(at(100).h <= FEEDBACK_LOOK.arcMax);
});

test("the upgrade tag names what really changed, biggest first", () => {
  const was = { dmg: 40, range: 130, interval: 1 };
  assert.deepEqual(chipsFor(was, { dmg: 50, range: 130, interval: 0.5 }, true).map((c) => [c.icon, Math.round(c.pct)]), [["speed", 100], ["dmg", 25]]);
  assert.deepEqual(chipsFor(was, { ...was }, false), []);
  assert.deepEqual(chipsFor(was, { ...was }, true), [{ icon: "other", pct: 0 }]);
});

test("pip rows that would cover each other are moved apart", () => {
  const { rows, r } = layPips([{ x: 100, y: 50, pips: [1, 2] }, { x: 104, y: 50, pips: [1] }, { x: 300, y: 50, pips: [1] }]);
  assert.ok(Math.abs(rows[0].y - rows[1].y) >= r * 1.7);
  assert.equal(rows[2].y, 50);
});

test("no aim line for a tower that isn't aiming at anything", () => {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true });
  assert.equal(aimedFruit(api.world), null);
});
