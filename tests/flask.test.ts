import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_UNLOCKED, CANNON, CELL, EMPTY_META, TOWERS, backRoomPrice, createWorld, groupsFor, stepWorld, type MetaStats, type RoomId } from "../src/game/engine.ts";

const center = (n: number) => n * CELL + CELL / 2;

function onBoard(meta: MetaStats, rooms?: RoomId[]) {
  const api = createWorld(() => {}, { meta, rooms });
  api.openSetup();
  api.chooseHero("vael");
  api.beginNight();
  api.world.hud.seeds = 5000;
  // Unstoppered opens during the night on her ladder (tests/vael.test.ts): open it for these.
  api.world.hud.vaelOpen = 3;
  return api;
}

type Api = ReturnType<typeof onBoard>;

/** Build `kind` on the first open tile beside the carpet (skipping `skip` of them). */
function build(api: Api, kind: "flask" | "still" | "melon", skip = 0) {
  const w = api.world;
  api.dismissSelection();
  api.chooseBuild(kind);
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      if (w.pathCells.has(k) || w.shelfCells.has(k) || w.towers.some((t) => t.c === c && t.r === r)) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.pathCells.has(`${c + a},${r + b}`))) continue;
      if (skip-- > 0) continue;
      const before = w.towers.length;
      api.pointer(center(c), center(r), "down");
      const t = w.towers[w.towers.length - 1];
      api.dismissSelection();
      return w.towers.length > before && t.kind === kind ? t : undefined;
    }
}

/** Finish the wave with nothing leaking (fruit are cleared as they appear). */
function clearWave(api: Api) {
  const w = api.world;
  api.startWave();
  for (let i = 0; i < 60 * 240 && w.hud.phase === "combat"; i++) {
    w.enemies.length = 0;
    stepWorld(w, 1 / 60);
  }
  if (w.hud.phase === "upgrade") api.pickUpgrade(w.hud.offer[0].id);
}

test("Vaelithra's Keeper tab holds all four of her towers, the Cauldron first", () => {
  assert.deepEqual(groupsFor("vael").find((g) => g.id === "keeper")?.kinds, ["cauldron", "flask", "underlings", "spire"]);
});

test("Unstoppered is no longer a Grand Catalogue unlock: without The Great Hall it is never listed as locked", () => {
  const api = onBoard({ ...EMPTY_META }, ["stacks"]);
  assert.ok(!api.world.hud.lockedTowers.includes("flask"));
  assert.ok(build(api, "flask"), "opens on her ladder, Great Hall or not");
});

test("it drips a slow puddle from its own tile", () => {
  const api = onBoard({ ...ALL_UNLOCKED });
  const flask = build(api, "flask");
  assert.ok(flask);
  const w = api.world;
  api.startWave();
  let pooled = false;
  for (let i = 0; i < 60 * 30 && !pooled; i++) {
    stepWorld(w, 1 / 60);
    pooled = w.pools.some((p) => !p.hot);
  }
  assert.ok(pooled, "a puddle appeared");
});

test("it never spills: after waves with Unstoppered standing, every floor tile beside it can still be built on", () => {
  const api = onBoard({ ...ALL_UNLOCKED });
  const flask = build(api, "flask");
  assert.ok(flask);
  const w = api.world;
  const real = Math.random;
  Math.random = () => 0; // any chance-based spill would happen every wave
  try {
    for (let n = 0; n < 4; n++) {
      clearWave(api);
      assert.doesNotMatch(w.hud.log, /not in the notes/);
    }
  } finally {
    Math.random = real;
  }
  w.hud.seeds = 5000;
  let built = 0;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = flask.c + a;
    const r = flask.r + b;
    const k = `${c},${r}`;
    if (c < 0 || r < 0 || c >= w.cols || r >= w.rows || w.pathCells.has(k) || w.shelfCells.has(k) || w.vergeCells.has(k)) continue;
    api.dismissSelection();
    api.chooseBuild("melon");
    api.pointer(center(c), center(r), "down");
    assert.ok(w.towers.some((t) => t.kind === "melon" && t.c === c && t.r === r), `a melon fits on ${k}`);
    built++;
  }
  assert.ok(built >= 1, "there was an open neighbour to try");
});

