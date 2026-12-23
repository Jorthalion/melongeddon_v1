import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CELL,
  DRAFT,
  KEEPER_TOWERS,
  MAX_LEVEL,
  MIDNIGHT_WAVES,
  SIGNATURE,
  UNHINGED,
  createWorld,
  draftPool,
  draftStart,
  drawTowers,
  fittingsFor,
  nextBeat,
  nightLength,
  stepWorld,
  xpForLevel,
  type HeroId,
  type TowerKind,
} from "../src/game/engine.ts";
import { protectDraft, takeDraft } from "../scripts/sim-draft.ts";
import { keyAction, runKeyAction } from "../src/game/keys.ts";

const center = (n: number) => n * CELL + CELL / 2;

/** An Acquisitions run, on the board and ready to build. */
function draftRun(hero: HeroId = "mynxi", options: Parameters<typeof createWorld>[1] = {}) {
  const api = createWorld(() => {}, options);
  api.openSetup();
  api.chooseNight("draft");
  api.chooseHero(hero);
  api.beginNight();
  api.world.hud.seeds = 99999;
  return api;
}
type Api = ReturnType<typeof draftRun>;

/**
 * Try to build `kind` on an open floor tile, the first one that takes it (the Reserve Desk only goes
 * beside the carpet). Returns the tower, or null if every tile refused it.
 */
function tryBuild(api: Api, kind: TowerKind) {
  const w = api.world;
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      if (w.pathCells.has(k) || w.shelfCells.has(k) || w.towers.some((t) => t.c === c && t.r === r)) continue;
      api.dismissSelection();
      api.chooseBuild(kind);
      const before = w.towers.length;
      api.pointer(center(c), center(r), "down");
      api.dismissSelection();
      if (w.towers.length > before) return w.towers[w.towers.length - 1];
    }
  return null;
}

/** Take a card of each kind on the draft (the tower first). */
function takeBoth(api: Api) {
  const hud = api.world.hud;
  if (hud.draftOffer.length) api.draftTower(hud.draftOffer[0]);
  if (hud.offer.length) api.pickUpgrade(hud.offer[0].id as Parameters<Api["pickUpgrade"]>[0]);
}

/** Start a wave and clear it without anything leaking. */
function clearWave(api: Api) {
  const w = api.world;
  api.startWave();
  for (let i = 0; i < 60 * 240 && w.hud.phase === "combat"; i++) {
    w.enemies.length = 0;
    stepWorld(w, 1 / 60);
  }
}

test("Acquisitions is 21 waves with a draft after every one and a victory at the end", () => {
  assert.equal(nightLength("draft"), MIDNIGHT_WAVES);
  for (let cleared = 1; cleared < MIDNIGHT_WAVES; cleared++) assert.equal(nextBeat(cleared, "draft"), "upgrade");
  assert.equal(nextBeat(MIDNIGHT_WAVES, "draft"), "victory");
});

test("the lineup starts with the Melon cannon and the keeper's signature, for every keeper", () => {
  for (const hero of Object.keys(SIGNATURE) as HeroId[]) {
    assert.deepEqual(draftStart(hero), ["melon", SIGNATURE[hero]]);
  }
});

test("only drafted towers can be built; other nights are unaffected", () => {
  const api = draftRun("mynxi");
  assert.deepEqual(api.world.hud.drafted, ["melon", "catalogue"]);
  assert.ok(tryBuild(api, "melon"), "the Melon cannon is in the lineup");
  assert.ok(tryBuild(api, "catalogue"), "so is Mynxi's Card Catalogue");
  assert.equal(tryBuild(api, "mortar"), null, "the mortar isn't drafted yet");
  assert.match(api.world.hud.log, /isn't in your lineup/);

  const midnight = createWorld(() => {}, {});
  midnight.openSetup();
  midnight.chooseNight("midnight");
  midnight.chooseHero("mynxi");
  midnight.beginNight();
  midnight.world.hud.seeds = 99999;
  assert.deepEqual(midnight.world.hud.drafted, []);
  assert.ok(tryBuild(midnight as Api, "mortar"), "Midnight builds anything");
});

test("after a wave the draft offers two new towers and two upgrades, and you take one of each: the tower adds it to the lineup", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  assert.equal(hud.phase, "upgrade");
  assert.equal(hud.draftOffer.length, DRAFT.towers);
  assert.equal(hud.offer.length, DRAFT.upgrades);
  assert.equal(DRAFT.upgrades, 2, "two upgrades to choose from");
  assert.equal(new Set(hud.offer.map((u) => u.id)).size, hud.offer.length, "two different upgrades");
  for (const k of hud.draftOffer) assert.ok(!hud.drafted.includes(k), `${k} isn't already drafted`);
  const pick = hud.draftOffer[0];
  api.draftTower(pick);
  assert.equal(hud.phase, "upgrade", "the draft waits for the upgrade");
  assert.ok(hud.drafted.includes(pick));
  assert.deepEqual(hud.draftOffer, [], "one tower a draft");
  assert.equal(hud.offer.length, DRAFT.upgrades, "the upgrade is still there to take");
  const up = hud.offer[0].id;
  api.pickUpgrade(up);
  assert.equal(hud.phase, "prep");
  assert.deepEqual(hud.upgrades, [up], "one upgrade a draft, not both");
  assert.equal(hud.build, pick, "the new tower is ready to place");
  assert.ok(tryBuild(api, pick), "and it can be built now");
});

