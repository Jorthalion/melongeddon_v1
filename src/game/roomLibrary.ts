/**
 * The library kit: architecture and furniture for the library's grand rooms (drawRoom.ts), drawn in code so a room
 * works before its paintings arrive, and placed by each room's own scene (roomStacks.ts first; the Mezzanine, the
 * Annex, the Reading Room and the Cloister can reuse every piece). Dark walnut, burgundy cloth and leather, aged
 * brass, warm amber light.
 *
 * Every piece takes a seed, so no two bookcases (or tables, or shelves of books) come out the same, and a light
 * direction where it casts a shadow. Coordinates are world px; the board is 16 × 10 tiles of CELL px.
 */
import { CARPET_DYE, CELL, type World } from "./engine";
import { rng, roundRect, texture, type Frame } from "./drawRoom.ts";
import { contactShadow } from "./roomProps.ts";

const C = CELL;

export const WALNUT = { deep: "#1c100a", dark: "#2c190f", mid: "#45291a", light: "#6a4128", edge: "#8a5a36" };
export const BRASS = { dark: "#6e5020", mid: "#a8803c", light: "#e2bf72" };
export const BURGUNDY = { deep: "#3a0c14", dark: "#56121e", mid: "#74202c", light: "#9a3442" };

/** Cloth and leather bindings: deep, a little faded, never the cannons' bright green and brass. */
const BINDINGS = ["#5e1a22", "#3d1a2c", "#23304a", "#2a3a30", "#6a4a22", "#4a2c1c", "#2a2422", "#7a5a3a", "#8a7656", "#40263a", "#5a3020", "#1e2a36"];

/** The direction a shadow falls (unit vector, away from the light). */
export type Dir = { x: number; y: number };

/** A soft shadow cast by a piece of furniture: its footprint, pushed away from the light and softened. */
export function castShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dir: Dir, len = 8, a = 0.38) {
  const cx = x + dir.x * len * 0.6;
  const cy = y + dir.y * len * 0.6;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(dir.y, dir.x));
  const rx = Math.max(w, h) * 0.5 + len;
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
  g.addColorStop(0, `rgba(4,2,2,${a})`);
  g.addColorStop(0.65, `rgba(4,2,2,${(a * 0.5).toFixed(3)})`);
  g.addColorStop(1, "rgba(4,2,2,0)");
  ctx.fillStyle = g;
  ctx.scale(1, Math.min(w, h) / Math.max(w, h) + 0.2);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Walnut with a grain: a vertical (or horizontal) gradient and a few fine darker streaks. */
export function walnut(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, horizontal = true, tone = 1) {
  const g = horizontal ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, mix(WALNUT.light, tone));
  g.addColorStop(0.5, mix(WALNUT.mid, tone));
  g.addColorStop(1, mix(WALNUT.dark, tone));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  const rand = rng(seed);
  ctx.strokeStyle = "rgba(16,8,4,0.32)";
  ctx.lineWidth = 0.6;
  const n = Math.ceil((horizontal ? h : w) / 3);
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    if (horizontal) {
      const yy = y + rand() * h;
      ctx.moveTo(x, yy);
      ctx.bezierCurveTo(x + w * 0.3, yy + (rand() - 0.5) * 2, x + w * 0.7, yy + (rand() - 0.5) * 2, x + w, yy + (rand() - 0.5) * 1.5);
    } else {
      const xx = x + rand() * w;
      ctx.moveTo(xx, y);
      ctx.bezierCurveTo(xx + (rand() - 0.5) * 2, y + h * 0.3, xx + (rand() - 0.5) * 2, y + h * 0.7, xx + (rand() - 0.5) * 1.5, y + h);
    }
    ctx.stroke();
  }
}

function mix(hex: string, k: number) {
  if (k === 1) return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// --- Books ---

/**
 * A shelf of books standing from x0 to x1 on the line `base`, up to `maxH` tall: varied widths, heights and
 * bindings, gilt bands, now and then a gap, a book leaning, a short lying stack, or a small object.
 */
export function shelfBooks(ctx: CanvasRenderingContext2D, x0: number, x1: number, base: number, maxH: number, seed: number, objects = true) {
  const rand = rng(seed);
  let x = x0 + rand() * 1.5;
  while (x < x1 - 2) {
    const roll = rand();
    if (roll < 0.06) {
      x += 2 + rand() * 5; // a gap, a book out on loan
      continue;
    }
    if (roll < 0.1 && x1 - x > 12) {
      // A short stack lying flat.
      const w = 8 + rand() * 4;
      let top = base;
      for (let i = 0; i < 2 + Math.floor(rand() * 3); i++) {
        const d = 1.6 + rand() * 1.2;
        ctx.fillStyle = BINDINGS[Math.floor(rand() * BINDINGS.length)];
        ctx.fillRect(x + (rand() - 0.5) * 1.5, top - d, w, d);
        ctx.fillStyle = "rgba(226,190,110,0.35)";
        ctx.fillRect(x + 1, top - d * 0.6, w - 2, 0.5);
        top -= d;
      }
      x += w + 1;
      continue;
    }
    if (objects && roll < 0.125 && x1 - x > 8) {
      smallObject(ctx, x + 3.5, base, maxH, rand);
      x += 8;
      continue;
    }
    const w = 2 + rand() * 2.8;
    const h = maxH * (0.62 + rand() * 0.38);
    const color = BINDINGS[Math.floor(rand() * BINDINGS.length)];
    const lean = roll > 0.95 && x1 - x > 8 ? 0.28 : 0;
    ctx.save();
    ctx.translate(x, base);
    if (lean) ctx.rotate(lean);
    ctx.fillStyle = color;
    ctx.fillRect(0, -h, w, h);
    // Light from the left: the right edge of each spine in shadow.
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(w - 0.7, -h, 0.7, h);
    if (rand() < 0.75) {
      ctx.fillStyle = "rgba(226,190,110,0.5)";
      ctx.fillRect(0, -h + 1.2, w, 0.5);
      ctx.fillRect(0, -2, w, 0.5);
      if (h > 8 && rand() < 0.5) ctx.fillRect(0.5, -h * 0.6, w - 1, 0.9); // a label
    }
    ctx.restore();
    x += w + (lean ? 3 : 0.25);
  }
}

/** Something on a shelf among the books: a brass bookend, a small bust, a carriage clock, a jar. */
function smallObject(ctx: CanvasRenderingContext2D, x: number, base: number, maxH: number, rand: () => number) {
  const kind = Math.floor(rand() * 4);
  if (kind === 0) {
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(x - 2, base - maxH * 0.6, 1.5, maxH * 0.6);
    ctx.fillRect(x - 2, base - 1, 4, 1);
  } else if (kind === 1) {
    // A pale plaster bust.
    ctx.fillStyle = "#b8ab94";
    ctx.beginPath();
    ctx.arc(x, base - maxH * 0.62, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 2.4, base - maxH * 0.48, 4.8, maxH * 0.48);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(x + 0.8, base - maxH * 0.48, 1.6, maxH * 0.48);
  } else if (kind === 2) {
    // A carriage clock.
    ctx.fillStyle = BRASS.dark;
    ctx.fillRect(x - 2.5, base - 6, 5, 6);
    ctx.fillStyle = "#d8ccae";
    ctx.beginPath();
    ctx.arc(x, base - 3.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A dark glass jar.
    ctx.fillStyle = "#2a2a34";
    roundRect(ctx, x - 2.2, base - 5.5, 4.4, 5.5, 1.2);
    ctx.fill();
    ctx.fillStyle = "rgba(220,220,240,0.25)";
    ctx.fillRect(x - 1.4, base - 4.8, 0.7, 3.5);
  }
}

// --- Walls ---

/**
 * A bay of the tall bookcases lining a wall, its face towards us: a walnut carcass, a dark recess with `rows`
 * shelves of books, each shelf's shadow falling on the row below.
 */
export function bookcaseBay(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, rows = 3) {
  walnut(ctx, x, y, w, h, seed, false, 0.9);
  const ix = x + 3;
  const iw = w - 6;
  const iy = y + 3;
  const ih = h - 7;
  ctx.fillStyle = "#120905";
  ctx.fillRect(ix, iy, iw, ih);
  const rowH = ih / rows;
  for (let i = 0; i < rows; i++) {
    const base = iy + rowH * (i + 1) - 1.6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy + rowH * i, iw, rowH);
    ctx.clip();
    shelfBooks(ctx, ix + 0.5, ix + iw - 0.5, base, rowH - 3.2, seed * 31 + i * 7);
    // The shelf above throws its shadow down over the tops of the books; the sides of the recess are darker.
    const s = ctx.createLinearGradient(0, iy + rowH * i, 0, iy + rowH * i + rowH * 0.55);
    s.addColorStop(0, "rgba(6,3,2,0.7)");
    s.addColorStop(1, "rgba(6,3,2,0)");
    ctx.fillStyle = s;
    ctx.fillRect(ix, iy + rowH * i, iw, rowH * 0.55);
    for (const [sx, dx] of [
      [ix, 1],
      [ix + iw, -1],
    ] as const) {
      const sg = ctx.createLinearGradient(sx, 0, sx + dx * 4, 0);
      sg.addColorStop(0, "rgba(6,3,2,0.55)");
      sg.addColorStop(1, "rgba(6,3,2,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(Math.min(sx, sx + dx * 4), iy + rowH * i, 4, rowH);
    }
    ctx.restore();
    // The shelf board's lit front edge.
    ctx.fillStyle = WALNUT.edge;
    ctx.fillRect(ix, base, iw, 1.6);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(ix, base + 1.6, iw, 0.6);
  }
}

/** A carved walnut pilaster between bays: fluted shaft, a brass-banded capital and a plinth. */
export function pilaster(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  walnut(ctx, x, y, w, h, seed, false, 1.05);
  ctx.fillStyle = "rgba(10,5,3,0.5)";
  for (let i = 1; i < 3; i++) ctx.fillRect(x + (w * i) / 3 - 0.5, y + 9, 1, h - 16);
  ctx.fillStyle = "rgba(255,220,170,0.08)";
  ctx.fillRect(x + 1, y + 9, 1, h - 16);
  // Capital: a carved block with a brass band.
  walnut(ctx, x - 1.5, y, w + 3, 7, seed + 1, true, 1.15);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x - 1.5, y + 6.5, w + 3, 1.3);
  ctx.fillStyle = "rgba(10,5,3,0.55)";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 3.4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Plinth.
  walnut(ctx, x - 1, y + h - 6, w + 2, 6, seed + 2, true, 0.85);
}

/** The cornice along the top of the bookcases: moulding, dentils, and the brass rail the ladders hang from. */
export function cornice(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#130a06");
  g.addColorStop(0.35, WALNUT.light);
  g.addColorStop(0.6, WALNUT.mid);
  g.addColorStop(1, WALNUT.deep);
  ctx.fillStyle = g;
  ctx.fillRect(x0, y, x1 - x0, h);
  ctx.fillStyle = "rgba(10,5,3,0.55)";
  for (let x = x0 + 2; x < x1; x += 5) ctx.fillRect(x, y + h * 0.62, 2.5, h * 0.3);
  // The ladder rail, on small brass brackets.
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x0, y + h + 2, x1 - x0, 1.6);
  ctx.fillStyle = "rgba(255,236,190,0.35)";
  ctx.fillRect(x0, y + h + 2, x1 - x0, 0.5);
  ctx.fillStyle = BRASS.dark;
  for (let x = x0 + 24; x < x1; x += 64) ctx.fillRect(x, y + h, 1.6, 3.6);
}

