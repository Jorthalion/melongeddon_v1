/**
 * Save versioning. Every save lives in localStorage under its own key; one more key,
 * `melongeddon-save-version`, says which layout they are in. `migrateSaves()` runs once at
 * startup, before the game reads anything:
 *
 * - no saves at all: a fresh install, stamped with the current version;
 * - an older version (or saves with no version, from v0.5.0 and earlier, which count as 0):
 *   each migration runs in order, then the current version is stamped;
 * - a version this build can't read (garbage, or a migration fails): the progress saves are
 *   copied to BACKUP_KEY, then cleared, and the game starts clean; preferences such as sound and
 *   speed are kept;
 * - a newer version (an older copy of the game opened after a newer one): left untouched, and no
 *   progress is written for as long as it is newer (`canSaveProgress`).
 *
 * Within one version, a newer build may still save things an older one has never heard of (a keeper, a
 * room, an achievement). Every progress save goes through `writeKeeping`, which writes those back as they were.
 *
 * To change a save layout: bump SAVE_VERSION and add MIGRATIONS[old] that rewrites the keys.
 */

export const SAVE_VERSION = 2;
export const SAVE_VERSION_KEY = "melongeddon-save-version";

/** Progress: cleared on a reset. JSON ones are checked on every start. */
export const PROGRESS_KEYS = [
  "melongeddon-meta",
  "melongeddon-bookmark",
  "melongeddon-keepers",
  "melongeddon-setup",
  "melongeddon-best-wave",
  "melongeddon-endless-best",
  "melongeddon-guide",
  // A night in play, phones only (see saveRun in engine.ts). Cleared with the rest on a reset.
  "melongeddon-run",
  // Which tab owns that night (see lib/runClaim.ts).
  "melongeddon-run-owner",
] as const;
const JSON_KEYS = ["melongeddon-meta", "melongeddon-keepers", "melongeddon-setup"];
/** The Grand Catalogue's save: not cleared by a reset, but copied before the game writes over a broken one. */
const CATALOGUE_KEY = "melongeddon-achievements";
/** Saves this build couldn't read, as they were: a JSON list of SavedCopy, newest last. Never read back by itself. */
export const BACKUP_KEY = "melongeddon-backup";
const BACKUPS_KEPT = 5;
export interface SavedCopy {
  at: number;
  version: string | null;
  saves: Record<string, string>;
}

/** Preferences: never cleared. */
export const PREF_KEYS = [
  "melongeddon-speed",
  "melongeddon-reduced",
  "melongeddon-wavebar",
  "melongeddon-ui-size",
  "melongeddon-dev",
  "melongeddon:muted",
  "melongeddon:music",
  "melongeddon:tutorial",
  "melongeddon:chute-tip",
] as const;

/** The guided first night is finished (or skipped). */
export const GUIDE_KEY = "melongeddon-guide";

/** The bit of Storage this needs, so tests can pass a plain object. */
export interface SaveStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** MIGRATIONS[n] turns version-n saves into version n+1. */
const MIGRATIONS: Record<number, (store: SaveStore) => void> = {
  // v0 → v1: same layouts. Players who already have progress skip the new guided first night.
  0(store) {
    const played = ["melongeddon-meta", "melongeddon-keepers", "melongeddon-setup", "melongeddon-best-wave"].some(
      (k) => store.getItem(k) != null,
    );
    if (played && store.getItem(GUIDE_KEY) == null) store.setItem(GUIDE_KEY, "done");
  },
  // v1 → v2: the knight no longer comes to the door. Drop the saved answer.
  1(store) {
    store.removeItem("melongeddon-door");
    const raw = store.getItem("melongeddon-setup");
    if (raw == null) return;
    try {
      const setup = JSON.parse(raw);
      if (setup && typeof setup === "object" && "door" in setup) {
        delete setup.door;
        store.setItem("melongeddon-setup", JSON.stringify(setup));
      }
    } catch {
      /* a broken setup is dropped by the JSON check */
    }
  },
};

export type MigrateResult = "fresh" | "current" | "migrated" | "reset" | "newer";

function clearProgress(store: SaveStore) {
  for (const k of PROGRESS_KEYS) store.removeItem(k);
}

const isObject = (v: unknown): v is Record<string, unknown> => v != null && typeof v === "object" && !Array.isArray(v);

/**
 * A progress save that is JSON but has a part of the wrong kind (a keeper that isn't a record, rooms that aren't a list):
 * its loader reads that part as empty, so the next save would write over it. A part that is missing is fine.
 */
function badPart(key: string, save: Record<string, unknown>): boolean {
  const wrong = (k: string, ok: (v: unknown) => boolean) => Object.hasOwn(save, k) && !ok(save[k]);
  const count = (v: unknown) => typeof v === "number" && v >= 0;
  if (key === CATALOGUE_KEY) return wrong("earned", isObject) || wrong("ledger", isObject) || wrong("rooms", Array.isArray) || wrong("fragments", count);
  if (key === "melongeddon-keepers") return Object.values(save).some((r) => !isObject(r) || (Object.hasOwn(r, "xp") && !count(r.xp)));
  if (key === "melongeddon-meta") return ["bestWave", "endlessBest", "karls", "fittings", "wins", "hardWins", "richest", "brews"].some((k) => wrong(k, count));
  return false;
}

