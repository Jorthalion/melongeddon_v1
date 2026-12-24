import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Nothing this version can't understand is lost when it saves: made-up saves from a future version, damaged ones, and
// nights it can't resume. The same stand-in localStorage as save-compat.test.ts, in place before the import.
const store = new Map<string, string>();
const local = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
Object.assign(globalThis, { localStorage: local, window: globalThis });
const { RUN_KEY, RUN_SAVE_VERSION, createWorld, stepWorld } = await import("../src/game/engine.ts");
const { BACKUP_KEY, SAVE_VERSION, SAVE_VERSION_KEY, canSaveProgress, carryUnknown, foundDamage, migrateSaves } = await import("../src/lib/saves.ts");
const { RUN_ASIDE_KEY, asideRuns, setRunAside, takeRunBack } = await import("../src/lib/runClaim.ts");
const { explainRefusal } = await import("../src/lib/runRefusal.ts");
const { saveAchievementsMerged, storedAchievements } = await import("../src/game/achievements.ts");

const DIR = new URL("./fixtures/saves/", import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(`${name}.json`, DIR), "utf8")).storage as Record<string, string>;
const PROFILE = read("7309906-profile");
const LATE = read("35fc488-overflow-late");
const parsed = (key: string) => JSON.parse(store.get(key) ?? "{}");
const snapshot = () => Object.fromEntries(store);

function open(storage: Record<string, string>) {
  store.clear();
  for (const [k, v] of Object.entries(storage)) store.set(k, v);
  const migrated = migrateSaves();
  return { api: createWorld(() => {}), migrated };
}
type Api = ReturnType<typeof createWorld>;
/** Start a Midnight and lose it, picking cards on the way: every save a finished night makes has run. */
function playNight(api: Api) {
  if (api.world.hud.phase === "coldopen") api.openSetup();
  api.chooseNight("midnight");
  api.chooseHero("mynxi");
  api.beginNight();
  assert.equal(api.world.hud.phase, "prep");
  finishNight(api);
}
function finishNight(api: Api) {
  const h = api.world.hud;
  for (let i = 0; i < 60000 && api.world.hud.phase !== "defeat"; i++) {
    const p = api.world.hud.phase;
    if (api.world.hud.paused) api.togglePause();
    if (p === "prep" || p === "consequence") api.startWave();
    else if (p === "upgrade") api.pickUpgrade(api.world.hud.offer[0].id as never);
    else stepWorld(api.world, 1 / 30);
  }
  assert.equal(api.world.hud.phase, "defeat", `the night ends (${h.phase})`);
}

