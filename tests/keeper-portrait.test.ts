import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_LEVEL, xpForLevel } from "../src/game/levels.ts";
import { keeperPortrait } from "../src/components/keeperPortrait.ts";

const painted = { portrait: "first.webp", portraitTop: "top.webp" };

test("a keeper shows the first portrait below the top level and the top one at it", () => {
  assert.equal(keeperPortrait(painted, 0), "first.webp");
  assert.equal(keeperPortrait(painted, xpForLevel(MAX_LEVEL) - 1), "first.webp");
  assert.equal(keeperPortrait(painted, xpForLevel(MAX_LEVEL)), "top.webp");
  assert.equal(keeperPortrait(painted, xpForLevel(MAX_LEVEL) + 500), "top.webp");
});

test("a keeper with no top portrait painted keeps the first one at the top level", () => {
  assert.equal(keeperPortrait({ portrait: "first.webp" }, xpForLevel(MAX_LEVEL)), "first.webp");
});
