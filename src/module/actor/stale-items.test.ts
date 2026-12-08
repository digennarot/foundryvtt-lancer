import { test } from "node:test";
import assert from "node:assert/strict";
import { deleteStaleItems, replaceItems, staleItemsOf } from "./stale-items.ts";

// A fake actor: an item map plus a log of delete calls
const actor = (...ids: string[]) => {
  const items = new Map(ids.map(id => [id, {}]));
  const calls: string[][] = [];
  return {
    items,
    calls,
    async deleteEmbeddedDocuments(_type: "Item", del: string[]) {
      calls.push(del);
      del.forEach(id => items.delete(id));
    },
  };
};

test("deletes only the items the actor had before the import", async () => {
  const pilot = actor("old1", "old2");
  const stale = [staleItemsOf(pilot)];
  pilot.items.set("new1", {}); // created by the import
  await deleteStaleItems(stale);
  assert.deepEqual([...pilot.items.keys()], ["new1"]);
});

test("a mech listed twice is deleted once, without a second empty call", async () => {
  const mech = actor("a");
  await deleteStaleItems([staleItemsOf(mech), staleItemsOf(mech)]);
  assert.deepEqual(mech.calls, [["a"]]);
});

test("an actor with no items is left alone", async () => {
  const empty = actor();
  await deleteStaleItems([staleItemsOf(empty)]);
  assert.deepEqual(empty.calls, []);
});

test("a failed create keeps the old items", async () => {
  const pilot = actor("old1", "old2");
  await assert.rejects(
    replaceItems(pilot, async () => {
      throw new Error("bad item");
    })
  );
  assert.deepEqual([...pilot.items.keys()], ["old1", "old2"]);
  assert.deepEqual(pilot.calls, []);
});

test("old items are deleted only after the new ones exist", async () => {
  const pilot = actor("old1");
  await replaceItems(pilot, async () => {
    pilot.items.set("new1", {}); // created by the import
    assert.deepEqual(pilot.calls, []); // nothing deleted yet
  });
  assert.deepEqual([...pilot.items.keys()], ["new1"]);
});