/** A profile a newer build could have written in today's layout, with things this one has never heard of. */
function future() {
  const change = (key: string, f: (o: Record<string, never>) => void) => {
    const o = JSON.parse(PROFILE[key]);
    f(o);
    return JSON.stringify(o);
  };
  return {
    ...PROFILE,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "melongeddon-achievements": change("melongeddon-achievements", (a: any) => {
      a.earned["win-newkeeper"] = 1800000000000;
      a.rooms.push("orrery-loft");
      a.ledger.winsByKeeper.newkeeper = 3;
      a.ledger.winsByMap.meridian = 2;
      a.ledger.winsByNight.vigil = 4;
      a.ledger.killsBy.lantern = 70;
      a.ledger.armoursWon.push("opal");
      a.ledger.ghostsLaid = 12;
      a.cosmetics.carpet = "aurora";
      a.cosmetics.lamp = "green";
      a.seals = { gold: 2 };
    }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "melongeddon-keepers": change("melongeddon-keepers", (k: any) => {
      k.newkeeper = { xp: 700, picks: [1, 0], mood: "calm" };
      k.mynxi.prestige = 2;
      k.mynxi.picks.push(1);
    }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "melongeddon-meta": change("melongeddon-meta", (m: any) => (m.vigils = 9)),
  };
}
function assertFutureKept(meridianWins = 2) {
  const a = parsed("melongeddon-achievements");
  assert.equal(a.earned["win-newkeeper"], 1800000000000);
  assert.ok(a.rooms.includes("orrery-loft") && a.rooms.includes("stacks"));
  assert.equal(a.rooms.length, new Set(a.rooms).size);
  assert.equal(a.ledger.winsByKeeper.newkeeper, 3);
  assert.equal(a.ledger.winsByMap.meridian, meridianWins);
  assert.equal(a.ledger.winsByNight.vigil, 4);
  assert.equal(a.ledger.killsBy.lantern, 70);
  assert.deepEqual(a.ledger.armoursWon, ["opal"]);
  assert.equal(a.ledger.ghostsLaid, 12);
  assert.equal(a.cosmetics.carpet, "aurora");
  assert.equal(a.cosmetics.lamp, "green");
  assert.deepEqual(a.seals, { gold: 2 });
  const k = parsed("melongeddon-keepers");
  assert.deepEqual(k.newkeeper, { xp: 700, picks: [1, 0], mood: "calm" });
  assert.equal(k.mynxi.prestige, 2);
  assert.equal(k.mynxi.picks.length, 6);
  assert.equal(k.mynxi.picks[5], 1);
  assert.equal(parsed("melongeddon-meta").vigils, 9);
}

test("a newer build's keepers, achievements, rooms and fields survive nights played, spending and reloads here", () => {
  let { api } = open(future());
  assertFutureKept();
  const kills = parsed("melongeddon-achievements").ledger.kills;
  const xp = api.world.hud.keepers.mynxi.xp;
  playNight(api);
  assertFutureKept();
  assert.ok(parsed("melongeddon-achievements").ledger.kills >= kills);
  // Reloaded, a room restored and a frame picked, another night, reloaded again.
  api = open(snapshot()).api;
  assertFutureKept();
  const spend = parsed("melongeddon-achievements").fragments;
  assert.equal(api.restoreRoom("mezzanine"), true);
  assert.ok(parsed("melongeddon-achievements").fragments < spend + 5);
  assert.ok(parsed("melongeddon-achievements").rooms.includes("mezzanine"));
  api.setCosmetics({ frame: "plain" });
  assertFutureKept();
  playNight(api);
  api = open(snapshot()).api;
  assertFutureKept();
  assert.ok(api.world.hud.keepers.mynxi.xp >= xp);
  assert.ok(!foundDamage());
});

test("a win counted in a room this version doesn't list adds to the stored count, once", () => {
  open(future());
  const base = storedAchievements();
  const ours = structuredClone(base);
  (ours.ledger.winsByMap as Record<string, number>).meridian = 1;
  const saved = saveAchievementsMerged(base, ours);
  assertFutureKept(3);
  saveAchievementsMerged(structuredClone(saved), saved);
  assertFutureKept(3);
});

test("carryUnknown keeps only what this version left out, and never brings back what it changed", () => {
  assert.deepEqual(carryUnknown({ a: 1, b: 2, gone: 3 }, { a: 1, gone: 3 }, { a: 5 }), { a: 5, b: 2 });
  assert.deepEqual(carryUnknown(["x", "new"], ["x"], ["x", "y"]), ["x", "y", "new"]);
  assert.deepEqual(carryUnknown(["x", "sold"], ["x", "sold"], ["x"]), ["x"]);
  assert.deepEqual(carryUnknown("junk", {}, { a: 1 }), { a: 1 });
  assert.deepEqual(carryUnknown(JSON.parse('{"__proto__":{"bad":1}}'), {}, { a: 1 }), { a: 1 });
});

test("saves in a newer layout are read-only: a night, a room, a bookmark and a tutorial write nothing", () => {
  const newer = { ...future(), [SAVE_VERSION_KEY]: String(SAVE_VERSION + 1), [RUN_KEY]: LATE[RUN_KEY] };
  const { api, migrated } = open(newer);
  assert.equal(migrated, "newer");
  assert.equal(canSaveProgress(), false);
  api.restoreRoom("mezzanine");
  assert.ok((api.world.hud.rooms as string[]).includes("mezzanine"), "it still plays on, in this tab");
  api.setBookmark(null);
  playNight(api);
  assert.deepEqual(snapshot(), newer);
  assert.equal(migrateSaves(), "newer");
  assert.deepEqual(snapshot(), newer);
});

test("a newer version opened in another tab locks this one from its next save on", () => {
  const { api } = open(PROFILE);
  store.set(SAVE_VERSION_KEY, String(SAVE_VERSION + 1));
  const then = snapshot();
  playNight(api);
  assert.deepEqual(snapshot(), then);
});

test("a night with a newer build's extra fields keeps them when it is saved here", () => {
  const night = JSON.parse(LATE[RUN_KEY]);
  night.season = "winter";
  night.vars.moonPhase = 3;
  night.world.lanterns = [{ x: 1 }];
  night.world.hud.omen = "red";
  night.world.towers[0].rune = "ash";
  const raw = JSON.stringify(night);
  const { api } = open({ ...LATE, [RUN_KEY]: raw });
  assert.equal(api.resumeRun(raw), true, api.runCheck(raw));
  const again = JSON.parse(api.saveRun()!);
  assert.deepEqual([again.season, again.vars.moonPhase, again.world.lanterns, again.world.hud.omen, again.world.towers[0].rune], ["winter", 3, [{ x: 1 }], "red", "ash"]);
  // They belong to that night only.
  api.toTitle();
  api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  const fresh = JSON.parse(api.saveRun()!);
  assert.equal(fresh.season, undefined);
  assert.equal(fresh.vars.moonPhase, undefined);
});

test("damaged saves are copied before anything writes over them, and the copy outlives later nights", () => {
  for (const [key, text] of [["melongeddon-meta", "{oops"], ["melongeddon-keepers", '{"mynxi":{"xp":47'], ["melongeddon-achievements", '{"earned":{"first'], ["melongeddon-achievements", "[]"]]) {
    const { api } = open({ ...PROFILE, [key]: text });
    assert.equal(foundDamage(), true, key);
    const copies = () => JSON.parse(store.get(BACKUP_KEY)!) as Array<{ saves: Record<string, string> }>;
    assert.deepEqual(copies().map((c) => c.saves), [{ [key]: text }]);
    playNight(api);
    open(snapshot());
    assert.equal(foundDamage(), false, "said once");
    assert.deepEqual(copies().map((c) => c.saves), [{ [key]: text }]);
  }
  open(PROFILE);
  assert.equal(foundDamage(), false);
  assert.equal(store.get(BACKUP_KEY), undefined);
});

test("an unreadable save version resets the game, but every save is copied first", () => {
  const was = { ...LATE, [SAVE_VERSION_KEY]: "banana" };
  const { migrated } = open(was);
  assert.equal(migrated, "reset");
  assert.equal(foundDamage(), true);
  const [copy] = JSON.parse(store.get(BACKUP_KEY)!);
  assert.equal(copy.version, "banana");
  for (const k of ["melongeddon-meta", "melongeddon-keepers", "melongeddon-achievements", RUN_KEY]) assert.equal(copy.saves[k], was[k as keyof typeof was], k);
});

test("copies are kept to a few, and a full storage doesn't stop the game", () => {
  const s = new Map<string, string>();
  const small = {
    getItem: (k: string) => s.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > 400) throw new Error("full");
      s.set(k, v);
    },
    removeItem: (k: string) => void s.delete(k),
  };
  for (let i = 0; i < 9; i++) {
    s.set("melongeddon-meta", `{broken ${i} ${"x".repeat(60)}`);
    assert.notEqual(migrateSaves(small), undefined);
    assert.ok(s.get(BACKUP_KEY)!.includes(`broken ${i}`), "the newest is always kept");
  }
  assert.ok(JSON.parse(s.get(BACKUP_KEY)!).length <= 5);
});