test("the upgrade can be taken first; the draft then waits for the tower", () => {
  const api = draftRun("vael");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  const before = [...hud.drafted];
  const towers = [...hud.draftOffer];
  const up = hud.offer[0].id;
  api.pickUpgrade(up);
  assert.equal(hud.phase, "upgrade");
  assert.deepEqual(hud.drafted, before);
  assert.deepEqual(hud.upgrades, [up]);
  assert.deepEqual(hud.offer, []);
  assert.deepEqual(hud.draftOffer, towers);
  api.pickUpgrade(up);
  assert.deepEqual(hud.upgrades, [up], "only one upgrade a draft");
  api.startWave();
  assert.equal(hud.phase, "upgrade", "the wave can't start before the tower is taken");
  api.draftTower(towers[1]);
  assert.equal(hud.phase, "prep");
  assert.deepEqual(hud.drafted, [...before, towers[1]]);
});

test("each draft takes exactly one tower and one upgrade, so shelves follow the waves", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  for (let n = 1; n <= 4; n++) {
    clearWave(api);
    takeBoth(api);
    assert.equal(api.world.hud.phase, "prep");
    assert.equal(api.world.hud.upgrades.length, n);
    assert.equal(api.world.hud.drafted.length, 2 + n);
  }
});

test("the simulator's damage protection swaps a shooter into an early draft of utility towers", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  hud.draftOffer = ["compost", "lantern"];
  protectDraft(api, "damage", () => 0);
  assert.equal(hud.draftOffer.length, 2);
  assert.equal(hud.draftOffer[0], "compost", "only the last card is swapped");
  assert.ok(!["lantern", "compost", "peeler", "ink"].includes(hud.draftOffer[1]));
  const kept = [...hud.draftOffer];
  protectDraft(api, "damage", () => 0);
  assert.deepEqual(hud.draftOffer, kept, "an offer that has one is left alone");
});

test("with DRAFT.both off, one card of either kind ends the draft", () => {
  const rules = DRAFT as { both: boolean };
  rules.both = false;
  try {
    for (const take of ["tower", "upgrade"]) {
      const api = draftRun("mynxi");
      tryBuild(api, "melon");
      clearWave(api);
      if (take === "tower") api.draftTower(api.world.hud.draftOffer[0]);
      else api.pickUpgrade(api.world.hud.offer[0].id as Parameters<Api["pickUpgrade"]>[0]);
      assert.equal(api.world.hud.phase, "prep");
      assert.equal(api.world.hud.upgrades.length + api.world.hud.drafted.length, 3);
      assert.deepEqual(api.world.hud.draftOffer, []);
      assert.deepEqual(api.world.hud.offer, []);
    }
  } finally {
    rules.both = true;
  }
});

test("the Doctor's pick survives taking the tower first", () => {
  const api = draftRun("scholar");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  assert.equal(hud.pickCards.length, 1);
  api.draftTower(hud.draftOffer[0]);
  const pick = hud.pickCards[0];
  assert.ok(pick && hud.offer.some((u) => u.id === pick));
  api.pickUpgrade(pick);
  assert.deepEqual(hud.cardPicks, [{ id: pick, pick: true }]);
  assert.equal(hud.phase, "prep");
});

