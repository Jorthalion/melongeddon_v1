/**
 * The corporate kit: walls, partitions, furniture and machinery for a megacorporation with a research division
 * (drawRoom.ts), drawn in code so a room works before its paintings arrive. roomMeridian.ts places the pieces.
 * Brushed dark steel, black lacquer and charcoal stone; cold white overheads, violet light strips, and chemical
 * green, teal and violet from whatever is brewing. Nothing here is wood, brass or cloth: that is the library's.
 *
 * Coordinates are world px. Glows are gradients, never shadowBlur: on a big board blurred shadows are what costs
 * GPU memory while a room's layers are painted.
 */
import { CARPET_DYE, CELL, type World } from "./engine";
import { rng, roundRect, texture, type Frame } from "./drawRoom.ts";
import { castShadow, routeLine, type Dir } from "./roomLibrary.ts";

const C = CELL;
type Ctx = CanvasRenderingContext2D;

/** Light colours, "r,g,b". */
export const VIOLET = "164,112,255";
export const COLD = "214,230,255";
export const ALARM = "255,70,80";
export const GO = "120,255,170";
export const TEAL = "90,225,235";
export const ACID = "120,255,150";

/** Overhead light: shadows fall straight down the page. */
const DOWN: Dir = { x: 0, y: 1 };

const rect = (ctx: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
};

const ramp = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
};

/** A soft pool of coloured light. */
export function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`);
  g.addColorStop(0.4, `rgba(${rgb},${(a * 0.4).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  rect(ctx, x - r, y - r, r * 2, r * 2, g);
  ctx.restore();
}

/** A light strip: a hot white core in a coloured bar, with its glow `s` px either side of its long edges. */
export function lightStrip(ctx: Ctx, x: number, y: number, w: number, h: number, rgb: string, a = 1, s = 10) {
  const c0 = `rgba(${rgb},0)`;
  const c1 = `rgba(${rgb},${(a * 0.14).toFixed(3)})`;
  const c2 = `rgba(${rgb},${(a * 0.55).toFixed(3)})`;
  if (w >= h) rect(ctx, x, y - s, w, h + s * 2, ramp(ctx, 0, y - s, 0, y + h + s, c0, c1, c2, c1, c0));
  else rect(ctx, x - s, y, w + s * 2, h, ramp(ctx, x - s, 0, x + w + s, 0, c0, c1, c2, c1, c0));
  rect(ctx, x, y, w, h, `rgba(${rgb},${a})`);
  const inset = w >= h ? { x: w * 0.04, y: h * 0.25 } : { x: w * 0.25, y: h * 0.04 };
  rect(ctx, x + inset.x, y + inset.y, w - inset.x * 2, h - inset.y * 2, `rgba(255,255,255,${(a * 0.72).toFixed(3)})`);
}

/** Brushed steel, lit along its top edge. `k` brightens or darkens it. */
export function steel(ctx: Ctx, x: number, y: number, w: number, h: number, k = 1) {
  const tone = (r: number, g: number, b: number) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
  rect(ctx, x, y, w, h, ramp(ctx, 0, y, 0, y + h, tone(104, 112, 130), tone(62, 68, 82), tone(38, 42, 54)));
  rect(ctx, x, y, w, 1, "rgba(225,235,255,0.35)");
}

/** Yellow and black hazard stripes filling a box. */
export function hazard(ctx: Ctx, x: number, y: number, w: number, h: number, yellow = "#d8b13a") {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, "#12131a");
  ctx.fillStyle = yellow;
  ctx.beginPath();
  for (let q = y - 6; q < y + h + w + 12; q += 12) {
    ctx.moveTo(x, q);
    ctx.lineTo(x + w, q - w);
    ctx.lineTo(x + w, q - w + 6);
    ctx.lineTo(x, q + 6);
  }
  ctx.fill();
  ctx.restore();
}

// --- Floors: one tile each, painted once and repeated. ---

/** Six board tiles square: every floor material repeats at this size. */
export const FLOOR_TILE = 6 * C;
const FLOOR_RES = 1.5;
const floorTexture = (key: string, paint: (g: Ctx, s: number) => void) =>
  texture(key, FLOOR_TILE * FLOOR_RES, FLOOR_TILE * FLOOR_RES, (g) => {
    g.scale(FLOOR_RES, FLOOR_RES);
    paint(g, FLOOR_TILE);
  });

/** Black marble, polished: two-tile slabs in a fine silver inlay, with a few long veins crossing from slab to slab. */
export function stoneMaterial() {
  return floorTexture("corp:stone", (g, S) => {
    const rand = rng(17);
    for (let x = 0; x < S; x += 2 * C)
      for (let y = 0; y < S; y += 2 * C) {
        const v = 33 + rand() * 7;
        const shade = (d: number, b: number) => `rgb(${Math.round(v + d)},${Math.round(v + d + 1)},${Math.round(v + d + b)})`;
        // Each slab catches the light at its top-left corner, so the polish reads without a moving highlight.
        rect(g, x, y, 2 * C, 2 * C, ramp(g, x, y, x + 96, y + 96, shade(15, 10), shade(3, 8), shade(0, 7)));
      }
    // Veins, drawn a whole repeat away on each side too, so they meet at the texture's edges.
    for (let i = 0; i < 5; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const dx = (120 + rand() * 90) * (i % 2 ? -0.6 : 1);
      const dy = 110 + rand() * 110;
      const k = 40 + rand() * 50;
      const al = 0.04 + rand() * 0.04;
      for (const ox of [-S, 0])
        for (const oy of [-S, 0])
          for (const [lw, o] of [
            [7, 0.35],
            [0.9, 1.3],
          ]) {
            g.strokeStyle = `rgba(200,208,236,${(al * o).toFixed(3)})`;
            g.lineWidth = lw;
            g.beginPath();
            g.moveTo(x + ox, y + oy);
            g.bezierCurveTo(x + ox + dx * 0.3 + k, y + oy + dy * 0.25, x + ox + dx * 0.6 - k, y + oy + dy * 0.7, x + ox + dx, y + oy + dy);
            g.stroke();
          }
    }
    for (let q = 0; q < S; q += 2 * C) {
      for (const [o, w, css] of [
        [0, 2, "rgba(0,0,0,0.6)"],
        [2, 0.8, "rgba(176,188,222,0.24)"],
      ] as const) {
        rect(g, q + o, 0, w, S, css);
        rect(g, 0, q + o, S, w, css);
      }
    }
  });
}

/** Raised steel access floor: plates of one and two tiles, screwed down, some of them ribbed tread plate or a vent. */
export function panelFloorMaterial() {
  return floorTexture("corp:panels", (g, S) => {
    const rand = rng(29);
    const plate = (x: number, y: number, w: number, kind: number) => {
      const v = 42 + rand() * 7;
      rect(g, x, y, w, C, ramp(g, 0, y, 0, y + C, `rgb(${v + 4},${v + 10},${v + 17})`, `rgb(${v - 6},${v - 1},${v + 5})`));
      rect(g, x + 1.5, y + 1.5, w - 3, 1, "rgba(200,216,240,0.16)");
      g.strokeStyle = "rgba(0,0,0,0.55)";
      g.lineWidth = 1.6;
      g.strokeRect(x, y, w, C);
      if (kind === 1) {
        // Tread plate: short ribs, turned alternately.
        g.strokeStyle = "rgba(190,206,232,0.13)";
        g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i < (w - 12) / 7 - 1; i++)
          for (let k = 0; k < 5; k++) {
            const a = x + 10 + i * 7;
            const b = y + 10 + k * 7;
            const up = (i + k) % 2 ? 2 : -2;
            g.moveTo(a - 2, b - up);
            g.lineTo(a + 2, b + up);
          }
        g.stroke();
      } else if (kind === 2) for (let i = 0; i < 6; i++) rect(g, x + 12, y + 12 + i * 4.4, w - 24, 1.8, "rgba(0,0,0,0.5)");
      for (const a of [5, w - 5]) for (const b of [5, C - 5]) rect(g, x + a - 1, y + b - 1, 2, 2, "rgba(190,205,235,0.28)");
    };
    for (let r = 0; r * C < S; r++)
      for (let c = 0; c * C < S; ) {
        const w = c % 2 === r % 2 && c * C + 2 * C <= S && rand() > 0.35 ? 2 : 1;
        const n = (c * 5 + r * 3) % 13;
        plate(c * C, r * C, w * C, n === 4 ? 2 : n === 7 || n === 9 ? 1 : 0);
        c += w;
      }
  });
}

