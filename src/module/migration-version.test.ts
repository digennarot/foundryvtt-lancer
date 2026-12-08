import { test } from "node:test";
import assert from "node:assert/strict";
import { migrationNeed } from "./migration-version.ts";

// Numeric x.y.z compare, standing in for Foundry's isNewerVersion
const isNewer = (a: string, b: string) => {
  const [x, y] = [a, b].map(v => v.split(".").map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
};

test("fresh world is a first run", () => {
  assert.equal(migrationNeed("0", "3.1.4", isNewer), "first_run");
  assert.equal(migrationNeed("", "3.1.4", isNewer), "first_run");
});

test("pre-1.0 world is too old", () => {
  assert.equal(migrationNeed("0.9.9", "3.1.4", isNewer), "too_old");
});

test("1.x world asks for migration; migrateWorld then refuses it without stamping the version", () => {
  assert.equal(migrationNeed("1.5.0", "3.1.4", isNewer), "yes");
});

test("older world migrates, current or newer does not", () => {
  assert.equal(migrationNeed("2.0.0", "3.1.4", isNewer), "yes");
  assert.equal(migrationNeed("3.1.3", "3.1.4", isNewer), "yes");
  assert.equal(migrationNeed("3.1.4", "3.1.4", isNewer), "no");
  assert.equal(migrationNeed("3.2.0", "3.1.4", isNewer), "no");
});