test("a night that can't be resumed gets a plain reason, never the engine's own words", () => {
  const { api } = open(LATE);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const say = (change: (s: any) => void) => {
    const s = JSON.parse(LATE[RUN_KEY]);
    change(s);
    const raw = JSON.stringify(s);
    assert.notEqual(api.runCheck(raw), "");
    return explainRefusal(raw, api.runCheck(raw));
  };
  assert.match(say((s) => (s.v = RUN_SAVE_VERSION + 1)), /newer version/);
  assert.match(say((s) => (s.world.hud.hero = "newkeeper")), /doesn't know.*newer/);
  assert.match(say((s) => s.world.hud.upgrades.push("moonlight")), /doesn't know.*newer/);
  assert.match(say((s) => (s.world.hud.map = "orrery")), /doesn't know.*newer/);
  assert.match(say((s) => (s.world.towers[0].kind = "moonlamp")), /doesn't know.*newer/);
  assert.match(say((s) => delete s.vars.clock), /older version/);
  assert.match(say((s) => (s.world.hud.waveCount = 99)), /number of waves/);
  assert.match(say((s) => (s.world.hud.lives = -1)), /can't read it safely/);
  assert.match(explainRefusal(LATE[RUN_KEY].slice(0, 900), api.runCheck(LATE[RUN_KEY].slice(0, 900))), /damaged/);
  const refused = readdirSync(DIR).filter((f) => /^(298cd3f|21b1946|9fcedcc)-(midnight|endless)-late\.json$/.test(f));
  assert.equal(refused.length, 6);
  for (const f of refused) {
    const s = read(f.replace(".json", ""));
    assert.match(explainRefusal(s[RUN_KEY], open(s).api.runCheck(s[RUN_KEY])), /upgrade rules have changed/, f);
  }
});

test("nights set aside: newest first, a few at most, no doubles, and one taken back leaves the list", () => {
  store.clear();
  assert.deepEqual(asideRuns(local), []);
  for (const n of ["a", "b", "b", "c", "d"]) assert.equal(setRunAside(local, n), true);
  assert.deepEqual(asideRuns(local), ["d", "c", "b"]);
  takeRunBack(local, "c");
  assert.deepEqual(asideRuns(local), ["d", "b"]);
  store.set(RUN_ASIDE_KEY, "{junk");
  assert.deepEqual(asideRuns(local), []);
  assert.equal(setRunAside({ ...local, setItem: () => {} }, "e"), false, "storage full: it says so");
});
