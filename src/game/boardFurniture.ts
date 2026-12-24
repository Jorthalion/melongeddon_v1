/**
 * Furniture and fittings for the 17 kit rooms' own designs (board*.ts), drawn in code. Pieces marked "run" fill
 * `w` px of one tile row from the tile's left edge (x) and top (y), so neighbouring blocked tiles read as one piece;
 * the rest stand centred. Each takes a seed, so no two come out alike.
 */
import { CELL } from "./engine";
import { rng, roundRect } from "./drawRoom.ts";
import { BRASS, brassLamp, castShadow, shelfBooks, type Dir } from "./roomLibrary.ts";
import { contactShadow } from "./roomProps.ts";
import { IRON, OAK, STEEL, STONE, WARMSTONE, WOOD, beam, boards, column, courses, halo, type Pal } from "./roomKit.ts";
import { cog, drawerBank } from "./roomBoards.ts";

type G = CanvasRenderingContext2D;
const C = CELL;
const PI2 = Math.PI * 2;

/** A run's shadow, and the box it stands in: its top seen from above, then its front. Returns the front's box. */
function carcass(g: G, x: number, y: number, w: number, dir: Dir, pal: Pal, top = -5, face = 5) {
  castShadow(g, x + w / 2, y + C - 4, w, 16, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.55, 5, 0.55);
  const foot = y + C - 3;
  g.fillStyle = pal.dark;
  g.fillRect(x + 1, y + face, w - 2, foot - y - face);
  beam(g, x, y + top, w, face - top, { ...pal, mid: pal.light, dark: pal.mid });
  g.fillStyle = "rgba(0,0,0,0.5)";
  g.fillRect(x + 1, y + face, w - 2, 1.4);
  beam(g, x, foot - 4, w, 4, pal);
  return { x: x + 3, y: y + face + 2, w: w - 6, h: foot - 6 - (y + face) };
}

/** Run: a bank of record drawers, boxes and scrolls left on top. */
export function drawers(g: G, x: number, y: number, w: number, seed: number, dir: Dir, pal: Pal = OAK, dw = 13) {
  const f = carcass(g, x, y, w, dir, pal);
  drawerBank(g, f.x, f.y, f.w, f.h, seed, dw, dw * 0.62, pal);
  const rand = rng(seed + 3);
  for (let k = 0; k < w / C; k++) {
    const cx = x + (k + 0.3 + rand() * 0.4) * C;
    const pick = rand();
    if (pick < 0.45) {
      // An archive box with its label.
      const bw = 15 + rand() * 6;
      g.fillStyle = "rgba(0,0,0,0.4)";
      g.fillRect(cx - bw / 2 + 1.5, y - 8, bw, 11);
      beam(g, cx - bw / 2, y - 11, bw, 11, { dark: "#3d3322", mid: "#6b5a3c", light: "#8a7650", edge: "" });
      g.fillStyle = "#d8cba4";
      g.fillRect(cx - 4, y - 8, 8, 4);
    } else if (pick < 0.8)
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ["#c9b586", "#b09a68", "#d6c597"][i];
        g.fillRect(cx - 10 + i, y - 2 - i * 2.6, 20 - i * 2, 2.6);
        g.fillStyle = "#5a1c22";
        g.fillRect(cx - 1, y - 2 - i * 2.6, 2, 2.6);
      }
  }
}

/** Run: a barred iron cabinet, locked. */
export function strongCase(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  const pal: Pal = { dark: "#17171c", mid: "#33343d", light: "#555864", edge: "#8d93a6" };
  const f = carcass(g, x, y, w, dir, pal);
  g.fillStyle = "#0b0a0d";
  g.fillRect(f.x, f.y, f.w, f.h);
  for (let k = 0; k < 2; k++) {
    const base = f.y + ((k + 1) * f.h) / 2 - 1.5;
    shelfBooks(g, f.x + 2, f.x + f.w - 2, base, f.h / 2 - 4, seed + k * 13, false);
    g.fillStyle = "#26262d";
    g.fillRect(f.x, base, f.w, 1.6);
  }
  g.strokeStyle = "#0a0a0d";
  g.lineWidth = 2.2;
  g.beginPath();
  for (let k = f.x + 5; k < f.x + f.w; k += 7) {
    g.moveTo(k, f.y);
    g.lineTo(k, f.y + f.h);
  }
  g.stroke();
  g.strokeStyle = "rgba(168,176,200,0.5)";
  g.lineWidth = 0.8;
  g.beginPath();
  for (let k = f.x + 4.6; k < f.x + f.w; k += 7) {
    g.moveTo(k, f.y);
    g.lineTo(k, f.y + f.h);
  }
  g.stroke();
  beam(g, f.x, f.y + f.h * 0.44, f.w, 3, pal);
  for (let k = 0; k < Math.round(w / C); k++) {
    const cx = x + (k + 0.5) * C;
    beam(g, cx - 5, f.y + f.h * 0.44 - 4, 10, 11, { dark: BRASS.dark, mid: BRASS.mid, light: BRASS.light, edge: BRASS.light });
    g.fillStyle = "#120c06";
    g.beginPath();
    g.arc(cx, f.y + f.h * 0.44, 1.6, 0, PI2);
    g.fill();
    g.fillRect(cx - 0.7, f.y + f.h * 0.44, 1.4, 4);
    if (k) beam(g, x + k * C - 2, y + 5, 4, C - 9, pal, true);
  }
}

