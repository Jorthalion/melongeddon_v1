/**
 * Whether the things in a saved night are whole: `runProblem` in engine.ts checks the night itself (keeper, room,
 * upgrades, tower tiles), this checks every list the game walks each frame. A single missing or absurd number there
 * would otherwise freeze or crash the game after Resume. Fields it doesn't know (a newer version's) are left alone.
 */
import { NATIVE_INFO } from "../game/rules.ts";

type Kind = "number" | "string" | "boolean" | "array";
/** What each thing in a list must have, and what else it may have, by type. */
interface Shape {
  must: Partial<Record<Kind, string>>;
  may?: Partial<Record<Kind, string>>;
}

const LISTS: Record<string, Shape> = {
  enemies: {
    must: { number: "id x y hp maxHp speed slow gold r wp chill freeze", string: "kind" },
    may: {
      number: "shell poisonCd stingT sting poisonT poison poisonDps burnT burnDps burnBy wildAcc charred markCd stingBy poisonBy stomped honeyed rallyCd line route drowsy ink inkMul readT writT overruled worm wormDps wormBy driven driveReady organReady mends bay bedTime vineCd grew rallied descend halt brawl panic frost frostT iced doused blaze dozeHits restT iceHeld thawT reportT fumeCd healT",
      string: "guard",
      boolean: "boss split raw bread reverse honked matriarch mini gosling leader",
    },
  },
  towers: {
    must: { number: "id c r x y cd aim paid", string: "kind", array: "mods" },
    may: { number: "born bank chord aimAt grown volley rally orbit spin studyMarks leg blast gateDown gateAge geeseReady copyFrom", string: "target trigger", boolean: "orange mendReady bladeRally roostReady honked idle" },
  },
  shots: {
    must: { number: "id x y tx ty target dmg life", string: "element" },
    may: { number: "owner bounces bounceRatio knock splash inkTime inkMul wormDps splashRatio splashChill cover chill freezeExtra fireLife fireBurn kills", boolean: "orange procs lock" },
  },
  pools: { must: { number: "x y r life max" }, may: { number: "burn owner toxic rot flare", boolean: "hot vael honey" } },
  lines: { must: { number: "x y x2 y2 life max width", string: "color" } },
  writing: { must: { number: "x y life" } },
  rings: { must: { number: "x y r life max", string: "color" }, may: { boolean: "fill" } },
  flyers: { must: { number: "x y ox oy ux uy t dmg dist width side dur heading", string: "kind", array: "trail" }, may: { number: "id owner route left inkTime lx ly wp carryBurn" } },
  stains: { must: { number: "x y r life max seed", string: "color" } },
  marks: { must: { number: "x y life max rot seed", string: "kind" } },
  bits: { must: { number: "x y vx vy life max s", string: "color" } },
  floaters: { must: { number: "x y life", string: "text color" }, may: { number: "size" } },
  sparks: { must: { number: "x y x2 y2 life" } },
  stomps: { must: { number: "x y life max" } },
  landings: { must: { number: "drop left" } },
  brawls: { must: { number: "x y life max" } },
  cocoons: { must: { number: "x y wp left" }, may: { number: "route" } },
  ice: { must: { number: "x y r left max" } },
  points: { must: { number: "x y" } },
  trunk: { must: { number: "x y" } },
  turns: { must: { number: "c r rot" } },
};
const QUEUED: Shape = {
  must: { number: "t", string: "kind" },
  may: { number: "tough drop line", string: "guard native", boolean: "split raw chute pit gall borrower leader" },
};
const POINT = LISTS.points;

/** No number the game keeps comes near this. (Infinity is one it does keep: a shelf life with no end.) */
const HUGE = 1e12;
/** How far off the board anything can be, in px. */
const OFF = 2000;
const PLACES = new Set(["x", "y", "x2", "y2", "ox", "oy", "tx", "ty"]);

const isThing = (v: unknown): v is Record<string, unknown> => v != null && typeof v === "object" && !Array.isArray(v);
const typeOf = (v: unknown) => (Array.isArray(v) ? "array" : typeof v);

