/**
 * The shared room kit: turns a classic board (a repeated floor tile and stamped furniture) into a place with walls,
 * lit doorways, a floor that doesn't repeat, a carpet let into it, and its own light (drawRoom.ts). A board says what
 * it is made of in a Theme (roomBoards.ts); a design (board*.ts) can then replace its furniture and add its own
 * details. `?rooms=classic` on the address turns the whole kit off.
 *
 * Nothing here knows or changes a rule: it reads the carpet, the blocked tiles and the doors, and draws round them.
 */
import { BOARDS, CELL, type MapId, type World } from "./engine";
import { lowMode, ready, registerScene, rng, roundRect, texture, type Emitter, type Frame, type RoomLight, type RoomPaint, type RoomScene, type StepLook } from "./drawRoom.ts";
import { drawRunner, embroideredRunnerMaterial, insetRunner, lampPool, plainRunnerCorner, type Dir } from "./roomLibrary.ts";
import { contactShadow } from "./roomProps.ts";

type G = CanvasRenderingContext2D;
const C = CELL;

/** A material's tones, dark to light, and the bright line along its edges. */
export interface Pal {
  dark: string;
  mid: string;
  light: string;
  edge: string;
}

export const WOOD: Pal = { dark: "#24140c", mid: "#45291a", light: "#6a4128", edge: "#a8803c" };
export const OAK: Pal = { dark: "#2c2015", mid: "#574028", light: "#7c6040", edge: "#a08050" };
export const STONE: Pal = { dark: "#2a2c33", mid: "#4a4e58", light: "#6e7380", edge: "#949aa8" };
export const WARMSTONE: Pal = { dark: "#332a24", mid: "#5c4e42", light: "#857362", edge: "#b8a07c" };
export const STEEL: Pal = { dark: "#20262a", mid: "#414b50", light: "#6b777c", edge: "#93a0a4" };
export const IRON: Pal = { dark: "#15201c", mid: "#28403a", light: "#456a5f", edge: "#7ea395" };

// --- Materials ---

/** Blocks laid in courses: stone, brick, or (with `len` long) boards. Every block its own tone. */
export function courses(g: G, x: number, y: number, w: number, h: number, tones: string[], gap: string, course: number, len: number, seed: number, lit = 0.09) {
  const rand = rng(seed);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = gap;
  g.fillRect(x, y, w, h);
  let row = 0;
  for (let yy = y; yy < y + h; yy += course, row++) {
    let xx = x - (row % 2 ? len * 0.5 : 0) - rand() * len * 0.2;
    while (xx < x + w) {
      const l = len * (0.8 + rand() * 0.4);
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      g.fillRect(xx, yy, l - 0.9, course - 0.9);
      g.fillStyle = `rgba(255,255,255,${lit})`;
      g.fillRect(xx, yy, l - 0.9, 0.7);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(xx, yy + course - 1.9, l - 0.9, 1);
      if (rand() < 0.16) {
        g.fillStyle = `rgba(0,0,0,${(0.08 + rand() * 0.14).toFixed(3)})`;
        g.fillRect(xx, yy, l - 0.9, course - 0.9);
      }
      xx += l;
    }
  }
  g.restore();
}

/** Upright boards with a grain. */
export function boards(g: G, x: number, y: number, w: number, h: number, pal: Pal, wide: number, seed: number) {
  const rand = rng(seed);
  for (let xx = x; xx < x + w - 0.5; xx += wide) {
    const bw = Math.min(wide, x + w - xx);
    const gr = g.createLinearGradient(xx, 0, xx + bw, 0);
    gr.addColorStop(0, pal.mid);
    gr.addColorStop(0.6, pal.mid);
    gr.addColorStop(1, pal.dark);
    g.fillStyle = gr;
    g.fillRect(xx, y, bw, h);
    g.fillStyle = `rgba(${rand() < 0.5 ? "0,0,0" : "255,220,170"},${(rand() * 0.09).toFixed(3)})`;
    g.fillRect(xx, y, bw, h);
    g.strokeStyle = "rgba(0,0,0,0.2)";
    g.lineWidth = 0.6;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const gx = xx + 1 + rand() * (bw - 2);
      g.moveTo(gx, y);
      g.lineTo(gx + (rand() - 0.5) * 1.6, y + h);
    }
    g.stroke();
    g.fillStyle = "rgba(0,0,0,0.5)";
    g.fillRect(xx, y, 0.9, h);
  }
}

/** A moulded beam or block in a material: lit along the top (or left), dark below. */
export function beam(g: G, x: number, y: number, w: number, h: number, pal: Pal, upright = false) {
  const gr = upright ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, pal.light);
  gr.addColorStop(0.35, pal.mid);
  gr.addColorStop(1, pal.dark);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.fillStyle = "rgba(255,240,210,0.16)";
  if (upright) g.fillRect(x, y, 0.8, h);
  else g.fillRect(x, y, w, 0.8);
  g.fillStyle = "rgba(0,0,0,0.4)";
  if (upright) g.fillRect(x + w - 0.8, y, 0.8, h);
  else g.fillRect(x, y + h - 0.8, w, 0.8);
}

/** A round column seen from in front: a shaded shaft on a plinth under a capital. */
export function column(g: G, cx: number, top: number, w: number, h: number, pal: Pal) {
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.fillRect(cx + w / 2, top + 4, w * 0.4, h - 4);
  const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  gr.addColorStop(0, pal.dark);
  gr.addColorStop(0.3, pal.light);
  gr.addColorStop(0.55, pal.mid);
  gr.addColorStop(1, pal.dark);
  g.fillStyle = gr;
  g.fillRect(cx - w / 2, top, w, h);
  g.fillStyle = "rgba(0,0,0,0.16)";
  for (let i = 1; i < 4; i++) g.fillRect(cx - w / 2 + (w * i) / 4, top + 6, 0.7, h - 12);
  beam(g, cx - w / 2 - 2.5, top, w + 5, 5, pal);
  beam(g, cx - w / 2 - 1, top + 5, w + 2, 2, pal);
  beam(g, cx - w / 2 - 2.5, top + h - 6, w + 5, 6, pal);
}

/** An arched opening's outline (its foot at y + h). */
export function archPath(g: G, x: number, y: number, w: number, h: number, pointed = false) {
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + w * 0.5);
  if (pointed) {
    g.quadraticCurveTo(x + w * 0.06, y + w * 0.16, x + w / 2, y);
    g.quadraticCurveTo(x + w * 0.94, y + w * 0.16, x + w, y + w * 0.5);
  } else g.arc(x + w / 2, y + w * 0.5, w / 2, Math.PI, 0);
  g.lineTo(x + w, y + h);
  g.closePath();
}