/** Run: a glazed table case on brass legs, one treasure to a tile, lit from inside. */
export function displayCase(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + C - 4, w, 18, dir, 9, 0.4);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.55, 5, 0.55);
  const pal: Pal = { dark: "#22130d", mid: "#4a2c1c", light: "#6f452c", edge: BRASS.mid };
  for (const lx of [x + 4, x + w - 8]) {
    beam(g, lx, y + 34, 4, 11, { dark: BRASS.dark, mid: BRASS.mid, light: BRASS.light, edge: "" }, true);
  }
  beam(g, x + 2, y + 28, w - 4, 9, pal);
  g.fillStyle = BRASS.mid;
  g.fillRect(x + 2, y + 36, w - 4, 1.2);
  // The cloth bed, then the pieces.
  g.fillStyle = "#143226";
  g.fillRect(x + 3, y - 2, w - 6, 31);
  const glow = g.createLinearGradient(0, y - 2, 0, y + 29);
  glow.addColorStop(0, "rgba(255,226,160,0.2)");
  glow.addColorStop(1, "rgba(255,226,160,0.05)");
  g.fillStyle = glow;
  g.fillRect(x + 3, y - 2, w - 6, 31);
  const rand = rng(seed);
  const n = Math.round(w / C);
  for (let k = 0; k < n; k++) {
    const cx = x + (k + 0.5) * C;
    const cy = y + 14;
    const pick = Math.floor(rand() * 4);
    g.fillStyle = "rgba(0,0,0,0.4)";
    g.beginPath();
    g.ellipse(cx + 1, cy + 9, 14, 3.4, 0, 0, PI2);
    g.fill();
    if (pick === 0) {
      // A great folio, open.
      g.fillStyle = ["#5a1a24", "#22345a", "#24503a"][Math.floor(rand() * 3)];
      g.fillRect(cx - 16, cy - 8, 32, 17);
      for (const s of [-1, 1]) {
        g.fillStyle = s < 0 ? "#ecdfbd" : "#dccda6";
        g.fillRect(s < 0 ? cx - 14.5 : cx + 0.4, cy - 7, 14, 14.5);
        g.fillStyle = "rgba(80,54,30,0.55)";
        for (let i = 0; i < 5; i++) g.fillRect(s < 0 ? cx - 12.5 : cx + 2.5, cy - 4.5 + i * 2.3, 10, 0.7);
      }
      g.fillStyle = "#b8862c";
      g.fillRect(cx - 12.5, cy - 5, 3.6, 3.6);
    } else if (pick === 1) {
      // A closed binding, gilt corners and clasp.
      g.fillStyle = "#4c1420";
      g.fillRect(cx - 11, cy - 9, 22, 18);
      g.strokeStyle = BRASS.light;
      g.lineWidth = 1;
      g.strokeRect(cx - 8.5, cy - 6.5, 17, 13);
      g.fillStyle = BRASS.light;
      for (const [u, v] of [[-11, -9], [8, -9], [-11, 6], [8, 6]]) g.fillRect(cx + u, cy + v, 3, 3);
      g.beginPath();
      g.arc(cx, cy, 2.4, 0, PI2);
      g.fill();
    } else if (pick === 2) {
      // A scroll half unrolled.
      g.fillStyle = "#e2d3a6";
      g.fillRect(cx - 13, cy - 6, 26, 12);
      g.fillStyle = "rgba(80,54,30,0.5)";
      for (let i = 0; i < 4; i++) g.fillRect(cx - 10, cy - 3.6 + i * 2.2, 20, 0.7);
      for (const s of [-1, 1]) beam(g, cx + s * 14 - 2, cy - 8, 4, 16, { dark: BRASS.dark, mid: "#c8b27a", light: "#f0e2b4", edge: "" }, true);
    } else {
      // Three little books, spines up.
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ["#274a6a", "#6a2a30", "#3a5a34"][i];
        g.fillRect(cx - 14 + i * 9.5, cy - 7, 8.4, 14);
        g.fillStyle = BRASS.light;
        g.fillRect(cx - 14 + i * 9.5, cy - 4, 8.4, 1);
        g.fillRect(cx - 14 + i * 9.5, cy + 3, 8.4, 1);
      }
    }
  }
  // The glass: brass edges, a sheen.
  g.fillStyle = "rgba(210,232,240,0.07)";
  g.fillRect(x + 3, y - 4, w - 6, 33);
  g.strokeStyle = BRASS.light;
  g.lineWidth = 1.5;
  g.strokeRect(x + 3, y - 4, w - 6, 33);
  g.fillStyle = BRASS.mid;
  for (let k = 1; k < n; k++) g.fillRect(x + k * C - 0.8, y - 4, 1.6, 33);
  g.save();
  g.beginPath();
  g.rect(x + 3, y - 4, w - 6, 33);
  g.clip();
  g.strokeStyle = "rgba(235,245,255,0.16)";
  g.lineWidth = 4;
  g.beginPath();
  for (let k = 0; k < n; k++) {
    g.moveTo(x + k * C + 8, y + 30);
    g.lineTo(x + k * C + 26, y - 5);
  }
  g.stroke();
  g.restore();
}

/** A stone plinth with something on it: 0 a bust, 1 an urn, 2 an armillary sphere, 3 a stack of folios. */
export function plinth(g: G, cx: number, y: number, seed: number, dir: Dir, pal: Pal = WARMSTONE, kind = seed % 4) {
  castShadow(g, cx, y + C - 6, 28, 14, dir, 11, 0.44);
  contactShadow(g, cx, y + C - 4, 21, 6, 0.6);
  beam(g, cx - 17, y + 38, 34, 7, pal);
  beam(g, cx - 13, y + 20, 26, 19, pal);
  g.strokeStyle = "rgba(0,0,0,0.3)";
  g.lineWidth = 1;
  g.strokeRect(cx - 9.5, y + 24, 19, 11);
  beam(g, cx - 16, y + 15, 32, 6, { ...pal, mid: pal.light });
  const lit = "#d2c8b4";
  const mid = "#a0957f";
  const dark = "#5e5648";
  if (kind === 0) {
    const gr = g.createLinearGradient(cx - 8, 0, cx + 8, 0);
    gr.addColorStop(0, lit);
    gr.addColorStop(0.55, mid);
    gr.addColorStop(1, dark);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - 11, y + 16);
    g.quadraticCurveTo(cx - 11, y + 8, cx - 3.5, y + 6);
    g.lineTo(cx + 3.5, y + 6);
    g.quadraticCurveTo(cx + 11, y + 8, cx + 11, y + 16);
    g.fill();
    g.beginPath();
    g.ellipse(cx, y - 0.5, 5.6, 7, 0, 0, PI2);
    g.fill();
    g.fillStyle = "rgba(40,34,26,0.5)";
    g.fillRect(cx - 3.4, y - 1.4, 2.2, 1.2);
    g.fillRect(cx + 1.2, y - 1.4, 2.2, 1.2);
    g.beginPath();
    g.arc(cx, y - 3.5, 5.8, Math.PI, 0);
    g.fill();
  } else if (kind === 1) {
    const gr = g.createLinearGradient(cx - 10, 0, cx + 10, 0);
    gr.addColorStop(0, lit);
    gr.addColorStop(0.5, mid);
    gr.addColorStop(1, dark);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - 4, y + 15);
    g.quadraticCurveTo(cx - 13, y + 8, cx - 9, y - 2);
    g.lineTo(cx + 9, y - 2);
    g.quadraticCurveTo(cx + 13, y + 8, cx + 4, y + 15);
    g.fill();
    beam(g, cx - 10.5, y - 5, 21, 3.4, { dark: mid, mid: lit, light: "#efe7d6", edge: "" });
    g.fillStyle = BRASS.mid;
    g.fillRect(cx - 11, y + 4, 22, 1.4);
  } else if (kind === 2) {
    g.fillStyle = BRASS.dark;
    g.fillRect(cx - 1.4, y + 7, 2.8, 9);
    g.strokeStyle = BRASS.mid;
    g.lineWidth = 1.7;
    for (const [a, b, rot] of [[11, 11, 0], [11, 3.6, 0.4], [3.6, 11, 0.4], [11, 5.6, -0.6]]) {
      g.beginPath();
      g.ellipse(cx, y - 1, a, b, rot, 0, PI2);
      g.stroke();
    }
    g.strokeStyle = BRASS.light;
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(cx - 0.6, y - 1.6, 11, Math.PI * 0.9, Math.PI * 1.7);
    g.stroke();
    g.fillStyle = BRASS.light;
    g.beginPath();
    g.arc(cx, y - 1, 2.6, 0, PI2);
    g.fill();
  } else {
    const rand = rng(seed);
    for (let i = 0; i < 4; i++) {
      const w = 25 - i * 2.4;
      g.fillStyle = ["#5c1c26", "#22365c", "#6a5228", "#2b4a36"][(seed + i) % 4];
      g.fillRect(cx - w / 2 + (rand() - 0.5) * 3, y + 11 - i * 4.6, w, 4.4);
      g.fillStyle = "rgba(230,205,140,0.5)";
      g.fillRect(cx - w / 2 + 4, y + 11 - i * 4.6, 1.2, 4.4);
    }
  }
}

