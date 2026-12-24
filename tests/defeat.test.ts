import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_UNLOCKED, CELL, createWorld, emptyProgress, stepWorld, type TowerKind } from "../src/game/engine.ts";
import { unanswered } from "../src/game/counters.ts";
import { ADVICE_STACKS, defeatReasons } from "../src/game/defeat.ts";
import { noteLeak, readLeakLog, type Leak } from "../src/game/leaks.ts";
import { isFast, otherFlags, otherNotes, warningsFor } from "../src/game/warnings.ts";

type Night = Parameters<typeof defeatReasons>[0];
const leaks = (n: number, l: Partial<Leak>): Leak[] => Array.from({ length: n }, () => ({ kind: "melon", left: 0.5, lost: 1, ...l }));
const lostTo = (log: Leak[], kinds: TowerKind[] = ["melon", "melon", "bell"], more: { built?: Partial<Record<TowerKind, number>>; hud?: object; mods?: string[] } = {}): Night =>
  ({
    leakLog: { wave: 7, leaks: log },
    towers: kinds.map((kind) => ({ kind, mods: more.mods ?? [] })),
    runLog: { stacksLost: 9, built: more.built ?? {} },
    hud: { wave: 7, waveName: "Husks", upgrades: [], night: "midnight", drafted: [], lockedTowers: [], ...more.hud },
  }) as unknown as Night;
const why = (...a: Parameters<typeof lostTo>) => defeatReasons(lostTo(...a))!;

test("defeat: the wave, the stacks and what got through, costliest first", () => {
  const r = why([...leaks(1, { kind: "pumpkin" }), ...leaks(3, { kind: "corn", guard: "husk" }), ...leaks(1, { kind: "karl", boss: true, lost: 3 })]);
  assert.deepEqual([r.wave, r.waveName, r.lost, r.lostTonight], [7, "Husks", 7, 9]);
  assert.deepEqual(r.through.map((t) => [t.count, t.name, t.armoured]), [[3, "Husked Corn", true], [1, "Karl", false], [1, "Pumpkin", false]]);
});

test("defeat: no record, or one from another wave, gives no reasons", () => {
  assert.equal(defeatReasons({ ...lostTo([]), leakLog: null }), null);
  assert.equal(defeatReasons(lostTo([])), null);
  assert.equal(defeatReasons(lostTo(leaks(3, {}), ["melon"], { hud: { wave: 8 } })), null);
});

test("defeat: armour that nothing answers is named, and the Peeler suggested", () => {
  const r = why([...leaks(5, { guard: "rind" }), ...leaks(2, {})]);
  assert.match(r.armour, /5 of 7 still had it on, and none of your 3 towers beats shells/);
  assert.match(r.advice, /Try a Peeler/);
});

test("defeat: armour isn't blamed when it was the smaller part, or two towers answer it", () => {
  assert.equal(why([...leaks(2, { guard: "rind" }), ...leaks(3, {})]).armour, "");
  assert.equal(why(leaks(5, { guard: "husk" }), ["mortar", "fire", "melon"]).armour, "");
  assert.equal(why(leaks(5, {})).armour, "");
});

test("defeat: one tower that answers the armour: a factor, but no suggestion", () => {
  const r = why(leaks(5, { guard: "husk" }), ["melon", "peeler", "melon"], { built: { peeler: 1 } });
  assert.match(r.armour, /only 1 of your 3 towers/);
  assert.equal(r.advice, "");
});

test("defeat: a Peeler built and sold, locked or not in the draft's lineup isn't suggested again", () => {
  for (const more of [{ built: { peeler: 1 } }, { hud: { lockedTowers: ["peeler"] } }, { hud: { night: "draft", drafted: ["melon"] } }]) {
    const r = why(leaks(4, { guard: "husk" }), undefined, more);
    assert.doesNotMatch(r.advice, /Try a Peeler/);
    assert.match(r.advice, /Against husks, bring/);
  }
});

