// Pure migration gate, kept free of Foundry imports so it runs under `node --test`.

export type MigrationNeed = "first_run" | "yes" | "no" | "too_old";

/**
 * Decides whether a world saved at `saved` needs migrating to `current`.
 * @param isNewer `(a, b) => a is newer than b`; Foundry's `isNewerVersion` in the game
 */
export function migrationNeed(
  saved: string,
  current: string,
  isNewer: (a: string, b: string) => boolean
): MigrationNeed {
  // "0" (the setting's default) or empty: a fresh world
  if (saved === "0" || !saved) return "first_run";
  // Before the rolling migration system existed
  if (isNewer("1.0.0", saved)) return "too_old";
  return isNewer(current, saved) ? "yes" : "no";
}
