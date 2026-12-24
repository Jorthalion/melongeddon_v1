/** The working rooms: both Archives, the Compact Stacks, the Sorting Room and the Flooded Basement. */
import { BOARDS, CELL } from "./engine";
import { rng, texture, type Emitter } from "./drawRoom.ts";
import { bookCart, cardCatalogue, lampPool, shelfBooks } from "./roomLibrary.ts";
import { crate } from "./roomProps.ts";
import { barrels, boiler, drawers, manifold, parcels, sortRack, sorter, strongCase } from "./boardFurniture.ts";
import { STEEL, beam, designBoard, plankFloor, runs, type Pal } from "./roomKit.ts";

type G = CanvasRenderingContext2D;
const C = CELL;

// --- Archive A: records in drawers, floor to ceiling. Its dark is a rule: drawDark() goes over all of this ---

designBoard("archive", {
  theme: {
    floor: (g, p) => plankFloor(g, p.world.w, p.world.h, ["#50392a", "#58412d", "#493424", "#5f4731"], "#2a1c12", 19, 61),
    wash: undefined,
  },
  ground(g) {
    // Painted shelf-marks on the boards, half worn away.
    g.fillStyle = "rgba(226,208,164,0.2)";
    for (let c = 1; c < 16; c += 3) {
      g.fillRect(c * C + 4, 9.55 * C, 26, 2);
      g.fillRect(c * C + 4, 9.68 * C, 15, 1.4);
    }
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const x = c * C;
      const d = dir(x + (n * C) / 2, (r + 0.5) * C);
      if (n === 1) cardCatalogue(g, x + 1, r * C + 2, C - 2, c + r, d, [3]);
      else drawers(g, x, r * C, n * C, c * 3 + r * 7, d, { dark: "#3a2a1a", mid: "#775b3a", light: "#a58253", edge: "#c0a060" }, r % 2 ? 13 : 17);
    }
  },
});

// --- Archive B: the restricted collection, behind bars ---

designBoard("archiveB", {
  theme: {
    floor(g, p) {
      // Slate slabs, each its own size of grey.
      const rand = rng(212);
      g.fillStyle = "#1d1e25";
      g.fillRect(0, 0, p.world.w, p.world.h);
      for (let y = 0; y < p.world.h; y += 42)
        for (let x = -rand() * 60; x < p.world.w; ) {
          const l = 62 + rand() * 40;
          g.fillStyle = ["#4a4d5b", "#525564", "#444754", "#5a5d6c"][Math.floor(rand() * 4)];
          g.fillRect(x, y, l - 1.6, 40.4);
          g.fillStyle = "rgba(220,226,255,0.07)";
          g.fillRect(x, y, l - 1.6, 1);
          g.fillStyle = `rgba(0,0,0,${(rand() * 0.12).toFixed(3)})`;
          g.fillRect(x + rand() * l * 0.5, y + rand() * 20, l * 0.4, 16);
          x += l;
        }
    },
    wash: undefined,
  },
  ground(g) {
    // An iron grating down each side of the room, over the level below.
    g.fillStyle = "rgba(4,4,8,0.55)";
    g.fillRect(6 * C, 12 * C + 12, 9 * C, 24);
    g.fillStyle = "rgba(140,148,172,0.35)";
    for (let x = 6 * C + 5; x < 15 * C; x += 9) g.fillRect(x, 12 * C + 12, 2.4, 24);
    g.strokeStyle = "rgba(140,148,172,0.45)";
    g.lineWidth = 2;
    g.strokeRect(6 * C, 12 * C + 12, 9 * C, 24);
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) strongCase(g, c * C, r * C, n * C, c * 5 + r * 3, dir((c + n / 2) * C, (r + 0.5) * C));
  },
});

// --- The Compact Stacks: whole rows of steel shelving that roll on rails ---

