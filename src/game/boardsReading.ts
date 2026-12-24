/**
 * The libraries' own rooms: the two mezzanines, the Reading Room, the Rare Books and the Great Hall, each with its
 * own furniture, floor and light over the shared kit (roomKit.ts, themes in roomBoards.ts).
 */
import { CELL } from "./engine";
import { rng } from "./drawRoom.ts";
import { balustrade, brassLamp, cardCatalogue, freestandingCase, globe, lampPool, leatherChair, lectern, readingBook, readingTable, tableStack, teacup, wingback, type Dir } from "./roomLibrary.ts";
import { CANDLES, bannerPillar, candelabra, displayCase, flame, lampTable, plinth, rug, stoneBench } from "./boardFurniture.ts";
import { WARMSTONE, beam, designBoard, plankFloor, runs, shaft } from "./roomKit.ts";

type G = CanvasRenderingContext2D;
const C = CELL;

/** A table with lamps, books and tea, chairs pulled up behind it. Fills a run of tiles. */
function studyTable(g: G, x: number, y: number, w: number, seed: number, dir: Dir) {
  const n = Math.round(w / C);
  for (let k = 0; k < n; k++) leatherChair(g, x + (k + 0.5) * C, y + 3, ((seed + k) % 3) * 0.12 - 0.12, seed + k, 17);
  readingTable(g, x + 2, y + 10, w - 4, 30, seed, dir);
  for (let k = 0; k < n; k++) {
    const cx = x + (k + 0.5) * C;
    if ((seed + k) % 3 === 0) tableStack(g, cx - 10, y + 27, seed + k, 3);
    else readingBook(g, cx - 9, y + 23, ((seed + k) % 5) * 0.1 - 0.2, 15, ["#5e1a22", "#22385a", "#2c4c34"][(seed + k) % 3]);
    if (k % 2 === 0) brassLamp(g, cx + 12, y + 25, 1.1);
    else teacup(g, cx + 13, y + 24);
  }
}

// --- Mezzanine A: a reading gallery with the hall far below its rail ---

designBoard("mezzanine", {
  theme: {
    frame: { l: 20, t: 54, r: 20, b: 40 },
    below: "dark",
    floor: (g, p) => plankFloor(g, p.world.w, p.world.h, ["#3a2212", "#402614", "#362010", "#452a17", "#3c2413"], "#1a0e07", 16, 21),
    wash: undefined,
    drift: { warm: "255,206,140", cool: "14,6,10", a: 0.4 },
  },
  ground(g) {
    // Moonlight from the three windows; rugs under the reading places.
    for (const x of [3.05, 7.2, 11.4]) shaft(g, x * C, 0, 46, 250, 66, "176,200,255", 0.42, 3);
    rug(g, 4.4 * C, 3.7 * C, 5.2 * C, 2.5 * C, 5, "#3a1a1c", "#2a1c22");
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      if (r === 0) freestandingCase(g, x, y, n * C, 7, d, 2);
      else if (n >= 4) studyTable(g, x, y, n * C, 4, d);
      else if (c >= 13) r < 3 ? globe(g, x + C / 2, y + C / 2 + 2, d, 3) : lampTable(g, x + C / 2, y, d);
      else if (r === 2) {
        freestandingCase(g, x, y, n * C, 23, d, 3);
      } else {
        wingback(g, x + C / 2, y + C / 2, 0.25, d);
        lampTable(g, x + C * 1.5, y, d);
      }
    }
  },
  dress(g, p) {
    // The rail along the open side, and the hall far below it.
    const { w: W, h: H } = p.world;
    const gr = g.createLinearGradient(0, H, 0, H + 40);
    gr.addColorStop(0, "#1c110b");
    gr.addColorStop(1, "#050304");
    g.fillStyle = gr;
    g.fillRect(-20, H, W + 40, 40);
    const rand = rng(12);
    for (let x = -14; x < W + 10; x += 27) {
      // The tops of the bookcases on the floor below.
      g.fillStyle = `rgba(110,70,40,${(0.16 + rand() * 0.2).toFixed(2)})`;
      g.fillRect(x, H + 30 + rand() * 3, 23, 12);
    }
    beam(g, -20, H - 1, W + 40, 6, { dark: "#2c190f", mid: "#5a3822", light: "#86583a", edge: "" });
    balustrade(g, -18, W + 18, H + 3, 25, 9);
  },
});