test("a draft saved half taken comes back asking for the other card", () => {
  for (const first of ["tower", "upgrade"]) {
    const a = draftRun("mynxi");
    tryBuild(a, "melon");
    clearWave(a);
    if (first === "tower") a.draftTower(a.world.hud.draftOffer[0]);
    else a.pickUpgrade(a.world.hud.offer[0].id as Parameters<Api["pickUpgrade"]>[0]);
    const b = createWorld(() => {}, {});
    assert.equal(b.resumeRun(a.saveRun()!), true);
    assert.equal(b.world.hud.phase, "upgrade");
    takeBoth(b as Api);
    assert.equal(b.world.hud.phase, "prep");
    assert.equal(b.world.hud.upgrades.length, 1);
    assert.equal(b.world.hud.drafted.length, 3);
  }
});

test("the draft bot takes a tower and an upgrade, however it drafts", () => {
  for (const style of ["smart", "towers", "upgrades", "random", "focus"] as const) {
    const api = draftRun("mynxi");
    tryBuild(api, "melon");
    clearWave(api);
    // Banning the only upgrade can't leave the draft half taken.
    const log = takeDraft(api, style, () => 0.5, api.world.hud.offer.map((u) => u.id));
    assert.equal(api.world.hud.phase, "prep");
    assert.equal(api.world.hud.drafted.length, 3);
    assert.equal(api.world.hud.upgrades.length, 1);
    assert.equal(log.took, `${api.world.hud.drafted[2]}+${api.world.hud.upgrades[0]}`);
  }
});

test("number keys take the tower cards first, then the upgrades", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  const third = keyAction(hud, "3");
  assert.ok(third, "key 3 is the first upgrade card");
  assert.ok(keyAction(hud, "4"), "key 4 is the second upgrade card");
  assert.equal(keyAction(hud, "5"), null, "there are four cards");
  const up = hud.offer[0].id;
  runKeyAction(api, third!, () => {});
  assert.deepEqual(hud.upgrades, [up]);
  runKeyAction(api, keyAction(hud, "1")!, () => {});
  assert.equal(hud.phase, "prep");

  clearWave(api);
  const tower = hud.draftOffer[1];
  runKeyAction(api, keyAction(hud, "2")!, () => {});
  assert.ok(hud.drafted.includes(tower));
  assert.equal(keyAction(hud, "3"), null, "only the two upgrades are left");
  const second = hud.offer[1].id;
  runKeyAction(api, keyAction(hud, "2")!, () => {});
  assert.equal(hud.upgrades.at(-1), second, "key 2 is now the second upgrade");
  assert.equal(hud.upgrades.length, 2);
  assert.equal(hud.phase, "prep");
});

test("the pool respects unlocks: trick cannons by keeper level, heavy cannons until the Heavy tab opens", () => {
  const opts = { runLevel: 1, lockedTowers: [] as TowerKind[], heavyOpen: false };
  const pool = draftPool("mynxi", draftStart("mynxi"), opts);
  assert.ok(!pool.includes("boomerang"), "the Boomerang opens at level 2");
  assert.ok(!pool.includes("press"), "heavy cannons wait");
  assert.ok(!pool.includes("melon") && !pool.includes("catalogue"), "already drafted");
  assert.ok(pool.includes("mortar") && pool.includes("desk"), "shared towers and Mynxi's other tower");
  assert.ok(!pool.some((k) => KEEPER_TOWERS.vael.includes(k)), "no other keeper's towers");

  const later = draftPool("mynxi", [], { runLevel: 10, lockedTowers: ["desk"], heavyOpen: true });
  assert.ok(later.includes("boomerang") && later.includes("globe") && later.includes("press"));
  assert.ok(!later.includes("desk"), "a room-locked keeper tower stays out");
});

test("drawTowers gives different towers, no more than the pool holds", () => {
  const drawn = drawTowers(["mortar", "fire", "freeze"], 2, () => 0);
  assert.equal(new Set(drawn).size, 2);
  assert.deepEqual(drawTowers(["mortar"], 2), ["mortar"]);
  assert.deepEqual(drawTowers([], 2), []);
});

