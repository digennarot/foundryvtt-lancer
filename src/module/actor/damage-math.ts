// Pure damage math, kept free of Foundry imports so it runs under `node --test`.

export type DamageAmounts = {
  Kinetic: number;
  Energy: number;
  Explosive: number;
  Variable: number;
  Burn: number;
  Heat: number;
};

export type DamageTarget = {
  armor: number;
  /** Keyed by lowercase damage type, e.g. "kinetic" */
  resistances: Record<string, boolean>;
  exposed: boolean;
  shredded: boolean;
  hasHeatcap: boolean;
  overshield: number;
};

export type DamageOptions = { multiple?: number; ap?: boolean; paracausal?: boolean };

const ARMORED = ["Kinetic", "Energy", "Explosive", "Variable"] as const;
const AP_TYPES = ["Burn", "Heat"] as const;

/**
 * Applies multipliers, exposed, armor, resistance and overshield to incoming damage.
 * @returns the final per-type damage, HP damage left after overshield, and overshield spent
 */
export function computeDamage(
  incoming: DamageAmounts,
  target: DamageTarget,
  { multiple = 1, ap = false, paracausal = false }: DamageOptions
): { damage: DamageAmounts; totalDamage: number; overshieldUsed: number } {
  const damage = { ...incoming };
  // Ensure the multiple is valid, default to 1x
  if (![0.5, 1, 2].includes(multiple)) multiple = 1;
  const resistAll = multiple === 0.5;

  // Entities without Heat Caps take Energy Damage instead
  if (!target.hasHeatcap) {
    damage.Energy += damage.Heat;
    damage.Heat = 0;
  }

  // Step 0: 2x multiplier doubles everything
  if (multiple === 2) {
    for (const d of Object.keys(damage) as (keyof DamageAmounts)[]) damage[d] *= 2;
  }

  // Step 1: Exposed doubles non-burn, non-heat damage
  if (target.exposed) {
    for (const d of ARMORED) damage[d] *= 2;
  }

  // Step 2: armor, Step 3: resistance. Armor favors the defender: it is spent on non-resisted damage first.
  if (!paracausal && !target.shredded) {
    const resisted = (t: string) => resistAll || !!target.resistances[t.toLowerCase()];
    const resistArmorDamage = ARMORED.filter(resisted);
    const normalArmorDamage = ARMORED.filter(t => !resisted(t));
    let armor = ap ? 0 : target.armor;

    for (const t of normalArmorDamage) {
      const leftoverArmor = Math.max(armor - damage[t], 0);
      damage[t] = Math.max(damage[t] - armor, 0);
      armor = leftoverArmor;
    }
    for (const t of resistArmorDamage) {
      const leftoverArmor = Math.max(armor - damage[t], 0);
      damage[t] = Math.ceil(Math.max(damage[t] - armor, 0) / 2);
      armor = leftoverArmor;
    }
    // Resist Burn & Heat, unaffected by Armor
    for (const t of AP_TYPES.filter(resisted)) damage[t] = Math.ceil(damage[t] / 2);
  }

  let totalDamage = Math.ceil(damage.Kinetic + damage.Energy + damage.Explosive + damage.Variable) + damage.Burn;
  const overshieldUsed = Math.min(target.overshield, totalDamage);
  totalDamage -= overshieldUsed;
  return { damage, totalDamage, overshieldUsed };
}
