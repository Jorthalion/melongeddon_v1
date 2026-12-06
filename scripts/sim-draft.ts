/**
 * How the bots draft on Acquisitions (`--night draft`): a tower for the lineup and an upgrade a wave (with
 * DRAFT.both off, one card of either kind).
 *
 * - smart: what a decent player would take. Every card gets a score on one scale (smartPick's for upgrades); a tower
 *   scores for what it answers (shells coming, crowds, cannons to light) and less the more the lineup already holds.
 * - towers / upgrades: always that kind of card while there is one (the best of them). The same as smart when
 *   each draft gives both.
 * - focus: smart, but only the core cannons (melon, mortar, freeze, fire) and support; its seeds aren't spread over every shooter it
 *   happens to draft.
 * - random: any card. The floor: what drafting without thinking is worth.
 */
import { BOARDS, DRAFT, TOWERS, draftPool, VAEL_LADDER, isSignature, type TowerKind, type UpgradeId, type World, type createWorld } from "../src/game/engine.ts";
import { upgradeScore } from "./sim-core.ts";
import { isShooter } from "./sim-human.ts";

type Api = ReturnType<typeof createWorld>;
export type DraftStyle = "smart" | "towers" | "upgrades" | "random" | "focus";
export const DRAFT_STYLES: DraftStyle[] = ["smart", "towers", "upgrades", "random", "focus"];
/** Bad-draft protections (the simulator only). damage: the first three drafts offer a shooter; answers: a tower that
 * strips shells and husks is offered when many are coming and the lineup has none; both: both. */
export type Protect = "damage" | "answers" | "both";
export const PROTECTIONS: Protect[] = ["damage", "answers", "both"];
/** Towers that strip or ignore guards (the Peeler is the plain answer). */
export const GUARD_ANSWERS: TowerKind[] = ["peeler"];
/** One draft: what was on it and what was taken. */
export interface DraftLog {
  after: number;
  towers: TowerKind[];
  upgrades: UpgradeId[];
  took: string;
}

/** A tower's worth before the board is looked at: the bot's core cannons and combo pieces first. */
const BASE: Partial<Record<TowerKind, number>> = {
  mortar: 9, freeze: 8.5, hive: 8, fire: 7.5, lantern: 8, organ: 8, peeler: 6.5, ink: 6, ballista: 7, reader: 6.5, spitter: 6, still: 6,
  quill: 6.5, boomerang: 6, orrery: 6, plane: 6, globe: 6, press: 6, scope: 6, bookworm: 5, bell: 5, compost: 5, pump: 4,
};
const SPLASH: TowerKind[] = ["mortar", "still", "fire", "organ", "cauldron", "lionblade", "quackliber", "press", "stomp"];
const HEAVY: TowerKind[] = ["press", "organ", "scope"];

/** The share of fruit in the next three waves that carries a guard (shell, husk, damp). */
export function guardShare(world: World, api: Api): number {
  const h = world.hud;
  let fruit = 0, armoured = 0;
  for (let i = h.wave; i < Math.min(h.waveCount, h.wave + 3); i++)
    for (const g of api.wavePreview(i).groups) {
      fruit += g.count;
      if (g.guard !== "none") armoured += g.count;
    }
  return fruit ? armoured / fruit : 0;
}

/** Swaps a protected tower into the last tower card, when the offer lacks one. */
export function protectDraft(api: Api, protect: Protect, rng: () => number, allOpen = true) {
  const { world } = api;
  const h = world.hud;
  const pool = draftPool(h.hero, h.drafted, { runLevel: h.runLevel, lockedTowers: h.lockedTowers, heavyOpen: h.heavyOpen, vaelOpen: h.vaelOpen, map: h.map, allTricks: allOpen });
  const ensure = (ok: (k: TowerKind) => boolean) => {
    if (h.draftOffer.some(ok)) return;
    const from = pool.filter((k) => ok(k) && !h.draftOffer.includes(k));
    if (from.length) h.draftOffer = [...h.draftOffer.slice(0, -1), from[Math.floor(rng() * from.length)]];
  };
  if (protect !== "answers" && h.drafted.length < 5) ensure((k) => isShooter(k) && k !== "peeler" && k !== "ink");
  if (protect !== "damage" && guardShare(world, api) >= 0.25 && !h.drafted.some((k) => GUARD_ANSWERS.includes(k))) ensure((k) => GUARD_ANSWERS.includes(k));
}

