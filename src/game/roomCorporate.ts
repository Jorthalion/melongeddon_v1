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

/** Polished charcoal stone in two-tile slabs with a fine steel inlay and long pale veins. */
export function stoneMaterial() {
  return floorTexture("corp:stone", (g, S) => {
    const rand = rng(17);
    for (let x = 0; x < S; x += 2 * C)
      for (let y = 0; y < S; y += 2 * C) {
        const v = 31 + rand() * 9;
        const shade = (d: number, b: number) => `rgb(${Math.round(v + d)},${Math.round(v + d + 1)},${Math.round(v + d + b)})`;
        g.save();
        g.beginPath();
        g.rect(x, y, 2 * C, 2 * C);
        g.clip();
        rect(g, x, y, 2 * C, 2 * C, ramp(g, x, y, x + 96, y + 96, shade(10, 9), shade(0, 7)));
        for (let i = 0; i < 5; i++) {
          const a = x - 40 + rand() * 130;
          const d = 40 + rand() * 50;
          const k = rand() * 30 - 15;
          const al = 0.02 + rand() * 0.045;
          for (const [lw, o] of [
            [4 + rand() * 5, 0.35],
            [0.7, 1.3],
          ]) {
            g.strokeStyle = `rgba(196,206,236,${(al * o).toFixed(3)})`;
            g.lineWidth = lw;
            g.beginPath();
            g.moveTo(a, y);
            g.bezierCurveTo(a + d * 0.3 + k, y + 34, a + d * 0.5 - k, y + 60, a + d, y + 96);
            g.stroke();
          }
        }
        g.restore();
        g.strokeStyle = "rgba(0,0,0,0.6)";
        g.lineWidth = 2;
        g.strokeRect(x, y, 96, 96);
        g.strokeStyle = "rgba(158,170,205,0.2)";
        g.lineWidth = 0.8;
        g.strokeRect(x + 1.5, y + 1.5, 93, 93);
      }
  });
}

/** Raised steel access panels, a screw at each corner, a cooling vent here and there. */
export function panelFloorMaterial() {
  return floorTexture("corp:panels", (g, S) => {
    const rand = rng(29);
    for (let c = 0; c * C < S; c++)
      for (let r = 0; r * C < S; r++) {
        const x = c * C;
        const y = r * C;
        const v = 37 + rand() * 9;
        rect(g, x, y, C, C, ramp(g, 0, y, 0, y + C, `rgb(${v + 6},${v + 10},${v + 18})`, `rgb(${v - 6},${v - 3},${v + 4})`));
        g.strokeStyle = "rgba(0,0,0,0.55)";
        g.lineWidth = 1.5;
        g.strokeRect(x, y, C, C);
        for (const [a, b] of [
          [5, 5],
          [43, 5],
          [5, 43],
          [43, 43],
        ])
          rect(g, x + a - 1, y + b - 1, 2, 2, "rgba(190,205,235,0.26)");
        if ((c * 5 + r * 3) % 13 === 4) for (let i = 0; i < 6; i++) rect(g, x + 12, y + 12 + i * 4.4, 24, 1.8, "rgba(0,0,0,0.55)");
      }
  });
}