/** An arched window: night glass between `sky` tones, leading, a stone or timber surround, light on the sill. */
export function archWindow(g: G, x: number, y: number, w: number, h: number, pal: Pal, sky: [string, string], seed: number, opt: { pointed?: boolean; panes?: number; lead?: string; stained?: string[] } = {}) {
  const rand = rng(seed);
  g.fillStyle = "rgba(0,0,0,0.4)";
  archPath(g, x - 2, y - 1, w + 5, h + 2, opt.pointed);
  g.fill();
  g.fillStyle = pal.light;
  archPath(g, x - 2.5, y - 2.5, w + 5, h + 2.5, opt.pointed);
  g.fill();
  g.save();
  archPath(g, x, y, w, h, opt.pointed);
  g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, sky[0]);
  gr.addColorStop(1, sky[1]);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  const n = opt.panes ?? 2;
  const pw = w / n;
  if (opt.stained)
    for (let r = 0; r * pw < h; r++)
      for (let k = 0; k < n; k++) {
        g.globalAlpha = 0.34 + rand() * 0.3;
        g.fillStyle = opt.stained[Math.floor(rand() * opt.stained.length)];
        g.fillRect(x + k * pw, y + r * pw, pw, pw);
      }
  g.globalAlpha = 1;
  if (!opt.stained)
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgba(230,236,255,${(0.25 + rand() * 0.5).toFixed(2)})`;
      g.fillRect(x + rand() * w, y + rand() * h * 0.6, 0.9, 0.9);
    }
  g.strokeStyle = opt.lead ?? "rgba(8,8,14,0.85)";
  g.lineWidth = 1;
  g.beginPath();
  for (let k = 1; k < n; k++) {
    g.moveTo(x + k * pw, y);
    g.lineTo(x + k * pw, y + h);
  }
  for (let yy = y + pw; yy < y + h; yy += pw) {
    g.moveTo(x, yy);
    g.lineTo(x + w, yy);
  }
  g.stroke();
  g.fillStyle = "rgba(255,255,255,0.07)";
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x + w * 0.4, y);
  g.lineTo(x + w * 0.7, y);
  g.lineTo(x + w * 0.3, y + h);
  g.fill();
  g.restore();
  beam(g, x - 4, y + h - 1, w + 8, 3, pal);
}

/** A soft round glow, added to what's there. */
export function halo(g: G, x: number, y: number, r: number, rgb: string, a: number) {
  g.save();
  g.globalCompositeOperation = "lighter";
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

/** A small lantern: a dark cage round a lit core. */
export function lantern(g: G, x: number, y: number, rgb: string, pal: Pal = WOOD, k = 1) {
  g.fillStyle = pal.dark;
  roundRect(g, x - 4 * k, y - 5 * k, 8 * k, 10 * k, 1.5 * k);
  g.fill();
  g.fillStyle = pal.edge;
  g.fillRect(x - 4.5 * k, y - 6 * k, 9 * k, 1.4 * k);
  g.fillRect(x - 4.5 * k, y + 4.4 * k, 9 * k, 1.4 * k);
  g.fillStyle = `rgb(${rgb})`;
  g.fillRect(x - 2.4 * k, y - 3.8 * k, 4.8 * k, 7.6 * k);
  g.fillStyle = "rgba(255,255,255,0.65)";
  g.fillRect(x - 0.9 * k, y - 2.4 * k, 1.8 * k, 5 * k);
  halo(g, x, y, 17 * k, rgb, 0.38);
}

// --- Floors ---

/**
 * A painted floor tile with its uneven light taken out: each picture is evened over patches a twelfth of its size, so
 * no bright plank or slab comes round again in every tile. The grain, joints and colour stay.
 */
export function evened(key: string, img: HTMLImageElement, strength = 0.85): HTMLCanvasElement | HTMLImageElement {
  const made = texture(`even:${key}:${strength}`, img.naturalWidth, img.naturalHeight, (g) => {
    g.drawImage(img, 0, 0);
    try {
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const data = g.getImageData(0, 0, W, H);
      const d = data.data;
      const n = 12;
      const sum = new Float32Array(n * n * 3);
      const cnt = new Float32Array(n * n);
      for (let y = 0; y < H; y += 2)
        for (let x = 0; x < W; x += 2) {
          const k = Math.floor((y * n) / H) * n + Math.floor((x * n) / W);
          const i = (y * W + x) * 4;
          for (let c = 0; c < 3; c++) sum[k * 3 + c] += d[i + c];
          cnt[k]++;
        }
      const mean = [0, 0, 0];
      for (let k = 0; k < n * n; k++)
        for (let c = 0; c < 3; c++) {
          sum[k * 3 + c] /= cnt[k] || 1;
          mean[c] += sum[k * 3 + c] / (n * n);
        }
      for (let y = 0; y < H; y++) {
        const v = (y * n) / H - 0.5;
        const r0 = Math.floor(v);
        const fv = v - r0;
        const a = ((r0 + n) % n) * n;
        const b = ((r0 + 1) % n) * n;
        for (let x = 0; x < W; x++) {
          const u = (x * n) / W - 0.5;
          const c0 = Math.floor(u);
          const fu = u - c0;
          const l = (c0 + n) % n;
          const r = (c0 + 1) % n;
          const i = (y * W + x) * 4;
          for (let c = 0; c < 3; c++) {
            const low = (sum[(a + l) * 3 + c] * (1 - fu) + sum[(a + r) * 3 + c] * fu) * (1 - fv) + (sum[(b + l) * 3 + c] * (1 - fu) + sum[(b + r) * 3 + c] * fu) * fv;
            d[i + c] += (mean[c] - low) * strength;
          }
        }
      }
      g.putImageData(data, 0, 0);
    } catch {
      /* A browser that won't let a page read its own pictures: the tile as it is. */
    }
  });
  return made ?? img;
}

/** Fill the board with a tile, `size` px across. */
export function layTile(g: G, tile: HTMLCanvasElement | HTMLImageElement, W: number, H: number, size: number, x0 = 0, y0 = 0) {
  const pat = g.createPattern(tile, "repeat");
  if (!pat) return;
  const wide = "naturalWidth" in tile ? tile.naturalWidth : tile.width;
  pat.setTransform(new DOMMatrix().translate(x0, y0).scale(size / wide));
  g.fillStyle = pat;
  g.fillRect(x0, y0, W, H);
}

/** Slow drifts of lighter and darker floor, wide enough that the eye reads age and not a pattern. */
export function drift(g: G, W: number, H: number, seed: number, warm: string, cool: string, a = 0.2) {
  const rand = rng(seed);
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  g.globalCompositeOperation = "soft-light";
  const n = Math.round((W * H) / 26000);
  for (let i = 0; i < n; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 80 + rand() * 130;
    const rgb = rand() < 0.5 ? warm : cool;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${(a * (0.5 + rand() * 0.5)).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();
}

// --- The ways in and out ---

export type Side = "l" | "r" | "t" | "b";
export interface Way {
  x: number;
  y: number;
  /** Which wall it goes through; null: it stands inside the room. */
  side: Side | null;
  entry: boolean;
  /** A door that isn't open yet (the Rotunda's back stairs) stays dark. */
  open: boolean;
}

/** Every way in and out of the board, from the route itself. */
export function ways(world: World): Way[] {
  const out: Way[] = [];
  const at = (a: { x: number; y: number }, to: { x: number; y: number }, entry: boolean, open: boolean) => {
    const dx = to.x - a.x;
    const dy = to.y - a.y;
    const across = Math.abs(dx) > Math.abs(dy);
    // Its neighbour along the route lies away from the wall it goes through.
    const side: Side | null = across ? (dx > 0 && a.x <= C ? "l" : dx < 0 && a.x >= world.w - C ? "r" : null) : dy > 0 && a.y <= C ? "t" : dy < 0 && a.y >= world.h - C ? "b" : null;
    out.push({ x: a.x, y: a.y, side, entry, open });
  };
  if (world.doors.length) for (const d of world.doors) at(d.seg[0], d.seg[1] ?? d.seg[0], true, d.open);
  else if (world.points.length > 1) at(world.points[0], world.points[1], true, true);
  const ends = world.exits.length ? world.exits.map((e) => e.seg) : [world.points];
  for (const s of ends) if (s.length > 1) at(s[s.length - 1], s[s.length - 2], false, true);
  return out;
}

// --- The theme ---

export interface WallBox {
  /** The wall's face: from x0 to x1, `h` tall, its foot at `foot`. */
  x0: number;
  x1: number;
  top: number;
  h: number;
  foot: number;
  /** Counts up from 0 at the board; higher storeys are only seen on tall phones. */
  storey: number;
}

export interface Theme {
  frame: Frame;
  /** The painted tile under the board (a name in the sprite list), its size in px and how much dark goes over it. */
  tile?: { art: string; size?: number; dim?: number; even?: number };
  /** A floor of its own, in place of the tile. */
  floor?(g: G, p: RoomPaint): void;
  /** A colour laid over the floor: [css, strength]. */
  wash?: [string, number];
  drift?: { warm: string; cool: string; a: number };
  wall(g: G, b: WallBox, p: RoomPaint): void;
  /** What the side walls, the front and the door jambs are made of. */
  trim: Pal;
  /** The tops of the side walls and the front: how they are laid. */
  cap: "wood" | "stone" | "brick" | "steel" | "hedge";
  /** The light through the way in, and the lanterns by the ways out: "r,g,b". */
  glow: string;
  exitGlow?: string;
  /** The way out's door stands on a step this colour, lit by lanterns in exitGlow. For doors too dark or small to read. */
  exitStep?: { step: StepLook; size?: number };
  /** How strongly the doorways shine (the Archive keeps its dark). */
  shine?: number;
  /** The runner's colour, where the board has one door in and one out; else the classic carpet stays. */
  runner?: { hue: string; sat: number; dim?: number };
  /** Lamps on the walls: [x in tiles, y px (negative: on the back wall)], colour, reach, strength. */
  lamps?: Array<{ x: number; y: number; color?: string; r?: number; a?: number; flicker?: number }>;
  /** The room's dark: what the corners and the top of the wall fall away into. */
  dark: string;
  vignette?: number;
  shadow?: number;
  /** On tall phones: open sky over the wall ([top, foot]) in place of another storey. */
  sky?: [string, string];
  /** On tall phones, under the front edge: "dark" for a drop or a wall; else the room's floor carries on. */
  below?: "dark";
}

/** What a board's own design adds to its theme (board*.ts). */
export interface Design {
  theme?: Partial<Theme>;
  /** Painted on the floor, under the carpet: rugs, moonlight, tracks, puddles. */
  ground?(g: G, p: RoomPaint): void;
  /** Its own furniture on every blocked tile, in place of the classic stamps. */
  furniture?(g: G, p: RoomPaint, cells: Array<[number, number]>, dir: (x: number, y: number) => Dir): void;
  /** One row of a rolling bay (the Compact Stacks), `w` px wide: drawn live, as it slides when its crank turns. */
  bay?(g: G, x: number, y: number, w: number, row: number): void;
  /** Over the walls and furniture, still under every tower and fruit. */
  dress?(g: G, p: RoomPaint): void;
  ambient?(g: G, p: RoomPaint): void;
  emitters?(world: World): Emitter[];
  lights?(world: World): RoomLight[];
  /** Its furniture() draws the way out as well, in place of draw.ts's door. */
  ownExit?: boolean;
}
const designs: Partial<Record<MapId, Design>> = {};
/** A board's own design, over its theme. */
export function designBoard(map: MapId, design: Design) {
  designs[map] = design;
}

/** Whether a tile lies under a board's carpet, a closed door's included. */
const onRoute = (world: World, c: number, r: number) => world.pathCells.has(`${c},${r}`);

/** The centre line of a winding path, its turns rounded as draw.ts rounds them, a tile past the way in. */
function pathLine(g: G, pts: World["points"]) {
  g.beginPath();
  const a = pts[0];
  const b = pts[1];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  g.moveTo(a.x - ((b.x - a.x) / l) * C, a.y - ((b.y - a.y) / l) * C);
  for (let k = 1; k < pts.length - 1; k++) g.arcTo(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y, C / 2);
  const z = pts[pts.length - 1];
  const y = pts[pts.length - 2];
  const m = Math.hypot(z.x - y.x, z.y - y.y) || 1;
  g.lineTo(z.x + ((z.x - y.x) / m) * (C / 2), z.y + ((z.y - y.y) / m) * (C / 2));
}

/** A classic carpet let into the floor: a dark kerb and a soft shadow round it, laid before it. */
function seat(g: G, world: World, pal: Pal) {
  const closed = new Set(world.doors.filter((d) => !d.open).flatMap((d) => [...d.cells]));
  g.save();
  if (BOARDS[world.hud.map].carpet === "path") {
    for (const [w, css] of [
      [C + 22, "rgba(0,0,0,0.1)"],
      [C + 15, "rgba(0,0,0,0.16)"],
      [C + 9, pal.dark],
      [C + 7, pal.mid],
      [C + 3, "rgba(0,0,0,0.55)"],
    ] as const) {
      pathLine(g, world.points);
      g.strokeStyle = css;
      g.lineWidth = w;
      g.stroke();
    }
  } else {
    const cells = [...world.pathCells].filter((k) => !closed.has(k)).map((k) => k.split(",").map(Number));
    for (const [m, css] of [
      [10, "rgba(0,0,0,0.1)"],
      [7, "rgba(0,0,0,0.16)"],
      [4.5, pal.dark],
      [3.5, pal.mid],
      [1.5, "rgba(0,0,0,0.55)"],
    ] as const) {
      g.fillStyle = css;
      g.beginPath();
      for (const [c, r] of cells) g.rect(c * C - m, r * C - m, C + m * 2, C + m * 2);
      g.fill();
    }
  }
  g.restore();
}

/** Tiles beside a slanted carpet that show and take nothing. */
export const kerbCells = (world: World) => new Set([...world.vergeCells].filter((k) => !world.pathCells.has(k) && !world.shelfCells.has(k)));
/**
 * The tiles a slanted carpet half-covers, which take no tower ("Too close to the carpet"): the kerb's stones carry on
 * over them, sunk halfway into the floor, with one fine line where the refused tiles end and the open floor begins.
 */
function vergeKerb(g: G, world: World, pal: Pal) {
  const on = kerbCells(world);
  if (!on.size) return;
  const cells = [...on].map((k) => k.split(",").map(Number));
  const joined = (c: number, r: number) => on.has(`${c},${r}`) || world.pathCells.has(`${c},${r}`);
  g.save();
  g.globalAlpha = 0.6;
  for (const [c, r] of cells) {
    courses(g, c * C, r * C, C, C, [pal.mid, pal.mid, pal.light], pal.dark, 16, 32, c * 31 + r * 7, 0.08);
    g.fillStyle = "rgba(6,5,8,0.3)";
    g.fillRect(c * C, r * C, C, C);
  }
  const edge = (css: string, a: number, w: number, inset: number) => {
    g.strokeStyle = css;
    g.globalAlpha = a;
    g.lineWidth = w;
    g.beginPath();
    for (const [c, r] of cells) {
      const [x0, y0, x1, y1] = [c * C + inset, r * C + inset, (c + 1) * C - inset, (r + 1) * C - inset];
      if (!joined(c, r - 1)) g.moveTo(x0, y0), g.lineTo(x1, y0);
      if (!joined(c, r + 1)) g.moveTo(x0, y1), g.lineTo(x1, y1);
      if (!joined(c - 1, r)) g.moveTo(x0, y0), g.lineTo(x0, y1);
      if (!joined(c + 1, r)) g.moveTo(x1, y0), g.lineTo(x1, y1);
    }
    g.stroke();
  };
  edge("#000", 0.45, 2.4, 0);
  edge(pal.edge, 0.5, 1, 1.4);
  g.restore();
}

/** Open floor on a shelf track: not the cranks, which show themselves. */
export function trackFloor(world: World): Set<string> {
  const cranks = new Set((BOARDS[world.hud.map].bays ?? []).map((b) => `${b.crank[0]},${b.crank[1]}`));
  return new Set([...world.trackCells].filter((k) => !cranks.has(k) && !world.pathCells.has(k) && !world.shelfCells.has(k)));
}
/**
 * The Compact Stacks: open floor that a crank could roll the carpet across, so nothing may stand there. A sunk steel
 * bed with rails and a hazard edge: "keep clear" in shape as well as colour.
 */
function keepClear(g: G, world: World) {
  const on = trackFloor(world);
  if (!on.size) return;
  const cells = [...on].map((k) => k.split(",").map(Number));
  const next = (c: number, r: number) => on.has(`${c},${r}`) || world.pathCells.has(`${c},${r}`);
  const bay = (c: number, r: number) => (BOARDS[world.hud.map].bays ?? []).some((b) => c >= b.cols[0] && c <= b.cols[1] && r >= b.rows[0] && r <= b.rows[1]);
  g.save();
  for (const [c, r] of cells) {
    const x = c * C;
    const y = r * C;
    g.fillStyle = "#14191b";
    g.fillRect(x, y, C, C);
    // A tread plate, worn bright where the shelves' wheels run.
    g.fillStyle = "rgba(150,168,170,0.13)";
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) g.fillRect(x + 3 + i * 8 + (j % 2) * 3, y + 4 + j * 8, 3.4, 1.2);
    const up = next(c, r - 1) || next(c, r + 1);
    const across = next(c - 1, r) || next(c + 1, r) || bay(c - 1, r) || bay(c + 1, r);
    for (const k of [0.27, 0.73]) {
      for (const [d, w, css] of [
        [1.6, 5, "rgba(0,0,0,0.55)"],
        [0, 3.4, "#59666a"],
        [-0.8, 1.2, "#a9b8ba"],
      ] as const) {
        g.fillStyle = css;
        if (up) g.fillRect(x + C * k - w / 2 + d, y, w, C);
        if (across && !up) g.fillRect(x, y + C * k - w / 2 + d, C, w);
      }
    }
  }
  // Hazard paint along every edge that meets open floor.
  for (const [c, r] of cells) {
    const x = c * C;
    const y = r * C;
    for (const [dc, dr, ex, ey, ew, eh] of [
      [0, -1, x, y, C, 4],
      [0, 1, x, y + C - 4, C, 4],
      [-1, 0, x, y, 4, C],
      [1, 0, x + C - 4, y, 4, C],
    ]) {
      if (next(c + dc, r + dr) || bay(c + dc, r + dr)) continue;
      g.save();
      g.beginPath();
      g.rect(ex, ey, ew, eh);
      g.clip();
      g.fillStyle = "#0d0c0a";
      g.fillRect(ex, ey, ew, eh);
      g.strokeStyle = "#b08a34";
      g.lineWidth = 4;
      g.beginPath();
      for (let k = -6; k < C + 12; k += 12) {
        g.moveTo(x + k, y + (dr === 1 ? C : 0) + (dc ? k : 6));
        g.lineTo(x + k + 6, y + (dr === 1 ? C : 0) + (dc ? k - 6 : -6));
        if (dc) {
          g.moveTo(ex - 2, y + k + 4);
          g.lineTo(ex + 6, y + k - 4);
        }
      }
      g.stroke();
      g.restore();
    }
  }
  g.restore();
}

/** Inside a tiled carpet's gold edge: the kerb's shadow and a fine second line, so the cloth reads as woven. */
function hem(g: G, world: World, cells: Array<[number, number]>) {
  if (BOARDS[world.hud.map].carpet === "path") {
    // Darker towards the edges, a worn sheen down the middle where everyone walks.
    g.save();
    for (const [w, css] of [
      [C - 3, "rgba(10,4,8,0.16)"],
      [C * 0.62, "rgba(255,226,190,0.05)"],
      [C * 0.34, "rgba(255,226,190,0.05)"],
    ] as const) {
      pathLine(g, world.points);
      g.strokeStyle = css;
      g.lineWidth = w;
      g.stroke();
    }
    g.restore();
    return;
  }
  g.fillStyle = "rgba(10,4,8,0.16)";
  for (const [c, r] of cells) g.fillRect(c * C, r * C, C, C);
  for (const [c, r] of cells) {
    const x = c * C;
    const y = r * C;
    const sides: Array<[boolean, number, number, number, number, number, number]> = [
      [!onRoute(world, c, r - 1), x, y, C, 7, 0, 1],
      [!onRoute(world, c - 1, r), x, y, 7, C, 1, 0],
    ];
    for (const [edge, ax, ay, aw, ah, ux, uy] of sides) {
      if (!edge) continue;
      const gr = g.createLinearGradient(ax, ay, ax + ux * 7, ay + uy * 7);
      gr.addColorStop(0, "rgba(10,2,8,0.42)");
      gr.addColorStop(1, "rgba(10,2,8,0)");
      g.fillStyle = gr;
      g.fillRect(ax, ay, aw, ah);
    }
    g.fillStyle = "rgba(230,195,106,0.3)";
    if (!onRoute(world, c, r - 1)) g.fillRect(x, y + 7, C, 0.8);
    if (!onRoute(world, c, r + 1)) g.fillRect(x, y + C - 7.8, C, 0.8);
    if (!onRoute(world, c - 1, r)) g.fillRect(x + 7, y, 0.8, C);
    if (!onRoute(world, c + 1, r)) g.fillRect(x + C - 7.8, y, 0.8, C);
  }
}

/** The runner's weave in a room's own colour: the grand runner, its cloth dyed and its gold thread left alone. */
function dyed(map: string, look: NonNullable<Theme["runner"]>, corner: boolean): HTMLCanvasElement | null {
  const from = corner ? plainRunnerCorner("kit:corner") : embroideredRunnerMaterial("kit:runner");
  if (!from) return null;
  const hue = [1, 3, 5].map((i) => parseInt(look.hue.slice(i, i + 2), 16));
  return texture(`kit:${map}:${corner}`, from.width, from.height, (g) => {
    g.drawImage(from, 0, 0);
    const data = g.getImageData(0, 0, from.width, from.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      // Gold has green in it and the crimson cloth hasn't.
      const gold = Math.max(0, Math.min(1, (d[i + 1] - 44) / 70));
      const depth = Math.min(1.7, d[i] / 108);
      const k = (1 - gold) * look.sat;
      for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] * (1 - k) + hue[c] * depth * k) * (1 - (look.dim ?? 0));
    }
    g.putImageData(data, 0, 0);
  });
}

// --- Walls round the board ---

/** The top of a wall, seen from above: a strip in the theme's material, a lit inner edge. */
function strip(g: G, t: Theme, x: number, y: number, w: number, h: number, seed: number, upright: boolean) {
  if (w <= 0 || h <= 0) return;
  const pal = t.trim;
  const tones = [pal.dark, pal.mid, pal.mid, pal.light];
  if (t.cap === "stone") courses(g, x, y, w, h, tones, pal.dark, upright ? 17 : h / 2, upright ? w : 26, seed, 0.08);
  else if (t.cap === "brick") courses(g, x, y, w, h, tones, "#1a100c", 5.5, 12, seed, 0.06);
  else if (t.cap === "steel") {
    beam(g, x, y, w, h, pal, upright);
    g.fillStyle = "rgba(0,0,0,0.45)";
    const len = upright ? h : w;
    for (let k = 14; k < len; k += 34) g.fillRect(upright ? x + w / 2 - 0.8 : x + k, upright ? y + k : y + h / 2 - 0.8, 1.6, 1.6);
  } else if (t.cap === "hedge") {
    const rand = rng(seed);
    g.fillStyle = "#101c12";
    g.fillRect(x, y, w, h);
    for (let i = 0; i < (w * h) / 11; i++) {
      g.fillStyle = ["#1a2e1b", "#2a4a28", "#1f3820", "#38582f"][Math.floor(rand() * 4)];
      g.beginPath();
      g.ellipse(x + rand() * w, y + rand() * h, 2.6, 1.7, rand() * 3, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    beam(g, x, y, w, h, pal, upright);
    if (upright) {
      // Panels let into the top of the wall.
      g.strokeStyle = "rgba(0,0,0,0.35)";
      g.lineWidth = 1;
      for (let yy = y + 6; yy < y + h - 20; yy += 46) g.strokeRect(x + 4, yy, w - 8, Math.min(40, y + h - yy - 6));
    } else {
      g.fillStyle = "rgba(0,0,0,0.35)";
      for (let xx = x + 10; xx < x + w; xx += 12) g.fillRect(xx, y + 4, 1, h - 6);
    }
  }
}

function sideWalls(g: G, t: Theme, world: World, list: Way[]) {
  const { l, r } = t.frame;
  for (const side of ["l", "r"] as const) {
    const x = side === "l" ? -l : world.w;
    const w = side === "l" ? l : r;
    const gaps = list.filter((q) => q.side === side).map((q) => q.y).sort((a, b) => a - b);
    let y = 0;
    for (const gy of [...gaps, null]) {
      const to = gy === null ? world.h : gy - C / 2 - 3;
      strip(g, t, x, y, w, to - y, Math.round(x + y + 911), true);
      // Buttresses step out of a long wall.
      for (let k = y + 92; k < to - 50; k += 144) {
        const bw = w + 5;
        const bx = side === "l" ? -l : world.w - 5;
        g.fillStyle = "rgba(0,0,0,0.35)";
        g.fillRect(bx - (side === "r" ? 3 : 0), k + 3, bw + 3, 17);
        beam(g, bx, k, bw, 16, t.trim);
        g.strokeStyle = t.trim.edge;
        g.globalAlpha = 0.5;
        g.lineWidth = 0.8;
        g.strokeRect(bx + 3, k + 3, bw - 6, 10);
        g.globalAlpha = 1;
      }
      if (gy !== null) y = gy + C / 2 + 3;
    }
    const edge = side === "l" ? -1.4 : world.w;
    g.fillStyle = t.trim.edge;
    g.globalAlpha = 0.55;
    let e = 0;
    for (const gy of [...gaps, null]) {
      const to = gy === null ? world.h : gy - C / 2 - 3;
      g.fillRect(edge, e, 1.4, Math.max(0, to - e));
      if (gy !== null) e = gy + C / 2 + 3;
    }
    g.globalAlpha = 1;
  }
}

/** A doorway through a wall: light (or a dark reveal) between two jambs that carry lanterns. */
function portal(g: G, t: Theme, world: World, q: Way) {
  const pal = t.trim;
  const k = t.shine ?? 1;
  const rgb = q.entry ? t.glow : t.exitGlow ?? t.glow;
  const { l, r, b } = t.frame;
  const lit = q.open;
  const jamb = (x: number, y: number, w: number, h: number, lx: number, ly: number) => {
    g.fillStyle = "rgba(0,0,0,0.42)";
    g.fillRect(x + 1.5, y + 3, w, h);
    beam(g, x, y, w, h, pal);
    g.strokeStyle = pal.edge;
    g.globalAlpha = 0.7;
    g.lineWidth = 0.8;
    g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    g.globalAlpha = 1;
    if (lit) lantern(g, lx, ly, rgb, pal, 0.85 * (0.6 + 0.4 * k));
  };
  if (q.side === "l" || q.side === "r") {
    const depth = q.side === "l" ? l : r;
    const inner = q.side === "l" ? 0 : world.w;
    const outer = q.side === "l" ? -l : world.w + r;
    const y0 = q.y - C / 2 - 3;
    const y1 = q.y + C / 2 + 3;
    const gr = g.createLinearGradient(outer, 0, inner, 0);
    if (q.entry && lit) {
      gr.addColorStop(0, `rgba(${rgb},${0.85 * k})`);
      gr.addColorStop(1, `rgba(${rgb},${0.14 * k})`);
    } else {
      gr.addColorStop(0, "rgba(6,4,5,0.95)");
      gr.addColorStop(1, "rgba(6,4,5,0.5)");
    }
    g.fillStyle = gr;
    g.fillRect(Math.min(inner, outer), y0, depth, y1 - y0);
    const jut = q.entry ? 9 : 2;
    const jx = q.side === "l" ? -l : world.w - jut;
    const lx = q.side === "l" ? jut - 7 : world.w - jut + 7;
    jamb(jx, y0 - 13, depth + jut, 14, lx, y0 - 6);
    jamb(jx, y1 - 1, depth + jut, 14, lx, y1 + 6);
    g.fillStyle = pal.edge;
    g.globalAlpha = 0.7;
    g.fillRect(inner - 1, y0, 2, y1 - y0);
    g.globalAlpha = 1;
  } else if (q.side === "t") {
    const top = -t.frame.t + 9;
    const w = C + 6;
    const x = q.x - w / 2;
    g.fillStyle = "#08060a";
    archPath(g, x, top, w, -top);
    g.fill();
    if (lit) {
      const gr = g.createLinearGradient(0, top, 0, 0);
      gr.addColorStop(0, `rgba(${rgb},${0.8 * k})`);
      gr.addColorStop(1, `rgba(${rgb},${0.35 * k})`);
      g.fillStyle = gr;
      archPath(g, x, top, w, -top);
      g.fill();
    }
    g.strokeStyle = pal.light;
    g.lineWidth = 3;
    archPath(g, x, top, w, -top + 4);
    g.stroke();
    for (const s of [-1, 1]) {
      column(g, q.x + s * (w / 2 + 5), top + 6, 9, -top - 2, pal);
      if (lit) lantern(g, q.x + s * (w / 2 + 5), top + 22, rgb, pal, 0.8);
    }
  } else if (q.side === "b") {
    const w = C + 6;
    const gr = g.createLinearGradient(0, world.h + b, 0, world.h);
    gr.addColorStop(0, lit ? `rgba(${rgb},${0.8 * k})` : "#08060a");
    gr.addColorStop(1, lit ? `rgba(${rgb},${0.15 * k})` : "rgba(8,6,10,0.4)");
    g.fillStyle = "#0a0709";
    g.fillRect(q.x - w / 2, world.h, w, b);
    g.fillStyle = gr;
    g.fillRect(q.x - w / 2, world.h, w, b);
    for (const s of [-1, 1]) jamb(q.x + s * (w / 2 + 6) - 6, world.h - 6, 12, b + 6, q.x + s * (w / 2 + 6), world.h + 1);
  } else {
    // A way out that stands in the room: a stone threshold and a lantern each side of the door.
    for (const s of [-1, 1]) {
      const lx = q.x + s * 30;
      contactShadow(g, lx, q.y + 22, 9, 4, 0.5);
      beam(g, lx - 1.6, q.y - 14, 3.2, 36, pal, true);
      beam(g, lx - 4, q.y + 19, 8, 4, pal);
      lantern(g, lx, q.y - 18, rgb, pal, 0.8);
    }
  }
}

/** Light through a window, lying across the floor: `x` and `w` at the top, leaning by `skew`, split by its mullions. */
export function shaft(g: G, x: number, y: number, w: number, len: number, skew: number, rgb: string, a: number, panes = 2) {
  g.save();
  g.globalCompositeOperation = "overlay";
  const gr = g.createLinearGradient(0, y, 0, y + len);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.6, `rgba(${rgb},${a * 0.55})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  const pw = w / panes;
  // Soft edges: the same shape three times, each a little narrower.
  for (const m of [0, 1.6, 3.2])
    for (let k = 0; k < panes; k++) {
      const a0 = x + k * pw + 1 + m;
      const a1 = x + (k + 1) * pw - 1 - m;
      g.globalAlpha = 0.45;
      g.beginPath();
      g.moveTo(a0, y);
      g.lineTo(a1, y);
      g.lineTo(a1 + skew + len * 0.04, y + len);
      g.lineTo(a0 + skew - len * 0.04, y + len);
      g.fill();
    }
  g.restore();
}

