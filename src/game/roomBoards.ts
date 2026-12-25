/**
 * What the 17 classic boards are made of (roomKit.ts does the building): each room's walls, floor, colours, light and
 * doorways. Everything a design doesn't override (board*.ts) comes from here.
 */
import { CELL } from "./engine";
import { drawBasementFloor } from "./drawBasement.ts";
import { rng, type RoomPaint } from "./drawRoom.ts";
import { BRASS, cornice, deepBay, midnightWindow, pilaster, shelfBooks, wallPier } from "./roomLibrary.ts";
import { IRON, OAK, STEEL, STONE, WARMSTONE, WOOD, archPath, archWindow, beam, boards, column, courses, halo, lantern, makeRoom, type Pal, type Theme, type WallBox } from "./roomKit.ts";

type G = CanvasRenderingContext2D;
const C = CELL;
const NIGHT: [string, string] = ["#101a3c", "#34508c"];

/** Repeat a bay across a wall: `draw(x, width, index)` for each, evenly spaced. */
function bays(b: WallBox, pitch: number, draw: (x: number, w: number, i: number, n: number) => void) {
  const n = Math.max(1, Math.round((b.x1 - b.x0) / pitch));
  const w = (b.x1 - b.x0) / n;
  for (let i = 0; i < n; i++) draw(b.x0 + i * w, w, i, n);
}

// --- Walls ---

/** Bookcases between piers, with windows in the bays `glass` picks. */
const bookWall = (pitch: number, glass: (i: number, n: number) => boolean, books = 3) => (g: G, b: WallBox) => {
  g.fillStyle = "#0e0704";
  g.fillRect(b.x0, b.top, b.x1 - b.x0, b.h);
  const y = b.top + 12;
  const h = b.foot - 2 - y;
  bays(b, pitch, (x, w, i, n) => {
    if (glass(i, n)) midnightWindow(g, x + 8, y, w - 8, h, 60 + i * 17);
    else deepBay(g, x + 8, y, w - 8, h, 60 + i * 17 + b.storey * 131, books, i % 3 === 0 ? 0.8 : 0.35);
    if (i % 2) wallPier(g, x - 1, y - 1, 10, h + 1, 200 + i);
    else pilaster(g, x, y - 1, 8, h + 1, 200 + i);
  });
  cornice(g, b.x0, b.x1, b.top, 9);
};

/** Masonry with something in each bay. */
const masonry = (tones: string[], gap: string, course: number, len: number, pitch: number, feature: (g: G, x: number, w: number, y: number, h: number, i: number, n: number, b: WallBox) => void) => (g: G, b: WallBox) => {
  courses(g, b.x0, b.top, b.x1 - b.x0, b.h, tones, gap, course, len, 31 + b.storey * 7, 0.07);
  const y = b.top + 9;
  bays(b, pitch, (x, w, i, n) => feature(g, x, w, y, b.foot - 4 - y, i, n, b));
  beam(g, b.x0, b.top, b.x1 - b.x0, 6, { dark: gap, mid: tones[0], light: tones[tones.length - 1], edge: tones[0] });
};

/** Panelling: a dado, tall raised panels and a rail. */
function panelling(g: G, b: WallBox, pal: Pal, field: string, pitch: number, feature?: (x: number, w: number, y: number, h: number, i: number, n: number) => void) {
  boards(g, b.x0, b.top, b.x1 - b.x0, b.h, pal, 24, 11);
  const y = b.top + 10;
  const h = b.foot - 4 - y;
  bays(b, pitch, (x, w, i, n) => {
    g.fillStyle = "rgba(0,0,0,0.4)";
    g.fillRect(x + 5, y + 1, w - 10, h - 1);
    g.fillStyle = field;
    g.fillRect(x + 6.5, y + 2.5, w - 13, h - 5);
    g.strokeStyle = pal.edge;
    g.globalAlpha = 0.45;
    g.lineWidth = 0.8;
    g.strokeRect(x + 9, y + 5, w - 18, h - 10);
    g.globalAlpha = 1;
    feature?.(x + 6.5, w - 13, y + 2.5, h - 5, i, n);
    beam(g, x - 3.5, y - 1, 7, h + 2, pal, true);
  });
  beam(g, b.x0, b.top, b.x1 - b.x0, 7, pal);
  g.fillStyle = pal.edge;
  g.globalAlpha = 0.6;
  g.fillRect(b.x0, b.top + 6.5, b.x1 - b.x0, 0.9);
  g.globalAlpha = 1;
}

/** Banks of small drawers with brass pulls and paper labels. */
export function drawerBank(g: G, x: number, y: number, w: number, h: number, seed: number, dw = 13, dh = 8, pal: Pal = OAK) {
  const rand = rng(seed);
  g.fillStyle = "#140c07";
  g.fillRect(x, y, w, h);
  const nx = Math.max(1, Math.round(w / dw));
  const ny = Math.max(1, Math.round(h / dh));
  for (let r = 0; r < ny; r++)
    for (let c = 0; c < nx; c++) {
      const X = x + (c * w) / nx + 0.6;
      const Y = y + (r * h) / ny + 0.6;
      const W = w / nx - 1.2;
      const H = h / ny - 1.2;
      const out = rand() < 0.05;
      g.fillStyle = rand() < 0.4 ? pal.light : pal.mid;
      g.fillRect(X, Y, W, H);
      g.fillStyle = "rgba(0,0,0,0.28)";
      g.fillRect(X, Y + H - 1, W, 1);
      g.fillStyle = "rgba(255,230,190,0.13)";
      g.fillRect(X, Y, W, 0.7);
      g.fillStyle = rand() < 0.8 ? "#cdbb92" : "#a89468";
      g.fillRect(X + W * 0.25, Y + H * 0.22, W * 0.5, H * 0.28);
      g.fillStyle = BRASS.light;
      g.fillRect(X + W / 2 - 1.2, Y + H * 0.68, 2.4, 1);
      if (out) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillRect(X, Y + H, W, 2);
      }
    }
}

