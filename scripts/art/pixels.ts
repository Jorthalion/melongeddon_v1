/**
 * What can be told from a picture's pixels alone: its corners, a painted-in transparency checkerboard, a pale fringe
 * round a cutout, loose specks, and how it tiles. Plain functions on RGBA bytes with no imports, so the tests run
 * them on made-up pictures and scripts/art/browser.ts runs the same code inside Chrome on the real ones.
 */

export interface Pic {
  w: number;
  h: number;
  /** RGBA, not premultiplied. */
  data: Uint8Array | Uint8ClampedArray;
}

const lum = (d: Pic["data"], i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
const chroma = (d: Pic["data"], i: number) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);

/** How many of the four corners are filled in (a small patch, mostly opaque), and how much of the picture is. */
export function coverage(p: Pic): { corners: number; opaque: number; clear: number } {
  const s = Math.max(1, Math.round(Math.min(p.w, p.h) * 0.03));
  let corners = 0;
  for (const x0 of [0, p.w - s])
    for (const y0 of [0, p.h - s]) {
      let sum = 0;
      for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) sum += p.data[(y * p.w + x) * 4 + 3];
      if (sum / (s * s) > 128) corners++;
    }
  let opaque = 0;
  let clear = 0;
  for (let i = 3; i < p.data.length; i += 4) {
    if (p.data[i] > 247) opaque++;
    else if (p.data[i] < 8) clear++;
  }
  const n = p.w * p.h;
  return { corners, opaque: opaque / n, clear: clear / n };
}

/**
 * A checkerboard painted into the picture (what image tools show for "transparent"). For a square size s, the pixel
 * s to the right and the pixel s below are the other tone, the one diagonally on is the same tone again, and both
 * tones are grey. Looks in blocks, so a patch left inside a cutout is found too. `share` is of the opaque blocks.
 */
export function checkerboard(p: Pic): { size: number; share: number; blocks: number; x: number; y: number } {
  const { w, h, data } = p;
  const B = 32;
  const bw = Math.ceil(w / B);
  const best = { size: 0, share: 0, blocks: 0, x: 0, y: 0 };
  const L = new Float32Array(w * h);
  const grey = new Uint8Array(w * h);
  for (let i = 0, k = 0; i < w * h; i++, k += 4) {
    L[i] = lum(data, k);
    grey[i] = data[k + 3] > 200 && chroma(data, k) < 16 ? 1 : 0;
  }
  let solid = 0;
  for (let by = 0; by < h; by += B) for (let bx = 0; bx < w; bx += B) if (data[(Math.min(h - 1, by + B / 2) * w + Math.min(w - 1, bx + B / 2)) * 4 + 3] > 200) solid++;
  if (!solid) return best;
  for (let s = 4; s <= 48 && s * 2 < Math.min(w, h); s++) {
    const seen = new Uint16Array(bw * Math.ceil(h / B));
    const hit = new Uint16Array(seen.length);
    for (let y = 0; y < h - 2 * s; y += 3)
      for (let x = 0; x < w - 2 * s; x += 3) {
        const i = y * w + x;
        const b = Math.floor(y / B) * bw + Math.floor(x / B);
        seen[b]++;
        const r = i + s;
        const d = i + s * w;
        const e = d + s;
        if (!(grey[i] && grey[r] && grey[d] && grey[e])) continue;
        const step = L[r] - L[i];
        if (Math.abs(step) < 9 || Math.abs(L[d] - L[r]) > 7 || Math.abs(L[e] - L[i]) > 7) continue;
        if (Math.abs(L[i + 2 * s] - L[i]) > 7 || Math.abs(L[i + 2 * s * w] - L[i]) > 7) continue;
        hit[b]++;
      }
    let blocks = 0;
    let at = -1;
    for (let b = 0; b < seen.length; b++)
      if (seen[b] > 20 && hit[b] > seen[b] * 0.7) {
        blocks++;
        if (at < 0) at = b;
      }
    if (blocks > best.blocks) Object.assign(best, { size: s, share: blocks / solid, blocks, x: (at % bw) * B, y: Math.floor(at / bw) * B });
  }
  return best;
}

/** Steps from the nearest see-through pixel (alpha under 16) or from the picture's edge, counted up to `max`. */
function depth(p: Pic, max: number): Uint8Array {
  const { w, h, data } = p;
  const d = new Uint8Array(w * h).fill(max + 1);
  let front: number[] = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] < 16) d[i] = 0;
  for (let i = 0; i < w * h; i++) {
    if (d[i]) continue;
    const x = i % w;
    if ((x && d[i - 1]) || (x < w - 1 && d[i + 1]) || (i >= w && d[i - w]) || (i < w * (h - 1) && d[i + w])) front.push(i);
  }
  for (let n = 1; n <= max; n++) {
    const next: number[] = [];
    for (const i of front) {
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < w * h && d[j] > n) {
          d[j] = n;
          next.push(j);
        }
    }
    front = next;
  }
  return d;
}

