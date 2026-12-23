/**
 * Combat feedback: what a night shows about shells, armour, aim and upgrades, on for every player.
 *
 * Drawing only. This file reads the world and keeps its own notes beside it (WeakMaps); it never writes to the
 * world, never uses Math.random, and works out what happened by comparing one drawn frame with the last.
 *
 *  - mortar:  the shell arcs over its shadow, with the real blast circle under the fruit it is chasing;
 *  - status:  armour by shape, pips drawn over the whole crowd, larger marks on a phone;
 *  - aim:     brackets on the selected tower's fruit and a line to it;
 *  - upgrade: towers that just got better light up for a moment and say what changed.
 *
 * Two prototypes stay off: `?feedback=impact,calm` (or `all`) turns them on while developer mode is on.
 *  - impact:  a hit mark per kind of tower, drawn round the fruit's rim (on hold);
 *  - calm:    fewer numbers, words and blast rings in a crowd (drawCalm.ts).
 */
import { GLOBAL_RANGE, type TowerKind } from "./rules.ts";
import type { World } from "./engine.ts";
import { beginCalm } from "./drawCalm.ts";

/** Always on in the game; only the tests turn them off, to prove a night plays the same without them. */
export const LOOKS = ["mortar", "status", "aim", "upgrade"] as const;
export type Look = (typeof LOOKS)[number];
/** Off unless the address asks for them in developer mode. */
export const PROTOTYPES = ["impact", "calm"] as const;
export type Prototype = (typeof PROTOTYPES)[number];

type Ctx = CanvasRenderingContext2D;
type Enemy = World["enemies"][number];
type Tower = World["towers"][number];
type Shot = World["shots"][number];
type Pt = { x: number; y: number };
type Stats = { dmg: number; range: number; interval: number };
export type StatsOf = (towerId: number) => Stats | null;

/** What is drawn right now. Read by draw.ts; written only by setPrototypes and setLooks. */
export const feedback: Record<Look | Prototype, boolean> = { mortar: true, status: true, aim: true, upgrade: true, impact: false, calm: false };
let statsOf: StatsOf | null = null;

/** The prototypes an address asks for: `?feedback=calm` or `?feedback=all`. Unknown names are ignored. */
export function feedbackAsked(search: string): Prototype[] {
  const raw = new URLSearchParams(search).get("feedback");
  if (!raw) return [];
  const names = raw.split(",").map((s) => s.trim());
  return PROTOTYPES.filter((k) => names.includes("all") || names.includes(k));
}

/** Switch on exactly these prototypes. `stats` reads a tower's live numbers (api.statsOf), for the upgrade look. */
export function setPrototypes(on: readonly Prototype[], stats: StatsOf | null = null) {
  for (const k of PROTOTYPES) feedback[k] = on.includes(k);
  statsOf = stats;
}

/** Draw exactly these looks. For tests: the game never calls it. */
export function setLooks(on: readonly Look[]) {
  for (const k of LOOKS) feedback[k] = on.includes(k);
}

/** Every number the looks use. Times are world seconds, sizes world px. */
export const FEEDBACK_LOOK = {
  maxImpacts: 24,
  maxLandings: 10,
  maxGlows: 30,
  impactLife: 0.3,
  /** A lob's height: this share of its trip, between the two limits. */
  arc: 0.42,
  arcMin: 26,
  arcMax: 78,
  /** An upgrade's ring and tag last this many real seconds (whatever the game speed), the last 0.3 of them fading;
   * the last tower of a full board starts this much after the first. So every tag is gone within 1.5 s. */
  glowLife: 1.2,
  glowSpread: 0.3,
  /** Pips stay small on a big board. On a phone they are at least pipCss CSS px in radius, never more than pipMax world px. */
  pipDesk: 5,
  pipCss: 6,
  pipMax: 11,
} as const;

// ── What happened since the last frame ──────────────────────────────────────

type ShotNote = { ox: number; oy: number; ang: number; target: number; e: Enemy | null };
type FoeNote = { hp: number; shell: number; guard: string; x: number; y: number; r: number };
type ImpactLook = "melon" | "fire" | "ice" | "mortar" | "pierce" | "dot" | "blot" | "clink";
type Impact = { look: ImpactLook; x: number; y: number; r: number; ang: number; at: number; seed: number; color: string };
type Chip = { icon: "range" | "dmg" | "speed" | "other"; pct: number };
type Glow = { t: Tower; at: number; chips: Chip[]; r0: number; r1: number; many: number };
interface Notes {
  shots: Map<Shot, ShotNote>;
  foes: Map<Enemy, FoeNote>;
  lines: WeakSet<object>;
  impacts: Impact[];
  /** The selected tower, its cooldown last frame, and when it last fired. */
  gun: { t: Tower; cd: number; at: number } | null;
  frame: number;
  stamp: string;
  taken: number;
  count: number;
  mods: WeakMap<Tower, number>;
  base: Map<Tower, Stats>;
  waiting: Map<Tower, { was: Stats; fitted: boolean }>;
  glows: Glow[];
  anim: number;
}
const notes = new WeakMap<World, Notes>();
const fresh = (): Notes => ({
  shots: new Map(), foes: new Map(), lines: new WeakSet(), impacts: [], gun: null, frame: 0, stamp: "", taken: 0, count: -1,
  mods: new WeakMap(), base: new Map(), waiting: new Map(), glows: [], anim: 0,
});

