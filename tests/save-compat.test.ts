import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Saves written by older versions of the game (tests/fixtures/saves, see the README there) loaded into this one, the
// way the browser does it: a stand-in localStorage, migrateSaves, then the world. It must be in place before the import.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  },
  window: globalThis,
});
const { RUN_KEY, RUN_SAVE_VERSION, createWorld, stepWorld, towerTilesProblem } = await import("../src/game/engine.ts");
const { SAVE_VERSION, SAVE_VERSION_KEY, migrateSaves } = await import("../src/lib/saves.ts");

interface Fixture {
  file: string;
  commit: string;
  kind: "run" | "profile";
  release?: string;
  night: string;
  map: string;
  hero: string;
  wave: number;
  phase: string;
  towers: number;
  storage: Record<string, string>;
}
const DIR = new URL("./fixtures/saves/", import.meta.url);
const all: Fixture[] = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((file) => ({ file, ...JSON.parse(readFileSync(new URL(file, DIR), "utf8")) }));
const runs = all.filter((f) => f.kind === "run");
const profiles = all.filter((f) => f.kind === "profile");
const fixture = (name: string) => runs.find((f) => f.file === `${name}.json`)!;

const PROFILE = ["melongeddon-meta", "melongeddon-keepers", "melongeddon-achievements", "melongeddon-best-wave", "melongeddon-endless-best"];
const stored = (keys = PROFILE) => Object.fromEntries(keys.map((k) => [k, store.get(k) ?? null]));
/** The game opened on this storage, as on a page load. */
function open(storage: Record<string, string>) {
  store.clear();
  for (const [k, v] of Object.entries(storage)) store.set(k, v);
  const migrated = migrateSaves();
  return { api: createWorld(() => {}), migrated };
}
const parsed = (key: string) => JSON.parse(store.get(key) ?? "{}");
/** The save with something changed in it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function edited(f: Fixture, change: (save: any) => void) {
  const save = JSON.parse(f.storage[RUN_KEY]);
  change(save);
  return JSON.stringify(save);
}
/** Where a NaN sits in the world ("" if nowhere). */
function findNaN(o: unknown, at = "world", seen = new Set<unknown>()): string {
  if (typeof o === "number") return Number.isNaN(o) ? at : "";
  if (!o || typeof o !== "object" || seen.has(o)) return "";
  seen.add(o);
  const parts: Array<[unknown, unknown]> = o instanceof Map ? [...o] : o instanceof Set ? [...o].map((v, i) => [i, v]) : Object.entries(o);
  for (const [k, v] of parts) {
    const hit = findNaN(v, `${at}.${String(k)}`, seen);
    if (hit) return hit;
  }
  return "";
}

/**
 * Older nights this version turns down, and why. No released version could save a night (v0.6.1 and master can't), so
 * these only ever reached people playing dev. Accept one of them and its line here goes.
 */
const REFUSED: Record<string, RegExp> = {
  // Saved when an upgrade could be taken three times (PICKS.maxRank is 1 since 928fe5f).
  "298cd3f-midnight-late": /^an upgrade taken too often$/,
  "298cd3f-endless-late": /^an upgrade taken too often$/,
  "21b1946-midnight-late": /^an upgrade taken too often$/,
  "21b1946-endless-late": /^an upgrade taken too often$/,
  "9fcedcc-midnight-late": /^an upgrade taken too often$/,
  "9fcedcc-endless-late": /^an upgrade taken too often$/,
};
const refusal = (f: Fixture) => REFUSED[f.commit] ?? REFUSED[f.file.replace(".json", "")];

test("the old saves cover several versions, keepers, rooms, nights, and early and late waves", () => {
  const has = (key: "commit" | "hero" | "map" | "night", list: string[]) => {
    const got = new Set(runs.map((f) => f[key]));
    for (const x of list) assert.ok(got.has(x), `${key} ${x}`);
  };
  has("commit", ["298cd3f", "21b1946", "9fcedcc", "c40bc75", "7309906", "35fc488"]);
  has("hero", ["mynxi", "michael", "vael", "scholar", "quack", "asser", "elf"]);
  has("map", ["stacks", "overflow", "meridian", "greathall", "courtyard"]);
  has("night", ["midnight", "overflow", "draft", "endless", "siege"]);
  assert.ok(runs.some((f) => f.wave <= 2) && runs.some((f) => f.wave >= 20));
  assert.ok(["prep", "combat", "upgrade"].every((p) => runs.some((f) => f.phase === p)));
  assert.deepEqual(new Set(profiles.map((f) => f.commit)), new Set(["7613ea0", "ecffa04", "714814c", "02746bc", "0abc94b", "bc90140", "7309906"]));
});

