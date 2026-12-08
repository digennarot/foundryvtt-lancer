// Pure pilot-advancement limits, kept free of Foundry imports so they run under `node --test`.

export type PilotSpend = {
  level: number;
  hase: number; // hull + agi + sys + eng
  skillRanks: number;
  talentRanks: number;
  licenseRanks: number;
  coreBonuses: number;
};

/**
 * Core rules: LL0 has 4 triggers at +2, 3 talents at rank I and 2 mech skill points;
 * each LL adds 1 trigger rank, 1 talent rank, 1 mech skill point and 1 license rank;
 * a core bonus every 3 LL.
 * @returns the categories spent over budget, as "<name> <spent>/<allowed>"
 */
export function pilotBudgetOverruns(p: PilotSpend): string[] {
  const limits: [string, number, number][] = [
    ["Mech skills", p.hase, 2 + p.level],
    ["Triggers", p.skillRanks, 4 + p.level],
    ["Talents", p.talentRanks, 3 + p.level],
    ["Licenses", p.licenseRanks, p.level],
    ["Core bonuses", p.coreBonuses, Math.floor(p.level / 3)],
  ];
  return limits.filter(([, spent, max]) => spent > max).map(([name, spent, max]) => `${name} ${spent}/${max}`);
}