// --- Mezzanine B: the quieter gallery, sage panelling under round skylights ---

const SKY: Array<[number, number]> = [[5.6, 5.9], [18.6, 4.2], [18.4, 9.2]];
designBoard("mezzanineB", {
  theme: {
    floor(g, p) {
      plankFloor(g, p.world.w, p.world.h, ["#2a2a22", "#2f2f26", "#26271f", "#34342a", "#2c2d24"], "#111310", 24, 77);
    },
    wash: ["#4e5c50", 0.25],
  },
  ground(g) {
    // Skylights: rings of pale light crossed by their glazing bars.
    for (const [x, y] of SKY) {
      lampPool(g, x * C, y * C, 150, 0.6, "196,232,222");
      g.save();
      g.globalCompositeOperation = "overlay";
      g.fillStyle = "rgba(206,240,230,0.3)";
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(x * C, y * C);
        g.ellipse(x * C, y * C, 74, 60, 0, (k * Math.PI) / 3 + 0.06, ((k + 1) * Math.PI) / 3 - 0.06);
        g.fill();
      }
      g.restore();
    }
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 7 + r * 13;
      if (c === 9 && r === 6) {
        // Inside the spiral: a lectern and a folio case.
        lectern(g, x + C / 2, y + C / 2, d);
        freestandingCase(g, x + C, y, C, seed, d, 0, true);
      } else if (c === 0 && r < 13) r % 2 ? plinth(g, C / 2, y, seed, d, WARMSTONE, 2) : freestandingCase(g, x, y, C, seed, d, 0, true);
      else if (c === 21) r === 10 ? plinth(g, x + C / 2, y, seed, d, WARMSTONE, 0) : freestandingCase(g, x, y, C, seed, d, r === 9 ? 3 : 1, true);
      else if (n === 1) plinth(g, x + C / 2, y, seed, d, WARMSTONE, 3);
      else freestandingCase(g, x, y, n * C, seed, d, n === 3 ? 2 : 3, true);
    }
  },
  lights: () => SKY.map(([x, y]) => ({ x: x * C, y: y * C, r: 130, color: "190,228,216", a: 0.1, flicker: 0 })),
  emitters: () => [
    {
      count: 10,
      life: 11,
      color: "206,236,228",
      a: 0.3,
      size: 1.1,
      sway: 5,
      spawn: (rand) => {
        const [x, y] = SKY[Math.floor(rand() * SKY.length)];
        return { x: x * C + (rand() - 0.5) * 120, y: y * C + (rand() - 0.5) * 100, vx: 0, vy: 2 + rand() * 2 };
      },
    },
  ],
});

// --- The Reading Room: lamplight, leather and polished wood ---

const NOOKS: Array<[number, number]> = [[7, 4], [13, 4], [7, 8], [13, 8]];
designBoard("readingroom", {
  theme: { tile: { art: "floorReadingroom", dim: 0.5, size: 240, even: 1 } },
  ground(g) {
    for (const [c, r] of NOOKS) {
      rug(g, (c - 1.4) * C, (r - 0.6) * C, 3.8 * C, 2.2 * C, c * 3 + r, r === 4 ? "#431a1c" : "#1d3029", r === 4 ? "#2c1518" : "#152420");
      lampPool(g, (c + 0.5) * C, (r + 0.5) * C, 130, 0.62, "255,184,98");
    }
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 11;
      if (NOOKS.some(([a, b]) => a === c && b === r)) {
        lampTable(g, x + C / 2, y - 3, d);
      } else if (n >= 4 || (n === 3 && r === 13)) studyTable(g, x, y, n * C, seed, d);
      else if (n === 3) freestandingCase(g, x, y, n * C, seed, d, c === 1 ? 1 : 2);
      else if (n === 2) {
        wingback(g, x + C / 2, y + C / 2, 0.22, d);
        lampTable(g, x + C * 1.5, y, d);
      } else if (c === 0) r === 7 ? globe(g, C / 2, y + C / 2 + 2, d, 5) : cardCatalogue(g, 1, y + 2, C - 2, seed, d, [2]);
      else if (r === 0) globe(g, x + C / 2, y + C / 2 + 2, d, 9);
      else if (r === 4) freestandingCase(g, x, y, C, seed, d, 3);
      else if (r === 5) wingback(g, x + C / 2, y + C / 2, -0.4, d);
      else plinth(g, x + C / 2, y, seed, d, WARMSTONE, 0);
    }
  },
  lights: () => NOOKS.map(([c, r]) => ({ x: (c + 0.5) * C, y: (r + 0.3) * C, r: 92, color: "255,186,100", a: 0.2, flicker: 0.1 })),
});