function thingProblem(thing: unknown, shape: Shape): string {
  if (!isThing(thing)) return "not a thing";
  for (const [type, names] of Object.entries(shape.must))
    for (const k of names.split(" ")) {
      if (typeOf(thing[k]) !== type || Number.isNaN(thing[k])) return k;
      if (PLACES.has(k) && !(Math.abs(thing[k] as number) <= OFF)) return k;
    }
  for (const [type, names] of Object.entries(shape.may ?? {}))
    for (const k of names.split(" ")) if (thing[k] != null && (typeOf(thing[k]) !== type || Number.isNaN(thing[k]))) return k;
  return "";
}

/** The first absurd number anywhere in the save, by where it is. */
function hugeNumber(v: unknown, at: string): string {
  if (typeof v === "number") return Number.isNaN(v) || (Number.isFinite(v) && Math.abs(v) > HUGE) ? at : "";
  if (!v || typeof v !== "object") return "";
  for (const [k, x] of v instanceof Map || v instanceof Set ? [...v].entries() : Object.entries(v)) {
    const bad = hugeNumber(x, `${at}.${k}`);
    if (bad) return bad;
  }
  return "";
}

/** What is broken in a saved night's lists ("" if nothing). `board` is the room's real size. */
export function runShapeProblem(world: Record<string, unknown>, vars: Record<string, unknown>, board: { cols: number; rows: number; cell: number }, knownFruit: (kind: unknown) => boolean): string {
  const huge = hugeNumber(world, "world") || hugeNumber(vars, "vars");
  if (huge) return `a number out of range (${huge})`;
  if (world.cols !== board.cols || world.rows !== board.rows || world.w !== board.cols * board.cell || world.h !== board.rows * board.cell) return "the board's size";
  for (const [name, shape] of Object.entries(LISTS)) {
    const list = world[name];
    // Older saves may lack a list added since; the engine says so itself where that matters.
    if (list == null) continue;
    if (!Array.isArray(list)) return `${name} isn't a list`;
    for (const thing of list) {
      const bad = thingProblem(thing, shape);
      if (bad) return `${name}: ${bad}`;
    }
  }
  const seg = (list: unknown) => Array.isArray(list) && list.length > 1 && list.every((p) => !thingProblem(p, POINT));
  if (!seg(world.points)) return "the carpet";
  for (const name of ["routes", "segments"]) if (!Array.isArray(world[name]) || !(world[name] as unknown[]).length || !(world[name] as unknown[]).every(seg)) return `the carpet's ${name}`;
  for (const name of ["doors", "exits"]) if (world[name] != null && !(world[name] as unknown[]).every((d) => isThing(d) && d.cells instanceof Set && Array.isArray(d.seg) && d.seg.every((p) => !thingProblem(p, POINT)))) return name;
  for (const name of ["pathCells", "vergeCells", "shelfCells", "trackCells"])
    if (![...((world[name] as Set<unknown> | null) ?? [])].every((k) => typeof k === "string" && /^-?\d+,-?\d+$/.test(k))) return name;
  const length = (world.points as unknown[]).length;
  for (const e of world.enemies as Array<Record<string, number>>) {
    if (!knownFruit(e.kind)) return "unknown fruit";
    if (!Number.isInteger(e.wp) || e.wp < 0) return "enemies: wp";
    if (!(e.maxHp > 0) || !(e.speed >= 0)) return "enemies: strength";
  }
  if (!length) return "the carpet";
  const crank = world.crankAnim;
  if (crank != null && thingProblem(crank, { must: { number: "bay left dir" } })) return "crankAnim";
  if (![...(vars.tally as Map<unknown, unknown>).values()].every((t) => !thingProblem(t, { must: { number: "dmg pops" } }) && ((t as { vs?: unknown }).vs == null || isThing((t as { vs?: unknown }).vs)))) return "tally";
  for (const name of ["queue", "drops"]) {
    for (const q of vars[name] as unknown[]) {
      if (!isThing(q)) return `${name}: not a thing`;
      if (name === "drops" && (typeof q.scale !== "number" || typeof q.t !== "number")) return "drops: when";
      const due = name === "drops" ? q.q : q;
      const bad = thingProblem(due, QUEUED);
      if (bad) return `${name}: ${bad}`;
      if (!knownFruit((due as Record<string, unknown>).kind)) return "unknown fruit";
      // A room's own fruit is looked up by name as it walks in: a name nobody knows would stop the night there.
      const native = (due as Record<string, unknown>).native;
      if (native != null && !Object.hasOwn(NATIVE_INFO, native as string)) return "unknown fruit";
    }
  }
  return "";
}