/** Narrow boards laid across the room, each its own tone and grain. */
export function plankFloor(g: G, W: number, H: number, tones: string[], gap: string, wide: number, seed: number) {
  const rand = rng(seed);
  g.fillStyle = gap;
  g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += wide) {
    let x = -rand() * 190;
    while (x < W) {
      const l = 120 + rand() * 150;
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      g.fillRect(x, y, l - 1, wide - 1);
      g.fillStyle = "rgba(255,225,180,0.05)";
      g.fillRect(x, y, l - 1, 0.8);
      g.strokeStyle = "rgba(0,0,0,0.13)";
      g.lineWidth = 0.7;
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const gy = y + 2 + rand() * (wide - 4);
        g.moveTo(x + rand() * 20, gy);
        g.bezierCurveTo(x + l * 0.3, gy + (rand() - 0.5) * 3, x + l * 0.7, gy + (rand() - 0.5) * 3, x + l - rand() * 20, gy);
      }
      g.stroke();
      g.fillStyle = "rgba(0,0,0,0.4)";
      for (const nx of [x + 3, x + l - 5]) {
        g.fillRect(nx, y + 3, 1.2, 1.2);
        g.fillRect(nx, y + wide - 5, 1.2, 1.2);
      }
      x += l;
    }
  }
}