// --- The Rare Books: treasures under glass, and very little else ---

designBoard("rarebooks", {
  theme: { floor: (g, p) => plankFloor(g, p.world.w, p.world.h, ["#241711", "#281a13", "#21150f", "#2c1d15"], "#0f0806", 12, 45) },
  ground(g) {
    // A brass line let into the boards round the room, and a rug under the middle cases' aisle.
    g.strokeStyle = "rgba(202,160,78,0.32)";
    g.lineWidth = 1.4;
    g.strokeRect(12, 12, 16 * C - 24, 10 * C - 24);
    g.lineWidth = 0.7;
    g.strokeRect(17, 17, 16 * C - 34, 10 * C - 34);
    for (const [x, y] of [[9.5, 0.6], [14, 1.6], [14, 4.6], [1, 2.6], [3, 8.6], [9, 8.6]]) lampPool(g, x * C, y * C, 92, 0.42, "255,222,160");
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) displayCase(g, c * C, r * C + 1, n * C, c * 5 + r * 3 + 1, dir((c + n / 2) * C, (r + 0.5) * C));
  },
  lights: () => [[9.5, 0.4], [14, 1.4], [14, 4.4], [3, 8.4], [9, 8.4]].map(([x, y]) => ({ x: x * C, y: y * C, r: 62, color: "255,224,164", a: 0.17, flicker: 0 })),
});

// --- The Great Hall: tall coloured windows, pillars, banners, candles ---

const STANDS: Array<[number, number]> = [[8, 0], [12, 0], [5, 13], [7, 13], [15, 5], [7, 2]];
const isStand = (c: number, r: number) => STANDS.some(([a, b]) => a === c && b === r);
const GLASS = ["196,120,130", "214,176,110", "120,150,220", "170,130,210", "120,190,170"];
designBoard("greathall", {
  theme: { frame: { l: 18, t: 64, r: 18, b: 14 }, tile: { art: "floorGreathall", dim: 0.46 }, exitGlow: "255,206,134" },
  ground(g, p) {
    // Each window throws its colours a long way down the hall.
    const n = Math.round((p.world.w + 36) / 100);
    const w = (p.world.w + 36) / n;
    for (let i = 0; i < n; i++) {
      const x = -18 + i * w + w / 2 - 20;
      const len = 380 + (i % 3) * 50;
      shaft(g, x, 0, 40, len, 110, GLASS[i % GLASS.length], 0.6, 4);
      shaft(g, x, 0, 40, len, 110, "214,222,255", 0.34, 1);
    }
  },
  furniture(g, p, cells, dir) {
    const rest = cells.filter(([c, r]) => !isStand(c, r));
    for (const [c, r] of cells)
      if (isStand(c, r)) {
        candelabra(g, (c + 0.5) * C, r * C, dir((c + 0.5) * C, r * C));
        if (p.reduced) for (const [dx, dy] of CANDLES) flame(g, (c + 0.5) * C + dx, r * C + dy + 2.5, 0, 1);
      }
    for (const [c, r, n] of runs(rest, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 3;
      if (n === 1) bannerPillar(g, x + C / 2, y, d, c % 2 ? "#4c2470" : "#6a1c2a");
      else if (r === 0) freestandingCase(g, x, y, n * C, seed, d, 2);
      else if (r === 13) stoneBench(g, x, y, n * C, seed, d, WARMSTONE);
      else {
        bannerPillar(g, x + C / 2, y, d);
        for (let k = 1; k < n; k++) plinth(g, x + (k + 0.5) * C, y, seed + k, d, WARMSTONE, (r + k) % 2 ? 0 : 1);
      }
    }
  },
  ambient(g, p) {
    STANDS.forEach(([c, r], i) => CANDLES.forEach(([dx, dy], k) => flame(g, (c + 0.5) * C + dx, r * C + dy + 2.5, p.t, 1, i * 3 + k)));
  },
  lights: () => STANDS.map(([c, r]) => ({ x: (c + 0.5) * C, y: r * C - 4, r: 74, color: "255,176,88", a: 0.24, flicker: 0.3 })),
});