/** Laboratory tile: half-tile squares of blue-green ceramic, sealed and a little wet, with a grated drain channel. */
export function labFloorMaterial() {
  return floorTexture("corp:resin", (g, S) => {
    const rand = rng(43);
    rect(g, 0, 0, S, S, "#131b20");
    const q = C / 2;
    for (let x = 0; x < S; x += q)
      for (let y = 0; y < S; y += q) {
        const v = rand() * 7 + (rand() > 0.93 ? -8 : 0);
        rect(g, x + 0.8, y + 0.8, q - 1.6, q - 1.6, `rgb(${Math.round(31 + v)},${Math.round(47 + v)},${Math.round(53 + v)})`);
        rect(g, x + 0.8, y + 0.8, q - 1.6, 1, "rgba(190,235,235,0.12)");
      }
    // The odd cracked or chemical-stained tile.
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rand() * 12) * q;
      const y = Math.floor(rand() * 12) * q;
      g.strokeStyle = "rgba(6,12,14,0.7)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x + 3, y + 2);
      g.lineTo(x + 10 + rand() * 4, y + 11);
      g.lineTo(x + 8 + rand() * 12, y + 22);
      g.stroke();
    }
    rect(g, 4 * C + 19, 0, 10, S, "#3a454c");
    rect(g, 4 * C + 20.5, 0, 7, S, "#080c0f");
    for (let y = 0; y < S; y += 4.8) rect(g, 4 * C + 20.5, y, 7, 1.6, "rgba(160,184,196,0.38)");
  });
}

/** Fill a box with a floor material (or its painting), its repeat starting at the box's top-left corner. */
export function layFloor(ctx: Ctx, tile: HTMLCanvasElement | HTMLImageElement | null | undefined, x: number, y: number, w: number, h: number) {
  const pat = tile ? ctx.createPattern(tile, "repeat") : null;
  if (!pat || !tile) return;
  const wide = tile instanceof HTMLImageElement ? tile.naturalWidth : tile.width;
  pat.setTransform(new DOMMatrix().translate(x, y).scale(FLOOR_TILE / wide));
  ctx.fillStyle = pat;
  ctx.fillRect(x, y, w, h);
}

