import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CELL,
  PICKS,
  PICK_KINDS,
  UPGRADES,
  UPGRADE_SCOPE,
  buildOffer,
  canTake,
  TRICK_LEVEL,
  cardKind,
  kindTaken,
  createWorld,
  isTowerPick,
  nightLength,
  nextBeat,
  pickStatsFor,
  rankOf,
  stepWorld,
  towerReadout,
  upgradeAffects,
  type UpgradeId,
} from "../src/game/engine.ts";

const center = (c: number) => c * CELL + CELL / 2;

function nightWithMelon() {
  const api = createWorld(() => {}, { allTricks: true });
  api.openSetup();
  api.chooseHero("vael");
  api.beginNight();
  api.world.hud.seeds = 5000;
  api.chooseBuild("melon");
  api.pointer(center(4), center(3), "down");
  const tower = api.world.towers.find((t) => t.kind === "melon")!;
  api.dismissSelection();
  return { api, tower };
}

test("shelves come often: 7 on a 15-wave night, 11 on Midnight", () => {
  const count = (night: "overflow" | "midnight") =>
    Array.from({ length: nightLength(night) }, (_, i) => nextBeat(i + 1, night)).filter((b) => b === "upgrade").length;
  assert.equal(count("overflow"), 7);
  assert.equal(count("midnight"), 11);
});

test("the first two shelves keep the keeper's named cards; later ones lead with a pick for your most-built tower", () => {
  for (const step of [1, 2] as const)
    for (const u of buildOffer("mynxi", step, step === 1 ? [] : ["juicy"], step === 1 ? null : "juicy", ["melon", "mortar"]))
      assert.ok(!isTowerPick(u.id), `shelf ${step}: ${u.id} is a named card`);
  const later = buildOffer("mynxi", 3, ["juicy", "sticky"], "juicy", ["melon", "mortar"]);
  assert.equal(later.length, 3);
  assert.ok(later[0].id.startsWith("melon:"), `first card ${later[0].id}`);
  assert.ok(later.some((u) => u.id.startsWith("mortar:")), "a pick for the second kind too");
  assert.ok(later.some((u) => !isTowerPick(u.id)), "and one named card");
});

test("a tower pick is taken once, and a tower gets at most PICKS.perTower shelf upgrades, all different", () => {
  assert.equal(PICKS.maxRank, 1);
  assert.equal(PICKS.perTower, 3);
  assert.ok(canTake([], "melon:dmg"));
  assert.ok(!canTake(["melon:dmg"], "melon:dmg"), "no repeats");
  const once = buildOffer(null, 3, ["juicy", "melon:dmg"], "juicy", ["melon"]);
  assert.ok(!once.some((u) => u.id === "melon:dmg"), "a pick already taken is not offered again");
  // The Ballista has three stats and its own cannon upgrade (Barbed): any three of the four, then nothing more.
  const three: UpgradeId[] = ["ballista:dmg", "barbed", "ballista:rate"];
  assert.equal(kindTaken(three, "ballista"), 3);
  assert.ok(!canTake(three, "ballista:range"), "a fourth Ballista pick is refused");
  const full = buildOffer(null, 3, ["juicy", ...three], "juicy", ["ballista", "melon"]);
  assert.ok(!full.some((u) => cardKind(u.id) === "ballista"), full.map((u) => u.id).join());
  assert.ok(full.some((u) => cardKind(u.id) === "melon"), "the other tower still gets picks");
  assert.ok(canTake(three, "melon:dmg"), "the cap is per tower");
});

