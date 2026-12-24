import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Broken saves of every kind: the game never throws or hangs on one, never loses the rest of the progress, and a night
// it takes back can be played on. The same stand-in localStorage as save-protect.test.ts, in place before the import.
const store = new Map<string, string>();
let storage: "ok" | "full" | "blocked" = "ok";
const local = {
  getItem: (k: string) => {
    if (storage === "blocked") throw new Error("denied");
    return store.get(k) ?? null;
  },
  setItem: (k: string, v: string) => {
    if (storage !== "ok") throw new Error("full");
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    if (storage === "blocked") throw new Error("denied");
    store.delete(k);
  },
};
Object.assign(globalThis, { localStorage: local, window: globalThis });
const { HEROES, KEEPER_TOWERS } = await import("../src/game/rules.ts");
const { RUN_KEY, createWorld, stepWorld } = await import("../src/game/engine.ts");
const { BACKUP_KEY, foundDamage, migrateSaves } = await import("../src/lib/saves.ts");
const { explainRefusal } = await import("../src/lib/runRefusal.ts");

type Json = Record<string, unknown>;
const DIR = new URL("./fixtures/saves/", import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(`${name}.json`, DIR), "utf8")).storage as Record<string, string>;
const PROFILE = read("7309906-profile");
const KEYS = { meta: "melongeddon-meta", keepers: "melongeddon-keepers", shelf: "melongeddon-achievements", setup: "melongeddon-setup", best: "melongeddon-best-wave", endless: "melongeddon-endless-best" };
const parsed = (key: string) => JSON.parse(store.get(key)!) as Json;

function open(saves: Record<string, string>) {
  store.clear();
  for (const [k, v] of Object.entries(saves)) store.set(k, v);
  migrateSaves();
  return createWorld(() => {});
}
/** Start a night on whatever was saved, and play two seconds of it. */
function playALittle(api: ReturnType<typeof createWorld>, tag: string) {
  if (api.world.hud.phase === "coldopen") api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  assert.equal(api.world.hud.phase, "prep", tag);
  api.startWave();
  for (let i = 0; i < 60; i++) stepWorld(api.world, 1 / 30);
  for (const n of [api.world.hud.seeds, api.world.hud.lives, api.world.hud.best, api.world.hud.fragments]) assert.ok(Number.isFinite(n) && n >= 0, `${tag}: ${n}`);
}
const NOT_SAVES = ["", "null", "0", "-5", "NaN", "1e999", "true", '"x"', "[]", "[null]", "{}", "{", '{"a":', "\u0000", "undefined", "9".repeat(400)];
const WRONG: unknown[] = [null, "junk", -5, 1e300, 0.5, true, {}, [], [null], "constructor", "__proto__"];

test("any save replaced by something that isn't one: the game opens and plays, and the other saves are untouched", () => {
  for (const key of Object.keys(PROFILE)) {
    if (key === "melongeddon-save-version") continue;
    for (const text of NOT_SAVES) {
      const api = open({ ...PROFILE, [key]: text });
      if (key !== KEYS.keepers) assert.equal(api.world.hud.keepers.mynxi.xp, JSON.parse(PROFILE[KEYS.keepers]).mynxi.xp, `${key}=${text}`);
      if (key !== KEYS.shelf) assert.equal(api.world.hud.fragments, 23, `${key}=${text}`);
      playALittle(api, `${key}=${text.slice(0, 12)}`);
      if (key !== KEYS.meta) assert.ok((parsed(KEYS.meta).wins as number) >= JSON.parse(PROFILE[KEYS.meta]).wins);
    }
  }
});

test("any one part of a save of the wrong kind: the game opens and plays, and never names a thing that isn't there", () => {
  for (const key of [KEYS.meta, KEYS.keepers, KEYS.setup, KEYS.shelf]) {
    const paths: string[][] = [];
    const walk = (o: unknown, at: string[]) => {
      if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, (paths.push([...at, k]), [...at, k]));
    };
    walk(JSON.parse(PROFILE[key]), []);
    for (const path of paths)
      for (const bad of WRONG) {
        const save = JSON.parse(PROFILE[key]);
        let part = save;
        for (const k of path.slice(0, -1)) part = part[k];
        part[path.at(-1)!] = bad;
        const tag = `${key} ${path.join(".")} = ${JSON.stringify(bad)}`;
        const api = open({ ...PROFILE, [key]: JSON.stringify(save) });
        assert.doesNotMatch(api.world.hud.setupNote, /undefined|constructor|__proto__/, tag);
        playALittle(api, tag);
      }
  }
});