/** A pool of overhead light lying on the floor: wider than it is deep, and it lights the floor rather than the air. */
export function lightPool(ctx: Ctx, x: number, y: number, rx: number, ry: number, rgb: string, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.55, `rgba(${rgb},${(a * 0.5).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.globalCompositeOperation = "overlay";
  rect(ctx, -rx, -rx, rx * 2, rx * 2, g);
  ctx.restore();
}

/** A band of darker stone with two silver lines, let into the floor round the edge of a box. */
export function inlaidBorder(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.strokeStyle = "rgba(8,9,16,0.5)";
  ctx.lineWidth = 10;
  ctx.strokeRect(x + 11, y + 11, w - 22, h - 22);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(186,198,232,0.34)";
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.strokeRect(x + 16, y + 16, w - 32, h - 32);
}

/** A guide rail let into the archive floor, for the machinery that moves the stacks: two bright lines in a slot. */
export function floorRail(ctx: Ctx, x: number, y: number, h: number) {
  rect(ctx, x - 5, y, 10, h, "rgba(6,8,13,0.6)");
  for (const q of [-4, 2.6]) rect(ctx, x + q, y, 1.4, h, "rgba(190,206,234,0.4)");
  for (let i = y + 8; i < y + h; i += 24) rect(ctx, x - 1, i, 2, 5, "rgba(190,206,234,0.22)");
}

/** A bay's painted outline on the floor: corner ticks and a code, as warehouses mark where a stack belongs. */
export function bayMark(ctx: Ctx, x: number, y: number, w: number, h: number, code: string) {
  ctx.strokeStyle = "rgba(206,218,240,0.34)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const [cx, sx] of [
    [x, 1],
    [x + w, -1],
  ])
    for (const [cy, sy] of [
      [y, 1],
      [y + h, -1],
    ]) {
      ctx.moveTo(cx + sx * 12, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * 12);
    }
  ctx.stroke();
  ctx.font = "700 9px 'Outfit Variable', Outfit, 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(206,218,240,0.36)";
  ctx.fillText(code, x + w / 2, y + h + 7);
}

/** A pipe between points: a dark outline, its colour, and a highlight, with a collar at each bend. */
export function pipe(ctx: Ctx, pts: Array<[number, number]>, w = 6, css = "#5c6878") {
  const line = (lw: number, style: string, o = 0) => {
    ctx.lineWidth = lw;
    ctx.strokeStyle = style;
    ctx.beginPath();
    pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x + o, y + o));
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = "round";
  line(w + 5, "rgba(0,0,0,0.38)", 2);
  line(w, "#1d242c");
  line(w - 1.6, css);
  line(w * 0.24, "rgba(232,242,255,0.5)", -w * 0.16);
  for (const [x, y] of pts) {
    rect(ctx, x - w * 0.75, y - w * 0.75, w * 1.5, w * 1.5, "#2a323c");
    rect(ctx, x - w * 0.55, y - w * 0.55, w * 1.1, w * 1.1, "#7f8b9c");
  }
  ctx.restore();
}

// --- The runner. ---

export interface RunnerLook {
  /** The lit edge ("r,g,b"), which marks the route. */
  edge: string;
  /** The runner's body, its slightly lighter side bands, and the ticks along its middle. */
  field: string;
  band: string;
  tick: string;
}
/** Meridian's own: aubergine felt between violet light lines. */
export const VIOLET_RUNNER: RunnerLook = { edge: "167,123,255", field: "#3a2c58", band: "#46366a", tick: "rgba(196,170,255,0.17)" };

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const blend = (a: number[], b: number[], k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

/** The runner in the player's own carpet colour, or the room's when they have none. */
export function runnerLook(world: World, own: RunnerLook): RunnerLook {
  const dye = CARPET_DYE[world.hud.cosmetics?.carpet ?? "crimson"];
  if (!dye) return own;
  const d = hex(dye);
  const css = (v: number[]) => `rgb(${v.join(",")})`;
  const light = blend(d, [235, 240, 255], 0.5);
  return { edge: light.join(","), field: css(blend(d, [14, 14, 20], 0.5)), band: css(blend(d, [14, 14, 20], 0.36)), tick: `rgba(${light.join(",")},0.18)` };
}

/** The route as a flat inlaid runner, lit along both edges. */
export function corporateRunner(ctx: Ctx, world: World, frame: Frame, look: RunnerLook): boolean {
  const pts = routeLine(world, frame);
  if (!pts) return false;
  const line = (w: number, style: string) => {
    ctx.lineWidth = w;
    ctx.strokeStyle = style;
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = "miter";
  // The edge's light spilling onto the floor, in a few widening passes.
  for (let w = 80; w > 47; w -= 3) line(w, `rgba(${look.edge},${(0.012 + ((80 - w) / 33) * 0.075).toFixed(3)})`);
  line(47, `rgb(${look.edge})`);
  line(43, "#120e1a");
  line(40, look.band);
  line(28, look.field);
  ctx.setLineDash([2, 10]);
  line(16, look.tick);
  ctx.restore();
  return true;
}

// --- Architecture. ---

/** A tall window onto the city at night: haze over the streets, two rows of towers, a few offices still lit. */
export function cityWindow(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  const rand = rng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, ramp(ctx, 0, y, 0, y + h, "#0e1530", "#26325c", "#5a5f96"));
  for (const [n, lo, hi, css, lit] of [
    [w / 9, 0.4, 0.42, "#232c52", 0.8],
    [w / 11, 0.16, 0.44, "#0c1022", 0.5],
  ] as const)
    for (let i = 0; i < n; i++) {
      const bw = 7 + rand() * 10;
      const bx = x - 4 + rand() * w;
      const bh = h * (lo + rand() * hi);
      rect(ctx, bx, y + h - bh, bw, bh, css);
      for (let k = 2; k < bh - 2; k += 4) for (let q = 1.5; q < bw - 2; q += 3) if (rand() > lit) rect(ctx, bx + q, y + h - bh + k, 1.5, 1.5, rand() > 0.82 ? `rgba(${VIOLET},0.9)` : "rgba(226,234,255,0.72)");
    }
  ctx.fillStyle = "rgba(220,232,255,0.09)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.2, y);
  ctx.lineTo(x + w * 0.42, y);
  ctx.lineTo(x + w * 0.2, y + h);
  ctx.lineTo(x - w * 0.02, y + h);
  ctx.fill();
  ctx.restore();
  // Slim mullions and a sill that catches the light.
  for (let q = x; q <= x + w + 1; q += w / Math.max(1, Math.round(w / 42))) rect(ctx, q - 1.2, y, 2.4, h, "#79839a");
  rect(ctx, x - 2, y - 2, w + 4, 3, "#8e99b0");
  steel(ctx, x - 4, y + h, w + 8, 5, 1.5);
}

/** The company's mark on the wall: a lit hexagon round a peak, on a slab of black stone. */
export function crest(ctx: Ctx, x: number, y: number, w: number, h: number) {
  rect(ctx, x, y, w, h, ramp(ctx, x, y, x + w, y + h, "#2a2c3c", "#12131c", "#1f2130"));
  ctx.strokeStyle = "rgba(190,202,235,0.45)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const R = h * 0.36;
  glow(ctx, cx, cy, h * 0.85, VIOLET, 0.32);
  ctx.strokeStyle = "#e6dcff";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) ctx[i ? "lineTo" : "moveTo"](cx + Math.sin((i * Math.PI) / 3) * R, cy - Math.cos((i * Math.PI) / 3) * R);
  ctx.moveTo(cx - R * 0.5, cy + R * 0.38);
  ctx.lineTo(cx - R * 0.25, cy - R * 0.3);
  ctx.lineTo(cx, cy + R * 0.12);
  ctx.lineTo(cx + R * 0.25, cy - R * 0.3);
  ctx.lineTo(cx + R * 0.5, cy + R * 0.38);
  ctx.stroke();
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) rect(ctx, cx + q * (R + 9) - (q < 0 ? 14 - i * 4 : 0), cy - 5 + i * 5, 14 - i * 4, 1.4, "rgba(190,202,235,0.5)");
}

/** One dark wall panel, seamed and lit along its top. */
export function wallPanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  rect(ctx, x, y, w, h, ramp(ctx, 0, y, 0, y + h, "#2b2f3c", "#1d202b", "#14161e"));
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  rect(ctx, x + 1, y + 1, w - 2, 1, "rgba(200,212,240,0.25)");
}

/** A buttress stepping out of the wall, uplit: the building leaning over whoever works here. */
export function buttress(ctx: Ctx, x: number, y: number, w: number, h: number, rgb = VIOLET) {
  rect(ctx, x - 3, y, w + 6, h, "rgba(0,0,0,0.45)");
  rect(ctx, x, y, w, h, ramp(ctx, x, 0, x + w, 0, "#1a1d27", "#454c5d", "#1a1d27"));
  rect(ctx, x + w * 0.42, y, w * 0.16, h, ramp(ctx, 0, y, 0, y + h, `rgba(${rgb},0.1)`, `rgba(${rgb},0.95)`));
  rect(ctx, x - 2, y + h - 5, w + 4, 5, "#5a6376");
}

/** The archive's retrieval wall: rows of numbered steel cassettes, a few pulled or empty, a lamp on each. */
export function lockerWall(ctx: Ctx, x: number, y: number, cols: number, rows: number, seed: number) {
  const rand = rng(seed);
  rect(ctx, x - 4, y - 3, cols * 16.4 + 7, rows * 15 + 4, "#0a0c12");
  for (let i = 0; i < cols; i++)
    for (let k = 0; k < rows; k++) {
      const lx = x + i * 16.4;
      const ly = y + k * 15;
      const n = rand();
      if (n < 0.07) {
        // Out on loan: the empty slot, lit red at the back.
        rect(ctx, lx, ly, 15, 13.5, ramp(ctx, 0, ly, 0, ly + 13, "#05060a", "#1c1218"));
        rect(ctx, lx + 11, ly + 9, 2, 2, `rgba(${ALARM},0.95)`);
        continue;
      }
      steel(ctx, lx, ly, 15, 13.5, n > 0.9 ? 1.05 : 0.7 + (i % 4 === 0 ? 0.12 : 0));
      rect(ctx, lx + 2.5, ly + 3, 7, 3, "rgba(226,234,250,0.5)");
      rect(ctx, lx + 4, ly + 9, 5, 1.6, "rgba(5,7,12,0.7)");
      rect(ctx, lx + 11, ly + 9, 2, 2, n > 0.3 ? "rgba(170,206,255,0.9)" : `rgba(${GO},0.85)`);
    }
}

/** The arm that fetches cassettes: a carriage hanging from the rail over them. (x, y) is the middle of its top. */
export function picker(ctx: Ctx, x: number, y: number, drop: number) {
  rect(ctx, x - 1.5, y, 3, drop + 6, "#aab6ca");
  rect(ctx, x - 12, y - 2, 24, 6, "#c3cde0");
  rect(ctx, x - 12, y + 2, 24, 2.5, "#4a5364");
  rect(ctx, x - 9, y + drop, 18, 14, "#10141f");
  rect(ctx, x - 8, y + drop + 1, 16, 5, "#d4dcec");
  rect(ctx, x - 8, y + drop + 7, 3, 6, "#97a3b8");
  rect(ctx, x + 5, y + drop + 7, 3, 6, "#97a3b8");
  rect(ctx, x - 2, y + drop + 8, 4, 3, `rgb(${GO})`);
}

/** A header tank in the wall: a round-shouldered glass cell of something, its gauge, and the feed pipe under it. */
export function headerTank(ctx: Ctx, x: number, y: number, w: number, h: number, rgb: string) {
  rect(ctx, x - 3, y - 2, w + 6, h + 6, "#0a0d12");
  rect(ctx, x + 2, y + 3, w - 4, h - 6, "#141c22");
  rect(ctx, x + 2, y + 11, w - 4, h - 14, ramp(ctx, x, 0, x + w, 0, `rgba(${rgb},0.35)`, `rgba(${rgb},0.9)`, `rgba(${rgb},0.55)`, `rgba(${rgb},0.25)`));
  rect(ctx, x + 2, y + 11, w - 4, 2, "rgba(255,255,255,0.6)");
  rect(ctx, x + 6, y + 5, 3.5, h - 10, "rgba(255,255,255,0.3)");
  rect(ctx, x + w - 8, y + 5, 1.5, h - 10, "rgba(255,255,255,0.16)");
  // The level marks.
  for (let i = 0; i < 5; i++) rect(ctx, x + w - 15, y + 14 + i * 5, i % 2 ? 4 : 7, 1, "rgba(6,12,16,0.6)");
  steel(ctx, x - 3, y - 3, w + 6, 6, 1.35);
  steel(ctx, x - 3, y + h - 4, w + 6, 6, 1.35);
  for (const q of [x, x + w - 3]) rect(ctx, q, y - 1.5, 2.5, 2.5, "rgba(235,242,255,0.6)");
  glow(ctx, x + w / 2, y + h * 0.6, 40, rgb, 0.22);
}

/** A round pressure gauge. */
export function gauge(ctx: Ctx, x: number, y: number, r: number, at: number) {
  ctx.fillStyle = "#8b97aa";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e9eef8";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c22b38";
  ctx.lineWidth = r * 0.2;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, -0.6, 0.6);
  ctx.stroke();
  ctx.strokeStyle = "#141824";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(at) * r * 0.6, y + Math.sin(at) * r * 0.6);
  ctx.stroke();
}

/**
 * One tile of a partition wall running away from us, seen from above: clear reinforced glass between two steel
 * rails, with a post at each tile. `end` closes it off beside a doorway. `lit`: its rooms are open.
 */
export function partitionTile(ctx: Ctx, x: number, y: number, end: boolean, lit: boolean) {
  const f = end ? 22 : 0;
  const h = C - f;
  rect(ctx, x, y, 48, C, ramp(ctx, x, 0, x + 48, 0, "rgba(0,0,0,0)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0)"));
  rect(ctx, x + 8, y, 32, h, ramp(ctx, x + 8, 0, x + 40, 0, "#565f72", "#8d98ac", "#353b49"));
  rect(ctx, x + 13, y, 22, h, ramp(ctx, x + 13, 0, x + 35, 0, "#151a2b", lit ? "#3a4a68" : "#28324a", "#121624"));
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 13, y, 22, h);
  ctx.clip();
  // The glass: a long reflection and one thinner beside it.
  for (const [o, w, a] of [
    [8, 9, 0.2],
    [21, 3, 0.14],
  ]) {
    ctx.fillStyle = `rgba(225,235,255,${a})`;
    ctx.beginPath();
    ctx.moveTo(x + 13, y + 22 + o);
    ctx.lineTo(x + 35, y - 2 + o);
    ctx.lineTo(x + 35, y - 2 + o + w);
    ctx.lineTo(x + 13, y + 22 + o + w);
    ctx.fill();
  }
  ctx.restore();
  // The post, bolted across both rails.
  steel(ctx, x + 6, y - 3, 36, 8, 1.25);
  for (const q of [x + 9, x + 36.5]) rect(ctx, q, y, 2, 2, "rgba(10,12,20,0.7)");
  if (end) {
    // The wall's end face, towards us.
    rect(ctx, x + 7, y + h, 34, f, ramp(ctx, 0, y + h, 0, y + C, "#68738a", "#262b37"));
    rect(ctx, x + 11, y + h + 4, 26, f - 8, "#171a24");
    rect(ctx, x + 14, y + h + 8, 20, 2, lit ? `rgba(${VIOLET},0.9)` : "#39415a");
  }
  if (lit) rect(ctx, x + 23.4, y + 5, 1.2, h - 5, `rgba(${VIOLET},0.5)`);
}

/**
 * The security checkpoint round one doorway tile: a guard booth above, an x-ray cabinet below, and a scanner arch
 * over the runner. `live` is where the fruit are coming in (red); one they've already breached stays open (green).
 */
export function checkpoint(ctx: Ctx, x: number, y: number) {
  hazard(ctx, x - 2, y + 1, 7, 46);
  hazard(ctx, x + 43, y + 1, 7, 46);
  const by = y - 44;
  castShadow(ctx, x + 24, by + 28, 46, 34, DOWN, 10, 0.6);
  steel(ctx, x + 1, by, 46, 40, 0.95);
  rect(ctx, x + 1, by + 26, 46, 14, ramp(ctx, 0, by + 26, 0, by + 40, "#343a48", "#171a22"));
  rect(ctx, x + 6, by + 5, 36, 19, "#10142a");
  rect(ctx, x + 8, by + 7, 15, 11, `rgba(${COLD},0.8)`);
  rect(ctx, x + 26, by + 7, 13, 11, `rgba(${VIOLET},0.8)`);
  rect(ctx, x + 10, by + 9, 9, 1.5, "#2a3552");
  rect(ctx, x + 10, by + 13, 6, 1.5, "#2a3552");
  lightStrip(ctx, x + 5, by + 23, 38, 2, VIOLET, 1, 7);
  const cy = y + 48;
  castShadow(ctx, x + 24, cy + 28, 46, 34, DOWN, 10, 0.6);
  steel(ctx, x + 1, cy, 46, 40, 0.95);
  rect(ctx, x + 1, cy + 26, 46, 14, ramp(ctx, 0, cy + 26, 0, cy + 40, "#343a48", "#171a22"));
  rect(ctx, x + 6, cy + 6, 36, 14, "#0d0f16");
  for (let i = 0; i < 7; i++) rect(ctx, x + 7 + i * 5, cy + 7, 3.4, 12, "#2f3542");
  rect(ctx, x + 9, cy + 28, 14, 8, `rgba(${GO},0.5)`);
  lightStrip(ctx, x + 5, cy + 23, 38, 2, VIOLET, 1, 7);
  // The arch's four feet.
  for (const q of [x + 6, x + 34]) {
    steel(ctx, q, y - 6, 8, 10, 1.3);
    steel(ctx, q, y + 44, 8, 9, 1.3);
  }
}

/** The scanner's light: a field across the doorway and a lamp on each side, red where the fruit come in. */
export function scanField(ctx: Ctx, x: number, y: number, live: boolean) {
  const rgb = live ? ALARM : GO;
  rect(ctx, x + 9, y + 3, 30, 42, `rgba(${rgb},0.14)`);
  rect(ctx, x + 9, y + 3, 2.5, 42, `rgba(${rgb},0.9)`);
  rect(ctx, x + 36.5, y + 3, 2.5, 42, `rgba(${rgb},0.9)`);
  for (let i = 0; i < 5; i++) rect(ctx, x + 10, y + 7 + i * 8, 28, 1, `rgba(${rgb},0.45)`);
  glow(ctx, x + 24, y + 24, 56, rgb, 0.3);
  for (const q of [y - 8, y + 53]) {
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.arc(x + 24, q, 3.4, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, x + 24, q, 20, rgb, 0.7);
  }
}

/** The way out: a reinforced double door facing us, its frame lit, a green panel saying it opens. */
export function executiveDoor(ctx: Ctx, x: number, y: number, w: number, h: number) {
  castShadow(ctx, x + w / 2, y + h - 12, w, 30, DOWN, 14, 0.7);
  steel(ctx, x, y, w, h, 1.05);
  rect(ctx, x + 5, y + 13, w - 10, h - 13, "#090a0f");
  const leaf = (w - 14) / 2;
  for (const q of [0, 1]) {
    const dx = x + 6.5 + q * (leaf + 1);
    rect(ctx, dx, y + 16, leaf, h - 18, ramp(ctx, dx, 0, dx + leaf, 0, "#4d566a", "#2c313f", "#1d212c"));
    rect(ctx, dx + 3, y + 21, leaf - 6, 20, "#161b30");
    ctx.fillStyle = "rgba(220,232,255,0.26)";
    ctx.beginPath();
    ctx.moveTo(dx + 3, y + 36);
    ctx.lineTo(dx + 13, y + 21);
    ctx.lineTo(dx + 17, y + 21);
    ctx.lineTo(dx + 3, y + 41);
    ctx.fill();
    for (let i = 0; i < 3; i++) rect(ctx, dx + 3, y + 47 + i * 9, leaf - 6, 5, "rgba(0,0,0,0.4)");
    rect(ctx, q ? dx + 1 : dx + leaf - 4, y + 45, 3, 18, "#c4cee0");
  }
  rect(ctx, x + w - 6, y + 36, 6, 12, "#0b0c11");
  rect(ctx, x + w - 4.5, y + 38, 3, 5, `rgb(${GO})`);
  lightStrip(ctx, x + 6, y + 6, w - 12, 3, VIOLET, 1, 9);
  lightStrip(ctx, x + 7, y + h - 3, w - 14, 2, COLD, 0.9, 8);
}

// --- Furniture: each stands on its own blocked tiles, (x, y) their top-left corner. ---

/**
 * A unit of the records stacks. Three kinds, by `seed`: card drawers in two columns, a rolling stack with its hand
 * wheel, and a tape machine with two reels. Each has three lock lamps down its right side.
 */
export function secureCabinet(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 4;
  const y = ty + 1;
  const rand = rng(seed * 31 + 7);
  castShadow(ctx, x + 20, y + 30, 40, 32, DOWN, 11, 0.6);
  steel(ctx, x, y, 40, 12, 1.45);
  for (let i = 0; i < 5; i++) rect(ctx, x + 5 + i * 5, y + 4, 2.4, 5, "rgba(10,13,22,0.45)");
  rect(ctx, x, y + 12, 40, 33, ramp(ctx, 0, y + 12, 0, y + 45, "#5a6579", "#2d3443"));
  rect(ctx, x, y + 12, 40, 1.2, "rgba(228,236,252,0.55)");
  const kind = seed % 3;
  if (kind === 0) {
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 4; i++) {
        const dx = x + 3 + k * 13;
        const dy = y + 15 + i * 7.2;
        rect(ctx, dx, dy, 12, 6.2, ramp(ctx, 0, dy, 0, dy + 6, "#76829a", "#454e61"));
        rect(ctx, dx + 1.5, dy + 1.3, 5.5, 2.6, "#e6ebf5");
        rect(ctx, dx + 8.5, dy + 2.4, 2, 1.6, "#12151f");
      }
  } else if (kind === 1) {
    rect(ctx, x + 3, y + 15, 25, 28, ramp(ctx, x + 3, 0, x + 28, 0, "#3b4458", "#66728a", "#3b4458"));
    ctx.strokeStyle = "#0f121b";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(x + 15.5, y + 29, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#d3dbea";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 15.5, y + 29, 8.5, 0, Math.PI * 2);
    const turn = rand() * 2;
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(x + 15.5, y + 29);
      ctx.lineTo(x + 15.5 + Math.cos(turn + i * 2.094) * 8.5, y + 29 + Math.sin(turn + i * 2.094) * 8.5);
    }
    ctx.stroke();
    rect(ctx, x + 14, y + 27.5, 3, 3, "#f2f5fb");
  } else {
    rect(ctx, x + 3, y + 15, 25, 18, "#0c101a");
    for (const q of [9.5, 21.5]) {
      ctx.fillStyle = "#c5cfe0";
      ctx.beginPath();
      ctx.arc(x + q, y + 23, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a2f55";
      ctx.beginPath();
      ctx.arc(x + q, y + 23, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e9eef8";
      ctx.beginPath();
      ctx.arc(x + q, y + 23, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    rect(ctx, x + 4, y + 30.5, 23, 1.2, "#8b6fd0");
    for (let i = 0; i < 5; i++) rect(ctx, x + 4 + i * 4.8, y + 36, 3.4, 4, i === seed % 5 ? `rgba(${GO},0.9)` : "#8a95aa");
  }
  rect(ctx, x + 29.5, y + 14.5, 7, 29, "rgba(6,8,14,0.55)");
  for (let i = 0; i < 3; i++) rect(ctx, x + 31, y + 17 + i * 10, 3.4, 3.4, `rgb(${rand() > 0.3 ? "170,206,255" : GO})`);
}

/** A records terminal: a cabinet with a lit index screen, a keyboard shelf and a card slot. */
export function recordsTerminal(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 4;
  const y = ty + 1;
  const rand = rng(seed * 17 + 3);
  castShadow(ctx, x + 20, y + 30, 40, 32, DOWN, 11, 0.6);
  steel(ctx, x, y, 40, 12, 1.45);
  rect(ctx, x, y + 12, 40, 33, ramp(ctx, 0, y + 12, 0, y + 45, "#5a6579", "#2d3443"));
  rect(ctx, x + 4, y + 13, 32, 20, "#070a14");
  rect(ctx, x + 6.5, y + 15.5, 27, 15, ramp(ctx, 0, y + 15, 0, y + 31, "#e6f0ff", "#8fb0ea"));
  rect(ctx, x + 6.5, y + 15.5, 27, 2.6, "#2f4a86");
  for (let i = 0; i < 3; i++) {
    rect(ctx, x + 9, y + 20 + i * 3, 3, 1.4, "#2f4a86");
    rect(ctx, x + 14, y + 20 + i * 3, 6 + rand() * 11, 1.4, "rgba(20,30,70,0.8)");
  }
  // The keyboard shelf stands out towards us.
  rect(ctx, x + 2, y + 34, 36, 9, ramp(ctx, 0, y + 34, 0, y + 43, "#9aa6bb", "#4b5467"));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) rect(ctx, x + 5 + i * 2.9, y + 36 + k * 2.8, 2, 1.8, "#161a26");
  rect(ctx, x + 33, y + 36, 3, 4.4, `rgba(${GO},0.9)`);
  glow(ctx, x + 20, y + 26, 44, COLD, 0.34);
}

/**
 * An executive desk, two tiles wide: a slab of black lacquer edged in silver on two plinths, a high-backed leather
 * chair, slim screens facing whoever sits there. `kind`: 0 one screen and papers, 1 two screens, 2 no chair.
 */
export function executiveDesk(ctx: Ctx, tx: number, ty: number, kind: number) {
  const x = tx + 2;
  const y = ty + 10;
  const w = 92;
  castShadow(ctx, x + 46, y + 26, 94, 30, DOWN, 13, 0.65);
  if (kind !== 2) {
    // The chair: a winged back, a seat, stitched down the middle.
    roundRect(ctx, x + 32, y - 10, 28, 22, 8);
    ctx.fillStyle = ramp(ctx, x + 32, 0, x + 60, 0, "#4d3a63", "#8a6db0", "#4d3a63");
    ctx.fill();
    ctx.strokeStyle = "#1a1424";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    roundRect(ctx, x + 36, y - 6, 20, 14, 5);
    ctx.fillStyle = "#33264a";
    ctx.fill();
    for (const q of [42, 50]) rect(ctx, x + q, y - 5, 1, 10, "rgba(180,150,220,0.35)");
  }
  // The front, set back under the top: two plinths and a fluted panel.
  rect(ctx, x + 4, y + 18, w - 8, 17, "#0b0c13");
  for (const q of [x + 4, x + w - 24]) {
    rect(ctx, q, y + 18, 20, 17, ramp(ctx, q, 0, q + 20, 0, "#3f4458", "#262a39", "#171923"));
    rect(ctx, q + 3, y + 25, 14, 0.9, "rgba(200,210,236,0.5)");
  }
  for (let i = 0; i < 11; i++) rect(ctx, x + 26.5 + i * 3.7, y + 20, 1.4, 13, "rgba(150,162,196,0.3)");
  // The top.
  roundRect(ctx, x, y, w, 19, 3);
  ctx.fillStyle = ramp(ctx, x, y, x + w, y + 19, "#5a6078", "#1e2030", "#343950", "#191b28");
  ctx.fill();
  ctx.fillStyle = "rgba(226,234,255,0.16)";
  ctx.beginPath();
  ctx.moveTo(x + 40, y + 18);
  ctx.lineTo(x + 54, y + 1);
  ctx.lineTo(x + 66, y + 1);
  ctx.lineTo(x + 52, y + 18);
  ctx.fill();
  rect(ctx, x + 1, y + 17.4, w - 2, 1.8, "#dbe2f0");
  // A leather blotter where the work happens.
  rect(ctx, x + 34, y + 5, 24, 10, "#2b2140");
  rect(ctx, x + 37, y + 6.5, 9, 7, "#e4e7f0");
  rect(ctx, x + 38.5, y + 8, 6, 0.9, "#6b7388");
  rect(ctx, x + 38.5, y + 10, 4.5, 0.9, "#6b7388");
  rect(ctx, x + 49, y + 7, 1.4, 6, "#c9d2e4");
  const screen = (mx: number, rgb: string) => {
    rect(ctx, mx + 8, y + 8, 7, 3.5, "#8792a8");
    rect(ctx, mx - 1, y - 9, 25, 17, "#05060b");
    rect(ctx, mx + 0.5, y - 7.5, 22, 14, ramp(ctx, 0, y - 8, 0, y + 7, `rgba(${rgb},0.95)`, `rgba(${rgb},0.5)`));
    for (let i = 0; i < 4; i++) rect(ctx, mx + 3 + i * 3.2, y + 3.5 - i * 1.8 - (i % 2) * 2, 2, 2 + i * 1.8 + (i % 2) * 2, "rgba(15,20,45,0.7)");
    rect(ctx, mx + 16.5, y - 5, 4, 1.2, "rgba(15,20,45,0.7)");
    glow(ctx, mx + 11, y, 28, rgb, 0.26);
  };
  screen(x + 5, COLD);
  if (kind) screen(x + 64, COLD);
  else {
    // A desk lamp with its own small light, and a closed case file.
    rect(ctx, x + 66, y + 5, 14, 10, "#6d2f3c");
    rect(ctx, x + 68, y + 7, 7, 2, "rgba(240,226,220,0.75)");
    rect(ctx, x + 84, y - 4, 1.6, 15, "#c3cde0");
    rect(ctx, x + 76, y - 6, 11, 3, "#e3e9f5");
    glow(ctx, x + 79, y + 2, 20, "255,236,205", 0.5);
  }
  lightStrip(ctx, x + 26, y + 34, w - 52, 1.6, VIOLET, 0.75, 7);
}

/** The rug a desk stands on, deep plum with a silver key line: flat, so it can run under towers next to it. */
export function deskRug(ctx: Ctx, tx: number, ty: number) {
  const x = tx - 14;
  const y = ty - 12;
  rect(ctx, x + 2, y + 3, 124, 74, "rgba(0,0,0,0.35)");
  rect(ctx, x, y, 124, 74, "#2a2136");
  rect(ctx, x + 9, y + 9, 106, 56, "#32283f");
  ctx.fillStyle = "rgba(210,190,240,0.055)";
  for (let i = 0; i < 122; i += 4) ctx.fillRect(x + 1 + i, y + 1, 1.2, 72);
  ctx.strokeStyle = "rgba(196,204,230,0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, 114, 64);
  ctx.strokeStyle = "rgba(196,204,230,0.18)";
  ctx.strokeRect(x + 9, y + 9, 106, 56);
}

/** A chemical vat: a glass drum of lit liquid between a steel foot and a domed cap, with a valve and a gauge. */
export function chemicalVat(ctx: Ctx, tx: number, ty: number, rgb: string) {
  const x = tx + C / 2;
  const b = ty + 41;
  const oval = (y: number, rx: number, ry: number, css: string | CanvasGradient, a0 = 0, a1 = Math.PI * 2) => {
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, a0, a1);
    ctx.fill();
  };
  castShadow(ctx, x, b - 4, 42, 24, DOWN, 10, 0.6);
  oval(b - 1, 21, 7.5, "#1a1f28");
  oval(b - 3.5, 21, 7.5, ramp(ctx, x - 21, 0, x + 21, 0, "#4a5464", "#aab5c8", "#3b4351"));
  // The empty glass above the liquid, then the liquid.
  rect(ctx, x - 16, b - 32, 32, 8, "rgba(20,30,36,0.9)");
  rect(ctx, x - 16, b - 26, 32, 23, "#0c1418");
  oval(b - 3, 16, 5, "#0c1418", 0, Math.PI);
  const body = ramp(ctx, x - 16, 0, x + 16, 0, `rgba(${rgb},0.35)`, `rgba(${rgb},0.8)`, `rgba(${rgb},1)`, `rgba(${rgb},0.6)`, `rgba(${rgb},0.28)`);
  rect(ctx, x - 16, b - 25, 32, 22, body);
  oval(b - 3, 16, 5, body, 0, Math.PI);
  oval(b - 25, 16, 3.6, `rgba(${rgb},0.95)`);
  oval(b - 25.4, 12, 2.2, "rgba(255,255,255,0.3)");
  rect(ctx, x - 12.5, b - 31, 3.4, 28, "rgba(255,255,255,0.42)");
  rect(ctx, x + 11, b - 30, 1.4, 26, "rgba(255,255,255,0.22)");
  // A steel cage round the glass.
  for (const q of [-17, -0.8, 15.4]) rect(ctx, x + q, b - 32, 1.6, 30, "rgba(52,60,74,0.85)");
  rect(ctx, x - 17.5, b - 13, 35, 2.2, "rgba(120,132,150,0.9)");
  oval(b - 31, 18.5, 6, "#39414e");
  oval(b - 33, 18.5, 6, ramp(ctx, x - 18, 0, x + 18, 0, "#66718a", "#c2ccdc", "#566074"));
  oval(b - 35, 11, 3.6, "#4b5567");
  rect(ctx, x - 2.5, b - 41, 5, 7, "#97a3b7");
  // The valve's red hand wheel.
  ctx.strokeStyle = "#d14a4a";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(x, b - 40.5, 6, 2.1, 0, 0, Math.PI * 2);
  ctx.stroke();
  gauge(ctx, x + 13.5, b - 6, 4.2, -2.2);
  glow(ctx, x, b - 14, 58, rgb, 0.32);
}

/** The liquid's surface rocking slowly in its vat (x, y its tile). */
export function vatSurface(ctx: Ctx, tx: number, ty: number, t: number, seed: number, rgb: string) {
  const x = tx + C / 2;
  const y = ty + 16 + Math.sin(t * 0.9 + seed * 1.7) * 0.8;
  ctx.fillStyle = `rgb(${rgb})`;
  ctx.beginPath();
  ctx.ellipse(x, y, 15, 3.4, Math.sin(t * 0.7 + seed) * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(x + Math.sin(t * 0.5 + seed * 2) * 4, y - 0.4, 6.5, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Bubbles climbing a vat (x, y its tile): a few small rings, faster in the middle. */
export function vatBubbles(ctx: Ctx, tx: number, ty: number, t: number, seed: number) {
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  for (let i = 0; i < 4; i++) {
    const u = (t * (0.32 + i * 0.07) + seed * 0.37 + i * 0.29) % 1;
    const x = tx + C / 2 - 9 + ((i * 7 + seed * 5) % 19) + Math.sin(t * 2 + i) * 1.2;
    const s = 1.4 + (i % 3) * 0.7;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.75;
    ctx.fillRect(x, ty + 36 - u * 18, s, s);
  }
  ctx.globalAlpha = 1;
}

/**
 * The containment chamber, two tiles square: a wide glass drum clamped between a steel collar and a heavy base,
 * fed by hoses, inside a painted hazard ring. What's inside is `specimen`.
 */
export function containmentChamber(ctx: Ctx, tx: number, ty: number) {
  const x = tx + C;
  const b = ty + 2 * C - 8;
  const w = 36;
  const oval = (y: number, rx: number, ry: number, css: string | CanvasGradient, a0 = 0, a1 = Math.PI * 2) => {
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, a0, a1);
    ctx.fill();
  };
  castShadow(ctx, x, b - 8, 92, 40, DOWN, 14, 0.7);
  ctx.strokeStyle = "#e0ba45";
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.ellipse(x, b - 5, 46, 13.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  oval(b - 3, 42, 12, "#161a23");
  oval(b - 8, 42, 12, ramp(ctx, x - 42, 0, x + 42, 0, "#48526a", "#a9b4c9", "#3a4254"));
  rect(ctx, x - w, b - 70, w * 2, 62, "#120c22");
  oval(b - 8, w, 10, "#120c22", 0, Math.PI);
  const fluid = ramp(ctx, x - w, 0, x + w, 0, `rgba(${VIOLET},0.4)`, `rgba(${VIOLET},0.72)`, "rgba(214,184,255,0.95)", `rgba(${VIOLET},0.66)`, `rgba(${VIOLET},0.32)`);
  rect(ctx, x - w, b - 60, w * 2, 52, fluid);
  oval(b - 8, w, 10, fluid, 0, Math.PI);
  oval(b - 60, w, 6, "rgba(206,176,255,0.85)");
  glow(ctx, x, b - 34, 40, "255,240,255", 0.36);
  rect(ctx, x - 29, b - 68, 5.5, 58, "rgba(255,255,255,0.32)");
  rect(ctx, x - 21, b - 66, 2, 54, "rgba(255,255,255,0.2)");
  rect(ctx, x + 27, b - 66, 2, 54, "rgba(255,255,255,0.18)");
  // Four clamps hold the glass; the middle of it stays clear.
  for (const q of [-w - 1, w - 5]) {
    steel(ctx, x + q, b - 73, 6, 68, 1.35);
    for (const r of [-58, -34, -14]) rect(ctx, x + q + 1.5, b + r, 3, 3, "#1a1f2a");
  }
  oval(b - 68, 42, 11, "#2b3240");
  oval(b - 72, 42, 11, ramp(ctx, x - 42, 0, x + 42, 0, "#5d6880", "#c6d0e2", "#4c566a"));
  oval(b - 74.5, 31, 7.5, "#272d3a");
  oval(b - 75.5, 22, 5, "#5d6880");
  for (const [q, rgb] of [
    [-13, ACID],
    [0, VIOLET],
    [13, TEAL],
  ] as const) {
    rect(ctx, x + q - 3, b - 82, 6, 8, "#8f9bb0");
    rect(ctx, x + q - 1.5, b - 80, 3, 3, `rgb(${rgb})`);
  }
  gauge(ctx, x + 33, b - 2, 5.4, -0.9);
  rect(ctx, x - 20, b - 1.5, 40, 4.5, "#11141c");
  for (let i = 0; i < 6; i++) rect(ctx, x - 17 + i * 6, b - 0.4, 4, 2.2, i < 4 ? `rgb(${VIOLET})` : `rgb(${ALARM})`);
  glow(ctx, x, b - 34, 118, VIOLET, 0.32);
}

/** Where the specimen hangs in its chamber (tx, ty the chamber's tiles). */
export const specimenAt = (tx: number, ty: number) => ({ x: tx + C, y: ty + 2 * C - 40 });

/**
 * Something round growing in the chamber: it hangs from a cord, turns a little in the fluid, and every few
 * seconds blinks. `dark`: the room's lights are out and only its outline and eyes show.
 */
export function specimen(ctx: Ctx, x: number, y: number, t: number, dark: boolean) {
  const bob = Math.sin(t * 0.9) * 2.2;
  const lean = Math.sin(t * 0.55) * 0.1 - 0.12;
  const beat = 1 + Math.max(0, Math.sin(t * 2.1)) * 0.03;
  const blinkAt = (t + 1.3) % 4.7;
  const lid = blinkAt < 0.22 ? Math.abs(blinkAt - 0.11) / 0.11 : 1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.strokeStyle = dark ? "#120a22" : "#1c1034";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(9, -22, 3, -28 - bob);
  ctx.stroke();
  ctx.rotate(lean);
  ctx.scale(beat, beat);
  ctx.fillStyle = dark ? "#120a22" : "#1c1034";
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!dark) {
    ctx.strokeStyle = "rgba(124,84,196,0.9)";
    ctx.lineWidth = 2;
    for (const q of [-12, -4, 5, 13]) {
      ctx.beginPath();
      ctx.ellipse(q * 0.55, 0, Math.abs(q) * 0.62 + 2, 17, 0, -1.4, 1.4);
      ctx.stroke();
    }
  }
  for (const q of [-7, 6]) {
    glow(ctx, q, -2, 12, ALARM, 0.75 * lid);
    ctx.fillStyle = `rgb(${ALARM})`;
    ctx.beginPath();
    ctx.ellipse(q, -2, 3, Math.max(0.25, 1.8 * lid), q > 0 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A laboratory bench, two tiles wide: a still between its flasks, tube stand, and a trace on a screen. */
export function labBench(ctx: Ctx, tx: number, ty: number) {
  const x = tx + 3;
  const y = ty + 14;
  castShadow(ctx, x + 45, y + 20, 90, 26, DOWN, 11, 0.6);
  steel(ctx, x, y, 90, 14, 1.6);
  rect(ctx, x, y + 14, 90, 16, ramp(ctx, 0, y + 14, 0, y + 30, "#4a5564", "#1e232d"));
  for (let i = 0; i < 4; i++) {
    rect(ctx, x + 3 + i * 22, y + 17, 18, 11, "rgba(8,11,17,0.45)");
    rect(ctx, x + 8 + i * 22, y + 19, 8, 1.4, "#b9c4d6");
  }
  // The glass coil from the still to the last flask.
  ctx.strokeStyle = "rgba(220,240,255,0.75)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 11);
  ctx.bezierCurveTo(x + 16, y - 20, x + 24, y - 16, x + 26, y - 9);
  ctx.bezierCurveTo(x + 29, y - 18, x + 38, y - 17, x + 40, y - 8);
  ctx.stroke();
  for (const [q, r, rgb] of [
    [12, 7, ACID],
    [27, 5.4, TEAL],
    [41, 6.4, VIOLET],
  ] as const) {
    rect(ctx, x + q - 1.8, y - 11, 3.6, 9, "rgba(225,240,255,0.6)");
    ctx.fillStyle = "rgba(226,240,255,0.35)";
    ctx.beginPath();
    ctx.arc(x + q, y + 2, r + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.arc(x + q, y + 2, r, -0.25, Math.PI + 0.25);
    ctx.fill();
    rect(ctx, x + q - r * 0.55, y - 0.5, 1.6, 3.4, "rgba(255,255,255,0.75)");
    glow(ctx, x + q, y, 20, rgb, 0.34);
  }
  rect(ctx, x + 55, y - 11, 29, 19, "#07090f");
  rect(ctx, x + 57, y - 9, 25, 15, ramp(ctx, 0, y - 9, 0, y + 6, "#0f4650", "#0a2a33"));
  ctx.strokeStyle = `rgb(${TEAL})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 58, y);
  for (const [a, c] of [
    [63, 0],
    [65, -6],
    [68, 4],
    [70, -1],
    [75, -1],
    [77, -5],
    [81, 1],
  ])
    ctx.lineTo(x + a, y + c);
  ctx.stroke();
  glow(ctx, x + 69, y, 32, TEAL, 0.26);
}

