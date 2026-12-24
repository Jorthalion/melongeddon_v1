/** The game's pictures: what can be checked without a browser, and that the pixel checks catch what they are for. */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ACCEPTED, KNOWN } from "../scripts/art/accepted.ts";
import { SPRITES, checkFiles, installed, roomArt, webpInfo } from "../scripts/art/files.ts";
import { checkerboard, compare, coverage, fringe, holes, repetition, seams, specks, type Pic } from "../scripts/art/pixels.ts";

const files = checkFiles();
const list = (f: Array<{ sprite: string; problem: string }>) => f.map((x) => `${x.sprite}: ${x.problem}`);
const fresh = (check: string, f: Array<{ sprite: string; problem: string }>) => list(f.filter((x) => !ACCEPTED[check]?.[x.sprite] && !KNOWN[check]?.[x.sprite]));

test("every sprite the code names is there", () => {
  assert.ok(files.count > 300, "the sprites were found");
  assert.deepEqual(list(files.missing), []);
  assert.deepEqual(files.unknown, [], "names made up as the game runs must be spelled out in scripts/art/files.ts");
});

test("every sprite is used somewhere, or is on the list of ones held back", () => {
  assert.deepEqual(fresh("unused", files.orphans), []);
});

test("every sprite is the size and kind its slot expects", () => {
  assert.deepEqual(fresh("kind", files.wrong), []);
});

test("each room's delivered paintings are in its folder", () => {
  const rooms = roomArt();
  assert.deepEqual(rooms.map((r) => r.room).sort(), ["annex", "meridian", "overflow", "stacks"]);
  assert.ok(rooms.find((r) => r.room === "overflow")!.delivered.length > 15);
  for (const r of rooms) for (const slot of r.delivered) assert.ok(existsSync(join(SPRITES, r.dir, `${slot}.webp`)), `${r.dir}/${slot}.webp`);
});

test("the list of looked-at findings names real sprites", () => {
  const have = new Set(installed());
  for (const seen of [ACCEPTED, KNOWN]) for (const [check, by] of Object.entries(seen)) if (check !== "rooms") for (const s of Object.keys(by)) assert.ok(have.has(s), `${check}: ${s}`);
});

test("a file that isn't a WebP is refused", () => {
  assert.throws(() => webpInfo(Buffer.alloc(64)), /not a WebP/);
});

// --- Made-up pictures, each with the one fault its check is for. ---

type Px = [number, number, number, number];
function paint(w: number, h: number, at: (x: number, y: number) => Px): Pic {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(at(x, y), (y * w + x) * 4);
  return { w, h, data };
}
const CLEAR: Px = [0, 0, 0, 0];
const disc = (x: number, y: number, r: number, cx = 100, cy = 100) => Math.hypot(x - cx, y - cy) < r;
const wood = (x: number, y: number): Px => [90 + ((x * 7 + y * 3) % 11), 50, 30, 255];
const clean = paint(200, 200, (x, y) => (disc(x, y, 70) ? wood(x, y) : CLEAR));

test("a clean cutout passes every check", () => {
  assert.equal(coverage(clean).corners, 0);
  assert.equal(checkerboard(clean).blocks, 0);
  assert.equal(fringe(clean).cells, 0);
  assert.equal(specks(clean).count, 0);
  assert.equal(holes(clean).count, 0);
});

test("a background that was never cut away fills the corners", () => {
  assert.equal(coverage(paint(200, 200, (x, y) => (disc(x, y, 70) ? wood(x, y) : [255, 255, 255, 255]))).corners, 4);
});

