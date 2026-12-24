/**
 * The Annex: where the library puts what it has no room for. A timber store with a service entrance on the left,
 * racks, crates and trolleys on every blocked tile, and a round brass hatch out on the right. It stands on the
 * shared kit (roomKit.ts) and brings its own floor, wall, furniture and doors.
 *
 * Ready for paintings: each named slot draws its painting once the file is listed in DELIVERED, and this code until then.
 */
import { CELL } from "./engine";
import { addArt, fitImage, ready, rng, roundRect, type Art, type RoomLight } from "./drawRoom.ts";
import { BRASS, bookCart, castShadow, lampPool, libraryLadder, shelfBooks, type Dir } from "./roomLibrary.ts";
import { contactShadow } from "./roomProps.ts";
import { STEEL, beam, boards, designBoard, halo, lantern, layTile, ways, type Pal, type WallBox } from "./roomKit.ts";

type G = CanvasRenderingContext2D;
const C = CELL;
const PI2 = Math.PI * 2;

const DELIVERED: string[] = [];
addArt(Object.fromEntries(DELIVERED.map((n) => [`anx:${n}`, `sprites/annex/${n}.webp`])));
const slot = (art: Art, name: string) => (ready(art[`anx:${name}`]) ? art[`anx:${name}`] : undefined);

/** Old structural timber, the paler wood of racks and crates, and canvas. */
const TIMBER: Pal = { dark: "#1f150d", mid: "#4a3421", light: "#735338", edge: "#a07a4c" };
const PINE: Pal = { dark: "#33261a", mid: "#6b5236", light: "#947552", edge: "#b89868" };
const GREYED: Pal = { dark: "#2e261c", mid: "#5c4d3a", light: "#806c50", edge: "#9a8560" };
const CANVAS: Pal = { dark: "#2a2519", mid: "#5d543b", light: "#857a58", edge: "#9c9068" };
const LAMP = "255,206,132";

/** Lamps hanging before the back wall [x in tiles, y px], and the lanterns left on the crates. */
const HANGING: Array<[number, number]> = [[2.5, -20], [6.1, -20], [9.5, -24], [13.1, -20]];
const STANDING: Array<[number, number]> = [[1.5, 8.05], [9.5, 8.2]];

// --- What is stored here ---

/** An archive box with a lid and a paper label. */
function box(g: G, x: number, foot: number, w: number, h: number, pal: Pal) {
  beam(g, x, foot - h, w, h, pal);
  beam(g, x - 0.6, foot - h, w + 1.2, Math.min(4, h * 0.3), pal);
  g.fillStyle = "rgba(222,208,172,0.62)";
  g.fillRect(x + w * 0.28, foot - h * 0.58, w * 0.44, Math.max(2, h * 0.24));
}

/** Books lying in a heap, none of them square with the next. */
function heap(g: G, cx: number, foot: number, w: number, n: number, seed: number) {
  const rand = rng(seed);
  let y = foot;
  for (let i = 0; i < n; i++) {
    const bw = w * (0.72 + rand() * 0.28);
    const bh = 2.6 + rand() * 1.4;
    const x = cx - bw / 2 + (rand() - 0.5) * w * 0.22;
    g.fillStyle = ["#5a2a26", "#2f4238", "#35405a", "#5c4526", "#47304a", "#6a5a42"][Math.floor(rand() * 6)];
    g.fillRect(x, y - bh, bw, bh);
    g.fillStyle = "rgba(214,200,164,0.5)";
    g.fillRect(rand() < 0.5 ? x + bw - 2 : x, y - bh + 0.8, 2, bh - 1.4);
    g.fillStyle = "rgba(255,235,200,0.14)";
    g.fillRect(x, y - bh, bw, 0.7);
    y -= bh;
  }
}

