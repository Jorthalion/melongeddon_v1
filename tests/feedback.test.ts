import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { ALL_UNLOCKED, createWorld, emptyProgress, encodeRun, stepWorld, type HeroId, type TowerKind } from "../src/game/engine.ts";
import { FEEDBACK_LOOK, LOOKS, PROTOTYPES, aimedFruit, beginFeedback, chipsFor, feedback, feedbackAsked, isLob, landings, layPips, lobAt, pipsToShow, setLooks, setPrototypes, type Look, type Prototype } from "../src/game/drawFeedback.ts";
import { CALM, calmCounts } from "../src/game/drawCalm.ts";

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
function play(looks: readonly (Look | Prototype)[], hero: HeroId, reduced = false) {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true, setup: { night: "midnight", map: "stacks", hero, difficulty: "normal" } });
  const w = api.world;
  const { ctx, calls } = fakeCtx();
  const seen = { lob: 0, great: 0, fitted: 0, circles: 0, calmest: 0 };
  api.openSetup();
  api.chooseHero(hero);
  if (hero === "michael") api.pickArmour("ember");
  api.beginNight();
  w.reduced = reduced;
  w.hud.lives = 999;
  setLooks(LOOKS.filter((k) => looks.includes(k)));
  setPrototypes(PROTOTYPES.filter((k) => looks.includes(k)), api.statsOf);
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
    if (landings(w).length) seen.circles += 1;
    seen.calmest = Math.max(seen.calmest, calmCounts(w).numbers);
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

/** What a player sees: the four looks on, the prototypes off. */
const shipped = () => {
  setLooks(LOOKS);
  setPrototypes([]);
};

for (const hero of ["mynxi", "michael"] as const)
  test(`a night plays out identically with the looks drawing and not drawing (${hero})`, () => {
    const off = seeded(() => play([], hero));
    assert.equal(seeded(() => play([], hero)).out.world, off.out.world, "the test itself repeats exactly");
    const on = seeded(() => play(LOOKS, hero));
    const still = seeded(() => play(LOOKS, hero, true));
    const stillOff = seeded(() => play([], hero, true));
    const all = seeded(() => play([...LOOKS, ...PROTOTYPES], hero));
    assert.ok(off.out.kills > 30, `a real night was played (${off.out.kills} pops)`);
    assert.ok(off.out.seen.lob > 0, "mortar shells flew");
    assert.ok(off.out.seen.fitted > 0, "the back room sold something");
    if (hero === "michael") assert.ok(off.out.seen.great > 0, "two towers were merged");
    assert.equal(on.out.world, off.out.world);
    assert.equal(on.used, off.used, "the same number of random numbers");
    assert.equal(all.out.world, off.out.world, "with the prototypes too");
    assert.equal(all.used, off.used);
    for (const look of [...LOOKS, ...PROTOTYPES]) assert.equal(seeded(() => play([look], hero)).out.world, off.out.world, look);
    shipped();
    assert.equal(still.out.world, stillOff.out.world);
    assert.equal(still.used, stillOff.used);
    assert.equal(off.out.seen.circles, 0);
    assert.ok(on.out.seen.circles > 0, "landing circles were drawn");
    assert.ok(all.out.seen.calmest > 0 && all.out.seen.calmest <= CALM.numbers, "calm drew some damage totals, never too many");
    assert.notDeepEqual(on.out.calls, off.out.calls, "the looks did draw something");
  });

test("four looks are on for everyone; the prototypes are off until the address asks", () => {
  assert.deepEqual(feedback, { mortar: true, status: true, aim: true, upgrade: true, impact: false, calm: false });
  assert.deepEqual(feedbackAsked(""), []);
  assert.deepEqual(feedbackAsked("?feedback=calm,mortar,nonsense"), ["calm"]);
  assert.deepEqual(feedbackAsked("?feedback=all"), [...PROTOTYPES]);
});

