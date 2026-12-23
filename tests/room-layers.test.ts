import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import type { Art, Asked } from "../src/game/drawRoom.ts";

// The drawing files leave ".ts" off some imports (Vite adds it), as in feedback.test.ts.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.endsWith("lib/asset.ts")) return { url: "data:text/javascript,export const asset = (p) => p;", format: "module", shortCircuit: true };
    return next(spec.startsWith(".") && !/\.[a-z]+$/.test(spec) ? `${spec}.ts` : spec, ctx);
  },
});
const { artArrived, endSharpen, maySharpen, noteArt } = await import("../src/game/drawRoom.ts");

const image = (loaded: boolean) => ({ complete: loaded, naturalWidth: loaded ? 64 : 0 }) as HTMLImageElement;

test("a room's layer is painted again when a painting it asked for arrives, and not for anybody else's", () => {
  const art: Art = { desk: image(true), lamp: image(false), tower: image(false) };
  const asked: Asked = new Map();
  const p = noteArt(art, asked);
  assert.equal(p.desk, art.desk, "the painter gets the real image");
  assert.equal(p.lamp, art.lamp);
  assert.equal(p.rug, undefined, "a painting that isn't on the list yet");
  assert.deepEqual([...asked], [["desk", true], ["lamp", false], ["rug", false]]);
  assert.equal(artArrived(asked, art), false);
  art.tower = image(true);
  assert.equal(artArrived(asked, art), false, "a tower's picture is nothing to do with the room");
  art.lamp = image(true);
  assert.equal(artArrived(asked, art), true);
  asked.set("lamp", true);
  art.rug = image(true);
  assert.equal(artArrived(asked, art), true, "one added to the list later counts too");
});

test("after a pinch, one layer is sharpened a frame", () => {
  endSharpen();
  assert.equal(maySharpen(), true);
  assert.equal(maySharpen(), false, "the second one waits");
  assert.equal(maySharpen(), false);
  endSharpen();
  assert.equal(maySharpen(), true, "for the next frame");
  endSharpen();
});