test("a part the game can't read is copied and told, not silently written over", () => {
  const cases: Array<[string, (s: Json) => void]> = [
    [KEYS.shelf, (s) => (s.rooms = null)],
    [KEYS.shelf, (s) => (s.earned = "junk")],
    [KEYS.shelf, (s) => (s.ledger = [])],
    [KEYS.keepers, (s) => (s.mynxi = "junk")],
    [KEYS.keepers, (s) => ((s.mynxi as Json).xp = null)],
    [KEYS.meta, (s) => (s.wins = -4)],
  ];
  for (const [key, change] of cases) {
    const save = JSON.parse(PROFILE[key]);
    change(save);
    const text = JSON.stringify(save);
    open({ ...PROFILE, [key]: text });
    assert.equal(foundDamage(), true, text.slice(0, 60));
    assert.deepEqual(JSON.parse(store.get(BACKUP_KEY)!).map((c: { saves: unknown }) => c.saves), [{ [key]: text }]);
  }
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
    open(read(f.replace(".json", "")));
    assert.equal(foundDamage(), false, `${f}: a real save is whole`);
  }
});

test("names every object has (constructor, __proto__) are never taken for a bookmark, a room or an achievement", () => {
  for (const name of ["constructor", "__proto__", "toString"]) {
    const api = open({ ...PROFILE, "melongeddon-bookmark": name, [KEYS.setup]: JSON.stringify({ night: name, map: name, hero: name, difficulty: name, bookmark: name }), [KEYS.shelf]: `{"earned":{"${name}":5},"rooms":["${name}"]}` });
    const h = api.world.hud;
    assert.deepEqual([h.night, h.map, h.difficulty, h.bookmark, h.setupNote], ["midnight", "stacks", "normal", null, ""]);
    playALittle(api, name);
  }
});

test("records that are negative or endless read as none", () => {
  for (const text of ["-5", "1e999", "9".repeat(400), "NaN", "junk"]) assert.equal(open({ ...PROFILE, [KEYS.best]: text }).world.hud.best, 0, text);
  assert.equal(open(PROFILE).world.hud.best, 21);
});

test("storage that is full or blocked: the game opens, plays and saves nothing, and what was stored stays", () => {
  for (const how of ["full", "blocked"] as const) {
    store.clear();
    for (const [k, v] of Object.entries(PROFILE)) store.set(k, v);
    try {
      storage = how;
      migrateSaves();
      const api = createWorld(() => {});
      playALittle(api, how);
      assert.equal(typeof api.saveRun(), "string");
    } finally {
      storage = "ok";
    }
    for (const [k, v] of Object.entries(PROFILE)) assert.equal(store.get(k), v, `${how}: ${k}`);
  }
});

/** Every field in a night, damaged one way at a time (a list's entries share one path). */
function* damaged(raw: string): Generator<[string, string]> {
  const paths = new Map<string, Array<string | number>>();
  const walk = (o: unknown, at: Array<string | number>) => {
    if (!o || typeof o !== "object") return;
    for (const k of Object.keys(o)) {
      const path = [...at, Array.isArray(o) ? Number(k) : k];
      const name = path.map((x) => (typeof x === "number" ? "#" : x)).join(".");
      if (!paths.has(name)) paths.set(name, path);
      walk((o as Json)[k], path);
    }
  };
  walk(JSON.parse(raw), []);
  for (const [name, path] of paths)
    for (const [what, bad] of Object.entries({ null: null, text: "junk", negative: -5, huge: 1e300, object: {}, list: [], "list of nothing": [null], half: 0.5, gone: undefined })) {
      const s = JSON.parse(raw);
      let part = s;
      for (const k of path.slice(0, -1)) part = part[k];
      const last = path.at(-1)!;
      if (bad !== undefined) part[last] = bad;
      else if (Array.isArray(part)) continue;
      else delete part[last];
      yield [`${name}: ${what}`, JSON.stringify(s)];
    }
}

test("a night with any one field damaged is refused with a plain reason, or resumes and plays on", () => {
  let taken = 0;
  let refused = 0;
  for (const name of ["35fc488-overflow-late", "35fc488-draft-shelf"]) {
    const saves = read(name);
    const check = open(saves);
    let n = 0;
    for (const [tag, raw] of damaged(saves[RUN_KEY])) {
      // A share of them, so the suite stays quick; more of the lists the game walks each frame.
      if (n++ % (/world\.(enemies|towers|shots|pools|points|w|h|runLog|crankAnim)\b|vars\.(queue|tally)/.test(tag) ? 4 : 14)) continue;
      const why = check.runCheck(raw);
      const api = why ? check : open(saves);
      if (why) {
        refused++;
        assert.equal(api.runInfo(raw), null, tag);
        assert.match(explainRefusal(raw, why), /^[A-Z].*\.$/, tag);
        assert.equal(api.resumeRun(raw), false, tag);
        assert.equal(api.world.hud.phase, "coldopen", tag);
        continue;
      }
      taken++;
      assert.equal(api.resumeRun(raw), true, tag);
      assert.ok(api.saveRun(), `${tag}: it can be saved again`);
      const h = api.world.hud;
      if (h.paused) api.togglePause();
      if (h.phase === "upgrade" && h.offer[0]) api.pickUpgrade(h.offer[0].id as never);
      if (api.world.hud.phase !== "combat") api.startWave();
      const from = Date.now();
      for (let i = 0; i < 10; i++) stepWorld(api.world, 1 / 30);
      assert.ok(Date.now() - from < 3000, `${tag}: it froze`);
      const again = api.saveRun();
      if (again) assert.equal(api.runCheck(again), "", `${tag}: its next save reads back`);
    }
  }
  assert.ok(taken > 60 && refused > 60, `${taken} taken, ${refused} refused`);
});

