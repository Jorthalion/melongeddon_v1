import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createWorld } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });

let clock = 5000;
performance.now = () => clock;
const thing = (): unknown => new Proxy({}, { get: () => () => {}, set: () => true });
const canvases: Canvas[] = [];
/** A canvas that remembers its size, its scale and the fonts written on it. */
class Canvas {
  width = 1;
  height = 1;
  at = 1;
  fonts: string[] = [];
  ctx: unknown;
  constructor() {
    this.ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, key) => (...args: number[]) => {
        if (key === "setTransform") this.at = args[0];
        if (key === "getTransform") return { a: this.at, b: 0, c: 0, d: this.at, e: 0, f: 0 };
        if (key === "measureText") return { width: 50 };
        return thing();
      },
      set: (_t, key, v) => (key === "font" && this.fonts.push(String(v)), true),
    });
  }
  getContext = () => this.ctx;
}
Object.assign(globalThis, {
  document: { createElement: () => (canvases.push(new Canvas()), canvases[canvases.length - 1]) },
  HTMLImageElement: class {},
  HTMLCanvasElement: Canvas,
  DOMMatrix: class {
    translate = () => this;
    rotate = () => this;
    scale = () => this;
  },
});
const room = await import("../src/game/drawRoom.ts");
await import("../src/game/roomMeridian.ts");
await import("../src/game/roomStacks.ts");

type Api = ReturnType<typeof createWorld>;
function night(api: Api, map: string) {
  api.openSetup();
  api.chooseNight((map === "meridian" ? "draft" : "midnight") as never);
  api.chooseMap(map as never);
  api.chooseHero("mynxi");
  api.beginNight();
  assert.equal(api.world.hud.map, map);
}
/** Draw the room on a phone whose board is shown at `scale`: the stored layers' widths, and Meridian's sign lettering. */
function draw(api: Api, scale: number) {
  const scene = room.roomScene(api.world)!;
  const screen = new Canvas();
  screen.at = scale;
  const before = canvases.length;
  for (const c of canvases) c.fonts = [];
  // Held long enough, and over enough frames, for a new size to settle and both layers to follow.
  for (let i = 0; i < 6; i++) {
    clock += 300;
    room.drawRoomFloor(screen.ctx as never, api.world, scene, {});
    room.drawRoomStatic(screen.ctx as never, api.world, scene, {});
    room.endSharpen();
  }
  return { fresh: canvases.length - before, fonts: canvases.flatMap((c) => c.fonts) };
}
const layerWidth = (api: Api) => {
  const wide = canvases.filter((c) => c.at !== 1 && c.width > api.world.w * c.at * 0.99);
  return Math.max(...wide.map((c) => c.width));
};

test("on a phone, a room is drawn the same after another room as on its own", () => {
  room.setPhoneBoard(true);
  canvases.length = 0;
  const alone = createWorld(() => {}, {});
  night(alone, "meridian");
  const own = draw(alone, 1.17);
  const width = layerWidth(alone);
  assert.ok(own.fonts.length > 0, "the signs are lettered");

  canvases.length = 0;
  const api = createWorld(() => {}, {});
  night(api, "stacks");
  draw(api, 1.35);
  api.toTitle();
  night(api, "meridian");
  const after = draw(api, 1.17);
  assert.equal(layerWidth(api), width, "layers at this room's own size");
  assert.deepEqual(after.fonts, own.fonts, "signs the same size");
  room.setPhoneBoard(false);
});

test("on a phone, zooming in and out leaves Meridian's signs the size they were", () => {
  room.setPhoneBoard(true);
  canvases.length = 0;
  const api = createWorld(() => {}, {});
  night(api, "meridian");
  const sizes = (fonts: string[]) => [...new Set(fonts)].sort();
  const start = sizes(draw(api, 1.17).fonts);
  const zoomed = sizes(draw(api, 2.34).fonts);
  assert.ok(zoomed.length > 0, "repainted sharper");
  assert.deepEqual(zoomed, start);
  assert.deepEqual(draw(api, 1.17).fonts, [], "the sharper layers are kept, not repainted");
  room.setPhoneBoard(false);
});
