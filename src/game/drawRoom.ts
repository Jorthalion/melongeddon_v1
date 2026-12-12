/**
 * Rooms drawn as places, in layers kept apart from the game (see drawWorld):
 *
 *   1. floor         the room's own floor (cached)
 *   -  carpet        the route, drawn by draw.ts as before
 *   2. carpet marks  wear and stains, clipped to the carpet (cached)
 *   3. architecture  walls, pipes and the room's edges (cached)
 *   4. props         furniture and clutter on the blocked tiles (cached)
 *   5. shade         darker edges and a vignette (cached)
 *   -  door, chute   drawn by draw.ts as before
 *   6. lights        warm pools of lamp and candle light (each frame, so they can flicker)
 *   7. ambient       drips, ripples, dust (each frame; skipped with reduced motion)
 *   -  gameplay      towers, fruit, shots and effects, untouched, on top of all of it
 *
 * The cached layers are painted once into two offscreen canvases (under and over the carpet) and only
 * repainted when the carpet, the blocked tiles or the loaded art change, so a room costs two image draws
 * a frame plus its lights and a handful of animated strokes. A room opts in with an entry in ROOM_SCENES;
 * every other board draws exactly as it did.
 */
import { asset } from "../lib/asset.ts";
import { CELL, type MapId, type World } from "./engine";

/** The loaded sprites (draw.ts's getSprites) plus the room kit's own (see kitArt). */
export type Art = Partial<Record<string, HTMLImageElement>>;

export interface RoomPaint {
  world: World;
  art: Art;
  /** Seconds, real time (not game time: water keeps moving at any game speed). */
  t: number;
  /** Reduced motion: lights hold still and ambient animation is off. */
  reduced: boolean;
}

/** A light source: its pool (and its reflection in the room's water) and how it flickers. */
export interface RoomLight {
  x: number;
  y: number;
  r: number;
  /** "r,g,b". */
  color: string;
  a: number;
  /** 0: steady (moonlight, a bulb); 1: a candle. */
  flicker: number;
}

export interface RoomScene {
  floor(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  carpet?(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>): void;
  architecture?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  /** Furniture on the blocked tiles (every one of them must get something). */
  props(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>): void;
  shade?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  lights?: (world: World) => RoomLight[];
  ambient?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
}

const scenes: Partial<Record<MapId, RoomScene>> = {};

/** Rooms register their scene here (roomOverflow.ts and later rooms). */
export function registerScene(map: MapId, scene: RoomScene) {
  scenes[map] = scene;
}

/** This board's scene, or null for a board that keeps the classic look. */
export function roomScene(world: World): RoomScene | null {
  return scenes[world.hud.map] ?? null;
}

// --- The room kit's own art: painted files the shared sprite list doesn't load. ---

const KIT_SRC: Record<string, string> = {
  spine1: "sprites/cat-spine-1.webp",
  spine2: "sprites/cat-spine-2.webp",
  spine3: "sprites/cat-spine-3.webp",
  spine4: "sprites/cat-spine-4.webp",
  spine5: "sprites/cat-spine-5.webp",
  spine6: "sprites/cat-spine-6.webp",
  spine7: "sprites/cat-spine-7.webp",
  spine8: "sprites/cat-spine-8.webp",
};
let kit: Art | null = null;
function kitArt(): Art {
  if (kit) return kit;
  if (typeof Image === "undefined") return {};
  kit = {};
  for (const [name, src] of Object.entries(KIT_SRC)) {
    const img = new Image();
    img.decoding = "async";
    img.src = asset(src);
    kit[name] = img;
  }
  return kit;
}

export const ready = (img: HTMLImageElement | undefined): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

// --- The cache. ---

interface Cache {
  key: string;
  scale: number;
  under: HTMLCanvasElement;
  over: HTMLCanvasElement;
}
const caches = new WeakMap<World, Cache>();

const cells = (keys: Iterable<string>) => [...keys].map((k) => k.split(",").map(Number) as [number, number]);

function cacheKey(world: World, art: Art) {
  let loaded = 0;
  for (const img of Object.values(art)) if (ready(img)) loaded++;
  return [world.hud.map, world.w, world.h, [...world.pathCells].sort().join(";"), [...world.shelfCells].sort().join(";"), loaded].join("|");
}

/** The board's on-screen scale, rounded up to a step so the cache is sharp without being repainted on every resize. */
function scaleOf(ctx: CanvasRenderingContext2D) {
  const m = ctx.getTransform();
  const s = Math.hypot(m.a, m.b) || 1;
  return Math.min(3, Math.max(1, Math.ceil(s * 2) / 2));
}

function layer(old: HTMLCanvasElement | undefined, world: World, scale: number) {
  const c = old ?? document.createElement("canvas");
  c.width = Math.ceil(world.w * scale);
  c.height = Math.ceil(world.h * scale);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, world.w, world.h);
  return { c, ctx };
}

