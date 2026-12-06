import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_UNLOCKED, CANNON, CELL, DROWSY, VAEL_VALUES, createWorld, emptyProgress, fittingsFor, stepWorld, type ModId, type TowerKind } from "../src/game/engine.ts";

const center = (n: number) => n * CELL + CELL / 2;

function start() {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), setup: { night: "midnight", map: "stacks", hero: "vael" } });
  api.openSetup();
  api.chooseHero("vael");
  api.beginNight();
  api.world.hud.seeds = 99999;
  api.world.hud.lives = 999;
  api.world.hud.vaelOpen = 3;
  return api;
}
type Api = ReturnType<typeof start>;
type Fruit = Api["world"]["enemies"][number];

/** Build `kind` beside the carpet, buying `mods` for it in the back room. */
function build(api: Api, kind: TowerKind, ...mods: ModId[]) {
  const w = api.world;
  api.dismissSelection();
  api.chooseBuild(kind);
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      if (w.pathCells.has(k) || w.shelfCells.has(k) || w.towers.some((t) => t.c === c && t.r === r)) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.pathCells.has(`${c + a},${r + b}`))) continue;
      const before = w.towers.length;
      api.pointer(center(c), center(r), "down");
      api.dismissSelection();
      if (w.towers.length === before) continue;
      const tower = w.towers[w.towers.length - 1];
      if (mods.length) {
        api.openShop(kind);
        for (const m of mods) api.pickMod(m);
        api.closeShop();
        assert.deepEqual(tower.mods, mods, "bought");
      }
      return tower;
    }
  throw new Error(`no tile for ${kind}`);
}

/** One sturdy fruit standing still at (x, y), alone in what it carries. */
function fruit(api: Api, x: number, y: number, more: Partial<Fruit> = {}): Fruit {
  const w = api.world;
  if (w.hud.phase !== "combat") api.startWave();
  for (let i = 0; i < 60 * 30 && w.enemies.length === 0; i++) {
    for (const t of w.towers) t.cd = 99;
    stepWorld(w, 1 / 60);
  }
  const e = w.enemies.pop()!;
  return Object.assign(e, { x, y, hp: 99999, maxHp: 99999, speed: 0, guard: "none", shell: 0, boss: false, freeze: 0, chill: 0, drowsy: 0, dozeHits: 0, restT: 0, poison: 0, poisonDps: 0, poisonT: 0, reportT: 0 }, more);
}
const asleep = { freeze: 30, stunBy: "sleep" as const };
/** A shot of `element` landing on `e` this frame, every tower holding its own. */
function land(api: Api, e: Fruit, element: "potion" | "vial") {
  const w = api.world;
  for (const t of w.towers) t.cd = 99;
  w.shots.push({ id: 1e7, owner: w.towers[0]?.id, x: e.x, y: e.y, tx: e.x, ty: e.y, target: e.id, dmg: 0, life: 1, bounces: 0, orange: false, splash: 0, element, procs: false, splashRatio: 0, chill: 0, freezeExtra: 0, fireLife: 0, fireBurn: 0 });
  stepWorld(w, 1 / 60);
}
function lightsOut(api: Api) {
  const spire = api.world.towers.find((t) => t.kind === "spire")!;
  spire.armed = true;
  spire.cd = 0;
  stepWorld(api.world, 1 / 60);
  return spire;
}

test("each of Vaelithra's own towers has four upgrades, at 15, 20, 25 and 30 seeds (other kinds keep 25, 40, 55)", () => {
  for (const kind of ["cauldron", "flask", "underlings", "spire"] as const) {
    assert.equal(fittingsFor(kind).length, 4, kind);
    const api = start();
    build(api, kind);
    const paid: number[] = [];
    api.openShop(kind);
    for (const m of fittingsFor(kind)) {
      const before = api.world.hud.seeds;
      api.pickMod(m.id);
      paid.push(before - api.world.hud.seeds);
    }
    assert.deepEqual(paid, [15, 20, 25, 30], kind);
  }
  const api = start();
  build(api, "melon");
  api.openShop("melon");
  const prices = fittingsFor("melon").map((m) => {
    const price = api.shopPriceFor("melon");
    api.pickMod(m.id);
    return price;
  });
  assert.deepEqual(prices, [25, 40, 55], "a shared kind");
});

