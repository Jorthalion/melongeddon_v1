import { test } from "node:test";
import assert from "node:assert/strict";
import { CANNON, CELL, ELF_VALUES, PICKS, PUDDLE, UPGRADES, type UpgradeId } from "../src/game/rules.ts";

const named = Object.values(UPGRADES).filter((u) => !u.id.includes(":"));
const tiles = (px: number) => (px / CELL).toFixed(1);

test("every named upgrade card gives its numbers, and none reads undefined or NaN", () => {
  for (const u of named) {
    assert.match(u.blurb, /\d|a stack/, `${u.name} gives a number`);
    assert.doesNotMatch(u.blurb, /undefined|NaN|Infinity/, u.name);
  }
});

test("the cards quote the rules: what the card says is what the game does", () => {
  const says = (id: UpgradeId, ...bits: string[]) => {
    for (const b of bits) assert.ok(UPGRADES[id].blurb.includes(b), `${UPGRADES[id].name} says "${b}": ${UPGRADES[id].blurb}`);
  };
  says("juicy", `${PICKS.juicyDmg} damage`, `${tiles(PICKS.juicyRadius)} tiles`, "not the Melon cannon");
  says("splatter", `${PICKS.splatterDmg} damage`, `${tiles(PICKS.splatterRadius)} tiles`, "not the Melon cannon");
  says("electric", `${PICKS.sparkDmg} damage`, `${tiles(PICKS.sparkReach)} tiles`, "not the Melon cannon");
  says("rapid", `${Math.round((0.9 / PICKS.rapidInterval - 1) * 100)}% faster`);
  says("seeds", `+${PICKS.seeds} seeds`);
  says("fines", `${PICKS.fines} extra seeds`);
  says("caliber", `+${PICKS.caliberDmg} damage`, `${Math.round((PICKS.caliberPace - 1) * 100)}% longer`);
  says("lamp", `${tiles(PICKS.lampReach)} tiles`, tiles(PICKS.lampReachStill));
  says("bounce", `${Math.round((CANNON.prizeMelon - 1) * 100)}% harder`);
  says("sticky", `${Math.round(PUDDLE.stickyCrawl * 100)}% speed`, `${PUDDLE.stickyLife} s`, tiles(PUDDLE.stickyRadius));
  says("vial", `${Math.round(PUDDLE.vialCrawl * 100)}% speed`, `${PUDDLE.vialLife} s`, `${PUDDLE.vialToxic} more damage`);
  says("distill", `${Math.round(PUDDLE.distillCrawl * 100)}% speed`, `${PUDDLE.distillDps} damage a second`, `+${PUDDLE.distillToxic}`);
  says("barbed", `${CANNON.barbedSlow} s`, `${Math.round(PUDDLE.chill * 100)}% speed`);
  says("footnotes", `${CANNON.inkTime} s`, `${Math.round((CANNON.inkBonus - 1) * 100)}% more damage`);
  says("blot", `${Math.round((CANNON.inkBonus + CANNON.blotInkBonus - 1) * 100)}% more damage`, `${tiles(CANNON.blotRadius)} tiles`);
  says("interest", `${CANNON.interestBase} more seeds`, `${Math.round(CANNON.interestRate * 100)}%`, `up to ${CANNON.interestCap}`);
  says("cyberpop", `${Math.round((ELF_VALUES.cyberpopDmg - 1) * 100)}% harder`);
  says("advance", `+${ELF_VALUES.advanceSeeds} seeds`, `${ELF_VALUES.advanceKill} seeds less`);
  says("malpractice", `+${ELF_VALUES.malpracticeLives} stacks`, `${Math.round((ELF_VALUES.malpracticeMarkup - 1) * 100)}% more`);
});

test("a balance change changes the card with it", () => {
  const was = PICKS.juicyDmg;
  try {
    PICKS.juicyDmg = 11;
    assert.ok(UPGRADES.juicy.blurb.includes("11 damage"));
  } finally {
    PICKS.juicyDmg = was;
  }
});

test("a card's text survives a save: it turns into plain text", () => {
  const copy = JSON.parse(JSON.stringify(UPGRADES.interest));
  assert.equal(copy.blurb, UPGRADES.interest.blurb);
});

test("a kind is fully upgraded once every back-room upgrade it can get is bought, and never with none to get", async () => {
  const { fittingsFor, fullyFitted } = await import("../src/game/rules.ts");
  const all = fittingsFor("melon").map((m) => m.id);
  assert.ok(all.length > 1);
  assert.equal(fullyFitted("melon", {}), false);
  assert.equal(fullyFitted("melon", { melon: all.slice(1) }), false, "one still to buy");
  assert.equal(fullyFitted("melon", { melon: all }), true);
  assert.equal(fullyFitted("mortar", { melon: all }), false, "another kind's upgrades don't count");
  const none = (["copycat", "lantern", "compost", "geese"] as const).find((k) => fittingsFor(k).length === 0);
  if (none) assert.equal(fullyFitted(none, {}), false, `${none} has nothing to buy`);
});