/** A tall clock: dial, pendulum window. */
export function longClock(g: G, cx: number, y: number, seed: number, dir: Dir, pal: Pal = WOOD) {
  castShadow(g, cx, y + C - 6, 26, 14, dir, 13, 0.46);
  contactShadow(g, cx, y + C - 3, 19, 5, 0.6);
  // Kept low enough to leave the tile behind it plainly free.
  g.save();
  g.translate(cx, y + 45);
  g.scale(0.92, 0.76);
  g.translate(-cx, -y - 45);
  beam(g, cx - 13, y + 37, 26, 8, pal);
  beam(g, cx - 10, y + 6, 20, 32, pal);
  beam(g, cx - 14, y - 14, 28, 22, pal);
  g.fillStyle = pal.light;
  g.beginPath();
  g.moveTo(cx - 15, y - 13);
  g.quadraticCurveTo(cx, y - 26, cx + 15, y - 13);
  g.fill();
  g.fillStyle = "#e8dcba";
  g.beginPath();
  g.arc(cx, y - 3, 8.2, 0, PI2);
  g.fill();
  g.strokeStyle = BRASS.mid;
  g.lineWidth = 1.5;
  g.stroke();
  g.strokeStyle = "#241812";
  g.lineWidth = 1;
  g.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI2;
    g.moveTo(cx + Math.cos(a) * 6, y - 3 + Math.sin(a) * 6);
    g.lineTo(cx + Math.cos(a) * 7.2, y - 3 + Math.sin(a) * 7.2);
  }
  // Every clock in the room tells a different time.
  for (const [a, l] of [[seed * 1.7, 5.6], [seed * 0.9 + 1, 3.6]]) {
    g.moveTo(cx, y - 3);
    g.lineTo(cx + Math.cos(a) * l, y - 3 + Math.sin(a) * l);
  }
  g.stroke();
  g.fillStyle = "#0c0806";
  g.fillRect(cx - 6, y + 11, 12, 23);
  g.strokeStyle = BRASS.mid;
  g.lineWidth = 0.9;
  g.strokeRect(cx - 6, y + 11, 12, 23);
  g.fillStyle = BRASS.mid;
  const sway = (seed % 5) - 2;
  g.fillRect(cx - 0.4 + sway * 0.4, y + 11, 0.9, 14);
  g.fillStyle = BRASS.light;
  g.beginPath();
  g.arc(cx + sway, y + 27, 3, 0, PI2);
  g.fill();
  g.restore();
}

/** Run: a cabinet of keys, hundreds of them, each on its hook. */
export function keyCabinet(g: G, x: number, y: number, w: number, seed: number, dir: Dir, pal: Pal = WOOD) {
  const f = carcass(g, x, y, w, dir, pal);
  g.fillStyle = "#2a1f36";
  g.fillRect(f.x, f.y, f.w, f.h);
  const rand = rng(seed);
  for (let r = 0; r < 3; r++)
    for (let k = f.x + 5; k < f.x + f.w - 2; k += 7) {
      if (rand() < 0.13) continue;
      const yy = f.y + 4 + r * (f.h / 3);
      g.strokeStyle = rand() < 0.6 ? BRASS.mid : rand() < 0.5 ? "#9aa0aa" : "#6e5030";
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(k, yy, 1.9, 0, PI2);
      g.moveTo(k, yy + 1.9);
      g.lineTo(k, yy + 7);
      g.moveTo(k, yy + 5);
      g.lineTo(k + 1.8, yy + 5);
      g.moveTo(k, yy + 7);
      g.lineTo(k + 1.8, yy + 7);
      g.stroke();
    }
  g.strokeStyle = BRASS.mid;
  g.lineWidth = 1;
  g.strokeRect(f.x, f.y, f.w, f.h);
}

