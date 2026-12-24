import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TOWERS, createWorld, emptyProgress } from "../src/game/engine.ts";
import { brokeLesson, lessonTower, withoutKeys } from "../src/game/lessons.ts";

const lesson = () => {
  const api = createWorld(() => {}, { keepers: emptyProgress(), guide: true });
  api.startTutorial();
  if (api.world.hud.phase === "poster") api.beginNight();
  return api;
};

test("lesson 6: a player who can't afford any tower it takes is told to sell or skip", () => {
  const { world } = lesson();
  world.hud.guide = "support";
  world.hud.builtKinds = ["melon"];
  const need = lessonTower(world.hud).cost;
  assert.ok(need > 10 && need <= TOWERS.still.cost);
  world.hud.seeds = need - 1;
  assert.match(brokeLesson(world.hud), new RegExp(`the Still, costs ${need} seeds and you have ${need - 1}.*sell.*Skip`));
  world.hud.seeds = need;
  assert.equal(brokeLesson(world.hud), "");
  world.hud.seeds = 0;
  world.hud.guide = "tabs";
  assert.equal(brokeLesson(world.hud), "", "only in lesson 6");
});

test("lesson 6: selling one Melon cannon pays for the cheapest tower, so the advice works", () => {
  const { world } = lesson();
  world.hud.builtKinds = ["melon"];
  assert.ok(Math.floor(TOWERS.melon.cost * 0.7) + 10 >= lessonTower(world.hud).cost);
});

test("phones: no lesson, tip or reason for a held wave names a key", () => {
  assert.equal(withoutKeys("Now add a Control (W) or Support (E) tower."), "Now add a Control or Support tower.");
  const src = readFileSync(new URL("../src/components/MynxiTutor.tsx", import.meta.url), "utf8");
  // Each entry's words on a phone: its `touch` text if it has one, else `text`, bracketed keys out.
  const entries = [...src.matchAll(/text:\s*(["`])((?:(?!\1).)*)\1,(?:\s*touch:\s*(["`])((?:(?!\3).)*)\3,)?/g)].map((m) => withoutKeys(m[4] ?? m[2]));
  assert.ok(entries.length >= 20, `${entries.length} entries`);
  for (const t of entries) assert.doesNotMatch(t, /\b(?:Esc|Space|[QWERTYBSP])\b(?!')/, t);
});