/**
 * A pale line round a cutout, left over from a white background. Along the edge, in 12 px cells: the outer two
 * pixels are bright, nearly grey, and much brighter than the painting a few pixels in. `share` is of the edge.
 */
export function fringe(p: Pic): { share: number; cells: number; x: number; y: number } {
  const { w, h, data } = p;
  const B = 12;
  const d = depth(p, 8);
  const bw = Math.ceil(w / B);
  const n = bw * Math.ceil(h / B);
  const rim = new Float64Array(n);
  const rimC = new Float64Array(n);
  const rimN = new Uint16Array(n);
  const inn = new Float64Array(n);
  const innN = new Uint16Array(n);
  for (let i = 0; i < w * h; i++) {
    if (!d[i] || d[i] > 8) continue;
    const b = Math.floor(i / w / B) * bw + Math.floor((i % w) / B);
    const k = i * 4;
    if (d[i] <= 2 && data[k + 3] > 60) {
      rim[b] += lum(data, k);
      rimC[b] += chroma(data, k);
      rimN[b]++;
    } else if (d[i] >= 4 && data[k + 3] > 200) {
      inn[b] += lum(data, k);
      innN[b]++;
    }
  }
  let edge = 0;
  let cells = 0;
  let at = -1;
  for (let b = 0; b < n; b++) {
    if (rimN[b] < 6 || innN[b] < 6) continue;
    edge++;
    const l = rim[b] / rimN[b];
    if (l > 150 && rimC[b] / rimN[b] < 40 && l - inn[b] / innN[b] > 45) {
      cells++;
      if (at < 0) at = b;
    }
  }
  return { share: edge ? cells / edge : 0, cells, x: at < 0 ? 0 : (at % bw) * B, y: at < 0 ? 0 : Math.floor(at / bw) * B };
}

/** Loose bits: pieces under 0.2% of the biggest piece (and at least 3 px) with a clear gap round them. */
export function specks(p: Pic): { count: number; area: number; pieces: number; spots: Array<{ x: number; y: number; n: number }> } {
  const { w, h, data } = p;
  const id = new Uint8Array(w * h);
  const found: Array<{ x: number; y: number; n: number }> = [];
  for (let i = 0; i < w * h; i++) {
    if (id[i] || data[i * 4 + 3] <= 24) continue;
    const stack = [i];
    id[i] = 1;
    let n = 0;
    while (stack.length) {
      const j = stack.pop()!;
      n++;
      const x = j % w;
      for (let dy = -w; dy <= w; dy += w)
        for (let dx = -1; dx <= 1; dx++) {
          const q = j + dy + dx;
          if (q < 0 || q >= w * h || x + dx < 0 || x + dx >= w || id[q] || data[q * 4 + 3] <= 24) continue;
          id[q] = 1;
          stack.push(q);
        }
    }
    found.push({ x: i % w, y: Math.floor(i / w), n });
  }
  const big = Math.max(0, ...found.map((f) => f.n));
  const small = found.filter((f) => f.n >= 3 && f.n < big * 0.002);
  return { count: small.length, area: small.reduce((a, f) => a + f.n, 0), pieces: found.length, spots: small.sort((a, b) => b.n - a.n).slice(0, 5) };
}

/**
 * Holes eaten into the painting when its background was taken away: see-through patches wholly inside it, small ones
 * (3 px up to 0.4% of the painting). A gap between an arm and a body is one big hole; a bad cut is dozens of small ones.
 */
export function holes(p: Pic): { count: number; area: number; x: number; y: number } {
  const { w, h, data } = p;
  const open = (i: number) => data[i * 4 + 3] < 128;
  const seen = new Uint8Array(w * h);
  let solid = 0;
  for (let i = 0; i < w * h; i++) if (!open(i)) solid++;
  const out = { count: 0, area: 0, x: 0, y: 0 };
  let most = 0;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !open(i)) continue;
    const stack = [i];
    seen[i] = 1;
    let n = 0;
    let edge = false;
    while (stack.length) {
      const j = stack.pop()!;
      n++;
      const x = j % w;
      if (!x || x === w - 1 || j < w || j >= w * (h - 1)) edge = true;
      for (const q of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w])
        if (q >= 0 && q < w * h && !seen[q] && open(q)) {
          seen[q] = 1;
          stack.push(q);
        }
    }
    if (edge || n < 3 || n > solid * 0.004) continue;
    out.count++;
    out.area += n;
    if (n > most) {
      most = n;
      out.x = i % w;
      out.y = Math.floor(i / w);
    }
  }
  return out;
}

