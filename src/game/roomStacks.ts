/**
 * The Stacks as a room (drawRoom.ts): the library's oldest and grandest hall at midnight. Towering walnut
 * bookcases line the walls under a carved cornice, set deep between piers with a midnight window here and there;
 * rolling ladders hang from a brass rail, and brass lamps leave warm pools on a herringbone floor. The visitors come
 * in through a lit doorway on the left along a runner let into the floor, and leave by the door on the right.
 *
 * The middle of the board is kept plain (herringbone, no clutter) so the towers and the fruit read first; the detail
 * is round the edges. Every piece comes from the library kit (roomLibrary.ts) so the other grand rooms can reuse
 * it; each named slot draws its painting once the file is listed in DELIVERED, and the kit's code until then.
 */
import { CELL, type World } from "./engine";
import { addArt, fitImage, ready, registerScene, type Art, type Emitter, type Frame, type RoomLight, type RoomPaint } from "./drawRoom.ts";
import { contactShadow, loosePage, lyingBook, openBook } from "./roomProps.ts";
import {
  BRASS,
  areaRug,
  balustrade,
  bookCart,
  bookcaseBay,
  brassLamp,
  cardCatalogue,
  carvedPillar,
  cornice,
  deepBay,
  drawRunner,
  embroideredRunnerMaterial,
  floorBorder,
  freestandingCase,
  globe,
  grandDoorway,
  herringboneFloor,
  insetRunner,
  lampPool,
  leatherChair,
  lectern,
  librarianDesk,
  libraryLadder,
  midnightWindow,
  pierTop,
  pilaster,
  plainRunnerCorner,
  readingBook,
  readingTable,
  sconce,
  sideShelves,
  tableStack,
  teacup,
  wallPier,
  walnut,
  wingback,
  type Dir,
} from "./roomLibrary.ts";
import { bracketLantern, doorHalo, doorStep, doorwayLight, gatePiers, litDoor } from "./roomDoors.ts";

const C = CELL;

/**
 * Painted files that exist in public/sprites/stacks/ (name without .webp). None yet: the whole room is the kit's
 * code. Add a name when its file lands (the slots are listed in the notes' Stacks manifest).
 */
// Lydia's candidate armchair, December 24 (trial, not approved).
// The two after it are crops from the owner's six-piece sheet (trial, not approved).
const DELIVERED: string[] = ["armchair", "reading-table", "desk"];
addArt(Object.fromEntries(DELIVERED.map((n) => [`stk:${n}`, `sprites/stacks/${n}.webp`])));
const slot = (art: Art, name: string) => (ready(art[`stk:${name}`]) ? art[`stk:${name}`] : undefined);

/** The walls round the board: the bookcase wall we face at the back, side walls lined with shelves, a balustrade. */
const FRAME: Frame = { l: 22, t: 60, r: 22, b: 16 };

/** The back wall's bays: pilasters every PITCH px, from the inside of one corner column to the other. */
const WALL_X0 = -6;
const WALL_X1 = 16 * C + 6;
const BAYS = 12;
const PITCH = (WALL_X1 - WALL_X0) / BAYS;
const PIL = 10;
/** Bays that are a tall window instead of books, by index. */
const WINDOWS = [3, 8];
/** Pilasters carrying a sconce, by index. */
const SCONCES = [1, 5, 7, 11];
const sconceX = (i: number) => WALL_X0 + i * PITCH + PIL / 2;
/** The two rolling ladders: where each hangs on the rail, and how far its foot is pulled out. */
const LADDERS = [
  { x: 2.35 * C, pull: 2, seed: 3 },
  { x: 12.85 * C, pull: 7, seed: 8 },
];
/** The entrance (left wall) and the way out (right wall), as tile rows. */
const ENTRY_ROW = 5;
const EXIT_ROW = 7;