test("from the third shelf on, one card is for a tower you could build but haven't, and it says so", () => {
  const offer = buildOffer("mynxi", 3, ["juicy", "sticky"], "juicy", ["melon"], 0, ["hive", "mortar"]);
  assert.equal(offer.length, 3);
  const other = offer.filter((u) => cardKind(u.id) && cardKind(u.id) !== "melon");
  assert.equal(other.length, 1, offer.map((u) => u.id).join());
  assert.ok(["hive", "mortar"].includes(cardKind(other[0].id)!));
  assert.match(other[0].blurb, /You haven't built one yet\.$/);
  assert.ok(offer.some((u) => !isTowerPick(u.id) && !cardKind(u.id)), "still one named card");
  for (const u of offer.filter((u) => cardKind(u.id) === "melon")) assert.doesNotMatch(u.blurb, /haven't built/);
  // A tower with its own cannon upgrade offers that first.
  const hive = buildOffer("mynxi", 3, ["juicy", "sticky"], "juicy", ["melon"], 0, ["hive"]);
  assert.ok(hive.some((u) => u.id === "stinging"), hive.map((u) => u.id).join());
  // The first two shelves are unchanged, and with nothing unbuilt the later shelf is as before.
  assert.deepEqual(
    buildOffer("mynxi", 2, ["juicy"], "juicy", ["melon"], 0, ["hive"]).map((u) => u.id),
    buildOffer("mynxi", 2, ["juicy"], "juicy", ["melon"]).map((u) => u.id),
  );
  // Which unbuilt tower it is moves round as cards are taken.
  const seen = new Set<string>();
  for (let n = 0; n < 4; n++) {
    const owned = ["juicy", "sticky", ...Array(n).fill("seeds")] as UpgradeId[];
    for (const u of buildOffer(null, 3, owned, "juicy", ["melon"], 0, ["mortar", "fire", "freeze"])) if (cardKind(u.id) && cardKind(u.id) !== "melon") seen.add(cardKind(u.id)!);
  }
  assert.ok(seen.size >= 2, [...seen].join());
});

test("in play: the shelf offers a card for an unlocked tower you haven't built, never a locked one", () => {
  // A real level-1 keeper (no allTricks), so trick cannons above her level are still locked.
  const api = createWorld(() => {});
  api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  api.world.hud.seeds = 5000;
  api.chooseBuild("melon");
  api.pointer(center(4), center(3), "down");
  api.dismissSelection();
  const world = api.world;
  const kinds = new Set<string>();
  // Through the engine: clear waves until a third shelf, and check every non-melon tower card is buildable.
  for (let w = 0; w < 8 && world.hud.phase !== "defeat" && world.hud.phase !== "victory"; w++) {
    if (world.hud.phase === "upgrade") {
      for (const u of world.hud.offer) {
        const k = cardKind(u.id);
        if (k && k !== "melon") {
          kinds.add(k);
          assert.ok(!world.hud.lockedTowers.includes(k), `${k} is locked`);
          assert.ok((TRICK_LEVEL[k] ?? 0) <= world.hud.runLevel, `${k} needs keeper level ${TRICK_LEVEL[k]}`);
          assert.ok(!world.towers.some((t) => t.kind === k), `${k} is on the board`);
          assert.match(u.blurb, /haven't built/);
        }
      }
      api.pickUpgrade(world.hud.offer.find((u) => u.id === "seeds" || !cardKind(u.id))?.id ?? world.hud.offer[0].id);
    }
    if (world.hud.phase === "prep") api.startWave();
    for (let i = 0; i < 60 * 120 && world.hud.phase === "combat"; i++) stepWorld(world, 1 / 60);
    world.hud.lives = world.hud.maxLives;
  }
  assert.ok(kinds.size >= 1, "at least one card for an unbuilt tower turned up");
});

test("tower picks move only their own tower's numbers, by PICKS per rank", () => {
  const base = towerReadout(null, "melon", [], []);
  const two = towerReadout(null, "melon", [], ["melon:dmg", "melon:dmg", "melon:rate", "melon:range"]);
  assert.equal(two.dmg, Math.round(base.dmg * (1 + 2 * PICKS.dmg)));
  assert.ok(Math.abs(two.interval - base.interval / (1 + PICKS.rate)) < 1e-9);
  assert.equal(two.range, Math.round(base.range * (1 + PICKS.range)));
  assert.deepEqual(towerReadout(null, "mortar", [], ["melon:dmg"]), towerReadout(null, "mortar", [], []));
  assert.ok(upgradeAffects("melon:dmg", "melon"));
  assert.ok(!upgradeAffects("melon:dmg", "mortar"));
});

test("every tower that gets picks has a card, a scope chip and at least one stat worth picking", () => {
  for (const kind of PICK_KINDS) {
    const stats = pickStatsFor(kind);
    assert.ok(stats.length > 0, kind);
    for (const st of stats) {
      const id = `${kind}:${st}` as UpgradeId;
      assert.ok(UPGRADES[id]?.name, id);
      assert.ok(UPGRADE_SCOPE[id] && UPGRADE_SCOPE[id].length <= 22, id);
    }
  }
  assert.ok(!pickStatsFor("still").includes("dmg"), "the Still does no damage, so no damage pick");
});

test("in play: a tower pick makes the cannon hit harder, and the same pick can't be taken twice", () => {
  const { api, tower } = nightWithMelon();
  const before = api.statsOf(tower.id)!.dmg;
  for (let n = 0; n < 2; n++) {
    api.world.hud.phase = "upgrade";
    api.world.hud.checkout = false;
    api.world.hud.offer = [UPGRADES["melon:dmg"]];
    api.pickUpgrade("melon:dmg");
  }
  assert.equal(rankOf(api.world.hud.upgrades, "melon:dmg"), 1, "the second pick is refused");
  assert.equal(api.world.hud.branch, null, "a tower pick doesn't set the keeper's path");
  assert.equal(api.statsOf(tower.id)!.dmg, Math.round(before * (1 + PICKS.dmg)));
  api.startWave();
  for (let i = 0; i < 60 * 90 && api.world.hud.phase === "combat"; i++) stepWorld(api.world, 1 / 60);
  assert.notEqual(api.world.hud.phase, "combat");
});

test("Seed Cache pays PICKS.seeds and can be taken again", () => {
  const { api } = nightWithMelon();
  const start = api.world.hud.seeds;
  for (let n = 0; n < 2; n++) {
    api.world.hud.phase = "upgrade";
    api.world.hud.offer = [UPGRADES.seeds];
    api.pickUpgrade("seeds");
  }
  assert.equal(api.world.hud.seeds - start, 2 * PICKS.seeds);
  assert.ok(canTake(api.world.hud.upgrades, "seeds"));
});
