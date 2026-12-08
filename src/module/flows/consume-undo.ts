// Pure undo math for the "Undo consumption" chat button, kept free of Foundry imports so it runs under `node --test`.

/** What a flow spent on one document: `changes` are old values to restore, `deltas` are added to the current value. */
export interface ConsumeUndo {
  uuid: string;
  changes?: Record<string, unknown>;
  deltas?: Record<string, number>;
}

/**
 * Builds the update that reverts `undo`. Deltas apply to the current value (read with `get`), so changes made
 * after the action survive; results never go below 0, and a refund on `x.value` never passes `x.max`.
 */
export function undoUpdate(undo: ConsumeUndo, get: (path: string) => unknown): Record<string, unknown> {
  const update: Record<string, unknown> = { ...undo.changes };
  for (const [path, delta] of Object.entries(undo.deltas ?? {})) {
    let next = Math.max(0, Number(get(path) ?? 0) + delta);
    const max = path.endsWith(".value") ? get(path.replace(/\.value$/, ".max")) : undefined;
    if (delta > 0 && typeof max === "number") next = Math.min(next, max);
    update[path] = next;
  }
  return update;
}
