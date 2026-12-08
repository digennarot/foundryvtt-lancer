import { test } from "node:test";
import assert from "node:assert/strict";
import { undoUpdate } from "./consume-undo.ts";

const reader = (values: Record<string, number>) => (path: string) => values[path];

test("self-heat undo keeps heat taken after the action", () => {
  // Heat 0 -> 2 from self-heat, then 3 more from a hit: undo removes only the 2
  const update = undoUpdate({ uuid: "a", deltas: { "system.heat.value": -2 } }, reader({ "system.heat.value": 5 }));
  assert.deepEqual(update, { "system.heat.value": 3 });
});

test("uses refund one shot, capped at max, never below 0", () => {
  const uses = { uuid: "i", deltas: { "system.uses.value": 1 } };
  assert.deepEqual(undoUpdate(uses, reader({ "system.uses.value": 1, "system.uses.max": 3 })), {
    "system.uses.value": 2,
  });
  assert.deepEqual(undoUpdate(uses, reader({ "system.uses.value": 3, "system.uses.max": 3 })), {
    "system.uses.value": 3,
  });
  const heat = { uuid: "a", deltas: { "system.heat.value": -4 } };
  assert.deepEqual(undoUpdate(heat, reader({ "system.heat.value": 1 })), { "system.heat.value": 0 });
});

test("old-style snapshot changes are restored as-is", () => {
  assert.deepEqual(undoUpdate({ uuid: "i", changes: { "system.loaded": true } }, reader({})), {
    "system.loaded": true,
  });
});
