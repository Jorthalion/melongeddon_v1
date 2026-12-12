/**
 * The Overflow as a room (drawRoom.ts): a returns room in the library's lower floor after the pipes gave way.
 * Narrow old floorboards under standing water, puddles holding the lamplight, drainage grates, books drowned
 * where they fell; a damp crimson runner as the one dry way through; panelled walls with a leaking pipe along
 * the top, the shelves and the returns desk round the edges, candles and lamps in the dark.
 */
import { CELL, type World } from "./engine";
import { blob, fitImage, ready, registerScene, rng, roundRect, type RoomLight, type RoomPaint } from "./drawRoom.ts";
import { bookStack, bookcase, bucket, contactShadow, crate, grate, loosePage, lyingBook, openBook, paintedProp, toppledCase } from "./roomProps.ts";

const C = CELL;

/** Standing water: centre (in tiles), radii (px), seed. */
const PUDDLES: Array<{ c: number; r: number; rx: number; ry: number; seed: number }> = [
  { c: 5.6, r: 2.9, rx: 64, ry: 40, seed: 3 },
  { c: 9.1, r: 2.5, rx: 74, ry: 38, seed: 7 },
  { c: 1.3, r: 4.8, rx: 42, ry: 30, seed: 11 },
  { c: 13.6, r: 7.3, rx: 84, ry: 48, seed: 13 },
  { c: 4.9, r: 7.1, rx: 56, ry: 30, seed: 17 },
  { c: 9.2, r: 6.4, rx: 36, ry: 24, seed: 19 },
  { c: 14.9, r: 2.4, rx: 34, ry: 26, seed: 23 },
  { c: 2.2, r: 9.5, rx: 64, ry: 18, seed: 29 },
];

/** Where water falls: from the pipe (or the ceiling) at y0 to y1; into a bucket makes small rings. */
const LEAKS: Array<{ x: number; y0: number; y1: number; period: number; phase: number; small?: boolean }> = [
  { x: 3.5 * C, y0: 8, y1: 1.62 * C - 6, period: 2.3, phase: 0, small: true },
  { x: 5.45 * C, y0: 8, y1: 2.75 * C, period: 3.1, phase: 1.2 },
  { x: 9.35 * C, y0: 0.7 * C, y1: 2.15 * C, period: 1.7, phase: 0.5 },
  { x: 13.9 * C, y0: 6.2 * C, y1: 7.25 * C, period: 3.7, phase: 2.1 },
  { x: 4.6 * C, y0: 6.3 * C, y1: 7.05 * C, period: 4.3, phase: 3.0 },
];

/** The wall lanterns along the top wall (x in px). */
const LANTERNS = [6.3 * C, 12.1 * C];

function lightsFor(world: World): RoomLight[] {
  void world;
  return [
    // The banker's lamp on the returns desk.
    { x: 13.62 * C, y: 1.15 * C, r: 150, color: "255,196,120", a: 0.3, flicker: 0.25 },
    // Candles on the book pile by the toppled shelf.
    { x: 3.3 * C, y: 8.15 * C, r: 125, color: "255,176,96", a: 0.32, flicker: 1 },
    // The wall lanterns.
    ...LANTERNS.map((x) => ({ x, y: 0.55 * C, r: 120, color: "255,188,110", a: 0.24, flicker: 0.7 })),
    // Moonlight from a high grating, cold and steady, over the middle of the room.
    { x: 9.3 * C, y: 6.2 * C, r: 175, color: "150,178,232", a: 0.1, flicker: 0 },
  ];
}

// --- 1. Floor ---

