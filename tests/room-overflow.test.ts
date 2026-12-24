import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createWorld } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });

/** A canvas context that writes down every call and setting. */
function recorder() {
  const ops: string[] = [];
  const say = (v: unknown) => (typeof v === "number" ? v.toFixed(4) : typeof v === "string" ? v : typeof v);
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (...args: unknown[]) => {
      ops.push(`${String(key)}(${args.map(say).join(",")})`);
      return { addColorStop: () => {} };
    },
    set: (_t, key, v) => (ops.push(`${String(key)}=${say(v)}`), true),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

let clock = 5000;
performance.now = () => clock;
let made = 0;
const g = globalThis as unknown as Record<string, unknown>;
g.document = { createElement: () => (made++, { width: 1, height: 1, getContext: () => recorder().ctx }) };

const room = await import("../src/game/drawRoom.ts");
await import("../src/game/roomOverflow.ts");

function overflowNight() {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("overflow");
  api.chooseHero("mynxi");
  api.beginNight();
  return api.world;
}

/** What the live layer draws at a moment. */
function liveAt(world: ReturnType<typeof overflowNight>, ms: number) {
  clock = ms;
  const { ctx, ops } = recorder();
  room.drawRoomLive(ctx, world, room.roomScene(world)!, {});
  return ops;
}

test("the Overflow's water and lights hold still with reduced motion", () => {
  room.setRoomQuality("high");
  const w = overflowNight();
  assert.equal(w.hud.night, "overflow");
  assert.ok(room.roomScene(w), "the room draws itself");
  w.reduced = false;
  assert.notDeepEqual(liveAt(w, 5000), liveAt(w, 6234), "normally it moves");
  w.reduced = true;
  assert.deepEqual(liveAt(w, 5000), liveAt(w, 6234));
});

test("low quality skips the moving glints on the water", () => {
  const w = overflowNight();
  w.reduced = false;
  const images = (q: "high" | "low") => {
    room.setRoomQuality(q);
    return liveAt(w, 7000).filter((o) => o.startsWith("drawImage")).length;
  };
  const low = images("low");
  assert.ok(images("high") >= low + 6, "a sheet or two for each puddle");
});

test("the live layer paints its pictures once, not every frame", () => {
  room.setRoomQuality("high");
  const w = overflowNight();
  w.reduced = false;
  liveAt(w, 8000);
  const before = made;
  for (let i = 1; i <= 60; i++) liveAt(w, 8000 + i * 16);
  assert.equal(made, before);
});