/** A cold cabinet of sample tubes on one tile: two lit shelves behind glass. */
export function sampleRack(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 3;
  castShadow(ctx, x + 21, ty + 30, 42, 30, DOWN, 10, 0.55);
  steel(ctx, x, ty + 1, 42, 10, 1.5);
  rect(ctx, x, ty + 11, 42, 35, ramp(ctx, 0, ty + 11, 0, ty + 46, "#4d596a", "#262d39"));
  rect(ctx, x + 2.5, ty + 13, 37, 30.5, "#0a1318");
  for (let k = 0; k < 2; k++) {
    rect(ctx, x + 2.5, ty + 13 + k * 15.5, 37, 2, `rgba(${COLD},0.75)`);
    for (let i = 0; i < 5; i++) {
      const css = [ACID, VIOLET, TEAL][(i + k + seed) % 3];
      const full = 5 + ((i * 3 + k + seed) % 4);
      rect(ctx, x + 5 + i * 7, ty + 16.5 + k * 15.5, 5, 11, "rgba(225,240,255,0.24)");
      rect(ctx, x + 5 + i * 7, ty + 27.5 - full + k * 15.5, 5, full, `rgba(${css},0.95)`);
      rect(ctx, x + 5 + i * 7, ty + 15.5 + k * 15.5, 5, 1.8, "#d8e0ec");
    }
  }
  ctx.fillStyle = "rgba(225,240,255,0.13)";
  ctx.beginPath();
  ctx.moveTo(x + 6, ty + 43);
  ctx.lineTo(x + 20, ty + 13);
  ctx.lineTo(x + 28, ty + 13);
  ctx.lineTo(x + 14, ty + 43);
  ctx.fill();
  glow(ctx, x + 21, ty + 26, 34, TEAL, 0.18);
}