test("her ladder counts one of her towers only once it has all four", () => {
  const api = start();
  api.world.hud.vaelOpen = 0;
  build(api, "cauldron", "virulent", "batch", "terrors");
  api.dismissSelection();
  assert.equal(api.world.hud.fullyUpgraded, 0);
  api.openShop("cauldron");
  api.pickMod("shared");
  assert.equal(api.world.hud.fullyUpgraded, 1);
});

test("Bigger batch: the Cauldron's puddles are 25% wider", () => {
  const r = (...mods: ModId[]) => {
    const api = start();
    build(api, "cauldron", ...mods);
    const e = fruit(api, 200, 200);
    api.world.enemies = [e];
    api.world.pools = [];
    land(api, e, "potion");
    return api.world.pools.find((p) => p.toxic)!.r;
  };
  assert.equal(r(), CANNON.cauldronRadius);
  assert.equal(r("batch"), Math.round(CANNON.cauldronRadius * VAEL_VALUES.batchWide));
});

/** What a Nightmare on 3 stacks of 10 a second with 3 s left does, and to the fruit around it. */
function nightmare(...mods: ModId[]) {
  const api = start();
  build(api, "cauldron", ...mods);
  const e = fruit(api, 300, 200, asleep);
  const near = fruit(api, 300 + CELL - 2, 200, { descend: 0 });
  const far = fruit(api, 300 + CELL * 3, 200);
  Object.assign(e, { poison: 3, poisonDps: 10, poisonT: 3 });
  api.world.enemies = [e, near, far];
  api.world.pools = [];
  const hp = e.hp;
  land(api, e, "potion");
  assert.equal(e.nightmared, true, "it went off");
  return { hit: hp - e.hp, near, far };
}

test("Night terrors: Nightmare sets the poison off at 2x instead of 1.5x", () => {
  const plain = nightmare().hit;
  const worse = nightmare("terrors").hit;
  // Everything else about the hit is the same, so the difference is the half of 90 more.
  assert.ok(Math.abs(worse - plain - 90 * (VAEL_VALUES.terrorsMul - VAEL_VALUES.nightmareMul)) < 1.5, `${plain} then ${worse}`);
});

test("Shared nightmare: half the stacks (rounded up) go to fruit within a tile, and no further", () => {
  assert.equal(nightmare().near.poison ?? 0, 0, "not without it");
  const { near, far } = nightmare("shared");
  assert.ok(near.poison === 2, `3 stacks pass 2, got ${near.poison}`);
  assert.ok((near.poisonT ?? 0) > 0 && (near.poisonDps ?? 0) >= 10, "and they bite");
  assert.equal(far.poison ?? 0, 0);
});

test("Heavy fumes: an awake fruit in her puddle gets drowsy, then sleeps; not husks, not other puddles, not while it rests", () => {
  const run = (mods: ModId[], more: Partial<Fruit> = {}, hers = true) => {
    const api = start();
    build(api, "flask", ...mods);
    const e = fruit(api, 300, 200, more);
    api.world.enemies = [e];
    api.world.pools = [{ x: 300, y: 200, r: 40, life: 99, max: 99, hot: false, burn: 0, vael: hers } as never];
    let naps = 0;
    let drowsy = false;
    let was = false;
    for (let i = 0; i < 60 * 8; i++) {
      for (const t of api.world.towers) t.cd = 99;
      stepWorld(api.world, 1 / 60);
      drowsy ||= (e.drowsy ?? 0) > 0;
      const now = e.freeze > 0 && e.stunBy === "sleep";
      if (now && !was) naps++;
      was = now;
    }
    return { drowsy, naps };
  };
  assert.deepEqual(run([]), { drowsy: false, naps: 0 }, "not without it");
  const on = run(["heavyfumes"]);
  assert.ok(on.drowsy && on.naps >= 1, "drowsy, then asleep");
  // Awake at least the rest after each nap: never locked down.
  assert.ok(on.naps <= Math.ceil(8 / (DROWSY.sleep * VAEL_VALUES.deepSleep + DROWSY.rest)), `${on.naps} naps in 8 s`);
  assert.equal(run(["heavyfumes"], { guard: "husk" } as Partial<Fruit>).drowsy, false, "husks don't");
  assert.equal(run(["heavyfumes"], {}, false).drowsy, false, "someone else's puddle");
});