for (const f of runs.filter((r) => !refusal(r)))
  test(`old night ${f.file}: comes back whole, saves again the same, and plays on`, () => {
    const { api } = open(f.storage);
    const raw = f.storage[RUN_KEY];
    const was = JSON.parse(raw).world;
    const before = stored();
    assert.equal(api.runCheck(raw), "");
    assert.equal(api.runInfo(raw)?.wave, f.wave, "the Title offers it");
    assert.equal(api.resumeRun(raw), true);
    const h = api.world.hud;
    assert.deepEqual([h.hero, h.night, h.map, h.wave, h.phase], [f.hero, f.night, f.map, f.wave, f.phase]);
    assert.deepEqual([h.seeds, h.lives, h.maxLives, h.upgrades], [was.hud.seeds, was.hud.lives, was.hud.maxLives, was.hud.upgrades]);
    assert.ok(h.lives > 0 && h.lives <= h.maxLives);
    assert.equal(api.world.towers.length, f.towers);
    assert.equal(towerTilesProblem(h.map, h.aisles, api.world.towers, h.wave), "");
    assert.deepEqual(stored(), before, "resuming leaves the profile alone");

    const again = api.saveRun()!;
    const next = open({ ...f.storage, [RUN_KEY]: again }).api;
    assert.equal(next.resumeRun(again), true, next.runCheck(again));
    const third = next.saveRun()!;
    assert.deepEqual(JSON.parse(third), JSON.parse(again), "saved and loaded again: the same");
    // Against the old save itself only the pause, the message line and counters newer than it may differ.
    const strip = (s: string) => {
      const x = JSON.parse(s);
      for (const k of ["paused", "log", "draftRerolls"]) delete x.world.hud[k];
      return x;
    };
    const [a, b] = [strip(raw), strip(again)];
    for (const [what, x, y] of [["world", a.world, b.world], ["vars", a.vars, b.vars]] as const)
      for (const k of Object.keys(x)) if (k !== "hud" && k in y) assert.deepEqual(y[k], x[k], `${what}.${k}`);

    if (next.world.hud.paused) next.togglePause();
    if (next.world.hud.phase === "prep") next.startWave();
    for (let i = 0; i < 300; i++) stepWorld(next.world, 1 / 30);
    assert.equal(findNaN(next.world), "");
  });

for (const f of runs.filter(refusal))
  test(`old night ${f.file}: turned down with a reason, nothing else lost`, () => {
    const { api } = open(f.storage);
    const before = stored();
    assert.match(api.runCheck(f.storage[RUN_KEY]), refusal(f)!);
    assert.equal(api.runInfo(f.storage[RUN_KEY]), null, "the Title offers no Resume");
    assert.equal(api.resumeRun(f.storage[RUN_KEY]), false);
    assert.equal(api.world.hud.phase, "coldopen");
    assert.deepEqual(stored(), before, "the profile is untouched");
    assert.equal(store.get(RUN_KEY), f.storage[RUN_KEY], "the engine doesn't throw the save away");
    api.openSetup();
    assert.equal(api.world.hud.phase, "select", "a new night can still be started");
  });

