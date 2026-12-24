/**
 * Meridian Nexus, Division 17, as a room (drawRoom.ts): the night floor of a megacorporation with a dangerous
 * research division. The Main Office is black marble and lacquer over a view of the city; the Records Archive is
 * steel plate, guide rails and numbered bays under a wall of cassettes; the Potion Lab is wet blue-green tile, lit
 * by its own vats, with something growing in the containment chamber. Glass partitions stand between them. The
 * brightest violet in the room is the runner's edge, so the route is what the eye finds first.
 *
 * A wing not open yet is the same room in the dark behind a red beam fence: its machines glow, and light from next
 * door falls through the glass. When it opens (between waves), the beams draw back into their posts, a light runs
 * down the new carpet, and the overheads come on bank by bank from the door inwards. Every way in is the
 * same security checkpoint: red where the fruit come in now, green where they've already been through.
 *
 * The pieces are the corporate kit (roomCorporate.ts). Each named slot draws its painting once the file is listed
 * in DELIVERED, and the kit's code until then. Nothing here changes a rule: the route, the blocked tiles and when
 * a wing opens are all read from the board.
 */
import { BOARDS, CELL, type Wing, type World } from "./engine";
import { addArt, fitImage, ready, registerScene, rng, texture, type Art, type Emitter, type Frame, type RoomLight, type RoomPaint } from "./drawRoom.ts";
import { wingOpen } from "./drawMeridian.ts";
import { doorHalo, doorwayLight } from "./roomDoors.ts";
import {
  ACID,
  ALARM,
  COLD,
  GO,
  TEAL,
  VIOLET,
  VIOLET_RUNNER,
  bayMark,
  beamFence,
  buttress,
  checkpoint,
  chemicalVat,
  cityWindow,
  containmentChamber,
  corporateRunner,
  crest,
  deskRug,
  executiveDesk,
  executiveDoor,
  gauge,
  floorRail,
  glow,
  hazard,
  headerTank,
  inlaidBorder,
  labBench,
  labFloorMaterial,
  layFloor,
  lightPool,
  lightStrip,
  lockerWall,
  panelFloorMaterial,
  partitionTile,
  picker,
  pipe,
  recordsTerminal,
  runnerLook,
  sampleRack,
  scanField,
  secureCabinet,
  specimen,
  specimenAt,
  steel,
  stoneMaterial,
  vatBubbles,
  vatSurface,
  wallPanel,
  wingSign,
} from "./roomCorporate.ts";

const C = CELL;
type Ctx = CanvasRenderingContext2D;

/**
 * Painted files that exist in public/sprites/meridian/ (name without .webp). None yet: the whole room is the
 * kit's code. Add a name when its file lands (the slots are listed in the notes' Meridian manifest).
 */
const DELIVERED: string[] = [];
addArt(Object.fromEntries(DELIVERED.map((n) => [`mer:${n}`, `sprites/meridian/${n}.webp`])));
const slot = (art: Art, name: string) => (ready(art[`mer:${name}`]) ? art[`mer:${name}`] : undefined);

/** The back wall we face, the dark flanks, and the ledge at the front. */
const FRAME: Frame = { l: 26, t: 72, r: 26, b: 22 };
const ROWS = 14;
/** Where each department's floor starts, its partition included on the left of it. */
const ARCHIVE_X = 6.5 * C;
const OFFICE_X = 13.5 * C;

type Piece = "desk" | "cabinet" | "terminal" | "vat" | "chamber" | "bench" | "rack";
/** The furniture: a piece, its top-left tile, its size in tiles, and which variant. Exactly the board's blocked tiles. */
export const FURNITURE: Array<{ piece: Piece; c: number; r: number; w: number; h: number; v: number }> = [
  { piece: "desk", c: 14, r: 0, w: 2, h: 1, v: 2 },
  { piece: "desk", c: 20, r: 4, w: 2, h: 1, v: 1 },
  { piece: "desk", c: 17, r: 9, w: 2, h: 1, v: 0 },
  { piece: "desk", c: 20, r: 13, w: 2, h: 1, v: 1 },
  ...(
    [
      [7, 0],
      [9, 0],
      [7, 3],
      [7, 6],
      [7, 7],
      [12, 5],
      [12, 9],
      [12, 10],
      [11, 13],
      [7, 13],
      [8, 13],
    ] as const
  ).map(([c, r], i) => ({ piece: "cabinet" as const, c, r, w: 1, h: 1, v: i + 1 })),
  ...(
    [
      [8, 0],
      [7, 4],
      [12, 6],
      [12, 13],
    ] as const
  ).map(([c, r], i) => ({ piece: "terminal" as const, c, r, w: 1, h: 1, v: i + 1 })),
  { piece: "chamber", c: 0, r: 6, w: 2, h: 2, v: 0 },
  { piece: "bench", c: 4, r: 13, w: 2, h: 1, v: 0 },
  { piece: "rack", c: 0, r: 0, w: 1, h: 1, v: 0 },
  { piece: "rack", c: 1, r: 0, w: 1, h: 1, v: 1 },
  // Vats: v picks the brew.
  { piece: "vat", c: 5, r: 1, w: 1, h: 1, v: 0 },
  { piece: "vat", c: 5, r: 2, w: 1, h: 1, v: 1 },
  { piece: "vat", c: 5, r: 6, w: 1, h: 1, v: 2 },
  { piece: "vat", c: 0, r: 12, w: 1, h: 1, v: 0 },
  { piece: "vat", c: 0, r: 13, w: 1, h: 1, v: 2 },
  { piece: "vat", c: 1, r: 13, w: 1, h: 1, v: 1 },
];
const BREWS = [ACID, TEAL, VIOLET];
const AMBER = "255,172,72";
const VATS = FURNITURE.filter((f) => f.piece === "vat");
const TERMINALS = FURNITURE.filter((f) => f.piece === "terminal");
const CHAMBER = FURNITURE.find((f) => f.piece === "chamber")!;