test("defeat: no towers at the end: never built, or all sold", () => {
  assert.match(why(leaks(1, {}), []).advice, /didn't build a tower/);
  assert.match(why(leaks(4, { guard: "husk" }), [], { built: { melon: 2 } }).advice, /no towers standing at the end/);
  assert.equal(why(leaks(4, { guard: "husk" }), []).armour, "");
});

test("defeat: too little or mixed evidence gives no suggestion", () => {
  assert.equal(why(leaks(ADVICE_STACKS - 1, { guard: "rind" })).advice, "", "one stray fruit");
  assert.equal(why([...leaks(3, { guard: "rind" }), ...leaks(3, {})]).advice, "", "half and half");
  assert.equal(why(leaks(4, { guard: "rind", boxed: true }), ["melon"]).advice, "", "two causes at once");
  assert.equal(why(leaks(4, {})).advice, "", "plain melons");
  assert.equal(why(leaks(4, { guard: "rind", lost: 0 })).advice, "", "nothing lost to them");
});

test("defeat: fast fruit suggests a slow, unless something slowed them or they were armoured", () => {
  assert.match(why(leaks(4, { kind: "corn" }), ["melon"]).advice, /a Still or a Freeze cannon/);
  for (const k of ["still", "freeze", "bell"] as const) assert.equal(why(leaks(4, { kind: "corn" }), ["melon", k]).advice, "", k);
  assert.equal(why(leaks(4, { kind: "corn" }), ["spitter"], { mods: ["chill"] }).advice, "");
  assert.doesNotMatch(why(leaks(4, { kind: "corn", guard: "husk" }), ["melon"]).advice, /fast/);
});

test("defeat: stone pits, Box Cats and bosses nothing could hurt", () => {
  assert.match(why(leaks(2, { kind: "pumpkin", pit: true }), ["fire"]).advice, /stone pits, bring direct shots/);
  assert.match(why(leaks(3, { kind: "cat", boxed: true }), ["melon"]).advice, /Box Cats/);
  assert.match(why(leaks(1, { kind: "karl", boss: true, lost: 3 }), ["still"]).advice, /a boss/);
  assert.equal(why(leaks(1, { kind: "karl", boss: true, lost: 3 }), ["melon"]).advice, "");
});

const start = () => {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), siegeOpen: true, allTricks: true, setup: { night: "midnight", map: "stacks", hero: "mynxi", difficulty: "normal" } });
  api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  return api;
};
const lose = (api: ReturnType<typeof start>) => {
  for (let i = 0; i < 40_000 && api.world.hud.phase !== "defeat"; i++) {
    if (api.world.hud.phase === "prep") api.startWave();
    stepWorld(api.world, 1 / 30);
    api.world.sfx = [];
  }
};

test("defeat: a real night with no towers is written down as it was lost", () => {
  const api = start();
  api.world.hud.lives = 4;
  lose(api);
  assert.equal(api.world.hud.phase, "defeat");
  const r = defeatReasons(api.world)!;
  assert.equal(r.wave, api.world.hud.wave);
  assert.equal(r.lost, 4, "every stack is accounted for");
  assert.equal(r.lostTonight, 4);
  assert.ok(r.through.reduce((n, t) => n + t.count, 0) >= 4);
  assert.match(r.advice, /You didn't build a tower/);
  assert.equal(r.armour, "");
});

test("defeat: the record starts afresh each wave, and only copies armour still on", () => {
  const api = start();
  api.startWave();
  assert.deepEqual(api.world.leakLog, { wave: 1, leaks: [] });
  const fruit = { kind: "melon", hp: 10, maxHp: 40, guard: "rind", shell: 0 } as never;
  assert.deepEqual(noteLeak(api.world.leakLog, fruit), { kind: "melon", left: 0.25, lost: 0 });
  assert.equal(noteLeak(null, fruit), null);
});

test("defeat: a save without the record loads, and gives no reasons for that wave", () => {
  const api = start();
  api.startWave();
  const snap = JSON.parse(api.saveRun()!);
  for (const bad of [undefined, "x", { wave: 1 }, { wave: 1, leaks: [null] }]) {
    snap.world.leakLog = bad;
    const next = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), siegeOpen: true, allTricks: true });
    assert.equal(next.resumeRun(JSON.stringify(snap)), true, next.runCheck(JSON.stringify(snap)));
    assert.equal(next.world.leakLog, null);
    assert.equal(defeatReasons(next.world), null);
  }
  assert.deepEqual(readLeakLog({ wave: 2, leaks: leaks(1, {}) }), { wave: 2, leaks: leaks(1, {}) });
});

test("Juicy Explosions and Knight's Splatter: no splash for Melon cannons (or anything else they skip), splash for the cannons they reach", () => {
  const build = (kinds: TowerKind[], upgrades: string[]) => ({ kinds: new Set(kinds), upgrades, dropsCovered: true });
  for (const id of ["juicy", "splatter"]) {
    assert.deepEqual(unanswered(["shell", "husk", "boxed"], build(["melon", "spitter", "hive"], [id])), ["shell", "husk", "boxed"], id);
    assert.deepEqual(unanswered(["shell", "husk", "boxed"], build(["melon", "freeze"], [id])), [], `${id}: a Freeze cannon bursts`);
    assert.deepEqual(unanswered(["husk"], build(["melon", "freeze"], [])), ["husk"], "not without the card");
    const melons = why(leaks(5, { kind: "corn", guard: "husk" }), ["melon", "melon"], { hud: { upgrades: [id] } });
    assert.match(melons.armour, /none of your 2 towers beats husks/);
    assert.match(melons.advice, /Try a Peeler/);
    const burst = why(leaks(5, { kind: "corn", guard: "husk" }), ["melon", "freeze", "freeze"], { hud: { upgrades: [id] } });
    assert.deepEqual([burst.armour, burst.advice], ["", ""]);
  }
});

