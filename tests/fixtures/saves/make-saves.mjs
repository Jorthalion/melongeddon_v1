// Makes the saves in this folder by letting an OLD version of the game play and save them itself.
//   git archive <commit> src package.json | tar -x -C <old>       (once for each commit, outside the repo)
//   node --experimental-strip-types tests/fixtures/saves/make-saves.mjs <old> <commit> <date> <run|rooms|profile> [release] [late]
// The game runs as in a browser, on a stand-in localStorage, with a seeded Math.random. A simple bot builds, starts
// waves and picks the first card. By hand: seeds and stacks are topped up between waves so the bot gets far, and for
// "run" and "rooms" (a night on each room with fruit of its own, saved with some of it still to come) the profile starts with keeper XP and every catalogue room, so any keeper and room can be played.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [old, commit, date, what, release] = process.argv.slice(2);
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
globalThis.window = globalThis;
let s = 1;
Math.random = () => {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Date.now = () => Date.parse(date);
const load = (f) => import(pathToFileURL(path.join(old, "src", f)).href).catch((e) => (fs.existsSync(path.join(old, "src", f)) ? Promise.reject(e) : {}));
const E = await load("game/engine.ts");
const R = await load("game/rules.ts");
const S = await load("lib/saves.ts");
const C = await load("game/catalogue.ts");
const out = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replaceAll("%20", " "));

function build(api, hero, n) {
  const w = api.world;
  const kinds = [...((R.KEEPER_TOWERS ?? E.KEEPER_TOWERS ?? {})[hero] ?? []), ...(w.hud.drafted?.length ? w.hud.drafted : ["melon", "mortar", "freeze", "fire"])];
  let k = 0;
  w.hud.seeds = 90000;
  for (let r = 0; r < Math.ceil(w.h / E.CELL) && w.towers.length < n; r++)
    for (let c = 0; c < Math.ceil(w.w / E.CELL) && w.towers.length < n; c++) {
      if ((c + r * 2) % 3) continue;
      api.chooseBuild(kinds[k % kinds.length]);
      const had = w.towers.length;
      api.pointer((c + 0.5) * E.CELL, (r + 0.5) * E.CELL, "down");
      api.dismissSelection?.();
      if (w.towers.length > had) k++;
      else if (w.hud.build && k < kinds.length) k++;
    }
}
/** Play on until `stop(hud, seconds in this wave)`, or 80 waves' worth of steps. */
function play(api, hero, towers, stop) {
  const h = () => api.world.hud;
  let t = 0;
  for (let i = 0; i < 1_500_000; i++) {
    if (stop(h(), t)) return true;
    const p = h().phase;
    if (p === "victory" || p === "defeat") return false;
    if (h().paused) api.togglePause();
    if (p === "prep") {
      build(api, hero, Math.min(26, towers + h().wave));
      if (stop(h(), 0)) return true;
      api.startWave();
      t = 0;
    } else if (p === "alliance") {
      // The knight at the door (v0.5.0 and earlier).
      api.chooseAlliance("accept");
    } else if (p === "memory") {
      api.ackMemory();
    } else if (p === "consequence" || p === "betrayal") {
      api.startWave();
      t = 0;
    } else if (p === "upgrade") {
      if (h().draftOffer?.length) api.draftTower(h().draftOffer[0]);
      else if (h().offer.length) api.pickUpgrade(h().offer[0].id);
      else throw new Error("an empty shelf");
    } else {
      h().lives = h().maxLives ?? h().lives;
      if (p === "combat") for (const e of api.world.enemies) if (h().wave > 6) e.hp = Math.min(e.hp, 40);
      E.stepWorld(api.world, 1 / 30);
      t += 1 / 30;
    }
  }
  throw new Error(`stuck in ${h().phase}, wave ${h().wave}`);
}
function start(night, map, hero, difficulty = "normal") {
  const api = E.createWorld(() => {});
  api.skipGuide?.();
  api.openSetup();
  api.chooseNight(night);
  if (map) api.chooseMap(map);
  api.chooseDifficulty?.(difficulty);
  if (api.world.hud.phase !== "poster") api.chooseHero(hero);
  if (api.world.hud.hero !== hero) (api.pickKeeper ?? api.chooseHero)(hero);
  if (hero === "michael") (api.pickArmour ?? api.pickOath)?.((R.ARMOURS ?? E.ARMOURS ?? [])[0]);
  api.beginNight();
  const h = api.world.hud;
  if (h.hero !== hero || h.night !== night || (map && h.map !== map)) throw new Error(`wanted ${night} ${map} ${hero}, got ${h.night} ${h.map} ${h.hero}`);
  return api;
}
const write = (name, extra) => {
  const file = `${commit}-${name}.json`;
  fs.writeFileSync(path.join(out, file), JSON.stringify({ commit, date, ...(release ? { release } : {}), ...extra, storage: Object.fromEntries(store) }) + "\n");
  console.log(file, (fs.statSync(path.join(out, file)).size / 1024).toFixed(0) + " KB");
};