test("with no towers left to draft, the draft is all upgrades", () => {
  const api = draftRun("mynxi", { allTricks: true });
  const hud = api.world.hud;
  hud.drafted = [...hud.drafted, ...draftPool("mynxi", hud.drafted, { runLevel: 99, lockedTowers: [], heavyOpen: true, allTricks: true })];
  tryBuild(api, "melon");
  clearWave(api);
  assert.equal(hud.phase, "upgrade");
  assert.deepEqual(hud.draftOffer, []);
  assert.equal(hud.offer.length, DRAFT.size);
});

test("the back room doesn't sell fittings for a tower that isn't drafted", () => {
  const api = draftRun("mynxi");
  const mod = fittingsFor("mortar")[0];
  api.openShop("mortar");
  api.pickMod(mod.id);
  assert.deepEqual(api.world.hud.fitted.mortar ?? [], []);
});

test("a full Acquisitions run reaches victory after 21 waves", () => {
  const api = draftRun("elf");
  tryBuild(api, "melon");
  const hud = api.world.hud;
  for (let n = 0; n < MIDNIGHT_WAVES && hud.phase !== "victory"; n++) {
    clearWave(api);
    if (hud.phase === "upgrade") takeBoth(api);
  }
  assert.equal(hud.phase, "victory");
  assert.ok(hud.drafted.length > 2, "the lineup grew");
});

test("winning in the Meridian Nexus doesn't say the library holds", () => {
  const api = createWorld(() => {});
  api.openSetup();
  api.chooseNight("draft");
  api.chooseMap("meridian");
  api.chooseHero("mynxi");
  api.beginNight();
  const hud = api.world.hud;
  assert.equal(hud.map, "meridian");
  for (let n = 0; n < MIDNIGHT_WAVES && hud.phase !== "victory"; n++) {
    clearWave(api);
    if (hud.phase === "upgrade") takeBoth(api);
  }
  assert.equal(hud.phase, "victory");
  assert.equal(hud.blurb, "Every fruit is accounted for. Nobody will sign the incident report.");
});

test("Vaelithra's later towers join the pool only once her ladder opens them", () => {
  const base = { runLevel: 10, lockedTowers: [] as TowerKind[], heavyOpen: true };
  const ladder = (vaelOpen: number, allTricks = false) =>
    draftPool("vael", draftStart("vael"), { ...base, vaelOpen, allTricks }).filter((k) => KEEPER_TOWERS.vael.includes(k));
  assert.deepEqual(ladder(0), []);
  assert.deepEqual(ladder(0, true), [], "opening every trick doesn't open her ladder");
  assert.deepEqual(ladder(1), ["flask"]);
  assert.deepEqual(ladder(3), ["flask", "underlings", "spire"]);
});

test("a room's own tower is only drafted in its room", () => {
  const opts = { runLevel: 1, lockedTowers: [] as TowerKind[], heavyOpen: false };
  assert.ok(draftPool("mynxi", [], { ...opts, map: "basement" }).includes("pump"));
  assert.ok(!draftPool("mynxi", [], { ...opts, map: "stacks" }).includes("pump"));
});

test("an undrafted tower can't be placed, and hovering shows it", () => {
  const api = draftRun("mynxi");
  const w = api.world;
  const free = () => {
    for (let r = 0; r < w.rows; r++)
      for (let c = 0; c < w.cols; c++) if (!w.pathCells.has(`${c},${r}`) && !w.shelfCells.has(`${c},${r}`)) return [c, r];
    throw new Error("no floor");
  };
  const [c, r] = free();
  api.chooseBuild("melon");
  api.pointer(center(c), center(r), "move");
  assert.equal(w.hud.canPlace, true);
  api.chooseBuild("mortar");
  api.pointer(center(c), center(r), "move");
  assert.equal(w.hud.canPlace, false);
});

for (const take of ["tower", "upgrade"] as const)
  test(`the Legal Elf's Prompt Drop follows the draft after wave 5 when you take the ${take} first`, () => {
    const api = draftRun("elf", { keepers: { elf: { xp: xpForLevel(MAX_LEVEL), picks: [0, 0, 0, 0, 0] } } } as Parameters<typeof createWorld>[1]);
    const hud = api.world.hud;
    for (let n = 1; n <= 4; n++) {
      clearWave(api);
      takeBoth(api);
      assert.equal(hud.phase, "prep", `wave ${n}: no extra shelf`);
    }
    clearWave(api);
    assert.ok(hud.draftOffer.length, "the draft comes first");
    if (take === "tower") takeBoth(api);
    else {
      api.pickUpgrade(hud.offer[0].id as Parameters<typeof api.pickUpgrade>[0]);
      api.draftTower(hud.draftOffer[0]);
    }
    assert.equal(hud.phase, "upgrade", "then the Prompt Drop's shelf");
    assert.deepEqual(hud.draftOffer, []);
    assert.equal(hud.offer.filter((u) => (UNHINGED as string[]).includes(u.id)).length, 1);
    api.pickUpgrade(hud.offer[0].id as Parameters<typeof api.pickUpgrade>[0]);
    assert.equal(hud.phase, "prep");
  });

