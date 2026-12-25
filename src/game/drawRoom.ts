/**
 * Rooms drawn as places, in layers kept apart from the game (see drawWorld):
 *
 *   0. frame         walls round the board, outside the 16 × 10 grid (part of architecture)
 *   1. floor         the room's own floor (cached)
 *   -  carpet        the route: the scene's own runner if it has one (cached), else draw.ts's tiles
 *   2. carpet marks  wear and stains, clipped to the carpet (cached)
 *   3. architecture  walls, pipes and the room's edges (cached)
 *   4. props         furniture and clutter on the blocked tiles (cached)
 *   5. shade         darker edges and a vignette (cached)
 *   -  door, chute   drawn by draw.ts as before
 *   6. lights        warm pools of lamp and candle light (each frame, so they can flicker)
 *   -  grounding     each tower's contact shadow, cast away from the nearest light (each frame)
 *   7. ambient       drips, ripples, machinery (each frame; skipped with reduced motion)
 *   8. particles     the room's emitters: dust, steam, motes (each frame; off with reduced motion, fewer in low mode)
 *   -  gameplay      towers, fruit, shots and effects, untouched, on top of all of it
 *   9. on towers     the room's lamps falling on the towers near them, a faint warm wash (each frame)
 *  10. beyond        the room carrying on past its walls into spare canvas space above and below the board
 *                    (portrait phones), never over the board (cached; drawn by MelonGame before the board)
 *
 * The cached layers are painted once into two offscreen canvases (under and over the carpet) and only
 * repainted when the carpet, the blocked tiles, the loaded art, the damage stage or the quality change, so a
 * room costs two image draws a frame plus its lights and a handful of animated strokes. A room opts in by
 * registering a scene; every other board draws exactly as it did.
 *
 * What a scene can use (each optional beyond floor and props):
 *   - its own art: addArt() with a prefix, slot by slot, each with a code placeholder until painted;
 *   - a carpet material: runner() plus texture(), a pattern painted once in code or from a file;
 *   - layered architecture: frame + architecture(), walls outside the board;
 *   - environmental lighting: lights(), shade(), and grounding/on-tower light from the same lights;
 *   - animated parts: ambient();
 *   - particles: emitters();
 *   - damage that builds up: damage(world) gives a stage, passed to every layer as p.stage;
 *   - reduced motion (p.reduced) and a low-performance mode (p.low; see roomQuality).
 */
import { artHeld } from "../lib/artHold.ts";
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
  /** Low-performance mode: a cheaper cache, fewer particles; scenes skip their costliest extras. */
  low: boolean;
  /** How far the room's damage has built up over the night: 0 (as it starts) to the scene's own top stage. */
  stage: number;
  /** On a phone: the scale the whole board fits the screen at, whatever the zoom. */
  fit?: number;
}

