import { test } from "node:test";
import assert from "node:assert/strict";
import { BOARDS, CELL, DRAFT_MAPS, buildRoutes, createWorld, openWings, pathFor, shelfCells, stepWorld, validateSetup, wingTiles } from "../src/game/engine.ts";

const board = BOARDS.meridian;
const center = (n: number) => n * CELL + CELL / 2;

/** An Acquisitions night in Meridian Nexus, on the board. */
function meridianRun() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("draft");
  api.chooseMap("meridian");
  api.chooseHero("mynxi");
  api.beginNight();
  api.world.hud.seeds = 99999;
  return api;
}
type Api = ReturnType<typeof meridianRun>;

function build(api: Api, c: number, r: number) {
  const before = api.world.towers.length;
  api.dismissSelection();
  api.chooseBuild("melon");
  api.pointer(center(c), center(r), "down");
  api.dismissSelection();
  return api.world.towers.length > before;
}

/** Clear a wave with nothing leaking, then take the draft. */
function clearAndDraft(api: Api) {
  const w = api.world;
  api.startWave();
  for (let i = 0; i < 60 * 240 && w.hud.phase === "combat"; i++) {
    w.enemies.length = 0;
    stepWorld(w, 1 / 60);
  }
  if (w.hud.draftOffer.length) api.draftTower(w.hud.draftOffer[0]);
  if (w.hud.offer.length) api.pickUpgrade(w.hud.offer[0].id as Parameters<Api["pickUpgrade"]>[0]);
}

test("Meridian Nexus: one carpet that grows outward, each wing joining where the last one began", () => {
  const sizes = [1, 6, 11].map((wave) => buildRoutes({ ...board, corners: pathFor(board, [], wave) }).cells.size);
  assert.deepEqual(sizes, [26, 41, 54]);
  // Every stage is one route that ends at the same exit, and the earlier carpet is all still there.
  const at = (wave: number) => buildRoutes({ ...board, corners: pathFor(board, [], wave) });
  for (const wave of [1, 6, 11]) assert.equal(at(wave).routes.length, 1, `wave ${wave}: one way in`);
  assert.deepEqual(pathFor(board, [], 21).at(-1), board.corners.at(-1));
  for (const k of at(1).cells) assert.ok(at(6).cells.has(k));
  for (const k of at(6).cells) assert.ok(at(11).cells.has(k));
  assert.deepEqual(openWings(board, 5).map((w) => w.id), []);
  assert.deepEqual(openWings(board, 6).map((w) => w.id), ["archive"]);
  assert.deepEqual(openWings(board, 11).map((w) => w.id), ["archive", "lab"]);
});

test("a closed wing can't be built on, and says when it opens", () => {
  const api = meridianRun();
  const [archive] = board.wings!;
  const open = wingTiles(archive).find((k) => !board.shelves!.some(([c, r]) => `${c},${r}` === k))!;
  const [c, r] = open.split(",").map(Number);
  assert.ok(api.world.shelfCells.has(open));
  assert.equal(build(api, c, r), false);
  api.dismissSelection();
  api.chooseBuild("melon");
  api.pointer(center(c), center(r), "down");
  assert.match(api.world.hud.log, /Not authorized yet: the Records Archive opens after wave 5/);
  // The same tile once the Archive is open.
  const sh = shelfCells("meridian", buildRoutes({ ...board, corners: pathFor(board, [], 6) }).cells, new Set(), undefined, 6);
  assert.equal(sh.has(open), false);
});

test("wings open between waves, warned a wave ahead; towers keep their place and upgrades; a save across an opening resumes", () => {
  const api = meridianRun();
  const w = api.world;
  assert.ok(build(api, 16, 4));
  assert.ok(build(api, 17, 7));
  const tower = w.towers[0];
  for (let n = 1; n <= 4; n++) clearAndDraft(api);
  assert.equal(w.pathCells.size, 26);
  clearAndDraft(api);
  // After wave 5: the Archive is open for wave 6, and the fruit come in at its door.
  assert.equal(w.pathCells.size, 41);
  assert.deepEqual([Math.floor(w.points[0].x / CELL), Math.floor(w.points[0].y / CELL)], [6, 10]);
  assert.ok(w.towers.includes(tower) && tower.c === 16 && tower.r === 4 && !tower.idle);
  assert.ok(build(api, 9, 5), "the open Archive can be built on");
  const b = createWorld(() => {}, {});
  assert.equal(b.resumeRun(api.saveRun()!), true);
  assert.equal(b.world.pathCells.size, 41);
  assert.equal(b.world.towers.length, w.towers.length);
  for (let n = 6; n <= 10; n++) clearAndDraft(api);
  assert.equal(w.pathCells.size, 54);
  assert.ok(build(api, 2, 6), "the open Lab can be built on");
  const c = createWorld(() => {}, {});
  assert.equal(c.resumeRun(api.saveRun()!), true);
  assert.equal(c.world.pathCells.size, 54);
});

test("the announcements: a wave ahead, then on opening", () => {
  const api = meridianRun();
  build(api, 16, 4);
  for (let n = 1; n <= 4; n++) clearAndDraft(api);
  // The log after the draft is the pick's; check the end-of-wave line by clearing the next wave without drafting.
  const w = api.world;
  api.startWave();
  for (let i = 0; i < 60 * 240 && w.hud.phase === "combat"; i++) {
    w.enemies.length = 0;
    stepWorld(w, 1 / 60);
  }
  assert.match(w.hud.log, /Expansion authorized: the Records Archive is open/);
});

test("restarting the night closes the wings again", () => {
  const api = meridianRun();
  build(api, 16, 4);
  for (let n = 1; n <= 5; n++) clearAndDraft(api);
  assert.equal(api.world.pathCells.size, 41);
  api.restartNight();
  assert.equal(api.world.pathCells.size, 26);
});

test("Meridian Nexus is only for Acquisitions, and always open there", () => {
  assert.deepEqual(DRAFT_MAPS, ["meridian"]);
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("midnight");
  api.chooseMap("meridian");
  assert.notEqual(api.world.hud.map, "meridian", "not on Midnight");
  api.chooseNight("draft");
  api.chooseMap("meridian");
  assert.equal(api.world.hud.map, "meridian", "open on Acquisitions without restoring anything");
  api.chooseNight("endless");
  assert.notEqual(api.world.hud.map, "meridian", "leaving Acquisitions leaves the room");
  // A saved setup keeps it only with Acquisitions.
  const have = { maps: ["stacks" as const], unlocked: [] };
  assert.equal(validateSetup({ night: "draft", map: "meridian" }, have).setup.map, "meridian");
  assert.equal(validateSetup({ night: "midnight", map: "meridian" }, have).setup.map, "stacks");
});