test("a saved night comes back with its lineup and the draft in front of you", () => {
  const a = draftRun("mynxi");
  clearWave(a);
  takeBoth(a);
  clearWave(a);
  const raw = a.saveRun();
  assert.ok(raw);
  const b = createWorld(() => {}, {});
  assert.equal(b.resumeRun(raw!), true);
  assert.deepEqual(b.world.hud.drafted, a.world.hud.drafted);
  assert.deepEqual(b.world.hud.draftOffer, a.world.hud.draftOffer);
  const pick = b.world.hud.draftOffer[0];
  b.draftTower(pick);
  assert.ok(b.world.hud.drafted.includes(pick));
});

test("Enter on the victory card plays Acquisitions again, as its button says", () => {
  const api = draftRun("mynxi");
  api.world.hud.phase = "victory";
  runKeyAction(api, keyAction(api.world.hud, "Enter")!, () => {});
  assert.equal(api.world.hud.night, "draft");
  assert.notEqual(api.world.hud.phase, "select");
});

test("rerolling the tower cards: two free a run, then each costs more; only towers you weren't just shown", async () => {
  const { rerollPrice } = await import("../src/game/rules.ts");
  assert.equal(DRAFT.freeRerolls, 2);
  assert.deepEqual([0, 1, 2, 3, 4].map(rerollPrice), [0, 0, DRAFT.rerollCost, DRAFT.rerollCost + DRAFT.rerollStep, DRAFT.rerollCost + 2 * DRAFT.rerollStep]);
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  const upgrades = hud.offer.map((u) => u.id);
  const seeds = hud.seeds;
  for (let i = 0; i < 4; i++) {
    const was = [...hud.draftOffer];
    const before = hud.seeds;
    api.rerollDraft();
    assert.equal(hud.draftRerolls, i + 1);
    assert.equal(before - hud.seeds, rerollPrice(i), `reroll ${i + 1} costs ${rerollPrice(i)}`);
    assert.equal(hud.draftOffer.length, DRAFT.towers);
    for (const k of hud.draftOffer) {
      assert.ok(!was.includes(k), `${k} wasn't on the cards just rerolled`);
      assert.ok(!hud.drafted.includes(k));
    }
    assert.deepEqual(hud.offer.map((u) => u.id), upgrades, "the upgrade cards stay");
  }
  assert.equal(seeds - hud.seeds, DRAFT.rerollCost * 2 + DRAFT.rerollStep);
  // Short of seeds: nothing happens.
  hud.seeds = 10;
  const was = [...hud.draftOffer];
  api.rerollDraft();
  assert.deepEqual(hud.draftOffer, was);
  assert.equal(hud.draftRerolls, 4);
  assert.equal(hud.seeds, 10);
  assert.match(hud.log, /cost/);
});

test("rerolls count for the whole run, survive a save, and stop once the tower is taken", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const hud = api.world.hud;
  api.rerollDraft();
  assert.equal(hud.draftRerolls, 1);
  const b = createWorld(() => {}, {});
  assert.equal(b.resumeRun(api.saveRun()!), true);
  assert.equal(b.world.hud.draftRerolls, 1, "the count is in the save");
  assert.deepEqual(b.world.hud.draftOffer, hud.draftOffer);
  // Taken the tower: the reroll does nothing (and R isn't a key any more).
  api.draftTower(hud.draftOffer[0]);
  const seeds = hud.seeds;
  api.rerollDraft();
  assert.equal(hud.draftRerolls, 1);
  assert.equal(hud.seeds, seeds);
  assert.equal(keyAction(hud, "r"), null);
  // The next draft: still one used, so one free left.
  api.pickUpgrade(hud.offer[0].id);
  clearWave(api);
  assert.deepEqual(keyAction(hud, "r"), { type: "reroll" });
  runKeyAction(api, keyAction(hud, "r")!, () => {});
  assert.equal(hud.draftRerolls, 2);
  assert.equal(hud.seeds, seeds, "the second reroll was free too");
});

