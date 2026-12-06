import { MAX_LEVEL, levelFor } from "../game/levels.ts";

/** The keeper's face for a given XP: the top-level portrait at Level 10, if one is painted, else the first one. */
export function keeperPortrait(keeper: { portrait: string; portraitTop?: string }, xp: number) {
  return keeper.portraitTop && levelFor(xp) >= MAX_LEVEL ? keeper.portraitTop : keeper.portrait;
}
