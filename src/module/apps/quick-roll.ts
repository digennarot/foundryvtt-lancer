import type { AccDiffHudData } from "./acc_diff";
import { openSlidingHud } from "./slidinghud";

export type QuickRoll = { accuracy: number; difficulty: number; consumeLockOn: boolean; skipHud: boolean };

// shortcut: module-global handoff from a sheet click to the next HUD step; another flow started in between
// would consume it. Upgrade by threading these options through begin*Flow if that ever matters.
let pending: QuickRoll | null = null;

export function setQuickRoll(q: QuickRoll | null) {
  pending = q;
}

/** Applies the sheet's quick-roll presets, then opens the acc/diff HUD unless told to skip it. */
export async function quickRollHud(key: "attack" | "hase", data: AccDiffHudData): Promise<AccDiffHudData> {
  const q = pending;
  pending = null;
  if (q) {
    data.base.accuracy += q.accuracy;
    data.base.difficulty += q.difficulty;
    for (const t of data.targets) t.consumeLockOn = q.consumeLockOn;
    if (q.skipHud) return data;
  }
  return openSlidingHud(key, data);
}
