// Item clean-up for importers that create items one by one, kept free of Foundry imports so it runs under `node --test`.

/** The part of an actor this needs */
export type ItemHolder = {
  items: { keys(): Iterable<string>; has(id: string): boolean };
  deleteEmbeddedDocuments(type: "Item", ids: string[]): Promise<unknown>;
};

/** Old items of actors, to delete once the import has succeeded */
export type StaleItems = { actor: ItemHolder; ids: string[] }[];

export const staleItemsOf = (actor: ItemHolder): StaleItems[number] => ({ actor, ids: Array.from(actor.items.keys()) });

export async function deleteStaleItems(stale: StaleItems) {
  for (const { actor, ids } of stale) {
    const left = ids.filter(id => actor.items.has(id)); // a mech can be listed twice
    if (left.length) await actor.deleteEmbeddedDocuments("Item", left);
  }
}

/** Create the new items, then delete the old ones. If the create fails, the old items stay. */
export async function replaceItems(actor: ItemHolder, create: () => Promise<unknown>) {
  const stale = [staleItemsOf(actor)];
  await create();
  await deleteStaleItems(stale);
}