/** Leaves: a clump of fronds (0), broad leaves (1), a clipped bush (2) or spikes (3), lit from the top left. */
export function foliage(g: G, cx: number, cy: number, r: number, seed: number, kind = seed % 4, tint = 0) {
  const rand = rng(seed);
  const tones = tint ? ["#142a24", "#1f4034", "#2f5a48", "#4a7a62"] : ["#12281a", "#1f4425", "#316334", "#54884a"];
  if (kind === 0) {
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * PI2 + rand() * 0.3;
      const l = r * (0.75 + rand() * 0.4);
      const ex = cx + Math.cos(a) * l;
      const ey = cy + Math.sin(a) * l * 0.72;
      const mx = cx + Math.cos(a) * l * 0.55;
      const my = cy + Math.sin(a) * l * 0.4 - r * 0.32;
      g.strokeStyle = tones[Math.min(3, Math.floor(i / 5) + (rand() < 0.4 ? 1 : 0))];
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(mx, my, ex, ey);
      // Leaflets along the frond.
      for (let k = 0.3; k < 1; k += 0.12) {
        const px = (1 - k) * (1 - k) * cx + 2 * (1 - k) * k * mx + k * k * ex;
        const py = (1 - k) * (1 - k) * cy + 2 * (1 - k) * k * my + k * k * ey;
        const s = r * 0.24 * (1.1 - k);
        g.moveTo(px - Math.sin(a) * s, py + Math.cos(a) * s);
        g.lineTo(px + Math.cos(a) * s * 0.5, py + Math.sin(a) * s * 0.5);
        g.lineTo(px + Math.sin(a) * s, py - Math.cos(a) * s);
      }
      g.stroke();
    }
  } else if (kind === 1) {
    for (let i = 0; i < 17; i++) {
      const a = rand() * PI2;
      const l = r * (1 - i / 22);
      const x = cx + Math.cos(a) * l * 0.62;
      const y = cy + Math.sin(a) * l * 0.5;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = tones[Math.min(3, Math.floor(i / 5))];
      g.beginPath();
      g.ellipse(0, 0, r * 0.42, r * 0.2, 0, 0, PI2);
      g.fill();
      g.strokeStyle = "rgba(190,226,160,0.28)";
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(-r * 0.38, 0);
      g.lineTo(r * 0.4, 0);
      g.stroke();
      g.restore();
    }
  } else if (kind === 2) {
    for (let i = 0; i < r * 7; i++) {
      const a = rand() * PI2;
      const l = Math.sqrt(rand()) * r;
      const x = cx + Math.cos(a) * l;
      const y = cy + Math.sin(a) * l * 0.85;
      const up = (cx - x + (cy - y) * 1.6) / r;
      g.fillStyle = tones[Math.max(0, Math.min(3, Math.floor(1.6 + up * 1.2 + (rand() - 0.5) * 1.3)))];
      g.beginPath();
      g.ellipse(x, y, 2.6, 1.7, rand() * 3, 0, PI2);
      g.fill();
    }
  } else {
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 2.7;
      const l = r * (0.7 + rand() * 0.6);
      g.fillStyle = tones[Math.floor(rand() * 4)];
      g.beginPath();
      g.moveTo(cx - 2, cy + r * 0.3);
      g.quadraticCurveTo(cx + Math.cos(a) * l * 0.4, cy + Math.sin(a) * l * 0.7, cx + Math.cos(a) * l, cy + Math.sin(a) * l);
      g.quadraticCurveTo(cx + Math.cos(a) * l * 0.55, cy + Math.sin(a) * l * 0.5, cx + 2, cy + r * 0.3);
      g.fill();
    }
  }
}

/** Run: a long planter (stone, brick or iron) with a different plant every tile. */
export function trough(g: G, x: number, y: number, w: number, seed: number, dir: Dir, pal: Pal = STONE, blooms = 0.35, tint = 0) {
  castShadow(g, x + w / 2, y + C - 5, w, 18, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.55, 5, 0.55);
  courses(g, x + 2, y + 25, w - 4, 19, [pal.mid, pal.mid, pal.light], pal.dark, 9.5, 21, seed);
  beam(g, x, y + 19, w, 7, { ...pal, mid: pal.light });
  g.fillStyle = "#1b130d";
  g.fillRect(x + 4, y + 16, w - 8, 5);
  const rand = rng(seed + 7);
  for (let k = 0; k < Math.round(w / C); k++) {
    const cx = x + (k + 0.5) * C;
    foliage(g, cx, y + 9, 23 + rand() * 4, seed + k * 11, Math.floor(rand() * 4), tint);
    if (rand() < blooms) {
      const css = ["#d8d2ee", "#c9a4d8", "#e2c06a"][Math.floor(rand() * 3)];
      for (let i = 0; i < 6; i++) {
        g.fillStyle = css;
        g.beginPath();
        g.arc(cx + (rand() - 0.5) * 30, y + 9 + (rand() - 0.5) * 18, 1.7, 0, PI2);
        g.fill();
      }
    }
  }
}

/** A terracotta pot with a big plant. */
export function bigPot(g: G, cx: number, y: number, seed: number, dir: Dir, tint = 0) {
  castShadow(g, cx, y + C - 8, 32, 18, dir, 11, 0.42);
  contactShadow(g, cx, y + C - 5, 20, 6, 0.55);
  const gr = g.createLinearGradient(cx - 13, 0, cx + 13, 0);
  gr.addColorStop(0, "#9a5a3a");
  gr.addColorStop(0.5, "#70402a");
  gr.addColorStop(1, "#381d13");
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(cx - 13, y + 22);
  g.lineTo(cx - 9, y + 43);
  g.lineTo(cx + 9, y + 43);
  g.lineTo(cx + 13, y + 22);
  g.fill();
  beam(g, cx - 15, y + 18, 30, 6, { dark: "#4a281a", mid: "#80492f", light: "#a8653f", edge: "" });
  foliage(g, cx, y + 9, 22, seed, seed % 2 ? 0 : 1, tint);
}

/** Run: a potting bench: pots and seedlings, a cloche, a can, tools. */
export function pottingBench(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + C - 5, w, 18, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 3, w * 0.55, 5, 0.5);
  for (const lx of [x + 4, x + w - 8]) beam(g, lx, y + 20, 4, 25, IRON, true);
  // Sacks and pots under it.
  const rand = rng(seed);
  g.fillStyle = "#0b1210";
  g.fillRect(x + 8, y + 26, w - 16, 16);
  for (let k = x + 13; k < x + w - 14; k += 13) {
    g.fillStyle = rand() < 0.5 ? "#6a3c28" : "#5c5038";
    roundRect(g, k, y + 31, 11, 11, 3);
    g.fill();
  }
  boards(g, x + 1, y + 6, w - 2, 15, OAK, 12, seed);
  beam(g, x, y + 20, w, 5, IRON);
  for (let k = 0; k < Math.round((w / C) * 2); k++) {
    const cx = x + 13 + k * 23;
    const pick = rand();
    if (pick < 0.62) {
      beam(g, cx - 6, y + 6, 12, 10, { dark: "#4a281a", mid: "#80492f", light: "#a8653f", edge: "" });
      foliage(g, cx, y + 1, 9 + rand() * 4, seed + k * 5, Math.floor(rand() * 4));
    } else if (pick < 0.82) {
      // A glass cloche over a seedling.
      foliage(g, cx, y + 8, 6, seed + k, 1);
      g.fillStyle = "rgba(190,230,226,0.16)";
      g.strokeStyle = "rgba(205,238,232,0.6)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(cx - 9, y + 16);
      g.lineTo(cx - 9, y + 4);
      g.arc(cx, y + 4, 9, Math.PI, 0);
      g.lineTo(cx + 9, y + 16);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      // The watering can.
      beam(g, cx - 7, y + 3, 13, 12, STEEL);
      g.strokeStyle = STEEL.light;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(cx + 6, y + 12);
      g.lineTo(cx + 14, y + 2);
      g.moveTo(cx - 6, y + 3);
      g.quadraticCurveTo(cx, y - 8, cx + 5, y + 3);
      g.stroke();
    }
  }
}