/** Which way a shadow falls: away from the nearest lamp (or straight down). */
export function shadowFrom(lights: RoomLight[]) {
  return (x: number, y: number): Dir => {
    let best: Dir = { x: 0.2, y: 1 };
    let near = 260;
    for (const l of lights) {
      const d = Math.hypot(x - l.x, y - l.y);
      if (d < near && d > 1) {
        near = d;
        best = { x: (x - l.x) / d, y: (y - l.y) / d };
      }
    }
    return best;
  };
}

/** Neighbouring blocked tiles on a row as runs [column, row, tiles], at most `max` long: one piece of furniture each. */
export function runs(cells: Array<[number, number]>, max = 3): Array<[number, number, number]> {
  const left = new Set(cells.map(([c, r]) => `${c},${r}`));
  const out: Array<[number, number, number]> = [];
  for (const [c, r] of [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    if (!left.has(`${c},${r}`)) continue;
    let n = 0;
    while (n < max && left.delete(`${c + n},${r}`)) n++;
    out.push([c, r, n]);
  }
  return out;
}

/** Blocked tiles that a fixture of the rules stands on (the bell, the fountain, the desk, the pipe, the gauge, the bays). */
export function fixtures(world: World): Set<string> {
  const b = BOARDS[world.hud.map];
  const out = new Set<string>();
  const two = (at?: readonly number[]) => {
    if (at) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) out.add(`${at[0] + i},${at[1] + j}`);
  };
  two(b.bell);
  two(b.fountain);
  for (const one of [b.desk, b.pipe, b.gauge]) if (one) out.add(`${one[0]},${one[1]}`);
  for (const bay of b.bays ?? []) for (let c = bay.cols[0]; c <= bay.cols[1]; c++) for (let r = bay.rows[0]; r <= bay.rows[1]; r++) out.add(`${c},${r}`);
  return out;
}