/** Sealed dark resin in two-tile pours, scuffed, with a grated drain channel. */
export function labFloorMaterial() {
  return floorTexture("corp:resin", (g, S) => {
    const rand = rng(43);
    rect(g, 0, 0, S, S, "#1b2229");
    for (let i = 0; i < 620; i++) rect(g, rand() * S, rand() * S, 1 + rand() * 2, 1, rand() > 0.5 ? "rgba(170,205,210,0.08)" : "rgba(0,0,0,0.1)");
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = 1.5;
    g.beginPath();
    for (let q = 0; q <= S; q += 2 * C) {
      g.moveTo(q, 0);
      g.lineTo(q, S);
      g.moveTo(0, q);
      g.lineTo(S, q);
    }
    g.stroke();
    rect(g, 4 * C + 20, 0, 8, S, "#0c1014");
    for (let y = 0; y < S; y += 4.8) rect(g, 4 * C + 20, y, 8, 1.6, "rgba(150,170,185,0.28)");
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

/** A window of reinforced glass onto the city: towers with a few offices still lit. */
export function cityWindow(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  const rand = rng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, ramp(ctx, 0, y, 0, y + h, "#141a30", "#26304f", "#3b4570"));
  for (let i = 0; i < w / 7; i++) {
    const bx = x + rand() * w;
    const bh = h * (0.2 + rand() * 0.55);
    const bw = 5 + rand() * 9;
    rect(ctx, bx, y + h - bh, bw, bh, "#10142a");
    for (let k = 0; k < bh / 4; k++) if (rand() > 0.55) rect(ctx, bx + 1 + rand() * (bw - 3), y + h - bh + 2 + k * 4, 1.6, 1.4, rand() > 0.75 ? `rgba(${VIOLET},0.95)` : "rgba(220,232,255,0.8)");
  }
  // A long reflection, and the wire mesh in the glass.
  ctx.fillStyle = "rgba(220,232,255,0.1)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.15, y);
  ctx.lineTo(x + w * 0.38, y);
  ctx.lineTo(x + w * 0.12, y + h);
  ctx.lineTo(x - w * 0.1, y + h);
  ctx.fill();
  ctx.strokeStyle = "rgba(170,185,220,0.12)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let i = 0; i < w; i += 6) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i, y + h);
  }
  for (let i = 0; i < h; i += 6) {
    ctx.moveTo(x, y + i);
    ctx.lineTo(x + w, y + i);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#6f7a90";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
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

/** A wall of numbered lockers, each with its lock's light. */
export function lockerWall(ctx: Ctx, x: number, y: number, cols: number, rows: number, seed: number) {
  const rand = rng(seed);
  for (let i = 0; i < cols; i++)
    for (let k = 0; k < rows; k++) {
      const lx = x + i * 16.4;
      const ly = y + k * 15;
      steel(ctx, lx, ly, 15, 13.5, 0.62);
      rect(ctx, lx + 3, ly + 3, 6, 2, "rgba(210,220,240,0.35)");
      rect(ctx, lx + 11, ly + 9, 2, 2, `rgba(${rand() > 0.25 ? VIOLET : ALARM},0.95)`);
    }
}

/** A header tank in the wall, full of something. */
export function headerTank(ctx: Ctx, x: number, y: number, w: number, h: number, rgb: string) {
  rect(ctx, x, y, w, h, "#0a0d12");
  rect(ctx, x + 3, y + 8, w - 6, h - 10, ramp(ctx, 0, y + 8, 0, y + h, `rgba(${rgb},0.85)`, `rgba(${rgb},0.3)`));
  rect(ctx, x + 3, y + 8, w - 6, 1.5, "rgba(255,255,255,0.5)");
  rect(ctx, x + 6, y + 2, 4, h - 4, "rgba(255,255,255,0.2)");
  steel(ctx, x - 2, y - 2, w + 4, 6);
  steel(ctx, x - 2, y + h - 4, w + 4, 6);
  glow(ctx, x + w / 2, y + h * 0.6, 44, rgb, 0.3);
}

/**
 * One tile of a partition wall running away from us, seen from above: a steel frame with reinforced glass down its
 * middle and a violet line each side. `end` closes it off beside a doorway.
 */
export function partitionTile(ctx: Ctx, x: number, y: number, end: boolean, lit: boolean) {
  const f = end ? 22 : 0;
  const h = C - f;
  rect(ctx, x + 2, y, 44, C, ramp(ctx, x + 2, 0, x + 46, 0, "rgba(0,0,0,0)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0)"));
  rect(ctx, x + 7, y, 34, h, ramp(ctx, x + 7, 0, x + 41, 0, "#4a5160", "#7c8699", "#3a404e"));
  rect(ctx, x + 14, y, 20, h, ramp(ctx, x + 14, 0, x + 34, 0, "#1b2140", "#39447a", "#1a1f3a"));
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 14, y, 20, h);
  ctx.clip();
  ctx.fillStyle = "rgba(225,235,255,0.17)";
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + 34, y + 10);
  ctx.lineTo(x + 34, y + 17);
  ctx.lineTo(x + 14, y + 41);
  ctx.fill();
  ctx.restore();
  steel(ctx, x + 7, y - 2, 34, 5);
  if (end) {
    // The wall's end face, towards us.
    rect(ctx, x + 7, y + h, 34, f, ramp(ctx, 0, y + h, 0, y + C, "#5b6476", "#262b37"));
    rect(ctx, x + 11, y + h + 4, 26, f - 8, "#171a24");
  }
  if (lit) {
    lightStrip(ctx, x + 8.5, y, 2, h, VIOLET, 0.9, 9);
    lightStrip(ctx, x + 37.5, y, 2, h, VIOLET, 0.9, 9);
  }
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

/** An armoured records cabinet: three drawers with lit locks. */
export function secureCabinet(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 4;
  const y = ty + 1;
  const rand = rng(seed * 31 + 7);
  castShadow(ctx, x + 20, y + 30, 40, 32, DOWN, 11, 0.6);
  steel(ctx, x, y, 40, 12, 1.15);
  rect(ctx, x, y + 12, 40, 33, ramp(ctx, 0, y + 12, 0, y + 45, "#4a5364", "#2a303d"));
  for (let i = 0; i < 3; i++) {
    const q = y + 14 + i * 10;
    rect(ctx, x + 3, q, 34, 9, "rgba(0,0,0,0.35)");
    rect(ctx, x + 3, q, 34, 1, "rgba(220,230,250,0.3)");
    rect(ctx, x + 13, q + 3.5, 12, 2.2, "#aeb9cc");
    rect(ctx, x + 31, q + 3, 3, 3, `rgb(${rand() > 0.25 ? VIOLET : GO})`);
  }
  lightStrip(ctx, x + 3, y + 9.5, 34, 1.6, VIOLET, 0.9, 5);
}

/** A records terminal: a cabinet with a lit screen and a keyboard shelf. */
export function recordsTerminal(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 4;
  const y = ty + 1;
  const rand = rng(seed * 17 + 3);
  castShadow(ctx, x + 20, y + 30, 40, 32, DOWN, 11, 0.6);
  steel(ctx, x, y, 40, 12, 1.15);
  rect(ctx, x, y + 12, 40, 33, ramp(ctx, 0, y + 12, 0, y + 45, "#4a5364", "#2a303d"));
  rect(ctx, x + 5, y + 14, 30, 18, "#0b1020");
  rect(ctx, x + 6.5, y + 15.5, 27, 15, ramp(ctx, 0, y + 15, 0, y + 31, "#dfeaff", "#7f9be0"));
  for (let i = 0; i < 4; i++) rect(ctx, x + 9, y + 18 + i * 3, 8 + rand() * 13, 1.2, "rgba(20,30,70,0.8)");
  rect(ctx, x + 5, y + 35, 30, 6, "#171b26");
  rect(ctx, x + 7, y + 36.5, 26, 1, "rgba(200,212,240,0.4)");
  glow(ctx, x + 20, y + 26, 46, COLD, 0.42);
  lightStrip(ctx, x + 3, y + 9.5, 34, 1.6, VIOLET, 0.9, 5);
}

/**
 * An executive desk, two tiles wide: black lacquer with a silver edge, screens facing whoever sits behind it, a
 * light strip under the front. `kind`: 0 one screen and papers, 1 two screens, 2 two screens and no chair.
 */
export function executiveDesk(ctx: Ctx, tx: number, ty: number, kind: number) {
  const x = tx + 3;
  const y = ty + 10;
  const w = 90;
  const h = 24;
  castShadow(ctx, x + 45, y + 26, 92, 30, DOWN, 13, 0.65);
  if (kind !== 2) {
    roundRect(ctx, x + 31, y - 10, 28, 20, 7);
    ctx.fillStyle = "#2a2438";
    ctx.fill();
    ctx.strokeStyle = "#8791a6";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    roundRect(ctx, x + 35, y - 7, 20, 9, 4);
    ctx.fillStyle = "#40355a";
    ctx.fill();
  }
  rect(ctx, x, y, w, h - 7, ramp(ctx, x, y, x + w, y + h, "#4a5064", "#242735", "#3d4256"));
  rect(ctx, x, y + h - 7, w, 17, ramp(ctx, 0, y + h - 7, 0, y + h + 10, "#2b2f3d", "#12141b"));
  rect(ctx, x, y + h - 8, w, 1.5, "#c3cde0");
  // Its reflection in the lacquer.
  ctx.fillStyle = "rgba(220,230,255,0.12)";
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 16);
  ctx.lineTo(x + 26, y);
  ctx.lineTo(x + 40, y);
  ctx.lineTo(x + 22, y + 16);
  ctx.fill();
  const screen = (mx: number, rgb: string) => {
    rect(ctx, mx - 2, y - 9, 26, 18, "#07080d");
    rect(ctx, mx - 0.5, y - 7.5, 23, 15, ramp(ctx, 0, y - 8, 0, y + 8, `rgba(${rgb},0.95)`, `rgba(${rgb},0.45)`));
    rect(ctx, mx + 4, y - 2, 10, 1.3, "rgba(15,20,45,0.75)");
    rect(ctx, mx + 4, y + 1.5, 13, 1.3, "rgba(15,20,45,0.75)");
    rect(ctx, mx + 9, y + 9, 4, 3, "#59637a");
    glow(ctx, mx + 11, y, 32, rgb, 0.35);
  };
  screen(x + 8, COLD);
  if (kind) screen(x + 60, VIOLET);
  else {
    rect(ctx, x + 64, y + 4, 12, 9, "#d8dce8");
    rect(ctx, x + 66, y + 6, 7, 1, "#6b7388");
    rect(ctx, x + 66, y + 8.5, 5, 1, "#6b7388");
    rect(ctx, x + 79, y + 5, 4, 7, `rgba(${VIOLET},0.9)`);
  }
  lightStrip(ctx, x + 6, y + h + 5, w - 12, 2, VIOLET, 1, 9);
}

/** The dark rug a desk stands on: flat, so it can run under towers next to it. */
export function deskRug(ctx: Ctx, tx: number, ty: number) {
  const x = tx - 10;
  const y = ty - 10;
  rect(ctx, x, y, 116, 68, "#191622");
  ctx.strokeStyle = `rgba(${VIOLET},0.32)`;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 4, y + 4, 108, 60);
}