/** Run: a clipped hedge, one piece however long, flat on top. */
export function hedge(g: G, x: number, y: number, w: number, h: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + h - 5, w, 16, dir, 9, 0.45);
  contactShadow(g, x + w / 2, y + h - 3, w * 0.55, 5, 0.5);
  const front = y + h * 0.5;
  g.fillStyle = "#0b150d";
  roundRect(g, x + 1, y - 2, w - 2, h - 1, 5);
  g.fill();
  g.save();
  roundRect(g, x + 1, y - 4, w - 2, h + 1, 6);
  g.clip();
  const rand = rng(seed);
  for (let i = 0; i < (w * h) / 8; i++) {
    const px = x + rand() * w;
    const py = y - 4 + rand() * h;
    const onTop = py < front;
    const tones = onTop ? ["#23452a", "#2f5a32", "#3d6e3c", "#568a4c"] : ["#0f2014", "#162e1b", "#1f3d24", "#2a4d2c"];
    g.fillStyle = tones[Math.floor(rand() * 4)];
    g.beginPath();
    g.ellipse(px, py, 2.9, 1.8, rand() * 3, 0, PI2);
    g.fill();
  }
  const gr = g.createLinearGradient(0, front - 3, 0, front + 5);
  gr.addColorStop(0, "rgba(180,214,170,0.22)");
  gr.addColorStop(0.4, "rgba(4,10,6,0.45)");
  gr.addColorStop(1, "rgba(4,10,6,0)");
  g.fillStyle = gr;
  g.fillRect(x, front - 3, w, 8);
  g.restore();
}

/** Run: a stone bench against the wall. */
export function stoneBench(g: G, x: number, y: number, w: number, seed: number, dir: Dir, pal: Pal = STONE) {
  castShadow(g, x + w / 2, y + C - 6, w, 16, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 4, w * 0.55, 5, 0.5);
  courses(g, x + 2, y - 3, w - 4, 20, [pal.mid, pal.light, pal.mid], pal.dark, 10, 26, seed);
  beam(g, x, y - 6, w, 5, { ...pal, mid: pal.light });
  g.fillStyle = "#0b0c11";
  g.fillRect(x + 4, y + 30, w - 8, 13);
  const n = Math.round(w / C);
  for (let k = 0; k <= n; k++) beam(g, Math.min(x + w - 9, Math.max(x + 1, x + k * C - 4)), y + 28, 8, 17, pal, true);
  beam(g, x, y + 16, w, 9, { dark: pal.mid, mid: pal.light, light: pal.edge, edge: "" });
  beam(g, x, y + 25, w, 5, pal);
}

/** Run: heavy squared timbers on bearers, strapped with iron. */
export function timbers(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + C - 6, w, 18, dir, 10, 0.44);
  contactShadow(g, x + w / 2, y + C - 4, w * 0.55, 5, 0.55);
  for (const k of [0.16, 0.76]) beam(g, x + w * k, y + 36, 9, 9, WOOD);
  const rand = rng(seed);
  for (let k = 0; k < 3; k++) {
    const off = rand() * 6;
    const yy = y - 2 + k * 13;
    beam(g, x + off, yy, w - off - rand() * 5, 12.5, k % 2 ? OAK : { dark: "#26190f", mid: "#4d3420", light: "#74512f", edge: "" });
    g.strokeStyle = "rgba(20,10,4,0.35)";
    g.lineWidth = 0.7;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const gy = yy + 3 + rand() * 7;
      g.moveTo(x + off + 3, gy);
      g.lineTo(x + w - 7, gy + (rand() - 0.5) * 2);
    }
    g.stroke();
    // End grain on the left end.
    g.fillStyle = "#a07a4c";
    g.fillRect(x + off, yy + 0.5, 3, 11.5);
  }
  for (const k of [0.24, 0.8]) beam(g, x + w * k, y - 3, 4, 41, STEEL, true);
}

/** A frame of clockwork standing on the floor. */
export function clockwork(g: G, x: number, y: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2, y + C - 6, 42, 18, dir, 11, 0.46);
  contactShadow(g, x + C / 2, y + C - 4, 27, 6, 0.6);
  beam(g, x + 2, y + 38, C - 4, 8, OAK);
  g.fillStyle = "#0d0b0a";
  g.fillRect(x + 6, y - 5, C - 12, 44);
  cog(g, x + 20, y + 12, 13, 13, seed, "#8a6c36");
  cog(g, x + 33, y + 27, 9, 10, seed * 0.7, "#6d5630");
  cog(g, x + 14, y + 31, 6.5, 8, seed * 1.3, "#a5813f");
  for (const lx of [x + 3, x + C - 8]) beam(g, lx, y - 7, 5, 47, OAK, true);
  beam(g, x + 1, y - 9, C - 2, 6, OAK);
}

/** A coil of bell rope and a counterweight on its hook. */
export function ropeAndWeight(g: G, x: number, y: number, seed: number, dir: Dir) {
  const cx = x + 18;
  const cy = y + 30;
  castShadow(g, x + C / 2, y + C - 7, 38, 18, dir, 9, 0.42);
  contactShadow(g, x + C / 2, y + C - 5, 25, 7, 0.55);
  for (let k = 5; k >= 0; k--) {
    g.strokeStyle = k % 2 ? "#8c7448" : "#a88d5a";
    g.lineWidth = 3.4;
    g.beginPath();
    g.ellipse(cx, cy - (5 - k) * 1.5, 16 - (5 - k) * 0.7, 8.5 - (5 - k) * 0.3, 0, 0, PI2);
    g.stroke();
    g.strokeStyle = "rgba(40,28,12,0.45)";
    g.lineWidth = 0.7;
    g.stroke();
  }
  const wx = x + 36;
  beam(g, wx - 7, y + 12, 15, 30, { dark: "#16171a", mid: "#33363c", light: "#5b6069", edge: "" }, true);
  beam(g, wx - 8, y + 9, 17, 4, STEEL);
  g.strokeStyle = STEEL.light;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(wx + 0.5, y + 5, 4, 0, PI2);
  g.stroke();
  g.strokeStyle = "#a88d5a";
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(cx + 8, cy - 8);
  g.quadraticCurveTo(x + 27, y - 8 - (seed % 4), wx, y + 1);
  g.stroke();
}