test("a painted checkerboard is found, light or dark, whole or in a patch; a wooden or coloured one isn't", () => {
  const board = (a: number, b: number, s: number, inside: (x: number, y: number) => boolean) => paint(200, 200, (x, y) => {
    if (!inside(x, y)) return wood(x, y);
    const v = (Math.floor(x / s) + Math.floor(y / s)) % 2 ? a : b;
    return [v, v, v, 255];
  });
  for (const [a, b, s] of [[255, 204, 8], [60, 40, 10], [255, 230, 16]]) assert.ok(checkerboard(board(a, b, s, () => true)).blocks >= 3, `${a}/${b} in ${s} px squares`);
  const patch = checkerboard(board(255, 204, 8, (x, y) => x > 90 && y > 90));
  assert.ok(patch.blocks >= 3 && patch.x >= 64 && patch.y >= 64);
  assert.equal(checkerboard(paint(200, 200, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? [150, 40, 40, 255] : [60, 20, 90, 255])).blocks, 0);
});

test("a white line round a cutout is a fringe; a pale thing with a pale edge isn't", () => {
  assert.ok(fringe(paint(200, 200, (x, y) => (disc(x, y, 68) ? wood(x, y) : disc(x, y, 70) ? [240, 240, 240, 255] : CLEAR))).share > 0.5);
  assert.equal(fringe(paint(200, 200, (x, y) => (disc(x, y, 70) ? [235, 235, 230, 255] : CLEAR))).cells, 0);
});

test("loose specks and small holes are counted; one big gap isn't a hole", () => {
  const dots = [[10, 10], [180, 15], [12, 185], [185, 185], [100, 12]];
  assert.equal(specks(paint(200, 200, (x, y) => (disc(x, y, 70) || dots.some(([a, b]) => disc(x, y, 2.5, a, b)) ? wood(x, y) : CLEAR))).count, 5);
  const eaten = [[80, 80], [100, 70], [120, 90], [90, 120], [110, 130], [70, 100]];
  assert.equal(holes(paint(200, 200, (x, y) => (disc(x, y, 70) && !eaten.some(([a, b]) => disc(x, y, 3, a, b)) ? wood(x, y) : CLEAR))).count, 6);
  assert.equal(holes(paint(200, 200, (x, y) => (disc(x, y, 70) && !disc(x, y, 30) ? wood(x, y) : CLEAR))).count, 0);
});

test("a tile whose edges don't meet has a seam on that side only", () => {
  const grey = (v: number): Px => [v, v, v, 255];
  const ramp = seams(paint(128, 128, (x) => grey(60 + x)));
  assert.ok(ramp.x.ratio > 5 && ramp.x.levels > 100);
  assert.ok(ramp.y.levels < 1);
  const waves = seams(paint(128, 128, (x, y) => grey(100 + 30 * Math.sin((x / 128) * Math.PI * 4) + 20 * Math.sin((y / 128) * Math.PI * 2))));
  assert.ok(waves.x.ratio < 1.25 && waves.y.ratio < 1.25);
});

test("one bright patch makes a repeat show; a pattern that already repeats inside the tile doesn't", () => {
  const grey = (v: number): Px => [v, v, v, 255];
  const patch = repetition(paint(240, 240, (x, y) => grey(disc(x, y, 30, 170, 50) ? 170 : 100)), "both");
  assert.ok(patch.score > 6);
  assert.ok(Math.abs(patch.spot.x - 170 / 240) < 0.1 && Math.abs(patch.spot.y - 50 / 240) < 0.1);
  assert.ok(repetition(paint(240, 240, (x, y) => grey((Math.floor(x / 40) + Math.floor(y / 40)) % 2 ? 180 : 60)), "both").score < 0.5);
});

test("two screenshots: noise passes, a change is boxed and measured", () => {
  const a = paint(60, 40, wood);
  const noisy = paint(60, 40, (x, y) => { const [r, g, b] = wood(x, y); return [r + (x % 2), g + 2, b, 255]; });
  assert.equal(compare(a, noisy, 3).over, 0);
  const moved = compare(a, paint(60, 40, (x, y) => (x >= 20 && x < 25 && y >= 10 && y < 14 ? [255, 255, 255, 255] : wood(x, y))), 3);
  assert.equal(moved.over, 20);
  assert.deepEqual(moved.box, [20, 10, 24, 13]);
  assert.ok(moved.worst > 200);
});
