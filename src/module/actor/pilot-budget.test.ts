import { test } from "node:test";
import assert from "node:assert/strict";
import { pilotBudgetOverruns } from "./pilot-budget.ts";

const ll0 = { level: 0, hase: 2, skillRanks: 4, talentRanks: 3, licenseRanks: 0, coreBonuses: 0 };

test("a legal LL0 and LL3 pilot is within budget", () => {
  assert.deepEqual(pilotBudgetOverruns(ll0), []);
  assert.deepEqual(
    pilotBudgetOverruns({ level: 3, hase: 5, skillRanks: 7, talentRanks: 6, licenseRanks: 3, coreBonuses: 1 }),
    []
  );
});

test("overspending is reported per category", () => {
  assert.deepEqual(pilotBudgetOverruns({ ...ll0, hase: 3, coreBonuses: 1 }), ["Mech skills 3/2", "Core bonuses 1/0"]);
  assert.deepEqual(pilotBudgetOverruns({ ...ll0, talentRanks: 4, licenseRanks: 1 }), ["Talents 4/3", "Licenses 1/0"]);
});