/** Run: a steel sorting rack, every pigeonhole holding parcels or books. */
export function sortRack(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  const f = carcass(g, x, y, w, dir, STEEL, -4, 3);
  g.fillStyle = "#0e1112";
  g.fillRect(f.x, f.y, f.w, f.h);
  const rand = rng(seed);
  const n = Math.round(w / 16);
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) {
      const cw = f.w / n;
      const ch = f.h / 2;
      const X = f.x + k * cw;
      const foot = f.y + (r + 1) * ch - 2;
      if (rand() < 0.55) {
        const h = ch * (0.45 + rand() * 0.35);
        beam(g, X + 2.5, foot - h, cw - 5, h, rand() < 0.5 ? { dark: "#4a3822", mid: "#8a6c42", light: "#ad8c5a", edge: "" } : { dark: "#3a3d38", mid: "#78796a", light: "#a3a28c", edge: "" });
        g.fillStyle = "rgba(240,230,205,0.8)";
        g.fillRect(X + cw / 2 - 2.5, foot - h + 3, 5, 3);
      } else if (rand() < 0.85) shelfBooks(g, X + 2, X + cw - 2, foot, ch - 5, seed + r * 9 + k * 5, false);
      beam(g, X - 0.8, f.y, 1.8, f.h, STEEL, true);
    }
  beam(g, f.x, f.y + f.h / 2 - 2, f.w, 2, STEEL);
  // Coloured routing tabs, one a tile.
  for (let k = 0; k < Math.round(w / C); k++) {
    g.fillStyle = ["#b08a34", "#4d7f8c", "#8c5a3a", "#6f8450"][(seed + k) % 4];
    g.fillRect(x + (k + 0.5) * C - 8, y - 1.5, 16, 3.4);
  }
}

/** Run: a sorting machine: hopper, rollers, a chute, a dial. */
export function sorter(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  const pal: Pal = { dark: "#23302c", mid: "#41574f", light: "#678077", edge: "#a0b4aa" };
  const f = carcass(g, x, y, w, dir, pal, 6, 21);
  // Rollers along the bed.
  for (let k = x + 4; k < x + w - 5; k += 7) beam(g, k, y + 7, 5.4, 13, { dark: "#22282a", mid: "#69757a", light: "#a8b4b8", edge: "" }, true);
  // The hopper.
  g.fillStyle = pal.mid;
  g.beginPath();
  g.moveTo(x + 5, y - 12);
  g.lineTo(x + 35, y - 12);
  g.lineTo(x + 28, y + 8);
  g.lineTo(x + 12, y + 8);
  g.fill();
  g.fillStyle = "#0b0f0e";
  g.fillRect(x + 8, y - 11, 24, 4);
  shelfBooks(g, x + 9, x + 31, y - 7, 8, seed, false);
  beam(g, x + 4, y - 8, 32, 3, pal);
  for (let k = 0; k < Math.round(w / C); k++) {
    const cx = x + (k + 0.5) * C;
    g.fillStyle = "#0c1110";
    g.fillRect(cx - 15, f.y + 2, 17, f.h - 4);
    g.fillStyle = "#e6dcc0";
    g.beginPath();
    g.arc(cx + 12, f.y + f.h / 2, 5, 0, PI2);
    g.fill();
    g.strokeStyle = BRASS.mid;
    g.lineWidth = 1.2;
    g.stroke();
    g.strokeStyle = "#5a1a16";
    g.beginPath();
    g.moveTo(cx + 12, f.y + f.h / 2);
    g.lineTo(cx + 12 + Math.cos(seed + k) * 4, f.y + f.h / 2 - Math.abs(Math.sin(seed + k)) * 4);
    g.stroke();
    cog(g, cx - 6.5, f.y + f.h / 2, 5.6, 8, seed + k, "#7c8a86", "#1a2220");
  }
}

/** Parcels on a pallet, tied with string. */
export function parcels(g: G, x: number, y: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2, y + C - 6, 42, 18, dir, 9, 0.42);
  contactShadow(g, x + C / 2, y + C - 4, 27, 6, 0.55);
  for (let k = 0; k < 4; k++) beam(g, x + 4 + k * 11, y + 38, 8, 6, OAK);
  beam(g, x + 3, y + 35, C - 6, 4, OAK);
  const rand = rng(seed);
  const box = (bx: number, foot: number, w: number, h: number) => {
    const p: Pal = rand() < 0.6 ? { dark: "#46341f", mid: "#86683f", light: "#b08f5e", edge: "" } : { dark: "#34383a", mid: "#6a7072", light: "#959c9c", edge: "" };
    g.fillStyle = p.light;
    g.fillRect(bx, foot - h - 5, w, 6);
    beam(g, bx, foot - h, w, h, p);
    g.strokeStyle = "rgba(236,222,190,0.6)";
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(bx + w * 0.4, foot - h - 5);
    g.lineTo(bx + w * 0.4, foot);
    g.moveTo(bx, foot - h * 0.5);
    g.lineTo(bx + w, foot - h * 0.5);
    g.stroke();
    g.fillStyle = "#e8dfc6";
    g.fillRect(bx + w * 0.55, foot - h + 2.5, w * 0.32, 4);
  };
  box(x + 5, y + 36, 20, 16 + rand() * 4);
  box(x + 26, y + 36, 17, 12 + rand() * 4);
  box(x + 9 + rand() * 8, y + 13, 19, 10);
}

/** Barrels, hooped; the front one has a tap. */
export function barrels(g: G, x: number, y: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2, y + C - 6, 42, 18, dir, 9, 0.42);
  contactShadow(g, x + C / 2, y + C - 4, 26, 6, 0.55);
  const one = (cx: number, foot: number, w: number, h: number) => {
    const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    gr.addColorStop(0, "#5a4028");
    gr.addColorStop(0.35, "#7a5a3a");
    gr.addColorStop(1, "#251609");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - w * 0.42, foot - h);
    g.quadraticCurveTo(cx - w * 0.6, foot - h / 2, cx - w * 0.42, foot);
    g.lineTo(cx + w * 0.42, foot);
    g.quadraticCurveTo(cx + w * 0.6, foot - h / 2, cx + w * 0.42, foot - h);
    g.fill();
    for (const k of [0.16, 0.8]) beam(g, cx - w * 0.49, foot - h + h * k, w * 0.98, 3, STEEL);
    g.fillStyle = "#4a3420";
    g.beginPath();
    g.ellipse(cx, foot - h, w * 0.42, w * 0.17, 0, 0, PI2);
    g.fill();
    g.strokeStyle = STEEL.mid;
    g.lineWidth = 1.6;
    g.stroke();
  };
  one(x + 31, y + 33, 23, 30);
  one(x + 16 + (seed % 3), y + 44, 25, 31);
}