/** A particle emitter: so many motes alive at once, each born by spawn() and drawn as a soft square. */
export interface Emitter {
  /** How many are alive at once (fewer in low mode). */
  count: number;
  /** Seconds each lives. */
  life: number;
  /** A new one: where it starts and how it drifts (px per second). */
  spawn(rand: () => number): { x: number; y: number; vx: number; vy: number };
  /** "r,g,b". */
  color: string;
  /** Peak opacity. */
  a: number;
  size: number;
  /** Sideways sway (px) and how fast. */
  sway?: number;
  blend?: GlobalCompositeOperation;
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

/** Room walls outside the board, in world px: the canvas shows the board plus this much on each side. */
export interface Frame {
  l: number;
  t: number;
  r: number;
  b: number;
}
const NO_FRAME: Frame = { l: 0, t: 0, r: 0, b: 0 };

/** What the step under a way out is made of (roomDoors.ts). */
export interface StepLook {
  top: string;
  face: string;
  nose: string;
}

export interface RoomScene {
  /** Walls drawn outside the board (MelonGame fits board + frame on screen). Draw them in architecture(). */
  frame?: Frame;
  floor(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  /** The carpet itself, in place of draw.ts's square tiles (return false to keep the tiles, e.g. a board with doors). */
  runner?(ctx: CanvasRenderingContext2D, p: RoomPaint): boolean;
  carpet?(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>): void;
  architecture?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  /** Furniture on the blocked tiles (every one of them must get something). */
  props(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>): void;
  shade?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  lights?: (world: World) => RoomLight[];
  ambient?(ctx: CanvasRenderingContext2D, p: RoomPaint): void;
  /** The room's particle emitters (dust in the light, steam...). */
  emitters?: (world: World) => Emitter[];
  /** The scene draws its own way out (in props()), so draw.ts leaves its door and that door's glow off. */
  ownExit?: boolean;
  /** Stand the way out's painted door on a lit step with lanterns, its own light behind it (draw.ts does the drawing). */
  exitStep?: { light: string; step: StepLook; size?: number };
  /** Damage that builds up over the night: the stage for this moment (an integer, 0 at the start). */
  damage?: (world: World) => number;
  /** Ground the towers: a soft shadow under each, cast away from the nearest light, and lamp light on them. */
  grounding?: { shadow: number; light: number };
  /**
   * The room past its walls, for a screen taller than the board (portrait phones): `ext.t` px above the frame's
   * top edge and `ext.b` px below its bottom edge, in world px. Clipped to those bands, so it can never cover
   * the board or the frame. Background only: keep it darker and quieter the further it is from the board.
   */
  extension?(ctx: CanvasRenderingContext2D, p: RoomPaint, ext: { t: number; b: number }): void;
  /** Made by the shared kit (roomKit.ts): it has no paintings of its own, and `?rooms=classic` turns it off. */
  kit?: boolean;
  /** Its light is all in lights(): draw.ts leaves the board's old single pool off. */
  ownLight?: boolean;
  /** Keep the classic furniture pictures on the blocked tiles (drawn between the floor and the carpet). */
  classicShelves?: (world: World) => boolean;
  /** Draw one whole row of a rolling bay, in place of the classic pictures. */
  bay?: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, row: number) => void;
}

const scenes: Partial<Record<MapId, RoomScene>> = {};

/** Rooms register their scene here (roomOverflow.ts and later rooms). */
export function registerScene(map: MapId, scene: RoomScene) {
  scenes[map] = scene;
}

let classic: boolean | null = null;
/** `?rooms=classic` on the address: the 17 boards of the shared kit as they were before it, for comparing. */
function classicRooms(): boolean {
  if (classic === null) {
    try {
      classic = new URLSearchParams(globalThis.location?.search ?? "").get("rooms") === "classic";
    } catch {
      classic = false;
    }
  }
  return classic;
}

/** This board's scene, or null for a board that keeps the classic look. */
export function roomScene(world: World): RoomScene | null {
  const scene = scenes[world.hud.map] ?? null;
  return scene?.kit && classicRooms() ? null : scene;
}

/** The walls round this board (zero for a board without a scene). */
export function roomFrame(world: World): Frame {
  return roomScene(world)?.frame ?? NO_FRAME;
}

/** Whether the scene draws its own carpet this frame (then draw.ts skips its tiles). */
export function ownsCarpet(world: World): boolean {
  const scene = roomScene(world);
  return Boolean(scene?.runner) && !world.doors.length && !world.exits.length;
}

// --- The room kit's own art: painted files the shared sprite list doesn't load. ---

const KIT_SRC: Partial<Record<string, string>> = {
  spine1: "sprites/cat-spine-1.webp",
  spine2: "sprites/cat-spine-2.webp",
  spine3: "sprites/cat-spine-3.webp",
  spine4: "sprites/cat-spine-4.webp",
  spine5: "sprites/cat-spine-5.webp",
  spine6: "sprites/cat-spine-6.webp",
  spine7: "sprites/cat-spine-7.webp",
  spine8: "sprites/cat-spine-8.webp",
};
/** The shared sprites and the kit's in one list, made once (both lists are filled once and keep their images). */
let merged: { from: Art; all: Art } | null = null;
/**
 * A scene's painted files (public/sprites/...), by name. Only files that exist should be listed: each listed
 * name is requested once, and a prop with no loaded painting draws its placeholder instead.
 */
export function addArt(entries: Record<string, string>) {
  Object.assign(KIT_SRC, entries);
  merged = null;
}
const kit: Art = {};
function kitArt(): Art {
  if (artHeld()) return kit;
  if (typeof Image === "undefined") return {};
  for (const [name, src] of Object.entries(KIT_SRC)) {
    if (kit[name] || !src) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = asset(src);
    kit[name] = img;
  }
  return kit;
}

export const ready = (img: HTMLImageElement | undefined): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

// --- The cache. ---

/**
 * The art a cached layer was painted with: every name its painter asked for, and whether that painting was there.
 * The layer is painted again when one of those arrives, and not for the hundreds of others (towers, fruit, other
 * rooms), which used to repaint the whole room one after another while a slow connection brought them in.
 */
export type Asked = Map<string, boolean>;

/** `art`, noting in `asked` each name read from it. */
export function noteArt(art: Art, asked: Asked): Art {
  return new Proxy(art, {
    get(from, name) {
      const img = (from as Record<PropertyKey, HTMLImageElement | undefined>)[name];
      if (typeof name === "string" && !asked.get(name)) asked.set(name, ready(img));
      return img;
    },
  });
}

/** Whether a painting that was missing when the layer was painted has loaded since. */
export function artArrived(asked: Asked, art: Art): boolean {
  for (const [name, had] of asked) if (!had && ready(art[name])) return true;
  return false;
}

interface Cache {
  key: string;
  asked: Asked;
  scale: number;
  /** The floor's own scale: after a pinch it is repainted a frame before the layer over it. */
  underScale: number;
  under: HTMLCanvasElement;
  over: HTMLCanvasElement;
}
const caches = new WeakMap<World, Cache>();

/**
 * After a pinch only the layers' sharpness changes, so they are repainted one a frame and not all in one: the old
 * ones are already being stretched, and one more frame of that can't be seen, but a frame twice as long can.
 */
let sharpened = false;
/** Whether this frame may repaint a layer just to sharpen it (the first to ask, each frame). Cleared by drawRoomLive. */
export function maySharpen(): boolean {
  if (sharpened) return false;
  sharpened = true;
  return true;
}
/** The frame's room layers are drawn: the next one may sharpen again. */
export function endSharpen() {
  sharpened = false;
}

const cells = (keys: Iterable<string>) => [...keys].map((k) => k.split(",").map(Number) as [number, number]);

/** A set of tiles as text, worked out once per set: the engine puts a new set in place and never changes one. */
const cellText = new WeakMap<Set<string>, string>();
function cellKey(set: Set<string>) {
  let text = cellText.get(set);
  if (text === undefined) {
    text = [...set].sort().join(";");
    cellText.set(set, text);
  }
  return text;
}

function cacheKey(world: World) {
  const stage = roomScene(world)?.damage?.(world) ?? 0;
  return [world.hud.map, world.reduced ? "still" : "moving", lowMode() ? "low" : "high", stage, world.w, world.h, cellKey(world.pathCells), cellKey(world.shelfCells), world.hud.cosmetics?.carpet ?? ""].join("|");
}

/** Set by MelonGame: whether the phone layout is up. Phones are short of graphics memory; desktops keep their old drawing to the pixel. */
let phoneBoard = false;
export function setPhoneBoard(on: boolean) {
  phoneBoard = on;
}
export const onPhoneBoard = () => phoneBoard;

/**
 * The board's on-screen scale. Rounded up to a step, so the cache is sharp without being repainted on every resize;
 * on a phone, the scale itself, so the layers hold no pixels nobody sees (layerScale spares it the repaints).
 */
function scaleOf(ctx: CanvasRenderingContext2D) {
  const m = ctx.getTransform();
  const s = Math.hypot(m.a, m.b) || 1;
  // Low mode keeps the cache small: two canvases at 3× of a phone's board are most of its memory.
  const cap = lowMode() ? 1.5 : 3;
  return phoneBoard ? Math.min(cap, Math.max(0.5, Math.round(s * 100) / 100)) : Math.min(cap, Math.max(1, Math.ceil(s * 2) / 2));
}

/**
 * On a phone: the scale each board's layers are painted at, the one the screen has been asking for since when, and the
 * smallest it has asked for (the board not zoomed in). Every night uses the same world, so a new room starts afresh:
 * kept from the room before, its scale left Meridian's signs small and other rooms a shade off.
 */
const scales = new WeakMap<World, { map: string; scale: number; want: number; since: number; fit: number }>();
/** How long a new size must hold (seconds): a pinch stretches the old layers meanwhile. */
const SETTLE = 0.2;
/** Layers up to this many times too big are kept: zooming out again, or turning the phone back, repaints nothing. */
const KEEP = 2.2;
function layerScale(ctx: CanvasRenderingContext2D, world: World): number {
  const want = scaleOf(ctx);
  if (!phoneBoard) return want;
  const s = scales.get(world);
  if (s?.map !== world.hud.map) {
    scales.set(world, { map: world.hud.map, scale: want, want, since: 0, fit: want });
    return want;
  }
  s.fit = Math.min(s.fit, want);
  if (s.scale >= want && s.scale <= want * KEEP) {
    s.want = s.scale;
    return s.scale;
  }
  if (s.want !== want) {
    s.want = want;
    s.since = now();
  }
  if (now() - s.since >= SETTLE) s.scale = want;
  return s.scale;
}

// --- Quality: a low-performance mode for weak phones. ---

export type RoomQuality = "auto" | "high" | "low";
const QUALITY_KEY = "melongeddon-roomfx";
let quality: RoomQuality | null = null;
/** Auto mode watches what the live layers cost: over budget for long enough and it drops to low for the session. */
let autoLow = false;
let liveCost = 0;
let overFrames = 0;

/** "auto" (the default), or forced "high" or "low" (saved; a ?roomfx= on the address wins, for testing). */
export function roomQuality(): RoomQuality {
  if (quality) return quality;
  let q: string | null = null;
  try {
    q = new URLSearchParams(globalThis.location?.search ?? "").get("roomfx") ?? globalThis.localStorage?.getItem(QUALITY_KEY) ?? null;
  } catch {
    q = null;
  }
  quality = q === "high" || q === "low" ? q : "auto";
  return quality;
}

export function setRoomQuality(q: RoomQuality) {
  quality = q;
  autoLow = false;
  try {
    globalThis.localStorage?.setItem(QUALITY_KEY, q);
  } catch {
    /* private mode */
  }
}

function weakDevice() {
  const nav = globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined;
  if (!nav) return false;
  return (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
}

export function lowMode(): boolean {
  const q = roomQuality();
  return q === "low" || (q === "auto" && (autoLow || weakDevice()));
}

/** Auto mode: the live layers over 4 ms for about two seconds of frames means a phone that can't keep up. */
function noteCost(ms: number) {
  liveCost = liveCost * 0.9 + ms * 0.1;
  overFrames = liveCost > 4 ? overFrames + 1 : 0;
  if (overFrames > 120 && roomQuality() === "auto") autoLow = true;
}

function layer(old: HTMLCanvasElement | undefined, world: World, scale: number, f: Frame) {
  const c = old ?? document.createElement("canvas");
  c.width = Math.ceil((world.w + f.l + f.r) * scale);
  c.height = Math.ceil((world.h + f.t + f.b) * scale);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, f.l * scale, f.t * scale);
  ctx.clearRect(-f.l, -f.t, world.w + f.l + f.r, world.h + f.t + f.b);
  return { c, ctx };
}

function blitLayer(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, world: World, f: Frame) {
  ctx.drawImage(img, -f.l, -f.t, world.w + f.l + f.r, world.h + f.t + f.b);
}

function paintFor(world: World, art: Art): RoomPaint {
  const fit = phoneBoard ? scales.get(world)?.fit : undefined;
  return { world, art, t: now(), reduced: Boolean(world.reduced), low: lowMode(), stage: roomScene(world)?.damage?.(world) ?? 0, fit };
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

function ensure(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, art: Art): Cache | null {
  if (typeof document === "undefined") return null;
  const key = cacheKey(world);
  const scale = layerScale(ctx, world);
  const had = caches.get(world);
  const same = had && had.key === key && !artArrived(had.asked, art);
  if (same && had.scale === scale && had.underScale === scale) return had;
  // Only the scale is new: the floor this frame, the rest the next.
  const apart = Boolean(same && phoneBoard);
  if (had && apart && !maySharpen()) return had;
  const asked: Asked = apart ? had!.asked : new Map();
  const p = paintFor(world, noteArt(art, asked));
  const f = scene.frame ?? NO_FRAME;
  let floor = had?.under;
  if (!apart || had!.underScale !== scale) {
    const under = layer(floor, world, scale, f);
    scene.floor(under.ctx, p);
    if (ownsCarpet(world)) scene.runner?.(under.ctx, p);
    floor = under.c;
    if (had && apart) {
      had.underScale = scale;
      return had;
    }
  }
  const over = layer(had?.over, world, scale, f);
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
  const next = { key, asked, scale, underScale: scale, under: floor!, over: over.c };
  caches.set(world, next);
  return next;
}

function withKit(art: Art): Art {
  if (merged?.from !== art) merged = { from: art, all: { ...art, ...kitArt() } };
  return merged.all;
}

/** Layer 1: the floor (in place of the tiled floor). */
export function drawRoomFloor(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  const art = withKit(sprites);
  const cache = ensure(ctx, world, scene, art);
  if (cache) blitLayer(ctx, cache.under, world, scene.frame ?? NO_FRAME);
  else scene.floor(ctx, paintFor(world, art));
}

/** Layers 2 to 5, after the carpet and before its door. */
export function drawRoomStatic(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  const cache = ensure(ctx, world, scene, withKit(sprites));
  if (cache) blitLayer(ctx, cache.over, world, scene.frame ?? NO_FRAME);
}

/** Layers 6 and 7: lights and ambient animation, each frame, under the gameplay. */
export function drawRoomLive(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene, sprites: Art) {
  endSharpen();
  const start = now();
  const p = paintFor(world, withKit(sprites));
  const lights = scene.lights?.(world) ?? [];
  liveLights(ctx, p, lights);
  if (scene.grounding) ground(ctx, world, lights, scene.grounding.shadow);
  if (!p.reduced) {
    scene.ambient?.(ctx, p);
    if (scene.emitters) particles(ctx, p, scene.emitters(world));
  }
  noteCost((now() - start) * 1000);
}

/** Layer 9, after the towers: the room's lamps falling on the towers near them. */
export function drawRoomOnTowers(ctx: CanvasRenderingContext2D, world: World, scene: RoomScene) {
  const k = scene.grounding?.light ?? 0;
  if (!k || lowMode() || !world.towers.length) return;
  const lights = (scene.lights?.(world) ?? []).filter((l) => l.flicker > 0);
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  for (const t of world.towers) {
    let best: RoomLight | null = null;
    let near = 0;
    for (const l of lights) {
      const n = 1 - Math.hypot(l.x - t.x, l.y - t.y) / l.r;
      if (n > near) {
        near = n;
        best = l;
      }
    }
    if (!best) continue;
    // Lit from the lamp's side: the wash sits towards the light.
    const ang = Math.atan2(best.y - t.y, best.x - t.x);
    const gx = t.x + Math.cos(ang) * 8;
    const gy = t.y - 6 + Math.sin(ang) * 6;
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 30);
    g.addColorStop(0, `rgba(${best.color},${(k * near).toFixed(3)})`);
    g.addColorStop(1, `rgba(${best.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(t.x - 32, t.y - 40, 64, 64);
  }
  ctx.restore();
}

/** Each tower's contact shadow: dark right under it, a soft tail cast away from the nearest light. */
function ground(ctx: CanvasRenderingContext2D, world: World, lights: RoomLight[], a: number) {
  for (const t of world.towers) {
    let dx = 0.25;
    let dy = 1;
    let best = 0;
    for (const l of lights) {
      const d = Math.hypot(t.x - l.x, t.y - l.y);
      const n = 1 - d / (l.r * 1.6);
      if (n > best && d > 1) {
        best = n;
        dx = (t.x - l.x) / d;
        dy = (t.y - l.y) / d;
      }
    }
    const len = 6 + best * 10;
    const cx = t.x + dx * len * 0.6;
    const cy = t.y + 13 + Math.max(-0.3, dy) * len * 0.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(dy * 0.45, dx));
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 + len);
    g.addColorStop(0, `rgba(0,0,0,${a.toFixed(3)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.scale(1 + best * 0.6, 0.42);
    ctx.beginPath();
    ctx.arc(0, 0, 22 + len, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --- Particles: per room, each emitter keeps its motes alive, born again where they die. ---

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  seed: number;
}
const motes = new WeakMap<World, { at: number; sets: Mote[][] }>();

function particles(ctx: CanvasRenderingContext2D, p: RoomPaint, emitters: Emitter[]) {
  const rand = Math.random;
  let st = motes.get(p.world);
  if (!st) {
    st = { at: p.t, sets: [] };
    motes.set(p.world, st);
  }
  // Real time, capped so a tab coming back doesn't throw every mote at once.
  const dt = Math.min(0.1, Math.max(0, p.t - st.at));
  st.at = p.t;
  ctx.save();
  emitters.forEach((em, i) => {
    const want = Math.max(1, Math.round(em.count * (p.low ? 0.35 : 1)));
    const set = (st.sets[i] ??= []);
    // Start spread through their lives, so the room doesn't fill in all at once.
    while (set.length < want) set.push({ ...em.spawn(rand), age: rand() * em.life, seed: rand() * 100 });
    set.length = want;
    ctx.globalCompositeOperation = em.blend ?? "lighter";
    ctx.fillStyle = `rgb(${em.color})`;
    for (const m of set) {
      m.age += dt;
      if (m.age >= em.life) Object.assign(m, em.spawn(rand), { age: 0, seed: rand() * 100 });
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const u = m.age / em.life;
      const a = em.a * Math.sin(u * Math.PI);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      const sx = em.sway ? Math.sin(p.t * 0.7 + m.seed) * em.sway : 0;
      ctx.fillRect(m.x + sx, m.y, em.size, em.size);
    }
  });
  ctx.restore();
}

// --- Beyond the walls: the extension bands above and below. ---

/** Bands grow in whole steps (so a resize doesn't repaint them every frame), up to this far. */
const EXT_STEP = 48;
const EXT_MAX = 720;
interface ExtCache {
  key: string;
  asked: Asked;
  t: number;
  b: number;
  scale: number;
  top: HTMLCanvasElement | null;
  bottom: HTMLCanvasElement | null;
}
const extCaches = new WeakMap<World, ExtCache>();

/**
 * The room carried on into the spare canvas above and below the board (`spare`, world px past the frame), for a
 * scene with an extension (or `plain`, for one without: see plainExtension). Each band is painted once into its own canvas (at most 2×: it's background) and only
 * repainted when the room's cache would be or the band grows a step; a frame costs two image draws.
 */
export function drawRoomExtension(ctx: CanvasRenderingContext2D, world: World, sprites: Art, spare: { t: number; b: number }, plain = false) {
  const scene = roomScene(world);
  const extension = scene?.extension ?? (plain ? plainExtension : null);
  if (!extension || typeof document === "undefined") return;
  const step = (v: number) => Math.min(EXT_MAX, Math.max(0, Math.ceil((v - 2) / EXT_STEP) * EXT_STEP));
  const ext = { t: step(spare.t), b: step(spare.b) };
  if (!ext.t && !ext.b) return;
  const art = withKit(sprites);
  let scale = Math.min(lowMode() ? 1 : 2, layerScale(ctx, world));
  const key = cacheKey(world);
  const f = roomFrame(world);
  const x0 = -f.l;
  const w = world.w + f.l + f.r;
  let cache = extCaches.get(world);
  // The bands only ever grow, so pinching in and out (which shrinks the spare space) repaints nothing.
  if (cache) {
    ext.t = Math.max(ext.t, cache.t);
    ext.b = Math.max(ext.b, cache.b);
    if (cache.key === key) scale = Math.max(scale, cache.scale);
  }
  if (!cache || cache.key !== key || cache.t !== ext.t || cache.b !== ext.b || artArrived(cache.asked, art) || (cache.scale !== scale && (!phoneBoard || !scene || maySharpen()))) {
    const asked: Asked = new Map();
    const p = paintFor(world, noteArt(art, asked));
    const paint = (y0: number, h: number, old: HTMLCanvasElement | null | undefined) => {
      if (h <= 0) return null;
      const c = old ?? document.createElement("canvas");
      c.width = Math.ceil(w * scale);
      c.height = Math.ceil(h * scale);
      const g = c.getContext("2d")!;
      g.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
      g.clearRect(x0, y0, w, h);
      g.save();
      g.beginPath();
      g.rect(x0, y0, w, h);
      g.clip();
      extension(g, p, ext);
      g.restore();
      return c;
    };
    cache = { key, asked, t: ext.t, b: ext.b, scale, top: paint(-f.t - ext.t, ext.t, cache?.top), bottom: paint(world.h + f.b, ext.b, cache?.bottom) };
    extCaches.set(world, cache);
  }
  if (cache.top) ctx.drawImage(cache.top, x0, -f.t - ext.t, w, ext.t);
  if (cache.bottom) ctx.drawImage(cache.bottom, x0, world.h + f.b, w, ext.b);
}

/**
 * The band for a room that paints none of its own, on a phone (which shows that space behind its controls): the
 * board set in a plain dark library, with a bookcase wall above, floorboards below and a wooden edge between, so
 * it reads as a room and not as an empty screen.
 */
function plainExtension(ctx: CanvasRenderingContext2D, p: RoomPaint, ext: { t: number; b: number }) {
  const { world } = p;
  const f = roomFrame(world);
  const x0 = -f.l;
  const w = world.w + f.l + f.r;
  const band = (img: HTMLCanvasElement | null, edge: number, h: number, dir: 1 | -1) => {
    if (!img || h <= 0) return;
    const y = dir > 0 ? edge : edge - h;
    // Rows start at the board's edge, so a shelf always sits right on the wall's foot.
    for (let x = x0; x < x0 + w; x += img.width)
      for (let i = 0; i * img.height < h; i++) ctx.drawImage(img, x, dir > 0 ? edge + i * img.height : edge - (i + 1) * img.height);
    const g = ctx.createLinearGradient(0, edge, 0, edge + dir * 420);
    g.addColorStop(0, "rgba(12,8,11,0.25)");
    g.addColorStop(1, "rgba(12,8,11,0.86)");
    ctx.fillStyle = g;
    ctx.fillRect(x0, y, w, h);
    ctx.fillStyle = "#3b2822";
    ctx.fillRect(x0, dir > 0 ? edge : edge - 9, w, 9);
    ctx.fillStyle = "rgba(198,161,90,0.38)";
    ctx.fillRect(x0, dir > 0 ? edge : edge - 2, w, 2);
  };
  band(texture("plain-shelves", 288, 192, plainShelves), -f.t, ext.t, -1);
  band(texture("plain-boards", 288, 192, plainBoards), world.h + f.b, ext.b, 1);
}

function plainShelves(ctx: CanvasRenderingContext2D) {
  const rand = rng(71);
  ctx.fillStyle = "#120c10";
  ctx.fillRect(0, 0, 288, 192);
  const spines = ["#3a1f26", "#2a2f3a", "#33291c", "#24332c", "#3d2a1e", "#2c2030"];
  for (let row = 0; row < 3; row++) {
    const foot = row * 64 + 58;
    for (let x = 6; x < 280; ) {
      const bw = 6 + rand() * 8;
      if (x + bw > 282) break;
      // A gap here and there, as on a shelf in use.
      if (rand() < 0.09) {
        x += bw * 2;
        continue;
      }
      const bh = 34 + rand() * 14;
      ctx.fillStyle = spines[Math.floor(rand() * spines.length)];
      ctx.fillRect(x, foot - bh, bw - 1, bh);
      ctx.fillStyle = "rgba(198,161,90,0.22)";
      ctx.fillRect(x + 1, foot - bh + 7, bw - 3, 1.5);
      x += bw;
    }
    ctx.fillStyle = "#2f1f1b";
    ctx.fillRect(0, foot, 288, 6);
    ctx.fillStyle = "rgba(255,220,170,0.08)";
    ctx.fillRect(0, foot, 288, 1);
  }
  ctx.fillStyle = "#2f1f1b";
  ctx.fillRect(0, 0, 5, 192);
  ctx.fillRect(283, 0, 5, 192);
}

function plainBoards(ctx: CanvasRenderingContext2D) {
  const rand = rng(72);
  for (let row = 0; row < 8; row++) {
    let x = -rand() * 90;
    while (x < 288) {
      const len = 90 + rand() * 80;
      const v = 30 + rand() * 9;
      ctx.fillStyle = `rgb(${v + 8},${v - 6},${v - 6})`;
      ctx.fillRect(x, row * 24, len - 1, 23);
      ctx.fillStyle = "rgba(255,220,170,0.03)";
      ctx.fillRect(x, row * 24, len - 1, 1);
      x += len;
    }
  }
}

/** A pattern painted once in code (a carpet weave, a placeholder texture), kept by name. */
const textures = new Map<string, HTMLCanvasElement>();
export function texture(name: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  let c = textures.get(name);
  if (!c) {
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d")!);
    textures.set(name, c);
  }
  return c;
}

function liveLights(ctx: CanvasRenderingContext2D, p: RoomPaint, lights: RoomLight[]) {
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
export function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, seed: number, wobble = 0.22, append = false) {
  const rand = rng(seed);
  const n = 22;
  const k = [rand() * 6, rand() * 6, rand() * 6];
  if (!append) ctx.beginPath();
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