const wingsOf = (world: World) => BOARDS[world.hud.map].wings ?? [];
const isLab = (w: Wing) => w.id === "lab";

/** The ways in, inner first: the last one is where the fruit come in now. */
export function doorways(world: World): Array<[number, number]> {
  return [BOARDS[world.hud.map].corners[0], ...wingsOf(world).filter((w) => wingOpen(world, w)).map((w) => w.corners[0])];
}

/** A wing's part of the picture: its columns, the wall above them, and the lab's outer wall. */
const span = (w: Wing) => (isLab(w) ? { x0: -FRAME.l, x1: 6 * C + 18 } : { x0: 7 * C - 4, x1: 13 * C + 18 });

// --- A wing opening: the lights come on. ---

/** Seconds: the barrier drops, then a bank of lights every BANK s from the door inwards. */
const DROP = 0.6;
const BANK = 0.24;
const BANKS = 7;
const OPENING = DROP + BANK * BANKS + 0.9;
/** With reduced motion nothing sweeps or flickers: the room is simply open and its light rises over this long. */
const REDUCED_RISE = 1.2;

interface Seen {
  open: number;
  wave: number;
  /** The wing that has just opened, until its lights are up. */
  wing: Wing | null;
  /** When its lights started (seconds), or null while a choice screen still covers the board. */
  from: number | null;
}
const seen = new WeakMap<World, Seen>();
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

/**
 * The wing opening just now and how far along it is (0 while the player is still choosing on the screen over the
 * board, so the lights wait for them), or null. A resumed or restarted night just shows its rooms as they are.
 */