/** A stout boiler: riveted drum, gauge, firebox door glowing a little. */
export function boiler(g: G, x: number, y: number, seed: number, dir: Dir) {
  castShadow(g, x + C / 2, y + C - 6, 42, 20, dir, 11, 0.46);
  contactShadow(g, x + C / 2, y + C - 4, 27, 7, 0.6);
  const gr = g.createLinearGradient(x + 4, 0, x + C - 4, 0);
  gr.addColorStop(0, "#54605e");
  gr.addColorStop(0.3, "#7a8784");
  gr.addColorStop(1, "#1a2120");
  g.fillStyle = gr;
  roundRect(g, x + 5, y - 6, C - 10, 48, 11);
  g.fill();
  for (const k of [4, 27]) {
    beam(g, x + 4, y + k, C - 8, 3, STEEL);
    g.fillStyle = "rgba(0,0,0,0.5)";
    for (let i = x + 8; i < x + C - 6; i += 6) g.fillRect(i, y + k + 0.9, 1.3, 1.3);
  }
  g.fillStyle = "#e6dcc0";
  g.beginPath();
  g.arc(x + C / 2, y + 16, 6, 0, PI2);
  g.fill();
  g.strokeStyle = BRASS.mid;
  g.lineWidth = 1.8;
  g.stroke();
  g.strokeStyle = "#7a1a14";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x + C / 2, y + 16);
  g.lineTo(x + C / 2 + Math.cos(seed) * 4.4, y + 16 - Math.abs(Math.sin(seed)) * 4.4);
  g.stroke();
  g.fillStyle = "#120a08";
  g.fillRect(x + 13, y + 32, 22, 9);
  g.fillStyle = "#a55322";
  for (let i = 0; i < 4; i++) g.fillRect(x + 15 + i * 5, y + 34, 2.6, 5);
  g.fillStyle = "#14191a";
  for (const lx of [x + 7, x + C - 13]) g.fillRect(lx, y + 41, 6, 5);
}

/** Run: a pipe manifold on a rack: verticals, valves, a leak stain. */
export function manifold(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  castShadow(g, x + w / 2, y + C - 6, w, 16, dir, 9, 0.42);
  contactShadow(g, x + w / 2, y + C - 4, w * 0.55, 5, 0.55);
  courses(g, x + 2, y + 34, w - 4, 11, ["#3c4644", "#46514e"], "#161b1a", 5.5, 14, seed);
  const rand = rng(seed);
  for (let k = x + 9; k < x + w - 4; k += 12) {
    const copper = rand() < 0.5;
    beam(g, k - 3.5, y - 4, 7, 39, copper ? { dark: "#3a2014", mid: "#7c4c30", light: "#b07a50", edge: "" } : { dark: "#1c2826", mid: "#466058", light: "#789288", edge: "" }, true);
    beam(g, k - 5, y + 2 + rand() * 6, 10, 4, STEEL);
    if (rand() < 0.55) {
      const vy = y + 16 + rand() * 9;
      g.strokeStyle = "#a83e2c";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(k, vy, 5, 0, PI2);
      g.moveTo(k - 5, vy);
      g.lineTo(k + 5, vy);
      g.moveTo(k, vy - 5);
      g.lineTo(k, vy + 5);
      g.stroke();
    }
  }
  for (const yy of [y - 5, y + 28]) beam(g, x + 1, yy, w - 2, 6, { dark: "#26302e", mid: "#54645f", light: "#879a94", edge: "" });
}

/** A great pillar with a banner of the house down its front. */
export function bannerPillar(g: G, cx: number, y: number, dir: Dir, cloth = "#4c2470") {
  castShadow(g, cx, y + C - 6, 42, 20, dir, 18, 0.52);
  contactShadow(g, cx, y + C - 3, 30, 8, 0.7);
  g.save();
  g.translate(cx, y + 45);
  g.scale(0.95, 0.68);
  g.translate(-cx, -y - 45);
  column(g, cx, y - 32, 32, 74, WARMSTONE);
  beam(g, cx - 22, y + 37, 44, 8, WARMSTONE);
  g.fillStyle = "rgba(0,0,0,0.4)";
  g.fillRect(cx - 8.5, y - 20, 20, 46);
  const fall = g.createLinearGradient(cx - 10, 0, cx + 10, 0);
  fall.addColorStop(0, cloth);
  fall.addColorStop(1, "#1a0c1c");
  g.fillStyle = fall;
  g.beginPath();
  g.moveTo(cx - 10, y - 22);
  g.lineTo(cx + 10, y - 22);
  g.lineTo(cx + 10, y + 29);
  g.lineTo(cx, y + 21);
  g.lineTo(cx - 10, y + 29);
  g.fill();
  g.strokeStyle = "rgba(214,176,96,0.75)";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(cx - 8, y - 20);
  g.lineTo(cx - 8, y + 25);
  g.lineTo(cx, y + 18.5);
  g.lineTo(cx + 8, y + 25);
  g.lineTo(cx + 8, y - 20);
  g.stroke();
  // An open book over a chevron, the library's badge.
  g.fillStyle = "#d8b468";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx, y - 5);
    g.quadraticCurveTo(cx + s * 3, y - 8, cx + s * 6, y - 6);
    g.lineTo(cx + s * 6, y + 1);
    g.quadraticCurveTo(cx + s * 3, y - 1, cx, y + 2);
    g.fill();
  }
  g.fillStyle = cloth;
  g.fillRect(cx - 0.5, y - 5, 1, 7);
  g.strokeStyle = "#d8b468";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(cx - 5, y + 7);
  g.lineTo(cx, y + 11);
  g.lineTo(cx + 5, y + 7);
  g.stroke();
  beam(g, cx - 12, y - 24, 24, 2.8, { dark: BRASS.dark, mid: BRASS.mid, light: BRASS.light, edge: "" });
  g.restore();
}