/** One shelf's worth: boxes, heaps, standing books and rolled maps, side by side, with a gap here and there. */
function goods(g: G, x0: number, x1: number, foot: number, h: number, seed: number) {
  const rand = rng(seed);
  let x = x0;
  while (x < x1 - 8) {
    const pick = rand();
    const w = Math.min(x1 - x, 14 + rand() * 12);
    if (pick < 0.4) box(g, x + 0.6, foot, w - 2, h * (0.6 + rand() * 0.32), rand() < 0.5 ? PINE : GREYED);
    else if (pick < 0.62) heap(g, x + w / 2, foot, w - 2, Math.floor((h * 0.8) / 3.3), seed + x);
    else if (pick < 0.86) shelfBooks(g, x + 1, x + w - 1, foot, h - 2, Math.floor(seed + x), false);
    else
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 3 - r; k++) {
          g.fillStyle = ["#a8946a", "#8d7a55", "#bba87c"][(r + k) % 3];
          g.beginPath();
          g.arc(x + 4 + r * 2 + k * 4.2, foot - 2.2 - r * 3.6, 2.1, 0, PI2);
          g.fill();
          g.fillStyle = "#241a10";
          g.beginPath();
          g.arc(x + 4 + r * 2 + k * 4.2, foot - 2.2 - r * 3.6, 0.8, 0, PI2);
          g.fill();
        }
    x += w;
  }
}

/** Run: an open rack of rough timber, `lift` px taller than its tiles. */
function rack(g: G, x: number, y: number, w: number, lift: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + C - 4, w, 16, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.55, 5, 0.55);
  const top = y + 3 - lift;
  const foot = y + C - 3;
  g.fillStyle = "#130c07";
  g.fillRect(x + 3, top + 4, w - 6, foot - top - 5);
  const rows = lift > 6 ? 3 : 2;
  const rh = (foot - 3 - top - 5) / rows;
  for (let r = 0; r < rows; r++) {
    const base = top + 5 + (r + 1) * rh;
    goods(g, x + 5, x + w - 5, base - 1.5, rh - 3.5, seed * 7 + r * 31);
    const sh = g.createLinearGradient(0, base - rh, 0, base - rh * 0.55);
    sh.addColorStop(0, "rgba(6,3,2,0.62)");
    sh.addColorStop(1, "rgba(6,3,2,0)");
    g.fillStyle = sh;
    g.fillRect(x + 4, base - rh, w - 8, rh * 0.45);
    beam(g, x + 3, base - 1.6, w - 6, 2.8, PINE);
  }
  beam(g, x + 1, top, w - 2, 5, TIMBER);
  for (let k = 0; k <= Math.round(w / C); k++) beam(g, Math.min(x + w - 5, Math.max(x + 1, x + k * C - 2)), top, 4, foot - top + 1, TIMBER, true);
}

/** A slatted crate, its lid seen from above. */
function crate(g: G, x: number, foot: number, w: number, h: number, pal: Pal = PINE) {
  const lid = Math.min(9, h * 0.4);
  for (let k = 0; k < 2; k++) beam(g, x, foot - h - lid + (k * lid) / 2, w, lid / 2 - 0.4, { ...pal, mid: pal.light, dark: pal.mid });
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.fillRect(x, foot - h, w, 1.2);
  for (let k = 0; k < 3; k++) beam(g, x, foot - h + 1 + (k * (h - 1)) / 3, w, (h - 1) / 3 - 0.6, pal);
  for (const s of [x, x + w - 4]) beam(g, s, foot - h, 4, h, pal, true);
  g.fillStyle = "rgba(0,0,0,0.55)";
  for (const s of [x + 1.6, x + w - 2.4]) for (const v of [0.18, 0.5, 0.82]) g.fillRect(s, foot - h + h * v, 1, 1);
  // A stencilled shelf-mark.
  g.fillStyle = "rgba(20,12,6,0.5)";
  g.fillRect(x + w * 0.34, foot - h * 0.62, w * 0.32, 1.6);
  g.fillRect(x + w * 0.4, foot - h * 0.42, w * 0.2, 1.4);
}

function crates(g: G, x: number, y: number, lift: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2, y + C - 5, 42, 18, dir, 9, 0.42);
  contactShadow(g, x + C / 2, y + C - 4, 27, 6, 0.55);
  if (lift > 6) crate(g, x + 9 + (seed % 5), y + 22, 27, 16, GREYED);
  else heap(g, x + 27, y + 17, 20, 3, seed);
  crate(g, x + 3, y + C - 4, 25, 20);
  crate(g, x + 28, y + C - 3, 18, 15, GREYED);
  heap(g, x + 37, y + C - 23, 13, 2, seed + 3);
}

