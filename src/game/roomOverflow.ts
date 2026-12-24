/**
 * The Overflow as a room (drawRoom.ts): a returns room on the library's lower floor after the pipes gave way.
 * Wet old floorboards under standing water, a damp crimson runner as the one dry way through, panelled walls
 * with moonlit windows and recessed shelves, a failing brass drainage pump against the back wall, candles and
 * lanterns in the dark.
 *
 * Every painted piece has a named slot (docs/art/OVERFLOW_PROMPTS.md). A slot draws its painting once the file
 * is listed in DELIVERED, and a code placeholder until then.
 */
import { CARPET_DYE, CELL, type World } from "./engine";
import { addArt, blob, fitImage, ready, registerScene, rng, roundRect, texture, type Art, type Emitter, type Frame, type RoomLight, type RoomPaint } from "./drawRoom.ts";
import { bracketLantern, doorHalo, doorStep, doorwayLight, gatePiers, litDoor } from "./roomDoors.ts";
import { bookStack, bookcase, brokenChair, bucket, contactShadow, crate, grate, loosePage, lyingBook, openBook, paintedProp, toppledCase } from "./roomProps.ts";
import { BRASS, bookcaseBay, castShadow, freestandingCase, walnut, type Dir } from "./roomLibrary.ts";

const C = CELL;

/**
 * Painted files that exist in public/sprites/overflow/ (name without .webp). Add a name here when its file lands;
 * names not listed are never requested and draw their placeholder.
 */
// Painted but held back (each keeps its code placeholder until it's redone; see ART_SLOTS.md in the notes):
//   (alcove: repainted December 24 and switched on below)
//   entry-arch: repainted December 24 as a real doorway, but at 24 px wide it reads less clearly than the drawn
//     way in with its lit piers, so it stays off;
//   book-floating-1 to 3 and pages: painted at an angle, so flat on the floor they read as gold pickups.
const DELIVERED: string[] = [
  "floor-1", "pump", "pump-flywheel", "wall-back", "wall-side", "window", "pillar", "ledge-front",
  // Cut from the owner's asset sheets of December 22; the floors are re-laid from painted boards, toned to floor-1.
  "floor-2", "floor-3", "floor-4",
  "bookcase-soaked", "bookcase-collapsed", "desk-returns", "chair-broken", "bucket", "crate", "candles",
  "books-soaked-1", "books-soaked-2", "books-soaked-3", "grate",
  // Painted water from the owner, December 24, colour taken down by a fifth at Astra's request: the game still adds its own reflections over them.
  "puddle-1", "puddle-2", "puddle-3", "puddle-4",
  // Repainted by the owner, December 24 (trial): one picture each, cut from magenta; the runner made to repeat.
  "runner", "alcove",
  // Lydia's candidate, December 24 (trial, not approved).
  "book-floating-1",
];
addArt(Object.fromEntries(DELIVERED.map((n) => [`ovf:${n}`, `sprites/overflow/${n}.webp`])));
/** A painted slot's image, if delivered and loaded. */
const slot = (art: Art, name: string) => (ready(art[`ovf:${name}`]) ? art[`ovf:${name}`] : undefined);

/** The walls round the board: a back wall we see the face of, side wall tops, and a low front ledge. */
const FRAME: Frame = { l: 18, t: 50, r: 18, b: 14 };

/** Standing water: clusters of lobes, long along the boards. Centre in tiles, size in px. */
const PUDDLES: Array<{ c: number; r: number; w: number; h: number; seed: number }> = [
  { c: 5.7, r: 2.9, w: 120, h: 62, seed: 3 },
  { c: 9.2, r: 2.6, w: 140, h: 58, seed: 7 },
  { c: 1.2, r: 4.9, w: 80, h: 46, seed: 11 },
  { c: 13.6, r: 7.4, w: 160, h: 74, seed: 13 },
  { c: 4.9, r: 7.15, w: 104, h: 44, seed: 17 },
  { c: 9.3, r: 6.45, w: 68, h: 36, seed: 19 },
  { c: 15.0, r: 2.5, w: 60, h: 40, seed: 23 },
  { c: 2.4, r: 9.55, w: 130, h: 26, seed: 29 },
  // Water running in under the door, either side of the carpet.
  { c: 0.45, r: 1.8, w: 46, h: 20, seed: 53 },
  { c: 0.5, r: 3.2, w: 52, h: 22, seed: 59 },
  // Under the pump's burst outlet.
  { c: 11.05, r: 1.2, w: 92, h: 30, seed: 61 },
];
/** Water that spreads in as the night goes on: each appears at its damage stage. */
const LATER_PUDDLES: Array<(typeof PUDDLES)[number] & { stage: number }> = [
  { c: 8.3, r: 4.3, w: 96, h: 40, seed: 31, stage: 1 },
  { c: 6.0, r: 9.35, w: 104, h: 36, seed: 37, stage: 2 },
  { c: 5.2, r: 1.25, w: 70, h: 34, seed: 41, stage: 2 },
  { c: 14.6, r: 6.3, w: 84, h: 44, seed: 43, stage: 3 },
  { c: 2.6, r: 6.9, w: 74, h: 34, seed: 47, stage: 3 },
];
/** The top damage stage. */
const STAGES = 3;

/**
 * How far the flooding has got: 0 on the first wave, STAGES by the last. A light touch, all in the background:
 * more and wider puddles, wetter carpet, a higher tide mark on the walls, one more leak.
 */
function damageStage(world: World) {
  const n = Math.max(2, world.hud.waveCount || 2);
  const w = Math.min(n, Math.max(1, world.hud.wave || 1));
  return Math.min(STAGES, Math.floor(((w - 1) / (n - 1)) * (STAGES + 0.999)));
}

/**
 * The puddles at this stage, each a little wider as the water rises. `base` is the puddle as first painted: its pictures
 * are painted once a night and drawn a little larger, so a rise repaints only the puddles that are new.
 */
function puddlesAt(stage: number) {
  const grow = 1 + stage * 0.05;
  return [...PUDDLES, ...LATER_PUDDLES.filter((q) => q.stage <= stage)].map((q) => ({ ...q, w: q.w * grow, h: q.h * grow, base: q as (typeof PUDDLES)[number] }));
}

/** Back wall layout (x in px): windows, recessed shelves, lanterns; the pump stands at tiles 8 to 10. */
const WINDOWS = [104, 628];
const ALCOVES = [246, 718];
const LANTERNS = [332, 566];
/** Moonlight falls from the windows down and to the right at this slope (x per y). */
const MOON_SLOPE = 0.32;
const PIPE_Y = -9;

/** Where water falls: from the wall pipe or the ceiling at y0 to y1; into a bucket makes small rings. */
const LEAKS: Array<{ x: number; y0: number; y1: number; period: number; phase: number; small?: boolean }> = [
  { x: 3.5 * C, y0: PIPE_Y + 3, y1: 1.62 * C - 6, period: 2.3, phase: 0, small: true },
  { x: 5.45 * C, y0: PIPE_Y + 3, y1: 2.8 * C, period: 3.1, phase: 1.2 },
  { x: 13.9 * C, y0: 6.3 * C, y1: 7.3 * C, period: 3.7, phase: 2.1 },
  { x: 4.6 * C, y0: 6.4 * C, y1: 7.1 * C, period: 4.3, phase: 3.0 },
  { x: 11.9 * C, y0: 1.7 * C, y1: 2.55 * C, period: 5.1, phase: 0.7 },
];

/** The pump: its flywheel, its leaking joint and steam valve (px). */
const PUMP = { x0: 8 * C, x1: 11 * C, wheel: { x: 8.48 * C, y: 0.42 * C, r: 17 }, joint: { x: 10.55 * C, y: 0.35 * C }, mouth: { x: 10.72 * C, y: 0.42 * C, fall: 1.12 * C }, valve: { x: 9.5 * C, y: -0.55 * C } };

/** The candles' three flames (px), as the painting has them. */
const FLAMES = [
  { x: 3.24 * C, y: 8.36 * C, r: 11 },
  { x: 3.52 * C, y: 8.07 * C, r: 14 },
  { x: 3.77 * C, y: 8.38 * C, r: 10 },
];

function lightsFor(world: World): RoomLight[] {
  void world;
  return [
    // The banker's lamp on the returns desk.
    { x: 13.62 * C, y: 1.15 * C, r: 150, color: "255,196,120", a: 0.3, flicker: 0.25 },
    // The candles by the collapsed shelf.
    { x: 3.52 * C, y: 8.2 * C, r: 140, color: "255,176,96", a: 0.36, flicker: 1 },
    // The wall lanterns either side of the pump.
    ...LANTERNS.map((x) => ({ x, y: 0.15 * C, r: 125, color: "255,188,110", a: 0.26, flicker: 0.7 })),
  ];
}

/** The cold lamp in the corridor, through the way in. It never flickers, so it's painted into the cached layers. */
const ENTRY_LIGHT: RoomLight = { x: -10, y: 2.5 * C, r: 125, color: "170,196,236", a: 0.38, flicker: 0 };
/** Every light, for the cached layers: reflections, wet sheen and the furniture's shadows. */
const allLights = (world: World) => [...lightsFor(world), ENTRY_LIGHT];

/** The floor patch each window's moonlight lands on. */
function moonPatches() {
  return WINDOWS.map((x, i) => {
    const y = i === 0 ? 4.1 * C : 6.6 * C;
    return { wx: x, x: x + y * MOON_SLOPE, y, w: 54, h: 40 };
  });
}

// --- 1. Floor ---

function floor(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  ctx.fillStyle = "#120d0c";
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  const tiles = [1, 2, 3, 4].map((i) => slot(art, `floor-${i}`)).filter((x): x is HTMLImageElement => Boolean(x));
  if (tiles.length) paintedFloor(ctx, W, H, tiles);
  else if (ready(art.floorOverflow)) relaidFloor(ctx, W, H, art.floorOverflow);
  else codeBoards(ctx, W, H);
  // Damp all over, colder and darker.
  ctx.fillStyle = "rgba(16,12,14,0.18)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(14,24,40,0.16)";
  ctx.fillRect(0, 0, W, H);
  wetBoards(ctx, W, H, allLights(world));
  wetSheen(ctx, W, H, allLights(world));
  puddles(ctx, p);
  dripRings(ctx, p.stage);
  floorDecals(ctx, art);
}

/**
 * Boards that stayed wetter than their neighbours: long glints lying along single boards, cold from the windows and
 * warm near a lamp. They follow the boards (a quarter of a floor tile each), so the wet reads as the wood's own.
 */
