import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { CELL, createWorld } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });

const thing = () => new Proxy({}, { get: () => () => {} });
class FakeImage {
  complete = true;
  naturalWidth = 200;
  naturalHeight = 200;
  name: string;
  constructor(name: string) {
    this.name = name;
  }
}
class FakeCanvas {
  width = 1;
  height = 1;
  getContext = () => recorder().ctx;
}
Object.assign(globalThis, {
  document: { createElement: () => new FakeCanvas() },
  HTMLImageElement: FakeImage,
  HTMLCanvasElement: FakeCanvas,
  DOMMatrix: class {
    translate = () => this;
    rotate = () => this;
    scale = () => this;
  },
});
/** A canvas context that notes each picture and where its middle went (fitImage: translate, then drawImage). */
function recorder() {
  const put: Array<{ name: string; x: number; y: number }> = [];
  let at = [0, 0];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (...args: unknown[]) => {
      if (key === "translate") at = args as number[];
      if (key === "drawImage" && args[0] instanceof FakeImage) put.push({ name: args[0].name, x: at[0], y: at[1] });
      return thing();
    },
    set: () => true,
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, put };
}

const room = await import("../src/game/drawRoom.ts");
await import("../src/game/roomBoards.ts");
await import("../src/game/roomAnnex.ts");

const SLOTS = ["floor-boards", "wall-bay", "lamp", "entrance", "exit", "shelf-wide", "shelf", "crates", "crates-covered", "bundles", "cart", "ladder", "books-fallen"];

function annex() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("midnight");
  api.chooseMap("annex");
  api.chooseHero("mynxi");
  api.beginNight();
  assert.equal(api.world.hud.map, "annex");
  return api.world;
}
/** Draws the whole room, given `has`; notes what it asked for and what it put down. */
function drawn(has: string[]) {
  const world = annex();
  const scene = room.roomScene(world)!;
  const asked = new Set<string>();
  const art = new Proxy({} as Record<string, FakeImage>, {
    get: (_t, key) => {
      const name = String(key);
      asked.add(name);
      return has.includes(name) ? new FakeImage(name) : undefined;
    },
  });
  const { ctx, put } = recorder();
  const p = { world, art: art as unknown as import("../src/game/drawRoom.ts").Art, t: 0, reduced: false, low: false, stage: 0 };
  scene.floor(ctx, p);
  scene.architecture!(ctx, p);
  scene.props(ctx, p, [...world.shelfCells].map((k) => k.split(",").map(Number) as [number, number]));
  scene.shade!(ctx, p);
  return { world, scene, put, asked };
}

test("the Annex asks for each of its named slots", () => {
  const { asked } = drawn([]);
  assert.deepEqual([...asked].filter((n) => n.startsWith("anx:")).map((n) => n.slice(4)).sort(), [...SLOTS].sort());
});

test("the Annex draws its own way out: the shared hatch until its own is painted", () => {
  const out = (has: string[]) => drawn(has).put.map((q) => q.name);
  assert.ok(drawn([]).scene.ownExit);
  assert.deepEqual(out(["annexHatch"]), ["annexHatch"]);
  assert.deepEqual(out(["annexHatch", "anx:exit"]), ["anx:exit"]);
});

test("every blocked tile of the Annex has something standing on it, and no carpet or free tile does", () => {
  const wide: Record<string, number> = { "anx:shelf-wide": 3, "anx:shelf": 2, "anx:crates-covered": 2, "anx:crates": 1, "anx:bundles": 1, "anx:cart": 1 };
  const { world, put } = drawn(Object.keys(wide));
  const covered: string[] = [];
  for (const q of put) {
    const n = wide[q.name];
    if (!n) continue;
    // Bundles stand a little to the left in their tile.
    const c = Math.floor((q.x - (n * CELL) / 2 + CELL / 2) / CELL);
    for (let k = 0; k < n; k++) covered.push(`${c + k},${Math.floor(q.y / CELL)}`);
  }
  assert.deepEqual(covered.sort(), [...world.shelfCells].sort());
});