for (const f of profiles)
  test(`old profile ${f.release ?? f.commit}: records, keeper levels, achievements and rooms are kept`, () => {
    const { api, migrated } = open(f.storage);
    const old = (k: string) => JSON.parse(f.storage[k] ?? "{}");
    assert.equal(migrated, f.storage[SAVE_VERSION_KEY] ? "current" : "migrated");
    assert.equal(store.get(SAVE_VERSION_KEY), String(SAVE_VERSION));
    const h = api.world.hud;
    assert.equal(h.guideDone, true, "no tutorial for somebody who has played");
    assert.equal(h.best, Number(f.storage["melongeddon-best-wave"]));
    assert.equal(h.endlessBest, Number(f.storage["melongeddon-endless-best"]));
    for (const [k, v] of Object.entries(old("melongeddon-meta"))) assert.equal(parsed("melongeddon-meta")[k], v, `meta ${k}`);
    for (const [k, v] of Object.entries(old("melongeddon-keepers")) as Array<[keyof typeof h.keepers, { xp: number; picks: unknown[] }]>) {
      assert.equal(h.keepers[k].xp, v.xp, `${k} XP`);
      assert.deepEqual(h.keepers[k].picks, v.picks, `${k} perks`);
    }
    const ach = old("melongeddon-achievements");
    const now = parsed("melongeddon-achievements");
    for (const id of Object.keys(ach.earned ?? {})) assert.ok(now.earned[id], `achievement ${id}`);
    for (const r of ach.rooms ?? []) assert.ok(h.rooms.includes(r), `room ${r}`);
    assert.ok(h.fragments >= (ach.fragments ?? 0));
    // Before the Grand Catalogue, records opened rooms by themselves: those stay open.
    if (!ach.rooms) for (const m of ["mezzanine", "rarebooks", "archive"]) assert.ok((h.maps as string[]).includes(m), m);
    if (ach.rooms) assert.equal(h.siegeOpen, true, "the Overflow was won, so the Siege is open");
    assert.ok(!("melongeddon-door" in Object.fromEntries(store)) && !("door" in parsed("melongeddon-setup")));

    const once = Object.fromEntries(store);
    assert.equal(open(once).migrated, "current");
    assert.deepEqual(Object.fromEntries(store), once, "opening the game again changes nothing");
  });

const LATE = fixture("35fc488-overflow-late");

test("fields this version has never heard of are carried or ignored, in a night and in a profile", () => {
  const raw = edited(LATE, (s) => {
    s.future = 1;
    s.world.future = { a: [1] };
    s.world.hud.future = "x";
    s.vars.future = 2;
    s.world.towers[0].future = true;
  });
  const { api } = open({
    ...LATE.storage,
    "melongeddon-meta": JSON.stringify({ ...JSON.parse(LATE.storage["melongeddon-meta"]), future: 1 }),
    "melongeddon-setup": JSON.stringify({ night: "midnight", map: "stacks", hero: "mynxi", difficulty: "normal", future: {} }),
  });
  assert.equal(api.runCheck(raw), "");
  assert.equal(api.resumeRun(raw), true);
  assert.equal(api.world.hud.best, Number(LATE.storage["melongeddon-best-wave"] ?? 0));
});

test("newer fields missing from a night: the ones with a default are filled in, any other is named and refused", () => {
  const { api } = open(LATE.storage);
  const old = edited(LATE, (s) => {
    delete s.world.hud.draftRerolls;
    delete s.world.hud.drafted;
    delete s.world.hud.draftOffer;
    delete s.vars.bellGain;
    s.vars.bellRushed = true;
  });
  assert.equal(api.runCheck(old), "");
  const draft = fixture("35fc488-draft-late");
  assert.match(api.runCheck(edited(draft, (s) => delete s.world.hud.drafted)), /drafted/, "an Acquisitions night needs its lineup");
  for (const [part, key] of [["hud", "seeds"], ["world", "enemies"], ["vars", "clock"]] as const) {
    const why = api.runCheck(edited(LATE, (s) => delete (part === "hud" ? s.world.hud : s[part])[key]));
    assert.ok(why.includes(key), `${part}.${key}: "${why}"`);
  }
  assert.equal(api.resumeRun(old), true);
  assert.equal(api.world.hud.draftRerolls, 0);
  assert.deepEqual([api.world.hud.drafted, api.world.hud.draftOffer], [[], []]);
  assert.ok(JSON.parse(api.saveRun()!).vars.bellGain > 0, "the old early-bell mark is carried over");
});