/**
 * A rolling library ladder hooked on the rail at (x, top) and standing on the floor at `foot` (its foot pulled
 * `pull` px out from the shelves towards us), with its shadow on the books behind it.
 */
export function libraryLadder(ctx: CanvasRenderingContext2D, x: number, top: number, foot: number, pull = 0, seed = 1) {
  const rand = rng(seed);
  const spreadTop = 5;
  const spreadFoot = 8;
  const rails = (dx: number, dy: number, color: string, wide: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * spreadTop + dx, top + dy);
      ctx.lineTo(x + s * spreadFoot + pull * 0.15 + dx, foot + dy);
      ctx.stroke();
    }
  };
  rails(3, 2, "rgba(0,0,0,0.45)", 2.6);
  rails(0, 0, WALNUT.light, 2);
  ctx.strokeStyle = "rgba(255,220,170,0.18)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x - spreadTop - 0.5, top);
  ctx.lineTo(x - spreadFoot + pull * 0.15 - 0.5, foot);
  ctx.stroke();
  // Rungs, closer together as they go up (the foot is nearer to us).
  ctx.strokeStyle = WALNUT.mid;
  ctx.lineWidth = 1.4;
  const n = 6 + Math.floor(rand() * 2);
  for (let i = 1; i < n; i++) {
    const k = Math.pow(i / n, 0.9);
    const yy = top + (foot - top) * k;
    const sp = spreadTop + (spreadFoot - spreadTop) * k;
    const off = pull * 0.15 * k;
    ctx.beginPath();
    ctx.moveTo(x - sp + off, yy);
    ctx.lineTo(x + sp + off, yy);
    ctx.stroke();
  }
  // Brass hooks on the rail and wheels at the foot.
  ctx.fillStyle = BRASS.light;
  for (const s of [-1, 1]) {
    ctx.fillRect(x + s * spreadTop - 1, top - 2.5, 2, 3);
    ctx.fillStyle = "#140c08";
    ctx.beginPath();
    ctx.arc(x + s * spreadFoot + pull * 0.15, foot + 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BRASS.light;
    ctx.beginPath();
    ctx.arc(x + s * spreadFoot + pull * 0.15, foot + 1, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A brass wall sconce with a warm glass tulip; its light is the room's to add. */
export function sconce(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = BRASS.dark;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 2.6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BRASS.mid;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y + 3);
  ctx.quadraticCurveTo(x + 1, y - 3, x, y - 5);
  ctx.stroke();
  const g = ctx.createLinearGradient(0, y - 11, 0, y - 4);
  g.addColorStop(0, "#f6d494");
  g.addColorStop(1, "#c07a32");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 3.6, y - 11);
  ctx.quadraticCurveTo(x, y - 12.5, x + 3.6, y - 11);
  ctx.lineTo(x + 2, y - 4.5);
  ctx.lineTo(x - 2, y - 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,240,200,0.6)";
  ctx.fillRect(x - 1, y - 10.5, 0.8, 4);
}

/** A carved walnut column with a brass capital, standing tall against the back wall (a corner or a structural pier). */
export function carvedPillar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  contactShadow(ctx, x + w / 2 + 3, y + h, w * 0.9, 4, 0.5);
  walnut(ctx, x, y, w, h, seed, false, 1.1);
  // Fluting and a carved twist of leaves halfway up.
  ctx.fillStyle = "rgba(10,5,3,0.45)";
  for (let i = 1; i < 4; i++) ctx.fillRect(x + (w * i) / 4 - 0.5, y + 12, 1, h - 22);
  const mid = y + h * 0.5;
  ctx.fillStyle = WALNUT.edge;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x + w * (0.2 + i * 0.2), mid, 2.6, 1.4, i % 2 ? 0.5 : -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x - 1, mid - 3.5, w + 2, 1);
  ctx.fillRect(x - 1, mid + 2.5, w + 2, 1);
  // Capital and base: wider, brass-banded.
  walnut(ctx, x - 3, y, w + 6, 9, seed + 3, true, 1.2);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x - 3, y + 8.5, w + 6, 1.5);
  ctx.fillStyle = "rgba(255,236,190,0.35)";
  ctx.fillRect(x - 3, y + 8.5, w + 6, 0.5);
  walnut(ctx, x - 2.5, y + h - 8, w + 5, 8, seed + 4, true, 0.8);
  ctx.fillStyle = BRASS.dark;
  ctx.fillRect(x - 2.5, y + h - 8, w + 5, 1);
}