function lightsFor(world: World): RoomLight[] {
  const W = world.w;
  return [
    // Sconces on the bookcase wall.
    ...SCONCES.map((i) => ({ x: sconceX(i), y: -26, r: 74, color: "255,186,104", a: 0.3, flicker: 0.12 })),
    // The reading lamp on the table by the entrance, the catalogue's lamp, the librarian's lamp, the far table's lamp.
    // Most of each pool is painted into the floor (POOLS); this is the glow in the air round the shade.
    { x: 0.42 * C, y: 2.3 * C, r: 120, color: "255,186,100", a: 0.27, flicker: 0.15 },
    { x: 9.5 * C, y: 0.1 * C, r: 120, color: "255,190,108", a: 0.25, flicker: 0.12 },
    { x: 14.6 * C, y: 1.35 * C, r: 120, color: "255,186,100", a: 0.27, flicker: 0.15 },
    { x: 8.4 * C, y: 8.2 * C, r: 120, color: "255,184,98", a: 0.27, flicker: 0.15 },
    // Light through the entrance; the lanterns either side of the way out.
    { x: -8, y: (ENTRY_ROW + 0.5) * C, r: 110, color: "255,190,108", a: 0.3, flicker: 0 },
    { x: W - 4, y: (EXIT_ROW + 0.5) * C, r: 90, color: "255,164,84", a: 0.15, flicker: 0 },
  ];
}

/** Which way shadows fall at (x, y): away from the nearest lamp. */
function shadowDir(world: World, x: number, y: number): Dir {
  let best: Dir = { x: 0.3, y: 1 };
  let near = Infinity;
  for (const l of lightsFor(world)) {
    const d = Math.hypot(x - l.x, y - l.y);
    if (d < near && d > 1) {
      near = d;
      best = { x: (x - l.x) / d, y: (y - l.y) / d };
    }
  }
  return best;
}

// --- 1. Floor ---

function floor(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  ctx.fillStyle = "#140b07";
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  const painted = slot(art, "parquet");
  if (painted) {
    const pat = ctx.createPattern(painted, "repeat");
    if (pat) {
      pat.setTransform(new DOMMatrix().scale(192 / painted.naturalWidth));
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    const wood = herringboneFloor("stk:herringbone", W, H);
    if (wood) ctx.drawImage(wood, 0, 0, W, H);
  }
  floorBorder(ctx, W, H);
  // Lamplight on the boards, then moonlight under the two windows.
  for (const [x, y, r, a] of POOLS) lampPool(ctx, x, y, r, a);
  if (!slot(art, "wall-bay")) for (const i of WINDOWS) moonPatch(ctx, WALL_X0 + (i + 0.5) * PITCH + PIL / 2);
  floorDetails(ctx, art);
}

/** Where lamplight lies on the floor: [x, y, radius, strength]. The tables, the desk, the catalogue, the two doors, the wall. */
const POOLS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.9 * C, 2.9 * C, 190, 0.55],
  [9.5 * C, 1.1 * C, 180, 0.42],
  [14.2 * C, 2 * C, 190, 0.52],
  [8.7 * C, 8.6 * C, 200, 0.55],
  [0, (ENTRY_ROW + 0.5) * C, 170, 0.55],
  [15.6 * C, (EXIT_ROW + 0.6) * C, 140, 0.7],
  [2.6 * C, 9.2 * C, 130, 0.3],
];

/** Faint moonlight below a window: the arch's shape laid long across the boards, broken by its middle bar. */
function moonPatch(ctx: CanvasRenderingContext2D, x: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(0, 0, 0, 66);
  g.addColorStop(0, "rgba(96,122,196,0.2)");
  g.addColorStop(1, "rgba(96,122,196,0)");
  ctx.fillStyle = g;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * 1.5, 0);
    ctx.lineTo(x + s * 16, 0);
    ctx.lineTo(x + 12 + s * 19, 66);
    ctx.lineTo(x + 12 + s * 2, 66);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Small signs someone was just here, all round the edges: a dropped book, loose call slips, a pencil. */
