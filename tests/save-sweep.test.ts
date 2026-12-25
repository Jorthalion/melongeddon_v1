import { test } from "node:test";
import assert from "node:assert/strict";
import { BOARDS, HEROES, NATIVE_INFO, createWorld, nightLength, stepWorld, type MapId, type NativeId } from "../src/game/engine.ts";
import { explainRefusal } from "../src/lib/runRefusal.ts";
import { nightOf, sweep, type Taken } from "./saveSweep.ts";

// Every room, every wave: a night saved there comes back the same and plays on the same. The rooms with fruit of
// their own (Board.natives) once saved nights the game then turned down: the check took the fruit's name for a number.

const MAPS = Object.keys(BOARDS) as MapId[];
const SPECIAL = MAPS.filter((m) => BOARDS[m].natives);
const nights = new Map<string, Taken[]>();
const midnight = (map: MapId) => {
  if (!nights.has(map)) nights.set(map, sweep({ map, night: nightOf(map), hero: HEROES[MAPS.indexOf(map) % HEROES.length] }));
  return nights.get(map)!;
};
const refused = (all: Taken[]) => all.filter((t) => t.why).map((t) => `wave ${t.wave} ${t.when}: ${t.why}`);
/** The waves with the room's own fruit in the save, still to come and on the carpet. */
function specials(all: Taken[], map: MapId) {
  const { common, elite } = BOARDS[map].natives!;
  const start = all.filter((t) => t.when === "start" && t.queued.length);
  const middle = all.filter((t) => t.when === "middle" && t.walking.length);
  assert.deepEqual(middle.map((t) => t.wave), start.map((t) => t.wave), "each of those waves was also saved with one on the carpet");
  for (const list of [start.flatMap((t) => t.queued), middle.flatMap((t) => t.walking)]) assert.deepEqual([...new Set(list)].sort(), [common, elite].sort());
  return start.map((t) => t.wave);
}

test("there are 20 rooms, and five have fruit of their own", () => {
  assert.equal(MAPS.length, 20);
  assert.deepEqual([...SPECIAL].sort(), ["basement", "belltower", "compact", "greenhouse", "sorting"]);
});

for (const map of MAPS)
  test(`${map}: a night saved before, at the start of and during every wave, and at every shelf, comes back the same`, () => {
    const all = midnight(map);
    assert.deepEqual(refused(all), []);
    for (const when of ["before", "start", "middle"]) assert.deepEqual(all.filter((t) => t.when === when).map((t) => t.wave), Array.from({ length: nightLength(nightOf(map)) }, (_, i) => i + 1), when);
    assert.ok(all.some((t) => t.when === "shelf"));
  });

for (const map of SPECIAL)
  test(`${map}: the waves with the room's own fruit, on Midnight, in Acquisitions and 30 waves into Endless`, () => {
    assert.ok(specials(midnight(map), map).length >= 6);
    for (const [night, waves] of [["draft", undefined], ["endless", 30]] as const) {
      const all = sweep({ map, night, waves, hero: "mynxi", difficulty: "hard" });
      assert.deepEqual(refused(all), [], night);
      assert.ok(specials(all, map).length >= 6, night);
    }
  });

// ---------- What must still be turned down ----------

/** The Sorting Room at the start of its first wave with both of its fruit. */
const both = () => midnight("sorting").find((t) => t.when === "start" && t.queued.length === 2)!.raw;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const edited = (raw: string, change: (s: any) => void) => {
  const s = JSON.parse(raw);
  change(s);
  return JSON.stringify(s);
};
const fresh = () => createWorld(() => {}, { allTricks: true });
function turnedDown(raw: string, tag: string, api = fresh()) {
  const why = api.runCheck(raw);
  assert.notEqual(why, "", `${tag}: taken`);
  assert.equal(api.runInfo(raw), null, tag);
  assert.equal(api.resumeRun(raw), false, tag);
  assert.equal(api.world.hud.phase, "coldopen", tag);
  assert.match(explainRefusal(raw, why), /^[A-Z].*\.$/, tag);
  return why;
}