/** Two tiles: crates under a tied canvas, one corner folded back. */
function covered(g: G, x: number, y: number, dir: Dir) {
  const w = C * 2;
  castShadow(g, x + w / 2, y + C - 4, w - 6, 18, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.52, 6, 0.55);
  crate(g, x + w - 29, y + C - 3, 25, 21);
  crate(g, x + 5, y + C - 3, 24, 13, GREYED);
  // The canvas takes the shape of the boxes under it: a flat lid, then folds down the front.
  const lids: Array<[number, number, number]> = [[3, 27, 13], [27, 50, 1], [49, 70, 9]];
  const hem = [36, 40, 34, 39, 35, 41, 36];
  g.fillStyle = CANVAS.dark;
  g.beginPath();
  g.moveTo(x + 2, y + 20);
  for (const [a, b, top] of lids) {
    g.lineTo(x + a + 1, y + top);
    g.lineTo(x + b - 1, y + top);
  }
  g.lineTo(x + 72, y + 18);
  for (let k = 0; k < hem.length; k++) g.quadraticCurveTo(x + 72 - k * 10 + 1, y + hem[k] + 5, x + 72 - (k + 1) * 10, y + hem[k]);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  for (const [a, b, top] of lids) {
    const gr = g.createLinearGradient(0, y + top + 9, 0, y + C - 4);
    gr.addColorStop(0, CANVAS.mid);
    gr.addColorStop(1, CANVAS.dark);
    g.fillStyle = gr;
    g.fillRect(x + a - 2, y + top + 9, b - a + 4, C);
    g.fillStyle = CANVAS.light;
    g.fillRect(x + a - 2, y + top, b - a + 4, 9);
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(x + b - 1, y + top + 2, 2.4, C);
    g.fillStyle = "rgba(255,240,200,0.16)";
    g.fillRect(x + a - 2, y + top + 8.4, b - a + 4, 1);
  }
  g.strokeStyle = "rgba(0,0,0,0.26)";
  g.lineWidth = 1.6;
  g.beginPath();
  for (const [a, top] of [[8, 24], [17, 23], [33, 12], [42, 11], [56, 20], [64, 19]]) {
    g.moveTo(x + a, y + top);
    g.quadraticCurveTo(x + a - 2, y + 32, x + a - 4, y + 46);
  }
  g.stroke();
  // One rope round the lot.
  g.strokeStyle = "rgba(182,160,112,0.85)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x, y + 29);
  g.quadraticCurveTo(x + 38, y + 33, x + 74, y + 27);
  g.stroke();
  g.restore();
}

/** Bundles of old ledgers tied with string, on a pallet. */
function bundles(g: G, x: number, y: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2 - 4, y + C - 6, 36, 16, dir, 8, 0.42);
  contactShadow(g, x + C / 2 - 4, y + C - 4, 23, 5, 0.55);
  for (let k = 0; k < 4; k++) beam(g, x + 3 + k * 9.5, y + 40, 6, 4.5, PINE);
  beam(g, x + 2, y + 37, 37, 3.6, PINE);
  const tie = (cx: number, foot: number, n: number, s: number) => {
    heap(g, cx, foot, 16, n, s);
    g.fillStyle = "rgba(206,190,150,0.7)";
    g.fillRect(cx - 0.6, foot - n * 3.3, 1.2, n * 3.3);
  };
  tie(x + 12, y + 37, 6, seed);
  tie(x + 30, y + 37, 5, seed + 5);
  tie(x + 21, y + 19, 3, seed + 9);
}

// --- The walls and the doors ---