test("Juicy on the board: a Melon cannon's hit doesn't burst, a Freeze cannon's does", () => {
  const vias = (kind: TowerKind) => {
    const api = start();
    api.world.hud.upgrades = ["juicy"];
    api.world.hud.seeds = 9999;
    api.world.hud.lives = api.world.hud.maxLives = 999;
    api.chooseBuild(kind);
    for (let c = 1; c < 17 && api.world.towers.length < 4; c++)
      for (let r = 1; r < 11 && api.world.towers.length < 4; r++) api.pointer((c + 0.5) * CELL, (r + 0.5) * CELL, "down"), api.dismissSelection();
    assert.ok(api.world.towers.every((t) => t.kind === kind) && api.world.towers.length > 0);
    api.startWave();
    let rings = 0;
    for (let i = 0; i < 900; i++) {
      stepWorld(api.world, 1 / 30);
      rings += api.world.rings.filter((x) => x.color === "226,59,74").length;
      api.world.sfx = [];
    }
    return rings;
  };
  assert.equal(vias("melon"), 0);
  assert.ok(vias("freeze") > 0);
});

type G = Parameters<typeof warningsFor>[0][number];
const group = (g: Partial<G>): G => ({ kind: "melon", guard: "none", split: false, raw: false, pit: false, gall: false, native: null, siege: null, boss: false, mini: false, count: 2, ...g });
const ids = (...g: Array<Partial<G>>) => warningsFor(g.map(group)).map((w) => w.id);

test("warnings: each trait has its own, and a plain wave has none", () => {
  assert.deepEqual(ids({}, { kind: "pumpkin" }), []);
  assert.deepEqual(ids({ guard: "rind" }), ["shell"]);
  assert.deepEqual(ids({ guard: "husk" }), ["husk"]);
  assert.deepEqual(ids({ guard: "damp" }), ["damp"]);
  assert.deepEqual(ids({ split: true }), ["split"]);
  assert.deepEqual(ids({ raw: true }), ["raw"]);
  assert.deepEqual(ids({ pit: true }), ["pit"]);
  assert.deepEqual(ids({ gall: true }), ["gall"]);
  assert.deepEqual(ids({ kind: "corn" }), ["fast"]);
  assert.deepEqual(ids({ kind: "karl", boss: true }), ["boss"]);
  assert.deepEqual(["boxed", "para", "tank", "gosling"].map((siege) => ids({ kind: siege === "gosling" ? "goose" : "cat", siege: siege as G["siege"] })[0]), ["boxed", "para", "tank", "fast"]);
});

test("warnings: counted over the wave, bosses first, with a counter only where there is one", () => {
  const w = warningsFor([group({ kind: "corn", count: 6 }), group({ kind: "corn", guard: "husk", count: 3 }), group({ kind: "karl", boss: true, mini: true, count: 1 }), group({ split: true })]);
  assert.deepEqual(w.map((x) => [x.words, x.count]), [["Mini-boss", 1], ["Husks", 3], ["Split", 2], ["Fast", 9]]);
  assert.match(w[1].counter, /Peeler, splash or fire/);
  assert.deepEqual([w[2].counter, w[2].does], ["", "each cracks into four melons"]);
  assert.match(w[3].counter, /Still/);
  assert.equal(warningsFor([group({ kind: "corn", guard: "husk" })]).find((x) => x.id === "fast")!.counter, "", "husks can't be slowed");
});

test("warnings: every one says something, and the old flags they repeat are dropped", () => {
  for (const g of [{ guard: "rind" }, { guard: "damp" }, { raw: true }, { kind: "corn" }, { siege: "tank", kind: "cat" }] as Array<Partial<G>>)
    for (const w of warningsFor([group(g)])) assert.ok(w.words && (w.counter || w.does), w.id);
  assert.deepEqual(otherFlags(["Boss", "Up the chute", "Gall riders", "Armoured front"]), ["Up the chute"]);
  assert.deepEqual(otherNotes(["Split pumpkins crack into four melons", "Parcels drop three corn"]), ["Parcels drop three corn"]);
  assert.equal(isFast({ kind: "pumpkin", siege: null }), false);
});

test("warnings: a Peeler answers husks, as it does on the board", () => {
  const husks = why(leaks(3, { guard: "husk" }), ["peeler", "melon", "peeler"], { built: { peeler: 2 } });
  assert.deepEqual([husks.armour, husks.advice], ["", ""]);
});
