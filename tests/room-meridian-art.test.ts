import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createWorld, stepWorld } from "../src/game/engine.ts";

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
const { opening } = await import("../src/game/roomMeridian.ts");

/** An Acquisitions night in Meridian Nexus with `cleared` waves behind it, every choice made. */
function meridianNight(cleared: number) {
  const api = createWorld(() => {}, {});
  api.openSetup();
  api.chooseNight("draft");
  api.chooseMap("meridian");
  api.chooseHero("mynxi");
  api.beginNight();
  const w = api.world;
  opening(w);
  const choose = () => {
    for (let i = 0; i < 6 && (w.hud.offer.length || w.hud.draftOffer.length); i++) {
      if (w.hud.draftOffer.length) api.draftTower(w.hud.draftOffer[0]);
      if (w.hud.offer.length) api.pickUpgrade(w.hud.offer[0].id as Parameters<typeof api.pickUpgrade>[0]);
    }
  };
  choose();
  for (let n = 0; n < cleared; n++) {
    api.startWave();
    for (let i = 0; i < 60 * 400 && w.hud.phase === "combat"; i++) {
      w.enemies.length = 0;
      stepWorld(w, 1 / 60);
    }
    choose();
    opening(w);
  }
  return w;
}

const SLOTS = [
  "floor-lab", "floor-archive", "floor-office", "wall-panel", "partition", "checkpoint", "exit",
  "desk", "cabinet", "terminal", "vat", "chamber", "bench", "rack",
];

test("a painted piece still takes over from the code in Meridian Nexus", () => {
  const world = meridianNight(0);
  const scene = room.roomScene(world)!;
  const art = Object.fromEntries(SLOTS.map((n) => [`mer:${n}`, new FakeImage(n)])) as unknown as import("../src/game/drawRoom.ts").Art;
  const { ctx, pictures } = recorder();
  const p = { world, art, t: 0, reduced: false, low: false, stage: 0 };
  scene.floor(ctx, p);
  scene.architecture!(ctx, p);
  scene.props(ctx, p, []);
  scene.shade!(ctx, p);
  const seen = [...pictures].filter((x): x is FakeImage => x instanceof FakeImage).map((x) => x.name);
  // The vat is tinted on a canvas of its own first, one for each brew.
  assert.deepEqual(seen.sort(), SLOTS.filter((n) => n !== "vat").sort());
  const plain = recorder();
  scene.props(plain.ctx, { ...p, art: {} }, []);
  assert.ok([...pictures].filter((x) => x instanceof FakeCanvas).length > [...plain.pictures].filter((x) => x instanceof FakeCanvas).length);
});

const live = (world: ReturnType<typeof meridianNight>, ms: number) => {
  clock = ms;
  const { ctx, ops } = recorder();
  room.drawRoomLive(ctx, world, room.roomScene(world)!, {});
  return ops;
};

test("Meridian holds still with reduced motion, and its live layer makes no canvas", () => {
  const world = meridianNight(11);
  assert.equal(world.pathCells.has("0,3"), true, "every wing is open");
  // Let the lights of the wing that has just opened finish coming on.
  live(world, 5000);
  live(world, 15000);
  assert.equal(opening(world), null);
  assert.notDeepEqual(live(world, 15100), live(world, 16334), "normally the liquids and the archive's picker move");
  const before = made;
  for (let i = 0; i < 30; i++) live(world, 17000 + i * 16);
  assert.equal(made, before);
  world.reduced = true;
  assert.deepEqual(live(world, 15100), live(world, 16334));
});

test("a wing takes as long to light up as it did, and its lights then stay on", () => {
  const world = meridianNight(5);
  assert.equal(opening(world)?.wing.id, "archive");
  const from = clock;
  for (const s of [0.1, 0.5, 1.2, 2.6]) assert.ok(live(world, from + s * 1000).length > 0);
  clock = from + 3170;
  assert.ok(opening(world), "still coming on at 3.17 s");
  clock = from + 3190;
  assert.equal(opening(world), null, "done at 3.18 s");
});