function floorDetails(ctx: CanvasRenderingContext2D, art: Art) {
  lyingBook(ctx, art, 14.35 * C, 5.62 * C, 0.55, 5, 18, 0, true);
  loosePage(ctx, 15.35 * C, 2.25 * C, 0.4, 8);
  loosePage(ctx, 0.62 * C, 3.42 * C, 0.9, 7);
  // Left open where someone sat reading against the shelves.
  openBook(ctx, 5.45 * C, 9.45 * C, -0.3, 9, 13, true);
  loosePage(ctx, 5.95 * C, 9.62 * C, 0.5, 6);
  // A pencil by the far table.
  ctx.save();
  ctx.translate(10.42 * C, 8.62 * C);
  ctx.rotate(-0.4);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = "#b08a3a";
  ctx.fillRect(-6, -0.7, 11, 1.4);
  ctx.fillStyle = "#e2d2b0";
  ctx.fillRect(5, -0.7, 1.6, 1.4);
  ctx.restore();
}

// --- The runner ---

function runner(ctx: CanvasRenderingContext2D, p: RoomPaint): boolean {
  const material = slot(p.art, "runner") ?? embroideredRunnerMaterial("stk:runner");
  const laid = drawRunner(ctx, p.world, FRAME, material, slot(p.art, "runner-corner") ?? plainRunnerCorner("stk:runner-corner"));
  if (laid) insetRunner(ctx, p.world, FRAME);
  return laid;
}