designBoard("compact", {
  theme: { tile: { art: "floorCompact", dim: 0.38, size: 300, even: 1 }, wash: ["#66706e", 0.6] },
  ground(g, p) {
    for (const bay of BOARDS[p.world.hud.map].bays ?? []) {
      const x0 = bay.cols[0] * C;
      const x1 = (bay.cols[1] + 1) * C;
      const y0 = bay.rows[0] * C;
      const y1 = (bay.rows[1] + 1) * C;
      // The sunk bed, four rails with their sleepers, hazard ticks at the ends.
      g.fillStyle = "rgba(8,12,13,0.42)";
      g.fillRect(x0 - 5, y0 - 7, x1 - x0 + 10, y1 - y0 + 14);
      g.strokeStyle = "rgba(150,166,166,0.4)";
      g.lineWidth = 1.6;
      g.strokeRect(x0 - 5, y0 - 7, x1 - x0 + 10, y1 - y0 + 14);
      for (let y = y0 + 4; y < y1; y += 16) {
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(x0, y, x1 - x0, 3);
      }
      for (const k of [0.09, 0.36, 0.64, 0.91]) beam(g, x0 + (x1 - x0) * k - 3, y0 - 7, 6, y1 - y0 + 14, { dark: "#23292b", mid: "#66737a", light: "#b4c0c4", edge: "" }, true);
      g.fillStyle = "rgba(196,164,70,0.45)";
      for (let x = x0; x < x1; x += 16) for (const y of [y0 - 6, y1 + 2]) g.fillRect(x, y, 9, 3.4);
      // The drive chain from the crank to its bay.
      const [cc, cr] = bay.crank;
      g.strokeStyle = "rgba(168,128,60,0.5)";
      g.lineWidth = 2.4;
      g.setLineDash([3, 2]);
      g.beginPath();
      g.moveTo((cc + 0.5) * C, cr * C + 10);
      g.lineTo((cc + 0.5) * C, y1 + 4);
      g.stroke();
      g.setLineDash([]);
      lampPool(g, (x0 + x1) / 2, y0 + 10, 190, 0.34, "206,234,228");
    }
  },
  bay(g, x, y, w, row) {
    const pic = texture(`kit:row:${w}:${row % 4}`, w * 2, C * 2, (k) => {
      k.scale(2, 2);
      rollingRow(k, w, 40 + (row % 4) * 31);
    });
    if (pic) g.drawImage(pic, x, y, w, C);
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const d = dir((c + n / 2) * C, (r + 0.5) * C);
      if (n === 1) drawers(g, c * C, r * C, C, c + r * 3, d, STEEL, 15);
      else if (c % 2) sortRack(g, c * C, r * C, n * C, c + r, d);
      else drawers(g, c * C, r * C, n * C, c * 3 + r, d, STEEL, 15);
    }
  },
});

// --- The Sorting Room: returns come in, and go out again on time ---

designBoard("sorting", {
  ground(g, p) {
    const { w: W, h: H } = p.world;
    // Concrete: expansion joints, trolley tracks, old lane paint.
    g.strokeStyle = "rgba(0,0,0,0.4)";
    g.lineWidth = 1.4;
    g.beginPath();
    for (let x = 4 * C; x < W; x += 4.5 * C) {
      g.moveTo(x, 0);
      g.lineTo(x, H);
    }
    for (let y = 3.5 * C; y < H; y += 3.5 * C) {
      g.moveTo(0, y);
      g.lineTo(W, y);
    }
    g.stroke();
    g.fillStyle = "rgba(206,172,84,0.2)";
    for (let x = 14; x < W - 14; x += 30) {
      g.fillRect(x, 1.35 * C, 17, 3.4);
      g.fillRect(x, 12.6 * C, 17, 3.4);
    }
    const rand = rng(33);
    g.strokeStyle = "rgba(8,8,8,0.14)";
    g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const bend = (rand() - 0.5) * 160;
      for (const off of [0, 13]) {
        g.beginPath();
        g.moveTo(x, y + off);
        g.quadraticCurveTo(x + 90, y + bend + off, x + 200, y + bend * 0.6 + off);
        g.stroke();
      }
    }
    for (const x of [4, 11, 18]) lampPool(g, x * C, 3.2 * C, 190, 0.34, "220,234,255");
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 3 + r * 5;
      if (r === 0 || n === 3) sortRack(g, x, y, n * C, seed, d);
      else if (n === 2 && r > 5 && r < 11) sorter(g, x, y, n * C, seed, d);
      else if (n === 2) {
        parcels(g, x, y, seed, d);
        c % 3 ? bookCart(g, x + C * 1.5, y + C / 2 + 1, seed, d) : sortRack(g, x + C, y, C, seed, d);
      } else if (r === 1) bookCart(g, x + C / 2, y + C / 2 + 1, seed, d);
      else if (r === 6 || r === 12) parcels(g, x, y, seed, d);
      else sortRack(g, x, y, C, seed, d);
    }
  },
});

// --- The Flooded Basement: pipes, boilers, and water finding its level ---