test("an old save without a reroll count resumes with none used", () => {
  const api = draftRun("mynxi");
  tryBuild(api, "melon");
  clearWave(api);
  const raw = api.saveRun()!;
  const old = raw.replace(/"draftRerolls":0,?/, "");
  assert.notEqual(old, raw, "the field was in the save");
  const b = createWorld(() => {}, {});
  assert.equal(b.resumeRun(old), true);
  assert.equal(b.world.hud.draftRerolls, 0);
});

test("no rerolls on other nights", () => {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("midnight");
  api.chooseHero("mynxi");
  api.beginNight();
  api.world.hud.seeds = 9999;
  clearWave(api as Api);
  assert.equal(api.world.hud.phase, "upgrade");
  const offer = api.world.hud.offer.map((u) => u.id);
  api.rerollDraft();
  assert.equal(api.world.hud.draftRerolls, 0);
  assert.deepEqual(api.world.hud.offer.map((u) => u.id), offer);
  assert.equal(keyAction(api.world.hud, "r"), null);
});

test("a held R rerolls once: the held-key rule covers rerolls too", async () => {
  const { repeats } = await import("../src/game/keys.ts");
  assert.equal(repeats({ type: "reroll" }), false);
});

/** Run `fn` with DRAFT changed, then put it back (simulator what-ifs change the rules object the same way). */
function withDraft(set: Partial<Record<"upgradeShelves" | "cap", boolean | number>>, fn: () => void) {
  const d = DRAFT as unknown as Record<string, unknown>;
  const was = Object.fromEntries(Object.keys(set).map((k) => [k, d[k]]));
  Object.assign(d, set);
  try {
    fn();
  } finally {
    Object.assign(d, was);
  }
}

test("what-if knobs are off in the game", () => {
  assert.equal(DRAFT.upgradeShelves, false);
  assert.equal(DRAFT.cap, 0);
});

test("what-if: upgrades on Midnight's shelf schedule, a tower after every wave", () => {
  withDraft({ upgradeShelves: true }, () => {
    const api = draftRun("mynxi");
    const hud = api.world.hud;
    tryBuild(api, "melon");
    for (let n = 1; n <= 6; n++) {
      clearWave(api);
      const shelf = nextBeat(n, "midnight") === "upgrade";
      assert.equal(hud.draftOffer.length, DRAFT.towers, `wave ${n}: tower cards`);
      assert.equal(hud.offer.length > 0, shelf, `wave ${n}: upgrade cards only after a Midnight shelf`);
      takeBoth(api);
      assert.equal(hud.phase, "prep");
    }
    // Waves 1, 2, 4 and 6 have Midnight shelves.
    assert.equal(hud.upgrades.length, 4);
    assert.equal(hud.drafted.length, 2 + 6);
  });
});

test("what-if: a capped lineup stops offering towers and keeps the usual upgrade cards", () => {
  withDraft({ cap: 4 }, () => {
    const api = draftRun("mynxi");
    const hud = api.world.hud;
    tryBuild(api, "melon");
    for (let n = 1; n <= 4; n++) {
      clearWave(api);
      assert.equal(hud.draftOffer.length, n <= 2 ? DRAFT.towers : 0, `wave ${n}`);
      assert.equal(hud.offer.length, DRAFT.upgrades, `wave ${n}`);
      takeBoth(api);
      assert.equal(hud.phase, "prep");
    }
    assert.equal(hud.drafted.length, 4);
    assert.equal(hud.upgrades.length, 4);
  });
});

test("what-if: both knobs together thin the picks, and the run still saves and resumes", () => {
  withDraft({ cap: 3, upgradeShelves: true }, () => {
    const api = draftRun("mynxi");
    tryBuild(api, "melon");
    for (let n = 1; n <= 9; n++) {
      clearWave(api);
      takeBoth(api);
    }
    // Nothing to take after waves 3, 5, 7 and 9: no room for a tower, no Midnight shelf.
    assert.equal(api.world.hud.upgrades.length, 5);
    const b = createWorld(() => {}, {});
    assert.equal(b.resumeRun(api.saveRun()!), true);
  });
});
