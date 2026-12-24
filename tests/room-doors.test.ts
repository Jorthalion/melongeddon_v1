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
await import("../src/game/roomOverflow.ts");
await import("../src/game/roomMeridian.ts");

function night(map: "stacks" | "overflow" | "meridian") {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight(map === "stacks" ? "midnight" : map === "overflow" ? "overflow" : "draft");
  if (map !== "overflow") api.chooseMap(map);
  api.chooseHero("mynxi");
  api.beginNight();
  return api.world;
}
/** The pictures a room puts down when it is given `art`. */
function drawn(map: "stacks" | "overflow" | "meridian", art: Record<string, FakeImage>) {
  const world = night(map);
  assert.equal(world.hud.map, map);
  const scene = room.roomScene(world)!;
  const { ctx, pictures } = recorder();
  const p = { world, art: art as unknown as import("../src/game/drawRoom.ts").Art, t: 0, reduced: false, low: false, stage: 0 };
  scene.architecture!(ctx, p);
  scene.props(ctx, p, [...world.shelfCells].map((k) => k.split(",").map(Number) as [number, number]));
  return [...pictures].filter((x): x is FakeImage => x instanceof FakeImage).map((x) => x.name);
}

test("each benchmark room draws its own way out, so the plain door isn't drawn over it", () => {
  for (const map of ["stacks", "overflow", "meridian"] as const) assert.ok(room.roomScene(night(map))?.ownExit, map);
});

test("the library door is still there until the Overflow's own is painted, then the painting replaces it", () => {
  const door = new FakeImage("door");
  assert.deepEqual(drawn("stacks", { door }), ["door"]);
  assert.deepEqual(drawn("overflow", { door }), ["door"]);
  assert.deepEqual(drawn("overflow", { door, "ovf:exit": new FakeImage("exit") }), ["exit"]);
  assert.deepEqual(drawn("meridian", { door, "mer:exit": new FakeImage("exit") }), ["exit"]);
});
