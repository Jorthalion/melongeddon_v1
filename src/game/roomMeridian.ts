/**
 * Meridian Nexus, Division 17, as a room (drawRoom.ts): the night floor of a megacorporation with a dangerous
 * research division. The Main Office is polished charcoal stone and black lacquer under cold light; the Records
 * Archive is steel panels and armoured cabinets; the Potion Lab is dark resin, lit by its own vats, with something
 * growing in the containment chamber. Reinforced glass partitions stand between them.
 *
 * A wing not open yet is the same room in the dark behind a red beam fence, its machines still glowing. When it
 * opens (between waves), its overhead lights come on bank by bank, from the door inwards. Every way in is the
 * same security checkpoint: red where the fruit come in now, green where they've already been through.
 *
 * The pieces are the corporate kit (roomCorporate.ts). Each named slot draws its painting once the file is listed
 * in DELIVERED, and the kit's code until then. Nothing here changes a rule: the route, the blocked tiles and when
 * a wing opens are all read from the board.
 */
import { BOARDS, CELL, type Wing, type World } from "./engine";
import { addArt, fitImage, ready, registerScene, rng, texture, type Art, type Emitter, type Frame, type RoomLight, type RoomPaint } from "./drawRoom.ts";
import { wingOpen } from "./drawMeridian.ts";
import {
  ACID,
  ALARM,
  COLD,
  GO,
  TEAL,
  VIOLET,
  VIOLET_RUNNER,
  beamFence,
  buttress,
  checkpoint,
  chemicalVat,
  cityWindow,
  containmentChamber,
  corporateRunner,
  deskRug,
  executiveDesk,
  executiveDoor,
  glow,
  hazard,
  headerTank,
  labBench,
  labFloorMaterial,
  layFloor,
  lightStrip,
  lockerWall,
  panelFloorMaterial,
  partitionTile,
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
  // Old spills in the lab, still faintly lit.
  for (const [x, y, r, rgb] of [
    [70, 480, 54, ACID],
    [215, 250, 42, VIOLET],
    [240, 560, 48, TEAL],
  ] as const)
    glow(ctx, x, y, r, rgb, 0.17);
  // The division's mark, a steel hexagon let into the stone inside the route's last turn.
  ctx.save();
  ctx.translate(18 * C, 7.9 * C);
  for (const [q, a] of [
    [44, 0.26],
    [38, 0.12],
    [17, 0.2],
  ]) {
    ctx.strokeStyle = `rgba(170,182,215,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) ctx[i ? "lineTo" : "moveTo"](Math.cos((i * Math.PI) / 3) * q, Math.sin((i * Math.PI) / 3) * q);
    ctx.stroke();
  }
  ctx.restore();
  for (const f of FURNITURE) if (f.piece === "desk" && f.r > 0) deskRug(ctx, f.c * C, f.r * C);
  // Polish: the windows and the overhead lights in long cold reflections.
  for (const x of [8.2, 10.8, 14.9, 17.4, 20]) {
    const g = ctx.createLinearGradient(x * C - 26, 0, x * C + 26, 0);
    g.addColorStop(0, "rgba(190,210,255,0)");
    g.addColorStop(0.5, "rgba(190,210,255,0.075)");
    g.addColorStop(1, "rgba(190,210,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x * C - 26, 0, 52, H);
  }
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
  lightStrip(ctx, -4, 0, 2, H, VIOLET, 0.7, 8);
  lightStrip(ctx, W + 2, 0, 2, H, VIOLET, 0.7, 8);
  // The ledge at the front.
  const ledge = ctx.createLinearGradient(0, H, 0, H + b);
  ledge.addColorStop(0, "#39404f");
  ledge.addColorStop(0.5, "#1a1d27");
  ledge.addColorStop(1, "#0d0e13");
  ctx.fillStyle = ledge;
  ctx.fillRect(-l, H, W + l + r, b);
  lightStrip(ctx, 0, H + 5, W, 2, VIOLET, 0.6, 5);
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
  for (const [x, w, s] of [
    [690, 84, 3],
    [796, 128, 5],
    [946, 92, 7],
  ])
    cityWindow(ctx, x, top + 16, w, 42, s);
  lockerWall(ctx, 342, top + 15, 17, 3, 5);
  ([ACID, VIOLET, TEAL, VIOLET] as const).forEach((rgb, i) => headerTank(ctx, 14 + i * 66, top + 16, 44, 44, rgb));
  for (const y of [top + 11, top + 63]) steel(ctx, -FRAME.l, y, 26 + 296, 4, 1.15);
  // Buttresses where the partitions meet the wall and between the windows.
  for (const x of [6 * C + 13, 13 * C + 13]) buttress(ctx, x, top + 4, 22, t - 6);
  for (const x of [778, 928]) buttress(ctx, x, top + 10, 12, t - 14, COLD);
  lightStrip(ctx, -FRAME.l + 6, top + 4, 290, 3, VIOLET, 0.9);
  lightStrip(ctx, 342, top + 4, 270, 3, COLD, 0.9);
  lightStrip(ctx, 684, top + 4, 360, 3, COLD, 1);
  lightStrip(ctx, -FRAME.l, -4, W + FRAME.l + FRAME.r, 2.5, VIOLET, 0.95, 8);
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
  const img = slot(p.art, "exit");
  if (img) fitImage(ctx, img, x + 29, y + 41, 58, 82);
  else executiveDoor(ctx, x, y, 58, 82);
  glow(ctx, x + 29, y + 50, 80, VIOLET, 0.26);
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
    darken(ctx, w, far ? 0.68 : 0.57);
    ownGlow(ctx, w, far ? 0.8 : 1);
  }
  const m = ctx.getTransform();
  const px = signSize(Math.hypot(m.a, m.b));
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
}

/** A wing with its lights out: a dark blue wash, thin enough that the room still shows through it. */
function darken(ctx: Ctx, w: Wing, a: number) {
  const { x0, x1 } = span(w);
  ctx.fillStyle = `rgba(8,9,28,${a})`;
  ctx.fillRect(x0, -FRAME.t, x1 - x0, ROWS * C + FRAME.t);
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
function barrier(ctx: Ctx, world: World, w: Wing, a: number) {
  const [c, r] = w.corners[w.corners.length - 1];
  const fed = world.pathCells.has(`${c},${r}`);
  beamFence(ctx, c * C + 5, ROWS, fed ? r : -1, a);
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
  if (!p.low) {
    if (!dark) VATS.forEach((f, i) => vatBubbles(ctx, f.c * C, f.r * C, t, i + 1));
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

function hangSpecimen(ctx: Ctx, t: number, dark: boolean) {
  const at = specimenAt(CHAMBER.c * C, CHAMBER.r * C);
  specimen(ctx, at.x, at.y, t, dark);
}

/**
 * A wing coming on: the layers under this already show it open, so the dark is laid back over it and lifted a bank
 * at a time from the door inwards, while the fence dies and the sign turns green. Low mode lifts it all together.
 */
function lightsUp(ctx: Ctx, p: RoomPaint, w: Wing, t: number) {
  const { x0, x1 } = span(w);
  const h = ROWS * C + FRAME.t;
  const wide = (x1 - x0) / BANKS;
  const all = clamp((t - DROP) / (BANK * BANKS));
  if (p.low) {
    if (all < 1) darken(ctx, w, 0.57 * (1 - all));
  } else {
    for (let i = 0; i < BANKS; i++) {
      const k = bankLight(t, i);
      const x = x1 - (i + 1) * wide;
      if (k < 1) {
        ctx.fillStyle = `rgba(8,9,28,${(0.57 * (1 - k)).toFixed(3)})`;
        ctx.fillRect(x, -FRAME.t, wide + 0.5, h);
      }
      // The bank's own flash of cold light as it catches.
      const flash = clamp(1 - Math.abs(t - DROP - i * BANK - 0.22) / 0.3);
      if (flash > 0) {
        const rgb = isLab(w) ? VIOLET : COLD;
        const g = ctx.createLinearGradient(x, 0, x + wide, 0);
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(0.5, `rgba(${rgb},${(0.2 * flash).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x, -FRAME.t, wide, h);
      }
    }
    if (all < 1) ownGlow(ctx, w, 1 - all);
  }
  const fence = 1 - clamp(t / DROP);
  if (fence > 0) barrier(ctx, p.world, w, fence);
  const m = ctx.getTransform();
  const gone = 1 - clamp((t - OPENING + 0.7) / 0.7);
  if (gone > 0) sign(ctx, w, signSize(Math.hypot(m.a, m.b) + 0.25), gone, t > DROP * 0.5);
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
    }
  },
  lights: lightsFor,
  ambient,
  emitters,
  ownExit: true,
  grounding: { shadow: 0.5, light: 0.3 },
});
