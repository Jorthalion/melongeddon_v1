/**
 * The room kit: furniture and clutter any room scene can place (drawRoom.ts). Painted sprites where the game has
 * them (bookcase, desk, lamp, candles, burst pipe, book spines), code for the rest. Every piece takes a seed so
 * two of the same thing never come out identical, and a `wet` share for rooms with water in them.
 */
import { CELL } from "./engine";
import { fitImage, ready, rng, roundRect, type Art } from "./drawRoom.ts";

/** The library's book colours (cloth and leather), darker when soaked. */
const BOOKS = ["#7a1f2a", "#2f5a3a", "#23355a", "#8a6a2a", "#4a2a4a", "#5a3a24", "#6b2430", "#2a4a50"];

/** A soft contact shadow so a piece sits on the floor instead of floating over it. */
export function contactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.45) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(4,3,6,${a})`);
  g.addColorStop(1, "rgba(4,3,6,0)");
  ctx.save();
  ctx.fillStyle = g;
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A copy of a painting with water damage on it: darker and colder from the bottom up to `wet` of its height,
 * with a pale tide line where the water stopped. Only the painted pixels change (source-atop).
 */
function soaked(img: HTMLImageElement, w: number, h: number, wet: number, seed: number): HTMLCanvasElement {
  const k = 3;
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * k);
  c.height = Math.ceil(h * k);
  const x = c.getContext("2d")!;
  x.scale(k, k);
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  const ox = (w - dw) / 2;
  const oy = (h - dh) / 2;
  x.drawImage(img, ox, oy, dw, dh);
  if (wet > 0) {
    x.globalCompositeOperation = "source-atop";
    const top = oy + dh * (1 - wet);
    const g = x.createLinearGradient(0, top - 4, 0, oy + dh);
    g.addColorStop(0, "rgba(10,18,30,0)");
    g.addColorStop(0.12, "rgba(10,18,30,0.45)");
    g.addColorStop(1, "rgba(6,12,22,0.7)");
    x.fillStyle = g;
    x.fillRect(0, top - 4, w, dh);
    // The tide line: a wavering pale stroke.
    const rand = rng(seed);
    x.strokeStyle = "rgba(225,215,190,0.35)";
    x.lineWidth = 0.9;
    x.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = ox + (dw * i) / 10;
      const py = top + 1 + (rand() - 0.5) * 2.2;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.stroke();
  }
  return c;
}

/** A tall bookcase against a wall or standing in the room (the painted shelf), water-stained up to `wet`. */
export function bookcase(ctx: CanvasRenderingContext2D, art: Art, c: number, r: number, seed: number, wet = 0.3, lean = 0) {
  const x = c * CELL + CELL / 2;
  const y = r * CELL + CELL / 2;
  contactShadow(ctx, x, y + CELL * 0.42, CELL * 0.55, CELL * 0.16, 0.55);
  const img = art.shelf;
  // A touch taller than its tile: the three-quarter view shows its front rising above the floor.
  const w = CELL - 2;
  const h = CELL + 8;
  if (ready(img)) {
    const pic = soaked(img, w, h, wet, seed);
    ctx.save();
    ctx.translate(x, y + CELL / 2);
    ctx.rotate(lean);
    ctx.drawImage(pic, -w / 2, -h, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = "#3a241c";
    roundRect(ctx, x - w / 2 + 3, y - h / 2 - 2, w - 6, h - 4, 3);
    ctx.fill();
    const rand = rng(seed);
    for (let s = 0; s < 3; s++)
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = BOOKS[Math.floor(rand() * BOOKS.length)];
        ctx.fillRect(x - w / 2 + 7 + i * 5.6, y - h / 2 + 3 + s * 17, 4, 13);
      }
  }
}

/**
 * A stack of books, each a little askew, a different size and colour, darker where it sat in water.
 * `n` books; the stack's base centre is (x, y).
 */
export function bookStack(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, n = 5, wet = 0.5, scale = 1) {
  const rand = rng(seed);
  contactShadow(ctx, x, y + 2, 20 * scale, 7 * scale, 0.5);
  let top = y;
  for (let i = 0; i < n; i++) {
    const w = (24 + rand() * 10) * scale;
    const d = (3.6 + rand() * 2.4) * scale; // thickness seen from the front
    const deep = (8 + rand() * 4) * scale; // the cover seen from above
    const dx = (rand() - 0.5) * 6 * scale;
    const rot = (rand() - 0.5) * 0.22;
    const color = BOOKS[Math.floor(rand() * BOOKS.length)];
    ctx.save();
    ctx.translate(x + dx, top - d);
    ctx.rotate(rot);
    // Front: the spine side with gilt bands.
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, 0, w, d);
    ctx.fillStyle = "rgba(230,195,106,0.55)";
    ctx.fillRect(-w / 2 + w * 0.2, 0, 1.2 * scale, d);
    ctx.fillRect(w / 2 - w * 0.2, 0, 1.2 * scale, d);
    // Top cover, lighter, and the cream page block at the far edge.
    ctx.fillStyle = shade(color, 1.18);
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(-w / 2 + 2 * scale, -deep);
    ctx.lineTo(w / 2 + 2 * scale, -deep);
    ctx.lineTo(w / 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(216,200,160,0.55)";
    ctx.fillRect(-w / 2 + 2 * scale, -deep, w - 1, 1.3 * scale);
    // Soaked: the lower books darker and colder.
    const soak = wet * Math.max(0, 1 - i / Math.max(1, n - 1));
    if (soak > 0) {
      ctx.fillStyle = `rgba(8,16,28,${(soak * 0.55).toFixed(3)})`;
      ctx.fillRect(-w / 2, -deep, w + 2 * scale, deep + d);
    }
    ctx.strokeStyle = "rgba(10,6,8,0.6)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-w / 2, 0, w, d);
    ctx.restore();
    top -= d * 0.92;
  }
}

/** Lighten (k > 1) or darken (k < 1) a "#rrggbb" colour. */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** A book lying flat on the floor or in a puddle (a painted spine, turned), half drowned when `wet`. */
export function lyingBook(ctx: CanvasRenderingContext2D, art: Art, x: number, y: number, rot: number, seed: number, len = 22, wet = 0.5, flat = false) {
  const img = art[`spine${1 + (seed % 8)}`];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // Flat: a floor decal, no shadow, a little sunk into the water, so it never reads as something in the way.
  if (flat) ctx.globalAlpha = 0.72;
  else contactShadow(ctx, 1, 2, len * 0.55, len * 0.22, 0.35);
  if (ready(img)) {
    // Spines are tall: lay it on its side, and squash it a little for the view from above.
    ctx.save();
    ctx.rotate(Math.PI / 2);
    ctx.scale(1, 1);
    fitImage(ctx, img, 0, 0, len * 0.42, len);
    ctx.restore();
  } else {
    ctx.fillStyle = BOOKS[seed % BOOKS.length];
    ctx.fillRect(-len / 2, -len * 0.2, len, len * 0.4);
  }
  if (wet > 0) {
    ctx.fillStyle = `rgba(14,30,46,${(wet * 0.5).toFixed(3)})`;
    ctx.fillRect(-len / 2, -len * 0.21, len, len * 0.42);
  }
  ctx.restore();
}

/** An open book floating face up, its pages swollen and pale. */
export function openBook(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, seed: number, size = 18, flat = false) {
  const rand = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flat) ctx.globalAlpha = 0.7;
  else contactShadow(ctx, 0, 2, size * 0.75, size * 0.35, 0.3);
  ctx.fillStyle = BOOKS[Math.floor(rand() * BOOKS.length)];
  roundRect(ctx, -size * 0.62, -size * 0.36, size * 1.24, size * 0.72, 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? "rgba(214,200,166,0.85)" : "rgba(200,186,152,0.85)";
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.3);
    ctx.quadraticCurveTo(side * size * 0.3, -size * 0.38, side * size * 0.56, -size * 0.3);
    ctx.lineTo(side * size * 0.56, size * 0.3);
    ctx.quadraticCurveTo(side * size * 0.3, size * 0.22, 0, size * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  // A few lines of ink run in the wet.
  ctx.strokeStyle = "rgba(60,50,70,0.35)";
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    const yy = -size * 0.18 + i * size * 0.11;
    ctx.beginPath();
    ctx.moveTo(-size * 0.48, yy);
    ctx.lineTo(-size * 0.1, yy + 0.5);
    ctx.moveTo(size * 0.1, yy + 0.5);
    ctx.lineTo(size * 0.46, yy);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(20,40,60,0.25)";
  ctx.fillRect(-size * 0.62, size * 0.05, size * 1.24, size * 0.31);
  ctx.restore();
}

/** A loose page lying in the wet. */
export function loosePage(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, size = 9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "rgba(208,196,164,0.42)";
  ctx.beginPath();
  ctx.moveTo(-size * 0.5, -size * 0.65);
  ctx.lineTo(size * 0.5, -size * 0.6);
  ctx.quadraticCurveTo(size * 0.62, 0, size * 0.48, size * 0.66);
  ctx.lineTo(-size * 0.52, size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A tin bucket set down to catch a leak, a little water in it. The water's centre is returned for the drip. */
export function bucket(ctx: CanvasRenderingContext2D, x: number, y: number, size = 22) {
  contactShadow(ctx, x, y + size * 0.48, size * 0.75, size * 0.24, 0.55);
  const top = y - size * 0.32;
  const rx = size * 0.5;
  const ry = size * 0.18;
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, "#3d4246");
  g.addColorStop(0.35, "#8a9196");
  g.addColorStop(0.6, "#5d6468");
  g.addColorStop(1, "#2a2e31");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - rx, top);
  ctx.lineTo(x - rx * 0.78, y + size * 0.45);
  ctx.quadraticCurveTo(x, y + size * 0.56, x + rx * 0.78, y + size * 0.45);
  ctx.lineTo(x + rx, top);
  ctx.closePath();
  ctx.fill();
  // Bands.
  ctx.strokeStyle = "rgba(20,22,24,0.55)";
  ctx.lineWidth = 1;
  for (const k of [0.25, 0.7]) {
    ctx.beginPath();
    ctx.ellipse(x, top + (y + size * 0.48 - top) * k, rx * (1 - k * 0.2), ry * 0.8, 0, 0, Math.PI);
    ctx.stroke();
  }
  // Rim and the water in it.
  ctx.fillStyle = "#1b2a35";
  ctx.beginPath();
  ctx.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(70,110,140,0.55)";
  ctx.beginPath();
  ctx.ellipse(x, top + 1, rx * 0.82, ry * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a9b0b4";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Handle, laid back.
  ctx.strokeStyle = "rgba(150,156,160,0.8)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(x, top, rx * 0.95, ry * 2.2, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  return { x, y: top + 1 };
}

/** A wooden returns crate with books standing in it. */
export function crate(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, wet = 0.4) {
  const rand = rng(seed);
  const w = 34;
  const h = 18; // front face
  const d = 12; // top, seen from above
  contactShadow(ctx, x, y + 2, w * 0.7, 8, 0.55);
  const left = x - w / 2;
  const top = y - h;
  // Books standing inside, poking above the rim.
  for (let i = 0; i < 6; i++) {
    const bw = 3.5 + rand() * 2;
    const bh = 7 + rand() * 7;
    ctx.fillStyle = BOOKS[Math.floor(rand() * BOOKS.length)];
    ctx.fillRect(left + 3 + i * 5, top - d * 0.4 - bh + 4, bw, bh);
  }
  // The far rim (top face).
  ctx.fillStyle = "#4a3222";
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left + 3, top - d * 0.45);
  ctx.lineTo(left + w + 3, top - d * 0.45);
  ctx.lineTo(left + w, top);
  ctx.closePath();
  ctx.fill();
  // Front slats.
  ctx.fillStyle = "#5e4029";
  ctx.fillRect(left, top, w, h);
  ctx.strokeStyle = "rgba(20,12,8,0.7)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(left, top + (h * i) / 3);
    ctx.lineTo(left + w, top + (h * i) / 3);
    ctx.stroke();
  }
  ctx.strokeRect(left, top, w, h);
  ctx.fillStyle = "rgba(255,230,190,0.08)";
  ctx.fillRect(left + 1, top + 1, w - 2, 2);
  if (wet > 0) {
    const g = ctx.createLinearGradient(0, top + h * (1 - wet), 0, top + h);
    g.addColorStop(0, "rgba(8,16,28,0)");
    g.addColorStop(1, "rgba(8,16,28,0.6)");
    ctx.fillStyle = g;
    ctx.fillRect(left, top + h * (1 - wet), w, h * wet);
  }
}

/** A bookcase knocked over onto its back, two tiles long, its books spilled into the water in front of it. */
export function toppledCase(ctx: CanvasRenderingContext2D, art: Art, x0: number, y0: number, len: number, seed: number) {
  const rand = rng(seed);
  const deep = 24; // its depth, now lying up
  const tall = 10; // the side facing us
  const top = y0 - deep / 2;
  contactShadow(ctx, x0 + len / 2, y0 + tall, len * 0.6, 12, 0.6);
  // Its back panel facing up would hide the books: it fell forward, so we look into the shelves.
  ctx.fillStyle = "#24160f";
  roundRect(ctx, x0, top, len, deep, 2);
  ctx.fill();
  // Shelf compartments with books lying where they slid.
  const bays = 3;
  const bw = (len - 6) / bays;
  for (let b = 0; b < bays; b++) {
    const bx = x0 + 3 + b * bw;
    ctx.fillStyle = "#120b08";
    ctx.fillRect(bx + 1.5, top + 3, bw - 3, deep - 6);
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = BOOKS[Math.floor(rand() * BOOKS.length)];
      const w = 3 + rand() * 2;
      ctx.save();
      ctx.translate(bx + 4 + (i * (bw - 8)) / n, top + deep / 2);
      ctx.rotate((rand() - 0.5) * 0.7);
      ctx.fillRect(-w / 2, -(deep - 9) / 2, w, deep - 9);
      ctx.restore();
    }
  }
  // Frame edges and the side facing us.
  ctx.strokeStyle = "#5a3a26";
  ctx.lineWidth = 2;
  roundRect(ctx, x0, top, len, deep, 2);
  ctx.stroke();
  for (let b = 1; b < bays; b++) {
    ctx.beginPath();
    ctx.moveTo(x0 + 3 + b * bw, top + 1);
    ctx.lineTo(x0 + 3 + b * bw, top + deep - 1);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, top + deep, 0, top + deep + tall);
  g.addColorStop(0, "#4a2f1f");
  g.addColorStop(1, "#1d120c");
  ctx.fillStyle = g;
  ctx.fillRect(x0, top + deep, len, tall);
  ctx.fillStyle = "rgba(230,195,106,0.45)";
  ctx.fillRect(x0 + 2, top + deep + 2, len - 4, 1);
  // Water up its side.
  ctx.fillStyle = "rgba(10,22,36,0.45)";
  ctx.fillRect(x0, top + deep + tall * 0.45, len, tall * 0.55);
  // A couple of books that slid out the front.
  lyingBook(ctx, art, x0 + len * 0.3, top + deep + tall + 5, 0.25, seed + 3, 18, 0.7);
  lyingBook(ctx, art, x0 + len * 0.72, top + deep + tall + 3, -0.4, seed + 5, 16, 0.7);
}

/** An iron drainage grate set in the floor, black water under the bars. */
export function grate(ctx: CanvasRenderingContext2D, x: number, y: number, w = 26, h = 16) {
  ctx.save();
  ctx.fillStyle = "#08090b";
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = "#45474b";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "#34363a";
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 6; i++) {
    const bx = x - w / 2 + (w * i) / 6;
    ctx.beginPath();
    ctx.moveTo(bx, y - h / 2 + 1.5);
    ctx.lineTo(bx, y + h / 2 - 1.5);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(200,206,212,0.22)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 2, y - h / 2 + 0.8);
  ctx.lineTo(x + w / 2 - 2, y - h / 2 + 0.8);
  ctx.stroke();
  // Rust bleeding out of it.
  ctx.fillStyle = "rgba(120,60,30,0.18)";
  ctx.beginPath();
  ctx.ellipse(x + 2, y + h / 2 + 1, w * 0.4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A painted prop fitted to a tile (desk, candles, pipe), sitting on a contact shadow. */
export function paintedProp(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, x: number, y: number, w: number, h: number, wet = 0, seed = 1) {
  contactShadow(ctx, x, y + h * 0.42, w * 0.55, h * 0.16, 0.55);
  if (!ready(img)) return false;
  if (wet > 0) {
    const pic = soaked(img, w, h, wet, seed);
    ctx.drawImage(pic, x - w / 2, y - h / 2, w, h);
  } else fitImage(ctx, img, x, y, w, h);
  return true;
}

/** A reading chair that gave way: on its back, one leg snapped off beside it. (x, y) is where it lies. */
export function brokenChair(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const rand = rng(seed);
  contactShadow(ctx, x, y + 6, 22, 8, 0.55);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25 + rand() * 0.1);
  // The back, lying flat, padded crimson gone dark with water.
  ctx.fillStyle = "#3a2216";
  roundRect(ctx, -16, -12, 22, 26, 4);
  ctx.fill();
  ctx.fillStyle = "#5a1a22";
  roundRect(ctx, -13, -9, 16, 20, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(8,16,28,0.4)";
  ctx.fillRect(-13, 3, 16, 8);
  // The seat, tipped up towards us, and the two legs still on it.
  ctx.fillStyle = "#4a2d1c";
  ctx.beginPath();
  ctx.moveTo(6, -10);
  ctx.lineTo(18, -6);
  ctx.lineTo(18, 14);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6b2028";
  ctx.fillRect(8, -6, 8, 16);
  ctx.strokeStyle = "#2a1810";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(17, -5);
  ctx.lineTo(26, -11);
  ctx.moveTo(17, 12);
  ctx.lineTo(25, 15);
  ctx.stroke();
  ctx.strokeStyle = "rgba(230,195,106,0.4)";
  ctx.lineWidth = 0.8;
  roundRect(ctx, -16, -12, 22, 26, 4);
  ctx.stroke();
  ctx.restore();
  // The snapped leg, in the wet.
  ctx.save();
  ctx.strokeStyle = "#2a1810";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 14);
  ctx.lineTo(x - 8, y + 18);
  ctx.stroke();
  ctx.restore();
}
