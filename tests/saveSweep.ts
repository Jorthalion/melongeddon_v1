import assert from "node:assert/strict";
import { CELL, KEEPER_TOWERS, createWorld, nightLength, stepWorld, type HeroId, type MapId, type NativeId, type NightId } from "../src/game/engine.ts";

// A scripted night on any board, saved several times a wave, for the save-and-resume tests (save-sweep.test.ts).
// It isn't a fair game: towers cost nothing, no stack is lost, and once a wave's saves are taken its fruit are made weak
// so the next one comes soon. What gets saved is what the game itself queues and spawns.

type Api = ReturnType<typeof createWorld>;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const nightOf = (map: MapId): NightId => (map === "overflow" ? "overflow" : map === "courtyard" ? "siege" : map === "meridian" ? "draft" : "midnight");

/** The game's own Math.random, seeded. */
export function seed(n: number) {
  let s = n >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One save taken during the night, and what became of it. */
export interface Taken {
  wave: number;
  when: "before" | "start" | "middle" | "shelf";
  raw: string;
  /** Why the game turned it down ("" if it took it back). */
  why: string;
  /** The room's own fruit in it: still in the queue, and on the carpet. */
  queued: NativeId[];
  walking: NativeId[];
}
export interface Sweep {
  map: MapId;
  night: NightId;
  hero: HeroId;
  waves?: number;
  difficulty?: "easy" | "normal" | "hard";
}

const fresh = () => createWorld(() => {}, { allTricks: true, siegeOpen: true });
const steps = (api: Api, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) stepWorld(api.world, 1 / 30);
};
/**
 * A save without what Resume changes on purpose: a wave comes back paused, with its own message, and records, keeper
 * XP and "a setup is stored" are the profile's, never the save's (RUN_KEEP_HUD; these are the ones a night can move).
 */
const plain = (raw: string): Json => {
  const s = JSON.parse(raw);
  for (const k of ["paused", "log", "saved", "best", "endlessBest", "keepers"]) delete s.world.hud[k];
  return s;
};

function build(api: Api, hero: HeroId, n: number) {
  const w = api.world;
  const kinds = [...KEEPER_TOWERS[hero], ...(w.hud.drafted.length ? w.hud.drafted : (["melon", "mortar", "fire", "freeze", "honey"] as const))];
  w.hud.seeds = 50_000;
  let k = 0;
  for (let r = 0; r < w.rows && w.towers.length < n; r++)
    for (let c = 0; c < w.cols && w.towers.length < n; c++) {
      if ((c + r * 2) % 3) continue;
      api.chooseBuild(kinds[k++ % kinds.length] as never);
      api.pointer((c + 0.5) * CELL, (r + 0.5) * CELL, "down");
      api.dismissSelection();
    }
}

/** Save, load it into a new game, and hold the two to the same night (`playOn`: for so many seconds more). */
function saveAndResume(api: Api, when: Taken["when"], tag: string, playOn: number): Taken {
  const raw = api.saveRun();
  assert.ok(raw, `${tag}: nothing was saved`);
  const s = JSON.parse(raw) as Json;
  const names = (list: Json[]) => [...new Set(list.map((x) => x.native).filter(Boolean))] as NativeId[];
  const taken: Taken = { wave: s.vars.cleared + 1, when, raw, why: "", queued: names(s.vars.queue.slice(s.vars.queueCursor)), walking: names(s.world.enemies) };
  const back = fresh();
  taken.why = back.runCheck(raw);
  assert.equal(back.resumeRun(raw), taken.why === "", `${tag}: Resume and the check agree`);
  if (taken.why) return taken;
  assert.deepEqual(plain(back.saveRun()!), plain(raw), `${tag}: the same night came back`);
  if (playOn) {
    assert.equal(back.world.hud.paused, true, `${tag}: a wave comes back paused`);
    back.togglePause();
    seed(s.world.hud.wave);
    steps(api, playOn);
    seed(s.world.hud.wave);
    steps(back, playOn);
    assert.deepEqual(plain(back.saveRun()!), plain(api.saveRun()!), `${tag}: ${playOn} s later it is still the same night`);
  }
  return taken;
}

/** Play the night through, saving before every wave, as it starts, with fruit on the carpet, and at every shelf. */
export function sweep({ map, night, hero, difficulty = "normal", waves = nightLength(night) }: Sweep): Taken[] {
  const real = Math.random;
  const out: Taken[] = [];
  let done = 0;
  const tag = () => `${map} ${night} ${hero} wave ${done + 1}`;
  try {
    seed(17);
    const api = fresh();
    api.openSetup();
    api.chooseNight(night);
    if (night !== "overflow" && night !== "siege") api.chooseMap(map);
    api.setDifficulty(difficulty);
    api.chooseHero(hero);
    if (hero === "michael") api.pickArmour("azure");
    api.beginNight();
    const h = () => api.world.hud;
    assert.deepEqual([h().map, h().night, h().hero, h().difficulty, h().phase], [map, night, hero, difficulty, "prep"]);
    for (let guard = 0; guard < 400_000 && done < waves; guard++) {
      if (h().phase === "upgrade") {
        if (out.at(-1)!.when !== "shelf") out.push(saveAndResume(api, "shelf", `${tag()} shelf`, 0));
        const tower = h().draftOffer[0];
        if (tower) api.draftTower(tower);
        else api.pickUpgrade(h().offer[0].id);
      } else if (h().phase === "prep" || h().phase === "consequence") {
        build(api, hero, 4 + Math.min(12, done));
        out.push(saveAndResume(api, "before", `${tag()} before`, 0));
        api.startWave();
        assert.equal(h().phase, "combat", tag());
        assert.equal(h().wave, done + 1, "the wave being played");
        out.push(saveAndResume(api, "start", `${tag()} start`, 0));
        // Until some have come in (on a room fruit's wave: until one of those has), or 25 s have gone by.
        const special = () => out.at(-1)!.queued.length === 0 || api.world.enemies.some((e) => e.native);
        for (let i = 0; i < 25 * 30 && h().phase === "combat" && !(api.world.enemies.length > 2 && special()); i++) {
          h().lives = h().maxLives;
          stepWorld(api.world, 1 / 30);
        }
        assert.equal(h().phase, "combat", `${tag()}: over before it could be saved in the middle`);
        out.push(saveAndResume(api, "middle", `${tag()} middle`, 1));
        done++;
      } else if (h().phase === "combat") {
        h().lives = h().maxLives;
        for (const e of api.world.enemies) e.hp = Math.min(e.hp, 5);
        stepWorld(api.world, 1 / 15);
      } else break;
    }
    assert.equal(done, waves, `${map}: stopped in ${h().phase}, wave ${h().wave}`);
    return out;
  } finally {
    Math.random = real;
  }
}