/** CSS px per world px, and whether this is a phone's board. */
let scale = 1;
let small = false;

/** The spear, tube and lens shots leave a line, told apart by the colour the engine gives them. */
const SPEAR = "196,140,82";
const POINT_LINES = ["243,226,196", "230,195,106"];

/** Call once per drawn frame, before anything else. */
export function beginFeedback(ctx: Ctx, world: World, phone: boolean) {
  if (!Object.values(feedback).some(Boolean)) {
    notes.delete(world);
    return;
  }
  const canvas = ctx.canvas as HTMLCanvasElement | undefined;
  const m = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
  const css = m && canvas?.clientWidth && canvas.width ? (m.a * canvas.clientWidth) / canvas.width : 1;
  scale = css > 0 && Number.isFinite(css) ? css : 1;
  small = phone;

  let n = notes.get(world);
  // A clock that went back is another night (or a resumed one): start over.
  if (!n || world.anim < n.anim) {
    n = fresh();
    notes.set(world, n);
  }
  n.anim = world.anim;
  n.frame += 1;
  if (feedback.mortar || feedback.impact) watchShots(world, n);
  if (feedback.aim) watchGun(world, n);
  if (feedback.upgrade) watchUpgrades(world, n);
  if (feedback.calm) beginCalm(world, small, scale);
}

function watchShots(world: World, n: Notes) {
  if (feedback.impact) {
    const now = world.anim;
    n.impacts = n.impacts.filter((i) => now - i.at < FEEDBACK_LOOK.impactLife);
    const live = new Set(world.shots);
    for (const [s, note] of n.shots) {
      // It arrived if it ended on its aim point, or if it bounced on to another fruit.
      const landed = live.has(s) ? s.target !== note.target : s.life <= 0 && Math.hypot(s.x - s.tx, s.y - s.ty) < 0.5;
      const was = note.e ? n.foes.get(note.e) : undefined;
      // Its fruit was already gone last frame: the engine drops the shot without a hit, so nothing is shown.
      if (!landed || !note.e || !was) continue;
      const hurt = note.e.hp < was.hp || note.e.shell < was.shell || note.e.guard !== was.guard;
      if (!hurt && s.element === "fly") continue; // a miss says so itself
      const alive = note.e.hp > 0;
      add(n, hurt ? lookFor(s) : "clink", alive ? note.e.x : was.x, alive ? note.e.y : was.y, was.r, note.ang, now, s.id, colorFor(s));
    }
    // Spears and sniper shots hit at once: a new line, and the fruit on it that lost health.
    for (const l of world.lines) {
      if (n.lines.has(l)) continue;
      n.lines.add(l);
      const spear = l.color === SPEAR;
      if (!spear && !POINT_LINES.includes(l.color)) continue;
      const ang = Math.atan2(l.y2 - l.y, l.x2 - l.x);
      const len = Math.hypot(l.x2 - l.x, l.y2 - l.y);
      for (const [e, was] of n.foes) {
        if (e.hp >= was.hp && e.shell >= was.shell) continue;
        const along = (was.x - l.x) * Math.cos(ang) + (was.y - l.y) * Math.sin(ang);
        const off = Math.abs((was.x - l.x) * Math.sin(ang) - (was.y - l.y) * Math.cos(ang));
        if (spear ? along < 0 || along > len + 4 || off > was.r + 10 : Math.hypot(was.x - l.x2, was.y - l.y2) > 10) continue;
        add(n, "pierce", was.x, was.y, was.r, ang, now, e.id, l.color);
      }
    }
    n.foes.clear();
    for (const e of world.enemies) n.foes.set(e, { hp: e.hp, shell: e.shell, guard: e.guard, x: e.x, y: e.y, r: e.r });
  }
  // Notes on the shots in the air now. A lob's launch point is its tower.
  const next = new Map<Shot, ShotNote>();
  for (const s of world.shots) {
    const old = n.shots.get(s);
    const e = world.enemies.find((o) => o.id === s.target && o.hp > 0) ?? null;
    const from = old && old.target === s.target ? old : null;
    const owner = from ? null : old ? null : world.towers.find((t) => t.id === s.owner);
    const far = Math.hypot(s.tx - s.x, s.ty - s.y) > 1;
    next.set(s, {
      ox: from?.ox ?? owner?.x ?? s.x,
      oy: from?.oy ?? owner?.y ?? s.y,
      ang: far ? Math.atan2(s.ty - s.y, s.tx - s.x) : (old?.ang ?? 0),
      target: s.target,
      e,
    });
  }
  n.shots = next;
}

