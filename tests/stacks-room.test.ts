import { test } from "node:test";
import assert from "node:assert/strict";
import { CELL, createWorld } from "../src/game/engine.ts";

// The Stacks' gameplay, pinned from dev before it was drawn as a room (roomStacks.ts): the room's art must never move
// the carpet, the blocked tiles or where a cannon can stand.
const POINTS = [[24,264],[312,264],[312,120],[600,120],[600,360],[744,360]];
const PATH = ["0,5","1,5","10,2","11,2","12,2","12,3","12,4","12,5","12,6","12,7","13,7","14,7","15,7","2,5","3,5","4,5","5,5","6,2","6,3","6,4","6,5","7,2","8,2","9,2"];
const SHELVES = ["0,2","1,1","1,2","1,8","10,0","13,1","13,4","14,1","14,4","2,1","2,8","3,1","3,8","4,8","8,0","8,8","9,0","9,8"];
const BUILDABLE = ["0,0","1,0","2,0","3,0","4,0","5,0","6,0","7,0","11,0","12,0","13,0","14,0","15,0","0,1","4,1","5,1","6,1","7,1","8,1","9,1","10,1","11,1","12,1","15,1","2,2","3,2","4,2","5,2","13,2","14,2","15,2","0,3","1,3","2,3","3,3","4,3","5,3","7,3","8,3","9,3","10,3","11,3","13,3","14,3","15,3","0,4","1,4","2,4","3,4","4,4","5,4","7,4","8,4","9,4","10,4","11,4","15,4","7,5","8,5","9,5","10,5","11,5","13,5","14,5","15,5","0,6","1,6","2,6","3,6","4,6","5,6","6,6","7,6","8,6","9,6","10,6","11,6","13,6","14,6","15,6","0,7","1,7","2,7","3,7","4,7","5,7","6,7","7,7","8,7","9,7","10,7","11,7","0,8","5,8","6,8","7,8","10,8","11,8","12,8","13,8","14,8","15,8","0,9","1,9","2,9","3,9","4,9","5,9","6,9","7,9","8,9","9,9","10,9","11,9","12,9","13,9","14,9","15,9"];

function stacks() {
  const api = createWorld(() => {}, { setup: { night: "midnight", map: "stacks", hero: "mynxi", difficulty: "normal", bookmark: null }, allTricks: true });
  api.skipGuide?.();
  api.continueRun();
  api.beginNight();
  return api;
}

test("the Stacks room keeps the carpet, the blocked tiles and the build tiles exactly", () => {
  const api = stacks();
  const w = api.world;
  assert.equal(w.hud.map, "stacks");
  assert.equal(w.w, 768);
  assert.equal(w.h, 480);
  assert.deepEqual(w.points.map((p) => [p.x, p.y]), POINTS);
  assert.deepEqual([...w.pathCells].sort(), PATH);
  assert.deepEqual([...w.shelfCells].sort(), SHELVES);
  assert.equal(w.doors.length, 0);
  assert.equal(w.exits.length, 0);
  w.hud.seeds = 99999;
  const can: string[] = [];
  for (let r = 0; r < 10; r++)
    for (let c = 0; c < 16; c++) {
      const before = w.towers.length;
      api.chooseBuild("melon");
      api.pointer(c * CELL + CELL / 2, r * CELL + CELL / 2, "down");
      api.dismissSelection?.();
      if (w.towers.length > before) can.push(`${c},${r}`);
    }
  assert.deepEqual(can, BUILDABLE);
});
