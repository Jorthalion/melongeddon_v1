/**
 * Calm effects: a prototype (`?feedback=calm` in developer mode) that thins what piles up in a crowded fight.
 *
 * Drawing only. The engine makes the same numbers, words, rings and flecks as ever; this picks which of them to
 * draw. It keeps its notes beside the world, never writes to it, and never uses Math.random.
 *
 *  - damage numbers: one per fruit, adding up over a short window, a few on screen at once;
 *  - per-hit words (SHATTER, frozen, miss...): one of each at a time;
 *  - blasts: an outline and a faint wash in place of a glowing disc, and one for blasts that land together;
 *  - shatter shards and juice flecks: fewer.
 *
 * Money, leaks, keepers' shouts and wide rings (bells, pulses) are never touched.
 */
import type { World } from "./engine.ts";

type Ctx = CanvasRenderingContext2D;
type Enemy = World["enemies"][number];
type Floater = World["floaters"][number];
type Ring = World["rings"][number];

/** Every number the prototype uses: world seconds and px; `phone` is the limit on a small board. */
export const CALM = {
  /** Hits on one fruit add up for this long, then the total floats off over `fade`. */
  window: 0.4,
  fade: 0.5,
  numbers: 8,
  numbersPhone: 5,
  words: 3,
  wordsPhone: 2,
  blasts: 5,
  blastsPhone: 3,
  /** Blasts wider than this are a tower's own pulse, not a hit: left alone. */
  blastMax: 110,
  /** Two blasts closer than this share of their radius, this soon after one another, are drawn as one. */
  blastNear: 0.6,
  blastSoon: 0.25,
  shards: 16,
  flecks: 40,
  /** Damage numbers are at least this many CSS px tall. */
  textCss: 10,
} as const;

/** Words the engine says on every hit. Anything not listed (leaks, money, shouts) is always drawn. */
const PER_HIT = new Set(["SHATTER", "SPREAD", "HISS", "frozen", "iced in", "miss", "ping", "crack", "peeled", "burrow", "sticky", "stuck fast", "drowsy", "asleep", "doused", "blinded", "zap", "shared", "absorbed", "flare-up"]);
const DAMAGE = "#f3e2c4";
const SHARD = "200,232,246";

interface Tally {
  foe: Enemy | null;
  x: number;
  y: number;
  r: number;
  sum: number;
  born: number;
  shown: boolean;
}
interface CalmNotes {
  anim: number;
  foes: Map<Enemy, { x: number; y: number }>;
  tallies: Tally[];
  counted: WeakSet<Floater>;
  words: Map<Floater, boolean>;
  rings: Map<Ring, boolean>;
  shards: Map<object, boolean>;
  small: boolean;
  scale: number;
  drawn: CalmCounts;
}
export interface CalmCounts {
  numbers: number;
  words: number;
  rings: number;
  shards: number;
  flecks: number;
}
const notes = new WeakMap<World, CalmNotes>();
const none = (): CalmCounts => ({ numbers: 0, words: 0, rings: 0, shards: 0, flecks: 0 });

/** How many of each were drawn last frame (for comparing against the normal drawing). */
export const calmCounts = (world: World): CalmCounts => notes.get(world)?.drawn ?? none();

const isNumber = (f: Floater) => f.color === DAMAGE && /^\d+$/.test(f.text) && !f.size;

/** Keep only what's still alive in `now`, asking `pick` about each new one. */
function sift<T extends object>(old: Map<T, boolean>, now: T[], pick: (o: T, kept: T[]) => boolean): Map<T, boolean> {
  const next = new Map<T, boolean>();
  const kept: T[] = [];
  for (const o of now) {
    const was = old.get(o);
    if (was === undefined) continue;
    next.set(o, was);
    if (was) kept.push(o);
  }
  for (const o of now) {
    if (next.has(o)) continue;
    const yes = pick(o, kept);
    next.set(o, yes);
    if (yes) kept.push(o);
  }
  return next;
}

const textSize = (n: CalmNotes) => Math.min(20, Math.max(13, CALM.textCss / n.scale));

