import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { BOARDS, CELL, createWorld, type MapId } from "../src/game/engine.ts";

// The drawing files import "./engine" the way Vite resolves it; node wants the extension.
registerHooks({ resolve: (spec, ctx, next) => next(spec === "./engine" ? "./engine.ts" : spec, ctx) });
const { kerbCells, trackFloor } = await import("../src/game/roomKit.ts");

/** Every open-looking tile that refuses a tower must be one the room marks, and no marked tile may take one. */
for (const [map, marked] of [
  ["compact", trackFloor],
  ["greenhouse", kerbCells],
  ["belltower", kerbCells],
  ["courtyard", kerbCells],
] as const)
  test(`${map}: the floor that refuses a tower is the floor the room marks`, () => {
    const api = createWorld(() => {}, { siegeOpen: true } as Parameters<typeof createWorld>[1]);
    api.openSetup();
    api.chooseNight((map as MapId) === "courtyard" ? "siege" : "midnight");
    if ((map as MapId) !== "courtyard") api.chooseMap(map);
    api.chooseHero("mynxi");
    api.beginNight();
    const world = api.world;
    world.hud.seeds = 9999;
    api.chooseBuild("melon");
    const cranks = new Set((BOARDS[map as MapId].bays ?? []).map((b) => b.crank.join(",")));
    const signs = marked(world);
    assert.ok(signs.size > 0);
    for (let r = 0; r < world.h / CELL; r++)
      for (let c = 0; c < world.w / CELL; c++) {
        const k = `${c},${r}`;
        if (world.pathCells.has(k) || world.shelfCells.has(k) || cranks.has(k)) continue;
        api.pointer((c + 0.5) * CELL, (r + 0.5) * CELL, "move");
        assert.equal(world.hud.canPlace, !signs.has(k), k);
      }
  });
