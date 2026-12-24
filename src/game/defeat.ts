import type { Hud, TowerKind, World } from "./engine.ts";
import { COUNTERS, countersFor, type BuildInfo, type CounterId } from "./counters.ts";
import { nameOf } from "./enemyInfo.ts";
import { siegeOfLeak, type Leak } from "./leaks.ts";
import { isFast } from "./warnings.ts";

/**
 * Why a night was lost, from what the game wrote down and nothing else: the fruit that reached the door in the
 * last wave (`world.leakLog`), the stacks lost, and the towers standing at the end. No guesses: a line with no
 * record behind it isn't there.
 */
export interface DefeatReasons {
  wave: number;
  waveName: string;
  /** Stacks lost in the last wave, and all night. */
  lost: number;
  lostTonight: number;
  /** What got through in the last wave, the costliest first. */
  through: Array<{ name: string; count: number; lost: number; armoured: boolean; leak: Leak }>;
  /** Armour played a part ("" when the record doesn't show it). */
  armour: string;
  /** One thing to try (or that nothing was built), or "" when the record doesn't point one way. */
  advice: string;
}

type Night = Pick<World, "leakLog" | "towers"> & {
  runLog: Pick<World["runLog"], "stacksLost" | "built">;
  hud: Pick<Hud, "wave" | "waveName" | "upgrades" | "night" | "drafted" | "lockedTowers">;
};

/** Advice needs at least this many stacks lost in the last wave: one stray fruit proves nothing. */
export const ADVICE_STACKS = 2;
/** Towers that slow, stop or hold fruit, whole or in part. */
const SLOWS: TowerKind[] = ["still", "freeze", "bell", "honey", "stomp", "lionblade", "flask", "geese", "bombard", "gourdgate", "desk", "pamphlet", "reader", "scales", "cauldron", "quackliber"];
const ARMOUR = { rind: "shells", husk: "husks", damp: "damp" } as const;
const ARMOUR_ID: Record<NonNullable<Leak["guard"]>, CounterId> = { rind: "shell", husk: "husk", damp: "damp" };
const ARMOUR_WORD = { rind: "Shelled", husk: "Husked", damp: "Damp" } as const;

const leakName = (l: Leak) => [l.guard ? ARMOUR_WORD[l.guard] : l.bread ? "Baked" : "", nameOf(l), l.mini ? "(mini)" : ""].filter(Boolean).join(" ");
const standingKind = (t: World["towers"][number]) => (t.kind === "copycat" && t.copy ? t.copy.kind : t.kind);
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : (xs[0] ?? ""));

/** Null when there's no full record of the last wave (a night picked up mid-wave from an older save). */
export function defeatReasons(w: Night, dropsCovered = true): DefeatReasons | null {
  const log = w.leakLog;
  if (!log || !log.leaks.length || log.wave !== w.hud.wave) return null;
  const kinds = w.towers.map(standingKind);
  const upgrades = w.hud.upgrades;
  const build: BuildInfo = { kinds: new Set(kinds), upgrades, dropsCovered };
  const lostTo = (is: (l: Leak) => boolean) => log.leaks.reduce((n, l) => n + (is(l) ? l.lost : 0), 0);
  const lost = lostTo(() => true);

  const through: DefeatReasons["through"] = [];
  for (const leak of log.leaks) {
    const name = leakName(leak);
    const row = through.find((r) => r.name === name);
    if (row) {
      row.count += 1;
      row.lost += leak.lost;
    } else through.push({ name, count: 1, lost: leak.lost, armoured: Boolean(leak.guard), leak });
  }
  through.sort((a, b) => b.lost - a.lost || b.count - a.count);

  // Armour: more than half the stacks went to fruit still wearing it, with at most one tower that answers it.
  const guards = [...new Set(log.leaks.flatMap((l) => (l.guard && l.lost > 0 ? [l.guard] : [])))];
  const answers = kinds.filter((k) => guards.some((g) => COUNTERS[ARMOUR_ID[g]].answers({ kinds: new Set([k]), upgrades, dropsCovered }))).length;
  let armour = "";
  if (kinds.length && lost > 0 && lostTo((l) => Boolean(l.guard)) * 2 > lost && answers <= 1) {
    const worn = log.leaks.filter((l) => l.guard).length;
    const had = `${answers ? "only 1" : "none"} of your ${kinds.length} tower${kinds.length === 1 ? "" : "s"} beats ${list(guards.map((g) => ARMOUR[g]))}`;
    armour = `Armour was a factor: ${worn} of ${log.leaks.length} still had it on, and ${had}.`;
  }

  // One suggestion: only if a single cause took more than half the stacks and nothing standing answers it.
  const canBuild = (k: TowerKind) => (w.hud.night !== "draft" || w.hud.drafted.includes(k)) && !w.hud.lockedTowers.includes(k);
  const open = (id: CounterId) => !COUNTERS[id].answers(build);
  const most = (is: (l: Leak) => boolean) => lostTo(is) * 2 > lost;
  const found: string[] = [];
  if (!kinds.length) {
    const built = Object.values(w.runLog.built).some((n) => (n ?? 0) > 0);
    found.push(built ? "You had no towers standing at the end, so nothing could stop them." : "You didn't build a tower, so nothing could stop them. Pick one, then tap the floor beside the carpet.");
  }
  if (lost >= ADVICE_STACKS && kinds.length) {
    const bare = guards.filter((g) => open(ARMOUR_ID[g]));
    if (most((l) => Boolean(l.guard && bare.includes(l.guard)))) {
      const what = list(bare.map((g) => ARMOUR[g]));
      if (!w.runLog.built.peeler && canBuild("peeler")) found.push(`Try a Peeler: it strips ${what}.`);
      else found.push(`Against ${what}, bring ${COUNTERS[ARMOUR_ID[bare[0]]].short}.`);
    }
    for (const id of ["pit", "boxed", "gall", "para", "boss"] as const)
      if (open(id) && most((l) => countersFor(l).includes(id))) found.push(`Against ${COUNTERS[id].label}, bring ${COUNTERS[id].short}.`);
    const slowable = (l: Leak) => !l.guard && l.native !== "express" && isFast({ kind: l.kind, siege: siegeOfLeak(l) });
    const slows = w.towers.some((t) => SLOWS.includes(standingKind(t)) || t.mods.includes("chill"));
    if (!slows && most(slowable)) {
      const slow = (["still", "freeze"] as const).filter(canBuild).map((k) => ({ still: "a Still", freeze: "a Freeze cannon" })[k]);
      if (slow.length) found.push(`Most of them were fast. Try ${slow.join(" or ")} to slow them down.`);
    }
  }
  return { wave: log.wave, waveName: w.hud.waveName, lost, lostTonight: w.runLog.stacksLost, through, armour, advice: found.length === 1 ? found[0] : "" };
}
