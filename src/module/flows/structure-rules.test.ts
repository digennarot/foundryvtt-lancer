import { test } from "node:test";
import assert from "node:assert/strict";
import { isCrushingHit, structureDestroys } from "./structure-rules.ts";

test("structure roll destroys the mech on 0, or on 1 with one Structure or less left", () => {
  assert.equal(structureDestroys(0, 3), true);
  assert.equal(structureDestroys(1, 1), true);
  assert.equal(structureDestroys(1, 2), false);
  assert.equal(structureDestroys(2, 1), false);
});

test("two or more 1s on the dice is a crushing hit", () => {
  assert.equal(isCrushingHit(1), false);
  assert.equal(isCrushingHit(2), true);
});
