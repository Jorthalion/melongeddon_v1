import { LOOP, SIEGE, STATS, type WaveGroup } from "./engine.ts";
import { COUNTERS, countersFor, type CounterId } from "./counters.ts";

/** What a Coming up warning is about: an entry in the counters table, or a trait with no single tower that beats it. */
export type WarningId = CounterId | "tank" | "split" | "raw" | "fast";

export interface Warning {
  id: WarningId;
  /** "Husks", "Fast", "Mini-boss". */
  words: string;
  /** How many of the wave's enemies have it. */
  count: number;
  /** What beats it, in a few words; "" where the game has no real answer. */
  counter: string;
  /** What it does, for the ones with no counter. */
  does: string;
}

type Marked = Pick<WaveGroup, "kind" | "guard" | "split" | "raw" | "pit" | "gall" | "native" | "siege" | "boss" | "mini">;

/** Fast on its feet: the Loop's own line (`LOOP.fastSpeed`) for the fruit's plain speed, before the difficulty's. */
export function isFast(g: Pick<Marked, "kind" | "siege">): boolean {
  const own = g.siege ? (SIEGE as unknown as Record<string, { speed?: number }>)[g.siege]?.speed : undefined;
  return (own ?? STATS[g.kind].speed) >= LOOP.fastSpeed;
}

const WORDS: Record<WarningId, string> = {
  boss: "Boss",
  husk: "Husks",
  shell: "Shells",
  damp: "Damp",
  pit: "Stone pits",
  boxed: "Box Cats",
  tank: "Tanks",
  para: "Paratroopers",
  gall: "Gall riders",
  split: "Split",
  raw: "Raw",
  fast: "Fast",
};
/** Most pressing first. */
const ORDER = Object.keys(WORDS) as WarningId[];

/** The warnings one group carries. */
export function warningIds(g: Marked): WarningId[] {
  const out: WarningId[] = [...countersFor(g)];
  if (g.siege === "tank") out.push("tank");
  if (g.split) out.push("split");
  if (g.raw) out.push("raw");
  if (isFast(g)) out.push("fast");
  return ORDER.filter((id) => out.includes(id));
}

/** A wave's warnings: armour, bosses, odd defences and fast fruit, with how many and what beats them. */
export function warningsFor(groups: Array<Marked & { count: number }>): Warning[] {
  return ORDER.flatMap((id): Warning[] => {
    const has = groups.filter((g) => warningIds(g).includes(id));
    if (!has.length) return [];
    const count = has.reduce((n, g) => n + g.count, 0);
    const words = id === "boss" && has.every((g) => g.mini) ? "Mini-boss" : WORDS[id];
    let counter = id in COUNTERS ? COUNTERS[id as CounterId].short : "";
    let does = "";
    if (id === "tank") counter = "towers behind them (half damage from the front)";
    if (id === "split") does = "each cracks into four melons";
    if (id === "raw") does = "the first burn bakes them, it doesn't hurt them";
    if (id === "fast") {
      // Husks shrug off slows, and nothing slows Express Corn on a belt.
      if (has.some((g) => g.guard !== "husk" && g.native !== "express")) counter = "slow them: a Still or a Freeze cannon";
      else does = "slows don't hold them";
    }
    return [{ id, words, count, counter, does }];
  });
}

/** `WavePreview.flags` and `notes` that say the same as a warning: the bar shows the warning instead. */
const SAME = ["Boss", "Paratroopers", "Box Cats (can't be aimed at)", "Gall riders", "Armoured front"];
const SAME_NOTES = ["Split pumpkins crack into four melons", "A gall rides each gall pumpkin"];
export const otherFlags = (flags: string[]) => flags.filter((f) => !SAME.includes(f));
export const otherNotes = (notes: string[]) => notes.filter((n) => !SAME_NOTES.includes(n));