function wetBoards(ctx: CanvasRenderingContext2D, W: number, H: number, lights: RoomLight[]) {
  const rand = rng(6161);
  const board = C / 2;
  ctx.save();
  for (let y = 0; y < H; y += board)
    for (let x = -rand() * 120; x < W; ) {
      const len = 40 + rand() * 120;
      const wet = rand();
      const at = y + board * (0.25 + rand() * 0.5);
      const thin = 1.1 + rand() * 2.6;
      if (wet > 0.42) {
        const cx = x + len / 2;
        // Soaked dark first: the glint sits on it.
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = `rgba(4,7,14,${(wet * 0.16).toFixed(3)})`;
        ctx.fillRect(x, y + 1, len, board - 2);
        let color = "128,158,214";
        let a = 0.09 + (wet - 0.42) * 0.22;
        for (const l of lights) {
          const n = 1 - Math.hypot(l.x - cx, l.y - at) / (l.r * 1.1);
          if (n > 0.1) {
            color = l.color;
            a += n * 0.08;
          }
        }
        ctx.globalCompositeOperation = "screen";
        ctx.save();
        ctx.translate(cx, at);
        ctx.scale(len / 2, thin);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(${color},${a.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${color},${(a * 0.45).toFixed(3)})`);
        g.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      x += len;
    }
  ctx.restore();
}

/**
 * The boards are wet all over, not only in the puddles: a cold gloss from the sky, each window mirrored down the
 * floor as a long broken column of pale light, and every lamp's glint smeared along the boards.
 */
function wetSheen(ctx: CanvasRenderingContext2D, W: number, H: number, lights: RoomLight[]) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "rgba(74,94,136,0.12)");
  sky.addColorStop(0.5, "rgba(52,66,100,0.06)");
  sky.addColorStop(1, "rgba(40,52,84,0.03)");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (const wx of WINDOWS) windowInWater(ctx, wx, 2, 34, H * 0.36, 0.3);
  for (const l of lights) {
    const cy = Math.max(10, l.y + 20);
    ctx.save();
    ctx.translate(l.x, cy);
    ctx.scale(1.9, 0.55);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, l.r * 0.5);
    g.addColorStop(0, `rgba(${l.color},0.17)`);
    g.addColorStop(1, `rgba(${l.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-l.r, -l.r, l.r * 2, l.r * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Where each drip lands: faint rings left on the water (the live ones spread from them; still with reduced motion). */
function dripRings(ctx: CanvasRenderingContext2D, stage: number) {
  ctx.save();
  ctx.lineWidth = 0.8;
  for (const lk of stage >= 2 ? [...LEAKS, ...LATER_LEAKS] : LEAKS)
    for (const [r, a] of [
      [4, 0.2],
      [8.5, 0.13],
      [13, 0.07],
    ] as const) {
      const rr = lk.small ? r * 0.55 : r;
      ctx.strokeStyle = `rgba(196,220,240,${a})`;
      ctx.beginPath();
      ctx.ellipse(lk.x, lk.y1, rr, rr * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(0,0,0,${a * 0.8})`;
      ctx.beginPath();
      ctx.ellipse(lk.x, lk.y1 + 0.8, rr, rr * 0.42, 0, 0, Math.PI);
      ctx.stroke();
    }
  ctx.restore();
}

/**
 * Painted floor tiles (2 × 2 tiles each). Every tile has four boards at the same heights, so besides picking a
 * variant each block can be mirrored either way and rolled down by whole boards (a quarter of the tile) without
 * breaking a seam: sixteen layouts from one painting, so even a single tile doesn't read as a grid. Each board
 * then gets its own slight tone, as old boards do.
 */
function paintedFloor(ctx: CanvasRenderingContext2D, W: number, H: number, tiles: HTMLImageElement[]) {
  const rand = rng(77);
  const S = 2 * C;
  const board = S / 4;
  for (let y = 0; y < H; y += S)
    for (let x = 0; x < W; x += S) {
      const img = tiles[Math.floor(rand() * tiles.length)];
      const fx = rand() < 0.5 ? -1 : 1;
      const fy = rand() < 0.5 ? -1 : 1;
      const roll = Math.floor(rand() * 4) * board;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, S, S);
      ctx.clip();
      ctx.translate(x + S / 2, y + S / 2);
      ctx.scale(fx, fy);
      ctx.drawImage(img, -S / 2, -S / 2 - roll, S, S);
      if (roll) ctx.drawImage(img, -S / 2, S / 2 - roll, S, S);
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const v = rand();
        ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${(v * 0.2).toFixed(3)})` : `rgba(255,214,170,${((v - 0.5) * 0.05).toFixed(3)})`;
        ctx.fillRect(x, y + i * board, S, board);
      }
    }
}

/**
 * The room's original wet-floor painting, laid at half size (boards about half a tile wide, not a tile) in
 * blocks, each cut from a different place and some mirrored, with board joints drawn where blocks meet: the
 * gloss and reflections of the painting without its one big repeat.
 */
function relaidFloor(ctx: CanvasRenderingContext2D, W: number, H: number, img: HTMLImageElement) {
  const pattern = ctx.createPattern(img, "repeat");
  if (!pattern) return codeBoards(ctx, W, H);
  const rand = rng(1701);
  const k = 0.5;
  const size = img.naturalWidth * k;
  // The painting has eight rows of boards; each row on the floor is cut from a random row and place in it.
  const row = size / 8;
  for (let y = 0; y < H; y += row) {
    let x = -rand() * 3 * C;
    while (x < W) {
      const w = (2 + rand() * 3) * C;
      const flip = rand() < 0.3;
      const ox = rand() * size;
      const oy = Math.floor(rand() * 8) * row;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, row);
      ctx.clip();
      pattern.setTransform(new DOMMatrix().translate(flip ? x + w + ox : x - ox, y - oy).scale(flip ? -k : k, k));
      ctx.fillStyle = pattern;
      ctx.fillRect(x, y, w, row);
      // Each board its own shade, so cut pieces don't line up into blocks.
      ctx.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${(rand() * 0.22).toFixed(3)})` : `rgba(255,220,180,${(rand() * 0.05).toFixed(3)})`;
      ctx.fillRect(x, y, w, row);
      ctx.restore();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(x + w - 0.6, y, 1.2, row);
      x += w;
    }
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.fillRect(0, y - 0.5, W, 1);
  }
}

/** Code boards, while no painting has loaded. */
function codeBoards(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const rand = rng(1701);
  const bh = 12;
  for (let y = 0; y < H; y += bh) {
    let x = -rand() * 90;
    while (x < W) {
      const len = 56 + rand() * 110;
      ctx.fillStyle = `hsl(${(18 + rand() * 12).toFixed(1)},${(26 + rand() * 12).toFixed(1)}%,${(12 + rand() * 7).toFixed(1)}%)`;
      ctx.fillRect(x + 0.5, y + 0.5, len - 1, bh - 1);
      x += len;
    }
  }
}

/** One puddle's outline: three to five lobes, long along the boards, joined into one shape. */
function puddlePath(ctx: CanvasRenderingContext2D, pd: (typeof PUDDLES)[number], k = 1) {
  const rand = rng(pd.seed * 7 + 1);
  const x = pd.c * C;
  const y = pd.r * C;
  const n = 3 + Math.floor(rand() * 3);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const lx = x + (rand() - 0.5) * pd.w * 0.55;
    const ly = y + (rand() - 0.5) * pd.h * 0.45;
    const rx = pd.w * (0.22 + rand() * 0.2) * k;
    const ry = pd.h * (0.2 + rand() * 0.18) * k;
    blob(ctx, lx, ly, rx, ry, pd.seed * 13 + i, 0.32, true);
  }
}

let small: HTMLCanvasElement | null = null;

/**
 * Draws something soft-edged: painted on a small canvas, then scaled up over `g` (whole canvas, its own blend mode).
 * `px` is about a gaussian blur of that many of g's pixels. Canvas filters would do the same, but Safari, so every
 * iPhone, hasn't got them; this looks alike everywhere. One spare canvas is reused for all of it.
 */
function softly(g: CanvasRenderingContext2D, px: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  // Antialiasing down and smoothing up together spread an edge by half a small pixel.
  const k = 1 / (px * 2);
  small ??= document.createElement("canvas");
  small.width = Math.ceil(g.canvas.width * k) + 1;
  small.height = Math.ceil(g.canvas.height * k) + 1;
  const c = small.getContext("2d")!;
  const m = g.getTransform();
  c.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
  paint(c);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, small.width / k, small.height / k);
  g.restore();
}

/** A canvas to compose something on once, while a cached layer or texture is painted. Never per frame. */
function scratch(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  paint(c.getContext("2d")!);
  return c;
}

/**
 * One code puddle, composed once on its own canvas so its lobes read as one sheet of water lying on the boards:
 * damp wood round it, then the water with the sky in it (paler at the far side, clear enough near us to show the
 * boards), long flat bands of reflected light, and a thin lit lip all round its edge, brightest on the far side.
 */
function puddleWater(pd: (typeof PUDDLES)[number]) {
  const S = 2;
  const W = pd.w * 2.2;
  const H = pd.h * 2.4;
  return texture(`ovf:water-${pd.seed}`, Math.ceil(W * S), Math.ceil(H * S), (g) => {
    const x = pd.c * C;
    const y = pd.r * C;
    const place = (c: CanvasRenderingContext2D) => {
      c.scale(S, S);
      c.translate(W / 2 - x, H / 2 - y);
    };
    place(g);
    const rand = rng(pd.seed * 31 + 5);
    const outline = (c: CanvasRenderingContext2D, stray = false) => {
      puddlePath(c, pd);
      c.fill();
      if (!stray) return;
      // Stray drops off its edge, so the outline is broken.
      const drops = rng(pd.seed * 17 + 3);
      for (let i = 0; i < 4; i++) {
        const ang = drops() * Math.PI * 2;
        blob(c, x + Math.cos(ang) * pd.w * (0.48 + drops() * 0.12), y + Math.sin(ang) * pd.h * (0.46 + drops() * 0.12), 1.6 + drops() * 4, 1 + drops() * 1.8, pd.seed * 7 + i, 0.3);
        c.fill();
      }
    };
    // Damp boards round it, feathered out.
    softly(g, 9, (c) => {
      c.fillStyle = "rgba(3,5,10,0.42)";
      puddlePath(c, pd, 1.22);
      c.fill();
    });
    // The water itself, cut to the outline.
    const sheet = scratch(g.canvas.width, g.canvas.height, (c) => {
      place(c);
      const sky = c.createLinearGradient(0, y - pd.h * 0.5, 0, y + pd.h * 0.5);
      sky.addColorStop(0, "rgba(78,96,128,0.56)");
      sky.addColorStop(0.45, "rgba(34,47,72,0.5)");
      sky.addColorStop(1, "rgba(12,19,33,0.46)");
      c.fillStyle = sky;
      c.fillRect(x - W, y - H, W * 2, H * 2);
      // Flat bands of paler sky, thin and long as reflections lie on still water.
      for (let i = 0; i < 9; i++) {
        const t = rand();
        c.fillStyle = `rgba(150,180,228,${(0.05 + (1 - t) * 0.09).toFixed(3)})`;
        c.beginPath();
        c.ellipse(x + (rand() - 0.5) * pd.w * 0.8, y + (t - 0.5) * pd.h * 0.8, pd.w * (0.12 + rand() * 0.2), 0.7 + rand() * 1.5, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = "destination-in";
      softly(c, 1.6, (m) => {
        m.fillStyle = "#000";
        outline(m, true);
      });
    });
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(sheet, 0, 0);
    // The lip: the outline less itself moved a little leaves a crescent. Lit on the far side, fainter on ours.
    for (const [dy, color, a] of [
      [1.1, "190,208,236", 0.4],
      [-0.9, "150,170,206", 0.16],
    ] as const) {
      const lip = scratch(g.canvas.width, g.canvas.height, (c) => {
        place(c);
        c.fillStyle = `rgb(${color})`;
        outline(c);
        c.globalCompositeOperation = "destination-out";
        c.translate(0, dy);
        outline(c);
        // Broken here and there, where the water thins out over the wood instead of standing at an edge.
        for (let i = 0; i < 5; i++) {
          const gx = x + (rand() - 0.5) * pd.w * 1.1;
          const gap = c.createRadialGradient(gx, 0, 0, gx, 0, pd.w * (0.07 + rand() * 0.1));
          gap.addColorStop(0, "rgba(0,0,0,0.95)");
          gap.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = gap;
          c.save();
          c.translate(0, y);
          c.scale(1, 8);
          c.fillRect(gx - pd.w, -pd.h, pd.w * 2, pd.h * 2);
          c.restore();
        }
      });
      g.globalAlpha = a;
      g.drawImage(lip, 0, 0);
    }
    g.restore();
  });
}

/**
 * A window seen in the water: its two pale panes upside down, arched at the foot, crossed by the odd dark ripple and
 * fading as they come towards us. Painted small on its own canvas, so it softens as it's scaled up over the water.
 */
function windowInWater(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number) {
  const S = 0.55;
  const pad = 6;
  const img = texture(`ovf:window-${w}-${h.toFixed(1)}`, Math.ceil((w + pad * 2) * S), Math.ceil(h * S), (g) => {
    g.scale(S, S);
    g.translate(w / 2 + pad, 0);
    for (let yy = 0; yy < h; yy += 1 / S) {
      const t = yy / h;
      const half = (w / 2) * (t < 0.55 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)));
      if (half < 1.5) continue;
      const sway = Math.sin(yy * 0.21) * 0.9 * t;
      const cut = 0.86 + 0.14 * Math.sin(yy * 0.8 + Math.sin(yy * 0.23) * 2);
      const v = (1 - t) ** 1.3 * cut;
      g.fillStyle = `rgba(172,198,246,${v.toFixed(3)})`;
      g.fillRect(-half + sway, yy, half * 2, 1 / S);
      // The bar down its middle.
      g.clearRect(-1 + sway, yy, 2, 1 / S);
    }
  });
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.drawImage(img, x - w / 2 - pad, y, img.width / S, img.height / S);
  ctx.restore();
}

function puddles(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const lights = allLights(world);
  const moons = moonPatches();
  const decals = [1, 2, 3, 4].map((i) => slot(art, `puddle-${i}`)).filter((x): x is HTMLImageElement => Boolean(x));
  puddlesAt(p.stage).forEach((pd, i) => {
    const x = pd.c * C;
    const y = pd.r * C;
    if (decals.length) {
      // Painted water; the lamps' reflections are added over it below.
      fitImage(ctx, decals[i % decals.length], x, y, pd.w * 1.15, pd.h * 1.15, i % 2 ? Math.PI : 0);
    } else {
      const water = puddleWater(pd.base);
      if (water) {
        const W = pd.w * 2.2;
        const H = pd.h * 2.4;
        ctx.drawImage(water, x - W / 2, y - H / 2, W, H);
      }
    }
    const shine = puddleShine(pd.base, lights, moons);
    if (shine) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(shine, x - pd.w * 1.1, y - pd.h * 1.2, pd.w * 2.2, pd.h * 2.4);
      ctx.restore();
    }
  });
}

/** What one puddle reflects (windows, moonlight, lamps), faded out by a soft mask of its shape: no hard lit edge. */
function puddleShine(pd: (typeof PUDDLES)[number], lights: RoomLight[], moons: ReturnType<typeof moonPatches>) {
  const S = 2;
  const W = pd.w * 2.2;
  const H = pd.h * 2.4;
  return texture(`ovf:shine-${pd.seed}`, Math.ceil(W * S), Math.ceil(H * S), (g) => {
    const x = pd.c * C;
    const y = pd.r * C;
    g.scale(S, S);
    g.translate(W / 2 - x, H / 2 - y);
    // The windows themselves, where a puddle lies below one; moonlight where a beam lands near it.
    for (const wx of WINDOWS) if (Math.abs(wx - x) < pd.w * 0.55) windowInWater(g, wx, y - pd.h * 0.42, 24, pd.h * 0.8, 0.5);
    for (const m of moons) {
      if (Math.abs(m.x - x) > pd.w * 0.7 + 30 || Math.abs(m.y - y) > pd.h * 0.7 + 30) continue;
      windowInWater(g, Math.max(x - pd.w * 0.3, Math.min(x + pd.w * 0.3, m.x)), y - pd.h * 0.36, 20, pd.h * 0.7, 0.4);
    }
    // Lamps: a soft glow and a rippled streak below each light near enough.
    for (const l of lights) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d > l.r + pd.w / 2) continue;
      const k = 1 - d / (l.r + pd.w / 2);
      const gx = Math.max(x - pd.w * 0.3, Math.min(x + pd.w * 0.3, l.x));
      const gy = Math.max(y - pd.h * 0.25, Math.min(y + pd.h * 0.25, l.y + 16));
      const glow = g.createRadialGradient(gx, gy, 0, gx, gy, pd.w * 0.42);
      glow.addColorStop(0, `rgba(${l.color},${(0.5 * k).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${l.color},0)`);
      g.fillStyle = glow;
      g.fillRect(x - W, y - H, W * 2, H * 2);
      ripplyStreak(g, gx, gy - 8, 9, Math.min(pd.h * 0.85, 34), l.color, Math.min(1, 1.3 * k));
    }
    g.globalCompositeOperation = "destination-in";
    softly(g, Math.min(12, pd.h * 0.2), (c) => {
      c.fillStyle = "#000";
      puddlePath(c, pd, 0.86);
      c.fill();
    });
  });
}

/** A lamp's reflection on rippled water: a column of thin lens-shaped glints, brightest and widest near the top. */
function ripplyStreak(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, a: number) {
  const n = Math.max(4, Math.round(h / 3.2));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    ctx.fillStyle = `rgba(${color},${(a * (1 - t) ** 1.4).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(i * 1.7) * 0.8, y + i * (h / n), (w / 2) * (1 - t * 0.5) * (0.8 + ((i * 37) % 5) / 12), 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** What the water carried in, kept flat and faint, sitting across tile seams: never mistaken for furniture. */
function floorDecals(ctx: CanvasRenderingContext2D, art: Art) {
  const books = [1, 2, 3].map((i) => slot(art, `book-floating-${i}`));
  [
    [5.05, 2.75, -0.35, 5],
    [13.05, 7.55, 0.4, 3],
    [9.75, 2.75, 0.9, 2],
  ].forEach(([c, r, rot, seed], i) => {
    const img = books[i];
    if (img) fitImage(ctx, img, c * C, r * C, 18, 18, rot);
    else {
      ctx.save();
      ctx.globalAlpha = 0.8;
      openBook(ctx, c * C, r * C, rot, seed, 15, true);
      ctx.restore();
    }
  });
  const page = slot(art, "pages");
  STILL_PAGES.forEach(([c, r, rot], i) => {
    if (page) fitImage(ctx, page, c * C, r * C, 12, 12, rot);
    else soakedPage(ctx, c * C, r * C, rot, i);
  });
  const g = slot(art, "grate");
  for (const [x, y] of [
    [6 * C, 3 * C],
    [13.5 * C, 8 * C],
  ]) {
    contactShadow(ctx, x, y + 1, 18, 11, 0.6);
    if (g) fitImage(ctx, g, x, y, 28, 20);
    else {
      ctx.save();
      ctx.globalAlpha = 0.75;
      grate(ctx, x, y, 24, 15);
      ctx.restore();
    }
  }
}

/** Pages stuck to the wet boards: column, row, turn. */
const STILL_PAGES: Array<[number, number, number]> = [
  [1.0, 4.45, 0.4],
  [12.55, 6.0, 1.1],
  [6.55, 1.55, -0.2],
  [10.05, 3.5, 0.6],
  [2.5, 7.05, 2.2],
];

/** A page gone soft with water: its corners lifted unevenly, the ink run to grey lines, thin enough to show the boards. */
function soakedPage(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, seed: number) {
  const rand = rng(seed * 53 + 11);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, 0.8);
  const at = (px: number, py: number) => [px + (rand() - 0.5) * 2.4, py + (rand() - 0.5) * 2.4] as const;
  const q = [at(-4.6, -6), at(4.6, -6), at(4.6, 6), at(-4.6, 6)];
  const sheet = (dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(q[0][0] + dx, q[0][1] + dy);
    for (let i = 1; i <= 4; i++) {
      const [ax, ay] = q[i - 1];
      const [bx, by] = q[i % 4];
      ctx.quadraticCurveTo((ax + bx) / 2 + (i % 2 ? 0 : 1.1) + dx, (ay + by) / 2 + (i % 2 ? 1.1 : 0) + dy, bx + dx, by + dy);
    }
    ctx.fill();
  };
  ctx.fillStyle = "rgba(2,3,8,0.4)";
  sheet(0.8, 1.6);
  ctx.fillStyle = "rgba(150,144,128,0.62)";
  sheet(0, 0);
  ctx.fillStyle = "rgba(30,34,48,0.34)";
  for (let i = 0; i < 5; i++) ctx.fillRect(-3.2, -4 + i * 1.8, 4 + rand() * 2.4, 0.6);
  ctx.restore();
}

// --- The runner: one continuous carpet with mitred turns (in place of the square tiles). ---

type Pt = { x: number; y: number };

/** The route's centre line, run back into the doorway and on to the far edge of the end tile. */
function runnerLine(world: World): Pt[] | null {
  const pts = world.points.map((q) => ({ x: q.x, y: q.y }));
  if (pts.length < 2) return null;
  const dir = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  const d0 = dir(pts[1], pts[0]);
  const back = C * 1.5 + FRAME.l;
  pts[0] = { x: pts[0].x + d0.x * back, y: pts[0].y + d0.y * back };
  const n = pts.length;
  const d1 = dir(pts[n - 2], pts[n - 1]);
  pts[n - 1] = { x: pts[n - 1].x + (d1.x * C) / 2, y: pts[n - 1].y + (d1.y * C) / 2 };
  return pts;
}

/** The line offset sideways by `off` px, with mitred corners (the route only turns at right angles). */
function offsetLine(pts: Pt[], off: number): Pt[] {
  const norm = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  };
  return pts.map((q, i) => {
    const a = i > 0 ? norm(pts[i - 1], q) : null;
    const b = i < pts.length - 1 ? norm(q, pts[i + 1]) : null;
    if (a && b) return { x: q.x + (a.x + b.x) * off, y: q.y + (a.y + b.y) * off };
    const m = (a ?? b)!;
    return { x: q.x + m.x * off, y: q.y + m.y * off };
  });
}

function strokeLine(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.stroke();
}

function runner(ctx: CanvasRenderingContext2D, p: RoomPaint): boolean {
  const { world, art } = p;
  const pts = runnerLine(world);
  if (!pts) return false;
  const L = offsetLine(pts, C / 2);
  const R = offsetLine(pts, -C / 2);
  const outline = () => {
    ctx.beginPath();
    L.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i].x, R[i].y);
    ctx.closePath();
  };
  // A shadow under its edges, so it lies on the floor.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#3a1418";
  outline();
  ctx.fill();
  ctx.restore();
  // Each straight run, its weave running along it, cut on the diagonal where it meets the next.
  // The painted runner if it's in; until then the embroidered one painted in code (never the plain shared weave).
  const straight = slot(art, "runner") ?? embroideredRunner();
  const pattern = straight ? ctx.createPattern(straight, "repeat") : null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const along = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(L[i].x, L[i].y);
    ctx.lineTo(L[i + 1].x, L[i + 1].y);
    ctx.lineTo(R[i + 1].x, R[i + 1].y);
    ctx.lineTo(R[i].x, R[i].y);
    ctx.closePath();
    ctx.clip();
    if (pattern && straight) {
      // One tile wide, its length along the run.
      const k = C / (straight instanceof HTMLImageElement ? straight.naturalHeight : straight.height);
      pattern.setTransform(new DOMMatrix().translate(a.x, a.y).rotate((along * 180) / Math.PI).translate(0, -C / 2).scale(k));
      ctx.fillStyle = pattern;
    } else ctx.fillStyle = "#7a2a32";
    ctx.fillRect(-FRAME.l - C * 2, -FRAME.t, world.w + C * 4, world.h + FRAME.t + FRAME.b);
    ctx.restore();
  }
  // The weave turns at each corner along a sewn diagonal seam.
  ctx.strokeStyle = "rgba(20,6,8,0.55)";
  ctx.lineWidth = 1.2;
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(L[i].x, L[i].y);
    ctx.lineTo(R[i].x, R[i].y);
    ctx.stroke();
  }
  // The player's carpet colour (a Bindery cosmetic) dyes it as it does the tiles.
  const chosen = world.hud.cosmetics?.carpet ?? "crimson";
  const dye = CARPET_DYE[chosen];
  if (dye) {
    ctx.save();
    outline();
    ctx.clip();
    ctx.globalCompositeOperation = chosen === "black" ? "color" : "hue";
    ctx.fillStyle = dye;
    ctx.fillRect(-FRAME.l - C * 2, -FRAME.t, world.w + C * 4, world.h + FRAME.t + FRAME.b);
    if (chosen === "black") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(90,90,100,1)";
      ctx.fillRect(-FRAME.l - C * 2, -FRAME.t, world.w + C * 4, world.h + FRAME.t + FRAME.b);
    }
    ctx.restore();
  }
  // Gold edging, unbroken from the doorway to the door: the line the eye follows.
  ctx.lineJoin = "miter";
  ctx.strokeStyle = "rgba(230,195,106,0.88)";
  ctx.lineWidth = 2;
  strokeLine(ctx, offsetLine(pts, C / 2 - 1.5));
  strokeLine(ctx, offsetLine(pts, -C / 2 + 1.5));
  ctx.strokeStyle = "rgba(230,195,106,0.38)";
  ctx.lineWidth = 1;
  strokeLine(ctx, offsetLine(pts, C / 2 - 5.5));
  strokeLine(ctx, offsetLine(pts, -C / 2 + 5.5));
  return true;
}

/**
 * The runner's placeholder, painted once: an old crimson runner, its pile worn pale down the middle where feet
 * go, a dull gold lozenge pattern in the field and embroidered borders (a stitched vine of slanted gold stitches
 * and knots on a dark band) inside the gold edging. One tile across (y) by four along (x), tiling along x;
 * drawn at 2× so the 3× cache stays sharp. The water marks go on top in the carpet layer.
 */
function embroideredRunner(): HTMLCanvasElement | null {
  const L = 4 * C;
  return texture("ovf:runner-code", L * 2, C * 2, (g) => {
    g.scale(2, 2);
    const rand = rng(2718);
    g.fillStyle = "#6a1a24";
    g.fillRect(0, 0, L, C);
    // Pile: short strokes along the run, darker and lighter, drawn twice across the wrap so it tiles.
    for (let i = 0; i < 1400; i++) {
      const x = rand() * L;
      const y = rand() * C;
      const len = 1.5 + rand() * 3;
      g.fillStyle = rand() < 0.6 ? `rgba(30,4,10,${(0.1 + rand() * 0.18).toFixed(3)})` : `rgba(190,80,90,${(0.05 + rand() * 0.1).toFixed(3)})`;
      for (const dx of [0, -L]) g.fillRect(x + dx, y, len, 0.8);
    }
    // Worn down the middle: paler, flatter pile.
    const wear = g.createLinearGradient(0, 0, 0, C);
    wear.addColorStop(0.2, "rgba(220,150,140,0)");
    wear.addColorStop(0.5, "rgba(220,150,140,0.1)");
    wear.addColorStop(0.8, "rgba(220,150,140,0)");
    g.fillStyle = wear;
    g.fillRect(0, 0, L, C);
    // The field: a dull gold lozenge every tile, with a small rosette in each.
    g.strokeStyle = "rgba(196,146,78,0.34)";
    g.lineWidth = 1;
    for (let x = C / 2; x < L + C; x += C) {
      g.beginPath();
      g.moveTo(x - 13, C / 2);
      g.lineTo(x, C / 2 - 9);
      g.lineTo(x + 13, C / 2);
      g.lineTo(x, C / 2 + 9);
      g.closePath();
      g.stroke();
      g.fillStyle = "rgba(196,146,78,0.3)";
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 3, C / 2 + Math.sin(a) * 3, 1.3, 0, Math.PI * 2);
        g.fill();
      }
      // Small diamonds between them.
      g.fillStyle = "rgba(196,146,78,0.22)";
      g.beginPath();
      g.moveTo(x + C / 2 - 3, C / 2);
      g.lineTo(x + C / 2, C / 2 - 3);
      g.lineTo(x + C / 2 + 3, C / 2);
      g.lineTo(x + C / 2, C / 2 + 3);
      g.closePath();
      g.fill();
    }
    // The embroidered borders: a dark band each side, a stitched vine along it.
    for (const top of [6.5, C - 12.5]) {
      g.fillStyle = "#33090f";
      g.fillRect(0, top, L, 6);
      g.fillStyle = "rgba(0,0,0,0.3)";
      g.fillRect(0, top + 5.2, L, 0.8);
      g.strokeStyle = "rgba(214,170,92,0.75)";
      g.lineWidth = 0.7;
      for (let x = 0; x < L; x += 3) {
        // Slanted satin stitches riding a wave: the vine.
        const yy = top + 3 + Math.sin((x / L) * Math.PI * 16) * 1.3;
        g.beginPath();
        g.moveTo(x, yy - 1);
        g.lineTo(x + 1.6, yy + 1);
        g.stroke();
      }
      g.fillStyle = "rgba(226,186,104,0.8)";
      for (let x = C / 4; x < L; x += C / 2) {
        // French knots for the buds.
        g.beginPath();
        g.arc(x, top + 3 + (Math.round(x / (C / 2)) % 2 ? -1.6 : 1.6), 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

// --- 2. Carpet marks ---

function carpet(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>) {
  const on = new Set(cells.map(([c, r]) => `${c},${r}`));
  // Damp all through: darker and duller than in the dry rooms (the gold edging is outside this clip).
  ctx.fillStyle = "rgba(16,12,26,0.28)";
  for (const [c, r] of cells) ctx.fillRect(c * C, r * C, C, C);
  // Mottled where the pile has matted and dried unevenly.
  const mot = rng(909);
  for (const [c, r] of cells)
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = mot() < 0.7 ? "rgba(0,0,0,0.1)" : "rgba(255,225,200,0.04)";
      ctx.beginPath();
      ctx.ellipse(c * C + mot() * C, r * C + mot() * C, 4 + mot() * 7, 3 + mot() * 4, mot() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  // Wet along its edges, where the water reaches it.
  for (const [c, r] of cells) {
    const x = c * C;
    const y = r * C;
    const band = 9;
    const edge = (dx: number, dy: number) => !on.has(`${c + dx},${r + dy}`);
    const strip = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(8,18,30,0.4)");
      g.addColorStop(1, "rgba(8,18,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    if (edge(0, -1)) strip(x, y, x, y + band, x, y, C, band);
    if (edge(0, 1)) strip(x, y + C, x, y + C - band, x, y + C - band, C, band);
    if (edge(-1, 0)) strip(x, y, x + band, y, x, y, band, C);
    if (edge(1, 0)) strip(x + C, y, x + C - band, y, x + C - band, y, band, C);
  }
  // Water stains with pale tide marks, and a few worn patches; never on every tile. More and wider as the
  // night's flooding builds up (the same stains grow, so the carpet never reshuffles between stages).
  const rand = rng(4242);
  const wet = 0.5 + p.stage * 0.08;
  const stains: Array<[number, number, number, number]> = [];
  for (const [c, r] of cells) {
    const roll = rand();
    const x = c * C + C * (0.25 + rand() * 0.5);
    const y = r * C + C * (0.25 + rand() * 0.5);
    // The same draws for every cell whatever it gets, so a stage changes only what's drawn, not where.
    const size = rand();
    const size2 = rand();
    const seed = Math.floor(rand() * 1000);
    if (roll < wet) {
      const rr = (9 + size * 13) * (1 + p.stage * 0.1);
      stains.push([x, y, rr, seed]);
    } else if (roll < wet + 0.14) {
      ctx.fillStyle = "rgba(245,222,190,0.05)";
      blob(ctx, x, y, 12 + size * 8, 8 + size2 * 5, seed, 0.35);
      ctx.fill();
    }
  }
  // Soaked in: soft all round, darkest in the middle.
  const k = ctx.getTransform().a;
  for (const [size, a] of [
    [1.05, 0.2],
    [0.7, 0.18],
  ] as const)
    softly(ctx, 2.4 * k, (c) => {
      c.fillStyle = `rgba(10,14,28,${a})`;
      for (const [x, y, rr, seed] of stains) {
        blob(c, x, y, rr * size, rr * 0.8 * size, seed, 0.3);
        c.fill();
      }
    });
}

// --- 3. Architecture: the walls round the board. ---

function architecture(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  const { l, t, r, b } = FRAME;
  // Shadows the walls throw on the floor.
  const shadow = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number, a: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(3,2,5,${a})`);
    g.addColorStop(1, "rgba(3,2,5,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  shadow(0, 0, 0, 30, 0, 0, W, 30, 0.55);
  shadow(0, 0, 24, 0, 0, 0, 24, H, 0.5);
  shadow(W, 0, W - 24, 0, W - 24, 0, 24, H, 0.5);
  shadow(0, H, 0, H - 16, 0, H - 16, W, 16, 0.4);

  backWall(ctx, art, -l, -t, W + l + r, t, p.stage);
  wallFoot(ctx, art, W);
  // Side walls, seen from above: their stone tops and a brass edge on the room side.
  const wallTop = (x: number, w: number, from: number, to: number) => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#16100e");
    g.addColorStop(0.5, "#2b221e");
    g.addColorStop(1, "#1a1311");
    ctx.fillStyle = g;
    ctx.fillRect(x, from, w, to - from);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    for (let y = from + 20; y < to; y += 40) ctx.fillRect(x, y, w, 1);
  };
  const side = slot(art, "wall-side");
  const entryTop = 2 * C - 5;
  const entryBottom = 3 * C + 5;
  if (side) {
    const pat = ctx.createPattern(side, "repeat");
    if (pat) {
      pat.setTransform(new DOMMatrix().translate(-l, 0).scale(l / side.naturalWidth));
      ctx.fillStyle = pat;
      ctx.fillRect(-l, 0, l, entryTop);
      ctx.fillRect(-l, entryBottom, l, H - entryBottom);
      pat.setTransform(new DOMMatrix().translate(W, 0).scale(r / side.naturalWidth));
      ctx.fillRect(W, 0, r, H);
    }
  } else {
    wallTop(-l, l, 0, entryTop);
    wallTop(-l, l, entryBottom, H);
    wallTop(W, r, 0, H);
  }
  ctx.fillStyle = "rgba(198,161,90,0.5)";
  ctx.fillRect(-1, 0, 1, entryTop);
  ctx.fillRect(-1, entryBottom, 1, H - entryBottom);
  ctx.fillRect(W, 0, 1, H);
  // The way in: an opening in the left wall, dark beyond, with stone jambs.
  const arch = slot(art, "entry-arch");
  if (arch) fitImage(ctx, arch, -l / 2, (entryTop + entryBottom) / 2, l + 6, entryBottom - entryTop + 14);
  else {
    floodedEntry(ctx, l, entryTop, entryBottom);
    gatePiers(ctx, 6, entryTop, entryBottom, { dark: "#221d22", mid: "#4c444a", light: "#7c727a", lamp: "188,214,255" });
  }
  doorwayLight(ctx, -l, entryTop, entryBottom, 3.4 * C, "168,198,246", 0.6);
  // The low front ledge.
  const ledge = slot(art, "ledge-front");
  if (ledge) {
    const pat = ctx.createPattern(ledge, "repeat");
    if (pat) {
      pat.setTransform(new DOMMatrix().translate(0, H).scale(b / ledge.naturalHeight));
      ctx.fillStyle = pat;
      ctx.fillRect(-l, H, W + l + r, b);
    }
  } else {
    const g = ctx.createLinearGradient(0, H, 0, H + b);
    g.addColorStop(0, "#3a2619");
    g.addColorStop(1, "#140c08");
    ctx.fillStyle = g;
    ctx.fillRect(-l, H, W + l + r, b);
    ctx.fillStyle = "rgba(198,161,90,0.55)";
    ctx.fillRect(-l, H + 1, W + l + r, 1.2);
  }
  // Corner pillars: tall at the back, capped at the front.
  const pillar = slot(art, "pillar");
  for (const x of [-l - 4, W - 4]) {
    if (pillar) fitImage(ctx, pillar, x + 13, -t / 2 + 4, 30, t + 14);
    else codePillar(ctx, x, -t, 26, t + 10);
  }
  for (const x of [-l, W]) {
    cornerCap(ctx, x, H - 4, 18, b + 4);
  }
}

/**
 * The way out, drawn over the carpet: a door the flood has not reached. It stands on a worn stone landing, sandbagged at
 * the foot, warm light standing round its frame and a lantern on each side. The entrance is cold, the exit warm.
 * Slot `exit` replaces the door itself (58 x 88 px); the landing, the bags and the lanterns stay the game's.
 */
function wayOut(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const end = p.world.points[p.world.points.length - 1];
  if (!end || p.world.exits.length) return;
  const x = end.x - 2;
  doorHalo(ctx, x, end.y - 14, 70, 90, "255,178,92", 0.56);
  doorStep(ctx, x, end.y + 22, 60, { top: "#6b5f5c", face: "#2a2326", nose: "#c9b9a4" });
  const door = slot(p.art, "exit") ?? p.art.door;
  if (ready(door)) litDoor(ctx, door, x, end.y - 16, 88);
  for (const s of [-1, 1] as const) {
    sandbags(ctx, x + s * 31, end.y + 27, s);
    bracketLantern(ctx, x + s * 24, end.y - 26, s, "255,190,100");
  }
}

/** Three wet sandbags packed against the foot of a door. */
function sandbags(ctx: CanvasRenderingContext2D, x: number, y: number, s: -1 | 1) {
  for (const [dx, dy, w] of [
    [-3 * s, 0, 15],
    [6 * s, 1, 13],
    [0, -6, 14],
  ] as const) {
    ctx.fillStyle = "#14100c";
    roundRect(ctx, x + dx - w / 2 - 0.8, y + dy - 4.8, w + 1.6, 9, 4);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y + dy - 4, 0, y + dy + 4);
    g.addColorStop(0, "#94784f");
    g.addColorStop(1, "#4a3823");
    ctx.fillStyle = g;
    roundRect(ctx, x + dx - w / 2, y + dy - 4, w, 7.4, 3.4);
    ctx.fill();
    ctx.fillStyle = "rgba(20,14,8,0.6)";
    ctx.fillRect(x + dx + (s * w) / 2 - s * 3, y + dy - 3, 0.9, 5.4);
  }
}

/** A squat stone cap where a side wall meets the front ledge: bevelled, brass-banded, a boss on top. */
function cornerCap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#1a1411";
  ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "#5a4c44");
  g.addColorStop(1, "#2a221e");
  ctx.fillStyle = g;
  ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.strokeStyle = BRASS.dark;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  ctx.fillStyle = BRASS.mid;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Where the back wall meets the floor: the wall upside down in the wet boards, fading within half a tile, and a thin
 * line of water standing along the skirting. Without it the floor stops at the wall like two pictures side by side.
 */
function wallFoot(ctx: CanvasRenderingContext2D, art: Art, W: number) {
  const panel = slot(art, "wall-back");
  const h = 24;
  if (panel) {
    const mirror = texture("ovf:wall-mirror", W * 2, h * 2, (c) => {
      const pat = c.createPattern(panel, "repeat");
      if (!pat) return;
      // The wall's lower part, flipped, a little squashed as a reflection seen from above is.
      const k = (FRAME.t / panel.naturalHeight) * 2;
      pat.setTransform(new DOMMatrix().scale(k, -k * 0.8));
      c.fillStyle = pat;
      c.fillRect(0, 0, W * 2, h * 2);
      const fade = c.createLinearGradient(0, 0, 0, h * 2);
      fade.addColorStop(0, "rgba(0,0,0,0.5)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      c.globalCompositeOperation = "destination-in";
      c.fillStyle = fade;
      c.fillRect(0, 0, W * 2, h * 2);
    });
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.6;
    if (mirror) ctx.drawImage(mirror, 0, 0, W, h);
    ctx.restore();
  }
  const rand = rng(515);
  for (let x = 0; x < W; ) {
    const w = 14 + rand() * 46;
    ctx.fillStyle = `rgba(168,190,226,${(0.06 + rand() * 0.2).toFixed(3)})`;
    ctx.fillRect(x, 0.8 + rand() * 0.8, w, 0.9);
    x += w + rand() * 22;
  }
}

/**
 * The way in: a stone doorway through the left wall. The carpet runs out through it over two worn steps into cold
 * corridor light, between jambs that stand into the room with a brass-capped bollard on each, so the gap reads as the
 * room's door at any size. Dark at the sides, bright in the middle: an opening, never a panel.
 */
function floodedEntry(ctx: CanvasRenderingContext2D, l: number, y0: number, y1: number) {
  // The corridor beyond: the carpet carries on into it (painted under this), lit cold from outside.
  ctx.fillStyle = "#0b0d14";
  ctx.fillRect(-l, y0, l, 2 * C - y0 + 1);
  ctx.fillRect(-l, 3 * C - 1, l, y1 - 3 * C + 1);
  const cold = ctx.createLinearGradient(-l, 0, 0, 0);
  cold.addColorStop(0, "rgba(176,202,240,0.62)");
  cold.addColorStop(0.6, "rgba(120,150,200,0.26)");
  cold.addColorStop(1, "rgba(90,120,170,0.08)");
  ctx.fillStyle = cold;
  ctx.fillRect(-l, y0, l, y1 - y0);
  // Two steps down into the room: a lit nose, the drop dark behind it.
  for (const [x, a] of [
    [-l * 0.52, 0.3],
    [-1.6, 0.46],
  ] as const) {
    ctx.fillStyle = "rgba(4,6,12,0.5)";
    ctx.fillRect(x + 1.2, y0, 2.6, y1 - y0);
    ctx.fillStyle = `rgba(214,226,246,${a})`;
    ctx.fillRect(x, y0, 1.2, y1 - y0);
  }
  // The jambs: dressed stone, thick into the room, with a shadow on the floor and the corridor's light on the inner face.
  for (const s of [-1, 1] as const) {
    const y = s < 0 ? y0 - 15 : y1 - 1;
    const h = 16;
    const inner = s < 0 ? y + h - 2 : y;
    contactShadow(ctx, 4, y + h / 2 + 3, 17, 12, 0.7);
    ctx.fillStyle = "#17120f";
    ctx.fillRect(-l - 1, y - 1, l + 13, h + 2);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#64565c");
    g.addColorStop(0.5, "#463b42");
    g.addColorStop(1, "#28212a");
    ctx.fillStyle = g;
    ctx.fillRect(-l, y, l + 11, h);
    // Courses, so it's stone.
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-l + 9, y, 1, h);
    ctx.fillRect(-l + 19, y, 1, h);
    ctx.fillStyle = "rgba(186,210,246,0.55)";
    ctx.fillRect(-l, inner, l + 11, 2);
    // Its bollard: a brass-ringed cap.
    ctx.fillStyle = BRASS.dark;
    ctx.beginPath();
    ctx.arc(5, y + h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BRASS.mid;
    ctx.beginPath();
    ctx.arc(4.6, y + h / 2 - 0.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BRASS.light;
    ctx.beginPath();
    ctx.arc(3.6, y + h / 2 - 1.6, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function codePillar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#1c1613");
  g.addColorStop(0.4, "#3b312b");
  g.addColorStop(1, "#15100e");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#463a32";
  ctx.fillRect(x - 2, y, w + 4, 6);
  ctx.fillRect(x - 2, y + h - 7, w + 4, 7);
  ctx.fillStyle = "rgba(198,161,90,0.5)";
  ctx.fillRect(x - 2, y + 6, w + 4, 1);
  ctx.fillRect(x - 2, y + h - 7, w + 4, 1);
}

/**
 * What makes the back wall stand in a room rather than lie on the board: the dark under the ceiling (which also
 * quietens the painted wall's busy arches), damp creeping up from the floor to a pale tide line that rises with
 * the night's flooding, and rust-and-water streaks down from each leak in the pipe.
 */
function wallDepth(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, stage: number) {
  const ceil = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.55);
  ceil.addColorStop(0, "rgba(4,3,8,0.62)");
  ceil.addColorStop(1, "rgba(4,3,8,0)");
  ctx.fillStyle = ceil;
  ctx.fillRect(x0, y0, w, h * 0.55);
  const tide = 7 + stage * 3;
  const damp = ctx.createLinearGradient(0, y0 + h - tide - 6, 0, y0 + h);
  damp.addColorStop(0, "rgba(6,12,20,0)");
  damp.addColorStop(0.35, "rgba(6,12,20,0.42)");
  damp.addColorStop(1, "rgba(6,12,20,0.55)");
  ctx.fillStyle = damp;
  ctx.fillRect(x0, y0 + h - tide - 6, w, tide + 6);
  ctx.fillStyle = "rgba(210,200,170,0.2)";
  for (let x = x0; x < x0 + w; x += 6) ctx.fillRect(x, y0 + h - tide + Math.sin(x * 0.07) * 0.8, 6, 1);
  for (const lk of LEAKS) {
    if (lk.y0 > 0) continue;
    const s = ctx.createLinearGradient(0, PIPE_Y, 0, y0 + h);
    s.addColorStop(0, "rgba(70,40,20,0.5)");
    s.addColorStop(1, "rgba(30,50,50,0.15)");
    ctx.fillStyle = s;
    ctx.fillRect(lk.x - 2.5, PIPE_Y, 5, y0 + h - PIPE_Y);
  }
}

/** The back wall's face: stone above, panelling below, windows, recessed shelves, pilasters, lanterns, the pipe. */
function backWall(ctx: CanvasRenderingContext2D, art: Art, x0: number, y0: number, w: number, h: number, stage = 0) {
  const panel = slot(art, "wall-back");
  if (panel) {
    const pat = ctx.createPattern(panel, "repeat");
    if (pat) {
      pat.setTransform(new DOMMatrix().translate(0, y0).scale(h / panel.naturalHeight));
      ctx.fillStyle = pat;
      ctx.fillRect(x0, y0, w, h);
    }
  } else {
    // Stone: dark blocks with mortar.
    const stone = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.62);
    stone.addColorStop(0, "#15141a");
    stone.addColorStop(1, "#2a2830");
    ctx.fillStyle = stone;
    ctx.fillRect(x0, y0, w, h * 0.62);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;
    for (let row = 0; row < 3; row++) {
      const yy = y0 + 6 + row * 9;
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x0 + w, yy);
      ctx.stroke();
      for (let x = x0 + (row % 2 ? 14 : 0); x < x0 + w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x, yy + 9);
        ctx.stroke();
      }
    }
    // Panelling below, a stile on every tile line.
    const wood = ctx.createLinearGradient(0, y0 + h * 0.62, 0, y0 + h);
    wood.addColorStop(0, "#3a2418");
    wood.addColorStop(1, "#1c110b");
    ctx.fillStyle = wood;
    ctx.fillRect(x0, y0 + h * 0.62, w, h * 0.38);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    for (let x = 0; x < x0 + w; x += C) ctx.fillRect(x, y0 + h * 0.62, 1.2, h * 0.38);
    ctx.fillStyle = "rgba(198,161,90,0.6)";
    ctx.fillRect(x0, y0 + h * 0.62, w, 1.4);
    ctx.fillRect(x0, y0, w, 1.2);
  }
  wallDepth(ctx, x0, y0, w, h, stage);
  // Windows with moonlight in them.
  const win = slot(art, "window");
  for (const x of WINDOWS) {
    if (win) fitImage(ctx, win, x, y0 + h * 0.42, 38, h * 0.8);
    else {
      const top = y0 + 5;
      const bot = y0 + h * 0.78;
      const ww = 30;
      ctx.fillStyle = "#0c0a0c";
      roundRect(ctx, x - ww / 2 - 3, top - 2, ww + 6, bot - top + 5, 12);
      ctx.fill();
      const g = ctx.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, "#a9bfe6");
      g.addColorStop(1, "#3d4d72");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - ww / 2, bot);
      ctx.lineTo(x - ww / 2, top + ww / 2);
      ctx.arc(x, top + ww / 2, ww / 2, Math.PI, 0);
      ctx.lineTo(x + ww / 2, bot);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#151116";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bot);
      ctx.moveTo(x - ww / 2, top + (bot - top) * 0.55);
      ctx.lineTo(x + ww / 2, top + (bot - top) * 0.55);
      ctx.stroke();
      ctx.fillStyle = "#4a3a30";
      ctx.fillRect(x - ww / 2 - 4, bot, ww + 8, 3);
    }
  }
  // Recessed shelves set into the wall, books standing and leaning.
  const alcove = slot(art, "alcove");
  ALCOVES.forEach((x, i) => {
    if (alcove) fitImage(ctx, alcove, x, y0 + h * 0.45, 70, h * 0.84);
    else codeAlcove(ctx, art, x, y0 + 4, 62, h * 0.78, i);
  });
  wallFeatures(ctx, y0, h);
  // Pilasters flanking the pump (a painted wall has its own).
  if (!panel) for (const x of [PUMP.x0 - 7, PUMP.x1 - 7]) codePillar(ctx, x, y0, 14, h);
  // Lanterns on the wall.
  for (const x of LANTERNS) {
    if (ready(art.doorLamp)) fitImage(ctx, art.doorLamp, x, y0 + h * 0.42, 22, 32);
    else {
      ctx.fillStyle = "#e6c36a";
      roundRect(ctx, x - 5, y0 + 10, 10, 16, 2);
      ctx.fill();
    }
  }
  // The leaking pipe along the foot of the wall.
  copperPipe(ctx, x0, w);
}

/** The pipe that gave way: dull copper gone brown and green, bolted couplings, a shut-off valve, its shadow on the wall. */
function copperPipe(ctx: CanvasRenderingContext2D, x0: number, w: number) {
  const y = PIPE_Y;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x0, y + 2.6, w, 3.6);
  const copper = ctx.createLinearGradient(0, y - 3, 0, y + 3);
  copper.addColorStop(0, "#5e3a24");
  copper.addColorStop(0.28, "#a8744c");
  copper.addColorStop(0.5, "#704428");
  copper.addColorStop(1, "#26150c");
  ctx.fillStyle = copper;
  ctx.fillRect(x0, y - 3, w, 6);
  // Tarnish, in uneven lengths.
  const rand = rng(733);
  for (let x = x0; x < x0 + w; ) {
    const len = 12 + rand() * 50;
    ctx.fillStyle = rand() < 0.4 ? `rgba(64,112,92,${(rand() * 0.34).toFixed(3)})` : `rgba(16,9,6,${(rand() * 0.4).toFixed(3)})`;
    ctx.fillRect(x, y - 3, len, 6);
    x += len;
  }
  for (let x = 40; x < x0 + w; x += 118) {
    const g = ctx.createLinearGradient(0, y - 5, 0, y + 5);
    g.addColorStop(0, "#5a3c26");
    g.addColorStop(0.3, "#8a6040");
    g.addColorStop(1, "#2c190e");
    for (const dx of [-5, 2]) {
      ctx.fillStyle = g;
      roundRect(ctx, x + dx, y - 5, 3.6, 10, 1);
      ctx.fill();
    }
    ctx.fillStyle = "#3a2416";
    ctx.fillRect(x - 1.4, y - 3.6, 3.4, 7.2);
  }
  // Verdigris and wet where it leaks.
  for (const lk of LEAKS) {
    if (lk.y0 > 0) continue;
    ctx.fillStyle = "rgba(92,150,122,0.5)";
    blob(ctx, lk.x, y + 1.4, 6, 2.6, Math.round(lk.x), 0.35);
    ctx.fill();
    ctx.fillStyle = "rgba(196,220,240,0.4)";
    ctx.fillRect(lk.x - 1.6, y + 3, 3.2, 0.9);
  }
}

/**
 * What breaks up the back wall so its arches don't run on: shelving built into the wall in three places (each a
 * different width and number of shelves, the water up into the lowest), a portrait gone dark with damp and a
 * notice board of pinned return slips; and the plaster stained unevenly along its length.
 */
function wallFeatures(ctx: CanvasRenderingContext2D, y0: number, h: number) {
  const rand = rng(8080);
  for (let x = -18; x < 790; ) {
    const w = 30 + rand() * 90;
    const a = rand() * 0.2;
    ctx.fillStyle = rand() < 0.7 ? `rgba(6,5,8,${a.toFixed(3)})` : `rgba(60,70,60,${(a * 0.4).toFixed(3)})`;
    ctx.fillRect(x, y0 + 2, w, h - 4);
    x += w;
  }
  for (const [x, w, rows, seed] of [
    [-14, 84, 3, 5],
    [150, 56, 2, 9],
    [752, 34, 3, 13],
  ] as const) {
    ctx.fillStyle = "#090605";
    ctx.fillRect(x - 3, y0 + 3, w + 6, h - 6);
    bookcaseBay(ctx, x, y0 + 6, w, h - 12, seed, rows);
    walnut(ctx, x - 3, y0 + 2, w + 6, 4, seed + 1, true, 0.9);
    ctx.fillStyle = "rgba(8,16,28,0.42)";
    ctx.fillRect(x, y0 + h * 0.66, w, h * 0.34 - 6);
    ctx.fillStyle = "rgba(210,200,170,0.18)";
    ctx.fillRect(x, y0 + h * 0.66, w, 0.8);
  }
  // A portrait in a gilt frame, the canvas gone dark, a figure barely there.
  const px = 296;
  const py = y0 + 9;
  ctx.fillStyle = BRASS.dark;
  ctx.fillRect(px - 12, py, 24, 28);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(px - 12, py, 24, 1.2);
  ctx.fillStyle = "#14110e";
  ctx.fillRect(px - 9, py + 3, 18, 22);
  ctx.fillStyle = "rgba(120,96,70,0.35)";
  ctx.beginPath();
  ctx.ellipse(px, py + 11, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px - 6, py + 16, 12, 9);
  ctx.fillStyle = "rgba(10,20,34,0.4)";
  ctx.fillRect(px - 9, py + 17, 18, 8);
  // A notice board of pinned return slips, one fallen askew.
  const nx = 667;
  const ny = y0 + 11;
  walnut(ctx, nx - 14, ny - 2, 28, 26, 19, true, 0.9);
  ctx.fillStyle = "#5a4430";
  ctx.fillRect(nx - 12, ny, 24, 22);
  const slips = rng(91);
  for (let i = 0; i < 6; i++) {
    const sx = nx - 10 + slips() * 15;
    const sy = ny + 2 + slips() * 13;
    ctx.save();
    ctx.translate(sx + 3, sy + 3);
    ctx.rotate((slips() - 0.5) * (i === 5 ? 1.4 : 0.3));
    ctx.fillStyle = i % 3 ? "rgba(214,204,176,0.75)" : "rgba(196,206,214,0.7)";
    ctx.fillRect(-3, -3, 6, 7);
    ctx.fillStyle = "#a83a30";
    ctx.fillRect(-0.6, -3, 1.2, 1.2);
    ctx.restore();
  }
}

function codeAlcove(ctx: CanvasRenderingContext2D, art: Art, x: number, y: number, w: number, h: number, seed: number) {
  const left = x - w / 2;
  ctx.fillStyle = "#0a0708";
  roundRect(ctx, left - 3, y - 2, w + 6, h + 4, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#1a110d");
  g.addColorStop(1, "#2b1a12");
  ctx.fillStyle = g;
  ctx.fillRect(left, y, w, h);
  const rand = rng(seed * 17 + 3);
  // The two alcoves differ: two tall shelves in one, three shorter in the other.
  const rows = seed % 2 ? 3 : 2;
  for (let s = 0; s < rows; s++) {
    const base = y + (h * (s + 1)) / rows - 1;
    let bx = left + 2;
    while (bx < left + w - 5) {
      const img = art[`spine${1 + Math.floor(rand() * 8)}`];
      const bh = h / rows - 4 - rand() * 3;
      const bw = 4 + rand() * 2;
      const lean = rand() < 0.15 ? 0.3 : 0;
      ctx.save();
      ctx.translate(bx + bw / 2, base);
      ctx.rotate(lean);
      if (ready(img)) ctx.drawImage(img, -bw / 2, -bh, bw, bh);
      else {
        ctx.fillStyle = ["#7a1f2a", "#2f5a3a", "#23355a", "#8a6a2a"][Math.floor(rand() * 4)];
        ctx.fillRect(-bw / 2, -bh, bw, bh);
      }
      ctx.restore();
      bx += bw + (rand() < 0.12 ? 6 : 0.6);
    }
    ctx.fillStyle = "#4a3022";
    ctx.fillRect(left, base, w, 2.5);
  }
  // Water got up into the lower shelf.
  ctx.fillStyle = "rgba(8,16,28,0.4)";
  ctx.fillRect(left, y + h * 0.7, w, h * 0.3);
  ctx.strokeStyle = "rgba(198,161,90,0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 3, y - 2, w + 6, h + 4);
}

// --- 4. Props on the blocked tiles ---

function props(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>) {
  const { art, world } = p;
  const lights = allLights(world);
  /** Away from the nearest light (straight down the room, a little right, if none is near). */
  const dirAt = (x: number, y: number): Dir => {
    let best = 0;
    let d: Dir = { x: 0.25, y: 1 };
    for (const l of lights) {
      const dist = Math.hypot(x - l.x, y - l.y);
      const n = 1 - dist / (l.r * 1.8);
      if (n > best && dist > 1) {
        best = n;
        d = { x: (x - l.x) / dist, y: (y - l.y) / dist };
      }
    }
    return d;
  };
  /** A firm shadow under a piece: dark where it stands, a soft tail away from the light. */
  const ground = (x: number, y: number, w: number, h: number) => {
    castShadow(ctx, x, y + h * 0.28, w, h * 0.6, dirAt(x, y), 13, 0.55);
    contactShadow(ctx, x, y + h * 0.42, w * 0.52, 5.5, 0.7);
  };
  /** A painted piece standing on wet boards: itself upside down in them first, then the piece, mirrored if asked. */
  const stand = (img: HTMLImageElement, x: number, y: number, w: number, h: number, flip = false) => {
    inWetFloor(ctx, world, img, x, y, w, h, flip);
    if (!flip) return void paintedProp(ctx, img, x, y, w, h);
    contactShadow(ctx, x, y + h * 0.42, w * 0.55, h * 0.16, 0.55);
    ctx.save();
    ctx.translate(x * 2, 0);
    ctx.scale(-1, 1);
    fitImage(ctx, img, x, y, w, h);
    ctx.restore();
  };
  const has = new Set(cells.map(([c, r]) => `${c},${r}`));
  const done = new Set<string>();
  const take = (...keys: string[]) => {
    if (!keys.every((k) => has.has(k) && !done.has(k))) return false;
    keys.forEach((k) => done.add(k));
    return true;
  };
  // Each blocked tile is plainly taken: the floor dark and soaked round whatever stands there, neighbours run together.
  softly(ctx, 4.5 * ctx.getTransform().a, (c) => {
    c.fillStyle = "rgba(2,3,8,0.6)";
    c.beginPath();
    for (const [col, r] of cells) {
      const next = has.has(`${col + 1},${r}`);
      c.rect(col * C + 5, r * C + 10, C - (next ? 0 : 10), C - 14);
    }
    c.fill();
  });
  /** The flames' own glow; painted in when nothing moves, live otherwise (flames()). */
  const candleTile = (drawn: boolean) => {
    if (drawn && p.reduced) flames(ctx, p, 0);
    return drawn;
  };
  const order = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [c, r] of order) {
    const key = `${c},${r}`;
    if (done.has(key)) continue;
    const x = c * C + C / 2;
    const y = r * C + C / 2;
    if (key === "8,0" && take("8,0", "9,0", "10,0")) {
      ground(9.5 * C, 0.55 * C, 3 * C, C);
      pump(ctx, p);
      continue;
    }
    if (key === "1,8" && take("1,8", "2,8")) {
      ground(2 * C, 8.5 * C, 2 * C, C * 0.8);
      const img = slot(art, "bookcase-collapsed");
      if (img) {
        // The painted case is upright, so what fell out of it fills the second tile.
        const fell = slot(art, "books-soaked-2");
        if (fell) stand(fell, 2.46 * C, 8.66 * C, C, C * 0.76);
        stand(img, 1.5 * C, 8.5 * C - 7, C + 8, C + 14);
      } else toppledCase(ctx, art, 1 * C + 4, 8.45 * C, 2 * C - 8, 51);
      continue;
    }
    done.add(key);
    ground(x, y, C * 0.85, C * 0.8);
    const own = (name: string, w = C, h = C, dy = 0, flip = false) => {
      const img = slot(art, name);
      if (!img) return false;
      stand(img, x, y + dy, w, h, flip);
      return true;
    };
    switch (key) {
      case "1,1":
        if (!own("bookcase-soaked", C, C + 15, -8)) bookcase(ctx, art, c, r, 11, 0.38);
        break;
      case "2,1":
        // Not a twin of its neighbour: a glazed case, leaning where the floor gave, water inside the glass.
        if (!own("bookcase-soaked", C, C + 9, -4, true)) {
          ctx.save();
          ctx.translate(x, y + C / 2);
          ctx.rotate(-0.045);
          ctx.translate(-x, -(y + C / 2));
          freestandingCase(ctx, c * C + 3, r * C, C - 6, 37, dirAt(x, y), 2, true);
          ctx.fillStyle = "rgba(8,16,28,0.4)";
          ctx.fillRect(c * C + 5, r * C + C * 0.6, C - 10, C * 0.28);
          ctx.fillStyle = "rgba(210,200,170,0.22)";
          ctx.fillRect(c * C + 5, r * C + C * 0.6, C - 10, 0.8);
          ctx.restore();
        }
        break;
      case "3,1":
        if (!own("bucket", C * 0.76, C * 0.76, 4)) bucket(ctx, x, y + 4, 24);
        break;
      case "13,1":
        if (!own("desk-returns", C + 6, C + 2, 2) && !paintedProp(ctx, art.rotundaDesk, x, y + 2, C + 6, C + 2, 0.22, 31)) crate(ctx, x, y + 14, 31);
        break;
      case "14,1":
        if (!own("crate", C * 0.9, C * 0.9, 4)) crate(ctx, x, y + 14, 33, 0.45);
        break;
      case "3,8":
        if (!candleTile(own("candles", C, C + 2, -1)) && !paintedProp(ctx, art.annexStorage, x, y - 1, C, C + 2, 0.25, 41)) bookStack(ctx, x, y + 14, 41, 6);
        break;
      case "4,8":
        if (!own("chair-broken", C, C)) brokenChair(ctx, x - 2, y + 2, 43);
        break;
      default: {
        // Any other blocked tile (another layout of the room): soaked books, a varied pile each time.
        const pile = slot(art, `books-soaked-${1 + ((c + r) % 3)}`);
        if (pile) stand(pile, x, y, C, C);
        else bookStack(ctx, x, y + 14, c * 13 + r * 7, 4 + ((c + r) % 3), 0.55);
      }
    }
  }
}

/**
 * A piece of furniture seen in the wet floor at its feet: the painting upside down, squashed, fading out within a third
 * of a tile, and never over the carpet (that's cloth) or outside the room.
 */
function inWetFloor(ctx: CanvasRenderingContext2D, world: World, img: HTMLImageElement, x: number, y: number, w: number, h: number, flip = false) {
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * k;
  const dh = img.naturalHeight * k;
  const deep = Math.min(26, dh * 0.5);
  const S = 2;
  const mirror = texture(`ovf:mirror-${img.src}-${w}x${h}-${flip}`, Math.ceil(dw * S), Math.ceil(deep * S), (c) => {
    c.scale(S, S);
    c.translate(flip ? dw : 0, 0);
    c.scale(flip ? -1 : 1, -0.8);
    c.drawImage(img, 0, -dh, dw, dh);
    c.setTransform(1, 0, 0, 1, 0, 0);
    // Cut by ripples, then faded towards us.
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "rgba(0,0,0,0.45)";
    for (let yy = 5; yy < deep * S; yy += 7) c.fillRect(0, yy, dw * S, 1.6);
    c.globalCompositeOperation = "destination-in";
    const fade = c.createLinearGradient(0, 0, 0, deep * S);
    fade.addColorStop(0, "rgba(0,0,0,0.55)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = fade;
    c.fillRect(0, 0, dw * S, deep * S);
  });
  if (!mirror) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, world.w, world.h);
  for (const key of world.pathCells) {
    const [c, r] = key.split(",").map(Number);
    ctx.rect(c * C, r * C, C, C);
  }
  ctx.clip("evenodd");
  // From just above its foot, so the two meet under the contact shadow.
  ctx.drawImage(mirror, x - dw / 2, y + dh / 2 - 4, dw, deep);
  ctx.restore();
}

/** The centrepiece: a brass drainage pump against the back wall that can't keep up. */
function pump(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { art } = p;
  const img = slot(art, "pump");
  const cx = (PUMP.x0 + PUMP.x1) / 2;
  contactShadow(ctx, cx, 0.92 * C, 78, 12, 0.6);
  if (img) {
    inWetFloor(ctx, p.world, img, cx, 0.1 * C, 3 * C, 2 * C);
    fitImage(ctx, img, cx, 0.1 * C, 3 * C, 2 * C);
    flywheel(ctx, p);
    return;
  }
  // Base plate.
  ctx.fillStyle = "#2a1c14";
  roundRect(ctx, PUMP.x0 + 4, 0.55 * C, 3 * C - 8, 0.38 * C, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(198,161,90,0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pipes up into the wall.
  for (const px of [cx - 14, cx + 14]) {
    const g = ctx.createLinearGradient(px - 4, 0, px + 4, 0);
    g.addColorStop(0, "#5a3820");
    g.addColorStop(0.5, "#c88a56");
    g.addColorStop(1, "#4a2a16");
    ctx.fillStyle = g;
    ctx.fillRect(px - 4, -FRAME.t + 8, 8, FRAME.t);
  }
  // The boiler: a riveted brass drum.
  const bx = cx - 22;
  const by = -0.62 * C;
  const g = ctx.createLinearGradient(bx, 0, bx + 44, 0);
  g.addColorStop(0, "#5c3d1a");
  g.addColorStop(0.35, "#d6a65a");
  g.addColorStop(0.6, "#9a6a2e");
  g.addColorStop(1, "#3d260f");
  ctx.fillStyle = g;
  roundRect(ctx, bx, by, 44, 1.3 * C, 10);
  ctx.fill();
  ctx.fillStyle = "rgba(40,24,10,0.7)";
  for (const yy of [by + 8, by + 1.3 * C - 10]) for (let i = 0; i < 6; i++) ctx.fillRect(bx + 5 + i * 7, yy, 2, 2);
  // Green with age where it leaks.
  ctx.fillStyle = "rgba(80,150,110,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx + 12, by + 1.1 * C, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ready(art.gaugeProp)) fitImage(ctx, art.gaugeProp, cx, by + 0.5 * C, 24, 30);
  // The flywheel's axle out to the boiler, then the wheel.
  const { x: wx, y: wy } = PUMP.wheel;
  ctx.fillStyle = "#2a1a10";
  ctx.fillRect(wx + 2, wy - 3, bx - wx - 2, 6);
  flywheel(ctx, p);
  // The burst joint on the outlet side.
  if (ready(art.pipeProp)) fitImage(ctx, art.pipeProp, PUMP.joint.x, PUMP.joint.y, C * 0.95, C * 0.95);
}

/**
 * The flywheel, in the cached layer. The delivered painting is seen at an angle (an ellipse), so spinning it
 * whole made it wobble like a coin; it's drawn still here, clipped to its rim to drop the grey square it was
 * painted on, and the ambient layer runs a glint round the rim instead (wheelGlint). A face-on repaint can go
 * back to turning whole. The code wheel's rim is here and its spokes turn in the ambient layer.
 */
function flywheel(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const wheel = slot(p.art, "pump-flywheel");
  if (wheel) {
    const { x, y, r } = PUMP.wheel;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x - 0.5, y, r * 0.98, r * 1.08, 0, 0, Math.PI * 2);
    ctx.clip();
    fitImage(ctx, wheel, x, y, r * 2 + 4, r * 2 + 4);
    ctx.restore();
    return;
  }
  const { x: wx, y: wy, r: wr } = PUMP.wheel;
  ctx.strokeStyle = "#2a1a10";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(wx, wy, wr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#b07c3e";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (p.reduced) wheelSpokes(ctx, 0.4);
}

/** The flywheel turning: a glint running round the painted wheel's rim, or the code wheel's spokes. */
function turnWheel(ctx: CanvasRenderingContext2D, art: Art, ang: number) {
  if (slot(art, "pump-flywheel")) wheelGlint(ctx, ang);
  else wheelSpokes(ctx, ang);
}

/** Light catching the rim as it turns: two short bright arcs opposite each other, on the rim's ellipse. */
function wheelGlint(ctx: CanvasRenderingContext2D, ang: number) {
  const { x, y, r } = PUMP.wheel;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (const [off, a] of [
    [0, 0.5],
    [Math.PI, 0.28],
  ] as const) {
    ctx.strokeStyle = `rgba(255,214,150,${a})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x - 0.5, y, r * 0.84, r * 0.94, 0, ang + off, ang + off + 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function wheelSpokes(ctx: CanvasRenderingContext2D, ang: number) {
  const { x, y, r } = PUMP.wheel;
  ctx.save();
  ctx.strokeStyle = "#9a6a32";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = ang + (i * Math.PI) / 3;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
  }
  ctx.stroke();
  ctx.fillStyle = "#d6a65a";
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- 5. Shade: vignette, then the moonlight falling through the windows. ---

function shade(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { w: W, h: H } = p.world;
  const v = ctx.createRadialGradient(W * 0.52, H * 0.5, W * 0.3, W * 0.52, H * 0.5, W * 0.74);
  v.addColorStop(0, "rgba(4,3,10,0)");
  v.addColorStop(1, "rgba(4,3,10,0.44)");
  ctx.fillStyle = v;
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  // Soft edges are in canvas pixels, so they follow the layer's scale.
  const k = ctx.getTransform().a;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  // The corridor's cold light, fanning in over the threshold: light with a direction, so the opening reads as the way in.
  const { x: ex, y: ey, r: er, color, a } = ENTRY_LIGHT;
  softly(ctx, 5 * k, (c) => {
    const fan = c.createLinearGradient(ex, 0, ex + er * 1.35, 0);
    fan.addColorStop(0, `rgba(${color},${a})`);
    fan.addColorStop(0.4, `rgba(${color},${(a * 0.4).toFixed(3)})`);
    fan.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = fan;
    c.beginPath();
    c.moveTo(-FRAME.l, ey - 24);
    c.lineTo(0, ey - 24);
    c.lineTo(er * 1.35, ey - 74);
    c.lineTo(er * 1.35, ey + 88);
    c.lineTo(0, ey + 24);
    c.lineTo(-FRAME.l, ey + 24);
    c.fill();
  });
  for (const m of moonPatches()) {
    // The shaft: from the window down to the floor, widening and fading as it goes.
    softly(ctx, 4 * k, (c) => {
      const g = c.createLinearGradient(m.wx, -10, m.x, m.y);
      g.addColorStop(0, "rgba(160,184,236,0.24)");
      g.addColorStop(0.5, "rgba(150,175,230,0.1)");
      g.addColorStop(1, "rgba(150,175,230,0.05)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(m.wx - 13, -12);
      c.lineTo(m.wx + 13, -12);
      c.lineTo(m.x + m.w * 0.42, m.y);
      c.lineTo(m.x - m.w * 0.42, m.y);
      c.fill();
    });
    // Where it lands: the arched window itself, sheared by the angle, its bars as gaps.
    softly(ctx, 1.4 * k, (c) => {
      c.translate(m.x, m.y);
      c.transform(1, 0, -MOON_SLOPE, 0.9, 0, 0);
      const w = m.w * 0.42;
      const pg = c.createLinearGradient(0, -m.h * 0.6, 0, m.h * 0.75);
      pg.addColorStop(0, "rgba(176,200,244,0.2)");
      pg.addColorStop(1, "rgba(176,200,244,0.1)");
      c.fillStyle = pg;
      c.beginPath();
      c.moveTo(-w, -m.h * 0.6);
      c.lineTo(w, -m.h * 0.6);
      c.lineTo(w, m.h * 0.2);
      c.quadraticCurveTo(w * 0.8, m.h * 0.6, 0, m.h * 0.8);
      c.quadraticCurveTo(-w * 0.8, m.h * 0.6, -w, m.h * 0.2);
      c.fill();
      c.clearRect(-1.6, -m.h, 3.2, m.h * 2);
      for (const yy of [-0.26, 0.1]) c.clearRect(-w, m.h * yy, w * 2, 2.4);
    });
  }
  ctx.restore();
}

// --- 7. Ambient ---

function ripple(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, max: number) {
  const a = (1 - k) * 0.5;
  if (a <= 0.01) return;
  const rx = 1.5 + max * k;
  ctx.strokeStyle = `rgba(200,222,242,${a.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(0,0,0,${(a * 0.55).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.8, rx, rx * 0.42, 0, 0, Math.PI);
  ctx.stroke();
}

function ambient(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const t = p.t;
  ctx.save();
  ctx.lineWidth = 1;
  // Drips: a drop falls, then rings spread where it lands.
  const fall = 0.42;
  for (const l of p.stage >= 2 ? [...LEAKS, ...LATER_LEAKS] : LEAKS) {
    const s = (t + l.phase) % l.period;
    if (s < fall) {
      const k = s / fall;
      const y = l.y0 + (l.y1 - l.y0) * k * k;
      ctx.fillStyle = `rgba(185,215,238,${(0.35 + 0.5 * k).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(l.x, y, 1.3, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const since = s - fall;
      const max = l.small ? 8 : 16;
      for (const lag of [0, 0.28]) {
        const k = (since - lag) / 1.3;
        if (k > 0 && k < 1) ripple(ctx, l.x, l.y1, k, max * (lag ? 0.75 : 1));
      }
    }
  }
  // Now and then a ring on still water; and the lamps' and moon's reflections shivering on its surface.
  const still = liveWater(p.world, p.stage);
  still.water.forEach((pd, i) => {
    const period = 3.6 + (i % 4) * 0.9;
    const k = ((t + i * 1.3) % period) / 1.6;
    if (k < 1) {
      const rand = rng(Math.floor((t + i * 1.3) / period) * 97 + i * 13);
      ripple(ctx, pd.c * C + (rand() - 0.5) * pd.w * 0.4, pd.r * C + (rand() - 0.5) * pd.h * 0.3, k, 11);
    }
  });
  if (!p.low) {
    surface(ctx, t, still);
    flames(ctx, p, t);
  }
  outflow(ctx, t);
  // The pump: its flywheel lurching round, steam from the valve.
  turnWheel(ctx, p.art, t * 1.6 + Math.sin(t * 1.6) * 0.9);
  const puff = texture("ovf:puff", 32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(220,220,228,0.8)");
    r.addColorStop(1, "rgba(220,220,228,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
  });
  if (puff)
    for (let i = 0; i < 3; i++) {
      const u = (((t * 0.35 + i / 3) % 1) + 1) % 1;
      const r = 7 + u * 13;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.34;
      ctx.drawImage(puff, PUMP.valve.x + Math.sin(t + i) * 4 + u * 8 - r, PUMP.valve.y - u * 26 - r, r * 2, r * 2);
    }
  ctx.restore();
}

/** The puddles of a stage with their moving glints, looked up once: the live layer builds nothing per frame. */
let live: { stage: number; water: ReturnType<typeof puddlesAt>; sheets: Array<Array<HTMLCanvasElement | null>> } | null = null;
function liveWater(world: World, stage: number) {
  if (live?.stage === stage) return live;
  const water = puddlesAt(stage);
  const lights = lightsFor(world);
  // The small ones make do with one sheet.
  live = { stage, water, sheets: water.map((pd) => (pd.w > 100 ? [0, 1] : [0]).map((n) => glints(pd.base, n, lights))) };
  return live;
}

/**
 * The water moving, gently: sheets of fine glints cut to each puddle, painted once, that slide a pixel or two past
 * each other and take turns to brighten. One or two small image draws a puddle a frame.
 */
function surface(ctx: CanvasRenderingContext2D, t: number, { water, sheets }: NonNullable<typeof live>) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < water.length; i++) {
    const pd = water[i];
    const W = pd.w * 1.3;
    const H = pd.h * 1.3;
    const beat = Math.sin(t * 0.8 + i * 1.9);
    for (let n = 0; n < sheets[i].length; n++) {
      const sheet = sheets[i][n];
      if (!sheet) continue;
      ctx.globalAlpha = 0.32 + 0.22 * (n ? beat : -beat);
      ctx.drawImage(sheet, pd.c * C - W / 2 + Math.sin(t * 0.55 + i + n * 2.4) * 2.2, pd.r * C - H / 2 + Math.sin(t * 0.7 + i * 0.7 + n * 1.6) * 0.7, W, H);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/** One of a puddle's two glint sheets: thin bright lenses, warm on the side a lamp is, cold elsewhere, faded out before its edge. */
function glints(pd: (typeof PUDDLES)[number], n: number, lights: RoomLight[]) {
  const S = 1.5;
  const W = pd.w * 1.3;
  const H = pd.h * 1.3;
  return texture(`ovf:glints-${pd.seed}-${n}`, Math.ceil(W * S), Math.ceil(H * S), (g) => {
    const x = pd.c * C;
    const y = pd.r * C;
    g.scale(S, S);
    g.translate(W / 2 - x, H / 2 - y);
    const rand = rng(pd.seed * 41 + n * 7 + 1);
    const count = Math.round(6 + (pd.w * pd.h) / 420);
    for (let i = 0; i < count; i++) {
      const gx = x + (rand() - 0.5) * pd.w * 0.86;
      const gy = y + (rand() - 0.5) * pd.h * 0.8;
      let color = "176,200,240";
      let a = 0.42;
      for (const l of lights) {
        const near = 1 - Math.hypot(l.x - gx, l.y - gy) / (l.r * 1.25);
        if (near > 0.28) {
          color = l.color;
          a = 0.42 + near * 0.5;
        }
      }
      g.fillStyle = `rgba(${color},${(a * (0.5 + rand() * 0.5)).toFixed(3)})`;
      g.beginPath();
      g.ellipse(gx, gy, 3 + rand() * 10, 0.45 + rand() * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = "destination-in";
    softly(g, 3, (c) => {
      c.fillStyle = "#000";
      puddlePath(c, pd, 0.88);
      c.fill();
    });
  });
}

/** A soft round glow, painted once and stamped at each flame. */
function flames(ctx: CanvasRenderingContext2D, p: RoomPaint, t: number) {
  if (!p.world.shelfCells.has("3,8") || !slot(p.art, "candles")) return;
  const glow = texture("ovf:flame", 64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,226,160,0.85)");
    r.addColorStop(0.25, "rgba(255,184,96,0.4)");
    r.addColorStop(1, "rgba(255,150,60,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  if (!glow) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  FLAMES.forEach((fl, i) => {
    const f = Math.sin(t * 6.1 + i * 2.3) * 0.5 + Math.sin(t * 13.7 + i * 5.1) * 0.3;
    const r = fl.r * (1 + f * 0.1);
    ctx.globalAlpha = 0.62 + f * 0.14;
    ctx.drawImage(glow, fl.x - r + f * 0.4, fl.y - r * 1.1, r * 2, r * 2.2);
  });
  ctx.restore();
}

/** The pump losing: a thin unsteady stream out of its burst outlet into the puddle below, and a trickle down the wall under each leak. */
function outflow(ctx: CanvasRenderingContext2D, t: number) {
  const { x, y, fall } = PUMP.mouth;
  const push = 0.75 + Math.sin(t * 2.3) * 0.18 + Math.sin(t * 5.9) * 0.07;
  const lx = x + 7 * push;
  ctx.strokeStyle = "rgba(168,196,226,0.42)";
  ctx.lineWidth = 2.2 * push;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(lx, y + 3, lx, fall);
  ctx.stroke();
  ctx.strokeStyle = "rgba(232,242,252,0.5)";
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.lineWidth = 1;
  ripple(ctx, lx, fall, (t * 0.9) % 1, 13);
  for (const lk of LEAKS) {
    if (lk.y0 > 0) continue;
    // Beads running down the stain below the joint.
    const u = (t * 0.6 + lk.phase) % 1;
    ctx.fillStyle = `rgba(200,222,242,${(0.5 * Math.sin(u * Math.PI)).toFixed(3)})`;
    ctx.fillRect(lk.x - 0.6, PIPE_Y + 4 + u * 7, 1.2, 2.4);
  }
}

/** Dust in the lamplight rising on the warm air, motes drifting down the moonbeams; steam off the pump. */
let emitterSet: Emitter[] | null = null;
function emitters(world: World): Emitter[] {
  if (emitterSet) return emitterSet;
  const lamps: Emitter[] = lightsFor(world).map((l) => ({
    count: 7,
    life: 7,
    color: "255,222,170",
    a: 0.5,
    size: 1.4,
    sway: 6,
    spawn: (rand) => {
      const ang = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * l.r * 0.42;
      return { x: l.x + Math.cos(ang) * d, y: l.y + Math.sin(ang) * d * 0.6 + 20, vx: (rand() - 0.5) * 2, vy: -5 - rand() * 4 };
    },
  }));
  const moon: Emitter[] = moonPatches().map((m) => ({
    count: 9,
    life: 9,
    color: "200,215,255",
    a: 0.42,
    size: 1.3,
    sway: 5,
    spawn: (rand) => {
      const along = 0.05 + rand() * 0.9;
      return { x: m.wx + (m.x - m.wx) * along + (rand() - 0.5) * 16, y: -6 + (m.y + 6) * along, vx: 0.8, vy: 2 + rand() * 2 };
    },
  }));
  const steam: Emitter = {
    count: 6,
    life: 2.6,
    color: "225,225,232",
    a: 0.16,
    size: 5,
    sway: 3,
    blend: "source-over",
    spawn: (rand) => ({ x: PUMP.valve.x + (rand() - 0.5) * 4, y: PUMP.valve.y, vx: 3 + rand() * 3, vy: -12 - rand() * 6 }),
  };
  emitterSet = [...lamps, ...moon, steam];
  return emitterSet;
}

/** The night's flooding: once it's well on, water also comes through the ceiling over the middle of the room. */
const LATER_LEAKS: typeof LEAKS = [{ x: 8.2 * C, y0: 3.2 * C, y1: 4.3 * C, period: 2.9, phase: 1.6 }];

// --- 10. Beyond the walls (portrait phones): the storey above, the flooded steps below. ---

/** Darker the further from the board: a band fades into the room's dark, so it never competes with play. */
function fadeAway(ctx: CanvasRenderingContext2D, x0: number, w: number, near: number, far: number, rgb: string, a: number) {
  const g = ctx.createLinearGradient(0, near, 0, far);
  g.addColorStop(0, `rgba(${rgb},0.12)`);
  g.addColorStop(1, `rgba(${rgb},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(x0, Math.min(near, far), w, Math.abs(far - near));
}

function beyond(ctx: CanvasRenderingContext2D, p: RoomPaint, ext: { t: number; b: number }) {
  const { world, art } = p;
  const { l, t, r, b } = FRAME;
  const x0 = -l;
  const w = world.w + l + r;
  if (ext.t) upperStorey(ctx, x0, w, -t, ext.t);
  if (ext.b) floodedSteps(ctx, art, x0, w, world.h + b, ext.b);
}

/**
 * Above the back wall: the room's upper storey. A string course, tall moonlit windows over the low ones,
 * shelving built in between, the pump's pipes climbing to the ceiling, a gallery rail higher up and the beams
 * of the ceiling lost in the dark; water running down the stone from a cracked pipe.
 */
function upperStorey(ctx: CanvasRenderingContext2D, x0: number, w: number, yb: number, h: number) {
  const top = yb - h;
  const stone = ctx.createLinearGradient(0, top, 0, yb);
  stone.addColorStop(0, "#060508");
  stone.addColorStop(1, "#1d1b22");
  ctx.fillStyle = stone;
  ctx.fillRect(x0, top, w, h);
  // Stone courses.
  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.lineWidth = 1;
  for (let y = yb - 8, row = 0; y > top; y -= 12, row++) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + w, y);
    ctx.stroke();
    for (let x = x0 + (row % 2 ? 17 : 0); x < x0 + w; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  // Built-in shelving between the windows, a different width each time.
  for (const [x, ww, rows, seed] of [
    [160, 120, 4, 3],
    [404, 30, 3, 7],
    [520, 66, 4, 11],
    [700, 70, 4, 17],
  ] as const) {
    const hh = Math.min(96, h - 16);
    if (hh < 30) break;
    ctx.fillStyle = "#090605";
    ctx.fillRect(x - 3, yb - 10 - hh - 3, ww + 6, hh + 6);
    bookcaseBay(ctx, x, yb - 10 - hh, ww, hh, seed, Math.max(2, Math.round((rows * hh) / 96)));
  }
  // Tall windows over the low ones, moonlight in them and a glow on the stone round them.
  for (const x of WINDOWS) {
    const ww = 40;
    const hh = Math.min(118, h - 20);
    if (hh < 30) break;
    const bot = yb - 12;
    const wt = bot - hh;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(x, wt + hh * 0.4, 4, x, wt + hh * 0.4, hh * 0.8);
    glow.addColorStop(0, "rgba(120,150,210,0.18)");
    glow.addColorStop(1, "rgba(120,150,210,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - hh, wt - hh * 0.4, hh * 2, hh * 1.8);
    ctx.restore();
    ctx.fillStyle = "#0b0a0d";
    roundRect(ctx, x - ww / 2 - 4, wt - 3, ww + 8, hh + 6, ww / 2);
    ctx.fill();
    const g = ctx.createLinearGradient(0, wt, 0, bot);
    g.addColorStop(0, "#b4c8ec");
    g.addColorStop(1, "#3a4a70");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - ww / 2, bot);
    ctx.lineTo(x - ww / 2, wt + ww / 2);
    ctx.arc(x, wt + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(x + ww / 2, bot);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#16121a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, wt);
    ctx.lineTo(x, bot);
    for (let k = 1; k < 4; k++) {
      const yy = wt + ww / 2 + ((bot - wt - ww / 2) * k) / 4;
      ctx.moveTo(x - ww / 2, yy);
      ctx.lineTo(x + ww / 2, yy);
    }
    ctx.stroke();
    ctx.fillStyle = "#4a3a30";
    ctx.fillRect(x - ww / 2 - 5, bot, ww + 10, 3);
  }
  // The pump's pipes climbing to the ceiling, bracketed to the wall.
  const cx = (PUMP.x0 + PUMP.x1) / 2;
  for (const px of [cx - 14, cx + 14]) {
    const g = ctx.createLinearGradient(px - 4, 0, px + 4, 0);
    g.addColorStop(0, "#4a2a16");
    g.addColorStop(0.5, "#b07a4a");
    g.addColorStop(1, "#3a2010");
    ctx.fillStyle = g;
    ctx.fillRect(px - 4, top, 8, h);
    for (let y = yb - 30; y > top; y -= 44) {
      ctx.fillStyle = "#2a1a10";
      ctx.fillRect(px - 6, y, 12, 4);
    }
  }
  // Rust and water down the stone from the cracked pipe joints.
  for (const x of [252, 590, 32]) {
    const g = ctx.createLinearGradient(0, top, 0, yb);
    g.addColorStop(0, "rgba(70,40,20,0.05)");
    g.addColorStop(1, "rgba(40,60,60,0.3)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 3, top, 6, h);
  }
  // A string course along the top of the wall below.
  ctx.fillStyle = "#2e2620";
  ctx.fillRect(x0, yb - 7, w, 7);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x0, yb - 7, w, 1.2);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x0, yb - 1.5, w, 1.5);
  // The gallery higher up: a walnut walkway edge and its railing.
  const gy = yb - 132;
  if (gy - 18 > top) {
    walnut(ctx, x0, gy, w, 8, 61, true, 0.8);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x0, gy + 8, w, 5);
    ctx.fillStyle = WALNUT_DARK;
    for (let x = x0 + 4; x < x0 + w; x += 9) ctx.fillRect(x, gy - 16, 3, 16);
    walnut(ctx, x0, gy - 19, w, 4, 62, true, 1);
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(x0, gy - 19, w, 1);
  }
  // Ceiling beams, nearly lost in the dark.
  for (let y = gy - 60; y > top; y -= 46) {
    ctx.fillStyle = "rgba(20,14,10,0.9)";
    ctx.fillRect(x0, y, w, 12);
    ctx.fillStyle = "rgba(255,220,180,0.05)";
    ctx.fillRect(x0, y + 11, w, 1);
  }
  fadeAway(ctx, x0, w, yb, top, "3,2,6", 0.82);
}

/**
 * Below the front ledge: the floor steps down into the deeper water of the lower stacks. Worn stone steps, then
 * boards under dark water, a toppled case and drifting books and pages, a lantern's reflection; all fading out.
 */
function floodedSteps(ctx: CanvasRenderingContext2D, art: Art, x0: number, w: number, y0: number, h: number) {
  const steps = 3;
  for (let i = 0; i < steps; i++) {
    const y = y0 + i * 10;
    const g = ctx.createLinearGradient(0, y, 0, y + 10);
    g.addColorStop(0, "#3e352f");
    g.addColorStop(1, "#1a1512");
    ctx.fillStyle = g;
    ctx.fillRect(x0, y, w, 10);
    ctx.fillStyle = "rgba(255,232,200,0.16)";
    ctx.fillRect(x0, y, w, 1);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    for (let x = x0 + (i * 23) % 60; x < x0 + w; x += 60) ctx.fillRect(x, y, 1, 10);
    ctx.fillStyle = "rgba(10,18,30,0.25)";
    ctx.fillRect(x0, y + 6, w, 4);
  }
  const wy = y0 + steps * 10;
  const wh = h - steps * 10;
  if (wh <= 0) return;
  // Boards under the water.
  const rand = rng(404);
  for (let y = wy; y < wy + wh; y += 12) {
    let x = x0 - rand() * 90;
    while (x < x0 + w) {
      const len = 60 + rand() * 110;
      ctx.fillStyle = `hsl(${(18 + rand() * 12).toFixed(1)},${(22 + rand() * 10).toFixed(1)}%,${(9 + rand() * 6).toFixed(1)}%)`;
      ctx.fillRect(x + 0.5, y + 0.5, len - 1, 11);
      x += len;
    }
  }
  // The water over them, deeper further down.
  const water = ctx.createLinearGradient(0, wy, 0, wy + wh);
  water.addColorStop(0, "rgba(14,28,48,0.55)");
  water.addColorStop(1, "rgba(6,12,22,0.85)");
  ctx.fillStyle = water;
  ctx.fillRect(x0, wy, w, wh);
  ctx.fillStyle = "rgba(170,196,236,0.22)";
  ctx.fillRect(x0, wy, w, 1);
  // What's in it: a toppled case, a stack going under, books and pages drifting.
  if (wh > 40) toppledCase(ctx, art, 120, wy + 26, 92, 71);
  if (wh > 60) bookStack(ctx, 610, wy + 44, 73, 5, 0.8);
  for (const [x, dy, rot, seed] of [
    [300, 20, 0.6, 3],
    [470, 40, -0.4, 5],
    [700, 22, 1.4, 7],
    [40, 60, -1.0, 9],
    [380, 80, 0.2, 11],
  ] as const)
    if (dy < wh - 8) lyingBook(ctx, art, x, wy + dy, rot, seed, 16, 0.9, true);
  for (const [x, dy, rot] of [
    [210, 32, 0.4],
    [540, 18, -0.8],
    [660, 70, 1.2],
  ] as const)
    if (dy < wh - 6) loosePage(ctx, x, wy + dy, rot, 8);
  // A lantern on a post standing in the water, and its light broken on the surface.
  const lx = 430;
  if (wh > 50) {
    ctx.fillStyle = "#2a1a10";
    ctx.fillRect(lx - 1.5, wy + 8, 3, 30);
    ctx.fillStyle = "#e6c36a";
    roundRect(ctx, lx - 4, wy + 2, 8, 10, 2);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(lx, wy + 8, 0, lx, wy + 8, 70);
    g.addColorStop(0, "rgba(255,190,110,0.35)");
    g.addColorStop(1, "rgba(255,190,110,0)");
    ctx.fillStyle = g;
    ctx.fillRect(lx - 70, wy - 10, 140, 90);
    ripplyStreak(ctx, lx, wy + 40, 8, 34, "255,196,120", 0.6);
    ctx.restore();
  }
  fadeAway(ctx, x0, w, y0, y0 + h, "3,2,6", 0.85);
}

const WALNUT_DARK = "#2c190f";

registerScene("overflow", {
  extension: beyond,
  frame: FRAME,
  floor,
  runner,
  carpet,
  architecture,
  props: (ctx, p, cells) => {
    props(ctx, p, cells);
    wayOut(ctx, p);
  },
  ownExit: true,
  shade,
  lights: lightsFor,
  ambient,
  emitters,
  damage: damageStage,
  grounding: { shadow: 0.5, light: 0.5 },
});