test("a damaged or edited night is refused with a reason, and the profile stays", () => {
  const raw = LATE.storage[RUN_KEY];
  const hud = (k: string, v: unknown) => edited(LATE, (s) => (s.world.hud[k] = v));
  const bad: Record<string, string> = {
    empty: "",
    "not JSON": "melon",
    null: "null",
    array: "[]",
    "cut off early": raw.slice(0, 40),
    "cut in half": raw.slice(0, raw.length >> 1),
    "last character missing": raw.slice(0, -1),
    "from a newer version": edited(LATE, (s) => (s.v = RUN_SAVE_VERSION + 1)),
    "no version": edited(LATE, (s) => delete s.v),
    "negative lives": hud("lives", -3),
    "no lives": hud("lives", 0),
    "more lives than the most": hud("lives", 9999),
    "impossible most lives": edited(LATE, (s) => (s.world.hud.lives = s.world.hud.maxLives = 9999)),
    "lives as text": hud("lives", "12"),
    "lives not a number": hud("lives", { __num: "NaN" }),
    "endless seeds": hud("seeds", { __num: "Infinity" }),
    "huge seeds": hud("seeds", 1e300),
    "negative seeds": hud("seeds", -1),
    "huge wave": hud("wave", 1e9),
    "half a wave": hud("wave", 2.5),
    "unknown keeper": hud("hero", "constructor"),
    "unknown room": hud("map", "__proto__"),
    "room of another night": hud("map", "stacks"),
    "unknown phase": hud("phase", "victory"),
    "unknown upgrade": hud("upgrades", ["toString"]),
    "towers as an object": edited(LATE, (s) => (s.world.towers = {})),
    "unknown tower": edited(LATE, (s) => (s.world.towers[0].kind = "hasOwnProperty")),
    "tower off the board": edited(LATE, (s) => (s.world.towers[0].c = 999)),
    "two towers on a tile": edited(LATE, (s) => s.world.towers.push({ ...s.world.towers[0], id: s.world.towers[1].id })),
    "enemies as text": edited(LATE, (s) => (s.world.enemies = "x")),
    "an enemy nowhere": edited(LATE, (s) => (s.world.enemies = [{ x: null, y: 3 }])),
  };
  for (const [what, text] of Object.entries(bad)) {
    const { api } = open({ ...LATE.storage, [RUN_KEY]: text });
    const before = stored();
    assert.notEqual(api.runCheck(text), "", what);
    assert.equal(api.runInfo(text), null, what);
    assert.equal(api.resumeRun(text), false, what);
    assert.equal(api.world.hud.phase, "coldopen", what);
    assert.deepEqual(stored(), before, `${what}: profile`);
  }
});

test("one damaged part of a profile never stops the game or costs the other parts", () => {
  const good = profiles.find((f) => f.commit === "7309906")!.storage;
  const junk = ["", "{", "null", "[]", "5", '"x"', "-1", "1e999", '{"xp":-5}', '{"earned":5,"ledger":[],"rooms":{},"cosmetics":7}', '{"mynxi":{"xp":"1e400","picks":9}}', "constructor"];
  for (const key of [...PROFILE, "melongeddon-setup", "melongeddon-bookmark", "melongeddon-guide", "melongeddon-speed"])
    for (const text of junk) {
      const { api } = open({ ...good, [key]: text });
      const what = `${key} = ${text}`;
      const h = api.world.hud;
      if (key !== "melongeddon-keepers") assert.equal(h.keepers.mynxi.xp, JSON.parse(good["melongeddon-keepers"]).mynxi.xp, what);
      if (key !== "melongeddon-best-wave") assert.equal(h.best, 21, what);
      if (key !== "melongeddon-achievements") assert.ok(h.fragments >= 23, what);
      for (const v of [h.keepers.mynxi.xp, h.fragments, h.seeds, h.lives]) assert.ok(Number.isFinite(v) && v >= 0, what);
      api.openSetup();
      api.chooseNight("midnight");
      api.chooseHero("mynxi");
      api.beginNight();
      assert.equal(api.world.hud.phase, "prep", `${what}: a night starts`);
    }
});

test("a profile from a newer version is opened without being migrated, stamped down or wiped", () => {
  const good = profiles.find((f) => f.commit === "7309906")!.storage;
  const { api, migrated } = open({ ...good, [SAVE_VERSION_KEY]: String(SAVE_VERSION + 1) });
  assert.equal(migrated, "newer");
  assert.equal(store.get(SAVE_VERSION_KEY), String(SAVE_VERSION + 1));
  for (const k of ["melongeddon-meta", "melongeddon-keepers", "melongeddon-achievements"]) assert.deepEqual(parsed(k), JSON.parse(good[k]), k);
  assert.equal(api.world.hud.best, 21);
});