function floor(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  const rand = rng(1701);
  ctx.fillStyle = "#140e0d";
  ctx.fillRect(0, 0, W, H);
  // Narrow boards, staggered, each its own tone: about four to a tile, so nothing reads as a repeating plank.
  const bh = 12;
  for (let y = 0; y < H; y += bh) {
    let x = -rand() * 90;
    while (x < W) {
      const len = 56 + rand() * 110;
      const l = 9 + rand() * 7;
      const h = 18 + rand() * 12;
      ctx.fillStyle = `hsl(${h.toFixed(1)},${(26 + rand() * 12).toFixed(1)}%,${l.toFixed(1)}%)`;
      ctx.fillRect(x + 0.5, y + 0.5, len - 1, bh - 1);
      // Grain.
      ctx.strokeStyle = `rgba(${rand() < 0.5 ? "255,220,180" : "0,0,0"},${(0.04 + rand() * 0.06).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      for (let g = 0; g < 2; g++) {
        const gy = y + 2.5 + rand() * (bh - 5);
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.bezierCurveTo(x + len * 0.3, gy + (rand() - 0.5) * 2, x + len * 0.7, gy + (rand() - 0.5) * 2, x + len - 2, gy);
        ctx.stroke();
      }
      // A worn top edge catches a little light.
      ctx.fillStyle = "rgba(255,226,190,0.035)";
      ctx.fillRect(x + 0.5, y + 0.5, len - 1, 1);
      // Nail heads at the ends.
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x + 3, y + 3, 1.4, 1.4);
      ctx.fillRect(x + 3, y + bh - 4.4, 1.4, 1.4);
      x += len;
    }
  }
  // A few boards lifted and gone: black water under the floor.
  for (const [c, r, w] of [
    [12.2, 2.1, 46],
    [6.6, 8.6, 38],
  ] as const) {
    const x = c * C;
    const y = Math.round((r * C) / bh) * bh;
    ctx.fillStyle = "#05080b";
    ctx.fillRect(x, y, w, bh);
    ctx.fillStyle = "rgba(60,100,130,0.35)";
    ctx.fillRect(x + 3, y + 4, w - 8, 2);
    ctx.strokeStyle = "rgba(255,220,180,0.12)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, bh - 1);
  }
  // The whole floor is damp: colder and darker, more so towards the walls.
  ctx.fillStyle = "rgba(16,26,42,0.2)";
  ctx.fillRect(0, 0, W, H);

  // Puddles: the floor darkened round them, feathered water over the boards, the lamps reflected in it, and a
  // thin lit rim on the far edge only (a full outline makes them look cut out and laid on top).
  const lights = lightsFor(world);
  const water = art.waterOverlay;
  const pattern = ready(water) ? ctx.createPattern(water, "repeat") : null;
  for (const pd of PUDDLES) {
    const x = pd.c * C;
    const y = pd.r * C;
    const box = [x - pd.rx * 1.6, y - pd.ry * 1.6, pd.rx * 3.2, pd.ry * 3.2] as const;
    // Wet boards round the water, fading out.
    for (const [k, a] of [
      [1.45, 0.1],
      [1.28, 0.12],
      [1.14, 0.14],
    ] as const) {
      ctx.fillStyle = `rgba(4,7,12,${a})`;
      blob(ctx, x, y, pd.rx * k, pd.ry * k, pd.seed + 100, 0.26);
      ctx.fill();
    }
    // The water itself, deeper towards the middle.
    for (const [k, a] of [
      [1.0, 0.3],
      [0.9, 0.24],
      [0.76, 0.2],
      [0.58, 0.18],
    ] as const) {
      ctx.fillStyle = `rgba(2,6,13,${a})`;
      blob(ctx, x, y, pd.rx * k, pd.ry * k, pd.seed, 0.22);
      ctx.fill();
    }
    ctx.save();
    blob(ctx, x, y, pd.rx * 0.97, pd.ry * 0.97, pd.seed);
    ctx.clip();
    if (pattern) {
      ctx.globalAlpha = 0.14;
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = pattern;
      ctx.fillRect(...box);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    // The dark ceiling reflected, broken by a few cool streaks of sheen across the surface.
    const sr = rng(pd.seed * 31);
    ctx.fillStyle = "rgba(150,180,215,0.07)";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x + (sr() - 0.5) * pd.rx, y + (sr() - 0.7) * pd.ry, pd.rx * (0.25 + sr() * 0.3), 1.6 + sr() * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lamps in the water: a soft glow and a streak below each light near enough.
    ctx.globalCompositeOperation = "screen";
    for (const l of lights) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d > l.r + pd.rx) continue;
      const k = Math.max(0, 1 - d / (l.r + pd.rx));
      const gx = Math.max(x - pd.rx * 0.75, Math.min(x + pd.rx * 0.75, l.x));
      const gy = Math.max(y - pd.ry * 0.55, Math.min(y + pd.ry * 0.55, l.y + 18));
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, pd.rx * 0.8);
      g.addColorStop(0, `rgba(${l.color},${(0.5 * k).toFixed(3)})`);
      g.addColorStop(1, `rgba(${l.color},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(...box);
      const s = ctx.createLinearGradient(gx, gy - 14, gx, gy + 18);
      s.addColorStop(0, `rgba(${l.color},0)`);
      s.addColorStop(0.4, `rgba(${l.color},${(0.7 * k).toFixed(3)})`);
      s.addColorStop(1, `rgba(${l.color},0)`);
      ctx.fillStyle = s;
      ctx.beginPath();
      ctx.ellipse(gx, gy + 2, 3, Math.min(pd.ry * 0.7, 17), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
    // The far rim catches the light; the near edge has none.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - pd.rx * 1.5, y - pd.ry * 1.5, pd.rx * 3, pd.ry * 1.25);
    ctx.clip();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(175,205,228,0.15)";
    blob(ctx, x, y, pd.rx * 0.97, pd.ry * 0.97, pd.seed);
    ctx.stroke();
    ctx.restore();
  }

  // Grates the water drains into.
  grate(ctx, 6.0 * C, 3.15 * C);
  grate(ctx, 13.7 * C, 8.0 * C, 30, 18);
  grate(ctx, 9.1 * C, 6.55 * C, 22, 14);
  grate(ctx, 0.9 * C, 6.5 * C, 22, 14);

  // What the water carried in: drowned books and loose pages.
  openBook(ctx, 5.0 * C, 3.35 * C, -0.35, 5);
  lyingBook(ctx, art, 9.7 * C, 2.75 * C, 1.2, 2, 22, 0.6);
  lyingBook(ctx, art, 8.5 * C, 2.1 * C, -0.3, 6, 20, 0.6);
  lyingBook(ctx, art, 13.0 * C, 7.6 * C, 0.4, 3, 22, 0.7);
  openBook(ctx, 14.3 * C, 7.05 * C, 0.25, 9, 17);
  lyingBook(ctx, art, 4.35 * C, 7.3 * C, -1.0, 7, 20, 0.6);
  lyingBook(ctx, art, 15.1 * C, 2.6 * C, 0.8, 4, 18, 0.6);
  loosePage(ctx, 1.25 * C, 4.6 * C, 0.4);
  loosePage(ctx, 9.0 * C, 6.15 * C, -0.7);
  loosePage(ctx, 12.6 * C, 6.0 * C, 1.1, 8);
  loosePage(ctx, 6.4 * C, 1.4 * C, -0.2, 8);
  loosePage(ctx, 10.1 * C, 3.4 * C, 0.6, 7);
  loosePage(ctx, 2.4 * C, 6.6 * C, 2.2, 8);
  loosePage(ctx, 15.0 * C, 6.1 * C, -1.3, 7);
}

// --- 2. Carpet marks ---

function carpet(ctx: CanvasRenderingContext2D, _p: RoomPaint, cells: Array<[number, number]>) {
  const on = new Set(cells.map(([c, r]) => `${c},${r}`));
  // Damp all through: the dye darker and duller than in the dry rooms (the gold edging is outside this clip).
  ctx.fillStyle = "rgba(16,12,26,0.3)";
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
  // Wet along its edges, where the water reaches the runner.
  for (const [c, r] of cells) {
    const x = c * C;
    const y = r * C;
    const band = 9;
    const edge = (dx: number, dy: number) => !on.has(`${c + dx},${r + dy}`);
    const strip = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(8,18,30,0.42)");
      g.addColorStop(1, "rgba(8,18,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    if (edge(0, -1)) strip(x, y, x, y + band, x, y, C, band);
    if (edge(0, 1)) strip(x, y + C, x, y + C - band, x, y + C - band, C, band);
    if (edge(-1, 0)) strip(x, y, x + band, y, x, y, band, C);
    if (edge(1, 0)) strip(x + C, y, x + C - band, y, x + C - band, y, band, C);
  }
  // Water stains with pale tide marks, and a few worn patches; never on every tile.
  const rand = rng(4242);
  for (const [c, r] of cells) {
    const roll = rand();
    const x = c * C + C * (0.25 + rand() * 0.5);
    const y = r * C + C * (0.25 + rand() * 0.5);
    if (roll < 0.55) {
      const rr = 9 + rand() * 13;
      const seed = Math.floor(rand() * 1000);
      ctx.fillStyle = "rgba(10,18,30,0.38)";
      blob(ctx, x, y, rr, rr * 0.8, seed, 0.3);
      ctx.fill();
      ctx.strokeStyle = "rgba(232,212,176,0.26)";
      ctx.lineWidth = 1.1;
      blob(ctx, x, y, rr, rr * 0.8, seed, 0.3);
      ctx.stroke();
      if (rand() < 0.5) {
        ctx.strokeStyle = "rgba(232,212,176,0.08)";
        blob(ctx, x + 2, y + 1, rr * 1.35, rr * 1.05, seed + 1, 0.3);
        ctx.stroke();
      }
    } else if (roll < 0.58) {
      ctx.fillStyle = "rgba(245,222,190,0.05)";
      blob(ctx, x, y, 12 + rand() * 8, 8 + rand() * 5, Math.floor(rand() * 1000), 0.35);
      ctx.fill();
    }
  }
}

// --- 3. Architecture ---

function architecture(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { world, art } = p;
  const W = world.w;
  const H = world.h;
  // Shadows the walls throw onto the floor.
  const edgeShadow = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number, a: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(3,2,5,${a})`);
    g.addColorStop(1, "rgba(3,2,5,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  const wallH = 14;
  const side = 8;
  edgeShadow(0, wallH, 0, wallH + 34, 0, wallH, W, 34, 0.6);
  edgeShadow(side, 0, side + 26, 0, side, 0, 26, H, 0.5);
  edgeShadow(W - side, 0, W - side - 26, 0, W - side - 26, 0, 26, H, 0.5);
  edgeShadow(0, H - 6, 0, H - 24, 0, H - 24, W, 18, 0.45);

  // The back wall's foot, seen from above: dark wood panels with a brass rail along the top of the skirting.
  const top = ctx.createLinearGradient(0, 0, 0, wallH);
  top.addColorStop(0, "#0b0706");
  top.addColorStop(0.6, "#22150f");
  top.addColorStop(1, "#311e15");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, wallH);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  for (let x = 24; x < W; x += 48) ctx.fillRect(x, 1, 1.2, wallH - 2);
  ctx.fillStyle = "rgba(255,220,170,0.06)";
  for (let x = 25.2; x < W; x += 48) ctx.fillRect(x, 1, 1, wallH - 2);
  ctx.fillStyle = "rgba(198,161,90,0.6)";
  ctx.fillRect(0, wallH - 1.5, W, 1.3);
  // A tide line along the wall where the water stood higher.
  ctx.fillStyle = "rgba(200,190,160,0.12)";
  ctx.fillRect(0, wallH - 5, W, 1);
  // Side walls and the near edge.
  const wallSide = (x: number, dir: number) => {
    const g = ctx.createLinearGradient(x, 0, x + dir * side, 0);
    g.addColorStop(0, "#0a0605");
    g.addColorStop(1, "#24160f");
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x, x + dir * side), 0, side, H);
    ctx.fillStyle = "rgba(198,161,90,0.4)";
    ctx.fillRect(x + dir * side - (dir > 0 ? 1 : 0), wallH, 1, H - wallH - 6);
  };
  wallSide(0, 1);
  wallSide(W, -1);
  ctx.fillStyle = "#0b0706";
  ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = "rgba(198,161,90,0.35)";
  ctx.fillRect(0, H - 6.5, W, 1);

  // The way in on the left: an opening in the wall, darker beyond.
  const inY = 2 * C;
  const deep = ctx.createLinearGradient(0, 0, 18, 0);
  deep.addColorStop(0, "rgba(2,1,3,0.9)");
  deep.addColorStop(1, "rgba(2,1,3,0)");
  ctx.fillStyle = deep;
  ctx.fillRect(0, inY - 2, 18, C + 4);
  for (const jy of [inY - 6, inY + C]) {
    ctx.fillStyle = "#2b2420";
    ctx.fillRect(0, jy, 11, 6);
    ctx.fillStyle = "rgba(255,230,200,0.12)";
    ctx.fillRect(0, jy, 11, 1);
  }

  // The leaking pipe along the top wall, with flanges and brackets.
  const py = 6;
  const pipe = ctx.createLinearGradient(0, py - 3, 0, py + 3);
  pipe.addColorStop(0, "#c88a56");
  pipe.addColorStop(0.45, "#8a5532");
  pipe.addColorStop(1, "#3e2414");
  ctx.fillStyle = pipe;
  ctx.fillRect(0, py - 3, W, 6);
  for (let x = 40; x < W; x += 118) {
    ctx.fillStyle = "#5a3820";
    ctx.fillRect(x - 3, py - 4.5, 6, 9);
    ctx.fillStyle = "rgba(255,210,160,0.35)";
    ctx.fillRect(x - 3, py - 4.5, 6, 1);
  }
  // Verdigris and rust streaks where it leaks.
  for (const l of LEAKS) {
    if (l.y0 > 20) continue;
    ctx.fillStyle = "rgba(90,150,120,0.5)";
    ctx.beginPath();
    ctx.ellipse(l.x, py + 2, 5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(120,70,40,0.35)";
    ctx.fillRect(l.x - 1, py + 3, 2, 7);
  }
  // Corner posts.
  for (const [x, y] of [
    [0, 0],
    [W - 14, 0],
    [0, H - 12],
    [W - 14, H - 12],
  ]) {
    ctx.fillStyle = "#1c1412";
    ctx.fillRect(x, y, 14, 12);
    ctx.fillStyle = "rgba(198,161,90,0.4)";
    ctx.fillRect(x, y, 14, 1);
  }
  // Wall lanterns.
  const lamp = art.doorLamp;
  for (const x of LANTERNS) {
    if (ready(lamp)) fitImage(ctx, lamp, x, 16, 22, 30);
    else {
      ctx.fillStyle = "#e6c36a";
      roundRect(ctx, x - 5, 6, 10, 16, 2);
      ctx.fill();
    }
  }
}

// --- 4. Props ---

function props(ctx: CanvasRenderingContext2D, p: RoomPaint, cells: Array<[number, number]>) {
  const { art } = p;
  const has = new Set(cells.map(([c, r]) => `${c},${r}`));
  const done = new Set<string>();
  const take = (...keys: string[]) => {
    if (!keys.every((k) => has.has(k) && !done.has(k))) return false;
    keys.forEach((k) => done.add(k));
    return true;
  };
  // Back to front, so nearer pieces overlap further ones.
  const order = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [c, r] of order) {
    const key = `${c},${r}`;
    if (done.has(key)) continue;
    const x = c * C + C / 2;
    const y = r * C + C / 2;
    if (key === "1,8" && take("1,8", "2,8")) {
      toppledCase(ctx, art, 1 * C + 4, 8.45 * C, 2 * C - 8, 51);
      continue;
    }
    done.add(key);
    switch (key) {
      case "1,1":
        bookcase(ctx, art, c, r, 11, 0.38);
        break;
      case "2,1":
        bookcase(ctx, art, c, r, 12, 0.32, -0.035);
        lyingBook(ctx, art, x + 6, y + C * 0.5, 0.5, 1, 16, 0.6);
        break;
      case "3,1":
        bucket(ctx, x, y + 4, 24);
        lyingBook(ctx, art, x + 13, y + 15, -0.6, 5, 15, 0.7);
        break;
      case "8,0":
        bookcase(ctx, art, c, r, 21, 0.22);
        break;
      case "9,0":
        // The burst pipe, coming out of the wall between the shelves.
        if (!paintedProp(ctx, art.pipeProp, x, y + 2, C, C, 0)) bookStack(ctx, x, y + 14, 2, 4);
        break;
      case "10,0":
        bookcase(ctx, art, c, r, 23, 0.26, 0.02);
        break;
      case "13,1":
        if (!paintedProp(ctx, art.rotundaDesk, x, y + 2, C + 6, C + 2, 0.22, 31)) crate(ctx, x, y + 14, 31);
        break;
      case "14,1":
        crate(ctx, x, y + 14, 33, 0.45);
        break;
      case "3,8":
        if (!paintedProp(ctx, art.annexStorage, x, y - 1, C, C + 2, 0.25, 41)) bookStack(ctx, x, y + 14, 41, 6);
        break;
      case "4,8":
        bookStack(ctx, x - 4, y + 15, 43, 6, 0.6);
        lyingBook(ctx, art, x + 12, y + 16, 0.9, 6, 15, 0.7);
        break;
      default:
        // Any other blocked tile (another layout of the room): a varied pile or a shelf.
        if ((c * 7 + r * 3) % 3 === 0) bookcase(ctx, art, c, r, c * 31 + r, 0.3);
        else bookStack(ctx, x, y + 14, c * 13 + r * 7, 4 + ((c + r) % 3), 0.55);
    }
  }
  // Puddles creep round the furniture's feet.
  contactShadow(ctx, 2 * C, 1.98 * C, 70, 6, 0.25);
}

// --- 5. Shade ---

function shade(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const { w: W, h: H } = p.world;
  const v = ctx.createRadialGradient(W * 0.52, H * 0.52, W * 0.3, W * 0.52, H * 0.52, W * 0.72);
  v.addColorStop(0, "rgba(4,3,10,0)");
  v.addColorStop(1, "rgba(4,3,10,0.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// --- 7. Ambient ---

function ripple(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, max: number) {
  const a = (1 - k) * 0.55;
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(190,215,235,${a.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, 1.5 + max * k, (1.5 + max * k) * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function ambient(ctx: CanvasRenderingContext2D, p: RoomPaint) {
  const t = p.t;
  ctx.save();
  ctx.lineWidth = 1;
  // Drips: a drop falls, then rings spread where it lands.
  const fall = 0.42;
  for (const l of LEAKS) {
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
      const max = l.small ? 8 : 18;
      for (const lag of [0, 0.28]) {
        const k = (since - lag) / 1.3;
        if (k > 0 && k < 1) ripple(ctx, l.x, l.y1, k, max * (lag ? 0.75 : 1));
      }
    }
  }
  // Now and then a ring on still water, somewhere in each puddle.
  PUDDLES.forEach((pd, i) => {
    const period = 3.6 + (i % 4) * 0.9;
    const cycle = Math.floor((t + i * 1.3) / period);
    const k = ((t + i * 1.3) % period) / 1.6;
    if (k >= 1) return;
    const rand = rng(cycle * 97 + i * 13);
    const x = pd.c * C + (rand() - 0.5) * pd.rx;
    const y = pd.r * C + (rand() - 0.5) * pd.ry;
    ripple(ctx, x, y, k, 12);
  });
  // Dust in the lamplight, drifting up.
  ctx.globalCompositeOperation = "lighter";
  const lights = lightsFor(p.world).filter((l) => l.flicker > 0);
  for (let i = 0; i < 26; i++) {
    const l = lights[i % lights.length];
    const sp = 0.6 + ((i * 37) % 10) / 12;
    const life = 9;
    const u = ((t * sp * 0.12 + i * 0.137) % 1 + 1) % 1;
    const ang = i * 2.39;
    const x = l.x + Math.cos(ang) * l.r * 0.42 + Math.sin(t * 0.4 * sp + i) * 8;
    const y = l.y + Math.sin(ang) * l.r * 0.25 + 18 - u * life * 6;
    const a = Math.sin(u * Math.PI) * (0.35 + 0.25 * Math.sin(t * 3 + i));
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(255,222,170,${a.toFixed(3)})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();
}

registerScene("overflow", {
  floor,
  carpet,
  architecture,
  props,
  shade,
  lights: lightsFor,
  ambient,
});
