/** The Rotunda and the Hall of Doors: one round room under a dome, one long one full of ways to somewhere else. */
import { BOARDS, CELL } from "./engine";
import { rng } from "./drawRoom.ts";
import { cardCatalogue, freestandingCase, globe, lampPool } from "./roomLibrary.ts";
import { keyCabinet, longClock, plinth } from "./boardFurniture.ts";
import { WARMSTONE, designBoard, drift, runs, type Pal } from "./roomKit.ts";

const C = CELL;
const PI2 = Math.PI * 2;

// --- The Rotunda: every stone in the floor is cut to the circle round the compass ---

designBoard("rotunda", {
  theme: {
    floor(g, p) {
      const { w: W, h: H } = p.world;
      const [cc, cr] = BOARDS.rotunda.compass ?? [10, 8];
      const x = (cc + 0.5) * C;
      const y = (cr + 0.5) * C;
      g.fillStyle = "#4a382c";
      g.fillRect(0, 0, W, H);
      const rand = rng(88);
      const tones = ["#4b392d", "#523f32", "#44332a", "#584436"];
      const ring = 38;
      for (let k = 22; k >= 0; k--) {
        const r0 = k * ring + 26;
        const n = Math.max(8, Math.round((r0 * PI2) / 74));
        const off = rand() * 6;
        for (let i = 0; i < n; i++) {
          g.fillStyle = k % 5 === 2 ? ["#2f3a3a", "#35413f", "#2b3535"][Math.floor(rand() * 3)] : tones[Math.floor(rand() * 4)];
          g.beginPath();
          g.moveTo(x, y);
          g.arc(x, y, r0 + ring, off + (i / n) * PI2, off + ((i + 1) / n) * PI2);
          g.fill();
          if (rand() < 0.3) {
            g.fillStyle = `rgba(0,0,0,${(rand() * 0.13).toFixed(3)})`;
            g.fill();
          }
        }
        // Joints, then a brass band at each dark ring's edge.
        g.strokeStyle = "rgba(16,9,6,0.55)";
        g.lineWidth = 1;
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * PI2;
          g.moveTo(x + Math.cos(a) * Math.max(0, r0), y + Math.sin(a) * Math.max(0, r0));
          g.lineTo(x + Math.cos(a) * (r0 + ring), y + Math.sin(a) * (r0 + ring));
        }
        g.stroke();
        g.beginPath();
        g.arc(x, y, r0 + ring, 0, PI2);
        g.stroke();
        if (k % 5 === 2 || k % 5 === 1) {
          g.strokeStyle = "rgba(196,154,82,0.4)";
          g.lineWidth = 1.6;
          g.stroke();
        }
      }
      // Rays of the compass, let into the stone.
      g.save();
      g.globalAlpha = 0.22;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * PI2;
        const l = i % 4 === 0 ? 215 : i % 2 === 0 ? 150 : 96;
        const s = 0.07;
        g.fillStyle = i % 2 ? "#1f2828" : "#c49a52";
        g.beginPath();
        g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.lineTo(x + Math.cos(a - s) * 34, y + Math.sin(a - s) * 34);
        g.lineTo(x + Math.cos(a + s) * 34, y + Math.sin(a + s) * 34);
        g.fill();
      }
      g.restore();
      drift(g, W, H, 9, "255,220,180", "12,8,16", 0.3);
      g.fillStyle = "rgba(14,8,8,0.2)";
      g.fillRect(0, 0, W, H);
    },
  },
  ground(g) {
    // The dome's oculus lets one round pool of moonlight down on the compass.
    lampPool(g, 10.5 * C, 7.6 * C, 230, 0.5, "206,218,255");
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 4)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 5 + r * 9;
      if (n >= 3) freestandingCase(g, x, y, n * C, seed, d, 2);
      else if (n === 2 && r > 1 && r < 10) {
        // The middle of the room: statues of the founders, in pairs.
        plinth(g, x + C / 2, y, seed, d, WARMSTONE, 0);
        plinth(g, x + C * 1.5, y, seed + 1, d, WARMSTONE, r > 6 ? 1 : 2);
      } else if (n === 2) freestandingCase(g, x, y, n * C, seed, d, c > 8 ? 3 : 1);
      else if (r % 3 === 0) plinth(g, x + C / 2, y, seed, d, WARMSTONE, 1);
      else if (r % 3 === 1) globe(g, x + C / 2, y + C / 2 + 2, d, seed);
      else cardCatalogue(g, x + 1, y + 2, C - 2, seed, d, [1]);
    }
  },
  lights: () => [{ x: 10.5 * C, y: 7.6 * C, r: 190, color: "196,210,255", a: 0.1, flicker: 0 }],
});