test("a room fruit's name that isn't a name, or that nobody knows, is refused, in the queue and among the paratroopers", () => {
  const raw = both();
  assert.equal(fresh().runCheck(raw), "", "whole, it resumes");
  const bad: unknown[] = [0, 5, -1, 1e300, { __num: "NaN" }, true, false, {}, [], ["express"], "", "junk", "Express", "constructor", "__proto__", "toString"];
  for (const native of bad) {
    const tag = JSON.stringify(native);
    turnedDown(edited(raw, (s) => (s.vars.queue.find((q: { native: unknown }) => q.native).native = native)), `queue ${tag}`);
    turnedDown(edited(raw, (s) => s.vars.drops.push({ q: { ...s.vars.queue[0], native }, scale: 1, t: 1 })), `drops ${tag}`);
  }
  assert.equal(turnedDown(edited(raw, (s) => (s.vars.queue[0].native = 5)), "a number"), "queue: native");
  assert.equal(turnedDown(edited(raw, (s) => (s.vars.queue[0].native = "junk")), "a stranger"), "unknown fruit");
});

test("every known fruit's name, none, and a queue from before rooms had their own are all taken", () => {
  const raw = both();
  const as = (change: (q: Record<string, unknown>) => void) => fresh().runCheck(edited(raw, (s) => s.vars.queue.forEach(change)));
  for (const native of Object.keys(NATIVE_INFO) as NativeId[]) assert.equal(as((q) => (q.native = native)), "", native);
  assert.equal(as((q) => (q.native = null)), "");
  assert.equal(as((q) => delete q.native), "");
});

test("the rest of the queue is held to its types as before", () => {
  const raw = both();
  const wrong: Record<string, unknown[]> = {
    kind: [null, 5, {}, "junk", "constructor"],
    t: [null, "junk", {}, { __num: "NaN" }],
    tough: ["junk", {}, 1e300],
    guard: [5, {}, true],
    drop: ["junk", []],
    line: ["junk", true],
    ...Object.fromEntries(["split", "raw", "chute", "pit", "gall", "borrower", "leader"].map((k) => [k, ["junk", 1, {}]])),
  };
  for (const [k, list] of Object.entries(wrong)) for (const v of list) turnedDown(edited(raw, (s) => (s.vars.queue[0][k] = v)), `${k} = ${JSON.stringify(v)}`);
  turnedDown(edited(raw, (s) => (s.vars.queue = [null])), "nothing in the queue's place");
  turnedDown(edited(raw, (s) => (s.vars.queue = "junk")), "a queue that isn't a list");
  turnedDown(edited(raw, (s) => delete s.vars.queue), "no queue");
  turnedDown(raw.slice(0, raw.length >> 1), "cut in half");
  turnedDown(edited(raw, (s) => (s.v = 99)), "from a newer version");
});

test("a night with a room's own fruit in a room that is locked here is still refused", () => {
  for (const map of SPECIAL) {
    const raw = midnight(map).find((t) => t.when === "start" && t.queued.length)!.raw;
    // The keeper is one everybody has, so the room is the only reason.
    const mynxi = edited(raw, (s) => ((s.world.hud.hero = "mynxi"), (s.world.towers = [])));
    assert.equal(createWorld(() => {}, { allTricks: true }).runCheck(mynxi), "", `${map}: open, it resumes`);
    assert.equal(turnedDown(mynxi, map, createWorld(() => {}, { rooms: ["stacks"] })), "a locked room", map);
  }
});

test("a room fruit's night with any part of its queue missing or odd never throws: refused, or played on", () => {
  const raw = both();
  let taken = 0;
  for (const k of Object.keys(JSON.parse(raw).vars.queue[0]))
    for (const v of [undefined, null, "junk", -5, 0.5, {}, []]) {
      const text = edited(raw, (s) => s.vars.queue.forEach((q: Record<string, unknown>) => (v === undefined ? delete q[k] : (q[k] = v))));
      const api = fresh();
      if (api.runCheck(text)) continue;
      taken++;
      assert.equal(api.resumeRun(text), true, k);
      api.togglePause();
      for (let i = 0; i < 90; i++) stepWorld(api.world, 1 / 30);
    }
  assert.ok(taken > 10);
});