const books = (g: G, x: number, y: number, w: number, h: number, rows: number, seed: number) => {
  g.fillStyle = "#120a07";
  g.fillRect(x, y, w, h);
  const rh = h / rows;
  for (let k = 0; k < rows; k++) {
    shelfBooks(g, x + 1.5, x + w - 1.5, y + (k + 1) * rh - 1.5, rh - 3.5, seed + k * 19);
    g.fillStyle = "#3a2416";
    g.fillRect(x, y + (k + 1) * rh - 1.6, w, 1.6);
  }
};

function crateStack(g: G, x: number, foot: number, w: number, seed: number) {
  const rand = rng(seed);
  let y = foot;
  for (let k = 0; k < 2; k++) {
    const h = 11 + rand() * 6;
    const bw = w * (k ? 0.62 : 0.95);
    const bx = x + (w - bw) * rand();
    boards(g, bx, y - h, bw, h, OAK, 7, seed + k);
    g.strokeStyle = "rgba(20,12,6,0.8)";
    g.lineWidth = 1.2;
    g.strokeRect(bx + 0.6, y - h + 0.6, bw - 1.2, h - 1.2);
    g.fillStyle = "rgba(226,210,170,0.55)";
    g.fillRect(bx + bw * 0.35, y - h + 4, bw * 0.28, 3.4);
    y -= h;
  }
}

/** A cog, its teeth and spokes; `a` turns it. */
export function cog(g: G, x: number, y: number, r: number, teeth: number, a: number, css = "#6e5a34", dark = "#2a2114") {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = css;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const u = (i / teeth) * Math.PI * 2;
    const s = Math.PI / teeth;
    g.arc(0, 0, r, u - s * 0.45, u + s * 0.45);
    g.arc(0, 0, r * 0.84, u + s * 0.62, u + s * 1.38);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = dark;
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = dark;
  g.beginPath();
  g.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css;
  g.lineWidth = r * 0.16;
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const u = (k / 5) * Math.PI * 2;
    g.moveTo(0, 0);
    g.lineTo(Math.cos(u) * r * 0.7, Math.sin(u) * r * 0.7);
  }
  g.stroke();
  g.fillStyle = css;
  g.beginPath();
  g.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Ivy climbing a wall. */
export function ivy(g: G, x: number, y: number, w: number, h: number, seed: number, n = 90) {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = Math.pow(rand(), 0.6);
    g.fillStyle = ["#1c3320", "#27452a", "#325a33", "#446f3c"][Math.floor(rand() * 4)];
    g.beginPath();
    g.ellipse(x + (rand() - 0.5) * w * (0.4 + v * 0.8) + w / 2, y + v * h, 2.4, 1.6, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
}

/** A riveted pipe along a wall, with brackets. */
export function wallPipe(g: G, x0: number, x1: number, y: number, r: number, tone: [string, string, string] = ["#8a6a4a", "#5a4232", "#241812"]) {
  const gr = g.createLinearGradient(0, y - r, 0, y + r);
  gr.addColorStop(0, tone[1]);
  gr.addColorStop(0.3, tone[0]);
  gr.addColorStop(1, tone[2]);
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.fillRect(x0, y - r + 3, x1 - x0, r * 2);
  g.fillStyle = gr;
  g.fillRect(x0, y - r, x1 - x0, r * 2);
  for (let x = x0 + 30; x < x1; x += 92) {
    g.fillStyle = tone[2];
    g.fillRect(x, y - r - 1.5, 6, r * 2 + 3);
    g.fillStyle = tone[0];
    g.fillRect(x, y - r - 1.5, 1.4, r * 2 + 3);
  }
}

// --- The rooms ---

/** The big boards' walls, and the small ones'. */
const BIG = { l: 18, t: 50, r: 18, b: 14 };
const SMALL = { l: 20, t: 54, r: 20, b: 16 };
/** Lamps every so often along the back wall. */
const along = (cols: number, xs: number[], y: number, more: Partial<NonNullable<Theme["lamps"]>[number]> = {}) => xs.map((x) => ({ x: x * cols, y, ...more }));

const mezzWall = bookWall(66, (i) => i % 4 === 2);
const archiveDrawers = (g: G, b: WallBox) => {
  g.fillStyle = "#120b07";
  g.fillRect(b.x0, b.top, b.x1 - b.x0, b.h);
  bays(b, 78, (x, w, i) => {
    const y = b.top + 8;
    const h = b.foot - 4 - y;
    if (i % 3 === 1) {
      // Pigeonholes of rolled parchment.
      g.fillStyle = "#170e09";
      g.fillRect(x + 4, y, w - 8, h);
      const rand = rng(90 + i + b.storey * 50);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 6; c++) {
          const cw = (w - 8) / 6;
          const ch = h / 4;
          g.strokeStyle = OAK.mid;
          g.lineWidth = 1.2;
          g.strokeRect(x + 4 + c * cw, y + r * ch, cw, ch);
          for (let k = 0; k < 3; k++)
            if (rand() < 0.8) {
              g.fillStyle = rand() < 0.5 ? "#cdb98a" : "#a8925f";
              g.beginPath();
              g.arc(x + 4 + (c + 0.3 + (k % 2) * 0.4) * cw, y + (r + 0.72 - (k === 2 ? 0.36 : 0)) * ch, 1.9, 0, Math.PI * 2);
              g.fill();
              g.fillStyle = "#3a2a16";
              g.fillRect(x + 4 + (c + 0.3 + (k % 2) * 0.4) * cw - 0.5, y + (r + 0.72 - (k === 2 ? 0.36 : 0)) * ch - 0.5, 1, 1);
            }
        }
    } else drawerBank(g, x + 4, y, w - 8, h, 70 + i + b.storey * 31);
    beam(g, x - 3, y - 2, 7, h + 4, OAK, true);
  });
  beam(g, b.x0, b.top, b.x1 - b.x0, 7, OAK);
};