// --- The Hall of Doors: dark marble, keys for every door, clocks that don't agree ---

const DUSK: Pal = { dark: "#211826", mid: "#40303f", light: "#654c5c", edge: "#b0904e" };
designBoard("halldoors", {
  theme: {
    floor(g, p) {
      // Marble laid cornerwise, two darks close together, so the way through is what stands out.
      const { w: W, h: H } = p.world;
      const rand = rng(515);
      g.fillStyle = "#15111a";
      g.fillRect(0, 0, W, H);
      const s = 34;
      for (let j = -1; j * s < H + s; j++)
        for (let i = -1; i * s * 2 < W + s * 2; i++) {
          const cx = i * s * 2 + (j % 2 ? s : 0);
          const cy = j * s;
          const v = rand();
          g.fillStyle = j % 2 ? ["#2d2834", "#322c39", "#29242f"][Math.floor(v * 3)] : ["#3d3745", "#433c4b", "#383240"][Math.floor(v * 3)];
          g.beginPath();
          g.moveTo(cx - s + 0.7, cy);
          g.lineTo(cx, cy - s + 0.7);
          g.lineTo(cx + s - 0.7, cy);
          g.lineTo(cx, cy + s - 0.7);
          g.fill();
          if (rand() < 0.5) {
            g.strokeStyle = `rgba(206,190,226,${(0.05 + rand() * 0.07).toFixed(3)})`;
            g.lineWidth = 0.8;
            g.beginPath();
            const a = (rand() - 0.5) * s;
            g.moveTo(cx - s * 0.5, cy + a * 0.6);
            g.quadraticCurveTo(cx, cy - a * 0.7, cx + s * 0.5, cy + a * 0.3);
            g.stroke();
          }
        }
    },
    wash: undefined,
  },
  ground(g) {
    // A thread of violet light from under each shut door along the wall.
    const n = Math.round((20 * C + 40) / 60);
    const w = (20 * C + 40) / n;
    for (let i = 0; i < n; i++) lampPool(g, -20 + (i + 0.5) * w, 2, 44, 0.5, "176,146,240");
    g.strokeStyle = "rgba(176,144,78,0.28)";
    g.lineWidth = 1.4;
    g.strokeRect(9, 9, 20 * C - 18, 12 * C - 18);
  },
  furniture(g, _p, cells, dir) {
    for (const [c, r, n] of runs(cells, 3)) {
      const x = c * C;
      const y = r * C;
      const d = dir(x + (n * C) / 2, y + C / 2);
      const seed = c * 7 + r * 5;
      if (n === 1 && r % 2) longClock(g, x + C / 2, y, seed, d, DUSK);
      else if (n === 1) r % 4 ? freestandingCase(g, x, y, C, seed, d, 3) : plinth(g, x + C / 2, y, seed, d, WARMSTONE, 3);
      else if (n === 2 && r > 0 && r < 11) {
        longClock(g, x + C / 2, y, seed, d, DUSK);
        plinth(g, x + C * 1.5, y, seed, d, WARMSTONE, 2);
      } else if (seed % 2) keyCabinet(g, x, y, n * C, seed, d, DUSK);
      else freestandingCase(g, x, y, n * C, seed, d, 1);
    }
  },
});
