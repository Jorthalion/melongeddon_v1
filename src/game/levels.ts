/**
 * Keeper levels: each keeper earns XP when played, levels 1 to 10, and unlocks a choice of
 * two perks at levels 2, 4, 6, 8 and 10. Picks can be changed on the setup screen before any
 * night, and apply from the next run.
 */
import { canSaveProgress, writeKeeping } from "../lib/saves.ts";
import type { Difficulty, HeroId } from "./rules.ts";
import { HEROES, MIDNIGHT_WAVES } from "./rules.ts";

export const MAX_LEVEL = 10;
/** Levels that open a perk choice. */
export const PERK_LEVELS = [2, 4, 6, 8, 10] as const;

/**
 * XP for a wave cleared, on average over a whole night (later waves pay more: see `waveXp`), and on top
 * of that for winning a story night.
 */
export const XP_PER_WAVE = 10;
export const XP_WIN = 50;
export const XP_RATE: Record<Difficulty, number> = { easy: 0.5, normal: 1, hard: 1.5, overdue: 2 };

/** XP needed to go from `level` to the next one. */
export const xpToNext = (level: number) => 100 + 30 * (level - 1);

/** Total XP needed to reach `level`. */
export function xpForLevel(level: number) {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

export function levelFor(xp: number) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

/** Where `xp` sits inside its level, for the progress bar. `need` is 0 at the top level. */
export function levelProgress(xp: number) {
  const level = levelFor(xp);
  if (level >= MAX_LEVEL) return { level, into: 0, need: 0 };
  return { level, into: xp - xpForLevel(level), need: xpToNext(level) };
}

/**
 * What a perk does. Every field is optional and neutral when missing.
 * "sig" is the keeper's own tower.
 */
export interface PerkFx {
  /** Extra seeds and stacks at the start of a run. */
  seeds?: number;
  lives?: number;
  /** Extra seeds for every kill, and after every wave cleared. */
  killSeeds?: number;
  waveSeeds?: number;
  /** Multipliers for every cannon you build (not allies). */
  allDmg?: number;
  allRange?: number;
  /** Keeper's own tower: damage, reach and time between shots multipliers, seeds off, extra copies. */
  sigDmg?: number;
  sigRange?: number;
  sigPace?: number;
  sigCost?: number;
  sigExtra?: number;
  /** Card Catalogue: extra fruit per chain, and damage kept per chain hit. */
  chains?: number;
  chainRatio?: number;
  /** R&D Cauldron: puddle lifetime and width multipliers. */
  poolLife?: number;
  poolWide?: number;
  /** Vaelithra: how long her slow lasts, multiplier. */
  chill?: number;
  /** Pumpkin Trebuchet: knockback and splash multipliers. */
  knock?: number;
  splash?: number;
  /** Scales of Justice: extra share of health taken (plain and court weighings alike). */
  share?: number;
  /** Legal Elf: extra Objections a wave (Sustained), 1 = an extra pick every fifth wave with an unhinged card (Prompt Drop). */
  objections?: number;
  promptDrop?: number;
  /** Foot of the Law: how wide it lands, multiplier (Heavy Footed); 1 = everything it stomps is honeyed (Contempt of Court); extra feet you can build (Second Foot). */
  stompWide?: number;
  stompHoney?: number;
  stompExtra?: number;
  /** Honeyed Heel: 1 = more prints down at once, and they last longer (Sticky Situation). */
  sticky?: number;
  /** Ooze Clues: extra leaks absorbed each wave. */
  absorb?: number;
  /** Mimic Chest: extra seeds per meal. */
  loot?: number;
  /** Dr. Samodovol's pick: 1 = drawn from the last shelf (Footnote), seeds paid when he takes it (Annotated). */
  footnote?: number;
  annotated?: number;
  /** History Lectern: extra slow on the noted kind (Cited Edition), 1 = notes fruit past halfway (Midpoint), extra waves the note lasts (Carried Note). */
  lectureSlow?: number;
  midpoint?: number;
  carriedNote?: number;
  /** Doctor's pick: extra picks on each shelf (Second Opinion), faster firing per pick taken, up to 3 (Close Reading). */
  secondOpinion?: number;
  closeReading?: number;
  /** Quackarot: aura reach multiplier, extra attack speed in it (0.1 = +10% more), and 1 = on (Quack-hameha, Ground Pound, Blinded by the Light, Tag Team, Over Nine Thousand Quacks). */
  auraReach?: number;
  auraHaste?: number;
  confidence?: number;
  lockdown?: number;
  covering?: number;
  perimeter?: number;
  overQuack?: number;
  /** Asser: extra seeds per lost stack (Bitter Ink), extra stacks Sisu counts (Hard Lessons), 1 = Second Wind, extra Sisu per stack (Saga). */
  material?: number;
  sisuCap?: number;
  secondWind?: number;
  sisuPerStack?: number;
}

export interface Perk {
  name: string;
  blurb: string;
  fx: PerkFx;
}

/** Per keeper: five tiers (levels 2, 4, 6, 8, 10), each a choice of two perks (Dr. Samodovol's last tier has one). */
export const PERKS: Record<HeroId, Array<[Perk, Perk] | [Perk]>> = {
  mynxi: [
    [
      { name: "Petty Cash", blurb: "Start with 30 more seeds.", fx: { seeds: 30 } },
      { name: "Late Returns", blurb: "Every kill pays 1 more seed.", fx: { killSeeds: 1 } },
    ],
    [
      { name: "Cross-Reference", blurb: "The Card Catalogue chains to one more fruit.", fx: { chains: 1 } },
      { name: "Long Desk", blurb: "The Card Catalogue reaches 20% farther.", fx: { sigRange: 1.2 } },
    ],
    [
      { name: "Quiet, Please", blurb: "All your cannons hit 8% harder.", fx: { allDmg: 1.08 } },
      { name: "Overdue Notices", blurb: "+10 seeds after every wave.", fx: { waveSeeds: 10 } },
    ],
    [
      { name: "Card Index", blurb: "The Card Catalogue hits 30% harder.", fx: { sigDmg: 1.3 } },
      { name: "Reserved Shelf", blurb: "The Card Catalogue costs 30 seeds less.", fx: { sigCost: 30 } },
    ],
    [
      { name: "Second Catalogue", blurb: "You can build two Card Catalogues.", fx: { sigExtra: 1 } },
      { name: "Dewey's Decree", blurb: "Catalogue chains lose no damage.", fx: { chainRatio: 1 } },
    ],
  ],
  vael: [
    [
      { name: "Pocket Money", blurb: "Start with 30 more seeds.", fx: { seeds: 30 } },
      { name: "Spare Flask", blurb: "Start with two more stacks.", fx: { lives: 2 } },
    ],
    [
      { name: "Slow Simmer", blurb: "Cauldron puddles last 50% longer.", fx: { poolLife: 1.5 } },
      { name: "Wide Pot", blurb: "Cauldron puddles are 30% wider.", fx: { poolWide: 1.3 } },
    ],
    [
      { name: "Cold Hands", blurb: "Drowsy lasts 60% longer.", fx: { chill: 1.6 } },
      { name: "Potent", blurb: "All your cannons hit 8% harder.", fx: { allDmg: 1.08 } },
    ],
    [
      { name: "Reduction", blurb: "The Cauldron hits 40% harder, puddles too.", fx: { sigDmg: 1.4 } },
      { name: "Quick Stir", blurb: "The Cauldron fires 25% faster.", fx: { sigPace: 0.75 } },
    ],
    [
      { name: "Second Cauldron", blurb: "You can build two R&D Cauldrons.", fx: { sigExtra: 1 } },
      { name: "Philosopher's Tip", blurb: "+15 seeds after every wave.", fx: { waveSeeds: 15 } },
    ],
  ],
  // Sir Michael already wins most nights, so his perks are a little smaller.
  michael: [
    [
      { name: "War Chest", blurb: "Start with 20 more seeds.", fx: { seeds: 20 } },
      { name: "Squire", blurb: "Start with one more stack.", fx: { lives: 1 } },
    ],
    [
      { name: "Heavier Pumpkins", blurb: "Trebuchet knockback is 50% stronger.", fx: { knock: 1.5 } },
      { name: "Wide Splat", blurb: "Trebuchet splash is 25% wider.", fx: { splash: 1.25 } },
    ],
    [
      { name: "Patrol Pay", blurb: "+6 seeds after every wave.", fx: { waveSeeds: 6 } },
      { name: "Steady Arm", blurb: "All your cannons hit 5% harder.", fx: { allDmg: 1.05 } },
    ],
    [
      { name: "Siege Crew", blurb: "The Trebuchet fires 20% faster.", fx: { sigPace: 0.8 } },
      { name: "Requisition", blurb: "The Trebuchet costs 30 seeds less.", fx: { sigCost: 30 } },
    ],
    [
      { name: "Second Trebuchet", blurb: "You can build two Dragonfire Trebuchets.", fx: { sigExtra: 1 } },
      { name: "Dragon's Tithe", blurb: "Every kill pays 1 more seed.", fx: { killSeeds: 1 } },
    ],
  ],
  elf: [
    [
      { name: "Signing Bonus", blurb: "Start with 30 more seeds.", fx: { seeds: 30 } },
      { name: "Indemnity", blurb: "Start with two more stacks.", fx: { lives: 2 } },
    ],
    [
      { name: "Sustained", blurb: "Two Objections a wave instead of one.", fx: { objections: 1 } },
      { name: "Heavy Footed", blurb: "The Foot of the Law lands 30% wider.", fx: { stompWide: 1.3 } },
    ],
    [
      { name: "Prompt Drop", blurb: "Every fifth wave, an extra upgrade pick. One of its cards is always unhinged: much stronger, with a drawback in the fine print.", fx: { promptDrop: 1 } },
      { name: "Sticky Situation", blurb: "The Honeyed Heel keeps 4 prints down at once, and they last 10 s.", fx: { sticky: 1 } },
    ],
    [
      { name: "Precedent", blurb: "The Scales take 18% of health instead of 12%, and 26% instead of 20% in court.", fx: { share: 0.06 } },
      { name: "Contempt of Court", blurb: "Every fruit the Foot of the Law stomps is honeyed too.", fx: { stompHoney: 1 } },
    ],
    [
      { name: "Class Action", blurb: "All your cannons hit 12% harder.", fx: { allDmg: 1.12 } },
      { name: "Second Foot", blurb: "You can build two Foot of the Law.", fx: { stompExtra: 1 } },
    ],
  ],
  ooze: [
    [
      { name: "Shiny Finds", blurb: "Start with 30 more seeds.", fx: { seeds: 30 } },
      { name: "Thick Skin", blurb: "Start with two more stacks.", fx: { lives: 2 } },
    ],
    [
      { name: "Gelatinous", blurb: "Absorbs two leaks each wave instead of one.", fx: { absorb: 1 } },
      { name: "Astral Sight", blurb: "All your cannons reach 10% farther.", fx: { allRange: 1.1 } },
    ],
    [
      { name: "Snack Budget", blurb: "Memec finds 4 more seeds in every meal.", fx: { loot: 4 } },
      { name: "Treasure Sense", blurb: "Every kill pays 1 more seed.", fx: { killSeeds: 1 } },
    ],
    [
      { name: "Big Appetite", blurb: "Memec eats 25% faster.", fx: { sigPace: 0.75 } },
      { name: "Long Tongue", blurb: "Memec reaches 35% farther.", fx: { sigRange: 1.35 } },
    ],
    [
      { name: "Second Mimic", blurb: "You can build two Mimic Chests.", fx: { sigExtra: 1 } },
      { name: "Bottomless", blurb: "Absorbs one more leak each wave.", fx: { absorb: 1 } },
    ],
  ],
  // Dr. Samodovol: his perks bend the Doctor's pick (the extra book on his shelves) and the Lectern.
  scholar: [
    [
      { name: "Footnote", blurb: "The Doctor's pick always comes from the last shelf: the strongest cards.", fx: { footnote: 1 } },
      { name: "Annotated", blurb: "Taking the Doctor's pick also pays 20 seeds.", fx: { annotated: 20 } },
    ],
    [
      { name: "Cited Edition", blurb: "The kind the Lectern noted last wave is 30% slower instead of 25%.", fx: { lectureSlow: 0.05 } },
      { name: "Midpoint", blurb: "The Lectern speaks if a fruit got halfway along the carpet.", fx: { midpoint: 1 } },
    ],
    [
      { name: "Carried Note", blurb: "The Lectern's slow lasts one extra wave.", fx: { carriedNote: 1 } },
      { name: "Second Opinion", blurb: "His shelves show two Doctor's picks.", fx: { secondOpinion: 1 } },
    ],
    [
      { name: "Lecture Notes", blurb: "The Lectern costs 25 seeds less.", fx: { sigCost: 25 } },
      { name: "Close Reading", blurb: "Each Doctor's pick he takes makes his cannons fire 4% faster tonight (up to three).", fx: { closeReading: 0.04 } },
    ],
    [{ name: "Second Lectern", blurb: "You can build two History Lecterns.", fx: { sigExtra: 1 } }],
  ],
  // Quackarot powers up the towers around him and dazes the carpet; his perks lean that way.
  quack: [
    [
      { name: "Bean Bag", blurb: "Start with 30 more seeds.", fx: { seeds: 30 } },
      { name: "Plot Armour", blurb: "Start with two more stacks.", fx: { lives: 2 } },
    ],
    [
      { name: "Big Aura", blurb: "The Quack-Liber's power-up aura reaches 30% farther.", fx: { auraReach: 1.3 } },
      { name: "Bigger Blasts", blurb: "Quack-Liber ki blasts burst 25% wider.", fx: { splash: 1.25 } },
    ],
    [
      { name: "Quack-hameha", blurb: "After each Quack-Liber kill, a charged beam flashes and its aura flares: the towers around it fire 20% faster again for 2 s.", fx: { confidence: 1 } },
      { name: "Ground Pound", blurb: "Every fourth ki blast leaves a cracked crater on the carpet for 3 s. Fruit in it crawl.", fx: { lockdown: 1 } },
    ],
    [
      { name: "Blinded by the Light", blurb: "Fruit a ki blast hits take 25% more damage from everything for 2 s.", fx: { covering: 1 } },
      { name: "Over Nine Thousand Quacks", blurb: "Once a night, the first time you drop to 6 stacks or fewer, he goes golden: every tower fires 50% faster for 10 s of fighting.", fx: { overQuack: 1 } },
    ],
    [
      { name: "Tag Team", blurb: "You can build two Quack-Libers. The line between them crackles with energy: fruit crossing it walk 30% slower.", fx: { sigExtra: 1, perimeter: 1 } },
      { name: "Focused Ki", blurb: "The Quack-Liber's power-up aura is 25% instead of 15%.", fx: { auraHaste: 0.1 } },
    ],
  ],
  // Asser is built to take hits; his perks make losing stacks pay more.
  asser: [
    [
      { name: "Thick Skin", blurb: "Start with three more stacks.", fx: { lives: 3 } },
      { name: "Royalty Advance", blurb: "Start with 25 more seeds.", fx: { seeds: 25 } },
    ],
    [
      { name: "Whetted Edge", blurb: "The Lion Blade hits 25% harder.", fx: { sigDmg: 1.25 } },
      { name: "Long Arms", blurb: "The Lion Blade reaches 20% farther.", fx: { sigRange: 1.2 } },
    ],
    [
      { name: "Bitter Ink", blurb: "Every lost stack pays 6 seeds instead of 4.", fx: { material: 2 } },
      { name: "Hard Lessons", blurb: "Sisu counts up to 19 missing stacks instead of 15.", fx: { sisuCap: 4 } },
    ],
    [
      { name: "Second Wind", blurb: "Once a night, the first time he drops to 5 stacks or fewer, he gets 5 back.", fx: { secondWind: 1 } },
      { name: "Field Notes", blurb: "The Lion Blade costs 25 seeds less.", fx: { sigCost: 25 } },
    ],
    [
      { name: "Second Blade", blurb: "You can build two Lion Blades.", fx: { sigExtra: 1 } },
      { name: "Saga", blurb: "Sisu is 3% a missing stack instead of 2%.", fx: { sisuPerStack: 0.01 } },
    ],
  ],
};

/** A pick per tier: 0 or 1 for the two perks, null while the tier is still locked. */
export type PerkPicks = Array<0 | 1 | null>;

export interface KeeperRecord {
  xp: number;
  picks: PerkPicks;
  /** Dr. Samodovol: he has taken a wrong book at least once (kept across nights). */
  misread?: boolean;
}

export type KeeperProgress = Record<HeroId, KeeperRecord>;

const emptyRecord = (): KeeperRecord => ({ xp: 0, picks: PERK_LEVELS.map(() => null) });

export function emptyProgress(): KeeperProgress {
  return Object.fromEntries(HEROES.map((h) => [h, emptyRecord()])) as KeeperProgress;
}

/** Every keeper at the top level with the first perk of each tier (tests). */
export function maxedProgress(pick: 0 | 1 = 0): KeeperProgress {
  return Object.fromEntries(
    HEROES.map((h) => [h, { xp: xpForLevel(MAX_LEVEL), picks: PERK_LEVELS.map(() => pick) }]),
  ) as KeeperProgress;
}

/** Tiers open at the keeper's level get a pick (the first perk if none yet); locked tiers lose theirs. */
export function normalizeRecord(rec: KeeperRecord): KeeperRecord {
  const xp = Number.isFinite(rec.xp) ? Math.min(XP_MAX, Math.max(0, rec.xp)) : 0;
  const level = levelFor(xp);
  return {
    xp,
    picks: PERK_LEVELS.map((at, i) => (level >= at ? (rec.picks[i] === 1 ? 1 : 0) : null)),
    ...(rec.misread ? { misread: true } : {}),
  };
}

/** The perks a keeper has active. */
export function activePerks(hero: HeroId | null, rec: KeeperRecord | undefined): Perk[] {
  if (!hero || !rec) return [];
  const { picks } = normalizeRecord(rec);
  // A one-perk tier always gives its one perk.
  return picks.flatMap((p, i) => (p == null ? [] : [PERKS[hero][i][p] ?? PERKS[hero][i][0]]));
}

/** All active perk effects merged: multipliers multiply, everything else adds. */
export function perkFx(hero: HeroId | null, rec: KeeperRecord | undefined): Required<PerkFx> {
  const out: Required<PerkFx> = {
    seeds: 0,
    lives: 0,
    killSeeds: 0,
    waveSeeds: 0,
    allDmg: 1,
    allRange: 1,
    sigDmg: 1,
    sigRange: 1,
    sigPace: 1,
    sigCost: 0,
    sigExtra: 0,
    chains: 0,
    chainRatio: 0,
    poolLife: 1,
    poolWide: 1,
    chill: 1,
    knock: 1,
    splash: 1,
    share: 0,
    objections: 0,
    promptDrop: 0,
    stompWide: 1,
    stompHoney: 0,
    stompExtra: 0,
    sticky: 0,
    absorb: 0,
    loot: 0,
    footnote: 0,
    annotated: 0,
    lectureSlow: 0,
    midpoint: 0,
    carriedNote: 0,
    secondOpinion: 0,
    closeReading: 0,
    auraReach: 1,
    auraHaste: 0,
    confidence: 0,
    lockdown: 0,
    covering: 0,
    perimeter: 0,
    overQuack: 0,
    material: 0,
    sisuCap: 0,
    secondWind: 0,
    sisuPerStack: 0,
  };
  const MUL = new Set<keyof PerkFx>(["allDmg", "allRange", "sigDmg", "sigRange", "sigPace", "poolLife", "poolWide", "chill", "knock", "splash", "auraReach", "stompWide"]);
  for (const perk of activePerks(hero, rec)) {
    for (const [k, v] of Object.entries(perk.fx) as Array<[keyof PerkFx, number]>) {
      if (k === "chainRatio") out.chainRatio = Math.max(out.chainRatio, v);
      else if (MUL.has(k)) out[k] *= v;
      else out[k] += v;
    }
  }
  return out;
}

/** The most XP a keeper record holds (far past level 10). A save edited higher is cut down to this. */
export const XP_MAX = 1_000_000;

/** The average XP a wave pays over a whole night at this difficulty (every wave paid this before later waves paid more). */
export const avgWaveXp = (difficulty: Difficulty) => Math.round(XP_PER_WAVE * XP_RATE[difficulty]);
/** Wave XP for the first `k` waves of a `waves`-wave night: wave i weighs 2i / (waves + 1), so the whole night adds up as before. */
const waveXpSoFar = (difficulty: Difficulty, k: number, waves: number) =>
  Math.round((avgWaveXp(difficulty) * k * (k + 1)) / (waves + 1));

/**
 * XP for clearing wave `wave` (1 = the first) of a night of `waves` waves, at this difficulty. Later waves
 * pay more: wave i weighs 2i / (waves + 1), rounded so that a whole night pays exactly `waves` times
 * `avgWaveXp` (10 a wave on Normal), as when every wave paid the same. So clearing wave 1 and restarting
 * earns next to nothing. Endless (`waves` 0) pays as Midnight does wave by wave, and every wave past
 * Midnight's last pays what that last one does.
 */
export function waveXp(difficulty: Difficulty, wave: number, waves: number) {
  const n = waves > 0 ? Math.floor(waves) : MIDNIGHT_WAVES;
  if (!Number.isFinite(wave) || !Number.isFinite(n) || n < 1) return 0;
  const i = Math.max(1, Math.min(n, Math.floor(wave)));
  return waveXpSoFar(difficulty, i, n) - waveXpSoFar(difficulty, i - 1, n);
}
export const winXp = (difficulty: Difficulty) => Math.round(XP_WIN * XP_RATE[difficulty]);

const KEEPERS_KEY = "melongeddon-keepers";

/** Keeper levels as saved, read defensively: unknown keepers dropped, bad XP 0, XP past `XP_MAX` cut down. */
export function parseProgress(raw: unknown): KeeperProgress {
  const out = emptyProgress();
  if (!raw || typeof raw !== "object") return out;
  for (const hero of HEROES) {
    const r = (raw as Record<string, Partial<KeeperRecord> | undefined>)[hero];
    if (!r || typeof r !== "object") continue;
    const xp = Number(r.xp);
    const picks = Array.isArray(r.picks) ? r.picks : [];
    out[hero] = normalizeRecord({
      xp: Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0,
      picks: PERK_LEVELS.map((_, i) => (picks[i] === 1 ? 1 : picks[i] === 0 ? 0 : null)),
      misread: r.misread === true,
    });
  }
  return out;
}

export function loadProgress(): KeeperProgress {
  try {
    return parseProgress(JSON.parse(localStorage.getItem(KEEPERS_KEY) ?? "{}"));
  } catch {
    return emptyProgress();
  }
}

/**
 * Keeper levels written by one tab while another may have written since (two tabs open): `base` is what
 * this tab last read or wrote, `ours` what it holds now, `stored` what is in storage now. XP adds what this
 * tab earned since `base` onto the stored XP, so neither tab's XP is lost; a perk pick or the misread note
 * this tab changed wins, anything it didn't change stays as stored.
 */
export function mergeProgress(base: KeeperProgress, ours: KeeperProgress, stored: KeeperProgress): KeeperProgress {
  const out = { ...stored };
  for (const hero of HEROES) {
    const b = base[hero];
    const o = ours[hero];
    const s = stored[hero];
    if (!o) continue;
    if (!b || !s) {
      out[hero] = o;
      continue;
    }
    const gained = Math.max(0, o.xp - b.xp);
    const picks = PERK_LEVELS.map((_, i) => (o.picks[i] !== b.picks[i] ? o.picks[i] : s.picks[i]));
    const misread = o.misread !== b.misread ? o.misread : s.misread;
    out[hero] = normalizeRecord({ xp: s.xp + gained, picks, misread });
  }
  return out;
}

/** Save keeper levels, merged with whatever another tab saved since `base` (see `mergeProgress`). Returns what was saved. */
export function saveProgressMerged(base: KeeperProgress, ours: KeeperProgress): KeeperProgress {
  // Read-only (a newer version's saves): what this tab holds stays in this tab.
  if (!canSaveProgress()) return ours;
  const merged = mergeProgress(base, ours, loadProgress());
  saveProgress(merged);
  return merged;
}

export function saveProgress(p: KeeperProgress) {
  try {
    writeKeeping(KEEPERS_KEY, p, parseProgress);
  } catch {
    /* progress just won't persist */
  }
}