/** Keep a copy of these saves in BACKUP_KEY (the newest few; the same copy isn't kept twice). */
function setAside(store: SaveStore, saves: Record<string, string>) {
  if (!Object.keys(saves).length) return;
  let copies: SavedCopy[] = [];
  try {
    const had: unknown = JSON.parse(store.getItem(BACKUP_KEY) ?? "[]");
    if (Array.isArray(had)) copies = had;
  } catch {
    /* a broken list of copies: start a new one */
  }
  const same = JSON.stringify(saves);
  if (copies.some((c) => JSON.stringify(c?.saves) === same)) return;
  copies.push({ at: Date.now(), version: store.getItem(SAVE_VERSION_KEY), saves });
  copies = copies.slice(-BACKUPS_KEPT);
  // Storage full: give up older copies before this one.
  for (; copies.length; copies.shift())
    try {
      return store.setItem(BACKUP_KEY, JSON.stringify(copies));
    } catch {
      /* try again with one copy fewer */
    }
}

/** The saves are in a newer layout than this build knows: it must not write progress over them. */
export function canSaveProgress(store: SaveStore | null = defaultStore()): boolean {
  try {
    const v = Number(store?.getItem(SAVE_VERSION_KEY) ?? 0);
    return !(Number.isInteger(v) && v > SAVE_VERSION);
  } catch {
    return true;
  }
}

/**
 * `next`, plus everything in `raw` (what is stored now) that this build doesn't understand: whatever its own
 * reading of `raw` (`understood`) left out. Anything it does understand is as `next` says. Lists of names are
 * joined; other lists (perk picks) keep the entries past the end of ours.
 */
export function carryUnknown(raw: unknown, understood: unknown, next: unknown): unknown {
  if (Array.isArray(raw) && Array.isArray(next)) {
    const known = Array.isArray(understood) ? understood : [];
    if ([...raw, ...next].some((v) => typeof v === "string")) return [...next, ...raw.filter((v) => !known.includes(v) && !next.includes(v))];
    return [...next, ...raw.slice(Math.max(next.length, known.length))];
  }
  if (!isObject(raw) || !isObject(next)) return next;
  const known = isObject(understood) ? understood : {};
  const out: Record<string, unknown> = { ...next };
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__") continue;
    if (Object.hasOwn(next, k)) out[k] = Object.hasOwn(known, k) ? carryUnknown(v, known[k], next[k]) : next[k];
    else if (!Object.hasOwn(known, k)) out[k] = v;
  }
  return out;
}

/** Save progress under `key` without losing what a newer build stored there. `parse` is how this build reads it. */
export function writeKeeping(key: string, next: unknown, parse: (raw: unknown) => unknown) {
  if (!canSaveProgress()) return;
  const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v));
  let out = next;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isObject(raw)) out = carryUnknown(raw, plain(parse(raw)), plain(next));
  } catch {
    /* nothing readable there: migrateSaves has kept a copy */
  }
  localStorage.setItem(key, JSON.stringify(out));
}

let damaged = false;
/** Something saved couldn't be read when the game opened (a copy is in BACKUP_KEY): the Title says so. */
export const foundDamage = () => damaged;

export function migrateSaves(store: SaveStore | null = defaultStore()): MigrateResult {
  damaged = false;
  if (!store) return "current";
  try {
    const raw = store.getItem(SAVE_VERSION_KEY);
    /** Every progress save as it was before anything here touched it. */
    const before: Record<string, string> = {};
    for (const k of [...PROGRESS_KEYS, CATALOGUE_KEY]) {
      const v = store.getItem(k);
      if (v != null) before[k] = v;
    }
    const reset = () => {
      damaged = Object.keys(before).length > 0;
      setAside(store, before);
      clearProgress(store);
    };
    const any = PROGRESS_KEYS.some((k) => store.getItem(k) != null);
    let result: MigrateResult;
    if (raw == null && !any) {
      result = "fresh";
    } else {
      const from = raw == null ? 0 : Number(raw);
      if (!Number.isInteger(from) || from < 0) {
        reset();
        result = "reset";
      } else if (from > SAVE_VERSION) {
        return "newer";
      } else if (from === SAVE_VERSION) {
        result = "current";
      } else {
        try {
          for (let v = from; v < SAVE_VERSION; v++) {
            const step = MIGRATIONS[v];
            if (!step) throw new Error(`no migration from save version ${v}`);
            step(store);
          }
          result = "migrated";
        } catch {
          reset();
          result = "reset";
        }
      }
    }
    // Copy anything that isn't a whole save before the game writes over it.
    const broken = [...JSON_KEYS, CATALOGUE_KEY].filter((k) => {
      const v = store.getItem(k);
      if (v == null) return false;
      try {
        const save: unknown = JSON.parse(v);
        return !isObject(save) || badPart(k, save);
      } catch {
        return true;
      }
    });
    if (broken.length) {
      damaged = true;
      setAside(store, Object.fromEntries(broken.map((k) => [k, store.getItem(k)!])));
    }
    // A save that isn't valid JSON can't be read anyway: drop it so its loader starts clean.
    for (const k of JSON_KEYS) {
      const v = store.getItem(k);
      if (v == null) continue;
      try {
        JSON.parse(v);
      } catch {
        store.removeItem(k);
      }
    }
    store.setItem(SAVE_VERSION_KEY, String(SAVE_VERSION));
    return result;
  } catch {
    // Storage blocked (some embeds): nothing to migrate, nothing will be saved.
    return "current";
  }
}

function defaultStore(): SaveStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