test("Vaelithra pays 20 more for the first of each kind tonight; the second is the normal price", () => {
  const api = onBoard({ ...ALL_UNLOCKED });
  const w = api.world;
  const paid = (kind: "melon" | "still") => {
    const before = w.hud.seeds;
    assert.ok(build(api, kind), kind);
    return before - w.hud.seeds;
  };
  assert.equal(TOWERS.melon.cost + CANNON.vaelFirstPremium, 80);
  assert.equal(paid("melon"), 80, "first melon");
  assert.equal(paid("melon"), 60, "second melon");
  assert.equal(paid("still"), TOWERS.still.cost + 20, "first Still");
  assert.equal(paid("still"), TOWERS.still.cost, "second Still");
  // Selling the first doesn't bring the premium back.
  const melon = w.towers.find((t) => t.kind === "melon")!;
  api.pointer(melon.x, melon.y, "down");
  api.sellSelected();
  assert.equal(paid("melon"), 60, "after selling one, still the normal price");
  // The build bar shows the price she'll pay, keeper towers included.
  api.chooseBuild("mortar");
  assert.equal(w.hud.towerCost, TOWERS.mortar.cost + 20);
  api.chooseBuild("cauldron");
  assert.equal(w.hud.towerCost, TOWERS.cauldron.cost + 20);
});

test("a new night clears the list of kinds she has built", () => {
  const api = onBoard({ ...ALL_UNLOCKED });
  assert.ok(build(api, "melon"));
  assert.deepEqual(api.world.hud.builtKinds, ["melon"]);
  api.restartNight();
  api.beginNight();
  assert.deepEqual(api.world.hud.builtKinds, []);
  api.world.hud.seeds = 5000;
  api.chooseBuild("melon");
  assert.equal(api.world.hud.towerCost, 80, "the premium is back");
});

test("Vaelithra's back room: 25, then 15 more per upgrade the kind has; the Elf's and others' prices don't change", () => {
  assert.equal(backRoomPrice("vael", 0, 1, null), 25);
  assert.equal(backRoomPrice("vael", 1, 2, null), 40);
  assert.equal(backRoomPrice("vael", 2, 3, null), 55);
  assert.equal(backRoomPrice("elf", 0, 1, null), 40, "the Legal Elf has no discount now");
  assert.equal(backRoomPrice("elf", 1, 2, null), 70);
  assert.equal(backRoomPrice("scholar", 0, 1, null), 40);
  assert.equal(backRoomPrice("mynxi", 0, 0, null), 15, "Mynxi's first is still 15");
  assert.equal(backRoomPrice("vael", 0, 0, null), 25, "only Mynxi gets the 15");
  // In the game: the price shown is the price paid.
  const api = onBoard({ ...ALL_UNLOCKED });
  assert.ok(build(api, "melon"));
  api.openShop("melon");
  assert.equal(api.shopPriceFor("melon"), 25);
  const seeds = api.world.hud.seeds;
  api.pickMod("reach");
  assert.equal(seeds - api.world.hud.seeds, 25);
  assert.equal(api.shopPriceFor("melon"), 40);
});

test("selling it pays a flat 35", () => {
  const api = onBoard({ ...ALL_UNLOCKED });
  const flask = build(api, "flask");
  assert.ok(flask);
  const seeds = api.world.hud.seeds;
  api.dismissSelection();
  api.pointer(flask.x, flask.y, "down");
  api.sellSelected();
  assert.equal(api.world.hud.seeds - seeds, CANNON.flaskRefund);
  assert.equal(api.world.towers.length, 0);
});
