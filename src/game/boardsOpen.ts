/** The rooms with the night in them: the Cloister, the Greenhouse, the Bell Tower and the Courtyard. */
import { BOARDS, CELL } from "./engine";
import { ready, rng } from "./drawRoom.ts";
import { castShadow, lampPool, type Dir } from "./roomLibrary.ts";
import { contactShadow } from "./roomProps.ts";
import { drawStatue } from "./drawSiege.ts";
import { bigPot, clockwork, foliage, hedge, pottingBench, ropeAndWeight, stoneBench, timbers, trough } from "./boardFurniture.ts";
import { cog } from "./roomBoards.ts";
import { STONE, beam, designBoard, runs, shaft, type Pal } from "./roomKit.ts";

type G = CanvasRenderingContext2D;
const C = CELL;
type Cell = [number, number];

/** Runs down the two side walls first (a hedge that turns a corner), then along the rows. */
function sides(cells: Cell[], last: number): { down: Array<[number, number, number]>; rest: Cell[] } {
  const has = new Set(cells.map(([c, r]) => `${c},${r}`));
  const down: Array<[number, number, number]> = [];
  for (const c of [0, last])
    for (let r = 0; r < 40; r++) {
      let n = 0;
      while (has.has(`${c},${r + n}`)) n++;
      if (n >= 2) {
        down.push([c, r, n]);
        for (let k = 0; k < n; k++) has.delete(`${c},${r + k}`);
      }
      r += n;
    }
  return { down, rest: cells.filter(([c, r]) => has.has(`${c},${r}`)) };
}

/** A statue on its plinth: the painted one when it's there. */
function statue(g: G, art: Partial<Record<string, HTMLImageElement>>, c: number, r: number, dir: Dir) {
  const img = art.statue;
  if (!ready(img)) return drawStatue(g, c, r);
  const cx = (c + 0.5) * C;
  castShadow(g, cx, (r + 1) * C - 6, 30, 16, dir, 16, 0.5);
  contactShadow(g, cx, (r + 1) * C - 4, 21, 6, 0.6);
  const h = C + 12;
  const w = (h * img.naturalWidth) / img.naturalHeight;
  g.drawImage(img, cx - w / 2, (r + 1) * C - 2 - h, w, h);
}