/** A pier seen from above in a side wall: a square walnut plinth stepping out into the room, a carved rosette on top. */
export function pierTop(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, seed: number) {
  contactShadow(ctx, cx + 3, cy + 4, s * 0.9, s * 0.5, 0.5);
  walnut(ctx, cx - s / 2, cy - s / 2, s, s, seed, true, 1.05);
  ctx.strokeStyle = BRASS.mid;
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - s / 2 + 2.5, cy - s / 2 + 2.5, s - 5, s - 5);
  ctx.fillStyle = WALNUT.edge;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * 2.6, cy + Math.sin(a) * 2.6, 2, 1.1, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = BRASS.light;
  ctx.beginPath();
  ctx.arc(cx, cy, 1.2, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The top of a side wall lined with bookcases, seen from above: walnut, the tops of the books in a row along the
 * room side, a brass edge. `inner` is the x of the room side.
 */
export function sideShelves(ctx: CanvasRenderingContext2D, x: number, w: number, y0: number, y1: number, inner: number, seed: number) {
  walnut(ctx, x, y0, w, y1 - y0, seed, false, 0.8);
  const rand = rng(seed);
  const toRoom = inner > x + w / 2 ? 1 : -1;
  const bx = toRoom > 0 ? x + w - 9 : x + 2;
  ctx.fillStyle = "#0e0704";
  ctx.fillRect(bx, y0, 7, y1 - y0);
  for (let y = y0 + 1; y < y1 - 1; ) {
    const h = 1.6 + rand() * 2.4;
    if (rand() > 0.06) {
      ctx.fillStyle = BINDINGS[Math.floor(rand() * BINDINGS.length)];
      ctx.fillRect(bx + 0.5 + rand() * 1.5, y, 4.5 + rand() * 1.5, h);
    }
    y += h + 0.3;
  }
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(inner - (toRoom > 0 ? 1.2 : 0), y0, 1.2, y1 - y0);
}

/**
 * A doorway through a side wall (`side` -1: the left wall, 1: the right), from y0 to y1 across a wall `depth` px
 * thick: warm light beyond, carved jambs with brass caps, burgundy velvet curtains tied back, a brass threshold.
 */
export function doorway(ctx: CanvasRenderingContext2D, side: -1 | 1, wallX: number, depth: number, y0: number, y1: number, warmth = 1) {
  const outer = wallX + side * depth;
  const lo = Math.min(wallX, outer);
  // Beyond: a lit corridor, brightest far away.
  const g = ctx.createLinearGradient(outer, 0, wallX, 0);
  g.addColorStop(0, `rgba(255,186,104,${0.42 * warmth})`);
  g.addColorStop(0.5, `rgba(120,64,30,${0.5})`);
  g.addColorStop(1, "rgba(20,10,6,0.4)");
  ctx.fillStyle = "#1a0e08";
  ctx.fillRect(lo, y0, depth, y1 - y0);
  ctx.fillStyle = g;
  ctx.fillRect(lo, y0, depth, y1 - y0);
  // Jambs: carved walnut blocks, brass-capped, a step thick into the room.
  for (const [y, into] of [
    [y0 - 7, 1],
    [y1, -1],
  ] as const) {
    walnut(ctx, lo - 2, y, depth + 6, 7, Math.round(y), true, 1.15);
    ctx.fillStyle = BRASS.mid;
    ctx.fillRect(lo - 2, into > 0 ? y + 6 : y, depth + 6, 1.2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(lo - 2, into > 0 ? y + 7.2 : y - 2, depth + 6, 2);
  }
  // Curtains, gathered at each jamb: velvet folds with a gold tassel tie-back.
  for (const [y, s] of [
    [y0, 1],
    [y1, -1],
  ] as const) {
    const cy = y + s * 5;
    const fg = ctx.createLinearGradient(0, y, 0, y + s * 10);
    fg.addColorStop(0, BURGUNDY.dark);
    fg.addColorStop(1, BURGUNDY.mid);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(wallX + side * depth * 0.45, cy, depth * 0.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,2,6,0.6)";
    ctx.lineWidth = 0.7;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(wallX + side * depth * 0.45 + i * 3, cy - 4);
      ctx.lineTo(wallX + side * depth * 0.45 + i * 3.4, cy + 4);
      ctx.stroke();
    }
    ctx.fillStyle = BRASS.light;
    ctx.beginPath();
    ctx.arc(wallX + side * depth * 0.45, cy + s * 2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The brass threshold plate along the wall line.
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(wallX - 1.5, y0, 3, y1 - y0);
  ctx.fillStyle = "rgba(255,236,190,0.4)";
  ctx.fillRect(wallX - 1.5, y0, 0.8, y1 - y0);
}

/** The low walnut balustrade along the front of the room, seen from above: rail, brass cap, posts with knobs. */
export function balustrade(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number, seed: number) {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(x0, y - 4, x1 - x0, 4);
  walnut(ctx, x0, y, x1 - x0, h, seed, true, 0.95);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x0, y + 1, x1 - x0, 1.2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  for (let x = x0 + 6; x < x1; x += 6) ctx.fillRect(x, y + h - 4, 2, 4);
  for (let x = x0 + C; x < x1 - 8; x += C * 2) {
    walnut(ctx, x - 5, y - 2, 10, h + 2, seed + x, true, 1.2);
    ctx.fillStyle = WALNUT.edge;
    ctx.beginPath();
    ctx.arc(x, y + h / 2 - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BRASS.light;
    ctx.beginPath();
    ctx.arc(x - 0.6, y + h / 2 - 1.6, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Furniture (each on one or more blocked tiles; x, y the footprint's top left) ---

/**
 * A freestanding bookcase facing us, `w` px wide on its tile row: a walnut top, three shelves of books, a plinth;
 * `crown` puts something on top (0 nothing, 1 books, 2 a bust, 3 a lamp).
 */
export function freestandingCase(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, dir: Dir, crown = 0, glazed = false) {
  castShadow(ctx, x + w / 2, y + C - 4, w, 16, dir, 9, 0.42);
  contactShadow(ctx, x + w / 2, y + C - 3, w * 0.55, 5, 0.55);
  const top = y - 6;
  const face = y + 4;
  const bottom = y + C - 3;
  // The top seen from above, then the face.
  walnut(ctx, x + 1, top, w - 2, face - top, seed, true, 1.25);
  ctx.fillStyle = "rgba(255,226,180,0.14)";
  ctx.fillRect(x + 1, top, w - 2, 1);
  bookcaseBay(ctx, x + 1, face, w - 2, bottom - face - 4, seed, 3);
  if (glazed) {
    // Glass doors in thin brass frames, a cold sheen across them.
    const gh = bottom - face - 4;
    const doors = Math.max(1, Math.round(w / 30));
    const dw = (w - 2) / doors;
    ctx.fillStyle = "rgba(150,170,200,0.08)";
    ctx.fillRect(x + 1, face, w - 2, gh);
    ctx.strokeStyle = BRASS.mid;
    ctx.lineWidth = 1;
    for (let i = 0; i < doors; i++) ctx.strokeRect(x + 1.5 + i * dw, face + 0.5, dw - 1, gh - 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 1, face, w - 2, gh);
    ctx.clip();
    ctx.strokeStyle = "rgba(230,236,255,0.13)";
    ctx.lineWidth = 3;
    for (let k = -1; k < doors + 1; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * dw + 4, face + gh);
      ctx.lineTo(x + k * dw + 16, face);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = BRASS.light;
    for (let i = 0; i < doors; i++) ctx.fillRect(x + 1 + (i + 1) * dw - (i % 2 ? dw - 3 : 3), face + gh / 2 - 1.5, 1, 3);
  }
  walnut(ctx, x, bottom - 4, w, 4, seed + 9, true, 0.75);
  ctx.fillStyle = BRASS.dark;
  ctx.fillRect(x + 1, face, w - 2, 0.8);
  const cx = x + w / 2;
  if (crown === 1) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = BINDINGS[(seed + i * 3) % BINDINGS.length];
      ctx.fillRect(cx - 9 + i * 0.8, top + 1 - i * 2, 18 - i * 2, 2);
    }
  } else if (crown === 2) {
    ctx.fillStyle = "#b5a88f";
    ctx.beginPath();
    ctx.arc(cx, top - 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 4, top - 0.5, 8, 3);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.arc(cx + 1.2, top - 2.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (crown === 3) brassLamp(ctx, cx, top + 2, 0.8);
}

/**
 * A brass reading lamp: a weighted base, a stem and a brass dome shade, lit underneath. The light pool is the
 * room's (lights()); `k` scales it.
 */
export function brassLamp(ctx: CanvasRenderingContext2D, x: number, y: number, k = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  contactShadow(ctx, 0, 1, 7, 2.5, 0.5);
  ctx.fillStyle = BRASS.dark;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(-0.8, -12, 1.6, 12);
  const g = ctx.createLinearGradient(-7, 0, 7, 0);
  g.addColorStop(0, BRASS.dark);
  g.addColorStop(0.4, BRASS.light);
  g.addColorStop(1, BRASS.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-7, -11);
  ctx.quadraticCurveTo(0, -20, 7, -11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd896";
  ctx.beginPath();
  ctx.ellipse(0, -11, 6.4, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A walnut reading table seen from above (and its front edge): what's on it is the caller's. */
export function readingTable(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, dir: Dir) {
  castShadow(ctx, x + w / 2, y + h / 2 + 4, w, h, dir, 9, 0.4);
  contactShadow(ctx, x + w / 2, y + h - 1, w * 0.5, 4, 0.5);
  ctx.fillStyle = WALNUT.deep;
  for (const lx of [x + 3, x + w - 6]) ctx.fillRect(lx, y + h - 2, 3, 6);
  walnut(ctx, x + 1, y + h - 5, w - 2, 5, seed + 5, true, 0.7);
  ctx.save();
  roundRect(ctx, x, y, w, h - 4, 3);
  ctx.clip();
  walnut(ctx, x, y, w, h - 1, seed, true, 1.2);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,226,180,0.18)";
  ctx.lineWidth = 0.8;
  roundRect(ctx, x + 2, y + 2, w - 4, h - 8, 2);
  ctx.stroke();
}

/** A leather chair seen from above, pushed back at an angle: seat, rolled back, brass studs. */
export function leatherChair(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, seed: number, size = 15) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  contactShadow(ctx, 2, 3, size * 0.8, size * 0.5, 0.45);
  ctx.fillStyle = WALNUT.deep;
  for (const [lx, ly] of [[-1, 1], [1, 1]]) ctx.fillRect(lx * (size / 2 - 2) - 1, ly * (size / 2) - 1, 2, 3);
  ctx.fillStyle = "#2a0810";
  roundRect(ctx, -size / 2, -size / 2 + 2, size, size - 2, 3);
  ctx.fill();
  const g = ctx.createRadialGradient(-2, 1, 1, 0, 2, size * 0.6);
  g.addColorStop(0, "#8a2a36");
  g.addColorStop(1, "#40101a");
  ctx.fillStyle = g;
  roundRect(ctx, -size / 2 + 2, -size / 2 + 5, size - 4, size - 7, 2.5);
  ctx.fill();
  // The back: a carved walnut rail with a leather pad.
  walnut(ctx, -size / 2 - 1, -size / 2, size + 2, 5, 9, true, 1.1);
  ctx.fillStyle = "#4a1420";
  ctx.fillRect(-size / 2 + 2, -size / 2 + 1.2, size - 4, 2.4);
  ctx.fillStyle = BRASS.light;
  for (let i = 0; i < 5; i++) ctx.fillRect(-size / 2 + 1.5 + i * ((size - 3) / 4) - 0.4, -size / 2 + 4.3, 0.8, 0.8);
  void seed;
  ctx.restore();
}

/** A wingback armchair in burgundy leather, turned a little, a book left open face down on the seat. */
export function wingback(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, dir: Dir) {
  castShadow(ctx, x, y + 6, 34, 30, dir, 8, 0.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  contactShadow(ctx, 2, 10, 20, 8, 0.5);
  ctx.fillStyle = BURGUNDY.deep;
  roundRect(ctx, -16, -14, 32, 30, 6);
  ctx.fill();
  // Wings and arms.
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(s * 16, 0, s * 9, 0);
    g.addColorStop(0, BURGUNDY.dark);
    g.addColorStop(1, BURGUNDY.mid);
    ctx.fillStyle = g;
    roundRect(ctx, s > 0 ? 9 : -16, -12, 7, 27, 3.5);
    ctx.fill();
  }
  const back = ctx.createLinearGradient(0, -14, 0, -5);
  back.addColorStop(0, BURGUNDY.mid);
  back.addColorStop(1, BURGUNDY.dark);
  ctx.fillStyle = back;
  roundRect(ctx, -12, -14, 24, 9, 4);
  ctx.fill();
  const seat = ctx.createRadialGradient(-2, 2, 1, 0, 4, 12);
  seat.addColorStop(0, "#b04a56");
  seat.addColorStop(1, BURGUNDY.dark);
  ctx.fillStyle = seat;
  roundRect(ctx, -9, -5, 18, 18, 3);
  ctx.fill();
  ctx.fillStyle = BRASS.light;
  for (let i = 0; i < 9; i++) ctx.fillRect(-11 + i * 2.75, -5.6, 0.8, 0.8);
  // The book, face down, spine up.
  ctx.save();
  ctx.translate(1, 4);
  ctx.rotate(0.35);
  ctx.fillStyle = "#23304a";
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(0, -4.5);
  ctx.lineTo(7, -3);
  ctx.lineTo(7, 3);
  ctx.lineTo(0, 1.5);
  ctx.lineTo(-7, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(226,190,110,0.6)";
  ctx.fillRect(-0.4, -4.4, 0.8, 5.8);
  ctx.restore();
  ctx.restore();
}

/** A library globe on a three-legged walnut stand, its brass meridian ring and sepia seas. */
export function globe(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, seed: number) {
  castShadow(ctx, x, y + 10, 26, 18, dir, 9, 0.4);
  contactShadow(ctx, x, y + 14, 14, 4, 0.5);
  ctx.strokeStyle = WALNUT.mid;
  ctx.lineWidth = 2;
  for (const a of [-0.6, 0, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x + Math.sin(a) * 12, y + 15);
    ctx.stroke();
  }
  const r = 11;
  const cy = y - 4;
  const g = ctx.createRadialGradient(x - 4, cy - 4, 1, x, cy, r);
  g.addColorStop(0, "#d8c08a");
  g.addColorStop(0.6, "#9a7a48");
  g.addColorStop(1, "#4a3418");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Continents, faded.
  const rand = rng(seed);
  ctx.fillStyle = "rgba(70,52,26,0.55)";
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x - 8 + rand() * 16, cy - 7 + rand() * 14, 2 + rand() * 4, 1.5 + rand() * 3, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = BRASS.mid;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, cy, r + 2, r + 2, 0.35, -Math.PI * 0.85, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,240,210,0.35)";
  ctx.beginPath();
  ctx.arc(x - 4, cy - 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The card catalogue: a long walnut cabinet of small drawers, each with a brass pull and label plate; a couple
 * pulled out, as if someone was just looking something up.
 */
export function cardCatalogue(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, dir: Dir, open: number[] = []) {
  castShadow(ctx, x + w / 2, y + C - 4, w, 14, dir, 8, 0.4);
  contactShadow(ctx, x + w / 2, y + C - 3, w * 0.52, 5, 0.55);
  const top = y - 2;
  const face = y + 7;
  const bottom = y + C - 4;
  walnut(ctx, x, top, w, face - top, seed, true, 1.25);
  ctx.fillStyle = "rgba(255,226,180,0.15)";
  ctx.fillRect(x, top, w, 1);
  walnut(ctx, x, face, w, bottom - face, seed + 1, false, 0.95);
  const cols = Math.round(w / 12);
  const rows = 4;
  const dw = (w - 4) / cols;
  const dh = (bottom - face - 6) / rows;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const dx = x + 2 + c * dw;
      const dy = face + 2 + r * dh;
      const isOpen = open.includes(r * cols + c);
      ctx.fillStyle = "rgba(8,4,2,0.55)";
      ctx.fillRect(dx, dy, dw - 0.8, dh - 0.8);
      ctx.fillStyle = isOpen ? "#0c0603" : WALNUT.mid;
      ctx.fillRect(dx + 0.4, dy + 0.4, dw - 1.6, dh - 1.6);
      if (isOpen) {
        // Pulled out towards us: its sides, and the cards standing in it.
        ctx.fillStyle = WALNUT.light;
        ctx.fillRect(dx - 0.6, dy + dh - 1.5, dw + 0.4, 5);
        ctx.fillStyle = "#d9cdb0";
        for (let k = 0; k < 4; k++) ctx.fillRect(dx + 1 + k * ((dw - 3) / 4), dy + dh - 3.5, 1.4, 3);
      } else {
        ctx.fillStyle = BRASS.light;
        ctx.fillRect(dx + dw / 2 - 2, dy + 1.4, 4, 1.4);
        ctx.fillStyle = BRASS.mid;
        ctx.fillRect(dx + dw / 2 - 1.5, dy + dh - 3.4, 3, 1);
      }
    }
  walnut(ctx, x - 1, bottom - 1, w + 2, 4, seed + 2, true, 0.75);
}

/** The librarian's desk: a walnut desk with a burgundy leather writing inset, its chair behind, towards the wall. */
export function librarianDesk(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, dir: Dir) {
  leatherChair(ctx, x + w * 0.62, y + 6, Math.PI + 0.25, seed, 16);
  castShadow(ctx, x + w / 2, y + C * 0.62, w, 26, dir, 9, 0.42);
  const top = y + 10;
  const h = C * 0.62;
  ctx.fillStyle = WALNUT.deep;
  ctx.fillRect(x, top + 4, w, h);
  walnut(ctx, x, top, w, h, seed, true, 1.15);
  ctx.fillStyle = BURGUNDY.dark;
  ctx.fillRect(x + 6, top + 4, w - 12, h - 9);
  ctx.strokeStyle = "rgba(226,190,110,0.55)";
  ctx.lineWidth = 0.6;
  ctx.strokeRect(x + 7.5, top + 5.5, w - 15, h - 12);
  // The front panel and its drawers.
  walnut(ctx, x, top + h, w, 7, seed + 1, true, 0.8);
  ctx.fillStyle = BRASS.mid;
  for (const k of [0.25, 0.75]) ctx.fillRect(x + w * k - 2, top + h + 3, 4, 1);
}

/** A walnut lectern with a great folio open on it, an illuminated capital and a ribbon marker. */
export function lectern(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir) {
  castShadow(ctx, x, y + 12, 30, 22, dir, 9, 0.42);
  contactShadow(ctx, x, y + 16, 12, 4, 0.55);
  walnut(ctx, x - 3, y + 2, 6, 14, 51, false, 0.9);
  walnut(ctx, x - 8, y + 14, 16, 3, 52, true, 0.8);
  // The slanted desk, its lower lip towards us.
  ctx.fillStyle = WALNUT.deep;
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 10);
  ctx.lineTo(x + 17, y - 10);
  ctx.lineTo(x + 19, y + 5);
  ctx.lineTo(x - 19, y + 5);
  ctx.closePath();
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = s < 0 ? "#e2d6b8" : "#d4c7a6";
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.quadraticCurveTo(x + s * 8, y - 11, x + s * 16, y - 9);
    ctx.lineTo(x + s * 17.5, y + 3);
    ctx.quadraticCurveTo(x + s * 8, y + 1.5, x, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(60,40,30,0.4)";
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 6; i++) {
      const yy = y - 6 + i * 1.6;
      ctx.beginPath();
      ctx.moveTo(x + s * 3, yy);
      ctx.lineTo(x + s * 14, yy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#8a1e28";
  ctx.fillRect(x - 13, y - 7, 3.4, 3.4);
  ctx.fillStyle = BRASS.light;
  ctx.fillRect(x - 12.4, y - 6.4, 1, 1);
  ctx.fillStyle = BURGUNDY.light;
  ctx.fillRect(x - 0.5, y + 2, 1, 6);
  ctx.fillStyle = WALNUT.edge;
  ctx.fillRect(x - 19, y + 4, 38, 1.5);
}

/** A two-tier book trolley with a brass handle, half loaded with returns. */
export function bookCart(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, dir: Dir) {
  castShadow(ctx, x, y + 10, 32, 18, dir, 8, 0.4);
  contactShadow(ctx, x, y + 15, 16, 4, 0.55);
  const w = 32;
  ctx.fillStyle = "#140a06";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + s * (w / 2 - 3), y + 15, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  walnut(ctx, x - w / 2, y + 8, w, 4, seed, true, 0.85);
  shelfBooks(ctx, x - w / 2 + 2, x + w / 2 - 2, y + 8, 8, seed + 3, false);
  walnut(ctx, x - w / 2, y - 3, w, 4, seed + 1, true, 1.1);
  shelfBooks(ctx, x - w / 2 + 2, x + w / 2 - 10, y - 3, 9, seed + 5, false);
  ctx.fillStyle = WALNUT.mid;
  ctx.fillRect(x - w / 2, y - 6, 2, 21);
  ctx.fillRect(x + w / 2 - 2, y - 6, 2, 21);
  ctx.strokeStyle = BRASS.light;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 1, y - 6);
  ctx.quadraticCurveTo(x + w / 2 + 6, y - 9, x + w / 2 + 5, y - 2);
  ctx.stroke();
}

/** A cup of tea on its saucer (its steam is the room's emitter). */
export function teacup(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#e4dccb";
  ctx.beginPath();
  ctx.ellipse(x, y, 4.6, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2ecdd";
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 3, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6a3a18";
  ctx.beginPath();
  ctx.ellipse(x, y - 1.1, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e4dccb";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x + 3.6, y - 1, 1.2, -1.2, 1.2);
  ctx.stroke();
}

/** Open book lying on a table or a desk (dry: crisp cream pages and lines of print). */
export function readingBook(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, size = 14, cover = "#5e1a22") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = cover;
  roundRect(ctx, -size * 0.62, -size * 0.38, size * 1.24, size * 0.76, 1.5);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = s < 0 ? "#e8dec4" : "#dcd0b2";
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.32);
    ctx.quadraticCurveTo(s * size * 0.3, -size * 0.4, s * size * 0.57, -size * 0.32);
    ctx.lineTo(s * size * 0.57, size * 0.32);
    ctx.quadraticCurveTo(s * size * 0.3, size * 0.25, 0, size * 0.32);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(50,36,30,0.4)";
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 5; i++) {
    const yy = -size * 0.2 + i * size * 0.1;
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, yy);
    ctx.lineTo(-size * 0.08, yy);
    ctx.moveTo(size * 0.08, yy);
    ctx.lineTo(size * 0.5, yy);
    ctx.stroke();
  }
  ctx.restore();
}

/** A dry stack of books on a table (smaller than the floor stacks): `n` books, the base centre at (x, y). */
export function tableStack(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, n = 3) {
  const rand = rng(seed);
  let top = y;
  for (let i = 0; i < n; i++) {
    const w = 13 + rand() * 5;
    const d = 2 + rand() * 1.2;
    ctx.save();
    ctx.translate(x + (rand() - 0.5) * 3, top);
    ctx.rotate((rand() - 0.5) * 0.25);
    ctx.fillStyle = BINDINGS[Math.floor(rand() * BINDINGS.length)];
    ctx.fillRect(-w / 2, -d, w, d);
    ctx.fillStyle = "rgba(226,190,110,0.45)";
    ctx.fillRect(-w / 2 + 2, -d, 0.7, d);
    ctx.restore();
    top -= d;
  }
}

// --- The runner: one embroidered carpet along the route, with corner pieces where it turns. ---

type Pt = { x: number; y: number };

/** The route's centre line, run back through the entrance into the wall and on to the far edge of its end tile. */
export function routeLine(world: World, frame: Frame): Pt[] | null {
  const pts = world.points.map((q) => ({ x: q.x, y: q.y }));
  if (pts.length < 2) return null;
  const dir = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  const d0 = dir(pts[1], pts[0]);
  const back = C * 0.5 + frame.l;
  pts[0] = { x: pts[0].x + d0.x * back, y: pts[0].y + d0.y * back };
  const n = pts.length;
  const d1 = dir(pts[n - 2], pts[n - 1]);
  pts[n - 1] = { x: pts[n - 1].x + (d1.x * C) / 2, y: pts[n - 1].y + (d1.y * C) / 2 };
  return pts;
}

/** The line offset sideways by `off` px, with mitred corners (routes turn at right angles). */
export function offsetLine(pts: Pt[], off: number): Pt[] {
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

/**
 * The runner along the route: each straight run filled with `material` (one tile across, tiling along the run),
 * square corner pieces where it turns (`corner`, or an embroidered medallion in code), a gold edging unbroken from
 * the entrance to the door, and a tasselled fringe at the far end. The player's carpet colour dyes it.
 */
export function drawRunner(
  ctx: CanvasRenderingContext2D,
  world: World,
  frame: Frame,
  material: CanvasImageSource | null,
  corner: CanvasImageSource | null,
): boolean {
  const pts = routeLine(world, frame);
  if (!pts) return false;
  const L = offsetLine(pts, C / 2);
  const R = offsetLine(pts, -C / 2);
  const full = () => ctx.fillRect(-frame.l - C * 2, -frame.t, world.w + frame.l + frame.r + C * 4, world.h + frame.t + frame.b);
  const outline = () => {
    ctx.beginPath();
    L.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i].x, R[i].y);
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2.5;
  ctx.fillStyle = BURGUNDY.deep;
  outline();
  ctx.fill();
  ctx.restore();
  const pattern = material ? ctx.createPattern(material, "repeat") : null;
  const mh = material instanceof HTMLImageElement ? material.naturalHeight : material instanceof HTMLCanvasElement ? material.height : 0;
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
    if (pattern && mh) {
      pattern.setTransform(new DOMMatrix().translate(a.x, a.y).rotate((along * 180) / Math.PI).translate(0, -C / 2).scale(C / mh));
      ctx.fillStyle = pattern;
    } else ctx.fillStyle = BURGUNDY.mid;
    full();
    ctx.restore();
  }
  // Corner pieces: a square where the runner turns, sewn over the mitre.
  for (let i = 1; i < pts.length - 1; i++) {
    const q = world.points[i];
    if (corner) ctx.drawImage(corner, q.x - C / 2, q.y - C / 2, C, C);
    else cornerMedallion(ctx, q.x, q.y);
  }
  const chosen = world.hud.cosmetics?.carpet ?? "crimson";
  const dye = CARPET_DYE[chosen];
  if (dye) {
    ctx.save();
    outline();
    ctx.clip();
    ctx.globalCompositeOperation = chosen === "black" ? "color" : "hue";
    ctx.fillStyle = dye;
    full();
    if (chosen === "black") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(90,90,100,1)";
      full();
    }
    ctx.restore();
  }
  ctx.lineJoin = "miter";
  ctx.strokeStyle = "rgba(230,195,106,0.9)";
  ctx.lineWidth = 2;
  strokeLine(ctx, offsetLine(pts, C / 2 - 1.5));
  strokeLine(ctx, offsetLine(pts, -C / 2 + 1.5));
  // The fringe at the far end: cream tassels hanging over the last edge.
  const n = pts.length;
  const end = pts[n - 1];
  const prev = pts[n - 2];
  const ux = Math.sign(end.x - prev.x);
  const uy = Math.sign(end.y - prev.y);
  ctx.strokeStyle = "rgba(226,206,160,0.75)";
  ctx.lineWidth = 0.8;
  for (let k = -C / 2 + 4; k <= C / 2 - 4; k += 2.6) {
    const bx = end.x + (uy ? k : 0);
    const by = end.y + (ux ? k : 0);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + ux * 4, by + uy * 4);
    ctx.stroke();
  }
  return true;
}

/** The corner piece in code: a deep burgundy square, a gold-stitched border and an eight-petalled rosette. */
function cornerMedallion(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const s = C / 2;
  ctx.fillStyle = BURGUNDY.dark;
  ctx.fillRect(x - s, y - s, C, C);
  ctx.strokeStyle = "rgba(214,170,92,0.85)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - s + 4.5, y - s + 4.5, C - 9, C - 9);
  ctx.strokeStyle = "rgba(214,170,92,0.45)";
  ctx.strokeRect(x - s + 7.5, y - s + 7.5, C - 15, C - 15);
  // Corner sprigs.
  ctx.fillStyle = "rgba(226,186,104,0.8)";
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    ctx.beginPath();
    ctx.arc(x + dx * (s - 7.5), y + dy * (s - 7.5), 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The rosette.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.fillStyle = k % 2 ? "rgba(196,146,78,0.75)" : "rgba(226,186,104,0.85)";
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4.2, 1.8, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = BURGUNDY.mid;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(226,186,104,0.9)";
  ctx.beginPath();
  ctx.arc(x, y, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The grand runner's material in code, painted once: a deep crimson field with a small gold diaper of quatrefoils,
 * burgundy borders embroidered with a running Greek key in gold, inside the gold edging. One tile across by four
 * along, drawn at 2×. `key` names the texture (a room can paint its own colourway).
 */
export function embroideredRunnerMaterial(key = "lib:runner", field = "#6c1620"): HTMLCanvasElement | null {
  const Ln = 4 * C;
  return texture(key, Ln * 2, C * 2, (g) => {
    g.scale(2, 2);
    const rand = rng(1618);
    g.fillStyle = field;
    g.fillRect(0, 0, Ln, C);
    for (let i = 0; i < 1500; i++) {
      const x = rand() * Ln;
      const y = rand() * C;
      g.fillStyle = rand() < 0.65 ? `rgba(28,2,8,${(0.08 + rand() * 0.14).toFixed(3)})` : `rgba(200,90,100,${(0.04 + rand() * 0.08).toFixed(3)})`;
      for (const dx of [0, -Ln]) g.fillRect(x + dx, y, 1.5 + rand() * 2.5, 0.8);
    }
    // A faint sheen down the middle: velvet pile catching the light.
    const sheen = g.createLinearGradient(0, 0, 0, C);
    sheen.addColorStop(0.25, "rgba(255,170,160,0)");
    sheen.addColorStop(0.5, "rgba(255,170,160,0.06)");
    sheen.addColorStop(0.75, "rgba(255,170,160,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, Ln, C);
    // The diaper: small quatrefoils on a diamond lattice.
    for (let x = C / 4; x < Ln; x += C / 2)
      for (const [yy, off] of [
        [C * 0.38, 0],
        [C * 0.62, C / 4],
      ] as const) {
        const cx = (x + off) % Ln;
        g.fillStyle = "rgba(208,160,84,0.36)";
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + Math.PI / 4;
          g.beginPath();
          g.arc(cx + Math.cos(a) * 1.8, yy + Math.sin(a) * 1.8, 1.2, 0, Math.PI * 2);
          g.fill();
        }
      }
    // Borders: a burgundy band each side with a gold Greek key running along it.
    for (const top of [5, C - 13]) {
      g.fillStyle = "#3e0a12";
      g.fillRect(0, top, Ln, 8);
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(0, top + 7.3, Ln, 0.7);
      g.strokeStyle = "rgba(214,170,92,0.82)";
      g.lineWidth = 0.8;
      g.beginPath();
      for (let x = 0; x < Ln; x += 8) {
        // One unit of the key: up, across, down, back, down, across.
        g.moveTo(x, top + 6);
        g.lineTo(x, top + 2);
        g.lineTo(x + 5, top + 2);
        g.lineTo(x + 5, top + 5);
        g.lineTo(x + 2.5, top + 5);
        g.lineTo(x + 2.5, top + 3.6);
        g.moveTo(x + 5, top + 6);
        g.lineTo(x + 8, top + 6);
      }
      g.stroke();
    }
    // A fine gold line inside each border.
    g.fillStyle = "rgba(214,170,92,0.4)";
    g.fillRect(0, 14, Ln, 0.6);
    g.fillRect(0, C - 14.6, Ln, 0.6);
  });
}

/**
 * A quiet walnut parquet, painted once: basket-weave squares of three narrow blocks, each block its own tone and
 * grain, so the floor reads as wood without drawing the eye. `size` px square, drawn at 2×.
 */
export function parquetMaterial(key = "lib:parquet", size = 192): HTMLCanvasElement | null {
  return texture(key, size * 2, size * 2, (g) => {
    g.scale(2, 2);
    const rand = rng(77);
    const sq = 32;
    for (let y = 0; y < size; y += sq)
      for (let x = 0; x < size; x += sq) {
        const across = ((x + y) / sq) % 2 === 0;
        for (let k = 0; k < 3; k++) {
          const t = 0.9 + rand() * 0.12 + (across ? 0.02 : -0.02);
          const q = sq / 3;
          const bx = across ? x : x + k * q;
          const by = across ? y + k * q : y;
          const bw = across ? sq : q;
          const bh = across ? q : sq;
          const grad = across ? g.createLinearGradient(0, by, 0, by + bh) : g.createLinearGradient(bx, 0, bx + bw, 0);
          grad.addColorStop(0, mix("#3a2216", t));
          grad.addColorStop(1, mix("#2a170e", t));
          g.fillStyle = grad;
          g.fillRect(bx, by, bw, bh);
          g.strokeStyle = "rgba(12,6,3,0.22)";
          g.lineWidth = 0.4;
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            if (across) {
              const yy = by + 1 + rand() * (bh - 2);
              g.moveTo(bx, yy);
              g.lineTo(bx + bw, yy + (rand() - 0.5));
            } else {
              const xx = bx + 1 + rand() * (bw - 2);
              g.moveTo(xx, by);
              g.lineTo(xx + (rand() - 0.5), by + bh);
            }
            g.stroke();
          }
          g.fillStyle = "rgba(8,4,2,0.3)";
          g.fillRect(bx, by + bh - 0.5, bw, 0.5);
          g.fillRect(bx + bw - 0.5, by, 0.5, bh);
        }
      }
  });
}

// --- Grand-hall pieces: a herringbone floor, a carpet let into it, deep bookcase walls, lit doorways, rugs, pools. ---

/**
 * A whole floor of walnut herringbone, `w` x `h` px, painted once at 1.5x: every block its own tone, with broad
 * drifts of lighter and darker timber running through it, so nothing repeats across a room. Blocks are laid at 45°.
 */
export function herringboneFloor(key = "lib:herringbone", w = 768, h = 480): HTMLCanvasElement | null {
  const S = 1.5;
  return texture(key, w * S, h * S, (g) => {
    g.scale(S, S);
    g.fillStyle = "#1c100a";
    g.fillRect(0, 0, w, h);
    const rand = rng(1893);
    const W = 9;
    const L = 36;
    const k = Math.SQRT1_2;
    const reach = (w + h) * k;
    // Broad, slow drifts of tone, so one part of the hall is never quite the colour of the next.
    const drift = (x: number, y: number) => Math.sin(x * 0.011 + 1.3) * Math.sin(y * 0.017 + 0.4) * 0.07 + Math.sin(x * 0.031 - y * 0.023) * 0.035;
    g.transform(k, k, -k, k, h * 0.5, -h * 0.5);
    // Sorted into a few tones and filled a tone at a time: thousands of blocks, a couple of dozen fills.
    const TONES = 14;
    const tones: number[][] = Array.from({ length: TONES }, () => []);
    const grain: number[] = [];
    const edge: number[] = [];
    const block = (u: number, v: number, bw: number, bh: number, lit: number) => {
      const mu = u + bw / 2;
      const mv = v + bh / 2;
      const x = (mu - mv) * k + h * 0.5;
      const y = (mu + mv) * k - h * 0.5;
      if (x < -16 || y < -16 || x > w + 16 || y > h + 16) return;
      const odd = rand();
      const t = lit + drift(x, y) + (rand() - 0.5) * 0.11 + (odd < 0.05 ? -0.09 : odd > 0.96 ? 0.08 : 0);
      tones[Math.max(0, Math.min(TONES - 1, Math.round((t - 0.72) / 0.034)))].push(u, v, bw - 0.55, bh - 0.55);
      // One streak of grain, and light along the block's upper edge.
      if (bw > bh) {
        grain.push(u + rand() * 6, v + 2 + rand() * 5, bw * (0.5 + rand() * 0.3), 0.6);
        edge.push(u, v, bw - 0.55, 0.7);
      } else {
        grain.push(u + 2 + rand() * 5, v + rand() * 6, 0.6, bh * (0.5 + rand() * 0.3));
        edge.push(u, v, 0.7, bh - 0.55);
      }
    };
    for (let t = -Math.ceil(reach / W); t < (reach * 2) / W; t++)
      for (let n = -Math.ceil(reach / L); n < reach / L + 1; n++) {
        const u = t * W + n * 2 * L;
        block(u, t * W, L, W, 0.98);
        block(u + L, (t + 1) * W - L, W, L, 0.9);
      }
    const fill = (color: string, r: number[]) => {
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < r.length; i += 4) g.rect(r[i], r[i + 1], r[i + 2], r[i + 3]);
      g.fill();
    };
    tones.forEach((r, i) => {
      const t = 0.72 + i * 0.034;
      fill(`rgb(${Math.round(56 * t)},${Math.round(36 * t)},${Math.round(25 * t)})`, r);
    });
    fill("rgba(14,7,3,0.2)", grain);
    fill("rgba(255,214,160,0.04)", edge);
  });
}

/** The floor's border: a wide plank strake inside the walls between fine brass lines, mitred, a brass star at each corner. */
export function floorBorder(ctx: CanvasRenderingContext2D, w: number, h: number, band = 13, seed = 7) {
  const at = 4;
  walnut(ctx, at, at, w - at * 2, band, seed, true, 0.8);
  walnut(ctx, at, h - at - band, w - at * 2, band, seed + 1, true, 0.8);
  walnut(ctx, at, at + band, band, h - (at + band) * 2, seed + 2, false, 0.8);
  walnut(ctx, w - at - band, at + band, band, h - (at + band) * 2, seed + 3, false, 0.8);
  ctx.strokeStyle = "rgba(10,5,2,0.55)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let x = 74; x < w - 20; x += 70) {
    ctx.moveTo(x, at);
    ctx.lineTo(x, at + band);
    ctx.moveTo(x - 22, h - at - band);
    ctx.lineTo(x - 22, h - at);
  }
  for (let y = 62; y < h - 20; y += 70) {
    ctx.moveTo(at, y);
    ctx.lineTo(at + band, y);
    ctx.moveTo(w - at - band, y + 18);
    ctx.lineTo(w - at, y + 18);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(190,146,72,0.42)";
  ctx.lineWidth = 0.9;
  ctx.strokeRect(at, at, w - at * 2, h - at * 2);
  ctx.strokeRect(at + band, at + band, w - (at + band) * 2, h - (at + band) * 2);
  for (const x of [at + band / 2, w - at - band / 2])
    for (const y of [at + band / 2, h - at - band / 2]) {
      ctx.fillStyle = WALNUT.deep;
      ctx.fillRect(x - band / 2, y - band / 2, band, band);
      star(ctx, x, y, band * 0.42, "rgba(196,152,78,0.6)");
    }
}

/** A small eight-pointed inlaid star. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const q = i % 2 ? r * 0.4 : i % 4 ? r * 0.72 : r;
    if (i) ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else ctx.moveTo(x + q, y);
  }
  ctx.fill();
}

/**
 * Lets a runner into the floor instead of on it: call after drawRunner. A walnut kerb with a fine brass line runs
 * round it just outside its edge, and the kerb's shadow falls on the pile inside the gold edging, deeper on the side
 * nearer the back wall. The gold edge itself is left as it is: it shows the route.
 */
export function insetRunner(ctx: CanvasRenderingContext2D, world: World, frame: Frame) {
  const pts = routeLine(world, frame);
  if (!pts) return;
  const end = pts.length - 1;
  ctx.save();
  ctx.lineJoin = "miter";
  for (const side of [1, -1]) {
    const line = (off: number) => offsetLine(pts, side * (C / 2 + off));
    ctx.strokeStyle = "#1a0e08";
    ctx.lineWidth = 5.6;
    strokeLine(ctx, line(2.8));
    ctx.strokeStyle = WALNUT.mid;
    ctx.lineWidth = 3.6;
    strokeLine(ctx, line(2.6));
    ctx.strokeStyle = "rgba(150,98,58,0.55)";
    ctx.lineWidth = 0.7;
    strokeLine(ctx, line(4));
    // The kerb's shadow on the carpet: two soft passes, only where the kerb stands above and to the left of it.
    const inner = offsetLine(pts, side * (C / 2 - 4));
    for (let i = 0; i < end; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const across = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
      const shady = across ? inner[i].y < a.y : inner[i].x < a.x;
      ctx.strokeStyle = `rgba(16,2,6,${shady ? 0.3 : 0.12})`;
      for (const wide of shady ? [2, 5] : [2]) {
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(inner[i].x, inner[i].y);
        ctx.lineTo(inner[i + 1].x, inner[i + 1].y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** A quiet corner piece for the runner (drawRunner's `corner`): the crimson field, a mitred gold line, one small lozenge. */
export function plainRunnerCorner(key = "lib:runner-corner", field = "#6c1620"): HTMLCanvasElement | null {
  return texture(key, C * 2, C * 2, (g) => {
    g.scale(2, 2);
    g.fillStyle = "#3e0a12";
    g.fillRect(0, 0, C, C);
    g.fillStyle = field;
    g.fillRect(13, 13, C - 26, C - 26);
    const rand = rng(77);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rand() < 0.6 ? "rgba(28,2,8,0.14)" : "rgba(200,90,100,0.07)";
      g.fillRect(rand() * C, rand() * C, 1.5 + rand() * 2, 0.8);
    }
    g.strokeStyle = "rgba(214,170,92,0.6)";
    g.lineWidth = 0.8;
    g.strokeRect(6.5, 6.5, C - 13, C - 13);
    g.strokeStyle = "rgba(214,170,92,0.4)";
    g.strokeRect(13, 13, C - 26, C - 26);
    star(g, C / 2, C / 2, 7, "rgba(214,170,92,0.62)");
  });
}

/**
 * A deep bay of a two-storey bookcase wall, its face towards us: an arched head, `rows` shelves set well back between
 * splayed cheeks that catch the light on one side, and a panelled cupboard below. `lit` (0 to 1) warms the books.
 */
export function deepBay(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, rows = 3, lit = 0) {
  const base = Math.max(7, Math.round(h * 0.2));
  const oh = h - base;
  walnut(ctx, x, y, w, h, seed, false, 0.72);
  const ix = x + 5;
  const iw = w - 10;
  const rise = 6;
  const opening = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(ix - grow, y + oh);
    ctx.lineTo(ix - grow, y + 3 + rise - grow);
    ctx.quadraticCurveTo(ix + iw / 2, y + 3 - rise * 0.6 - grow, ix + iw + grow, y + 3 + rise - grow);
    ctx.lineTo(ix + iw + grow, y + oh);
    ctx.closePath();
  };
  // The cheeks: the wall's thickness, dark on the left, catching the lamps on the right.
  ctx.save();
  opening(3);
  ctx.clip();
  const cheek = ctx.createLinearGradient(ix - 3, 0, ix + iw + 3, 0);
  cheek.addColorStop(0, "#0b0503");
  cheek.addColorStop(0.5, "#0b0503");
  cheek.addColorStop(1, "#5a3822");
  ctx.fillStyle = cheek;
  ctx.fillRect(x, y, w, oh);
  ctx.restore();
  ctx.save();
  opening(0);
  ctx.clip();
  ctx.fillStyle = "#0c0604";
  ctx.fillRect(ix, y, iw, oh);
  const rowH = (oh - 4) / rows;
  for (let i = 0; i < rows; i++) {
    const foot = y + 4 + rowH * (i + 1) - 1.4;
    shelfBooks(ctx, ix + 0.5, ix + iw - 0.5, foot, rowH - 2.8, seed * 31 + i * 7, i > 0);
    ctx.fillStyle = WALNUT.light;
    ctx.fillRect(ix, foot, iw, 1.3);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(ix, foot + 1.3, iw, 0.8);
  }
  // Depth: shade under the head and in from the left cheek, then what light reaches the books.
  const top = ctx.createLinearGradient(0, y, 0, y + oh);
  top.addColorStop(0, "rgba(5,2,2,0.82)");
  top.addColorStop(0.5, "rgba(5,2,2,0.28)");
  top.addColorStop(1, "rgba(5,2,2,0.12)");
  ctx.fillStyle = top;
  ctx.fillRect(ix, y, iw, oh);
  const side = ctx.createLinearGradient(ix, 0, ix + 9, 0);
  side.addColorStop(0, "rgba(5,2,2,0.7)");
  side.addColorStop(1, "rgba(5,2,2,0)");
  ctx.fillStyle = side;
  ctx.fillRect(ix, y, 9, oh);
  if (lit > 0) {
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = `rgba(255,190,110,${(0.4 * lit).toFixed(3)})`;
    ctx.fillRect(ix, y, iw, oh);
  }
  ctx.restore();
  // The arch's lit moulding.
  ctx.strokeStyle = "rgba(176,120,74,0.75)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(ix - 3.4, y + oh);
  ctx.lineTo(ix - 3.4, y + rise);
  ctx.quadraticCurveTo(ix + iw / 2, y - rise * 0.6 - 0.4, ix + iw + 3.4, y + rise);
  ctx.lineTo(ix + iw + 3.4, y + oh);
  ctx.stroke();
  // The cupboard: a ledge, then two raised panels with brass knobs.
  walnut(ctx, x - 0.5, y + oh, w + 1, base, seed + 5, true, 0.95);
  ctx.fillStyle = WALNUT.edge;
  ctx.fillRect(x - 0.5, y + oh, w + 1, 1.2);
  for (const k of [0, 1]) {
    const px = x + 3 + k * (w / 2 - 1);
    const pw = w / 2 - 5;
    ctx.fillStyle = "rgba(8,4,2,0.5)";
    ctx.fillRect(px, y + oh + 3, pw, base - 5);
    ctx.fillStyle = WALNUT.mid;
    ctx.fillRect(px + 0.8, y + oh + 3.8, pw - 1.6, base - 6.4);
    ctx.fillStyle = BRASS.light;
    ctx.fillRect(k ? px + 1.6 : px + pw - 2.6, y + oh + base / 2, 1, 1.2);
  }
}

/** A tall arched window at midnight between bookcases: deep blue glass in small leads, a few stars, a pale moonlit sill. */
export function midnightWindow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  walnut(ctx, x, y, w, h, seed, false, 0.72);
  const ix = x + 6;
  const iw = w - 12;
  const foot = y + h - 9;
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(ix, foot);
    ctx.lineTo(ix, y + 15);
    ctx.quadraticCurveTo(ix + 1, y + 6, ix + iw / 2, y + 2);
    ctx.quadraticCurveTo(ix + iw - 1, y + 6, ix + iw, y + 15);
    ctx.lineTo(ix + iw, foot);
    ctx.closePath();
  };
  ctx.save();
  head();
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, foot);
  sky.addColorStop(0, "#141c3c");
  sky.addColorStop(1, "#3c4e7e");
  ctx.fillStyle = sky;
  ctx.fillRect(ix, y, iw, h);
  const rand = rng(seed);
  ctx.fillStyle = "rgba(226,234,255,0.8)";
  for (let i = 0; i < 6; i++) ctx.fillRect(ix + rand() * iw, y + 5 + rand() * (h * 0.5), 0.8, 0.8);
  ctx.strokeStyle = "rgba(12,9,14,0.75)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let d = -h; d < iw + h; d += 6.5) {
    ctx.moveTo(ix + d, y);
    ctx.lineTo(ix + d + h * 0.6, foot);
    ctx.moveTo(ix + d, y);
    ctx.lineTo(ix + d - h * 0.6, foot);
  }
  ctx.stroke();
  ctx.fillStyle = "#1c100a";
  ctx.fillRect(ix + iw / 2 - 0.9, y, 1.8, h);
  ctx.restore();
  ctx.strokeStyle = WALNUT.light;
  ctx.lineWidth = 2.2;
  head();
  ctx.stroke();
  ctx.strokeStyle = "rgba(190,146,72,0.5)";
  ctx.lineWidth = 0.6;
  head();
  ctx.stroke();
  walnut(ctx, x - 0.5, foot, w + 1, h - (foot - y), seed + 5, true, 0.95);
  ctx.fillStyle = "rgba(170,186,226,0.55)";
  ctx.fillRect(ix - 2, foot, iw + 4, 1.2);
}

/** A pier standing out from a bookcase wall: a fluted shaft on a tall plinth, its shadow falling on the bay to its right. */
export function wallPier(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  const s = ctx.createLinearGradient(x + w, 0, x + w + 11, 0);
  s.addColorStop(0, "rgba(4,2,1,0.6)");
  s.addColorStop(1, "rgba(4,2,1,0)");
  ctx.fillStyle = s;
  ctx.fillRect(x + w, y, 11, h);
  walnut(ctx, x, y, w, h, seed, false, 1.25);
  for (let i = 1; i < 4; i++) {
    ctx.fillStyle = "rgba(10,5,3,0.5)";
    ctx.fillRect(x + (w * i) / 4 - 0.6, y + 10, 1, h - 22);
    ctx.fillStyle = "rgba(255,214,160,0.13)";
    ctx.fillRect(x + (w * i) / 4 + 0.4, y + 10, 0.6, h - 22);
  }
  walnut(ctx, x - 2, y, w + 4, 6, seed + 1, true, 1.35);
  ctx.fillStyle = BRASS.mid;
  ctx.fillRect(x - 2, y + 6, w + 4, 1.3);
  walnut(ctx, x - 1.5, y + h - 11, w + 3, 11, seed + 2, true, 1.05);
  ctx.fillStyle = BRASS.dark;
  ctx.fillRect(x - 1.5, y + h - 11, w + 3, 0.9);
}

/**
 * A pool of lamplight painted into the floor (static): it lights the wood, so the grain comes up warm, instead of
 * hanging over it like haze. Squashed a little, as light falls on a floor seen from above and in front.
 */
export function lampPool(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, rgb = "255,176,92") {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.8);
  for (const [mode, k] of [
    ["overlay", 1],
    ["lighter", 0.14],
  ] as const) {
    ctx.globalCompositeOperation = mode;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${rgb},${(a * k).toFixed(3)})`);
    g.addColorStop(0.35, `rgba(${rgb},${(a * k * 0.66).toFixed(3)})`);
    g.addColorStop(0.7, `rgba(${rgb},${(a * k * 0.2).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

/** A worn rug marking out a reading or working area: a deep field in `field`, two borders, a lozenge, short fringes. */
export function areaRug(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, field = "#1f3230", border = "#6a5434") {
  ctx.fillStyle = "rgba(4,2,1,0.35)";
  roundRect(ctx, x - 1.5, y - 0.5, w + 3, h + 3, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(196,178,140,0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let yy = y + 2; yy < y + h; yy += 2.4) {
    ctx.moveTo(x - 2.6, yy);
    ctx.lineTo(x, yy);
    ctx.moveTo(x + w, yy);
    ctx.lineTo(x + w + 2.6, yy);
  }
  ctx.stroke();
  ctx.fillStyle = field;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  ctx.lineWidth = 0.6;
  ctx.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
  const rand = rng(seed);
  for (let i = 0; i < (w * h) / 45; i++) {
    ctx.fillStyle = rand() < 0.6 ? "rgba(8,6,6,0.2)" : "rgba(210,196,160,0.07)";
    ctx.fillRect(x + rand() * (w - 3), y + rand() * (h - 1), 1.5 + rand() * 2.5, 0.8);
  }
}

/**
 * A grand doorway through a side wall, seen from above and in front: carved jambs that step out into the room under
 * brass caps, each with a small lit lantern. `open`: a bright corridor beyond (a way in); otherwise a panelled reveal
 * for a door that stands in front of it (a way out), its lanterns on the wall where the door doesn't hide them.
 */
export function grandDoorway(ctx: CanvasRenderingContext2D, side: -1 | 1, wallX: number, depth: number, y0: number, y1: number, open: boolean) {
  const outer = wallX + side * depth;
  const lo = Math.min(wallX, outer);
  if (open) {
    const g = ctx.createLinearGradient(outer, 0, wallX, 0);
    g.addColorStop(0, "rgba(255,206,134,0.8)");
    g.addColorStop(1, "rgba(214,128,58,0.16)");
    ctx.fillStyle = g;
    ctx.fillRect(lo, y0, depth, y1 - y0);
  } else {
    walnut(ctx, lo, y0, depth, y1 - y0, 811, false, 0.7);
    ctx.fillStyle = "rgba(5,2,1,0.5)";
    ctx.fillRect(lo, y0, depth, y1 - y0);
    ctx.strokeStyle = "rgba(168,128,60,0.35)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(lo + 3.5, y0 + 5, depth - 7, y1 - y0 - 10);
  }
  const into = -side;
  const jut = open ? 13 : 1;
  const jx = into > 0 ? lo - 1 : wallX - jut;
  const jw = depth + jut + 1;
  for (const [y, far] of [
    [y0 - 12, true],
    [y1, false],
  ] as const) {
    ctx.fillStyle = "rgba(4,2,1,0.5)";
    ctx.fillRect(jx + (into > 0 ? 0 : -2), y + 2, jw + 2, 13);
    walnut(ctx, jx, y, jw, 12, 820 + (far ? 1 : 5), true, 1.45);
    ctx.strokeStyle = "rgba(10,5,3,0.5)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(jx + 3, y + 3, jw - 6, 6);
    // Brass along the edge that faces the way through, and a cap on the end that stands in the room.
    ctx.fillStyle = BRASS.light;
    ctx.fillRect(jx, far ? y + 10.8 : y, jw, 1.3);
    const cx = into > 0 ? wallX + jut - 5 : wallX + side * (open ? 5 - jut : depth / 2);
    ctx.fillStyle = BRASS.dark;
    roundRect(ctx, cx - 6, y - 0.5, 12, 13, 2);
    ctx.fill();
    ctx.fillStyle = BRASS.mid;
    roundRect(ctx, cx - 5, y + 0.5, 10, 11, 1.5);
    ctx.fill();
    ctx.fillStyle = "#ffe2a4";
    ctx.beginPath();
    ctx.arc(cx, y + 6, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS.dark;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(cx, y + 6, 1, cx, y + 6, 17);
    glow.addColorStop(0, "rgba(255,190,100,0.36)");
    glow.addColorStop(1, "rgba(255,170,80,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 17, y - 11, 34, 34);
    ctx.restore();
  }
}
