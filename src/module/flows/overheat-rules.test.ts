import { test } from "node:test";
import assert from "node:assert/strict";
import { overheatExposes } from "./overheat-rules.ts";

test("overheat results that leave the mech Exposed", () => {
  assert.equal(overheatExposes(6, 3, false), false); // Emergency Shunt
  assert.equal(overheatExposes(5, 3, false), false);
  for (const r of [2, 3, 4]) assert.equal(overheatExposes(r, 1, false), true); // Destabilized
  assert.equal(overheatExposes(1, 3, false), true); // Meltdown, 3+ stress left
  assert.equal(overheatExposes(1, 2, false), false); // Engineering check decides
  assert.equal(overheatExposes(1, 1, false), false); // reactor meltdown
  assert.equal(overheatExposes(1, 0, true), false); // Irreversible Meltdown
  assert.equal(overheatExposes(undefined, 1, false), false); // nothing rolled
});
