import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_UNLOCKED, CANNON, CELL, PICKS, createWorld, emptyProgress, maxedProgress, stepWorld } from "../src/game/engine.ts";
import { lab, lost, shoot } from "./comboLab.ts";

// Rules a coverage run (24 December 2026) found no test ever reached.

test("Splatter: a cannon hit chips every fruit near the target, and nothing further off", () => {
  const damage = (cards: string[], procs = true) => {
    const { api, w, fruit } = lab(3, 20);
    fruit[2].x = fruit[0].x + PICKS.splatterRadius + 60;
    w.hud.upgrades = cards as never;
    shoot(api, fruit[0], { dmg: 20, procs });
    return fruit.map(lost);
  };
  const plain = damage([]);
  const splat = damage(["splatter"]);
  assert.equal(plain[1], 0);
  assert.equal(splat[1], PICKS.splatterDmg, "the one beside it");
  assert.equal(splat[2], 0, "out of reach");
  assert.deepEqual(damage(["splatter"], false), plain, "only shots that set cards off");
});

test("Tag Team: fruit crossing the line between two Quack-Libers walk slower; beside it, or with one, they don't", () => {
  /** How far a fruit walks in one step, `off` px from the line between two Quack-Libers either side of the carpet. */
  const walked = (count: number, off: number, keepers = maxedProgress(1)) => {
    const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers, allTricks: true, setup: { night: "midnight", map: "stacks", hero: "quack" } });
    api.openSetup();
    api.chooseHero("quack");
    api.beginNight();
    const w = api.world;
    w.hud.seeds = 9999;
    api.startWave();
    for (let i = 0; i < 1800 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
    const e = w.enemies[0];
    const [a, b] = w.points;
    const at = { x: (a.x + b.x) / 2, y: a.y };
    assert.equal(a.y, b.y, "the first stretch runs across");
    Object.assign(e, { ...at, wp: 1, hp: 1e6, maxHp: 1e6, guard: "none", shell: 0, slow: 1, chill: 0, freeze: 0 });
    w.enemies = [e];
    const line = at.x + off;
    // Off cooldown for good, so nothing but the line can slow the fruit.
    const tower = (id: number, y: number) => ({ id, c: 0, r: 0, x: line, y, cd: 1e6, aim: 0, orange: false, kind: "quackliber", mods: [], paid: 0, born: 0 });
    w.towers = [tower(9001, at.y - 60), tower(9002, at.y + 60)].slice(0, count) as never;
    stepWorld(w, 1 / 60);
    return Math.hypot(e.x - at.x, e.y - at.y);
  };
  const free = walked(1, 0);
  assert.ok(free > 0);
  const slowed = [0, 1].map((side) => walked(2, 0, maxedProgress(side as 0 | 1)) / walked(1, 0, maxedProgress(side as 0 | 1)));
  assert.ok(slowed.some((k) => Math.abs(k - CANNON.quackLineSlow) < 0.01), `with the perk: ${slowed}`);
  assert.ok(Math.abs(walked(2, 0, emptyProgress()) - walked(1, 0, emptyProgress())) < 1e-9, "without the perk the line does nothing");
  const side = Math.abs(slowed[1] - CANNON.quackLineSlow) < 0.01 ? 1 : 0;
  const far = CANNON.quackLine + 60;
  assert.ok(Math.abs(walked(2, far, maxedProgress(side)) - walked(1, far, maxedProgress(side))) < 1e-9, "clear of the line");
});

test("Gourd Gate on a board with two doors: it holds fruit from the door whose carpet it stands on, not the other's", () => {
  const api = createWorld(() => {}, { meta: ALL_UNLOCKED, keepers: emptyProgress(), allTricks: true, setup: { night: "midnight", map: "rotunda", hero: "mynxi" } });
  api.openSetup();
  api.chooseHero("mynxi");
  api.beginNight();
  const w = api.world;
  w.hud.seeds = 9999;
  w.hud.lives = 999;
  assert.ok(w.routes.length > 1);
  api.startWave();
  for (let i = 0; i < 1800 && !w.enemies.length; i++) stepWorld(w, 1 / 60);
  // On the first tiles of route 0, which only its own door's fruit walk.
  const [a, b] = w.routes[0];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const spot = { x: a.x + ((b.x - a.x) / len) * CELL * 1.5, y: a.y + ((b.y - a.y) / len) * CELL * 1.5 };
  const side = { x: spot.x + ((b.y - a.y) / len) * CELL, y: spot.y + ((b.x - a.x) / len) * CELL };
  const proto = { ...w.enemies[0], hp: 1e6, maxHp: 1e6, speed: 0, boss: false, guard: "none", shell: 0, wp: 1 };
  const own = { ...proto, id: 9001, route: 0, x: spot.x - ((b.x - a.x) / len) * 6, y: spot.y - ((b.y - a.y) / len) * 6 };
  const p = w.routes[1][0];
  const other = { ...proto, id: 9002, route: 1, x: p.x, y: p.y };
  w.enemies = [own, other] as never;
  w.towers = [{ id: 9100, c: 0, r: 0, ...side, cd: 0, aim: 0, orange: false, kind: "gourdgate", mods: [], paid: 0, born: 0 }] as never;
  stepWorld(w, 1 / 60);
  const [mine, theirs] = w.enemies;
  assert.ok((w.towers[0].gateDown ?? 0) > 0, "the portcullis drops");
  assert.ok((mine.stomped ?? 0) > 0 && mine.hp < mine.maxHp, "held and hurt");
  assert.ok(!((theirs.stomped ?? 0) > 0) && theirs.hp === theirs.maxHp, "the other door's fruit is left alone");
});