/** A chemical vat: a glass drum of lit liquid on a steel foot, capped and valved. */
export function chemicalVat(ctx: Ctx, tx: number, ty: number, rgb: string) {
  const x = tx + C / 2;
  const b = ty + 41;
  castShadow(ctx, x, b - 4, 42, 24, DOWN, 10, 0.6);
  ctx.fillStyle = "#2c323e";
  ctx.beginPath();
  ctx.ellipse(x, b - 3, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, x - 16, b - 32, 32, 29, ramp(ctx, x - 16, 0, x + 16, 0, `rgba(${rgb},0.45)`, `rgba(${rgb},0.95)`, `rgba(${rgb},0.4)`));
  ctx.fillStyle = `rgba(${rgb},0.9)`;
  ctx.beginPath();
  ctx.ellipse(x, b - 3, 16, 5, 0, 0, Math.PI);
  ctx.fill();
  rect(ctx, x - 12, b - 31, 4, 27, "rgba(255,255,255,0.32)");
  // Steel bands round the glass.
  for (const q of [b - 24, b - 11]) rect(ctx, x - 17, q, 34, 2, "rgba(40,46,58,0.75)");
  ctx.fillStyle = "#666f82";
  ctx.beginPath();
  ctx.ellipse(x, b - 32, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a4150";
  ctx.beginPath();
  ctx.ellipse(x, b - 33.5, 13, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, x - 3, b - 39, 6, 6, "#7c869a");
  ctx.strokeStyle = "#8a94a8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, b - 4, 19, 6.5, 0, 0, Math.PI);
  ctx.stroke();
  glow(ctx, x, b - 16, 66, rgb, 0.4);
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

/** The containment chamber, two tiles square: a wide glass drum in a hazard ring. What's inside is `specimen`. */
export function containmentChamber(ctx: Ctx, tx: number, ty: number) {
  const x = tx + C;
  const b = ty + 2 * C - 8;
  const w = 36;
  castShadow(ctx, x, b - 8, 92, 40, DOWN, 14, 0.7);
  ctx.strokeStyle = "#d8b13a";
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.ellipse(x, b - 6, 45, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#2b303c";
  ctx.beginPath();
  ctx.ellipse(x, b - 7, 41, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, x - w, b - 70, w * 2, 62, ramp(ctx, x - w, 0, x + w, 0, `rgba(${VIOLET},0.5)`, `rgba(${VIOLET},0.85)`, `rgba(${VIOLET},0.42)`));
  ctx.fillStyle = `rgba(${VIOLET},0.85)`;
  ctx.beginPath();
  ctx.ellipse(x, b - 8, w, 10, 0, 0, Math.PI);
  ctx.fill();
  glow(ctx, x, b - 40, 38, "255,240,255", 0.45);
  rect(ctx, x - 28, b - 68, 6, 56, "rgba(255,255,255,0.26)");
  for (const q of [-w, w - 4]) steel(ctx, x + q, b - 72, 4, 66, 1.2);
  ctx.fillStyle = "#5c667a";
  ctx.beginPath();
  ctx.ellipse(x, b - 71, 41, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2c313d";
  ctx.beginPath();
  ctx.ellipse(x, b - 74, 31, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  lightStrip(ctx, x - 26, b - 1, 52, 2, VIOLET, 1, 8);
  glow(ctx, x, b - 36, 130, VIOLET, 0.42);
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

/** A laboratory bench, two tiles wide: three flasks and a trace on a screen. */
export function labBench(ctx: Ctx, tx: number, ty: number) {
  const x = tx + 3;
  const y = ty + 14;
  castShadow(ctx, x + 45, y + 20, 90, 26, DOWN, 11, 0.6);
  steel(ctx, x, y, 90, 14, 1.25);
  rect(ctx, x, y + 14, 90, 16, ramp(ctx, 0, y + 14, 0, y + 30, "#39404e", "#191c25"));
  for (const [q, rgb] of [
    [10, ACID],
    [24, TEAL],
    [38, VIOLET],
  ] as const) {
    ctx.fillStyle = `rgba(${rgb},0.95)`;
    ctx.beginPath();
    ctx.moveTo(x + q - 2, y - 7);
    ctx.lineTo(x + q + 2, y - 7);
    ctx.lineTo(x + q + 6, y + 6);
    ctx.lineTo(x + q - 6, y + 6);
    ctx.fill();
    rect(ctx, x + q - 2, y - 12, 4, 6, "rgba(225,235,255,0.55)");
    glow(ctx, x + q, y, 22, rgb, 0.45);
  }
  rect(ctx, x + 56, y - 10, 26, 17, "#07080d");
  rect(ctx, x + 58, y - 8, 22, 13, `rgba(${TEAL},0.85)`);
  ctx.strokeStyle = "#0a2830";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 59, y);
  ctx.lineTo(x + 65, y - 4);
  ctx.lineTo(x + 70, y + 2);
  ctx.lineTo(x + 79, y - 6);
  ctx.stroke();
  glow(ctx, x + 69, y, 36, TEAL, 0.32);
}

/** A rack of sample tubes on one tile. */
export function sampleRack(ctx: Ctx, tx: number, ty: number, seed: number) {
  const x = tx + 3;
  castShadow(ctx, x + 21, ty + 30, 42, 30, DOWN, 10, 0.55);
  steel(ctx, x, ty + 2, 42, 9, 1.1);
  rect(ctx, x, ty + 11, 42, 34, "#161b22");
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 5; i++) {
      rect(ctx, x + 4 + i * 7.4, ty + 14 + k * 16, 5, 12, "rgba(225,235,255,0.2)");
      rect(ctx, x + 4 + i * 7.4, ty + 17 + k * 16, 5, 9, `rgba(${[ACID, VIOLET, TEAL][(i + k + seed) % 3]},0.9)`);
    }
  glow(ctx, x + 21, ty + 26, 36, TEAL, 0.2);
}

// --- Closed wings. ---

/** The barrier in front of a closed wing, down the left side of its wall: hazard edging, posts and two red beams. */
export function beamFence(ctx: Ctx, x: number, rows: number, doorRow: number, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  hazard(ctx, x - 8, 0, 5, rows * C, "#b8952f");
  const runs = doorRow < 0 ? [[0, rows]] : [[0, doorRow], [doorRow + 1, rows]];
  for (const [r0, r1] of runs) {
    if (r1 <= r0) continue;
    lightStrip(ctx, x - 1, r0 * C, 1.6, (r1 - r0) * C, ALARM, 0.95, 7);
    lightStrip(ctx, x - 6, r0 * C, 1.6, (r1 - r0) * C, ALARM, 0.8, 7);
  }
  for (let r = 0; r <= rows; r += 2) {
    if (r === doorRow) continue;
    const y = Math.min(rows * C - 14, Math.max(0, r * C - 7));
    steel(ctx, x - 11, y, 14, 14, 1.2);
    rect(ctx, x - 6, y + 5, 4, 4, `rgb(${ALARM})`);
  }
  ctx.restore();
}

/** A lit wall sign: a name, and a smaller line under it. `px` is the name's size; long names take two lines. */
export function wingSign(ctx: Ctx, cx: number, cy: number, name: string, note: string, px: number, maxW: number, rgb = VIOLET, a = 1) {
  const face = "'Outfit Variable', Outfit, 'Segoe UI', sans-serif";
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
  const h = lines.length * lh + small * 1.25 + px * 0.7;
  const top = cy - h / 2;
  roundRect(ctx, cx - w / 2, top, w, h, 6);
  ctx.fillStyle = "rgba(11,12,24,0.88)";
  ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},0.85)`;
  ctx.lineWidth = Math.max(1.2, px / 14);
  ctx.stroke();
  ctx.font = `700 ${px}px ${face}`;
  ctx.fillStyle = "#f1ebff";
  lines.forEach((s, i) => ctx.fillText(s, cx, top + px * 0.38 + lh * (i + 0.5)));
  ctx.font = `600 ${small}px ${face}`;
  ctx.fillStyle = `rgb(${rgb === VIOLET ? "205,184,255" : rgb})`;
  ctx.fillText(note, cx, top + px * 0.38 + lines.length * lh + small * 0.62);
  ctx.restore();
}