const PIPE: Pal = { dark: "#241812", mid: "#5a4232", light: "#94704e", edge: "" };
/** Where the pipes drip: x in tiles, how far down it falls, when. */
const DRIPS: Array<[number, number, number]> = [[4.4, 74, 0], [9.7, 66, 1.3], [14.4, 128, 2.1], [2.5, 210, 0.7], [6.6, 128, 2.9]];
designBoard("basement", {
  theme: { below: "dark" },
  ground(g, p) {
    const { world } = p;
    const rand = rng(909);
    for (const [x, y] of DRIPS) {
      // Each drip has made its puddle.
      const gr = g.createRadialGradient(x * C, y, 0, x * C, y, 34);
      gr.addColorStop(0, "rgba(24,48,54,0.75)");
      gr.addColorStop(0.8, "rgba(16,34,40,0.55)");
      gr.addColorStop(1, "rgba(16,34,40,0)");
      g.fillStyle = gr;
      g.save();
      g.translate(0, y);
      g.scale(1, 0.5);
      g.translate(0, -y);
      g.fillRect(x * C - 36, y - 36, 72, 72);
      g.restore();
      g.strokeStyle = "rgba(190,224,224,0.22)";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(x * C - 4, y - 3, 17, 6, 0, Math.PI, Math.PI * 1.7);
      g.stroke();
    }
    // Moss and tide-stain along the lowest channel.
    for (const [key, h] of world.heights) {
      if (h !== "low") continue;
      const [c, r] = key.split(",").map(Number);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "58,92,62" : "120,168,164"},${(0.06 + rand() * 0.1).toFixed(3)})`;
        g.beginPath();
        g.ellipse((c + rand()) * C, (r + rand()) * C, 6 + rand() * 12, 2 + rand() * 4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 3;
      if (r === 0) manifold(g, x, y, n * C, seed, d);
      else if (n >= 2) {
        boiler(g, x, y, seed, d);
        for (let k = 1; k < n; k++) barrels(g, x + k * C, y, seed + k, d);
      } else if (r % 2) barrels(g, x, y, seed, d);
      else crate(g, x + C / 2, y + C - 8, seed, 0.5);
    }
  },
  dress(g, p) {
    // A main runs down the side wall and along the front.
    const { w: W, h: H } = p.world;
    beam(g, W + 6, 2.2 * C, 8, H - 2.2 * C, PIPE, true);
    beam(g, 1.2 * C, H + 5, W - 1.2 * C + 12, 7, PIPE);
    for (const x of [4, 8.5, 13]) beam(g, x * C, H + 3, 7, 11, STEEL, true);
  },
  ambient(g, p) {
    for (const [x, y, at] of DRIPS) {
      const k = (p.t + at) % 3.4;
      if (k < 0.45) {
        const fall = (k / 0.45) ** 2;
        g.fillStyle = "rgba(190,226,232,0.75)";
        g.fillRect(x * C - 0.7, -30 + (y + 30) * fall, 1.4, 6);
      } else if (k < 1.7) {
        const s = (k - 0.45) / 1.25;
        g.strokeStyle = `rgba(190,226,232,${(0.45 * (1 - s)).toFixed(3)})`;
        g.lineWidth = 1;
        for (const m of [1, 0.55]) {
          g.beginPath();
          g.ellipse(x * C, y, 3 + 19 * s * m, 1.4 + 8 * s * m, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
    }
  },
  emitters: (): Emitter[] => [
    { count: 12, life: 9, color: "176,206,200", a: 0.16, size: 2.2, sway: 8, spawn: (rand) => ({ x: rand() * 18 * C, y: (3 + rand() * 8) * C, vx: 2 + rand() * 3, vy: -1 }) },
  ],
});

function sortShelves(g: G, f: { x: number; y: number; w: number; h: number }, seed: number) {
  g.fillStyle = "#0d1112";
  g.fillRect(f.x, f.y, f.w, f.h);
  for (let k = 0; k < 2; k++) {
    const foot = f.y + ((k + 1) * f.h) / 2 - 1;
    for (let x = f.x; x < f.x + f.w - 4; x += C) shelfBooks(g, x + 2, Math.min(f.x + f.w, x + C) - 3, foot, f.h / 2 - 3, seed + k * 7 + x, false);
    g.fillStyle = STEEL.mid;
    g.fillRect(f.x, foot, f.w, 1.5);
  }
}

/** One rolling row of the Compact Stacks: six tiles of steel shelving on one carriage, wheel at its end. */
function rollingRow(g: G, w: number, seed: number) {
  const f = { x: 3, y: 9, w: w - 6, h: 28 };
  g.fillStyle = "rgba(0,0,0,0.4)";
  g.fillRect(4, 42, w - 6, 5);
  sortShelves(g, f, seed);
  beam(g, 0, 0, w, 9, { dark: "#4a565a", mid: "#74838a", light: "#a4b2b8", edge: "" });
  g.fillStyle = "rgba(0,0,0,0.35)";
  for (let x = C; x < w; x += C) g.fillRect(x - 0.6, 1, 1.2, 7);
  beam(g, 0, 37, w, 6, STEEL);
  for (let x = 0; x <= w; x += C) beam(g, Math.min(w - 4, Math.max(0, x - 2)), 7, 4, 32, STEEL, true);
  g.fillStyle = "#12171a";
  for (const k of [0.09, 0.36, 0.64, 0.91]) {
    g.beginPath();
    g.arc(w * k, 43, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  // The end plate: its handwheel and class mark.
  beam(g, w - 13, 8, 13, 30, STEEL);
  g.strokeStyle = "#c8a45a";
  g.lineWidth = 1.7;
  g.beginPath();
  g.arc(w - 6.5, 25, 4.6, 0, Math.PI * 2);
  g.moveTo(w - 11, 25);
  g.lineTo(w - 2, 25);
  g.moveTo(w - 6.5, 20.4);
  g.lineTo(w - 6.5, 29.6);
  g.stroke();
  g.fillStyle = "#e2d8b8";
  g.fillRect(w - 10.5, 11, 8, 5);
}
