import { test } from "node:test";
import assert from "node:assert/strict";
import { mountSlots } from "./mount-slots.ts";

test("flex mount lists main then extra slots once, each with its own size", () => {
  const mount = {
    mount_type: "Flex",
    slots: [{ size: "Main", weapon: null }],
    extra: [{ size: "Aux", weapon: null }],
    bonus_effects: [],
  } as any;
  assert.deepEqual(
    mountSlots(mount).map(s => s.size),
    ["Main", "Aux"]
  );
});