export function towerScore(kind: TowerKind, world: World, api: Api, focus = false): number {
  const h = world.hud;
  let v = BASE[kind] ?? (isSignature(kind) ? 7.5 : 5);
  if (VAEL_LADDER.includes(kind)) v = 9;
  const shooters = world.towers.filter((t) => isShooter(t.kind)).length;
  // The next three waves, as the Coming up bar shows them.
  let fruit = 0, armoured = 0, crowd = false;
  for (let i = h.wave - 1; i < Math.min(h.waveCount, h.wave + 2); i++)
    for (const g of api.wavePreview(i).groups) {
      fruit += g.count;
      if (g.guard !== "none") armoured += g.count;
      if (g.count >= 10) crowd = true;
    }
  if (kind === "peeler") v += fruit ? 6 * Math.min(0.7, armoured / fruit) : 0;
  if (crowd && SPLASH.includes(kind) && !h.drafted.some((k) => SPLASH.includes(k))) v += 2;
  if (kind === "lantern") v += shooters >= 3 ? 1.5 : -3;
  if (kind === "ink") v += shooters >= 5 ? 2 : -2;
  if (HEAVY.includes(kind) && h.wave < 7) v -= 4;
  if (kind === "compost" || kind === "desk") v += h.wave <= 5 ? 1.5 : -3;
  if (kind === "pump") v = BOARDS[h.map].heights ? 9 : 0;
  // Vaelithra's fire wakes her own sleepers: the bot never builds it for her.
  if (h.hero === "vael" && kind === "fire") v = 0;
  // Another shooter is worth less once there are several to spend seeds on; late, there's no time to build it up.
  const have = h.drafted.filter((k) => isShooter(k)).length;
  if (isShooter(kind)) v -= Math.max(0, have - 3) * 0.8;
  if (TOWERS[kind].cost > 0) v -= Math.max(0, h.wave - 14) * 0.5;
  if (focus && isShooter(kind) && !isSignature(kind) && !["mortar", "freeze", "fire", "peeler", "ink", "organ", "press", "scope"].includes(kind)) v -= 5;
  return v;
}

/** Takes one card from the draft in front of the player. */
export function takeDraft(api: Api, style: DraftStyle, rng: () => number, ban: string[] = []): DraftLog {
  const { world } = api;
  const h = world.hud;
  const towers = [...h.draftOffer];
  const upgrades = h.offer.map((u) => u.id as UpgradeId);
  const board = world.towers.map((t) => t.kind);
  const after = h.wave;
  const all = [
    ...towers.map((id) => ({ id: id as string, tower: true, v: towerScore(id, world, api, style === "focus") })),
    ...upgrades.map((id) => ({ id: id as string, tower: false, v: upgradeScore(id, h.upgrades, board, h.wave) })),
  ];
  let cards = all;
  const open = all.filter((c) => c.tower || !ban.includes(c.id));
  if (open.length) cards = open;
  const choose = (from: typeof cards) => (style === "random" ? from[Math.floor(rng() * from.length)] : from.reduce((a, b) => (b.v > a.v ? b : a)));
  const take = (c: (typeof cards)[number]) => (c.tower ? api.draftTower(c.id as TowerKind) : api.pickUpgrade(c.id as UpgradeId));
  const log = (took: string): DraftLog => ({ after, towers, upgrades, took });
  if (DRAFT.both && towers.length && upgrades.length) {
    // The upgrade first, then the tower, so the new tower is the one ready to place.
    const of = (tower: boolean) => {
      const kind = cards.filter((c) => c.tower === tower);
      return choose(kind.length ? kind : all.filter((c) => c.tower === tower));
    };
    const [u, t] = [of(false), of(true)];
    take(u);
    take(t);
    return log(`${t.id}+${u.id}`);
  }
  const only = style === "towers" ? cards.filter((c) => c.tower) : style === "upgrades" ? cards.filter((c) => !c.tower) : cards;
  const pick = choose(only.length ? only : cards);
  take(pick);
  return log(pick.id);
}
