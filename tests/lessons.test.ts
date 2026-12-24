import { test } from "node:test";
import assert from "node:assert/strict";
import { TOWERS, createWorld, emptyProgress } from "../src/game/engine.ts";
import { brokeLesson, lessonTower } from "../src/game/lessons.ts";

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