function add(n: Notes, look: ImpactLook, x: number, y: number, r: number, ang: number, at: number, seed: number, color: string) {
  // One mark of a kind on one spot at a time: ten spears through a crowd must not draw ten marks over it.
  if (n.impacts.some((i) => i.look === look && at - i.at < FEEDBACK_LOOK.impactLife * 0.6 && Math.hypot(i.x - x, i.y - y) < 16)) return;
  if (n.impacts.length >= FEEDBACK_LOOK.maxImpacts) n.impacts.shift();
  n.impacts.push({ look, x, y, r, ang, at, seed, color });
}

function lookFor(s: Shot): ImpactLook {
  if (s.element === "fire" || s.bombard) return "fire";
  if (s.element === "ice") return "ice";
  if (s.element === "mortar") return s.splashChill ? "dot" : "mortar";
  if (s.element === "shot") return "melon";
  if (s.element === "ink" || s.element === "potion" || s.element === "vial") return "blot";
  return "dot";
}
function colorFor(s: Shot) {
  return ({ ink: "120,140,200", potion: "120,220,110", vial: "185,120,255", seed: "240,210,120", peel: "240,160,90", fly: "226,169,58", worm: "231,154,176" } as Record<string, string>)[s.element] ?? "255,214,120";
}

/** A cooldown that jumps up is a shot. Only the selected tower is watched. */
function watchGun(world: World, n: Notes) {
  const picked = world.hud.selected == null ? undefined : world.towers.find((t) => t.id === world.hud.selected);
  const t = picked?.copy ?? picked;
  if (!t) n.gun = null;
  else if (n.gun?.t !== t) n.gun = { t, cd: t.cd, at: -Infinity };
  else {
    if (t.cd > n.gun.cd + 0.01) n.gun.at = world.anim;
    n.gun.cd = t.cd;
  }
}

// ── 1. Mortar ───────────────────────────────────────────────────────────────

/** Shells that are thrown up and over: the Pumpkin Mortar and the Trebuchet (the Quack-Liber and the Roost shoot straight). */
export const isLob = (s: Shot) => s.element === "mortar" && !s.splashChill && !s.bombard;

/** How far along its trip a lob is (0 to 1), and how high. The trip stretches if its fruit walks away. */
export function lobAt(s: Shot, ox: number, oy: number) {
  const done = Math.hypot(s.x - ox, s.y - oy);
  const left = Math.hypot(s.tx - s.x, s.ty - s.y);
  const trip = done + left;
  const p = trip > 0 ? done / trip : 1;
  const top = Math.max(FEEDBACK_LOOK.arcMin, Math.min(FEEDBACK_LOOK.arcMax, trip * FEEDBACK_LOOK.arc));
  return { p, h: 4 * top * p * (1 - p), top };
}

/** Where a shell will land and what its blast reaches, straight from the shot the engine is flying. */
export interface Landing {
  x: number;
  y: number;
  /** The engine hurts every fruit whose centre is within this many px. */
  r: number;
  /** How far along the shell is, 0 to 1. */
  p: number;
  /** False once its fruit has died: the engine then drops the shell with no blast at all. */
  live: boolean;
}

/**
 * The blasts on their way. The engine's shell homes: it goes where its fruit goes and bursts there, so the landing
 * point is the shot's own aim point, which walks with the fruit.
 */
export function landings(world: World): Landing[] {
  const n = notes.get(world);
  if (!n) return [];
  // Several shells after one fruit: only the one that lands first.
  const by = new Map<string, Landing>();
  for (const [s, note] of n.shots) {
    if (!isLob(s) || s.splash <= 0) continue;
    const { p } = lobAt(s, note.ox, note.oy);
    const key = `${s.target}:${s.splash}`;
    const best = by.get(key);
    if (!best || p > best.p) by.set(key, { x: s.tx, y: s.ty, r: s.splash, p, live: note.e != null });
  }
  return [...by.values()].slice(0, FEEDBACK_LOOK.maxLandings);
}

