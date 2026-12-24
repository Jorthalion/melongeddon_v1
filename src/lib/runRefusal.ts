/** Why a saved night can't be resumed, in words for the Title. */
import { RUN_SAVE_VERSION } from "../game/engine.ts";

/** Upgrades this version's rules wouldn't have allowed. */
const RULES = ["an upgrade taken too often", "too many upgrades for one tower", "more upgrades than shelves", "waves cleared without their shelves"];
/** Things this version has never heard of. */
const UNKNOWN = ["unknown keeper", "unknown night", "unknown difficulty", "unknown room", "unknown upgrade", "unknown card", "unknown tower", "unknown tower in the lineup", "unknown fitting", "tower fittings", "unknown fruit"];
const LOCKED: Record<string, string> = {
  "a locked keeper": "Its keeper isn't unlocked here.",
  "a locked room": "Its room isn't restored here.",
  "a locked bookmark": "Its bookmark isn't unlocked here.",
  "the Siege is locked": "The Siege isn't open here yet: win the Overflow first.",
};

/**
 * `why` is what `api.runCheck` said about `raw`. A cause is named only when that says it; an edited save can look
 * like an old one, so the upgrade rules are given as the likely cause. Otherwise: a general reason.
 */
export function explainRefusal(raw: string, why: string): string {
  let v: unknown;
  try {
    v = (JSON.parse(raw) as { v?: unknown } | null)?.v;
  } catch {
    return "The save is damaged and can't be read.";
  }
  if (typeof v === "number" && v > RUN_SAVE_VERSION) return "It was saved by a newer version of the game than this one.";
  if (UNKNOWN.includes(why)) return "It has something this version of the game doesn't know, so it was probably saved by a newer one.";
  if (RULES.includes(why)) return "It was most likely saved by an older version: the upgrade rules have changed since.";
  if (why === "wrong night length") return "The number of waves in that night has changed since it was saved.";
  if (/^(hud|world|vars)\.\S+ is none,|^counter \S+ missing$/.test(why)) return "It was most likely saved by an older version, which didn't record everything this one needs.";
  if (why === "a developer-mode night") return "It was played in developer mode, which is off now.";
  return LOCKED[why] ?? "This version of the game can't read it safely.";
}