test("Double shift: two vials at two different fruit, one when there is only one", () => {
  const thrown = (mods: ModId[], count: number) => {
    const api = start();
    const desk = build(api, "underlings", ...mods);
    const fs = [0, 1, 2].slice(0, count).map((i) => fruit(api, desk.x + 20 + i * 8, desk.y, { drowsy: 9, dozeHits: 2 - i }));
    const w = api.world;
    w.enemies = fs;
    w.shots = [];
    let targets: number[] = [];
    desk.cd = 0;
    for (let i = 0; i < 30 && !targets.length; i++) {
      stepWorld(w, 1 / 60);
      targets = w.shots.filter((s) => s.element === "vial").map((s) => s.target);
    }
    return targets.map((id) => fs.findIndex((e) => e.id === id));
  };
  assert.deepEqual(thrown([], 3), [0]);
  assert.deepEqual(thrown(["doubleshift"], 3), [0, 1], "the two drowsiest");
  assert.deepEqual(thrown(["doubleshift"], 1), [0]);
});

test("Permanent record: a report stays for good, 8 s on a boss", () => {
  const left = (mods: ModId[], boss: boolean) => {
    const api = start();
    build(api, "underlings", ...mods);
    const e = fruit(api, 300, 200, { ...asleep, boss });
    api.world.enemies = [e];
    land(api, e, "vial");
    const first = e.reportT ?? 0;
    return first;
  };
  assert.ok(Math.abs(left([], false) - VAEL_VALUES.reportTime) < 0.05);
  assert.equal(left(["record"], false), Infinity);
  assert.ok(Math.abs(left(["record"], true) - VAEL_VALUES.recordBoss) < 0.05);
});

test("Deep hours: Lights Out's sleep lasts 1.5 times as long, and doesn't stack with Deep sleep", () => {
  const nap = (mods: ModId[], boss = false, puddle = false) => {
    const api = start();
    build(api, "spire", ...mods);
    if (puddle) build(api, "flask");
    const e = fruit(api, 300, 200, { drowsy: 9, boss });
    api.world.enemies = [e];
    api.world.pools = puddle ? [{ x: 300, y: 200, r: 40, life: 99, max: 99, hot: false, burn: 0, vael: true } as never] : [];
    lightsOut(api);
    assert.equal(e.stunBy, "sleep");
    return e.freeze;
  };
  const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} vs ${b}`);
  close(nap([]), DROWSY.sleep);
  close(nap(["deephours"]), DROWSY.sleep * VAEL_VALUES.deepHours);
  close(nap(["deephours"], true), DROWSY.sleepBoss * VAEL_VALUES.deepHours);
  close(nap(["deephours"], false, true), DROWSY.sleep * Math.max(VAEL_VALUES.deepHours, VAEL_VALUES.deepSleep));
});

test("Mandatory meeting: the wide awake come out of Lights Out drowsy (not asleep, not husks)", () => {
  const after = (...mods: ModId[]) => {
    const api = start();
    build(api, "spire", ...mods);
    const awake = fruit(api, 300, 200);
    const husk = fruit(api, 340, 200, { guard: "husk" } as Partial<Fruit>);
    api.world.enemies = [awake, husk];
    lightsOut(api);
    assert.notEqual(awake.stunBy, "sleep");
    assert.equal(husk.drowsy ?? 0, 0);
    return awake.drowsy ?? 0;
  };
  assert.equal(after(), 0);
  assert.ok(after("meeting") > 0);
});

test("Closing time: a Lights Out that catches eight brings the next one 4 s sooner, with Overtime too", () => {
  const next = (n: number, ...mods: ModId[]) => {
    const api = start();
    build(api, "spire", ...mods);
    const all: Fruit[] = [];
    for (let i = 0; i < n; i++) all.push(fruit(api, 300 + i, 200, { drowsy: 9 }));
    api.world.enemies = all;
    return lightsOut(api).cd;
  };
  const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} vs ${b}`);
  close(next(8), VAEL_VALUES.lightsOutEvery);
  close(next(7, "closing"), VAEL_VALUES.lightsOutEvery);
  close(next(8, "closing"), VAEL_VALUES.lightsOutEvery - VAEL_VALUES.closingSooner);
  close(next(8, "overtime", "closing"), VAEL_VALUES.overtimeEvery - VAEL_VALUES.closingSooner);
});