function paintFor(world: World, art: Art): RoomPaint {
  return { world, art, t: now(), reduced: Boolean(world.reduced) };
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

function ensure(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, art: Art): Cache | null {
  if (typeof document === "undefined") return null;
  const key = cacheKey(world, art);
  const scale = scaleOf(ctx);
  const had = caches.get(world);
  if (had && had.key === key && had.scale === scale) return had;
  const p = paintFor(world, art);
  const under = layer(had?.under, world, scale);
  scene.floor(under.ctx, p);
  const over = layer(had?.over, world, scale);
  const path = cells(world.pathCells);
  if (scene.carpet) {
    over.ctx.save();
    over.ctx.beginPath();
    // Inside the carpet's gold edging, so marks never dull the line that shows the route.
    const on = world.pathCells;
    const inset = (dc: number, dr: number, c: number, r: number) => (on.has(`${c + dc},${r + dr}`) ? 0 : 3);
    for (const [c, r] of path) {
      const l = inset(-1, 0, c, r);
      const t = inset(0, -1, c, r);
      over.ctx.rect(c * CELL + l, r * CELL + t, CELL - l - inset(1, 0, c, r), CELL - t - inset(0, 1, c, r));
    }
    over.ctx.clip();
    scene.carpet(over.ctx, p, path);
    over.ctx.restore();
  }
  scene.architecture?.(over.ctx, p);
  scene.props(over.ctx, p, cells(world.shelfCells));
  scene.shade?.(over.ctx, p);
  const next = { key, scale, under: under.c, over: over.c };
  caches.set(world, next);
  return next;
}

function withKit(art: Art): Art {
  return { ...art, ...kitArt() };
}

/** Layer 1: the floor (in place of the tiled floor). */
export function drawRoomFloor(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  const art = withKit(sprites);
  const cache = ensure(ctx, world, scene, art);
  if (cache) ctx.drawImage(cache.under, 0, 0, world.w, world.h);
  else scene.floor(ctx, paintFor(world, art));
}

/** Layers 2 to 5, after the carpet and before its door. */
export function drawRoomStatic(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  const cache = ensure(ctx, world, scene, withKit(sprites));
  if (cache) ctx.drawImage(cache.over, 0, 0, world.w, world.h);
}

/** Layers 6 and 7: lights and ambient animation, each frame, under the gameplay. */
export function drawRoomLive(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  const p = paintFor(world, withKit(sprites));
  const lights = scene.lights?.(world) ?? [];
  if (lights.length) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    lights.forEach((l, i) => {
      const f = p.reduced || !l.flicker ? 1 : 1 + l.flicker * (Math.sin(p.t * 7.3 + i * 1.7) * 0.05 + Math.sin(p.t * 17.9 + i * 4.1) * 0.035);
      const r = l.r * (p.reduced ? 1 : 1 + (f - 1) * 0.4);
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      g.addColorStop(0, `rgba(${l.color},${(l.a * f).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${l.color},${(l.a * f * 0.42).toFixed(3)})`);
      g.addColorStop(1, `rgba(${l.color},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    });
    ctx.restore();
  }
  if (!p.reduced) scene.ambient?.(ctx, p);
}

// --- Small shared helpers for scenes and props. ---

/** A seeded random number generator (mulberry32): the same room every time. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An irregular closed blob round (x, y): a puddle, a stain. */
export function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, seed: number, wobble = 0.22) {
  const rand = rng(seed);
  const n = 22;
  const k = [rand() * 6, rand() * 6, rand() * 6];
  ctx.beginPath();
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = 1 + wobble * (Math.sin(a * 2 + k[0]) * 0.55 + Math.sin(a * 3 + k[1]) * 0.3 + Math.sin(a * 5 + k[2]) * 0.15);
    pts.push([x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m]);
  }
  // Smooth through the midpoints.
  const mid = (i: number) => {
    const [ax, ay] = pts[i % n];
    const [bx, by] = pts[(i + 1) % n];
    return [(ax + bx) / 2, (ay + by) / 2] as const;
  };
  const [sx, sy] = mid(n - 1);
  ctx.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const [mx, my] = mid(i);
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  ctx.closePath();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw an image fitted into a w × h box centred on (x, y), keeping its shape. */
export function fitImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, rot = 0) {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}