/** One mortar and a few tough fruit in a bunch, with nothing else on the board. */
function range(count = 6) {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true, setup: { night: "midnight", map: "stacks", hero: "mynxi", difficulty: "normal" } });
  const w = api.world;
  api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  w.hud.seeds = 5000;
  outer: for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      if (w.pathCells.has(k) || w.shelfCells.has(k) || w.vergeCells.has(k) || Math.hypot(c * 48 + 24 - w.points[1].x, r * 48 + 24 - w.points[1].y) > 110) continue;
      api.chooseBuild("mortar");
      api.pointer(c * 48 + 24, r * 48 + 24, "down");
      api.dismissSelection();
      if (w.towers.length) break outer;
    }
  assert.equal(w.towers.length, 1);
  api.startWave();
  for (let i = 0; i < 1200 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  const base = structuredClone(w.enemies[0]);
  w.enemies.length = 0;
  for (let i = 0; i < count; i++) w.enemies.push({ ...structuredClone(base), id: 9000 + i, hp: 5000, maxHp: 5000, guard: "none", shell: 0, x: base.x + i * 19 });
  return w;
}

test("the landing preview is the engine's own blast: same centre, same radius, same fruit hurt", () => {
  shipped();
  const w = range();
  const { ctx } = fakeCtx();
  let landed = 0;
  for (let i = 0; i < 60 * 14 && landed < 3; i++) {
    beginFeedback(ctx, w, false);
    const shown = landings(w);
    const flying = w.shots.filter(isLob);
    for (const l of shown) assert.ok(flying.some((s) => l.live && s.tx === l.x && s.ty === l.y && s.splash === l.r), "the circle is where a shell is going");
    const rings = new Set(w.rings);
    const hp = new Map(w.enemies.map((e) => [e, e.hp]));
    stepWorld(w, 1 / 60);
    const ring = w.rings.find((r) => !rings.has(r) && r.fill);
    if (!ring) continue;
    landed += 1;
    const shot = flying.find((s) => !w.shots.includes(s))!;
    const was = shown.find((l) => l.r === shot.splash)!;
    // The aim point the preview reads, after the step that landed it, is the centre of the engine's blast.
    assert.deepEqual([shot.tx, shot.ty, shot.splash], [ring.x, ring.y, ring.r]);
    assert.equal(was.r, ring.r);
    const foe = w.enemies.find((e) => e.id === shot.target)!;
    assert.ok(Math.hypot(was.x - ring.x, was.y - ring.y) <= (foe.speed * 2) / 60 + 0.01, "the last circle drawn is within one step's walk of the blast");
    for (const e of w.enemies) assert.equal(e.hp < hp.get(e)!, Math.hypot(e.x - ring.x, e.y - ring.y) <= was.r, "hurt exactly when its centre is inside the circle");
  }
  assert.equal(landed, 3);
});

test("a shell whose fruit dies first shows as dead, and the engine gives no blast", () => {
  shipped();
  const w = range(3);
  const { ctx } = fakeCtx();
  for (let i = 0; i < 600 && !w.shots.some(isLob); i++) stepWorld(w, 1 / 60);
  beginFeedback(ctx, w, false);
  assert.equal(landings(w)[0].live, true);
  const shot = w.shots.find(isLob)!;
  w.enemies = w.enemies.filter((e) => e.id !== shot.target);
  w.towers[0].cd = 99;
  const hp = w.enemies.map((e) => e.hp);
  w.rings = [];
  beginFeedback(ctx, w, false);
  assert.deepEqual(landings(w).map((l) => l.live), [false]);
  for (let i = 0; i < 300 && w.shots.length; i++) stepWorld(w, 1 / 60);
  assert.equal(w.shots.length, 0);
  assert.equal(w.rings.length, 0, "no blast");
  // (More fruit may have walked in since: they join at the end.)
  assert.deepEqual(w.enemies.slice(0, hp.length).map((e) => e.hp), hp, "nobody hurt");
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
  assert.equal(r, FEEDBACK_LOOK.pipDesk, "small on a big board");
});

test("the burn pip goes only when the fruit's flames are drawn", () => {
  const pips = [{ id: "fire" }, { id: "poison" }];
  assert.deepEqual(pipsToShow(pips, true), [{ id: "poison" }]);
  assert.deepEqual(pipsToShow(pips, false), pips);
});

test("upgrade tags are gone within a second and a half", () => {
  assert.ok(FEEDBACK_LOOK.glowLife + FEEDBACK_LOOK.glowSpread <= 1.5);
});

test("no aim line for a tower that isn't aiming at anything", () => {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true });
  assert.equal(aimedFruit(api.world), null);
});