/** A wall of rough boards between heavy braced posts, every bay a different kind of full. */
function storeWall(g: G, b: WallBox, art: Art) {
  const wide = b.x1 - b.x0;
  boards(g, b.x0, b.top, wide, b.h, { dark: "#150e08", mid: "#2a1e14", light: "#4a3725", edge: "" }, 12, 5 + b.storey);
  const n = Math.round(wide / 100);
  const w = wide / n;
  const bay = slot(art, "wall-bay");
  for (let i = 0; i < n; i++) {
    const x = b.x0 + i * w;
    if (bay) {
      // One painted storey (54 px) at a time: a tall phone's walls are two to a storey.
      const k = Math.max(1, Math.round(b.h / 54));
      for (let j = 0; j < k; j++) g.drawImage(bay, x, b.top + (j * b.h) / k, w, b.h / k);
      continue;
    }
    const seed = 40 + i * 17 + b.storey * 91;
    const y = b.top + 9;
    const h = b.foot - 4 - y;
    const kind = (i * 3 + b.storey) % 4;
    const rows = Math.max(2, Math.round(h / 22));
    g.fillStyle = "rgba(6,4,2,0.62)";
    g.fillRect(x + 8, y, w - 12, h);
    for (let r = 0; r < rows; r++) {
      const base = y + ((r + 1) * h) / rows;
      const x1 = kind === 2 ? x + w * 0.62 : x + w - 7;
      goods(g, x + 10, x1, base - 1, h / rows - 5, seed + r * 13);
      beam(g, x + 7, base - 1, w - 11, 2.4, PINE);
    }
    // Spare rack boards stood on end, where a bay is only half full.
    if (kind === 2) for (let k = 0; k < 4; k++) beam(g, x + w * 0.66 + k * 6.5, y + 3 + ((k * 7) % 5), 5, h - 3 - ((k * 7) % 5), k % 2 ? GREYED : PINE, true);
  }
  for (let i = 0; i <= n; i++) {
    const x = b.x0 + i * w;
    if (!bay)
      for (const s of [-1, 1]) {
        g.save();
        g.translate(x + s * 3, b.top + 26);
        g.rotate(s * -0.72);
        beam(g, s < 0 ? -26 : 0, -2.4, 26, 4.8, TIMBER);
        g.restore();
      }
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(x + 5, b.top, 4, b.h);
    beam(g, x - 5, b.top, 10, b.h, TIMBER, true);
    g.fillStyle = "rgba(0,0,0,0.5)";
    for (const v of [13, b.h - 9]) g.fillRect(x - 1, b.top + v, 2, 2);
  }
  beam(g, b.x0, b.top, wide, 10, TIMBER);
}

/** A tin shade on its cord, lit underneath. */
function hangingLamp(g: G, x: number, y: number, top: number, img?: HTMLImageElement) {
  g.strokeStyle = "#0c0805";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x, top);
  g.lineTo(x, y - 6);
  g.stroke();
  if (img) fitImage(g, img, x, y, 26, 18);
  else {
    g.fillStyle = "#ffe9bd";
    g.beginPath();
    g.ellipse(x, y + 4, 6, 3.4, 0, 0, PI2);
    g.fill();
    g.fillStyle = "#2c3a33";
    g.beginPath();
    g.moveTo(x - 3, y - 6);
    g.lineTo(x + 3, y - 6);
    g.quadraticCurveTo(x + 6, y - 1, x + 12, y + 3.5);
    g.lineTo(x - 12, y + 3.5);
    g.quadraticCurveTo(x - 6, y - 1, x - 3, y - 6);
    g.fill();
    g.fillStyle = "rgba(190,214,196,0.4)";
    g.fillRect(x - 11, y + 2.4, 22, 1);
  }
  halo(g, x, y + 6, 34, LAMP, 0.42);
}

