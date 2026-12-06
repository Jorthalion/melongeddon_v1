/**
 * Phones keep the night in play in one save slot (`RUN_KEY`, see saveRun in engine.ts). Two tabs open on the
 * same game share that slot, so each night in play is claimed by the tab playing it: the tab that starts or
 * resumes a night writes a fresh token to `RUN_OWNER_KEY`, and from then on writes the slot only while the
 * token there is still its own. When another tab resumes the save (or starts a night of its own), the token
 * changes and the first tab stops saving: it can't put an older night back over the newer one, and a night
 * resumed elsewhere and then lost can't be brought back from it. Only the owner drops the slot when its
 * night ends.
 */
import { RUN_KEY } from "../game/engine.ts";
import type { SaveStore } from "./saves.ts";

/** Which tab's night the run save holds (a token from `newRunToken`). Cleared with the progress saves. */
export const RUN_OWNER_KEY = "melongeddon-run-owner";

/** A token no other tab will have (Math.random can be seeded alike in two tabs, so it isn't used alone). */
export function newRunToken(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  return `${Date.now().toString(36)}-${now.toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** This tab starts (or resumes) the night in the slot: it is the owner from now on. */
export function claimRun(store: SaveStore, token: string) {
  store.setItem(RUN_OWNER_KEY, token);
}

/** Is this tab still the one whose night the slot holds? */
export function ownsRun(store: SaveStore, token: string | null) {
  return token != null && store.getItem(RUN_OWNER_KEY) === token;
}

/** Save the night if this tab still owns the slot. False: another tab has taken it over, so nothing was written. */
export function keepRun(store: SaveStore, token: string | null, raw: string) {
  if (!ownsRun(store, token)) return false;
  store.setItem(RUN_KEY, raw);
  return true;
}

/** The night is over: drop the save, unless the slot now holds another tab's night. */
export function dropRun(store: SaveStore, token: string | null) {
  if (!ownsRun(store, token)) return;
  store.removeItem(RUN_KEY);
  store.removeItem(RUN_OWNER_KEY);
}