/** Make a classic board a room, and register it. */
export function makeRoom(map: MapId, base: Theme) {
  const design = () => designs[map] ?? {};
  let mixed: { from: Design | undefined; theme: Theme } | null = null;
  const theme = (): Theme => {
    if (!mixed || mixed.from !== designs[map]) mixed = { from: designs[map], theme: { ...base, ...designs[map]?.theme } };
    return mixed.theme;
  };
  const lit = new WeakMap<object, { low: boolean; stage: number; lights: RoomLight[] }>();
  const doorsOpen = (world: World) => world.doors.reduce((n, d) => n + (d.open ? 1 : 0), 0);
  const lights = (world: World): RoomLight[] => {
    const low = lowMode();
    const stage = doorsOpen(world);
    const had = lit.get(world.points);
    if (had && had.low === low && had.stage === stage) return had.lights;
    const t = theme();
    const k = t.shine ?? 1;
    const out: RoomLight[] = ways(world)
      .filter((q) => q.open)
      .map((q) => ({
        x: q.x + (q.side === "l" ? -14 : q.side === "r" ? 14 : 0),
        y: q.y + (q.side === "t" ? -14 : q.side === "b" ? 14 : 0),
        r: q.entry ? 104 : 86,
        color: q.entry ? t.glow : t.exitGlow ?? t.glow,
        a: (q.entry ? 0.3 : 0.24) * k,
        flicker: q.entry ? 0 : 0.12,
      }));
    // Low quality keeps the doorways, which guide play, and drops the rest.
    if (!low) {
      for (const m of t.lamps ?? []) out.push({ x: m.x * C, y: m.y, r: m.r ?? 80, color: m.color ?? t.glow, a: m.a ?? 0.22, flicker: m.flicker ?? 0.12 });
      out.push(...(design().lights?.(world) ?? []));
    }
    lit.set(world.points, { low, stage, lights: out });
    return out;
  };

  const scene: RoomScene = {
    kit: true,
    ownLight: true,
    get frame() {
      return theme().frame;
    },
    get exitStep() {
      const t = theme();
      return t.exitStep && { ...t.exitStep, light: t.exitGlow ?? t.glow };
    },
    // The classic furniture, until a design brings its own; the Compact Stacks' bays always roll.
    classicShelves: (world) => !design().furniture || Boolean(BOARDS[world.hud.map].bays),
    get bay() {
      return design().bay;
    },
    get ownExit() {
      return design().ownExit;
    },
    // A door that opens during the night repaints the room.
    damage: doorsOpen,

    floor(g, p) {
      const t = theme();
      const { world, art } = p;
      const W = world.w;
      const H = world.h;
      const f = t.frame;
      g.fillStyle = t.dark;
      g.fillRect(-f.l, -f.t, W + f.l + f.r, H + f.t + f.b);
      if (t.floor) t.floor(g, p);
      else {
        const img = (t.tile && art[t.tile.art]) ?? undefined;
        const tile = ready(img) ? img : art.floor;
        if (ready(tile)) layTile(g, evened(tile === img ? t.tile!.art : "floor", tile, t.tile?.even), W, H, t.tile?.size ?? 384);
        g.fillStyle = `rgba(14,10,12,${t.tile?.dim ?? 0.34})`;
        g.fillRect(0, 0, W, H);
      }
      if (t.wash) {
        g.save();
        g.globalCompositeOperation = "color";
        g.globalAlpha = t.wash[1];
        g.fillStyle = t.wash[0];
        g.fillRect(0, 0, W, H);
        g.restore();
      }
      const d = t.drift ?? { warm: "255,214,160", cool: "10,8,20", a: 0.3 };
      drift(g, W, H, map.length * 97 + 5, d.warm, d.cool, d.a);
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      design().ground?.(g, p);
      const k = t.shine ?? 1;
      for (const q of ways(world)) if (q.open) lampPool(g, q.x, q.y, q.entry ? 150 : 130, (q.entry ? 0.55 : 0.6) * k, q.entry ? t.glow : t.exitGlow ?? t.glow);
      for (const m of t.lamps ?? []) lampPool(g, m.x * C, Math.max(6, m.y + 34), (m.r ?? 80) * 1.35, 0.34, m.color ?? t.glow);
      const own = fixtures(world);
      for (const key of world.shelfCells) {
        const [c, r] = key.split(",").map(Number);
        if (!own.has(key)) contactShadow(g, (c + 0.5) * C, (r + 0.7) * C, 32, 20, t.shadow ?? 0.5);
      }
      g.restore();
      keepClear(g, world);
      if (BOARDS[map].carpet === "path") vergeKerb(g, world, t.trim);
      if (!t.runner || BOARDS[map].carpet === "path" || world.doors.length || world.exits.length) seat(g, world, t.trim);
    },

    // A winding path keeps its own band of carpet (draw.ts), let into the floor by seat().
    runner: BOARDS[map].carpet === "path" || !base.runner ? undefined : (g, p) => {
      const t = theme();
      if (!t.runner) return false;
      const laid = drawRunner(g, p.world, t.frame, dyed(map, t.runner, false), dyed(map, t.runner, true));
      if (laid) insetRunner(g, p.world, t.frame);
      return laid;
    },

    carpet(g, p, cells) {
      if (BOARDS[map].carpet === "path" || p.world.doors.length || p.world.exits.length) hem(g, p.world, cells);
    },

    architecture(g, p) {
      const t = theme();
      const { world } = p;
      const W = world.w;
      const H = world.h;
      const f = t.frame;
      const list = ways(world);
      // The walls' shadows on the floor.
      const fall = (x0: number, y0: number, x1: number, y1: number, x: number, y: number, w: number, h: number, a: number) => {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, `rgba(3,2,4,${a})`);
        gr.addColorStop(1, "rgba(3,2,4,0)");
        g.fillStyle = gr;
        g.fillRect(x, y, w, h);
      };
      fall(0, 0, 0, 22, 0, 0, W, 22, 0.6);
      fall(0, 0, 14, 0, 0, 0, 14, H, 0.45);
      fall(W, 0, W - 14, 0, W - 14, 0, 14, H, 0.45);
      fall(0, H, 0, H - 10, 0, H - 10, W, 10, 0.3);
      // The back wall, its foot and its cornice.
      g.save();
      g.beginPath();
      g.rect(-f.l, -f.t, W + f.l + f.r, f.t);
      g.clip();
      t.wall(g, { x0: -f.l, x1: W + f.r, top: -f.t, h: f.t, foot: 0, storey: 0 }, p);
      g.restore();
      beam(g, -f.l, -3.5, W + f.l + f.r, 3.5, t.trim);
      sideWalls(g, t, world, list);
      strip(g, t, -f.l, H, W + f.l + f.r, f.b, 77, false);
      g.fillStyle = t.trim.edge;
      g.globalAlpha = 0.6;
      g.fillRect(-f.l, H, W + f.l + f.r, 1.3);
      g.globalAlpha = 1;
      for (const q of list) portal(g, t, world, q);
      // The corners: heavy posts where the walls meet.
      for (const x of [-f.l, W + f.r - f.l]) {
        const w = Math.max(f.l, 14);
        column(g, x + f.l / 2, -f.t, w - 5, f.t + 5, t.trim);
        beam(g, x, H - 1, f.l, f.b + 1, t.trim);
        g.strokeStyle = t.trim.edge;
        g.globalAlpha = 0.6;
        g.strokeRect(x + 3, H + 2, f.l - 6, f.b - 5);
        g.globalAlpha = 1;
      }
    },

    props(g, p, cells) {
      const own = fixtures(p.world);
      design().furniture?.(g, p, cells.filter(([c, r]) => !own.has(`${c},${r}`)), shadowFrom(lights(p.world)));
    },

    shade(g, p) {
      const t = theme();
      const { w: W, h: H } = p.world;
      const f = t.frame;
      design().dress?.(g, p);
      const v = g.createRadialGradient(W / 2, H / 2, W * 0.36, W / 2, H / 2, W * 0.76);
      v.addColorStop(0, "rgba(4,3,6,0)");
      v.addColorStop(1, `rgba(4,3,6,${t.vignette ?? 0.26})`);
      g.fillStyle = v;
      g.fillRect(-f.l, -f.t, W + f.l + f.r, H + f.t + f.b);
      const up = g.createLinearGradient(0, -f.t, 0, -f.t + 24);
      up.addColorStop(0, "rgba(4,3,5,0.6)");
      up.addColorStop(1, "rgba(4,3,5,0)");
      g.fillStyle = up;
      g.fillRect(-f.l, -f.t, W + f.l + f.r, 24);
    },

    lights,
    ambient: (g, p) => design().ambient?.(g, p),
    emitters(world) {
      let set = dust.get(world);
      if (!set) {
        set = [doorDust(world, theme()), ...(design().emitters?.(world) ?? [])];
        dust.set(world, set);
      }
      return set;
    },
    grounding: { shadow: 0.42, light: 0.3 },
    extension: (g, p, ext) => beyond(g, theme(), p, ext),
  };
  registerScene(map, scene);
}
const dust = new WeakMap<World, Emitter[]>();