/** Grass and moss creeping out from an edge. */
function moss(g: G, x: number, y: number, w: number, h: number, seed: number, n: number, a = 0.5) {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const u = (rand() + rand()) / 2;
    const v = (rand() + rand()) / 2;
    g.fillStyle = `rgba(${["34,58,36", "46,74,44", "28,50,38", "60,88,52"][Math.floor(rand() * 4)]},${(a * (0.4 + rand() * 0.6)).toFixed(2)})`;
    g.beginPath();
    g.ellipse(x + u * w, y + v * h, 2.6 + rand() * 3, 1.4 + rand() * 1.4, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
}

// --- The Cloister: moonlight through a stone arcade, a mossy garth in the middle ---

designBoard("loop", {
  theme: { tile: { art: "floorCourtyard", dim: 0.36, size: 300, even: 1 }, wash: ["#767c8a", 0.62] },
  ground(g, p) {
    const n = Math.round((p.world.w + 36) / 62);
    const w = (p.world.w + 36) / n;
    for (let i = 0; i < n; i++) shaft(g, -18 + i * w + 8, 0, w - 16, 190 + (i % 2) * 24, 62, "196,214,255", 0.62, 1);
    // The garth inside the walk: moss between the flags.
    moss(g, 6.8 * C, 4.8 * C, 8.4 * C, 1.4 * C, 3, 300, 0.42);
    moss(g, 6.8 * C, 6.8 * C, 8.4 * C, 2.4 * C, 4, 420, 0.42);
    // A flagged border along the walls.
    g.strokeStyle = "rgba(190,204,240,0.16)";
    g.lineWidth = 1.6;
    g.strokeRect(1.12 * C, 1.12 * C, p.world.w - 2.24 * C, p.world.h - 2.24 * C);
  },
  furniture(g, p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 3 + r * 7;
      if (n === 3 && c > 3 && c < 15 && r === 0) trough(g, x, y, n * C, seed, d, STONE, 0.5, 1);
      else if (n >= 2) stoneBench(g, x, y, n * C, seed, d);
      else if (r === 3 || r === 10) statue(g, p.art, c, r, d);
      else trough(g, x, y, C, seed, d, STONE, 0.5, 1);
    }
  },
  dress(g, p) {
    const rand = rng(5);
    for (const [x, y, w, h] of [[-18, 60, 18, 120], [p.world.w, 400, 18, 170], [120, -46, 60, 40], [700, -46, 80, 40]])
      for (let i = 0; i < 80; i++) {
        g.fillStyle = ["#1c3328", "#274536", "#335a42"][Math.floor(rand() * 3)];
        g.beginPath();
        g.ellipse(x + rand() * w, y + rand() * h, 2.6, 1.8, rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
  },
  emitters: (world) => [
    { count: 12, life: 12, color: "206,220,255", a: 0.26, size: 1.2, sway: 7, spawn: (rand) => ({ x: rand() * world.w, y: rand() * 200, vx: 2, vy: 3 }) },
  ],
});

// --- The Greenhouse: glass overhead, wet stone, and everything growing ---

designBoard("greenhouse", {
  theme: { tile: { art: "floorGreenhouse", dim: 0.34, size: 300, even: 1 }, wash: ["#686f66", 0.82], drift: { warm: "214,230,206", cool: "6,16,18", a: 0.32 } },
  ground(g, p) {
    const { w: W, h: H } = p.world;
    // The roof's ribs lie across the floor between panes of moonlight.
    for (let i = 0; i < 8; i++) shaft(g, i * 2.9 * C - 60, 0, 2.4 * C, H * 0.95, 130, "206,236,232", 0.4, 3);
    // Damp: darker, glossier stone near the beds and walls.
    const rand = rng(64);
    for (let i = 0; i < 12; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 26 + rand() * 36;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(8,26,26,0.4)");
      gr.addColorStop(0.75, "rgba(8,26,26,0.28)");
      gr.addColorStop(1, "rgba(8,26,26,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
      g.strokeStyle = "rgba(196,240,230,0.14)";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(x, y, r * 0.5, r * 0.2, 0, Math.PI, Math.PI * 1.7);
      g.stroke();
    }
    moss(g, 0, -8, W, 70, 8, 260, 0.6);
    moss(g, 0, H - 60, W, 70, 9, 260, 0.6);
    // A brass water pipe along the walls, with its taps.
    g.strokeStyle = "rgba(0,0,0,0.4)";
    g.lineWidth = 5;
    g.strokeRect(5, 7, W - 10, H - 12);
    g.strokeStyle = "#7a5c34";
    g.lineWidth = 3;
    g.strokeRect(4, 4, W - 8, H - 8);
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 3;
      if (n === 1) seed % 3 ? bigPot(g, x + C / 2, y, seed, d) : trough(g, x, y, C, seed, d, STONE);
      else if (seed % 2) pottingBench(g, x, y, n * C, seed, d);
      else trough(g, x, y, n * C, seed, d, { dark: "#241712", mid: "#5a3a2c", light: "#7c5440", edge: "" });
    }
  },
  dress(g, p) {
    // Leaves leaning in over the walls: they frame the room and cover no tile.
    const { w: W, h: H } = p.world;
    for (const [x, y, r, s] of [[-16, 40, 26, 3], [-18, 250, 22, 8], [W + 16, 120, 24, 12], [W + 18, 430, 26, 7], [-14, H + 8, 26, 4], [W * 0.36, H + 16, 20, 5], [W * 0.72, H + 16, 22, 9], [210, -48, 24, 16], [640, -50, 26, 20], [930, -48, 22, 24]])
      foliage(g, x, y, r, s, s % 2 ? 0 : 1);
  },
  ambient(g, p) {
    // Condensation running down the glass.
    g.fillStyle = "rgba(214,246,240,0.5)";
    for (let i = 0; i < 9; i++) {
      const k = (p.t * (0.1 + (i % 3) * 0.04) + i * 0.37) % 1;
      g.fillRect(((i * 0.618) % 1) * p.world.w, -42 + 30 * k * k, 1.2, 3.4);
    }
  },
  emitters: (world) => [
    { count: 14, life: 13, color: "190,236,214", a: 0.15, size: 2.6, sway: 12, spawn: (rand) => ({ x: rand() * world.w, y: world.h * (0.3 + rand() * 0.7), vx: 2, vy: -5 }) },
  ],
});

// --- The Bell Tower: timber, iron and the slow machinery that drives the bell ---

const OLD: Pal = { dark: "#1c130c", mid: "#3e2b1b", light: "#5f452d", edge: "" };
designBoard("belltower", {
  theme: { tile: { art: "floorBelltower", dim: 0.3, size: 300, even: 1 } },
  ground(g, p) {
    const { w: W, h: H } = p.world;
    // Moonlight from the louvres, broken by the slats.
    const n = Math.round((W + 36) / 84);
    const w = (W + 36) / n;
    for (let i = 1; i < n; i += 2)
      for (let k = 0; k < 6; k++) shaft(g, -18 + i * w + w / 2 - 17 + k * 11, k * 34, 34, 21, 7, "186,206,255", 0.6, 1);
    const [bc, br] = BOARDS.belltower.bell ?? [10, 8];
    const cx = (bc + 1) * C;
    const cy = (br + 1) * C;
    // The great cross-beams overhead, seen as the shadows they throw.
    g.save();
    g.translate(cx, cy);
    for (const a of [0.42, -0.42]) {
      g.save();
      g.rotate(a);
      g.fillStyle = "rgba(4,4,8,0.26)";
      g.fillRect(-900, -15, 1800, 30);
      g.fillStyle = "rgba(4,4,8,0.14)";
      g.fillRect(-900, -20, 1800, 40);
      g.restore();
    }
    g.restore();
    // The bell's own stage: a ring of boards bound in iron.
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.beginPath();
    g.ellipse(cx, cy + 12, 86, 66, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(cx, cy + 8, 82, 62, 0, 0, Math.PI * 2);
    g.clip();
    const rand = rng(17);
    for (let y = cy - 60; y < cy + 74; y += 13) beam(g, cx - 90, y, 180, 12.4, rand() < 0.5 ? OLD : { ...OLD, mid: "#46311f" });
    g.fillStyle = "rgba(6,5,8,0.32)";
    g.fillRect(cx - 90, cy - 70, 180, 150);
    g.restore();
    g.strokeStyle = "#4a4d55";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(cx, cy + 8, 82, 62, 0, 0, Math.PI * 2);
    g.stroke();
    lampPool(g, cx, cy, 150, 0.34, "255,206,130");
    // The striking train let into the floor behind each stair.
    for (const [x, y, s] of [[6.6 * C, 8.1 * C, 1], [15.4 * C, 8.1 * C, -1]]) {
      g.save();
      g.globalAlpha = 0.5;
      cog(g, x, y, 34, 22, 0.1 * s, "#4c4434", "#17130e");
      cog(g, x + 37 * s, y + 25, 16, 11, 0.2, "#5a4d34", "#17130e");
      g.restore();
    }
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 3;
      if (n >= 2) timbers(g, x, y, n * C, seed, d);
      else if (c === 0 || c === 21) r % 3 === 0 ? ropeAndWeight(g, x, y, seed, d) : r % 3 === 1 ? clockwork(g, x, y, seed, d) : timbers(g, x, y, C, seed, d);
      else if (r === 3) clockwork(g, x, y, seed, d);
      else ropeAndWeight(g, x, y, seed, d);
    }
  },
  dress(g, p) {
    // Ropes and braces against the back wall, over its stone.
    const W = p.world.w;
    for (const x of [2.2, 8.4, 13.6, 19.8]) {
      g.strokeStyle = "#8f7748";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x * C, -50);
      g.quadraticCurveTo(x * C + 3, -20, x * C, 4);
      g.stroke();
      g.fillStyle = "#a83232";
      g.fillRect(x * C - 2.4, -10, 4.8, 10);
    }
    beam(g, -18, -50, W + 36, 9, OLD);
  },
  ambient(g, p) {
    // The clock train in the wall turns, a tooth at a time.
    const n = Math.round((p.world.w + 36) / 84);
    const w = (p.world.w + 36) / n;
    const tick = Math.floor(p.t) + Math.min(1, (p.t % 1) * 5);
    for (let i = 0; i < n; i += 2) {
      const x = -18 + i * w;
      const y = -41;
      cog(g, x + w * 0.38, y + 18.5, 13, 12, tick * 0.26 + 0.2);
      cog(g, x + w * 0.68, y + 15.5, 9, 9, -tick * 0.35 + 0.5, "#8a6c38");
    }
  },
  emitters: (world) => [
    { count: 12, life: 10, color: "200,214,255", a: 0.28, size: 1.2, sway: 5, spawn: (rand) => ({ x: rand() * world.w, y: rand() * 220, vx: 1, vy: 4 }) },
  ],
});

// --- The Courtyard: outside at last, the library's lit windows behind, hedges and grass round the flags ---

designBoard("courtyard", {
  theme: { tile: { art: "floorCourtyard", dim: 0.28, size: 330, even: 1 }, wash: ["#66727c", 0.5] },
  ground(g, p) {
    const { w: W, h: H } = p.world;
    // Grass verges under the hedges, thinning into the paving.
    for (const [x, y, w, h, n] of [[-10, -14, W + 20, 78, 900], [-10, H - 64, W + 20, 78, 900], [-22, 0, 84, H, 620], [W - 62, 0, 84, H, 620]]) moss(g, x, y, w, h, Math.round(x + y + 60), n, 0.72);
    // Open moonlight from the left, warm light from the windows.
    const moon = g.createLinearGradient(0, 0, W * 0.7, H);
    moon.addColorStop(0, "rgba(170,194,255,0.34)");
    moon.addColorStop(0.55, "rgba(150,176,240,0.1)");
    moon.addColorStop(1, "rgba(10,14,34,0.3)");
    g.save();
    g.globalCompositeOperation = "soft-light";
    g.fillStyle = moon;
    g.fillRect(0, 0, W, H);
    g.restore();
    const n = Math.round((W + 36) / 88);
    const w = (W + 36) / n;
    for (let i = 0; i < n; i++) if (i % 3 !== 1) shaft(g, -18 + i * w + w * 0.28 - 11, 0, 22, 120, -10, "255,196,110", 0.6, 2);
    // A ring of setts round the fountain.
    const [fc, fr] = BOARDS.courtyard.fountain ?? [10, 7];
    const cx = (fc + 1) * C;
    const cy = (fr + 1) * C;
    const rand = rng(41);
    for (const [r, len] of [[70, 34], [82, 40]])
      for (let k = 0; k < len; k++) {
        const a = (k / len) * Math.PI * 2;
        g.save();
        g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.86);
        g.rotate(a);
        g.fillStyle = ["#4d5563", "#596271", "#444b58"][Math.floor(rand() * 3)];
        g.fillRect(-5, -5.4, 10, 10.8);
        g.fillStyle = "rgba(210,224,255,0.14)";
        g.fillRect(-5, -5.4, 10, 1);
        g.restore();
      }
  },
  furniture(g, p, cells, dir) {
    const at = new Set((BOARDS.courtyard.statues ?? []).map(([c, r]) => `${c},${r}`));
    const green = cells.filter(([c, r]) => !at.has(`${c},${r}`));
    const { down, rest } = sides(green, 21);
    for (const [c, r, n] of runs(rest, 9)) hedge(g, c * C, r * C, n * C, C, c + r * 5, dir((c + n / 2) * C, (r + 0.5) * C));
    for (const [c, r, n] of down) hedge(g, c * C, r * C, C, n * C, c + r * 7, dir((c + 0.5) * C, (r + n / 2) * C));
    for (const [c, r] of cells) if (at.has(`${c},${r}`)) statue(g, p.art, c, r, { x: 0.6, y: 0.8 });
  },
  emitters: (world) => [
    { count: 10, life: 12, color: "196,212,255", a: 0.24, size: 1.2, sway: 9, spawn: (rand) => ({ x: rand() * world.w, y: rand() * world.h, vx: 4, vy: 1 }) },
  ],
});