export function opening(world: World): { wing: Wing; t: number } | null {
  const open = wingsOf(world).filter((w) => wingOpen(world, w));
  const wave = world.hud.wave;
  let s = seen.get(world);
  if (!s) {
    s = { open: open.length, wave, wing: null, from: null };
    seen.set(world, s);
  }
  if (open.length !== s.open) {
    s.wing = open.length === s.open + 1 && Math.abs(wave - s.wave) <= 1 ? open[open.length - 1] : null;
    s.from = null;
    s.open = open.length;
  }
  s.wave = wave;
  if (!s.wing) return null;
  if (s.from === null) {
    if (world.hud.phase !== "combat" && (world.hud.offer.length || world.hud.draftOffer.length)) return { wing: s.wing, t: 0 };
    s.from = now();
  }
  const t = now() - s.from;
  if (t > OPENING) {
    s.wing = null;
    return null;
  }
  return { wing: s.wing, t };
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** How lit bank `i` is, `t` seconds in: up quickly, one soft dip as the tube catches, then steady. */
const bankLight = (t: number, i: number) => {
  const u = clamp((t - DROP - i * BANK) / 0.5);
  return u < 0.45 ? u / 0.45 : u < 0.65 ? 1 - ((u - 0.45) / 0.2) * 0.35 : 0.65 + ((u - 0.65) / 0.35) * 0.35;
};

// --- Light ---

function lightsFor(world: World): RoomLight[] {
  const out: RoomLight[] = [];
  const add = (c: number, r: number, rad: number, color: string, a: number) => {
    if (a > 0.005) out.push({ x: c * C, y: r * C, r: rad, color, a, flicker: 0.02 });
  };
  const lifting = opening(world);
  const up = (w: Wing) => (lifting?.wing === w ? clamp((lifting.t - (world.reduced ? 0 : DROP)) / (world.reduced ? REDUCED_RISE : BANK * BANKS)) : 1);
  add(16, 3.5, 200, COLD, 0.2);
  add(19.5, 8.5, 215, COLD, 0.19);
  add(16.5, 12, 180, COLD, 0.15);
  for (const w of wingsOf(world)) {
    if (!wingOpen(world, w)) continue;
    const k = up(w);
    if (isLab(w)) {
      add(1, 7, 190, VIOLET, 0.2 * k);
      add(4, 4, 175, TEAL, 0.12 * k);
      add(3, 12, 185, ACID, 0.09 * k);
    } else {
      add(9.5, 3, 200, COLD, 0.17 * k);
      add(9.5, 9.5, 210, COLD, 0.17 * k);
    }
  }
  return out;
}

// --- 1. Floors and the runner ---

function floor(ctx: Ctx, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  ctx.fillStyle = "#0b0c11";
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  layFloor(ctx, slot(art, "floor-lab") ?? labFloorMaterial(), 0, 0, ARCHIVE_X, H);
  layFloor(ctx, slot(art, "floor-archive") ?? panelFloorMaterial(), 7 * C, 0, OFFICE_X - 7 * C, H);
  layFloor(ctx, slot(art, "floor-office") ?? stoneMaterial(), 14 * C, 0, W - 14 * C, H);
  for (const c of [6, 13]) {
    ctx.fillStyle = "#12141b";
    ctx.fillRect(c * C, 0, C, H);
  }
  labMarks(ctx, H);
  archiveMarks(ctx, H);
  inlaidBorder(ctx, OFFICE_X + 24, 0, W - OFFICE_X - 24, H);
  // Overhead light, lying on the floor in separate pools: white in the office, cooler in the aisles, green-blue in the lab.
  for (const [c, r, rx, ry, rgb, a] of [
    [17.2, 4.4, 150, 100, "236,238,255", 0.5],
    [18.4, 8.2, 165, 110, "236,238,255", 0.42],
    [17.6, 12.6, 150, 80, "236,238,255", 0.4],
    [9.4, 2.2, 95, 90, "206,226,255", 0.5],
    [9.2, 6.4, 100, 110, "206,226,255", 0.5],
    [9.4, 11.6, 110, 90, "206,226,255", 0.5],
    [2.6, 1.9, 120, 80, "190,255,246", 0.44],
    [3.2, 5.6, 110, 110, "190,255,246", 0.44],
    [2.8, 11, 130, 100, "190,255,246", 0.44],
  ] as const)
    lightPool(ctx, c * C, r * C, rx, ry, rgb, a);
  // The division's mark, a steel hexagon let into the stone inside the route's last turn.
  ctx.save();
  ctx.translate(18 * C, 7.9 * C);
  for (const [q, a] of [
    [44, 0.4],
    [38, 0.18],
    [17, 0.32],
  ]) {
    ctx.strokeStyle = `rgba(170,182,215,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) ctx[i ? "lineTo" : "moveTo"](Math.cos((i * Math.PI) / 3) * q, Math.sin((i * Math.PI) / 3) * q);
    ctx.stroke();
  }
  ctx.restore();
  for (const f of FURNITURE) if (f.piece === "desk" && f.r > 0) deskRug(ctx, f.c * C, f.r * C);
  // The marble's polish: each pane of the windows again on the floor below it, fading as it comes forward.
  for (const [x, w] of WINDOWS)
    for (let q = x + 3; q < x + w - 20; q += w / 3) {
      const g = ctx.createLinearGradient(0, 0, 0, 170);
      g.addColorStop(0, "rgba(150,166,232,0.24)");
      g.addColorStop(1, "rgba(150,166,232,0)");
      ctx.fillStyle = g;
      ctx.fillRect(q, 0, w / 3 - 6, 170);
    }
}

/** The office's windows on the city, either side of the company's mark: left edge and width. */
const WINDOWS = [
  [688, 126],
  [916, 126],
] as const;

/** The archive's floor: rails for the machinery that shifts the stacks, and a painted bay round each group of them. */
function archiveMarks(ctx: Ctx, H: number) {
  for (const x of [8 * C + 9, 12 * C - 9]) floorRail(ctx, x, 0, H);
  for (const [c, r, w, h, code] of [
    [7, 3, 1, 2, "A2"],
    [7, 6, 1, 2, "A3"],
    [12, 5, 1, 2, "B1"],
    [12, 9, 1, 2, "B2"],
    [7, 0, 3, 1, "A1"],
  ] as const)
    bayMark(ctx, c * C - 1, r * C - 1, w * C + 2, h * C + 2, code);
}

/** The lab's floor: feed pipes along its walls, old spills still faintly lit, and the chamber's painted exclusion zone. */
function labMarks(ctx: Ctx, H: number) {
  for (const [x, y, r, rgb] of [
    [70, 520, 46, ACID],
    [240, 560, 44, TEAL],
  ] as const)
    glow(ctx, x, y, r, rgb, 0.15);
  // Down the partition to its three vats, and down the outer wall to the chamber and the corner vats.
  pipe(ctx, [[5.93 * C, -4], [5.93 * C, 6.6 * C]], 7, "#4f7f80");
  pipe(ctx, [[7, -4], [7, 7 * C]], 8, "#6d5f96");
  pipe(ctx, [[7, 7.9 * C], [7, H - 20]], 7, "#5f8a68");
  const zone = { x: 2, y: 5.72 * C, w: 2.16 * C, h: 2.5 * C };
  hazard(ctx, zone.x + zone.w, zone.y, 5, zone.h, "#b8962f");
  hazard(ctx, zone.x, zone.y + zone.h, zone.w + 5, 5, "#b8962f");
}

function runner(ctx: Ctx, p: RoomPaint): boolean {
  return corporateRunner(ctx, p.world, FRAME, runnerLook(p.world, VIOLET_RUNNER));
}

// --- 3. Architecture ---

function architecture(ctx: Ctx, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  const { l, t, r, b } = FRAME;
  // The walls' shadows on the floor.
  const shadow = ctx.createLinearGradient(0, 0, 0, 34);
  shadow.addColorStop(0, "rgba(0,0,0,0.6)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, W, 34);
  backWall(ctx, art, W, t);
  // The flanks: ribbed dark steel with a light line at the floor.
  for (const x of [-l, W]) {
    const w = x < 0 ? l : r;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#191c26");
    g.addColorStop(0.5, "#2b303e");
    g.addColorStop(1, "#191c26");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, H + b);
    for (let y = 0; y < H; y += C) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(x, y, w, 1.5);
      ctx.fillStyle = "rgba(120,140,200,0.16)";
      ctx.fillRect(x + 9, y + 8, 8, 32);
    }
  }
  lightStrip(ctx, -4, 0, 2, H, TEAL, 0.3, 6);
  lightStrip(ctx, W + 2, 0, 2, H, COLD, 0.35, 6);
  // The ledge at the front.
  const ledge = ctx.createLinearGradient(0, H, 0, H + b);
  ledge.addColorStop(0, "#39404f");
  ledge.addColorStop(0.5, "#1a1d27");
  ledge.addColorStop(1, "#0d0e13");
  ctx.fillStyle = ledge;
  ctx.fillRect(-l, H, W + l + r, b);
  lightStrip(ctx, 0, H + 5, W, 1.6, COLD, 0.32, 4);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  for (let x = 0; x < W; x += C) ctx.fillRect(x, H + 10, 2, b - 10);
}

/** The wall we face: the lab's header tanks, the archive's lockers, the office's windows on the city. */
function backWall(ctx: Ctx, art: Art, W: number, t: number) {
  const top = -t;
  ctx.fillStyle = "#12141b";
  ctx.fillRect(-FRAME.l, top, W + FRAME.l + FRAME.r, t);
  const painted = slot(art, "wall-panel");
  for (let x = -FRAME.l; x < W + FRAME.r; x += C) {
    if (painted) ctx.drawImage(painted, x, top + 10, C, t - 14);
    else wallPanel(ctx, x, top + 10, C, t - 14);
  }
  WINDOWS.forEach(([x, w], i) => cityWindow(ctx, x, top + 12, w, 48, 3 + i * 4));
  crest(ctx, 822, top + 11, 86, 52);
  lockerWall(ctx, 342, top + 17, 17, 3, 5);
  // The rail its picker runs on.
  steel(ctx, 338, top + 10, 284, 4, 1.7);
  // The lab's feed line behind its tanks, a gauge between each two.
  pipe(ctx, [[-20, top + 56], [6 * C + 6, top + 56]], 8, "#5c6878");
  ([ACID, VIOLET, TEAL, VIOLET] as const).forEach((rgb, i) => headerTank(ctx, 14 + i * 66, top + 14, 44, 48, rgb));
  for (let i = 0; i < 3; i++) gauge(ctx, 69 + i * 66, top + 34, 6, -2.4 + i * 0.8);
  // Buttresses where the partitions meet the wall.
  for (const x of [6 * C + 13, 13 * C + 13]) buttress(ctx, x, top + 4, 22, t - 6, COLD);
  lightStrip(ctx, -FRAME.l + 6, top + 4, 290, 3, TEAL, 0.75);
  lightStrip(ctx, 342, top + 4, 270, 3, COLD, 0.9);
  lightStrip(ctx, 684, top + 4, 360, 3, COLD, 1);
  // Skirting: steel, with one thin light.
  steel(ctx, -FRAME.l, -8, W + FRAME.l + FRAME.r, 8, 0.95);
  lightStrip(ctx, -FRAME.l, -3, W + FRAME.l + FRAME.r, 1.4, VIOLET, 0.6, 5);
}

// --- 4. Furniture and partitions, on the blocked tiles ---

/** The vat's painting in each brew: only its coloured liquid takes the tint, steel has no hue to change. */
function vatPainting(img: HTMLImageElement, v: number) {
  return texture(`mer:vat:${v}`, 128, 128, (g) => {
    fitImage(g, img, 64, 64, 128, 128);
    g.globalCompositeOperation = "hue";
    g.fillStyle = `rgb(${BREWS[v]})`;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = "destination-in";
    fitImage(g, img, 64, 64, 128, 128);
  });
}

function props(ctx: Ctx, p: RoomPaint) {
  const { world, art } = p;
  const standing = new Set((BOARDS[world.hud.map].shelves ?? []).map(([c, r]) => `${c},${r}`));
  for (const f of [...FURNITURE].sort((a, b) => a.r + a.h - b.r - b.h)) {
    const x = f.c * C;
    const y = f.r * C;
    for (let c = f.c; c < f.c + f.w; c++) for (let r = f.r; r < f.r + f.h; r++) standing.delete(`${c},${r}`);
    const img = slot(art, f.piece);
    if (img) {
      const pic = f.piece === "vat" ? vatPainting(img, f.v) : null;
      if (pic) ctx.drawImage(pic, x, y, C, C);
      else fitImage(ctx, img, x + (f.w * C) / 2, y + (f.h * C) / 2, f.w * C, f.h * C);
      if (f.piece === "vat") glow(ctx, x + C / 2, y + C / 2, 60, BREWS[f.v], 0.35);
    } else if (f.piece === "desk") executiveDesk(ctx, x, y, f.v);
    else if (f.piece === "cabinet") secureCabinet(ctx, x, y, f.v);
    else if (f.piece === "terminal") recordsTerminal(ctx, x, y, f.v);
    else if (f.piece === "vat") chemicalVat(ctx, x, y, BREWS[f.v]);
    else if (f.piece === "chamber") containmentChamber(ctx, x, y);
    else if (f.piece === "bench") labBench(ctx, x, y);
    else sampleRack(ctx, x, y, f.v);
  }
  // The partitions: whole columns, but for the doorway once there's carpet through it.
  const wall = slot(art, "partition");
  for (const k of standing) {
    const [c, r] = k.split(",").map(Number);
    if (c !== 6 && c !== 13) {
      // Another layout of the room: a cabinet on anything the list above doesn't know.
      secureCabinet(ctx, c * C, r * C, c * 13 + r);
      continue;
    }
    if (world.pathCells.has(k)) continue;
    const lit = c === 13 || wingsOf(world).some((w) => !isLab(w) && wingOpen(world, w));
    if (wall) ctx.drawImage(wall, c * C, r * C, C, C);
    else partitionTile(ctx, c * C, r * C, world.pathCells.has(`${c},${r + 1}`), lit);
  }
  exitDoor(ctx, p);
}

/** The executive access door on the runner's last tile, under any tower beside it. */
function exitDoor(ctx: Ctx, p: RoomPaint) {
  const end = p.world.points[p.world.points.length - 1];
  const x = end.x - 32;
  const y = end.y - 60;
  doorHalo(ctx, x + 29, y + 40, 64, 84, GO, 0.34);
  const img = slot(p.art, "exit");
  if (img) fitImage(ctx, img, x + 29, y + 41, 58, 82);
  else executiveDoor(ctx, x, y, 58, 82);
  // Lit from its own frame in the green that means "open" everywhere on this board, and named.
  for (const q of [x - 1, x + 56]) lightStrip(ctx, q, y + 14, 3, 66, GO, 0.95, 9);
  lightStrip(ctx, x + 2, y + 82, 54, 2.5, GO, 1, 12);
  litSign(ctx, x + 29, y - 5, 46, "EXIT", GO);
}

/** A small lit sign over a doorway. The words help up close; the lit colour does the work on a phone. */
function litSign(ctx: Ctx, x: number, y: number, w: number, text: string, rgb: string) {
  glow(ctx, x, y, w * 0.8, rgb, 0.4);
  ctx.fillStyle = "#07090e";
  ctx.fillRect(x - w / 2 - 1.5, y - 8.5, w + 3, 17);
  ctx.fillStyle = `rgba(${rgb},0.95)`;
  ctx.fillRect(x - w / 2, y - 7, w, 14);
  ctx.fillStyle = "#07130d";
  ctx.font = "800 11px 'Outfit Variable', Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.8);
}

/** Draw something round a doorway. The way in on the west edge has no wall tile, so it's squeezed into the frame. */
function atDoor(ctx: Ctx, c: number, r: number, paint: (x: number, y: number) => void) {
  if (c > 0) return paint(c * C, r * C);
  ctx.save();
  ctx.translate(-FRAME.l, 0);
  ctx.scale(FRAME.l / 50, 1);
  paint(1, r * C);
  ctx.restore();
}

// --- 5. Shade, the closed wings and the checkpoints ---

function shade(ctx: Ctx, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  const v = ctx.createRadialGradient(W * 0.6, H * 0.5, W * 0.36, W * 0.5, H * 0.5, W * 0.72);
  v.addColorStop(0, "rgba(4,4,12,0)");
  v.addColorStop(1, "rgba(4,4,12,0.34)");
  ctx.fillStyle = v;
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  const shut = wingsOf(world).filter((w) => !wingOpen(world, w));
  for (const w of shut) {
    // Only the next wing to open is lit from the open side; one behind it is darker still.
    const far = w !== shut[0];
    darken(ctx, w, far ? 1.18 : 1);
    if (!far) throughGlass(ctx, w, 1);
    ownGlow(ctx, w, far ? 0.8 : 1);
  }
  const m = ctx.getTransform();
  const px = signSize(p.fit ?? Math.hypot(m.a, m.b));
  for (const w of shut) {
    barrier(ctx, world, w, 1);
    sign(ctx, w, px, 1);
  }
  const ways = doorways(world);
  const booth = slot(art, "checkpoint");
  ways.forEach(([c, r], i) =>
    atDoor(ctx, c, r, (x, y) => {
      if (booth) ctx.drawImage(booth, x, y - C, C, 3 * C);
      else checkpoint(ctx, x, y);
      scanField(ctx, x, y, i === ways.length - 1);
    }),
  );
  // Cold light from the corridor, falling in along the runner where the fruit come in now.
  const live = ways[ways.length - 1];
  if (live) {
    const [c, r] = live;
    doorwayLight(ctx, c > 0 ? (c + 1) * C : 0, r * C, (r + 1) * C, 3.4 * C, COLD, 0.6);
    if (c > 0) litSign(ctx, (c + 0.5) * C, r * C - 51, 46, "ENTRY", ALARM);
  }
}

/**
 * A wing with its lights out: a dark blue wash, thinner by its inner wall, so the room still shows through it. `k`
 * scales it; `x` and `wide` limit it to one bank of lights.
 */
function darken(ctx: Ctx, w: Wing, k: number, x = span(w).x0, wide = span(w).x1 - span(w).x0) {
  const { x0, x1 } = span(w);
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, `rgba(7,8,26,${(0.6 * k).toFixed(3)})`);
  g.addColorStop(1, `rgba(10,12,34,${(0.48 * k).toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(x, -FRAME.t, wide, ROWS * C + FRAME.t);
}

/** Light from the open room next door, falling through the partition's panes across a dark wing's floor. */
function throughGlass(ctx: Ctx, w: Wing, k: number) {
  const x = span(w).x1 - 20;
  const reach = 150;
  const g = ctx.createLinearGradient(x, 0, x - reach, 0);
  g.addColorStop(0, `rgba(176,196,255,${(0.2 * k).toFixed(3)})`);
  g.addColorStop(1, "rgba(176,196,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let r = 0; r < ROWS - 2; r += 2) {
    const y = r * C + 14;
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 38);
    ctx.lineTo(x - reach, y + 38 + 66);
    ctx.lineTo(x - reach, y + 52);
  }
  ctx.fill();
}

/** What still glows in a dark wing: screens on standby and lock lights, or the vats and what's in the chamber. */
function ownGlow(ctx: Ctx, w: Wing, k: number) {
  if (isLab(w)) {
    for (const f of VATS) {
      const x = f.c * C + C / 2;
      const b = f.r * C + 41;
      const rgb = BREWS[f.v];
      const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      g.addColorStop(0, `rgba(${rgb},${(0.16 * k).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(${rgb},${(0.6 * k).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb},${(0.16 * k).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, b - 31, 32, 28);
      glow(ctx, x, b - 10, 50, rgb, 0.3 * k);
    }
    const x = (CHAMBER.c + 1) * C;
    const y = CHAMBER.r * C;
    const g = ctx.createLinearGradient(x - 36, 0, x + 36, 0);
    g.addColorStop(0, `rgba(${VIOLET},${(0.12 * k).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(${VIOLET},${(0.6 * k).toFixed(3)})`);
    g.addColorStop(1, `rgba(${VIOLET},${(0.12 * k).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - 36, y + 26, 72, 54);
    glow(ctx, x, y + 54, 125, VIOLET, 0.36 * k);
    [ACID, VIOLET, TEAL, VIOLET].forEach((rgb, i) => glow(ctx, 36 + i * 66, -30, 38, rgb, 0.32 * k));
    return;
  }
  for (const f of TERMINALS) {
    const x = f.c * C + C / 2;
    const y = f.r * C + 24;
    ctx.fillStyle = `rgba(214,226,255,${(0.8 * k).toFixed(3)})`;
    ctx.fillRect(x - 13.5, y - 7.5, 27, 15);
    glow(ctx, x, y, 34, COLD, 0.42 * k);
    if (f.r === ROWS - 1) continue;
    // The screen's light falling on the floor in front of it.
    const g = ctx.createLinearGradient(0, y + 22, 0, y + 64);
    g.addColorStop(0, `rgba(170,190,255,${(0.2 * k).toFixed(3)})`);
    g.addColorStop(1, "rgba(170,190,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 22);
    ctx.lineTo(x + 12, y + 22);
    ctx.lineTo(x + 30, y + 64);
    ctx.lineTo(x - 30, y + 64);
    ctx.fill();
  }
  for (const f of FURNITURE) {
    if (f.piece !== "cabinet") continue;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(${(f.v + i) % 4 ? VIOLET : ALARM},${(0.95 * k).toFixed(3)})`;
      ctx.fillRect(f.c * C + 35, f.r * C + 18 + i * 10, 3, 3);
    }
  }
}

/** The beam fence on a closed wing's inner wall, open where the fruit already come through that wall. */
function barrier(ctx: Ctx, world: World, w: Wing, a: number, cut = 0) {
  const [c, r] = w.corners[w.corners.length - 1];
  const fed = world.pathCells.has(`${c},${r}`);
  beamFence(ctx, c * C + 5, ROWS, fed ? r : -1, a, cut);
}

/**
 * The sign's letters, in world px, so its small line is about 11 CSS px on a phone (a 22-tile board is a third of
 * its size there) without covering half the wing on a desktop. `scale` is the painted layer's, at most half a step
 * over what's on screen.
 */
export function signSize(scale: number, dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 1) {
  const css = Math.max(0.2, (scale - 0.5) / Math.max(1, dpr));
  return Math.round(Math.min(38, Math.max(19, 13.5 / css)));
}

function sign(ctx: Ctx, w: Wing, px: number, a: number, openNow = false) {
  const lab = isLab(w);
  // On clear floor: over the lab's chamber, and below the archive's inner cabinets.
  const x = lab ? 3 * C : 9.5 * C;
  const y = lab ? 4.35 * C : 10.1 * C;
  const name = lab ? "POTION LAB" : w.name.replace(/^the /, "").toUpperCase();
  const room = lab ? 6 * C - 8 : 5 * C - 6;
  wingSign(ctx, x, y, name, openNow ? "Open" : `After wave ${w.from - 1}`, px, room, openNow ? GO : VIOLET, a);
}

// --- 7. What moves ---

function ambient(ctx: Ctx, p: RoomPaint) {
  const { world, t } = p;
  const wings = wingsOf(world);
  const lab = wings.find(isLab);
  const lifting = opening(world);
  if (lifting) lightsUp(ctx, p, lifting.wing, lifting.t);
  const dark = Boolean(lab) && (!wingOpen(world, lab!) || (lifting?.wing === lab && lifting!.t < DROP + BANK * 5));
  hangSpecimen(ctx, t, dark);
  runPicker(ctx, world, p.low ? 0 : t);
  if (!p.low) {
    // The liquids: only the kit's own vats have a surface to rock (a painted vat keeps its own).
    if (!dark) {
      const drawn = !slot(p.art, "vat");
      VATS.forEach((f, i) => {
        if (drawn) vatSurface(ctx, f.c * C, f.r * C, t, i + 1, BREWS[f.v]);
        vatBubbles(ctx, f.c * C, f.r * C, t, i + 1);
      });
      // The chamber's warning light, breathing slowly at its foot.
      glow(ctx, (CHAMBER.c + 1) * C + 10, (CHAMBER.r + 2) * C - 7, 26, AMBER, 0.32 + 0.22 * Math.sin(t * 1.4));
    }
    // The records terminals' cursors.
    if (t % 1.2 < 0.6)
      for (const f of TERMINALS) {
        ctx.fillStyle = "rgba(20,30,70,0.85)";
        ctx.fillRect(f.c * C + 13, f.r * C + 28.5, 4, 1.4);
      }
  }
  // The scanner sweeping the way in.
  const ways = doorways(world);
  const [c, r] = ways[ways.length - 1];
  atDoor(ctx, c, r, (x, y) => {
    const q = y + 5 + (0.5 + 0.5 * Math.sin(t * 2.4)) * 36;
    ctx.fillStyle = `rgba(${ALARM},0.25)`;
    ctx.fillRect(x + 11, q - 3, 26, 7);
    ctx.fillStyle = "rgba(255,190,190,0.9)";
    ctx.fillRect(x + 11, q, 26, 1.4);
  });
}

/** The picker on the archive's back wall: every few seconds it slides to another cassette and reaches down to it. */
function runPicker(ctx: Ctx, world: World, t: number) {
  const archive = wingsOf(world).find((w) => !isLab(w));
  const open = !archive || wingOpen(world, archive);
  const lap = open ? t / 7 : 0;
  const n = Math.floor(lap);
  const u = lap - n;
  const stop = (i: number) => 362 + ((i * 7 + 3) % 15) * 16.4;
  const ease = (v: number) => v * v * (3 - 2 * v);
  const x = stop(n) + (stop(n + 1) - stop(n)) * ease(clamp(u / 0.4));
  const reach = Math.min(clamp((u - 0.42) / 0.14), clamp((0.96 - u) / 0.14));
  ctx.save();
  if (!open) ctx.globalAlpha *= 0.4;
  picker(ctx, x, -FRAME.t + 11, 4 + ease(reach) * 13 * ((n * 5 + 1) % 3));
  ctx.restore();
}

function hangSpecimen(ctx: Ctx, t: number, dark: boolean) {
  const at = specimenAt(CHAMBER.c * C, CHAMBER.r * C);
  specimen(ctx, at.x, at.y, t, dark);
}

/**
 * A wing coming on: the layers under this already show it open, so the dark is laid back over it and lifted a bank
 * at a time from the door inwards. The beams draw back into their posts, the door's scanner turns green, a light
 * runs down the new carpet and the sign unlocks. Low mode lifts the dark all together and runs nothing.
 */
function lightsUp(ctx: Ctx, p: RoomPaint, w: Wing, t: number) {
  const { x0, x1 } = span(w);
  const h = ROWS * C + FRAME.t;
  const wide = (x1 - x0) / BANKS;
  const all = clamp((t - DROP) / (BANK * BANKS));
  if (p.low) {
    if (all < 1) darken(ctx, w, 1 - all);
  } else {
    for (let i = 0; i < BANKS; i++) {
      const k = bankLight(t, i);
      const x = x1 - (i + 1) * wide;
      if (k < 1) darken(ctx, w, 1 - k, x, wide + 0.5);
      // The bank's own tubes flaring as they catch, and their reflection in the floor.
      const flash = clamp(1 - Math.abs(t - DROP - i * BANK - 0.22) / 0.34);
      if (flash > 0) {
        const rgb = isLab(w) ? TEAL : COLD;
        const g = ctx.createLinearGradient(x, 0, x + wide, 0);
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(0.5, `rgba(${rgb},${(0.26 * flash).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x, -FRAME.t, wide, h);
        ctx.fillStyle = `rgba(255,255,255,${(0.36 * flash).toFixed(3)})`;
        for (let r = 1; r < ROWS; r += 3) ctx.fillRect(x + wide / 2 - 1.5, r * C, 3, 1.4 * C);
      }
    }
    if (all < 1) {
      throughGlass(ctx, w, 1 - all);
      ownGlow(ctx, w, 1 - all);
    }
    if (t > DROP) runLight(ctx, w, clamp((t - DROP) / (BANK * BANKS + 0.5)));
  }
  if (t < DROP) barrier(ctx, p.world, w, 1, clamp(t / DROP));
  // The inner door, passed: one soft green breath.
  const breath = Math.sin(clamp((t - DROP * 0.6) / 1.1) * Math.PI);
  if (breath > 0) {
    const [c, r] = w.corners[w.corners.length - 1];
    glow(ctx, (c + 0.5) * C, (r + 0.5) * C, 110, GO, 0.45 * breath);
  }
  const m = ctx.getTransform();
  const gone = 1 - clamp((t - OPENING + 0.7) / 0.7);
  if (gone > 0) sign(ctx, w, signSize(p.fit ?? Math.hypot(m.a, m.b) + 0.25), gone, t > DROP * 0.5);
}

/** A light running along a new wing's carpet, from the inner door out to where the fruit will now come in. */
function runLight(ctx: Ctx, w: Wing, u: number) {
  if (u >= 1) return;
  const pts = [...w.corners].reverse().map(([c, r]) => [(c + 0.5) * C, (r + 0.5) * C]);
  const tail = 150;
  let long = 0;
  for (let i = 1; i < pts.length; i++) long += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x, y));
  // Three lengths laid over one another, so the front is brightest and the tail fades.
  for (const [len, lw, css] of [
    [tail, 38, `rgba(${VIOLET},0.22)`],
    [tail * 0.6, 24, "rgba(206,184,255,0.24)"],
    [tail * 0.3, 9, "rgba(255,255,255,0.6)"],
  ] as const) {
    ctx.setLineDash([len, long + tail * 3]);
    ctx.lineDashOffset = -(u * (long + tail) - len);
    ctx.lineWidth = lw;
    ctx.strokeStyle = css;
    ctx.stroke();
  }
  ctx.restore();
}

// --- 8. Particles: vapour off the vats, once the lab is open. ---

const NONE: Emitter[] = [];
let vapour: Emitter[] | null = null;
function emitters(world: World): Emitter[] {
  const lab = wingsOf(world).find(isLab);
  if (!lab || !wingOpen(world, lab)) return NONE;
  vapour ??= BREWS.map((rgb, v) => {
    const from = VATS.filter((f) => f.v === v);
    return {
      count: 7,
      life: 4,
      color: rgb,
      a: 0.3,
      size: 2,
      sway: 4,
      spawn: (rand) => {
        const f = from[Math.floor(rand() * from.length)];
        return { x: f.c * C + 14 + rand() * 20, y: f.r * C + 8, vx: (rand() - 0.5) * 3, vy: -5 - rand() * 5 };
      },
    };
  });
  return vapour;
}

// --- 10. Beyond the walls (portrait phones): more floors of the tower above, the atrium below. ---

function beyond(ctx: Ctx, p: RoomPaint, ext: { t: number; b: number }) {
  const { l, t, r, b } = FRAME;
  const x0 = -l;
  const w = p.world.w + l + r;
  if (ext.t) towerFloors(ctx, x0, w, -t, ext.t);
  if (ext.b) atrium(ctx, x0, w, p.world.h + b, ext.b);
}

const veil = (ctx: Ctx, x0: number, w: number, near: number, far: number, a0: number, a1: number) => {
  const g = ctx.createLinearGradient(0, near, 0, far);
  g.addColorStop(0, `rgba(6,7,12,${a0})`);
  g.addColorStop(1, `rgba(6,7,12,${a1})`);
  ctx.fillStyle = g;
  ctx.fillRect(x0, Math.min(near, far), w, Math.abs(far - near));
};

/** Glass-fronted offices stacked storey on storey, some still working, darker the higher they go. */
function towerFloors(ctx: Ctx, x0: number, w: number, yb: number, h: number) {
  const rand = rng(91);
  const storey = 104;
  ctx.fillStyle = "#12141c";
  ctx.fillRect(x0, yb - h, w, h);
  for (let i = 0; i * storey < h; i++) {
    const y = yb - (i + 1) * storey;
    steel(ctx, x0, y + storey - 14, w, 12, 0.7);
    lightStrip(ctx, x0, y + storey - 17, w, 2.5, i % 2 ? COLD : VIOLET, Math.max(0.15, 0.7 - i * 0.12), 8);
    for (let x = x0 + 8; x < x0 + w - 60; x += 122) {
      const lit = rand() > 0.35;
      const g = ctx.createLinearGradient(0, y + 12, 0, y + 84);
      g.addColorStop(0, lit ? "#56648a" : "#1c2136");
      g.addColorStop(1, lit ? "#2c355a" : "#12162a");
      ctx.fillStyle = g;
      ctx.fillRect(x, y + 12, 110, 72);
      if (lit) {
        ctx.fillStyle = "rgba(235,242,255,0.75)";
        ctx.fillRect(x + 14, y + 17, 82, 3);
        for (let k = 0; k < 3; k++) {
          const q = x + 8 + rand() * 80;
          ctx.fillStyle = "#0d101c";
          ctx.fillRect(q, y + 62, 20, 22);
          if (rand() > 0.4) {
            ctx.fillStyle = `rgba(${rand() > 0.5 ? VIOLET : COLD},0.8)`;
            ctx.fillRect(q + 4, y + 52, 13, 9);
          }
        }
      }
      ctx.strokeStyle = "#4a546a";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y + 12, 110, 72);
      ctx.fillStyle = "#4a546a";
      ctx.fillRect(x + 54, y + 12, 2, 72);
    }
  }
  veil(ctx, x0, w, yb, yb - Math.min(h, 520), 0.14, 0.9);
  if (h > 520) veil(ctx, x0, w, yb - 520, yb - h, 0.9, 0.95);
}

/** A glass rail along the front, then the atrium floors below with a few desks still lit. */
function atrium(ctx: Ctx, x0: number, w: number, y: number, h: number) {
  const rand = rng(57);
  ctx.fillStyle = "#0d0f16";
  ctx.fillRect(x0, y, w, h);
  for (let row = 0; y + 84 + row * 62 < y + h; row++)
    for (let c = 0; c < 10; c++) {
      const x = x0 - 40 + c * 126 + (row % 2) * 40;
      const q = y + 84 + row * 62;
      ctx.strokeStyle = "rgba(150,165,205,0.12)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, q, 126, 62);
      if (rand() < 0.55) continue;
      const rgb = rand() > 0.5 ? VIOLET : COLD;
      ctx.fillStyle = "#1d2130";
      ctx.fillRect(x + 26, q + 20, 60, 16);
      ctx.fillStyle = `rgba(${rgb},0.8)`;
      ctx.fillRect(x + 34, q + 15, 18, 10);
      glow(ctx, x + 43, q + 20, 42, rgb, 0.3);
    }
  veil(ctx, x0, w, y + 50, y + Math.min(h, 520), 0.2, 0.96);
  if (h > 520) veil(ctx, x0, w, y + 520, y + h, 0.96, 0.96);
  // The rail.
  for (let x = x0; x < x0 + w; x += 92) {
    const g = ctx.createLinearGradient(x, y, x + 86, y + 44);
    g.addColorStop(0, "rgba(120,140,200,0.32)");
    g.addColorStop(0.5, "rgba(80,95,150,0.12)");
    g.addColorStop(1, "rgba(130,150,215,0.26)");
    ctx.fillStyle = g;
    ctx.fillRect(x + 3, y + 6, 86, 44);
    steel(ctx, x - 2, y, 5, 54, 1.2);
  }
  steel(ctx, x0, y + 1, w, 6, 1.4);
  lightStrip(ctx, x0, y + 52, w, 2, VIOLET, 0.8, 8);
  hazard(ctx, x0, y + 55, w, 3, "#6d5a24");
}

registerScene("meridian", {
  extension: beyond,
  frame: FRAME,
  floor,
  runner,
  architecture,
  props,
  shade: (ctx, p) => {
    shade(ctx, p);
    // Held still for reduced motion, over the dark like the moving one; otherwise it moves, in ambient().
    if (p.reduced) {
      const lab = wingsOf(p.world).find(isLab);
      hangSpecimen(ctx, 0, Boolean(lab && !wingOpen(p.world, lab)));
      runPicker(ctx, p.world, 0);
    }
  },
  lights: lightsFor,
  ambient,
  emitters,
  ownExit: true,
  grounding: { shadow: 0.5, light: 0.3 },
});