// --- Closed wings. ---

/**
 * The barrier in front of a closed wing, down the left side of its wall: steel posts with two red beams between
 * them. `cut` (0 to 1) is how far the beams have drawn back into their posts as the wing opens.
 */
export function beamFence(ctx: Ctx, x: number, rows: number, doorRow: number, a = 1, cut = 0) {
  ctx.save();
  ctx.globalAlpha *= a;
  rect(ctx, x - 10, 0, 12, rows * C, "rgba(6,6,12,0.5)");
  const at = (r: number) => Math.min(rows * C - 7, Math.max(7, r * C));
  for (let r = 0; r < rows; r += 2) {
    const y0 = at(r) + 8;
    const y1 = at(r + 2) - 8;
    // The gap for a doorway, when the fruit already come through this wall.
    const runs = doorRow >= r && doorRow < r + 2 ? [[y0, doorRow * C - 2], [(doorRow + 1) * C + 2, y1]] : [[y0, y1]];
    for (const [p, q] of runs) {
      const len = ((q - p) / 2) * (1 - cut);
      if (len < 1.5) continue;
      for (const [s, h] of cut > 0 ? [[p, len], [q - len, len]] : [[p, q - p]])
        for (const [o, k] of [
          [-7, 0.8],
          [-1.4, 0.95],
        ])
          lightStrip(ctx, x + o, s, 1.5, h, ALARM, k, 6);
    }
  }
  for (let r = 0; r <= rows; r += 2) {
    if (doorRow >= 0 && (r === doorRow || r === doorRow + 1)) continue;
    const y = at(r);
    rect(ctx, x - 12, y - 8, 17, 18, "rgba(0,0,0,0.45)");
    steel(ctx, x - 12, y - 8, 16, 16, 1.5);
    hazard(ctx, x - 10, y - 5, 12, 3.4);
    rect(ctx, x - 7, y + 1.5, 6, 4, cut > 0 ? `rgb(${GO})` : `rgb(${ALARM})`);
  }
  ctx.restore();
}