/** Barely worn: the pile a touch flatter down the middle, a few faint scuffs. It is the best-kept room. */
function carpet(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>) {
  void p;
  let i = 0;
  for (const [c, r] of cells) {
    i++;
    if (i % 3) continue;
    ctx.fillStyle = "rgba(255,200,190,0.03)";
    ctx.beginPath();
    ctx.ellipse(c * C + C / 2, r * C + C / 2, 12, 7, (c + r) % 2 ? 0 : Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- 3. Architecture ---

function architecture(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  const { l, t, r, b } = FRAME;
  // The walls' shadows on the floor.
  const shadow = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number, a: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(4,2,1,${a})`);
    g.addColorStop(1, "rgba(4,2,1,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  shadow(0, 0, 0, 20, 0, 0, W, 20, 0.6);
  shadow(0, 0, 16, 0, 0, 0, 16, H, 0.5);
  shadow(W, 0, W - 16, 0, W - 16, 0, 16, H, 0.5);
  shadow(0, H, 0, H - 14, 0, H - 14, W, 14, 0.35);

  backWall(ctx, art, W, t);

  // Side walls lined with shelves, broken by the entrance (left) and the way out (right).
  const eTop = ENTRY_ROW * C - 3;
  const eBot = (ENTRY_ROW + 1) * C + 3;
  const xTop = EXIT_ROW * C - 3;
  const xBot = (EXIT_ROW + 1) * C + 3;
  sideShelves(ctx, -l, l, 0, eTop - 7, 0, 41);
  sideShelves(ctx, -l, l, eBot + 7, H, 0, 43);
  sideShelves(ctx, W, r, 0, xTop - 7, W, 47);
  sideShelves(ctx, W, r, xBot + 7, H, W, 53);
  const entry = slot(art, "entrance");
  if (entry) fitImage(ctx, entry, -l / 2, (eTop + eBot) / 2, l + 10, eBot - eTop + 18);
  else {
    grandDoorway(ctx, -1, 0, l, eTop, eBot, true);
    gatePiers(ctx, 6, eTop, eBot, { dark: "#26140a", mid: "#5e3820", light: "#99653a", lamp: "255,200,116" });
  }
  doorwayLight(ctx, -l, eTop, eBot, 3.4 * C, "255,206,140", 0.62);
  const exit = slot(art, "exit");
  if (exit) fitImage(ctx, exit, W + r / 2, (xTop + xBot) / 2, r + 10, xBot - xTop + 18);
  else grandDoorway(ctx, 1, W, r, xTop, xBot, false);
  // Piers stepping out of the side walls.
  for (const [x, y, s] of [
    [-l / 2, 2.5 * C, 3],
    [-l / 2, 8.4 * C, 5],
    [W + r / 2, 3.6 * C, 7],
    [W + r / 2, 9.3 * C, 9],
  ] as const)
    pierTop(ctx, x, y, 18, s);

  // The balustrade along the front, and the columns at the four corners.
  const front = slot(art, "balustrade");
  if (front) {
    const pat = ctx.createPattern(front, "repeat");
    if (pat) {
      pat.setTransform(new DOMMatrix().translate(0, H).scale(b / front.naturalHeight));
      ctx.fillStyle = pat;
      ctx.fillRect(-l, H, W + l + r, b);
    }
  } else balustrade(ctx, -l, W + r, H + 2, b - 2, 61);
  const pillar = slot(art, "pillar");
  for (const [x, s] of [
    [-l, 71],
    [W + r - 16, 73],
  ] as const) {
    if (pillar) fitImage(ctx, pillar, x + 8, -t / 2 + 2, 22, t + 8);
    else carvedPillar(ctx, x, -t, 16, t + 6, s);
  }
  for (const x of [-l / 2, W + r / 2]) pierTop(ctx, x, H + b / 2, 16, Math.round(x));
}

/**
 * The back wall: bays of tall bookcases between carved pilasters, a cornice with the ladder rail, brass sconces,
 * and the two rolling ladders.
 */
function backWall(ctx: CanvasRenderingContext2D, art: Art, W: number, t: number) {
  const top = -t;
  ctx.fillStyle = "#0e0704";
  ctx.fillRect(WALL_X0 - 16, top, W + 44, t);
  const cH = 9;
  const bayTop = top + cH + 4;
  const bayH = -2 - bayTop;
  const painted = slot(art, "wall-bay");
  for (let i = 0; i < BAYS; i++) {
    const x = WALL_X0 + i * PITCH + PIL;
    const w = PITCH - PIL;
    if (painted) fitImage(ctx, painted, x + w / 2, bayTop + bayH / 2, w + 1, bayH);
    else if (WINDOWS.includes(i)) midnightWindow(ctx, x, bayTop, w, bayH, 100 + i * 17);
    else deepBay(ctx, x, bayTop, w, bayH, 100 + i * 17, 3, SCONCES.includes(i) || SCONCES.includes(i + 1) ? 1 : 0.35);
  }
  const pil = slot(art, "pilaster");
  for (let i = 0; i <= BAYS; i++) {
    const x = WALL_X0 + i * PITCH;
    if (pil) fitImage(ctx, pil, x + PIL / 2, bayTop + bayH / 2, PIL + 3, bayH + 2);
    else if (i % 2) wallPier(ctx, x - 1, bayTop - 1, PIL + 2, bayH + 1, 200 + i);
    else pilaster(ctx, x, bayTop - 1, PIL, bayH + 1, 200 + i);
  }
  cornice(ctx, WALL_X0 - 4, WALL_X1 + 4, top, cH);
  for (const i of SCONCES) {
    const s = slot(art, "sconce");
    if (s) fitImage(ctx, s, sconceX(i), bayTop + 14, 12, 18);
    else sconce(ctx, sconceX(i), bayTop + 20);
  }
  // A skirting along the foot of the wall, lit along its top edge.
  ctx.fillStyle = "#1a0e08";
  ctx.fillRect(WALL_X0 - 16, -3, W + 44, 3);
  ctx.fillStyle = "rgba(168,128,60,0.5)";
  ctx.fillRect(WALL_X0 - 16, -3, W + 44, 0.8);
  const ladder = slot(art, "ladder");
  for (const L of LADDERS) {
    if (ladder) fitImage(ctx, ladder, L.x + L.pull * 0.1, (top + cH + 2 + 6) / 2, 22, t + 8);
    else libraryLadder(ctx, L.x, top + cH + 3, 6 + L.pull * 0.3, L.pull, L.seed);
  }
}

// --- 4. Furniture on the blocked tiles ---

/** The rugs: left tile, row, field and border. Greens and blues, so none is mistaken for the runner. */
const AREAS: ReadonlyArray<readonly [number, number, string, string]> = [
  [0, 2, "#22352f", "#75603a"],
  [8, 8, "#22352f", "#75603a"],
  [13, 1, "#232c42", "#7a6440"],
];

function props(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>) {
  const { world, art } = p;
  const has = new Set(cells.map(([c, r]) => `${c},${r}`));
  const done = new Set<string>();
  const take = (...keys: string[]) => {
    if (!keys.every((k) => has.has(k) && !done.has(k))) return false;
    keys.forEach((k) => done.add(k));
    return true;
  };
  const dir = (x: number, y: number) => shadowDir(world, x, y);
  /** A painted piece if it's in, fitted to its footprint (tiles c0..c1 on row r); else false. */
  const own = (name: string, c0: number, r: number, wide: number, tall = 1.15) => {
    const img = slot(art, name);
    if (!img) return false;
    contactShadow(ctx, (c0 + wide / 2) * C, (r + 0.92) * C, wide * C * 0.5, 6, 0.5);
    fitImage(ctx, img, (c0 + wide / 2) * C, (r + 0.5) * C - (tall - 1) * C * 0.5, wide * C, tall * C);
    return true;
  };
  // Rugs mark out the reading areas and the librarian's; only on tiles that are taken.
  for (const [a, b, field, border] of AREAS) {
    if (!has.has(`${a},${b}`) || !has.has(`${a + 1},${b}`)) continue;
    areaRug(ctx, a * C + 1, b * C + 3, 2 * C - 2, C - 4, a * 7 + b, field, border);
  }
  // Every blocked tile reads as taken: a soft dark footprint under whatever stands there.
  for (const [c, r] of cells) {
    if (AREAS.some(([a, b]) => b === r && (a === c || a + 1 === c))) continue;
    contactShadow(ctx, (c + 0.5) * C, (r + 0.62) * C, 30, 21, 0.5);
  }
  const order = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [c, r] of order) {
    const key = `${c},${r}`;
    if (done.has(key)) continue;
    const x = c * C;
    const y = r * C;
    if (key === "8,0" && take("8,0", "9,0", "10,0")) {
      if (!own("catalogue", 8, 0, 3)) {
        cardCatalogue(ctx, x + 3, y, 3 * C - 6, 81, dir(x + 1.5 * C, y + C), [3, 14]);
        brassLamp(ctx, 9.5 * C, y + 2, 1.15);
      }
      continue;
    }
    if (key === "1,1" && take("1,1", "2,1")) {
      if (!own("bookcase-double", 1, 1, 2)) freestandingCase(ctx, x + 2, y, 2 * C - 4, 11, dir(x + C, y + C), 1);
      continue;
    }
    if (key === "0,2" && take("0,2", "1,2")) {
      if (!own("reading-table", 0, 2, 2, 1)) {
        leatherChair(ctx, x + 62, y + 11, 0.06, 1, 17);
        readingTable(ctx, x + 4, y + 10, 2 * C - 8, 30, 21, dir(x + C, y + C));
        brassLamp(ctx, 0.42 * C, y + 24, 1.3);
        readingBook(ctx, x + 50, y + 23, 0.12, 17);
        tableStack(ctx, x + 78, y + 30, 7, 3);
      }
      continue;
    }
    if (key === "13,1" && take("13,1", "14,1")) {
      if (!own("desk", 13, 1, 2, 1.2)) {
        librarianDesk(ctx, x + 2, y, 2 * C - 4, 31, dir(x + C, y + C));
        brassLamp(ctx, 14.6 * C, y + 26, 1.25);
        readingBook(ctx, x + 36, y + 30, -0.1, 13, "#23304a");
        tableStack(ctx, x + 14, y + 34, 13, 4);
        loosePage(ctx, x + 58, y + 34, 0.3, 7);
        // Inkwell and pen.
        ctx.fillStyle = "#121018";
        ctx.beginPath();
        ctx.arc(x + 76, y + 31, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = BRASS.light;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + 76, y + 31);
        ctx.lineTo(x + 81, y + 25);
        ctx.stroke();
      }
      continue;
    }
    if (key === "1,8" && take("1,8", "2,8")) {
      if (!own("bookcase-low", 1, 8, 2)) freestandingCase(ctx, x + 2, y, 2 * C - 4, 23, dir(x + C, y + C), 2, true);
      continue;
    }
    if (key === "8,8" && take("8,8", "9,8")) {
      if (!own("reading-table-2", 8, 8, 2, 1)) {
        leatherChair(ctx, x + 70, y + 4, -0.42, 2, 17);
        readingTable(ctx, x + 4, y + 10, 2 * C - 8, 30, 27, dir(x + C, y + C));
        brassLamp(ctx, 8.4 * C, y + 24, 1.3);
        readingBook(ctx, x + 46, y + 23, -0.18, 17, "#3d1a2c");
        teacup(ctx, x + 74, y + 26);
      }
      continue;
    }
    done.add(key);
    const cx = x + C / 2;
    const cy = y + C / 2;
    switch (key) {
      case "3,1":
        if (!own("globe", 3, 1, 1)) globe(ctx, cx, cy, dir(cx, cy), 17);
        break;
      case "13,4":
        if (!own("lectern", 13, 4, 1)) lectern(ctx, cx, cy, dir(cx, cy));
        break;
      case "14,4":
        if (!own("cart", 14, 4, 1)) bookCart(ctx, cx - 2, cy, 37, dir(cx, cy));
        break;
      case "3,8":
        if (!own("bookcase-single", 3, 8, 1)) freestandingCase(ctx, x + 3, y, C - 6, 29, dir(cx, cy), 1);
        break;
      case "4,8":
        if (!own("armchair", 4, 8, 1)) wingback(ctx, cx, cy, -0.22, dir(cx, cy));
        break;
      default:
        // Another layout of the room: a short bookcase, each one different.
        freestandingCase(ctx, x + 3, y, C - 6, c * 13 + r * 7, dir(cx, cy), (c + r) % 3);
    }
  }
  wayOut(ctx, p);
}

/** The way out: the library's own door on a walnut step with a brass nose, lit round its frame, a lantern each side. */
function wayOut(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const end = p.world.points[p.world.points.length - 1];
  const x = end.x - 2;
  doorHalo(ctx, x, end.y - 14, 66, 84, "255,186,100", 0.5);
  doorStep(ctx, x, end.y + 22, 60, { top: "#6a4022", face: "#2c170c", nose: BRASS.light });
  const door = p.art.door;
  if (ready(door)) litDoor(ctx, door, x, end.y - 16, 88);
  for (const s of [-1, 1] as const) bracketLantern(ctx, x + s * 24, end.y - 26, s, "255,196,110");
}

// --- 5. Shade ---

function shade(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { w: W, h: H } = p.world;
  // A soft vignette: the corners fall away, the floor in the middle stays even.
  const v = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.34, W * 0.5, H * 0.5, W * 0.78);
  v.addColorStop(0, "rgba(6,3,2,0)");
  v.addColorStop(1, "rgba(6,3,2,0.34)");
  ctx.fillStyle = v;
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, H + FRAME.t + FRAME.b);
  // The top of the wall goes up into the dark.
  const g = ctx.createLinearGradient(0, -FRAME.t, 0, -FRAME.t + 26);
  g.addColorStop(0, "rgba(4,2,1,0.6)");
  g.addColorStop(1, "rgba(4,2,1,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-FRAME.l, -FRAME.t, W + FRAME.l + FRAME.r, 26);
}

// --- 8. Particles: dust turning in the lamplight and the doorway's light, steam off the tea. ---

let emitterSet: Emitter[] | null = null;
function emitters(world: World): Emitter[] {
  if (emitterSet) return emitterSet;
  const lamps: Emitter[] = lightsFor(world)
    .filter((l) => l.flicker > 0 && l.y > 20)
    .map((l) => ({
      count: 6,
      life: 8,
      color: "255,222,170",
      a: 0.42,
      size: 1.3,
      sway: 5,
      spawn: (rand) => {
        const ang = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * l.r * 0.4;
        return { x: l.x + Math.cos(ang) * d, y: l.y + Math.sin(ang) * d * 0.6 + 12, vx: (rand() - 0.5) * 2, vy: -3 - rand() * 3 };
      },
    }));
  const door: Emitter = {
    count: 8,
    life: 9,
    color: "255,214,160",
    a: 0.36,
    size: 1.2,
    sway: 4,
    spawn: (rand) => ({ x: rand() * 2.2 * C, y: (ENTRY_ROW - 0.3 + rand() * 1.6) * C, vx: 2 + rand() * 2, vy: (rand() - 0.5) * 2 }),
  };
  const tea: Emitter = {
    count: 3,
    life: 2.4,
    color: "236,232,226",
    a: 0.13,
    size: 3,
    sway: 2,
    blend: "source-over",
    spawn: (rand) => ({ x: 9.54 * C + (rand() - 0.5) * 2, y: 8.48 * C, vx: (rand() - 0.5) * 2, vy: -9 - rand() * 4 }),
  };
  emitterSet = [...lamps, door, tea];
  return emitterSet;
}

// --- 10. Beyond the walls (portrait phones): the gallery tier above, more of the stacks below. ---

/** Darker the further from the board: a band fades into the room's dark, so it never competes with play. */
function fadeAway(ctx: CanvasRenderingContext2D, x0: number, w: number, near: number, far: number, rgb: string, a: number) {
  const g = ctx.createLinearGradient(0, near, 0, far);
  g.addColorStop(0, `rgba(${rgb},0.12)`);
  g.addColorStop(1, `rgba(${rgb},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(x0, Math.min(near, far), w, Math.abs(far - near));
}

function beyond(ctx: CanvasRenderingContext2D, p: RoomPaint, ext: { t: number; b: number }) {
  const { world } = p;
  const { l, t, r, b } = FRAME;
  const x0 = -l;
  const w = world.w + l + r;
  if (ext.t) galleryTier(ctx, x0, w, -t, ext.t);
  if (ext.b) nearStacks(ctx, x0, w, world.h + b, ext.b);
}

/**
 * Above the bookcase wall: the gallery. Its walkway and turned railing run along the top of the wall, a second
 * tier of bookcases rises behind (a ladder left against it), a third tier above that, then a coffered ceiling
 * with a brass chandelier, all fading up into the dark.
 */
function galleryTier(ctx: CanvasRenderingContext2D, x0: number, w: number, yb: number, h: number) {
  const top = yb - h;
  ctx.fillStyle = "#0b0604";
  ctx.fillRect(x0, top, w, h);
  const tier = (base: number, hh: number, seed: number, bays: number) => {
    const pitch = w / bays;
    for (let i = 0; i < bays; i++) {
      const x = x0 + i * pitch;
      bookcaseBay(ctx, x + 8, base - hh, pitch - 8, hh, seed + i * 13, Math.max(2, Math.round(hh / 22)));
      pilaster(ctx, x, base - hh - 1, 8, hh + 1, seed + i);
    }
    pilaster(ctx, x0 + w - 8, base - hh - 1, 8, hh + 1, seed + 99);
  };
  // The walkway along the top of the wall, its railing in front of the second tier.
  const walk = yb - 4;
  const t2 = Math.min(92, h - 30);
  if (t2 > 24) {
    tier(walk - 18, t2, 300, 12);
    libraryLadder(ctx, 0.62 * w + x0, walk - 18 - t2 + 4, walk - 18, 5, 77);
  }
  walnut(ctx, x0, walk - 4, w, 8, 401, true, 0.85);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x0, walk + 3, w, 3);
  ctx.fillStyle = "#24140c";
  for (let x = x0 + 4; x < x0 + w; x += 8) {
    ctx.fillRect(x, walk - 20, 3, 16);
    ctx.fillStyle = "rgba(255,220,170,0.12)";
    ctx.fillRect(x, walk - 20, 1, 16);
    ctx.fillStyle = "#24140c";
  }
  walnut(ctx, x0, walk - 23, w, 5, 402, true, 1.1);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x0, walk - 23, w, 1.2);
  // A third tier, smaller and darker, if there's room.
  const t3top = walk - 18 - t2 - 10;
  const t3 = Math.min(70, t3top - top - 30);
  if (t3 > 24) {
    cornice(ctx, x0, x0 + w, walk - 18 - t2 - 10, 9);
    tier(walk - 18 - t2 - 10, t3, 700, 14);
  }
  // The coffered ceiling and the chandelier.
  const ceil = t3 > 24 ? t3top - t3 - 6 : t3top;
  for (let y = ceil - 28; y > top - 28; y -= 30)
    for (let x = x0 + ((Math.round((ceil - y) / 30) % 2) * 24); x < x0 + w; x += 48) {
      ctx.fillStyle = "rgba(40,24,14,0.8)";
      ctx.fillRect(x + 3, y + 3, 42, 24);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(x + 8, y + 8, 32, 14);
      ctx.fillStyle = "rgba(168,128,60,0.35)";
      ctx.fillRect(x + 23, y + 14, 2, 2);
    }
  const cx = x0 + w / 2;
  const cy = Math.max(top + 30, ceil - 40);
  if (cy < ceil + 10 && cy > top + 10) {
    ctx.strokeStyle = BRASS.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.strokeStyle = BRASS.mid;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 110);
    glow.addColorStop(0, "rgba(255,196,120,0.35)");
    glow.addColorStop(1, "rgba(255,196,120,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 110, cy - 110, 220, 220);
    ctx.restore();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fx = cx + Math.cos(a) * 34;
      const fy = cy + Math.sin(a) * 7;
      ctx.fillStyle = "#e8dcc0";
      ctx.fillRect(fx - 1, fy - 6, 2, 6);
      ctx.fillStyle = "#ffd890";
      ctx.beginPath();
      ctx.ellipse(fx, fy - 8, 1.4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  fadeAway(ctx, x0, w, yb, top, "6,3,2", 0.8);
}

/**
 * Below the balustrade: the stacks carry on towards us. Parquet, then a row of freestanding bookcases with an
 * aisle between them, a reading table lit by its lamp in the aisle, all fading out into the dark.
 */
function nearStacks(ctx: CanvasRenderingContext2D, x0: number, w: number, y0: number, h: number) {
  const wood = herringboneFloor("stk:herringbone", 768, 480);
  const pat = wood ? ctx.createPattern(wood, "repeat") : null;
  if (pat && wood) {
    pat.setTransform(new DOMMatrix().translate(0, y0).scale(768 / wood.width));
    ctx.fillStyle = pat;
    ctx.fillRect(x0, y0, w, h);
  }
  ctx.fillStyle = "rgba(10,6,4,0.35)";
  ctx.fillRect(x0, y0, w, h);
  const dir = { x: 0.15, y: 1 };
  const row = (y: number, seed: number) => {
    let x = x0 + 6;
    let i = 0;
    while (x < x0 + w - 30) {
      const aisle = Math.abs(x - (x0 + w * 0.5)) < 60;
      if (aisle) {
        x += 120;
        continue;
      }
      const ww = (i % 3 === 1 ? 2 : 1) * C - 6;
      if (x + ww > x0 + w) break;
      freestandingCase(ctx, x, y, ww, seed + i * 7, dir, i % 3, i % 4 === 2);
      x += ww + 10;
      i++;
    }
  };
  if (h > 30) row(y0 + 18, 500);
  if (h > 110) row(y0 + 100, 600);
  if (h > 60) {
    readingTable(ctx, x0 + w * 0.5 - 36, y0 + 40, 72, 30, 91, dir);
    brassLamp(ctx, x0 + w * 0.5 - 18, y0 + 46, 1.2);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const lx = x0 + w * 0.5 - 18;
    const g = ctx.createRadialGradient(lx, y0 + 46, 0, lx, y0 + 46, 120);
    g.addColorStop(0, "rgba(255,192,112,0.32)");
    g.addColorStop(1, "rgba(255,192,112,0)");
    ctx.fillStyle = g;
    ctx.fillRect(lx - 120, y0 - 70, 240, 240);
    ctx.restore();
  }
  fadeAway(ctx, x0, w, y0, y0 + h, "6,3,2", 0.85);
}

registerScene("stacks", {
  extension: beyond,
  frame: FRAME,
  floor,
  runner,
  carpet,
  architecture,
  props,
  shade,
  lights: lightsFor,
  emitters,
  ownExit: true,
  grounding: { shadow: 0.45, light: 0.4 },
});