/**
 * How a picture meets itself when repeated: the jump in brightness (levels) from its last column to its first, and
 * from its last row to its first, against the strongest jump between neighbours inside it. A floor of slabs has joints
 * of its own, and an edge no stronger than those is one more joint: a seam shows when `ratio` is well over 1.
 */
export function seams(p: Pic): Record<"x" | "y", { ratio: number; levels: number }> {
  const { w, h, data } = p;
  const one = (n: number, m: number, at: (a: number, b: number) => number) => {
    // Smoothed along the seam so grain doesn't count, compared across it.
    const line = (a: number) => {
      const out = new Float32Array(m);
      for (let b = 0; b < m; b++) out[b] = lum(data, at(a, b) * 4);
      return out.map((_, b) => (out[Math.max(0, b - 1)] + out[b] + out[Math.min(m - 1, b + 1)]) / 3);
    };
    const gap = (a: Float32Array, b: Float32Array) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / m;
    const first = line(0);
    let strongest = 0.5;
    let last = first;
    for (let a = 1; a < n; a++) {
      const next = line(a);
      strongest = Math.max(strongest, gap(last, next));
      last = next;
    }
    const levels = gap(last, first);
    return { ratio: levels / strongest, levels };
  };
  return { x: one(w, h, (a, b) => b * w + a), y: one(h, w, (a, b) => a * w + b) };
}

/**
 * How plainly the repeat shows. Seen from the board, fine grain blurs away and the eye picks out the big light and
 * dark patches coming round again. So the picture is averaged down to 12 patches each way it repeats, and what already
 * repeats inside it, two or three times over (a checked floor's own squares), is taken out. `score` is how far what
 * is left strays, in brightness levels; `spot` is the patch that strays most (0 to 1 across and down).
 */
export function repetition(p: Pic, axis: "both" | "x" | "y"): { score: number; spot: { x: number; y: number; levels: number } } {
  const nx = axis === "y" ? 1 : 12;
  const ny = axis === "x" ? 1 : 12;
  const sum = new Float64Array(nx * ny);
  const n = new Float64Array(nx * ny);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const b = Math.floor((y * ny) / p.h) * nx + Math.floor((x * nx) / p.w);
      sum[b] += lum(p.data, (y * p.w + x) * 4);
      n[b]++;
    }
  const m = [...sum].map((v, i) => v / Math.max(1, n[i]));
  let best = { score: Infinity, spot: { x: 0, y: 0, levels: 0 } };
  for (const period of [4, 6]) {
    const group = (i: number) => (Math.floor(i / nx) % period) * period + ((i % nx) % period);
    const total = new Map<number, { sum: number; n: number }>();
    m.forEach((v, i) => {
      const g = total.get(group(i)) ?? { sum: 0, n: 0 };
      total.set(group(i), { sum: g.sum + v, n: g.n + 1 });
    });
    const left = m.map((v, i) => v - total.get(group(i))!.sum / total.get(group(i))!.n);
    // Taking out the averages takes a little of everything with it: give that back.
    const score = Math.sqrt(left.reduce((a, v) => a + v * v, 0) / (m.length - total.size));
    if (score >= best.score) continue;
    let at = 0;
    left.forEach((v, i) => Math.abs(v) > Math.abs(left[at]) && (at = i));
    best = { score, spot: { x: ((at % nx) + 0.5) / nx, y: (Math.floor(at / nx) + 0.5) / ny, levels: left[at] } };
  }
  return best;
}

/** Two screenshots of one size: pixels where any channel differs by more than `tolerance`, the most any does, and where. */
export function compare(a: Pic, b: Pic, tolerance: number): { over: number; share: number; worst: number; box: [number, number, number, number] | null; diff: Uint8ClampedArray<ArrayBuffer> } {
  const out = new Uint8ClampedArray(a.w * a.h * 4);
  let over = 0;
  let worst = 0;
  let box: [number, number, number, number] | null = null;
  for (let i = 0; i < a.w * a.h; i++) {
    const k = i * 4;
    const d = Math.max(Math.abs(a.data[k] - b.data[k]), Math.abs(a.data[k + 1] - b.data[k + 1]), Math.abs(a.data[k + 2] - b.data[k + 2]));
    worst = Math.max(worst, d);
    // The new picture, dimmed, with what changed in red over it.
    const g = lum(b.data, k) * 0.35;
    const hot = d > tolerance;
    out[k] = hot ? 255 : g;
    out[k + 1] = hot ? Math.max(0, 90 - d) : g;
    out[k + 2] = hot ? 60 : g;
    out[k + 3] = 255;
    if (!hot) continue;
    over++;
    const x = i % a.w;
    const y = Math.floor(i / a.w);
    box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
  }
  return { over, share: over / (a.w * a.h), worst, box, diff: out };
}