/** The service entrance: a loading door in the side wall, iron-strapped timber piers and a worn dock plate. */
function serviceEntrance(g: G, art: Art, y: number, depth: number) {
  const img = slot(art, "entrance");
  if (img) {
    g.drawImage(img, -depth, y - C, depth + 16, C * 2);
    return;
  }
  // The dock plate: ribbed iron, polished down the middle by trolleys.
  beam(g, -depth, y - C / 2, depth - 1, C, { ...STEEL, light: "#8a8270", mid: "#5c564a" }, true);
  g.fillStyle = "rgba(0,0,0,0.3)";
  for (let k = -depth + 3; k < -3; k += 4) g.fillRect(k, y - C / 2 + 2, 1.4, C - 4);
  const gr = g.createLinearGradient(-depth, 0, 4, 0);
  gr.addColorStop(0, `rgba(${LAMP},0.85)`);
  gr.addColorStop(1, `rgba(${LAMP},0.06)`);
  g.fillStyle = gr;
  g.fillRect(-depth, y - C / 2, depth + 4, C);
  for (const s of [-1, 1]) {
    const py = s < 0 ? y - C / 2 - 20 : y + C / 2 + 2;
    g.fillStyle = "rgba(0,0,0,0.45)";
    g.fillRect(-depth + 2, py + 4, depth + 14, 18);
    beam(g, -depth, py, depth + 13, 18, TIMBER);
    g.strokeStyle = "rgba(255,214,150,0.35)";
    g.lineWidth = 0.9;
    g.strokeRect(-depth + 1, py + 1, depth + 11, 16);
    for (const k of [-depth + 3, 4]) {
      beam(g, k, py - 0.5, 4, 19, STEEL, true);
      g.fillStyle = "rgba(0,0,0,0.6)";
      for (const v of [4, 13]) g.fillRect(k + 1.2, py + v, 1.6, 1.6);
    }
    lantern(g, -6, py + 9, LAMP, TIMBER, 1.05);
  }
}

/** The way out: a round brass hatch let into a timber arch, lit round its rim, on a plank step. */
function hatch(g: G, art: Art, x: number, y: number, right: number) {
  const cx = Math.min(right - 35, x - 2);
  const painted = slot(art, "exit");
  halo(g, cx, y - 10, 74, LAMP, 0.4);
  contactShadow(g, cx, y + 23, 36, 6, 0.6);
  if (painted) {
    fitImage(g, painted, cx, y - 14, 70, 78);
    return;
  }
  // The arch, bolted together out of short timbers.
  g.lineWidth = 8;
  for (let k = 0; k < 7; k++) {
    g.strokeStyle = k % 2 ? TIMBER.mid : TIMBER.light;
    g.beginPath();
    g.arc(cx, y - 12, 34, Math.PI + (k * Math.PI) / 7, Math.PI + ((k + 1) * Math.PI) / 7 - 0.03);
    g.stroke();
  }
  for (const s of [-1, 1]) beam(g, cx + s * 34 - 4, y - 12, 8, 34, TIMBER, true);
  g.fillStyle = "#0d0805";
  g.beginPath();
  g.arc(cx, y - 12, 30, Math.PI, PI2);
  g.lineTo(cx + 30, y + 20);
  g.lineTo(cx - 30, y + 20);
  g.fill();
  halo(g, cx, y - 12, 38, LAMP, 0.55);
  g.strokeStyle = `rgba(${LAMP},0.8)`;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(cx, y - 12, 30, Math.PI, PI2);
  g.stroke();
  beam(g, cx - 37, y + 19, 74, 6, PINE);
  const img = art.annexHatch;
  if (ready(img)) fitImage(g, img, cx, y - 11, 66, 64);
  else {
    // Until the shared painting is in: a brass wheel on a round door.
    g.fillStyle = BRASS.mid;
    g.beginPath();
    g.arc(cx, y - 10, 25, 0, PI2);
    g.fill();
    g.strokeStyle = BRASS.dark;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, y - 10, 12, 0, PI2);
    for (let k = 0; k < 3; k++) {
      g.moveTo(cx - Math.cos((k * Math.PI) / 3) * 12, y - 10 - Math.sin((k * Math.PI) / 3) * 12);
      g.lineTo(cx + Math.cos((k * Math.PI) / 3) * 12, y - 10 + Math.sin((k * Math.PI) / 3) * 12);
    }
    g.stroke();
  }
}

// --- The floor ---