/** Motes turning in the light of the way in. */
function doorDust(world: World, t: Theme): Emitter {
  const q = ways(world)[0];
  return {
    count: 9,
    life: 8,
    color: t.glow,
    a: 0.34 * (t.shine ?? 1),
    size: 1.2,
    sway: 4,
    spawn: (rand) => ({ x: q.x + (rand() - 0.5) * 80, y: q.y + (rand() - 0.5) * 60, vx: (rand() - 0.5) * 3, vy: -2 - rand() * 2 }),
  };
}

/** Past the walls on a tall phone: the wall goes up into the dark, and the floor carries on below the front. */
function beyond(g: G, t: Theme, p: RoomPaint, ext: { t: number; b: number }) {
  const { w: W, h: H } = p.world;
  const f = t.frame;
  const x0 = -f.l;
  const wide = W + f.l + f.r;
  g.fillStyle = t.dark;
  g.fillRect(x0, -f.t - ext.t, wide, ext.t);
  g.fillRect(x0, H + f.b, wide, ext.b);
  if (ext.t) {
    const top = -f.t - ext.t;
    if (t.sky) {
      const reach = Math.min(ext.t, 330);
      const gr = g.createLinearGradient(0, -f.t - reach, 0, -f.t);
      gr.addColorStop(0, t.sky[0]);
      gr.addColorStop(1, t.sky[1]);
      g.fillStyle = t.sky[0];
      g.fillRect(x0, top, wide, ext.t);
      g.fillStyle = gr;
      g.fillRect(x0, -f.t - reach, wide, reach);
      const rand = rng(77);
      for (let i = 0; i < 110; i++) {
        const v = rand();
        g.fillStyle = `rgba(226,232,255,${(0.75 * (1 - v) * (0.3 + rand() * 0.7)).toFixed(2)})`;
        const s = 1 + rand() * 1.6;
        g.fillRect(x0 + rand() * wide, top + v * ext.t, s, s);
      }
      // A coping along the top of the wall.
      beam(g, x0, -f.t - 7, wide, 8, t.trim);
    } else {
      // Storey over storey, going up into the dark.
      const h = Math.min(Math.max(96, f.t * 2), ext.t);
      g.save();
      g.beginPath();
      g.rect(x0, top, wide, ext.t);
      g.clip();
      const storeys = Math.min(3, Math.ceil(ext.t / h));
      for (let i = 0; i < storeys; i++) {
        const foot = -f.t - i * h;
        t.wall(g, { x0, x1: x0 + wide, top: foot - h, h, foot, storey: i + 1 }, p);
        beam(g, x0, foot - 5, wide, 5, t.trim);
      }
      g.restore();
      const gr = g.createLinearGradient(0, -f.t, 0, -f.t - Math.min(ext.t, storeys * h));
      gr.addColorStop(0, "rgba(5,3,6,0.34)");
      gr.addColorStop(0.45, "rgba(5,3,6,0.72)");
      gr.addColorStop(1, "rgba(5,3,6,0.95)");
      g.fillStyle = gr;
      g.fillRect(x0, top, wide, ext.t);
    }
  }
  if (ext.b) {
    const y = H + f.b;
    const tile = p.art[t.tile?.art ?? "floor"];
    if (t.below === "dark") g.fillRect(x0, y, wide, ext.b);
    else if (t.floor) {
      g.save();
      g.beginPath();
      g.rect(x0, y, wide, ext.b);
      g.clip();
      g.translate(x0, y);
      g.scale(wide / W, 1);
      t.floor(g, p);
      g.restore();
    } else if (ready(tile)) layTile(g, evened(t.tile?.art ?? "floor", tile, t.tile?.even), wide, ext.b, t.tile?.size ?? 384, x0, y);
    if (t.wash) {
      g.save();
      g.globalCompositeOperation = "color";
      g.globalAlpha = t.wash[1];
      g.fillStyle = t.wash[0];
      g.fillRect(x0, y, wide, ext.b);
      g.restore();
    }
    const gr = g.createLinearGradient(0, y, 0, y + Math.min(ext.b, 260));
    gr.addColorStop(0, "rgba(5,3,6,0.55)");
    gr.addColorStop(1, "rgba(5,3,6,0.94)");
    g.fillStyle = gr;
    g.fillRect(x0, y, wide, ext.b);
  }
}