if (what === "profile") {
  S.migrateSaves?.();
  const nights = [];
  for (const [night, map, hero] of [["midnight", "stacks", "mynxi"], ["overflow", null, "mynxi"], ["endless", "stacks", "mynxi"]]) {
    s = 11;
    try {
      const api = start(night, map, hero);
      play(api, hero, 14, (h) => night === "endless" && h.wave > 6);
      const h = api.world.hud;
      nights.push(`${night} ${h.phase} wave ${h.wave}`);
      if (night === "endless") api.toTitle();
    } catch (e) {
      nights.push(`${night}: ${e.message}`);
    }
  }
  console.log(nights.join(" | "));
  write("profile", { kind: "profile" });
} else {
  const D = E.DRAFT_MAPS ?? (await load("game/meta.ts")).DRAFT_MAPS ?? [];
  // The waves are ones whose queue has the room's fruit: the common one alone (early), or with the elite (late).
  const late = process.argv[7] === "late";
  const ROOMS = [["sorting", "michael", 5, 14], ["greenhouse", "elf", 5, 14], ["belltower", "scholar", 5, 14], ["compact", "vael", 8, 14], ["basement", "quack", 5, 15]];
  const N = what === "rooms" ? ROOMS.map(([map, hero, early, end]) => [`room-${map}`, "midnight", map, hero, 10, (h, t) => h.wave === (late ? end : early) && h.phase === "combat" && t > 0.5]) : [
    ["midnight-early", "midnight", "stacks", "mynxi", 6, (h, t) => h.wave === 2 && h.phase === "combat" && t > 6],
    ["midnight-late", "midnight", "stacks", "michael", 14, (h) => h.wave === 13 && h.phase === "prep"],
    ["overflow-late", "overflow", null, "vael", 12, (h, t) => h.wave === 9 && h.phase === "combat" && t > 9],
    ["endless-late", "endless", "greathall", "scholar", 14, (h, t) => h.wave === 22 && h.phase === "combat" && t > 6],
    ["draft-shelf", "draft", D.includes("meridian") ? "meridian" : "stacks", "quack", 8, (h) => h.wave >= 4 && h.phase === "upgrade"],
    ["draft-late", "draft", D.includes("meridian") ? "meridian" : "stacks", "asser", 10, (h, t) => h.wave === 11 && h.phase === "combat" && t > 6],
    ["siege-mid", "siege", null, "elf", 10, (h, t) => h.wave === 5 && h.phase === "combat" && t > 6],
  ];
  for (const [name, night, map, hero, towers, stop] of N) {
    store.clear();
    s = 23;
    S.migrateSaves?.();
    store.set("melongeddon-guide", "done");
    store.set("melongeddon-keepers", JSON.stringify(Object.fromEntries(R.HEROES.map((k) => [k, { xp: 900, picks: [0, 1, 0, 1, 0] }]))));
    store.set("melongeddon-meta", JSON.stringify({ bestWave: 15, endlessBest: 20, karls: 3, fittings: 9, wins: 4, hardWins: 1, richest: 310, brews: 1 }));
    store.set("melongeddon-achievements", JSON.stringify({ earned: { "first-night": 1, overflow: 1 }, ledger: { winsByNight: { midnight: 3, overflow: 1 } }, fragments: 4, fragmentsEarned: 60, migrated: true, rooms: C.ROOM_IDS ?? Object.values(C.ROOMS ?? {}).map((r) => r.id) }));
    try {
      const api = start(night, map, hero);
      if (!play(api, hero, towers, stop)) throw new Error("the night ended first");
      const h = api.world.hud;
      h.seeds = 137;
      const raw = api.saveRun();
      if (!raw) throw new Error("saveRun gave nothing");
      store.set("melongeddon-run", raw);
      write(name, { kind: "run", night, map: h.map, hero, wave: h.wave, phase: h.phase, towers: api.world.towers.length });
    } catch (e) {
      console.log(`${commit}-${name}: ${e.message}`);
    }
  }
}
process.exit(0);
