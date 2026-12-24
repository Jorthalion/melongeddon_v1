import { test } from "node:test";
import assert from "node:assert/strict";
import { HOLD_MS, artHeld, holdArtFor } from "../src/lib/artHold.ts";

const painting = (complete = false) => Object.assign(new EventTarget(), { complete }) as unknown as HTMLImageElement;

test("the board's pictures wait for the title painting, and only for that", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  assert.equal(artHeld(), false, "nothing waits unless a title asks");
  holdArtFor(painting(true));
  assert.equal(artHeld(), false, "the painting is already here");

  for (const end of ["load", "error"]) {
    const p = painting();
    holdArtFor(p);
    assert.equal(artHeld(), true);
    p.dispatchEvent(new Event(end));
    assert.equal(artHeld(), false, end);
  }

  const leave = holdArtFor(painting());
  leave();
  assert.equal(artHeld(), false, "the title was left");

  holdArtFor(painting());
  t.mock.timers.tick(HOLD_MS - 1);
  assert.equal(artHeld(), true);
  t.mock.timers.tick(1);
  assert.equal(artHeld(), false, "a painting that never comes");
});