/** Worn boards of every length and age, drawn once across the whole room so that nothing repeats. */
function wornFloor(g: G, W: number, H: number) {
  const rand = rng(1907);
  g.fillStyle = "#17110b";
  g.fillRect(0, 0, W, H);
  const tones = ["#322a22", "#382f26", "#2e271f", "#3d3329", "#352d25", "#312b25"];
  for (let y = 0; y < H; ) {
    const h = 17 + Math.floor(rand() * 4) * 2;
    for (let x = -rand() * 170; x < W; ) {
      const l = 74 + rand() * 170;
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      g.fillRect(x, y, l - 1.2, h - 1.2);
      // Cupped by years of damp: a lit edge, a dark one.
      g.fillStyle = "rgba(255,226,184,0.055)";
      g.fillRect(x, y, l - 1.2, 1);
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.fillRect(x, y + h - 3.4, l - 1.2, 2.2);
      g.strokeStyle = "rgba(0,0,0,0.15)";
      g.lineWidth = 0.7;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const gy = y + 2 + rand() * (h - 5);
        g.moveTo(x + rand() * 16, gy);
        g.bezierCurveTo(x + l * 0.3, gy + (rand() - 0.5) * 4, x + l * 0.7, gy + (rand() - 0.5) * 4, x + l - 3 - rand() * 16, gy);
      }
      g.stroke();
      if (rand() < 0.3) {
        const kx = x + 12 + rand() * (l - 24);
        const ky = y + 5 + rand() * (h - 10);
        for (const [r, a] of [[4.4, 0.12], [2.8, 0.2], [1.3, 0.3]]) {
          g.fillStyle = `rgba(12,7,4,${a})`;
          g.beginPath();
          g.ellipse(kx, ky, r * 1.5, r, 0, 0, PI2);
          g.fill();
        }
      }
      g.fillStyle = "rgba(0,0,0,0.45)";
      for (const nx of [x + 3, x + l - 5]) for (const ny of [y + 4, y + h - 6]) g.fillRect(nx, ny, 1.3, 1.3);
      x += l;
    }
    y += h;
  }
  // Scuffs where trolleys turn, and old damp: broad and faint, across the boards.
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 34 + rand() * 80;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    const css = i % 3 ? "10,7,5" : "196,170,130";
    gr.addColorStop(0, `rgba(${css},${i % 3 ? 0.2 : 0.055})`);
    gr.addColorStop(1, `rgba(${css},0)`);
    g.save();
    g.translate(x, y);
    g.scale(1.5, 0.7);
    g.fillStyle = gr;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
}

