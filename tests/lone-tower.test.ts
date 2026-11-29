import { test } from "node:test";
import assert from "node:assert/strict";
import { CELL, EMPTY_META, LONE_TOWER, createWorld, emptyProgress } from "../src/game/engine.ts";

function start() {
  const api = createWorld(() => {}, { meta: EMPTY_META, keepers: emptyProgress() });
  api.openSetup();
  api.pickKeeper("mynxi");
  api.chooseHero("mynxi");
  api.beginNight();
  return api;
}
type Api = ReturnType<typeof start>;
const center = (n: number) => n * CELL + CELL / 2;

/** Builds a Melon on the first free floor tile beside the carpet. */
function buildMelon(api: Api) {
  const w = api.world;
  w.hud.seeds = Math.max(w.hud.seeds, 9999);
  api.chooseBuild("melon");
  for (let r = 0; r < w.rows; r++)
    for (let c = 0; c < w.cols; c++) {
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.pathCells.has(`${c + a},${r + b}`))) continue;
      const n = w.towers.length;
      api.pointer(center(c), center(r), "down");
      if (w.towers.length > n) {
        api.dismissSelection();
        return w.towers[n];
      }
    }
  throw new Error("no room for a melon");
}

test("Last Stand: a lone tower grows with each wave cleared, and a second tower ends it", () => {
  const api = start();
  const w = api.world;
  const melon = buildMelon(api);
  const plain = api.statsOf(melon.id)!;
  // Wave 1: nothing cleared yet, so no bonus (a normal opening is unchanged).
  assert.equal(w.hud.wave, 1);
  w.hud.wave = 6; // five waves cleared
  const grown = api.statsOf(melon.id)!;
  assert.equal(grown.dmg, Math.round(plain.dmg * (1 + 5 * LONE_TOWER.dmgPerWave)));
  assert.ok(Math.abs(grown.interval - plain.interval / (1 + 5 * LONE_TOWER.pacePerWave)) < 1e-9);

  // The bonus is the standing tower's: a preview of the next one (which would end it) shows plain numbers.
  const next = api.previewStats("melon");
  assert.equal(next.dmg, plain.dmg);
  assert.equal(next.interval, plain.interval);
  assert.equal(next.why.interval.length, 0, "and no reason given for a bonus it lacks");

  // A second tower switches it off, and selling it doesn't bring it back (sold ones count).
  const second = buildMelon(api);
  assert.equal(api.statsOf(melon.id)!.dmg, plain.dmg);
  api.pointer(second.x, second.y, "down");
  api.sellSelected();
  assert.equal(w.towers.length, 1);
  assert.equal(api.statsOf(melon.id)!.dmg, plain.dmg, "two built tonight, so no Last Stand");
});