test("a night cut off anywhere, empty, or of another version is refused, never thrown on", () => {
  const saves = read("35fc488-overflow-late");
  const raw = saves[RUN_KEY];
  const api = open(saves);
  const v = (n: unknown) => JSON.stringify({ ...JSON.parse(raw), v: n });
  for (const bad of ["", " ", "null", "[]", "{}", "1", '{"v":1}', '{"v":1,"world":{"hud":{}},"vars":{}}', v(0), v(99), v("1"), v(null), ...Array.from({ length: 40 }, (_, i) => raw.slice(0, Math.floor((raw.length * i) / 40)))]) {
    assert.notEqual(api.runCheck(bad), "");
    assert.equal(api.runInfo(bad), null);
    assert.equal(api.resumeRun(bad), false);
    assert.ok(explainRefusal(bad, api.runCheck(bad)).length > 10);
  }
  assert.equal(api.runCheck(raw), "", "the whole one still resumes");
});

test("a tower on the carpet, off the board, doubled or unknown, and a room or keeper that doesn't exist, are refused", () => {
  const saves = read("35fc488-overflow-late");
  const api = open(saves);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const why = (change: (s: any) => void) => {
    const s = JSON.parse(saves[RUN_KEY]);
    change(s);
    return api.runCheck(JSON.stringify(s));
  };
  const [c, r] = JSON.parse(saves[RUN_KEY]).world.pathCells.__set[3].split(",").map(Number);
  assert.match(why((s) => Object.assign(s.world.towers[0], { c, r })), /nothing can be built on/);
  assert.match(why((s) => (s.world.towers[0].c = 99)), /off the board/);
  assert.match(why((s) => Object.assign(s.world.towers[0], { c: s.world.towers[1].c, r: s.world.towers[1].r })), /two towers/);
  assert.equal(why((s) => (s.world.towers[0].kind = "moonlamp")), "unknown tower");
  assert.equal(why((s) => (s.world.hud.map = "attic")), "unknown room");
  assert.equal(why((s) => (s.world.hud.hero = "nobody")), "unknown keeper");
  assert.equal(why((s) => (s.world.enemies[0].kind = "durian")), "unknown fruit");
  assert.match(why((s) => (s.world.w = 1e300)), /out of range/);
  assert.equal(why((s) => (s.world.w = 960)), "the board's size");
});

test("a night saved before a count for achievements existed gets it at nothing, and plays on", () => {
  const saves = read("35fc488-overflow-late");
  const s = JSON.parse(saves[RUN_KEY]);
  delete s.world.runLog.contagion;
  delete s.world.runLog.killsBy;
  const api = open(saves);
  assert.equal(api.resumeRun(JSON.stringify(s)), true);
  assert.equal(api.world.runLog.contagion, 0);
  assert.deepEqual(api.world.runLog.killsBy, {});
});

test("nights played with every keeper, saved every few seconds, always read back", () => {
  for (const hero of HEROES) {
    const api = createWorld(() => {}, { allTricks: true });
    api.openSetup();
    api.chooseHero(hero);
    assert.equal(api.world.hud.hero, hero);
    if (hero === "michael") api.pickArmour("azure");
    api.beginNight();
    api.world.hud.seeds = 5000;
    const w = api.world;
    const kinds = ["melon", "mortar", "fire", "freeze", "honey", ...KEEPER_TOWERS[hero]];
    let i = 0;
    for (let r = 0; r < w.rows; r++) for (let c = 0; c < w.cols; c += 2) if (w.towers.length < 18) { api.chooseBuild(kinds[i++ % kinds.length] as never); api.pointer(c * 48 + 24, r * 48 + 24, "down"); api.dismissSelection(); }
    assert.ok(w.towers.length > 5, `${hero}: ${w.towers.length} towers`);
    for (let step = 0; step < 1500; step++) {
      const h = api.world.hud;
      h.lives = h.maxLives;
      if (h.phase === "upgrade" && h.offer[0]) api.pickUpgrade(h.offer[0].id as never);
      else if (h.phase === "prep" || h.phase === "consequence") api.startWave();
      stepWorld(api.world, 1 / 30);
      if (step % 90 === 0) {
        const raw = api.saveRun();
        if (raw) assert.equal(createWorld(() => {}, { allTricks: true }).runCheck(raw), "", `${hero} at ${step}`);
      }
    }
  }
});
