import { test } from "node:test";
import assert from "node:assert/strict";
import { CANNON, CELL, MODS, createWorld, fittingDetail, fittingsFor, towerReadout, type TowerKind } from "../src/game/engine.ts";

const center = (n: number) => n * CELL + CELL / 2;

function board() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseHero("scholar");
  api.beginNight();
  api.world.hud.seeds = 99999;
  return api;
}

/** Build `kind` on the first open floor tile that `ok` accepts. */
function build(api: ReturnType<typeof board>, kind: TowerKind, ok: (c: number, r: number) => boolean = () => true) {
  const w = api.world;
  api.dismissSelection();
  api.chooseBuild(kind);
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      const k = `${c},${r}`;
      if (w.pathCells.has(k) || w.shelfCells.has(k) || w.towers.some((t) => t.c === c && t.r === r) || !ok(c, r)) continue;
      const before = w.towers.length;
      api.pointer(center(c), center(r), "down");
      if (w.towers.length > before) {
        api.dismissSelection();
        return w.towers[w.towers.length - 1];
      }
    }
  throw new Error(`no room for ${kind}`);
}

const ring = (h: { c: number; r: number }, c: number, r: number) => Math.max(Math.abs(h.c - c), Math.abs(h.r - r));

test("the Freeze cannon has four fittings: Brittle ice and Long chill are gone", () => {
  assert.deepEqual(
    fittingsFor("freeze").map((m) => m.id),
    ["hold", "deepfreeze", "blackice", "shrapnel"],
  );
  const ids = MODS.map((m) => m.id as string);
  assert.ok(!ids.includes("brittle") && !ids.includes("coldreach"));
  // Its plain shot and reach are what Brittle ice and Long chill used to raise.
  const plain = towerReadout(null, "freeze", [], []);
  assert.equal(plain.dmg, Math.round(14 * 0.45));
});

test("the Compost Heap has Rich loam and Fertile ground, each with its own hover line", () => {
  assert.deepEqual(
    fittingsFor("compost").map((m) => m.id),
    ["loam", "fertile"],
  );
  assert.match(fittingDetail("compost", "fertile"), /8 tiles around the heap.*10% harder/);
});

test("Fertile ground: cannons on the 8 tiles around the heap hit 10% harder; two heaps don't stack; a far cannon gets nothing", () => {
  const api = board();
  const heap = build(api, "compost", (c, r) => c > 1 && r > 1);
  const side = build(api, "melon", (c, r) => ring(heap, c, r) === 1 && c !== heap.c && r !== heap.r); // a corner
  const far = build(api, "melon", (c, r) => ring(heap, c, r) > 3);
  const before = api.statsOf(side.id)!.dmg;
  assert.equal(api.statsOf(far.id)!.dmg, before);
  api.openShop("compost");
  api.pickMod("fertile");
  api.closeShop();
  assert.deepEqual(heap.mods, ["fertile"]);
  assert.ok(api.statsOf(side.id)!.dmg > before);
  assert.equal(api.statsOf(side.id)!.dmg, Math.round(before * CANNON.compostFertile), "a corner tile counts");
  assert.equal(api.statsOf(far.id)!.dmg, before, "too far from the heap");
  assert.equal(api.statsOf(heap.id)!.dmg, 0, "the heap itself still has no shot");
  // A second heap beside the same cannon doesn't add up.
  build(api, "compost", (c, r) => ring(side, c, r) === 1 && ring(heap, c, r) > 0);
  assert.equal(api.statsOf(side.id)!.dmg, Math.round(before * CANNON.compostFertile));
  // The placing preview names it.
  const preview = api.previewStats("melon", { c: side.c, r: side.r });
  assert.ok(preview.why.dmg.some((w) => w.startsWith("Fertile ground")));
});
