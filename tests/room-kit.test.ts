import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { BOARDS, CELL, createWorld, type MapId } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });

const thing = () => new Proxy({}, { get: () => () => {} });
/** A canvas context that writes down every call and setting. */
function recorder() {
  const ops: string[] = [];
  const say = (v: unknown) => (typeof v === "number" ? v.toFixed(4) : typeof v === "string" ? v : typeof v);
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (...args: unknown[]) => (ops.push(`${String(key)}(${args.map(say).join(",")})`), thing()),
    set: (_t, key, v) => (ops.push(`${String(key)}=${say(v)}`), true),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}
let clock = 5000;
performance.now = () => clock;
let made = 0;
class FakeCanvas {
  width = 1;
  height = 1;
  getContext = () => recorder().ctx;
}
Object.assign(globalThis, {
  document: { createElement: () => (made++, new FakeCanvas()) },
  HTMLImageElement: class {},
  HTMLCanvasElement: FakeCanvas,
  DOMMatrix: class {
    translate = () => this;
    rotate = () => this;
    scale = () => this;
  },
});

const room = await import("../src/game/drawRoom.ts");
const { KIT_BOARDS } = await import("../src/game/roomBoards.ts");
const { ways } = await import("../src/game/roomKit.ts");

function night(map: MapId) {
  const api = createWorld(() => {}, { siegeOpen: true } as Parameters<typeof createWorld>[1]);
  api.openSetup();
  api.chooseNight(map === "courtyard" ? "siege" : "midnight");
  if (map !== "courtyard") api.chooseMap(map);
  api.chooseHero("mynxi");
  api.beginNight();
  assert.equal(api.world.hud.map, map);
  return api.world;
}

test("the shared kit draws every board but the three finished rooms", () => {
  const rest = Object.keys(BOARDS).filter((m) => !["overflow", "stacks", "meridian"].includes(m));
  assert.deepEqual([...KIT_BOARDS].sort(), rest.sort());
});

for (const map of KIT_BOARDS)
  test(`${map}: every way in and out is found, the room draws, holds still and leaves the rules alone`, () => {
    const world = night(map);
    const scene = room.roomScene(world)!;
    const list = ways(world);
    assert.equal(list.filter((q) => q.entry).length, Math.max(1, world.doors.length));
    assert.equal(list.filter((q) => !q.entry).length, Math.max(1, world.exits.length));
    // A door in a wall opens onto the board's edge; one inside stands on the carpet.
    for (const q of list.filter((x) => x.side === "l")) assert.ok(q.x <= CELL);
    for (const q of list.filter((x) => x.side === "r")) assert.ok(q.x >= world.w - CELL);
    const rules = JSON.stringify([world.points, [...world.pathCells], [...world.shelfCells], world.w, world.h]);
    const p = { world, art: {} as import("../src/game/drawRoom.ts").Art, t: 0, reduced: false, low: false, stage: 0 };
    const { ctx, ops } = recorder();
    const cells = (keys: Set<string>) => [...keys].map((k) => k.split(",").map(Number) as [number, number]);
    scene.floor(ctx, p);
    scene.runner?.(ctx, p);
    scene.carpet?.(ctx, p, cells(world.pathCells));
    scene.architecture!(ctx, p);
    scene.props(ctx, p, cells(world.shelfCells));
    scene.shade!(ctx, p);
    scene.extension!(ctx, p, { t: 200, b: 200 });
    assert.ok(ops.length > 500);
    assert.ok(!ops.some((o) => o.includes("NaN")), ops.find((o) => o.includes("NaN")));
    const live = (ms: number) => {
      clock = ms;
      const r = recorder();
      room.drawRoomLive(r.ctx, world, scene, {});
      return r.ops;
    };
    world.reduced = false;
    assert.notDeepEqual(live(5000), live(6234));
    const before = made;
    for (let i = 0; i < 10; i++) live(7000 + i * 16);
    assert.equal(made, before, "the live layer makes no canvas");
    world.reduced = true;
    assert.deepEqual(live(5000), live(6234));
    assert.equal(JSON.stringify([world.points, [...world.pathCells], [...world.shelfCells], world.w, world.h]), rules);
  });

test("furniture runs take every blocked tile once and no free one", async () => {
  const { fixtures, runs } = await import("../src/game/roomKit.ts");
  for (const map of KIT_BOARDS) {
    const world = night(map);
    const own = fixtures(world);
    const cells = [...world.shelfCells].filter((k) => !own.has(k)).map((k) => k.split(",").map(Number) as [number, number]);
    const taken = runs(cells, 3).flatMap(([c, r, n]) => Array.from({ length: n }, (_, k) => `${c + k},${r}`));
    assert.deepEqual(taken.sort(), cells.map((x) => x.join(",")).sort(), map);
  }
});