/** A padlock, closed or open, `s` px high, its middle at (x, y). */
export function padlock(ctx: Ctx, x: number, y: number, s: number, css: string, open: boolean) {
  ctx.save();
  ctx.strokeStyle = css;
  ctx.lineWidth = s * 0.13;
  ctx.beginPath();
  ctx.arc(x + (open ? s * 0.34 : 0), y - s * 0.12, s * 0.22, Math.PI, Math.PI * 2);
  ctx.moveTo(x - s * 0.22 + (open ? s * 0.34 : 0), y - s * 0.12);
  ctx.lineTo(x - s * 0.22 + (open ? s * 0.34 : 0), y + s * 0.04);
  if (!open) {
    ctx.moveTo(x + s * 0.22, y - s * 0.12);
    ctx.lineTo(x + s * 0.22, y + s * 0.04);
  }
  ctx.stroke();
  roundRect(ctx, x - s * 0.36, y, s * 0.72, s * 0.5, s * 0.08);
  ctx.fillStyle = css;
  ctx.fill();
  rect(ctx, x - s * 0.05, y + s * 0.16, s * 0.1, s * 0.2, "#14121f");
  ctx.restore();
}

/** A lit wall sign: a padlock over a name, and a smaller line under it. `px` is the name's size; long names take two lines. */
export function wingSign(ctx: Ctx, cx: number, cy: number, name: string, note: string, px: number, maxW: number, rgb = VIOLET, a = 1) {
  const face = "'Outfit Variable', Outfit, 'Segoe UI', sans-serif";
  const open = rgb === GO;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${px}px ${face}`;
  const lines = ctx.measureText(name).width > maxW - px ? name.split(" ") : [name];
  const nameW = Math.max(...lines.map((s) => ctx.measureText(s).width));
  const small = Math.round(px * 0.85);
  ctx.font = `600 ${small}px ${face}`;
  const w = Math.min(maxW, Math.max(nameW, ctx.measureText(note).width) + px * 1.3);
  const lh = px * 1.12;
  const head = px * 1.25;
  const h = head + lines.length * lh + small * 1.25 + px * 0.55;
  const top = cy - h / 2;
  rect(ctx, cx - w / 2 + 3, top + 5, w, h, "rgba(0,0,0,0.4)");
  roundRect(ctx, cx - w / 2, top, w, h, 6);
  ctx.fillStyle = ramp(ctx, 0, top, 0, top + h, "#23233a", "#10111d");
  ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},0.85)`;
  ctx.lineWidth = Math.max(1.2, px / 14);
  ctx.stroke();
  padlock(ctx, cx, top + head * 0.55, px * 0.95, `rgb(${rgb})`, open);
  // A rule either side of the lock.
  for (const q of [-1, 1]) rect(ctx, q < 0 ? cx - w * 0.4 : cx + px * 0.7, top + head * 0.62, w * 0.4 - px * 0.7, Math.max(1, px / 18), `rgba(${rgb},0.5)`);
  ctx.font = `700 ${px}px ${face}`;
  ctx.fillStyle = "#f1ebff";
  lines.forEach((s, i) => ctx.fillText(s, cx, top + head + lh * (i + 0.5)));
  ctx.font = `600 ${small}px ${face}`;
  ctx.fillStyle = `rgb(${rgb === VIOLET ? "213,196,255" : rgb})`;
  ctx.fillText(note, cx, top + head + lines.length * lh + small * 0.62);
  ctx.restore();
}