const cageWall = (g: G, b: WallBox) => {
  courses(g, b.x0, b.top, b.x1 - b.x0, b.h, ["#26262c", "#2e2e35", "#35343b"], "#131217", 10, 26, 21, 0.05);
  bays(b, 88, (x, w, i) => {
    const y = b.top + 9;
    const h = b.foot - 4 - y;
    books(g, x + 8, y, w - 16, h, 3, 300 + i * 9 + b.storey * 41);
    // An iron grille over the books, a brass lock in the middle.
    g.strokeStyle = "#0c0c10";
    g.lineWidth = 1.8;
    g.beginPath();
    for (let k = x + 12; k < x + w - 9; k += 7) {
      g.moveTo(k, y);
      g.lineTo(k, y + h);
    }
    g.moveTo(x + 8, y + h * 0.34);
    g.lineTo(x + w - 8, y + h * 0.34);
    g.moveTo(x + 8, y + h * 0.7);
    g.lineTo(x + w - 8, y + h * 0.7);
    g.stroke();
    g.strokeStyle = "rgba(150,156,176,0.35)";
    g.lineWidth = 0.6;
    g.beginPath();
    for (let k = x + 11.4; k < x + w - 9; k += 7) {
      g.moveTo(k, y);
      g.lineTo(k, y + h);
    }
    g.stroke();
    g.fillStyle = BRASS.mid;
    g.fillRect(x + w / 2 - 4, y + h / 2 - 4, 8, 9);
    g.fillStyle = "#0a0806";
    g.fillRect(x + w / 2 - 0.8, y + h / 2 - 1, 1.6, 3.4);
    column(g, x, y - 2, 8, h + 4, STONE);
  });
};