/** The blast circles, on the carpet under the fruit. A shell whose fruit has died gets a grey cross: it will do nothing. */
export function drawLandings(ctx: Ctx, world: World) {
  ctx.save();
  for (const { x, y, r, p, live } of landings(world)) {
    if (!live) {
      ctx.strokeStyle = "rgba(190,184,176,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x + 6, y - 6);
      ctx.lineTo(x - 6, y + 6);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = `rgba(255,168,72,${0.07 + p * 0.13})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Dark under light, so the true edge reads on crimson, violet and stone alike.
    ctx.strokeStyle = "rgba(20,10,6,0.55)";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,206,128,${0.65 + p * 0.35})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Four marks close in and meet the edge as it lands.
    const out = world.reduced ? r : r + (1 - p) * 26;
    ctx.fillStyle = `rgba(255,226,170,${0.6 + p * 0.4})`;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const c = Math.cos(a);
      const d = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x + c * (out - 7), y + d * (out - 7));
      ctx.lineTo(x + c * (out + 3) - d * 5, y + d * (out + 3) + c * 5);
      ctx.lineTo(x + c * (out + 3) + d * 5, y + d * (out + 3) - c * 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** The shell on its arc. False if this shot isn't a lob being followed (draw it the usual way). */
export function drawLob(ctx: Ctx, world: World, s: Shot, sprite: (x: number, y: number, size: number, rot: number) => void): boolean {
  // Reduce motion keeps the flat flight; the blast circle still says where.
  if (!isLob(s) || world.reduced) return false;
  const note = notes.get(world)?.shots.get(s);
  if (!note) return false;
  const { p, h, top } = lobAt(s, note.ox, note.oy);
  const lift = h / top;
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${0.5 - lift * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 8, 12 - lift * 3, 5 - lift * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // The shell's glow round the shadow: on a dark floor the shadow alone can't be seen.
  ctx.strokeStyle = "rgba(255,176,96,0.5)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // A short smoke trail down the arc behind it.
  for (let i = 4; i >= 1; i--) {
    const q = p - i * 0.055;
    if (q <= 0) continue;
    const back = p > 0 ? q / p : 0;
    ctx.fillStyle = `rgba(255,176,96,${0.42 - i * 0.085})`;
    ctx.beginPath();
    ctx.arc(note.ox + (s.x - note.ox) * back, note.oy + (s.y - note.oy) * back - 4 * top * q * (1 - q), 7 - i, 0, Math.PI * 2);
    ctx.fill();
  }
  const size = 23 + lift * 9;
  ctx.fillStyle = "rgba(10,6,8,0.6)";
  ctx.beginPath();
  ctx.arc(s.x, s.y - h, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  sprite(s.x, s.y - h, size, p * 7);
  return true;
}

// ── 2. Status ───────────────────────────────────────────────────────────────

/** How much bigger the small marks (z's, stars, notes) are drawn. */
export const markScale = () => (feedback.status && small ? 1.6 : 1);

/**
 * Armour by shape, in place of three thin rings that differ only in colour: a shell is thick broken plates, a husk
 * is a crown of pointed leaves, damp is drops running off.
 */
export function drawGuard(ctx: Ctx, e: Enemy, r: number) {
  const { x, y } = e;
  ctx.save();
  ctx.lineCap = "butt";
  if (e.guard === "rind" && e.shell > 0) {
    for (const [w, c] of [[6.5, "rgba(24,14,12,0.9)"], [3.8, "#f3e2c4"]] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      // One plate per chip it can still take (four at most): a gap is a plate knocked off.
      for (let i = 0; i < Math.min(4, Math.max(1, Math.ceil(e.shell))); i++) {
        const a = -Math.PI * 0.75 + (i * Math.PI) / 2;
        const half = 0.56 + (w > 5 ? 0.05 : 0);
        ctx.beginPath();
        ctx.arc(x, y, r + 3, a - half, a + half);
        ctx.stroke();
      }
    }
  } else if (e.guard === "husk") {
    ctx.fillStyle = "#e6c36a";
    ctx.strokeStyle = "rgba(36,22,8,0.9)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i * Math.PI) / 6;
      const c = Math.cos(a);
      const d = Math.sin(a);
      ctx.moveTo(x + c * (r - 1) - d * 4.5, y + d * (r - 1) + c * 4.5);
      ctx.lineTo(x + c * (r + 10), y + d * (r + 10));
      ctx.lineTo(x + c * (r - 1) + d * 4.5, y + d * (r - 1) - c * 4.5);
    }
    ctx.fill();
    ctx.stroke();
  } else if (e.guard === "damp") {
    ctx.fillStyle = "#8cc8e6";
    ctx.strokeStyle = "rgba(10,26,40,0.9)";
    ctx.lineWidth = 1.4;
    for (const [dx, dy] of [[-0.95, 0.1], [0.95, 0.1], [0, 0.95]]) {
      const cx = x + dx * r;
      const cy = y + dy * r;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.quadraticCurveTo(cx + 7, cy + 4, cx, cy + 5);
      ctx.quadraticCurveTo(cx - 7, cy + 4, cx, cy - 8);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Sticky: strings of honey from the fruit down to the carpet, so it reads apart from burning when both look orange. */
export function drawHoneyFeet(ctx: Ctx, e: Enemy, r: number) {
  if ((e.honeyed ?? 0) <= 0) return;
  const fy = e.y + r * 0.95;
  ctx.save();
  ctx.fillStyle = "rgba(232,168,48,0.85)";
  ctx.beginPath();
  ctx.ellipse(e.x, fy, r * 1.05, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const k of [-0.75, -0.3, 0.3, 0.75]) {
    ctx.moveTo(e.x + k * r * 0.8, fy - r * 0.55);
    ctx.quadraticCurveTo(e.x + k * r * 0.72, fy - r * 0.2, e.x + k * r * 1.1, fy);
  }
  ctx.stroke();
  ctx.restore();
}

/** A burning fruit's painted flames already say so by shape: its pip would only crowd out the others. */
export const pipsToShow = <P extends { id: string }>(pips: P[], flames: boolean): P[] => (flames ? pips.filter((p) => p.id !== "fire") : pips);

export interface PipRow<P> {
  x: number;
  y: number;
  pips: P[];
}

/**
 * The pip row, laid out for the whole crowd: small on a big board, big enough to read on a phone (where only the most
 * important two show), and a row that would cover another moves down by less than its own height, so it stays with its fruit.
 */
export function layPips<P>(rows: PipRow<P>[]): { rows: PipRow<P>[]; r: number; gap: number } {
  const r = small ? Math.min(FEEDBACK_LOOK.pipMax, Math.max(6.5, FEEDBACK_LOOK.pipCss / scale)) : FEEDBACK_LOOK.pipDesk;
  const gap = r * 2 + 2;
  const placed: PipRow<P>[] = [];
  for (const row of [...rows].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const pips = small ? row.pips.slice(0, 2) : row.pips;
    let y = row.y;
    const w = pips.length * gap;
    if (placed.some((o) => Math.abs(o.y - y) < r * 1.7 && Math.abs(o.x - row.x) < (w + o.pips.length * gap) / 2 - 2)) y += r * 1.8;
    placed.push({ x: row.x, y, pips });
  }
  return { rows: placed, r, gap };
}

// ── 3. Aim ──────────────────────────────────────────────────────────────────

/** Towers whose shot doesn't go to the fruit in `aimAt` (they pick a spot or a random fruit when they fire): no line. */
const NO_LINE: TowerKind[] = ["stomp", "bombard", "driver", "geese"];

/** The fruit the selected tower will really hit next: its own aim, or for a tower that picks at random, its shot in the air. */
export function aimedFruit(world: World): { t: Tower; e: Enemy } | null {
  const picked = world.towers.find((t) => t.id === world.hud.selected);
  if (!picked) return null;
  const t = picked.copy ?? picked;
  if (NO_LINE.includes(t.kind)) return null;
  const random = t.kind === "hive" || world.hud.upgrades.includes("cyberpop");
  let id = t.aimAt;
  if (random) {
    id = undefined;
    for (const s of world.shots) if (s.owner === picked.id || s.owner === t.id) id = s.target;
  }
  const e = id == null ? undefined : world.enemies.find((o) => o.id === id && o.hp > 0);
  return e ? { t: picked, e } : null;
}

/** Corner brackets round the fruit it aims at: nothing else on the board has corners. */
export function drawAimBrackets(ctx: Ctx, e: Enemy, r: number) {
  const d = r + 7;
  const s = Math.max(7, 5 / scale);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.moveTo(e.x + a * d, e.y + b * (d - s));
    ctx.lineTo(e.x + a * d, e.y + b * d);
    ctx.lineTo(e.x + a * (d - s), e.y + b * d);
  }
  ctx.strokeStyle = "rgba(20,12,10,0.85)";
  ctx.lineWidth = Math.max(5, 3 / scale);
  ctx.stroke();
  ctx.strokeStyle = "#ffe08a";
  ctx.lineWidth = Math.max(2.4, 1.5 / scale);
  ctx.stroke();
  ctx.restore();
}

/** The selected tower's line: thin while it reloads, bright for the moment it fires. `spot` is where a fruit is drawn. */
export function drawAimLine(ctx: Ctx, world: World, spot: (e: Enemy) => Pt) {
  const a = aimedFruit(world);
  if (!a) return;
  const to = spot(a.e);
  const dx = to.x - a.t.x;
  const dy = to.y - a.t.y;
  const len = Math.hypot(dx, dy);
  const from = 26;
  const end = len - a.e.r * 1.25 - 12;
  if (end <= from) return;
  // Reduce motion keeps it steady.
  const hot = !world.reduced && world.anim - (notes.get(world)?.gun?.at ?? -Infinity) < 0.14;
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.t.x + (dx / len) * from, a.t.y + (dy / len) * from);
  ctx.lineTo(a.t.x + (dx / len) * end, a.t.y + (dy / len) * end);
  ctx.strokeStyle = `rgba(20,12,10,${hot ? 0.6 : 0.35})`;
  ctx.lineWidth = Math.max(4, 2.6 / scale);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,224,138,${hot ? 0.95 : 0.5})`;
  ctx.lineWidth = Math.max(hot ? 2.4 : 1.4, (hot ? 1.6 : 1) / scale);
  ctx.stroke();
  ctx.restore();
}

// ── 4. Impact (prototype, off) ───────────────────────────────────────────────────────────────

/** A small fixed pseudo-random number in [0, 1): the same mark each frame, and none of the game's own randomness. */
const pick = (seed: number, k: number) => {
  const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** The green flecks the engine throws for every shot alike: left out while the hit marks are on. */
export const plainFleck = (color: string) => feedback.impact && color === "#3f9a5c";

/** Hit marks, one shape per kind. They start at the fruit's rim and go outward, so its face stays clear. */
export function drawImpacts(ctx: Ctx, world: World, spot: (p: Pt) => Pt) {
  const n = notes.get(world);
  if (!n?.impacts.length) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Thin marks vanish on a phone: draw them a little heavier there.
  const w = small ? 1.5 : 1;
  for (const i of n.impacts) {
    const age = (world.anim - i.at) / FEEDBACK_LOOK.impactLife;
    if (age < 0 || age >= 1) continue;
    const k = world.reduced ? 0.55 : 1 - (1 - age) ** 2;
    const at = spot(i);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.globalAlpha = Math.min(1, (1 - age) * 1.6);
    // The painted fruit is wider than the radius the rules use.
    const rim = i.r * 1.35 + 2;
    if (i.look === "melon") {
      // Juice: fat drops thrown on past the fruit, with black seeds.
      for (let j = 0; j < 6; j++) {
        const a = i.ang + (j - 2.5) * 0.42 + (pick(i.seed, j) - 0.5) * 0.2;
        const d = rim + 2 + k * (10 + pick(i.seed, j + 9) * 9);
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = j % 2 ? "#ff6b78" : "#ffd3d0";
        ctx.beginPath();
        ctx.ellipse(d, 0, 5 * w, 2.8 * w, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1a0c0e";
        ctx.beginPath();
        ctx.arc(d + 7, 2, 1.5 * w, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (i.look === "fire") {
      // Tongues licking up off the rim.
      for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.55;
        const bx = Math.cos(a) * rim;
        const by = Math.sin(a) * rim;
        const h = (9 + pick(i.seed, j) * 7) * (0.6 + k * 0.7) * (small ? 1.2 : 1);
        for (const [c, m] of [["#ff7a2a", 1], ["#ffe08a", 0.5]] as const) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(bx - 4.5 * m, by);
          ctx.quadraticCurveTo(bx - 3 * m, by - h * 0.6 * m, bx + 2, by - h * m);
          ctx.quadraticCurveTo(bx + 5 * m, by - h * 0.4 * m, bx + 4.5 * m, by);
          ctx.fill();
        }
      }
    } else if (i.look === "ice") {
      // Straight, sharp shards.
      ctx.fillStyle = "#e8f7ff";
      ctx.strokeStyle = "rgba(30,70,110,0.85)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2 + 0.2;
        const c = Math.cos(a);
        const d = Math.sin(a);
        const o = rim + k * 5;
        const l = j % 2 ? 7 : 12;
        ctx.moveTo(c * o - d * 2.6 * w, d * o + c * 2.6 * w);
        ctx.lineTo(c * (o + l), d * (o + l));
        ctx.lineTo(c * o + d * 2.6 * w, d * o - c * 2.6 * w);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    } else if (i.look === "mortar") {
      // Chunks of rind and dust thrown out low across the carpet.
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2 + pick(i.seed, j) * 0.5;
        const d = rim + k * 26;
        const px = Math.cos(a) * d;
        const py = Math.sin(a) * d * 0.8 - Math.sin(k * Math.PI) * 9;
        ctx.fillStyle = "rgba(196,170,136,0.5)";
        ctx.beginPath();
        ctx.arc(px * 0.8, py * 0.8 + 3, 4 + k * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + k * 5);
        ctx.fillStyle = j % 2 ? "#ff9a3c" : "#b8521c";
        ctx.strokeStyle = "rgba(30,12,4,0.8)";
        ctx.lineWidth = 1;
        ctx.fillRect(-4 * w, -2.6 * w, 8 * w, 5.2 * w);
        ctx.strokeRect(-4 * w, -2.6 * w, 8 * w, 5.2 * w);
        ctx.restore();
      }
    } else if (i.look === "pierce") {
      // Splinters where the spear came out, on the far side.
      ctx.rotate(i.ang);
      ctx.strokeStyle = "rgba(24,12,6,0.85)";
      for (const [lw, c] of [[3.8 * w, "rgba(24,12,6,0.75)"], [1.8 * w, "#ffe6bd"]] as const) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = c;
        ctx.beginPath();
        for (const s of [-0.42, 0, 0.42]) {
          const o = rim + 1 + k * 6;
          ctx.moveTo(Math.cos(s) * o, Math.sin(s) * o);
          ctx.lineTo(Math.cos(s) * (o + (s ? 5 : 8)), Math.sin(s) * (o + (s ? 5 : 8)));
        }
        ctx.stroke();
      }
    } else if (i.look === "clink") {
      // It did nothing: one grey tick on the side it came from.
      ctx.rotate(i.ang + Math.PI);
      ctx.strokeStyle = "#d8d2c6";
      ctx.lineWidth = 2.4 * w;
      ctx.beginPath();
      ctx.arc(0, 0, rim + 4 + k * 3, -0.45, 0.45);
      ctx.stroke();
    } else {
      // Seeds, flies, worms, peel (dots) and ink, potions, vials (blots): small, on the side it came from.
      ctx.rotate(i.ang + Math.PI);
      ctx.fillStyle = `rgb(${i.color})`;
      const blot = i.look === "blot";
      for (let j = 0; j < 3; j++) {
        const a = (j - 1) * 0.5;
        const d = rim + 3 + k * 7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, (blot ? 4 - j * 0.7 : 2) * w, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

// ── 5. Upgrade ──────────────────────────────────────────────────────────────

/** What changed between two readings of a tower, biggest first, two at most. A fitting with no number shows as "other". */
export function chipsFor(was: Stats, now: Stats, fitted: boolean): Chip[] {
  const out: Chip[] = [];
  const pct = (a: number, b: number) => (a > 0 ? (b / a - 1) * 100 : 0);
  if (now.range < GLOBAL_RANGE && was.range < GLOBAL_RANGE) out.push({ icon: "range", pct: pct(was.range, now.range) });
  out.push({ icon: "dmg", pct: pct(was.dmg, now.dmg) });
  if (was.interval > 0 && now.interval > 0) out.push({ icon: "speed", pct: pct(now.interval, was.interval) });
  const better = out.filter((c) => c.pct >= 1).sort((a, b) => b.pct - a.pct).slice(0, 2);
  return better.length || !fitted ? better : [{ icon: "other", pct: 0 }];
}

/** Real seconds since it lit: the world runs `speed` times as fast as the clock. */
const glowAge = (world: World, g: Glow) => (world.anim - g.at) / Math.max(1, world.hud.speed);

function watchUpgrades(world: World, n: Notes) {
  if (!statsOf) return;
  const h = world.hud;
  n.glows = n.glows.filter((g) => glowAge(world, g) < FEEDBACK_LOOK.glowLife);
  const greats = world.towers.filter((t) => t.great).length;
  const fits = Object.values(h.fitted).reduce((s, m) => s + (m?.length ?? 0), 0);
  const taken = h.upgrades.length + fits + greats;
  const stamp = `${h.upgrades.length}/${fits}/${greats}`;
  const read = () => {
    n.base.clear();
    for (const t of world.towers) {
      const s = statsOf!(t.id);
      if (s) n.base.set(t, { dmg: s.dmg, range: s.range, interval: s.interval });
      n.mods.set(t, t.mods.length + (t.great ? 100 : 0));
    }
    n.count = world.towers.length;
  };
  if (n.stamp && stamp !== n.stamp && taken > n.taken) {
    for (const t of world.towers) {
      const was = n.base.get(t);
      if (!was) continue;
      const fitted = (n.mods.get(t) ?? 0) !== t.mods.length + (t.great ? 100 : 0);
      const old = n.waiting.get(t);
      n.waiting.set(t, { was: old?.was ?? was, fitted: fitted || Boolean(old?.fitted) });
    }
    read();
  } else if (!n.stamp || stamp !== n.stamp || n.count !== world.towers.length || n.frame % 30 === 0) read();
  n.stamp = stamp;
  n.taken = taken;

  // Wait until the board can be seen: no shelf card over it, and on a phone no back room either.
  if (!n.waiting.size || (h.phase !== "prep" && h.phase !== "combat") || (small && h.workshop != null)) return;
  const found: Glow[] = [];
  for (const [t, { was, fitted }] of n.waiting) {
    if (!world.towers.includes(t)) continue;
    const now = statsOf(t.id);
    const chips = now ? chipsFor(was, now, fitted) : [];
    if (now && chips.length) found.push({ t, at: 0, chips, r0: was.range, r1: now.range, many: 0 });
  }
  n.waiting.clear();
  found.sort((a, b) => a.t.x - b.t.x || a.t.y - b.t.y);
  found.slice(0, FEEDBACK_LOOK.maxGlows).forEach((g, i) => {
    g.at = world.anim + (world.reduced ? 0 : Math.min(FEEDBACK_LOOK.glowSpread, i * 0.03) * Math.max(1, h.speed));
    g.many = found.length;
    n.glows = n.glows.filter((o) => o.t !== g.t);
    n.glows.push(g);
  });
}

function icon(ctx: Ctx, kind: Chip["icon"], x: number, y: number, s: number) {
  ctx.beginPath();
  if (kind === "range") {
    // Arrows pushing outward.
    for (const d of [-1, 1]) {
      ctx.moveTo(x + d * s * 0.45, y - s * 0.6);
      ctx.lineTo(x + d * s, y);
      ctx.lineTo(x + d * s * 0.45, y + s * 0.6);
    }
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.stroke();
  } else if (kind === "speed") {
    for (const d of [-0.7, 0.1]) {
      ctx.moveTo(x + d * s, y - s * 0.75);
      ctx.lineTo(x + (d + 0.7) * s, y);
      ctx.lineTo(x + d * s, y + s * 0.75);
    }
    ctx.stroke();
  } else {
    // Damage: an eight-pointed burst. Anything else: a four-pointed sparkle.
    const points = kind === "dmg" ? 8 : 4;
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      const d = i % 2 ? s * (kind === "dmg" ? 0.55 : 0.3) : s;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      else ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/** Towers that just got better: a gold ring closes up round the base, the new reach opens out, and a tag says what. */
export function drawUpgrades(ctx: Ctx, world: World) {
  const n = notes.get(world);
  if (!n?.glows.length) return;
  const fs = Math.min(20, Math.max(11, 10 / scale));
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.font = `700 ${fs}px 'Outfit Variable', Outfit, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const g of n.glows) {
    const age = glowAge(world, g);
    if (age < 0 || age >= FEEDBACK_LOOK.glowLife || !world.towers.includes(g.t)) continue;
    const { x, y } = g.t;
    const fade = Math.min(1, (FEEDBACK_LOOK.glowLife - age) / 0.3);
    const k = world.reduced ? 1 : Math.min(1, age / 0.25);
    const ease = 1 - (1 - k) ** 3;
    // New reach, only when it's a few towers: a board full of circles says nothing.
    if (g.many <= 4 && g.r1 > g.r0 + 1 && g.r1 < GLOBAL_RANGE) {
      ctx.globalAlpha = fade * 0.75;
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = Math.max(2, 1.4 / scale);
      ctx.beginPath();
      ctx.arc(x, y, g.r0 + (g.r1 - g.r0) * ease, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = fade * 0.95;
    const wide = g.t.great ? 1.7 : 1;
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = Math.max(2.5, 1.6 / scale);
    ctx.beginPath();
    ctx.ellipse(x, y + 15, (22 + (1 - ease) * 20) * wide, (9 + (1 - ease) * 9) * wide, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (!world.reduced && k < 1) {
      // A quick lift of light up the tower.
      ctx.fillStyle = `rgba(255,232,160,${0.4 * (1 - k)})`;
      ctx.fillRect(x - 19 * wide, y + 17 - 46 * k, 38 * wide, 12);
    }
    // The tag. With many towers on a phone, only the symbol.
    const words = !(small && g.many > 6);
    const s = fs * 0.42;
    const parts = g.chips.slice(0, small ? 1 : 2).map((c) => ({ c, text: words && c.icon !== "other" ? `+${Math.round(c.pct)}%` : "" }));
    const widths = parts.map((p) => s * 2 + (p.text ? ctx.measureText(p.text).width + 4 : 0));
    const total = widths.reduce((a, b) => a + b, 0) + (parts.length - 1) * 6 + 10;
    const top = Math.max(fs, y - 34 * wide - (world.reduced ? 6 : ease * 6));
    let cx = Math.max(2, Math.min(world.w - total - 2, x - total / 2));
    ctx.fillStyle = "rgba(20,12,14,0.88)";
    ctx.beginPath();
    ctx.rect(cx, top - fs * 0.75, total, fs * 1.5);
    ctx.fill();
    ctx.strokeStyle = "#c6a15a";
    ctx.lineWidth = 1;
    ctx.stroke();
    cx += 5;
    parts.forEach((p, i) => {
      ctx.strokeStyle = ctx.fillStyle = "#ffe08a";
      ctx.lineWidth = Math.max(1.6, fs * 0.14);
      icon(ctx, p.c.icon, cx + s, top, s);
      ctx.fillStyle = "#f6ead0";
      if (p.text) ctx.fillText(p.text, cx + s * 2 + 4, top + 0.5);
      cx += widths[i] + 6;
    });
  }
  ctx.restore();
}
