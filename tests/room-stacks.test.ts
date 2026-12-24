import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createWorld } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });

const thing = () => new Proxy({}, { get: () => () => {} });

/** A canvas context that writes down every call and setting, and which pictures it was given. */
function recorder() {
  const ops: string[] = [];
  const pictures = new Set<unknown>();
  const say = (v: unknown) => (typeof v === "number" ? v.toFixed(4) : typeof v === "string" ? v : typeof v);
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (...args: unknown[]) => {
      ops.push(`${String(key)}(${args.map(say).join(",")})`);
      if (key === "drawImage" || key === "createPattern") pictures.add(args[0]);
      return thing();
    },
    set: (_t, key, v) => (ops.push(`${String(key)}=${say(v)}`), true),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops, pictures };
}

let clock = 5000;
performance.now = () => clock;
let made = 0;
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
  document: { createElement: () => (made++, new FakeCanvas()) },
  HTMLImageElement: FakeImage,
  HTMLCanvasElement: FakeCanvas,
  DOMMatrix: class {
    translate = () => this;
    rotate = () => this;
    scale = () => this;
  },
});

const room = await import("../src/game/drawRoom.ts");
await import("../src/game/roomStacks.ts");

function stacksNight() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("midnight");
  api.chooseMap("stacks");
  api.chooseHero("mynxi");
  api.beginNight();
  return api.world;
}

const SLOTS = [
  "parquet", "runner", "runner-corner", "entrance", "exit", "balustrade", "pillar", "wall-bay", "pilaster", "sconce", "ladder",
  "catalogue", "bookcase-double", "reading-table", "reading-table-2", "desk", "bookcase-low", "globe", "lectern", "cart", "bookcase-single", "armchair",
];

test("a painted piece still takes over from the code in The Stacks", () => {
  const world = stacksNight();
  const scene = room.roomScene(world)!;
  const art = Object.fromEntries(SLOTS.map((n) => [`stk:${n}`, new FakeImage(n)])) as unknown as import("../src/game/drawRoom.ts").Art;
  const { ctx, pictures } = recorder();
  const p = { world, art, t: 0, reduced: false, low: false, stage: 0 };
  scene.floor(ctx, p);
  scene.runner!(ctx, p);
  scene.architecture!(ctx, p);
  scene.props(ctx, p, [...world.shelfCells].map((k) => k.split(",").map(Number) as [number, number]));
  const seen = [...pictures].filter((x): x is FakeImage => x instanceof FakeImage).map((x) => x.name);
  assert.deepEqual(seen.sort(), [...SLOTS].sort());
});

test("The Stacks holds still with reduced motion, and its live layer makes no canvas", () => {
  const world = stacksNight();
  const live = (ms: number) => {
    clock = ms;
    const { ctx, ops } = recorder();
    room.drawRoomLive(ctx, world, room.roomScene(world)!, {});
    return ops;
  };
  world.reduced = false;
  assert.notDeepEqual(live(5000), live(6234), "normally the lamps flicker and dust drifts");
  const before = made;
  for (let i = 0; i < 30; i++) live(7000 + i * 16);
  assert.equal(made, before);
  world.reduced = true;
  assert.deepEqual(live(5000), live(6234));
});