designBoard("annex", {
  theme: {
    trim: TIMBER,
    runner: { hue: "#96502a", sat: 0.92 },
    wash: undefined,
    tile: undefined,
    floor(g, p) {
      const { w, h } = p.world;
      const painted = slot(p.art, "floor-boards");
      if (painted) layTile(g, painted, w, h, 384);
      else wornFloor(g, w, h);
    },
    drift: { warm: "255,214,150", cool: "10,9,10", a: 0.16 },
    glow: LAMP,
    lamps: HANGING.map(([x, y]) => ({ x, y, color: LAMP, r: 92, a: 0.24, flicker: 0.04 })),
    wall: (g, b, p) => storeWall(g, b, p.art),
  },
  ownExit: true,
  ground(g, p) {
    const { w: W, h: H } = p.world;
    // The roof's tie beams, as shadows on the floor.
    for (const x of [3.9 * C, 8.6 * C, 13.4 * C]) {
      const gr = g.createLinearGradient(x - 15, 0, x + 15, 0);
      gr.addColorStop(0, "rgba(4,3,2,0)");
      gr.addColorStop(0.5, "rgba(4,3,2,0.2)");
      gr.addColorStop(1, "rgba(4,3,2,0)");
      g.fillStyle = gr;
      g.fillRect(x - 15, 0, 30, H);
    }
    for (const [x, y] of STANDING) lampPool(g, x * C, (y + 0.5) * C, 112, 0.34, LAMP);
  },
  furniture(g, p, cells, dir) {
    const { art, world } = p;
    const left = new Set(cells.map(([c, r]) => `${c},${r}`));
    const paint = (name: string, x: number, y: number, w: number, h: number) => {
      const img = slot(art, name);
      if (img) fitImage(g, img, x + w / 2, y + C - 1 - h / 2, w, h);
      return Boolean(img);
    };
    for (const [c, r] of [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
      if (!left.has(`${c},${r}`)) continue;
      let n = 1;
      while (n < 3 && left.has(`${c + n},${r}`)) n++;
      const x = c * C;
      const y = r * C;
      // Nothing stands up into the carpet, so the fruit on it stay clear.
      const under = [...Array(n)].some((_, k) => world.pathCells.has(`${c + k},${r - 1}`));
      const lift = under ? 0 : r === 0 ? 20 : 12;
      const seed = c * 5 + r * 11 + 3;
      const d = (tiles: number) => dir(x + (tiles * C) / 2, y + C / 2);
      const tall = (h: number) => (under ? C - 2 : h);
      if (n === 3 && !under) {
        if (!paint("shelf-wide", x, y, C * 3, C + lift)) rack(g, x + 1, y, C * 3 - 2, lift, seed, d(3));
        const ladder = slot(art, "ladder");
        if (ladder && r) fitImage(g, ladder, x + C * 2.2, y + 16, 26, 62);
        else if (r) libraryLadder(g, x + C * 2.2, y - 12, y + C - 5, 14, seed);
      } else if (n >= 2 && c % 2 === 0) {
        n = 2;
        if (!paint("crates-covered", x, y, C * 2, tall(C + 4))) covered(g, x, y, d(2));
      } else if (n >= 2 && r > 5 && !left.has(`${c - 1},${r}`) && !cells.some(([a, b]) => a === c - 1 && b === r)) {
        n = 2;
        if (!paint("shelf", x, y, C * 2, tall(C + 8))) rack(g, x + 1, y, C * 2 - 2, lift, seed, d(2));
      } else if (left.has(`${c - 1},${r}`) || !left.has(`${c + 1},${r}`)) {
        n = 1;
        if (r % 4 === 0 && r) {
          if (!paint("bundles", x, y, C - 6, C - 2)) bundles(g, x, y, seed, d(1));
        } else if (!paint("cart", x, y, C, C)) {
          g.save();
          g.translate(x + C / 2 - 1, y + 27);
          g.scale(1.2, 1.2);
          bookCart(g, 0, 0, seed, d(1));
          g.restore();
        }
      } else {
        n = 1;
        if (!paint("crates", x, y, C, tall(C + 12))) crates(g, x, y, lift, seed, d(1));
      }
      for (let k = 0; k < n; k++) left.delete(`${c + k},${r}`);
    }
    const out = ways(world).find((q) => !q.entry);
    if (out) hatch(g, art, out.x, out.y, world.w);
  },
  dress(g, p) {
    const { art, world } = p;
    const way = ways(world)[0];
    if (way?.side === "l") serviceEntrance(g, art, way.y, 20);
    const lamp = slot(art, "lamp");
    for (const [x, y] of HANGING) hangingLamp(g, x * C, y, -54, lamp);
    for (const [x, y] of STANDING) if (world.shelfCells.has(`${Math.floor(x)},${Math.floor(y)}`)) lantern(g, x * C, y * C + 4, LAMP, TIMBER, 0.95);
    // Books that slid off the racks, along the foot of the wall.
    const fallen = slot(art, "books-fallen");
    for (const [x, n] of [[4.62, 3], [7.4, 2], [12.3, 3]]) {
      if (fallen) fitImage(g, fallen, x * C, 2, 24, 12);
      else heap(g, x * C, 8, 17, n, Math.round(x * 10) + 4);
    }
    g.fillStyle = "rgba(6,4,2,0.2)";
    roundRect(g, 0, 0, world.w, 9, 0);
    g.fill();
  },
  lights: (world): RoomLight[] => STANDING.filter(([x, y]) => world.shelfCells.has(`${Math.floor(x)},${Math.floor(y)}`)).map(([x, y]) => ({ x: x * C, y: y * C + 4, r: 74, color: LAMP, a: 0.2, flicker: 0.14 })),
  emitters: () =>
    HANGING.slice(0, 3).map(([x]) => ({
      count: 5,
      life: 9,
      color: LAMP,
      a: 0.26,
      size: 1.1,
      sway: 5,
      spawn: (rand: () => number) => ({ x: x * C + (rand() - 0.5) * 90, y: 8 + rand() * 60, vx: (rand() - 0.5) * 3, vy: 1.5 + rand() * 2 }),
    })),
});