/** Call once a frame, before drawing any of it. */
export function beginCalm(world: World, small: boolean, scale: number) {
  let n = notes.get(world);
  if (!n || world.anim < n.anim) {
    n = { anim: 0, foes: new Map(), tallies: [], counted: new WeakSet(), words: new Map(), rings: new Map(), shards: new Map(), small, scale, drawn: none() };
    notes.set(world, n);
  }
  const now = world.anim;
  n.anim = now;
  n.small = small;
  n.scale = scale;
  n.drawn = none();

  // Each new number joins its fruit's total. The engine doesn't say whose it is, but puts it right over the fruit.
  for (const f of world.floaters) {
    if (!isNumber(f) || n.counted.has(f)) continue;
    n.counted.add(f);
    let foe: Enemy | null = null;
    let best = 24;
    const look = (e: Enemy, x: number, y: number) => {
      const d = Math.hypot(x - f.x, y - 10 - f.y);
      if (d < best) {
        best = d;
        foe = e;
      }
    };
    for (const e of world.enemies) look(e, e.x, e.y);
    // A fruit this hit popped is already gone: look where it was last frame.
    for (const [e, at] of n.foes) if (e.hp <= 0) look(e, at.x, at.y);
    const dmg = Number(f.text);
    const own = foe as Enemy | null;
    const open = own && n.tallies.find((t) => t.foe === own && now - t.born < CALM.window);
    if (open) {
      open.sum += dmg;
      continue;
    }
    // A fresh total takes the old one's place, and its turn on screen.
    const before = own ? n.tallies.findIndex((t) => t.foe === own) : -1;
    const shown = before >= 0 ? n.tallies.splice(before, 1)[0].shown : false;
    n.tallies.push({ foe: own, x: own?.x ?? f.x, y: own?.y ?? f.y + 10, r: own?.r ?? 14, sum: dmg, born: now, shown });
  }
  n.tallies = n.tallies.filter((t) => now - t.born < CALM.window + CALM.fade);
  for (const t of n.tallies)
    if (t.foe && t.foe.hp > 0) {
      t.x = t.foe.x;
      t.y = t.foe.y;
    }
  // A number once shown stays until it's done; free places go to the biggest totals waiting.
  // never on top of another number. When two fruit bunch up, the later total goes.
  const size = textSize(n);
  const clash = (a: Tally, b: Tally) => Math.abs(a.x - b.x) < size * 2.2 && Math.abs(a.y - a.r * 1.35 - (b.y - b.r * 1.35)) < size * 1.1;
  const up: Tally[] = [];
  for (const t of n.tallies.filter((o) => o.shown)) {
    if (up.some((o) => clash(o, t))) t.shown = false;
    else up.push(t);
  }
  for (const t of n.tallies.filter((o) => !o.shown).sort((a, b) => b.sum - a.sum)) {
    if (up.length >= (small ? CALM.numbersPhone : CALM.numbers)) break;
    if (up.some((o) => clash(o, t))) continue;
    t.shown = true;
    up.push(t);
  }
  n.foes.clear();
  for (const e of world.enemies) n.foes.set(e, { x: e.x, y: e.y });

  const mostWords = small ? CALM.wordsPhone : CALM.words;
  n.words = sift(n.words, world.floaters.filter((f) => PER_HIT.has(f.text)), (f, kept) => kept.length < mostWords && !kept.some((k) => k.text === f.text));

  const mostBlasts = small ? CALM.blastsPhone : CALM.blasts;
  n.rings = sift(n.rings, world.rings.filter((r) => r.r < CALM.blastMax), (r, kept) => {
    const alike = kept.filter((k) => Boolean(k.fill) === Boolean(r.fill));
    return alike.length < mostBlasts && !alike.some((k) => k.max - k.life < CALM.blastSoon && Math.hypot(k.x - r.x, k.y - r.y) < CALM.blastNear * Math.max(k.r, r.r));
  });
  n.shards = sift(n.shards, world.lines.filter((l) => l.color === SHARD), (_, kept) => kept.length < CALM.shards);
}

/** Whether to draw this ring. A blast is drawn here, thinner; `false` means the usual drawing should run. */
export function calmRing(ctx: Ctx, world: World, r: Ring): boolean {
  const n = notes.get(world);
  const keep = n?.rings.get(r);
  if (!n || keep === undefined) return false;
  if (!keep) return true;
  n.drawn.rings += 1;
  if (!r.fill) return false;
  const k = 1 - r.life / r.max;
  ctx.beginPath();
  ctx.arc(r.x, r.y, Math.max(1, r.r * (world.reduced ? 1 : 0.35 + 0.65 * Math.min(1, k * 4))), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${r.color},${0.1 * (1 - k)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.7})`;
  ctx.lineWidth = Math.max(1.6, 1 / n.scale);
  ctx.stroke();
  return true;
}

/** Whether to leave this shard line out. */
export const calmLine = (world: World, l: object) => {
  const n = notes.get(world);
  const keep = n?.shards.get(l);
  if (n && keep) n.drawn.shards += 1;
  return keep === false;
};

/** Whether to leave this fleck out: the bigger half are drawn, up to a limit. */
export const calmFleck = (world: World, b: { s: number }) => {
  const n = notes.get(world);
  if (!n || b.s < 4 || n.drawn.flecks >= CALM.flecks) return true;
  n.drawn.flecks += 1;
  return false;
};

/** Whether to leave this floating text out (damage numbers are drawn by calmNumbers instead). */
export const calmText = (world: World, f: Floater) => {
  if (isNumber(f)) return true;
  const n = notes.get(world);
  const keep = n?.words.get(f);
  if (n && keep) n.drawn.words += 1;
  return keep === false;
};

/** The totals, over their fruit's heads. `spot` is where a point on a rounded carpet is drawn. */
export function calmNumbers(ctx: Ctx, world: World, spot: (p: { x: number; y: number }) => { x: number; y: number }) {
  const n = notes.get(world);
  if (!n) return;
  ctx.save();
  ctx.font = `700 ${textSize(n)}px 'Outfit Variable', Outfit, sans-serif`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(20,14,18,0.8)";
  ctx.fillStyle = DAMAGE;
  for (const t of n.tallies) {
    if (!t.shown) continue;
    const gone = Math.max(0, world.anim - t.born - CALM.window) / CALM.fade;
    const at = spot(t);
    ctx.globalAlpha = Math.min(1, (1 - gone) * 1.5);
    const y = Math.max(14, at.y - t.r * 1.35 - 6 - (world.reduced ? 0 : gone * 10));
    ctx.strokeText(String(t.sum), at.x, y);
    ctx.fillText(String(t.sum), at.x, y);
    n.drawn.numbers += 1;
  }
  ctx.restore();
}