const THEMES: Array<[Parameters<typeof makeRoom>[0], Theme]> = [
  [
    "annex",
    {
      frame: SMALL,
      wash: ["#7a6a4c", 0.3],
      drift: { warm: "255,220,160", cool: "12,14,10", a: 0.36 },
      trim: OAK,
      cap: "wood",
      glow: "255,206,132",
      runner: { hue: "#8a4a26", sat: 0.92, dim: 0.06 },
      dark: "#0d0a07",
      lamps: along(16, [0.2, 0.5, 0.8], -26, { color: "255,226,170", r: 78, a: 0.26, flicker: 0.05 }),
      wall(g, b) {
        // A lumber room: rough boards, posts and braces, crates and spare shelves pushed against the wall.
        boards(g, b.x0, b.top, b.x1 - b.x0, b.h, { dark: "#1d150d", mid: "#3a2c1d", light: "#584530", edge: "#7a6242" }, 13, 5 + b.storey);
        bays(b, 82, (x, w, i) => {
          const y = b.top + 8;
          if (i % 3 === 0) books(g, x + 12, b.foot - 34, w - 20, 31, 2, 40 + i + b.storey * 9);
          else {
            crateStack(g, x + 12, b.foot - 3, w * 0.4, 50 + i * 3 + b.storey);
            crateStack(g, x + 14 + w * 0.4, b.foot - 3, w * 0.36, 80 + i * 5 + b.storey);
          }
          g.save();
          g.translate(x + 4, y + 2);
          g.rotate(0.62);
          beam(g, 0, -2, 26, 4, OAK);
          g.restore();
          g.save();
          g.translate(x + 2, y + 2);
          g.rotate(Math.PI - 0.62);
          beam(g, 0, -2, 26, 4, OAK);
          g.restore();
          beam(g, x - 1, b.top, 8, b.h, OAK, true);
        });
        beam(g, b.x0, b.top, b.x1 - b.x0, 9, OAK);
        for (const k of [0.2, 0.5, 0.8]) {
          const x = k * 16 * C;
          g.strokeStyle = "#0c0906";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(x, b.top + 8);
          g.lineTo(x, b.top + 22);
          g.stroke();
          g.fillStyle = "#ffedc0";
          g.beginPath();
          g.arc(x, b.top + 26, 3, 0, Math.PI * 2);
          g.fill();
          halo(g, x, b.top + 26, 26, "255,224,160", 0.45);
        }
      },
    },
  ],
  [
    "mezzanine",
    {
      frame: SMALL,
      wash: ["#a8742a", 0.24],
      trim: WOOD,
      cap: "wood",
      glow: "255,192,112",
      runner: { hue: "#2e4a96", sat: 0.92 },
      dark: "#0c0706",
      lamps: along(16, [0.13, 0.41, 0.63, 0.9], -24, { r: 78, a: 0.28 }),
      wall: mezzWall,
    },
  ],
  [
    "mezzanineB",
    {
      frame: BIG,
      wash: ["#5a6a58", 0.26],
      drift: { warm: "230,240,210", cool: "8,12,18", a: 0.3 },
      trim: { dark: "#17201d", mid: "#2c3d36", light: "#4a6156", edge: "#a08a54" },
      cap: "wood",
      glow: "255,204,130",
      exitGlow: "190,224,210",
      runner: { hue: "#3a68a8", sat: 0.92 },
      dark: "#080b0b",
      lamps: along(22, [0.14, 0.38, 0.62, 0.86], -22, { color: "200,232,210", r: 84, a: 0.22, flicker: 0 }),
      wall(g, b) {
        panelling(g, b, { dark: "#17201d", mid: "#2a3a34", light: "#466056", edge: "#a08a54" }, "#1a2622", 74, (x, w, y, h, i) => {
          if (i % 3 === 1) archWindow(g, x + w / 2 - 13, y + 1, 26, h - 3, WARMSTONE, ["#0e2232", "#3c6a78"], i, { panes: 3 });
          else books(g, x + 3, y + 3, w - 6, h - 6, 2, 500 + i * 7 + b.storey * 17);
        });
      },
    },
  ],
  [
    "archive",
    {
      frame: SMALL,
      tile: { art: "floorArchive", dim: 0.12 },
      wash: ["#6a5636", 0.22],
      trim: OAK,
      cap: "wood",
      glow: "255,186,110",
      shine: 0.62,
      runner: { hue: "#da4958", sat: 0.92 },
      dark: "#080507",
      vignette: 0.16,
      lamps: along(16, [0.16, 0.5, 0.84], -26, { color: "255,190,120", r: 70, a: 0.2 }),
      wall: archiveDrawers,
    },
  ],
  [
    "archiveB",
    {
      frame: BIG,
      tile: { art: "floorArchive", dim: 0.1 },
      wash: ["#4a5060", 0.34],
      drift: { warm: "200,210,240", cool: "6,6,14", a: 0.3 },
      trim: { dark: "#1c1c22", mid: "#34343c", light: "#54545f", edge: "#8a7a58" },
      cap: "stone",
      glow: "255,178,106",
      shine: 0.6,
      runner: { hue: "#d05684", sat: 0.92 },
      dark: "#060509",
      vignette: 0.16,
      lamps: along(22, [0.1, 0.37, 0.63, 0.9], -22, { color: "230,196,150", r: 66, a: 0.18 }),
      wall: cageWall,
    },
  ],
  [
    "rarebooks",
    {
      frame: SMALL,
      tile: { art: "floorRarebooks", dim: 0.34 },
      trim: { dark: "#1c1310", mid: "#3a251c", light: "#5e3f2e", edge: "#caa04e" },
      cap: "wood",
      glow: "255,212,140",
      runner: { hue: "#1c4a34", sat: 0.92, dim: 0.06 },
      dark: "#0a0706",
      lamps: along(16, [0.19, 0.5, 0.81], -22, { color: "255,222,160", r: 80, a: 0.26, flicker: 0 }),
      wall(g, b) {
        // Gilt cabinets under glass, on green cloth.
        panelling(g, b, { dark: "#1c1310", mid: "#3a251c", light: "#5e3f2e", edge: "#caa04e" }, "#14261e", 86, (x, w, y, h, i) => {
          if (i % 2) {
            books(g, x + 4, y + 4, w - 8, h - 8, 2, 700 + i * 5 + b.storey * 13);
            g.fillStyle = "rgba(190,220,230,0.1)";
            g.fillRect(x + 4, y + 4, w - 8, h - 8);
            g.strokeStyle = BRASS.light;
            g.lineWidth = 1.2;
            g.strokeRect(x + 4, y + 4, (w - 8) / 2, h - 8);
            g.strokeRect(x + 4 + (w - 8) / 2, y + 4, (w - 8) / 2, h - 8);
          } else {
            // One great book open on a stand, lit from above.
            const cx = x + w / 2;
            halo(g, cx, y + 13, 24, "255,220,150", 0.3);
            beam(g, cx - 2, y + h - 12, 4, 12, WOOD, true);
            g.fillStyle = "#4a1820";
            g.fillRect(cx - 13, y + h - 24, 26, 13);
            g.fillStyle = "#e6d8b4";
            g.fillRect(cx - 11.5, y + h - 23, 11, 11);
            g.fillRect(cx + 0.5, y + h - 23, 11, 11);
            g.fillStyle = "rgba(90,60,30,0.55)";
            for (let k = 0; k < 4; k++) {
              g.fillRect(cx - 10, y + h - 21 + k * 2.3, 8, 0.7);
              g.fillRect(cx + 2, y + h - 21 + k * 2.3, 8, 0.7);
            }
            g.strokeStyle = "rgba(200,225,235,0.35)";
            g.lineWidth = 1;
            g.strokeRect(cx - 17, y + h - 30, 34, 26);
          }
        });
      },
    },
  ],
  [
    "loop",
    {
      frame: BIG,
      sky: ["#04060f", "#1a2648"],
      tile: { art: "floorCourtyard", dim: 0.32 },
      wash: ["#6a7488", 0.45],
      drift: { warm: "200,214,255", cool: "8,10,24", a: 0.34 },
      trim: STONE,
      cap: "stone",
      glow: "255,196,120",
      dark: "#07080d",
      lamps: along(22, [0.09, 0.5, 0.91], -20, { color: "184,206,255", r: 110, a: 0.2, flicker: 0 }),
      wall: masonry(["#3e424c", "#4a4e59", "#565b67", "#626876"], "#20222a", 10, 24, 62, (g, x, w, y, h, i) => {
        // The cloister's arcade, the night garden beyond it.
        g.save();
        archPath(g, x + 8, y + 1, w - 16, h, true);
        g.clip();
        const sky = g.createLinearGradient(0, y, 0, y + h);
        sky.addColorStop(0, "#0d1534");
        sky.addColorStop(1, "#3c5688");
        g.fillStyle = sky;
        g.fillRect(x, y, w, h);
        if (i === 5) {
          halo(g, x + w / 2 + 5, y + 14, 22, "220,230,255", 0.7);
          g.fillStyle = "#eef2ff";
          g.beginPath();
          g.arc(x + w / 2 + 5, y + 14, 5, 0, Math.PI * 2);
          g.fill();
        }
        const rand = rng(33 + i);
        for (let k = 0; k < 26; k++) {
          g.fillStyle = rand() < 0.5 ? "#101c22" : "#16282a";
          g.beginPath();
          g.ellipse(x + rand() * w, y + h - rand() * rand() * 24, 7, 5, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        g.strokeStyle = "#7c8394";
        g.lineWidth = 2.4;
        archPath(g, x + 8, y + 1, w - 16, h + 6, true);
        g.stroke();
        column(g, x, y + 12, 8, h - 11, STONE);
      }),
    },
  ],
  [
    "greathall",
    {
      frame: BIG,
      tile: { art: "floorGreathall", dim: 0.34 },
      wash: ["#5a6a8a", 0.34],
      drift: { warm: "210,220,255", cool: "10,8,24", a: 0.34 },
      trim: WARMSTONE,
      cap: "stone",
      glow: "255,200,124",
      runner: { hue: "#5c2e90", sat: 0.92 },
      dark: "#09080f",
      lamps: along(22, [0.14, 0.32, 0.5, 0.68, 0.86], -16, { color: "176,196,255", r: 104, a: 0.19, flicker: 0 }),
      wall: masonry(["#4a4038", "#574b40", "#65574a", "#736454"], "#241d19", 12, 30, 100, (g, x, w, y, h, i) => {
        archWindow(g, x + w / 2 - 20, y - 1, 40, h - 4, WARMSTONE, NIGHT, i * 7, { pointed: true, panes: 4, stained: ["#8a2030", "#c08a30", "#2a4a9a", "#5a2a7a", "#2a6a5a"] });
        column(g, x + 2, y - 3, 13, h + 3, WARMSTONE);
        // A wall light on every pier.
        lantern(g, x + 2, y + h * 0.42, "255,196,112", WARMSTONE, 0.7);
      }),
    },
  ],
  [
    "readingroom",
    {
      frame: BIG,
      tile: { art: "floorReadingroom", dim: 0.32, size: 288, even: 1 },
      trim: { dark: "#2a180d", mid: "#543420", light: "#7e5434", edge: "#c09a54" },
      cap: "wood",
      glow: "255,190,104",
      runner: { hue: "#1c4c50", sat: 0.92, dim: 0.05 },
      dark: "#0d0705",
      lamps: along(22, [0.1, 0.3, 0.7, 0.9], -22, { r: 90, a: 0.28 }),
      wall(g, b) {
        panelling(g, b, { dark: "#2a180d", mid: "#4c2f1d", light: "#7e5434", edge: "#c09a54" }, "#38200f", 80, (x, w, y, h, i) => {
          if (i % 2) books(g, x + 2, y + 2, w - 4, h - 4, 3, 800 + i * 3 + b.storey * 11);
          else {
            // A portrait in a gilt frame.
            const cx = x + w / 2;
            g.fillStyle = "#1a100a";
            g.fillRect(cx - 12, y + 3, 24, h - 8);
            g.fillStyle = ["#3a2a22", "#22302c", "#2c2436"][i % 3];
            g.fillRect(cx - 9, y + 6, 18, h - 14);
            g.fillStyle = "#b08a6a";
            g.beginPath();
            g.arc(cx, y + 14, 3.6, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "#171014";
            g.fillRect(cx - 6, y + 18, 12, h - 27);
            g.strokeStyle = BRASS.mid;
            g.lineWidth = 2;
            g.strokeRect(cx - 11, y + 4, 22, h - 10);
          }
        });
      },
    },
  ],
  [
    "sorting",
    {
      frame: BIG,
      tile: { art: "floorSorting", dim: 0.34, even: 1 },
      drift: { warm: "220,225,220", cool: "14,14,12", a: 0.3 },
      trim: STEEL,
      cap: "steel",
      glow: "214,232,255",
      exitGlow: "255,206,130",
      exitStep: { step: { top: "#8f9a9c", face: "#454e51", nose: "#ffe2a4" }, size: 78 },
      dark: "#0a0b0b",
      lamps: along(22, [0.18, 0.5, 0.82], -40, { color: "216,232,255", r: 120, a: 0.24, flicker: 0 }),
      wall: masonry(["#54483c", "#5e5144", "#675a4c", "#4b4036"], "#2a231d", 6, 13, 96, (g, x, w, y, h, i, _n, b) => {
        if (i % 3 === 1) {
          // Return chutes: brass flaps under a hood.
          for (const k of [0.25, 0.68]) {
            beam(g, x + w * k - 13, y + 5, 26, h - 6, STEEL);
            g.fillStyle = "#0b0d0e";
            g.fillRect(x + w * k - 9, y + 12, 18, 10);
            beam(g, x + w * k - 10, y + 20, 20, 5, { dark: BRASS.dark, mid: BRASS.mid, light: BRASS.light, edge: BRASS.light });
          }
        } else {
          // Pigeonholes full of returns.
          books(g, x + 9, y + 3, w - 14, h - 5, 3, 900 + i * 7 + b.storey * 23);
          g.fillStyle = "#565e60";
          for (let k = x + 9; k < x + w - 4; k += 15) g.fillRect(k, y + 3, 1.6, h - 5);
        }
        beam(g, x - 1, y - 4, 6, h + 6, STEEL, true);
      }),
    },
  ],
  [
    "greenhouse",
    {
      frame: BIG,
      sky: ["#050b14", "#143040"],
      tile: { art: "floorGreenhouse", dim: 0.42 },
      wash: ["#5c7048", 0.4],
      drift: { warm: "220,255,190", cool: "4,18,16", a: 0.4 },
      trim: IRON,
      cap: "stone",
      glow: "255,210,130",
      dark: "#050b09",
      lamps: along(22, [0.12, 0.37, 0.63, 0.88], -20, { color: "176,232,214", r: 116, a: 0.2, flicker: 0 }),
      wall(g, b) {
        // Iron ribs and glass, the night outside and leaves pressed to the panes.
        const sky = g.createLinearGradient(0, b.top, 0, b.foot);
        sky.addColorStop(0, "#0c2030");
        sky.addColorStop(1, "#2f6a66");
        g.fillStyle = sky;
        g.fillRect(b.x0, b.top, b.x1 - b.x0, b.h);
        const rand = rng(61 + b.storey);
        for (let k = 0; k < 170; k++) {
          const v = rand() * rand();
          g.fillStyle = ["#0e2a22", "#15382a", "#1f4a34", "#2c6040"][Math.floor(rand() * 4)];
          g.beginPath();
          g.ellipse(b.x0 + rand() * (b.x1 - b.x0), b.foot - v * b.h * 0.9, 9 * (1 - v) + 3, 3, rand() * 3, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "rgba(200,240,235,0.07)";
        for (let x = b.x0; x < b.x1; x += 62) {
          g.beginPath();
          g.moveTo(x, b.foot);
          g.lineTo(x + 24, b.top);
          g.lineTo(x + 38, b.top);
          g.lineTo(x + 14, b.foot);
          g.fill();
        }
        bays(b, 27, (x, _w, i) => {
          beam(g, x - (i % 4 ? 1 : 3), b.top, i % 4 ? 2 : 6, b.h, IRON, true);
        });
        beam(g, b.x0, b.top + b.h * 0.44, b.x1 - b.x0, 2.4, IRON);
        beam(g, b.x0, b.top, b.x1 - b.x0, 6, IRON);
        courses(g, b.x0, b.foot - 10, b.x1 - b.x0, 10, ["#38443c", "#445246", "#506052"], "#161e1a", 5, 15, 8);
      },
    },
  ],
  [
    "belltower",
    {
      frame: BIG,
      tile: { art: "floorBelltower", dim: 0.32, even: 1 },
      drift: { warm: "220,214,200", cool: "8,8,18", a: 0.34 },
      trim: { dark: "#2a2622", mid: "#4c463e", light: "#70685c", edge: "#a09078" },
      cap: "stone",
      glow: "255,186,104",
      exitGlow: "255,204,128",
      exitStep: { step: { top: "#a39a89", face: "#4e483f", nose: "#ffe2a4" }, size: 78 },
      dark: "#090809",
      lamps: along(22, [0.16, 0.5, 0.84], -18, { color: "186,204,250", r: 116, a: 0.2, flicker: 0 }),
      wall: masonry(["#3c3832", "#48433c", "#544e45", "#605a50"], "#1a1815", 11, 27, 84, (g, x, w, y, h, i) => {
        if (i % 2) {
          // A louvred opening, moonlight between the slats.
          g.fillStyle = "#4a639c";
          archPath(g, x + w / 2 - 17, y, 34, h - 2);
          g.fill();
          g.save();
          archPath(g, x + w / 2 - 17, y, 34, h - 2);
          g.clip();
          for (let yy = y; yy < y + h; yy += 5) beam(g, x + w / 2 - 18, yy, 36, 3.4, OAK);
          g.restore();
          g.strokeStyle = "#7a7264";
          g.lineWidth = 2.6;
          archPath(g, x + w / 2 - 17, y, 34, h - 2);
          g.stroke();
        } else {
          // The clock train behind the wall: cogs in a recess.
          g.fillStyle = "#0e0c0b";
          g.fillRect(x + 14, y + 4, w - 26, h - 7);
          cog(g, x + w * 0.38, y + h * 0.5, 13, 12, 0.2);
          cog(g, x + w * 0.68, y + h * 0.42, 9, 9, 0.5, "#8a6c38");
          cog(g, x + w * 0.62, y + h * 0.84, 7, 8, 0.1, "#5c4c30");
        }
        beam(g, x - 3, y - 4, 8, h + 6, OAK, true);
      }),
    },
  ],
  [
    "courtyard",
    {
      frame: BIG,
      sky: ["#04060f", "#1d2b52"],
      tile: { art: "floorCourtyard", dim: 0.3, even: 1 },
      wash: ["#5e6c78", 0.3],
      drift: { warm: "190,206,255", cool: "8,12,20", a: 0.36 },
      trim: STONE,
      cap: "hedge",
      glow: "255,202,124",
      dark: "#05070b",
      lamps: along(22, [0.1, 0.36, 0.64, 0.9], -18, { r: 84, a: 0.26, color: "255,206,136" }),
      wall: masonry(["#4a2e28", "#553530", "#603c34", "#6a463c"], "#241614", 5.5, 12, 88, (g, x, w, y, h, i) => {
        // The library from outside: brick, stone quoins, windows with someone still up.
        const on = i % 3 !== 1;
        archWindow(g, x + w * 0.28 - 11, y + 2, 22, h - 9, WARMSTONE, on ? ["#c88434", "#ffd68a"] : NIGHT, i + 5, { panes: 2, lead: "rgba(40,20,10,0.8)" });
        archWindow(g, x + w * 0.74 - 11, y + 2, 22, h - 9, WARMSTONE, i % 2 ? ["#b87430", "#f4c274"] : NIGHT, i + 9, { panes: 2, lead: "rgba(40,20,10,0.8)" });
        for (let yy = y - 3; yy < y + h; yy += 9) beam(g, x - (Math.round(yy) % 2 ? 4 : 6), yy, Math.round(yy) % 2 ? 8 : 12, 8, WARMSTONE);
        if (i % 3 === 0) ivy(g, x + w * 0.42, y, w * 0.2, h, 70 + i);
      }),
    },
  ],
  [
    "rotunda",
    {
      frame: SMALL,
      tile: { art: "floorRotunda", dim: 0.16, even: 1 },
      trim: { dark: "#3a2c24", mid: "#6a5444", light: "#957a62", edge: "#d0a85a" },
      cap: "stone",
      glow: "255,204,126",
      dark: "#0c0807",
      lamps: along(18, [0.12, 0.45, 0.62, 0.88], -24, { r: 84, a: 0.24 }),
      wall: masonry(["#5a4638", "#665040", "#725b49"], "#2c211a", 13, 32, 58, (g, x, w, y, h, i, _n, b) => {
        // A colonnade: niches of books and a bust between paired columns, a gilt frieze over them.
        g.fillStyle = "#1a100c";
        archPath(g, x + 10, y + 3, w - 16, h - 1);
        g.fill();
        g.save();
        archPath(g, x + 11.5, y + 4.5, w - 19, h - 2);
        g.clip();
        if (i % 3 === 1) {
          g.fillStyle = "#33241c";
          g.fillRect(x, y, w, h);
          beam(g, x + w / 2 - 4, y + h - 13, 14, 13, WARMSTONE);
          g.fillStyle = "#c2b59c";
          g.beginPath();
          g.arc(x + w / 2 + 3, y + h - 20, 4.4, 0, Math.PI * 2);
          g.fill();
          g.fillRect(x + w / 2 - 3, y + h - 16.5, 12, 4);
        } else books(g, x + 10, y + 3, w - 16, h, 3, 1000 + i * 7 + b.storey * 29);
        g.restore();
        column(g, x + 1, y, 6, h + 1, { dark: "#4a3a2e", mid: "#8c7460", light: "#bda588", edge: "#d0a85a" });
        g.fillStyle = "rgba(208,168,90,0.65)";
        g.fillRect(x, b.top + 6, w, 1.2);
      }),
    },
  ],
  [
    "halldoors",
    {
      frame: SMALL,
      tile: { art: "floorHalldoors", dim: 0.3 },
      wash: ["#5c5868", 0.4],
      drift: { warm: "240,224,255", cool: "10,6,18", a: 0.34 },
      trim: { dark: "#241c2a", mid: "#403448", light: "#62526a", edge: "#b0904e" },
      cap: "wood",
      glow: "255,206,140",
      dark: "#09070c",
      lamps: along(20, [0.12, 0.4, 0.82], -26, { color: "214,190,255", r: 78, a: 0.2 }),
      wall(g, b) {
        // Shut doors, each its own size and colour, every one dark: only the ways in and out are lit.
        panelling(g, b, { dark: "#241c2a", mid: "#372c40", light: "#5c4c64", edge: "#b0904e" }, "#2a2032", 60, (x, w, y, h, i) => {
          const dw = [26, 20, 30, 16][i % 4];
          const dh = h * [0.94, 0.72, 0.86, 0.6][i % 4];
          const cx = x + w / 2;
          g.fillStyle = "#0c080e";
          archPath(g, cx - dw / 2 - 2, y + h - dh - 2, dw + 4, dh + 4);
          g.fill();
          g.save();
          archPath(g, cx - dw / 2, y + h - dh, dw, dh + 2);
          g.clip();
          const pal = [WOOD, { dark: "#16211c", mid: "#243a30", light: "#365444", edge: "" }, { dark: "#2a1418", mid: "#4a2028", light: "#64303a", edge: "" }, { dark: "#161c2c", mid: "#24304a", light: "#364666", edge: "" }][(i + b.storey) % 4];
          boards(g, cx - dw / 2, y + h - dh, dw, dh + 2, pal, 6, 300 + i);
          g.restore();
          g.fillStyle = BRASS.mid;
          g.beginPath();
          g.arc(cx + dw * 0.3, y + h - dh * 0.42, 1.5, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "rgba(190,170,240,0.3)";
          g.fillRect(cx - dw / 2 + 2, y + h - 1, dw - 4, 1.2);
        });
      },
    },
  ],
  [
    "compact",
    {
      frame: SMALL,
      tile: { art: "floorCompact", dim: 0.6, even: 1 },
      drift: { warm: "210,226,220", cool: "8,12,12", a: 0.28 },
      trim: STEEL,
      cap: "steel",
      glow: "206,232,226",
      exitGlow: "255,204,130",
      runner: { hue: "#8c3038", sat: 0.92 },
      dark: "#070a0a",
      lamps: along(20, [0.32, 0.77], -42, { color: "206,234,228", r: 120, a: 0.24, flicker: 0 }),
      wall(g, b) {
        // Steel panels, the drive rail the bays run from, and a long strip lamp over each bay.
        g.fillStyle = "#1c2426";
        g.fillRect(b.x0, b.top, b.x1 - b.x0, b.h);
        bays(b, 56, (x, w, i) => {
          beam(g, x + 1, b.top + 8, w - 2, b.h - 14, { dark: "#252e30", mid: "#374245", light: "#4c585b", edge: "" });
          g.fillStyle = "rgba(0,0,0,0.4)";
          for (const [u, v] of [[5, 13], [w - 6, 13], [5, b.h - 12], [w - 6, b.h - 12]]) g.fillRect(x + u, b.top + v, 1.8, 1.8);
          if (i % 3 === 1) {
            g.fillStyle = "#0c1011";
            for (let k = 0; k < 5; k++) g.fillRect(x + 12, b.top + 19 + k * 4, w - 24, 2);
          } else if (i % 3 === 2) {
            g.fillStyle = "#c2b48a";
            g.fillRect(x + w / 2 - 8, b.top + 17, 16, 11);
            g.fillStyle = "#2a2c28";
            for (let k = 0; k < 3; k++) g.fillRect(x + w / 2 - 6, b.top + 19.5 + k * 2.8, 12, 1);
          }
        });
        wallPipe(g, b.x0, b.x1, b.top + 7, 3.4, ["#8c999c", "#56636a", "#1e2629"]);
        wallPipe(g, b.x0, b.x1, b.foot - 10, 2.4, [BRASS.light, BRASS.mid, BRASS.dark]);
        if (!b.storey)
          for (const [c0, c1] of [[4, 9], [13, 18]]) {
            g.fillStyle = "#e4f6f0";
            g.fillRect(c0 * C + 20, b.top + 13, (c1 + 1 - c0) * C - 40, 2.4);
            halo(g, ((c0 + c1 + 1) / 2) * C, b.top + 14, 60, "206,238,230", 0.25);
          }
      },
    },
  ],
  [
    "basement",
    {
      frame: SMALL,
      trim: { dark: "#1c2322", mid: "#343f3c", light: "#51605b", edge: "#7d8c82" },
      cap: "brick",
      glow: "255,190,108",
      runner: { hue: "#84302e", sat: 0.92 },
      dark: "#060a0b",
      lamps: along(18, [0.14, 0.48, 0.8], -26, { color: "214,214,150", r: 80, a: 0.22, flicker: 0.2 }),
      wall(g, b) {
        // Wet brick, tide marks, and the building's pipes.
        courses(g, b.x0, b.top, b.x1 - b.x0, b.h, ["#3a302c", "#453833", "#33302e", "#4c3d36"], "#171413", 6, 14, 12 + b.storey, 0.05);
        const rand = rng(19 + b.storey);
        for (let k = 0; k < 16; k++) {
          const x = b.x0 + rand() * (b.x1 - b.x0);
          const gr = g.createLinearGradient(0, b.top, 0, b.foot);
          gr.addColorStop(0, "rgba(14,30,28,0)");
          gr.addColorStop(1, `rgba(30,64,52,${(0.2 + rand() * 0.3).toFixed(2)})`);
          g.fillStyle = gr;
          g.fillRect(x, b.top, 10 + rand() * 40, b.h);
        }
        g.fillStyle = "rgba(196,206,180,0.16)";
        g.fillRect(b.x0, b.foot - 14, b.x1 - b.x0, 1.2);
        g.fillStyle = "rgba(6,20,24,0.4)";
        g.fillRect(b.x0, b.foot - 13, b.x1 - b.x0, 13);
        wallPipe(g, b.x0, b.x1, b.top + 12, 4.4);
        wallPipe(g, b.x0, b.x1, b.top + 23, 2.8, ["#6e8a7c", "#3f5a50", "#1a2824"]);
        bays(b, 118, (x) => {
          wallPipe(g, x + 60, x + 61, b.top + 12, 1);
          beam(g, x + 58, b.top + 16, 6, b.h - 18, { dark: "#241812", mid: "#5a4232", light: "#8a6a4a", edge: "" }, true);
          g.strokeStyle = "#a03a2a";
          g.lineWidth = 1.8;
          g.beginPath();
          g.arc(x + 61, b.top + 30, 4.6, 0, Math.PI * 2);
          g.stroke();
        });
        if (!b.storey) for (const k of [0.14, 0.48, 0.8]) lantern(g, k * 18 * C, b.foot - 26, "226,220,150", STEEL);
      },
      floor(g, p) {
        basementFloor(g, p);
      },
    },
  ],
];


/** The basement's three heights, as the rules' own drawing lays them, with the pallets quietened and real steps. */
function basementFloor(g: G, p: RoomPaint) {
  const { world } = p;
  drawBasementFloor(g, world, p.art);
  const at = (c: number, r: number) => world.heights.get(`${c},${r}`) ?? "high";
  const level = { low: 0, mid: 1, high: 2 };
  const cols = Math.round(world.w / C);
  const rows = Math.round(world.h / C);
  const rand = rng(404);
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const h = at(c, r);
      const x = c * C;
      const y = r * C;
      if (h === "high") {
        // The pallets outshone the fruit: duller, damper, each its own.
        g.fillStyle = `rgba(22,20,20,${(0.42 + rand() * 0.12).toFixed(2)})`;
        g.fillRect(x, y, C, C);
      } else {
        g.fillStyle = h === "mid" ? `rgba(18,24,26,${(0.3 + rand() * 0.1).toFixed(2)})` : `rgba(6,16,20,${(0.12 + rand() * 0.08).toFixed(2)})`;
        g.fillRect(x, y, C, C);
      }
      // Each step down casts a shadow on the lower floor; the higher edge catches the light.
      for (const [dc, dr] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) {
        if (c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows) continue;
        const up = level[at(c + dc, r + dr)] - level[h];
        if (up <= 0) continue;
        const deep = 9 + up * 4;
        const [ax, ay, bx, by] = dc ? [dc < 0 ? x : x + C, y, dc < 0 ? x + deep : x + C - deep, y] : [x, dr < 0 ? y : y + C, x, dr < 0 ? y + deep : y + C - deep];
        const gr = g.createLinearGradient(ax, ay, bx, by);
        gr.addColorStop(0, dr > 0 ? "rgba(0,0,0,0.22)" : "rgba(0,0,0,0.6)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x, y, C, C);
        g.fillStyle = "rgba(214,222,206,0.2)";
        if (dc) g.fillRect(dc < 0 ? x - 1.4 : x + C, y, 1.4, C);
        else g.fillRect(x, dr < 0 ? y - 1.4 : y + C, C, 1.4);
      }
    }
}

for (const [map, theme] of THEMES) makeRoom(map, theme);

/** The boards the shared kit draws. */
export const KIT_BOARDS = THEMES.map(([map]) => map);