/** A worn, patterned rug: border of keys, a lozenge field, a medallion. Muted, so nothing on it competes with the carpet. */
export function rug(g: G, x: number, y: number, w: number, h: number, seed: number, field: string, inner: string, thread = "#8d7547") {
  g.fillStyle = "rgba(4,2,1,0.4)";
  roundRect(g, x - 1.5, y - 0.5, w + 3, h + 3.5, 2);
  g.fill();
  g.strokeStyle = "rgba(190,172,136,0.4)";
  g.lineWidth = 0.7;
  g.beginPath();
  for (let yy = y + 2; yy < y + h; yy += 2.6) {
    g.moveTo(x - 3, yy);
    g.lineTo(x, yy);
    g.moveTo(x + w, yy);
    g.lineTo(x + w + 3, yy);
  }
  g.stroke();
  g.fillStyle = field;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = thread;
  g.globalAlpha = 0.55;
  g.lineWidth = 1;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  g.strokeRect(x + 11, y + 11, w - 22, h - 22);
  // The border: small lozenges, turn about.
  g.fillStyle = thread;
  const mark = (cx: number, cy: number) => {
    g.beginPath();
    g.moveTo(cx - 3, cy);
    g.lineTo(cx, cy - 2.2);
    g.lineTo(cx + 3, cy);
    g.lineTo(cx, cy + 2.2);
    g.fill();
  };
  for (let k = x + 13; k < x + w - 9; k += 10) for (const yy of [y + 7, y + h - 7]) mark(k, yy);
  for (let k = y + 17; k < y + h - 13; k += 10) for (const xx of [x + 7, x + w - 7]) mark(xx, k);
  g.globalAlpha = 1;
  g.fillStyle = inner;
  g.fillRect(x + 12, y + 12, w - 24, h - 24);
  g.beginPath();
  g.rect(x + 12, y + 12, w - 24, h - 24);
  g.clip();
  g.strokeStyle = thread;
  g.globalAlpha = 0.2;
  g.beginPath();
  for (let k = -h; k < w; k += 15) {
    g.moveTo(x + k, y);
    g.lineTo(x + k + h, y + h);
    g.moveTo(x + k + h, y);
    g.lineTo(x + k, y + h);
  }
  g.stroke();
  const cx = x + w / 2;
  const cy = y + h / 2;
  for (const [k, css, a] of [[1, field, 0.95], [0.78, thread, 0.4], [0.7, inner, 1], [0.36, field, 0.95], [0.16, thread, 0.5]] as const) {
    g.globalAlpha = a;
    g.fillStyle = css;
    g.beginPath();
    g.moveTo(cx - w * 0.3 * k, cy);
    g.quadraticCurveTo(cx - w * 0.1 * k, cy - h * 0.09 * k, cx, cy - h * 0.36 * k);
    g.quadraticCurveTo(cx + w * 0.1 * k, cy - h * 0.09 * k, cx + w * 0.3 * k, cy);
    g.quadraticCurveTo(cx + w * 0.1 * k, cy + h * 0.09 * k, cx, cy + h * 0.36 * k);
    g.quadraticCurveTo(cx - w * 0.1 * k, cy + h * 0.09 * k, cx - w * 0.3 * k, cy);
    g.fill();
  }
  g.restore();
  // Wear.
  const rand = rng(seed);
  for (let i = 0; i < (w * h) / 26; i++) {
    g.fillStyle = rand() < 0.65 ? "rgba(8,6,6,0.2)" : "rgba(214,200,164,0.07)";
    g.fillRect(x + rand() * (w - 3), y + rand() * (h - 1), 1.5 + rand() * 2.5, 0.8);
  }
}

/** Candle flames' places on a candelabra standing at (cx, y): the design lights them. */
export const CANDLES: Array<[number, number]> = [[-12, -7], [0, -13], [12, -7]];
/** A standing iron candelabra, three candles (its flames are live). */
export function candelabra(g: G, cx: number, y: number, dir: Dir) {
  castShadow(g, cx, y + C - 8, 24, 12, dir, 12, 0.4);
  contactShadow(g, cx, y + C - 6, 14, 5, 0.55);
  g.strokeStyle = "#17120f";
  g.lineWidth = 4;
  const trace = () => {
    g.beginPath();
    g.moveTo(cx, y + 40);
    g.lineTo(cx, y - 2);
    g.moveTo(cx - 12, y + 4);
    g.quadraticCurveTo(cx - 12, y + 15, cx, y + 15);
    g.quadraticCurveTo(cx + 12, y + 15, cx + 12, y + 4);
    g.moveTo(cx - 10, y + 43);
    g.lineTo(cx, y + 36);
    g.lineTo(cx + 10, y + 43);
    g.stroke();
  };
  trace();
  g.strokeStyle = BRASS.mid;
  g.lineWidth = 2;
  trace();
  // A stone foot, so its tile reads as taken.
  beam(g, cx - 17, y + 35, 34, 10, WARMSTONE);
  beam(g, cx - 11, y + 28, 22, 8, WARMSTONE);
  for (const [dx, dy] of CANDLES) {
    beam(g, cx + dx - 4, y + dy + 10, 8, 2.4, { dark: BRASS.dark, mid: BRASS.mid, light: BRASS.light, edge: "" });
    beam(g, cx + dx - 1.8, y + dy + 2, 3.6, 8, { dark: "#a89a78", mid: "#dccfae", light: "#f6edd4", edge: "" }, true);
  }
}

/** A lamp on a small round table. */
export function lampTable(g: G, cx: number, y: number, dir: Dir) {
  castShadow(g, cx, y + C - 8, 26, 12, dir, 8, 0.4);
  contactShadow(g, cx, y + C - 6, 17, 5, 0.5);
  beam(g, cx - 2, y + 24, 4, 17, WOOD, true);
  beam(g, cx - 8, y + 39, 16, 4, WOOD);
  g.fillStyle = WOOD.dark;
  g.beginPath();
  g.ellipse(cx, y + 25, 17, 7.5, 0, 0, PI2);
  g.fill();
  g.fillStyle = WOOD.light;
  g.beginPath();
  g.ellipse(cx, y + 23, 17, 7.5, 0, 0, PI2);
  g.fill();
  brassLamp(g, cx, y + 21, 1.15);
  halo(g, cx, y + 12, 24, "255,196,110", 0.22);
}

/** One flame, flickering; still when `t` holds still. */
export function flame(g: G, x: number, y: number, t: number, k = 1, seed = 0) {
  const f = 1 + 0.14 * Math.sin(t * 9 + seed * 2.1) + 0.08 * Math.sin(t * 23 + seed);
  const lean = Math.sin(t * 3.1 + seed) * 0.8 * k;
  g.fillStyle = "rgba(255,150,50,0.85)";
  g.beginPath();
  g.moveTo(x - 1.9 * k, y);
  g.quadraticCurveTo(x - 1.9 * k, y - 4 * k * f, x + lean, y - 8 * k * f);
  g.quadraticCurveTo(x + 1.9 * k, y - 4 * k * f, x + 1.9 * k, y);
  g.fill();
  g.fillStyle = "rgba(255,244,200,0.95)";
  g.beginPath();
  g.ellipse(x, y - 1.8 * k, 1.1 * k, 2.4 * k * f, 0, 0, PI2);
  g.fill();
}
