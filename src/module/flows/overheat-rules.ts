// Pure overheat-table rules, kept free of Foundry imports so they run under `node --test`.

/**
 * Whether an overheat result leaves the mech Exposed (core rules, Overheating table).
 * 1-stress NPCs are always Exposed and are handled in noStressRemaining.
 * @param result lowest d6 of the check; undefined when nothing was rolled
 * @param remStress stress left after taking this stress damage
 * @param multipleOnes the roll had more than one 1 (Irreversible Meltdown)
 */
export function overheatExposes(result: number | undefined, remStress: number, multipleOnes: boolean): boolean {
  if (result === undefined || multipleOnes) return false;
  // 2-4 Power Plant Destabilized; 1 with 3+ stress left is a Meltdown that only Exposes.
  // With 2 left Exposed hinges on the Engineering check, which the player resolves.
  return (result >= 2 && result <= 4) || (result === 1 && remStress >= 3);
}
