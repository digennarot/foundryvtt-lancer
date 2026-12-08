import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDamage, type DamageAmounts, type DamageTarget } from "./damage-math.ts";

const dmg = (d: Partial<DamageAmounts>): DamageAmounts => ({
  Kinetic: 0,
  Energy: 0,
  Explosive: 0,
  Variable: 0,
  Burn: 0,
  Heat: 0,
  ...d,
});
const mech = (t: Partial<DamageTarget> = {}): DamageTarget => ({
  armor: 0,
  resistances: {},
  exposed: false,
  shredded: false,
  hasHeatcap: true,
  overshield: 0,
  ...t,
});

test("armor reduces damage", () => {
  assert.equal(computeDamage(dmg({ Kinetic: 5 }), mech({ armor: 2 }), {}).totalDamage, 3);
});

test("armor is spent on non-resisted damage first", () => {
  // 4 kinetic (resisted) + 4 energy, armor 2: energy 4-2=2, kinetic ceil(4/2)=2
  const r = computeDamage(dmg({ Kinetic: 4, Energy: 4 }), mech({ armor: 2, resistances: { kinetic: true } }), {});
  assert.deepEqual([r.damage.Energy, r.damage.Kinetic], [2, 2]);
});

test("AP, paracausal and shredded ignore armor", () => {
  const t = mech({ armor: 3, resistances: { kinetic: true } });
  assert.equal(computeDamage(dmg({ Kinetic: 5 }), t, { ap: true }).totalDamage, 3); // no armor, still resisted
  assert.equal(computeDamage(dmg({ Kinetic: 5 }), t, { paracausal: true }).totalDamage, 5);
  assert.equal(computeDamage(dmg({ Kinetic: 5 }), { ...t, shredded: true }, {}).totalDamage, 5);
});

test("exposed doubles armored damage only, before armor", () => {
  const r = computeDamage(dmg({ Kinetic: 3, Burn: 2 }), mech({ armor: 1, exposed: true }), {});
  assert.deepEqual([r.damage.Kinetic, r.damage.Burn, r.totalDamage], [5, 2, 7]);
});

test("overshield absorbs first", () => {
  const r = computeDamage(dmg({ Kinetic: 5 }), mech({ overshield: 3 }), {});
  assert.deepEqual([r.overshieldUsed, r.totalDamage], [3, 2]);
});

test("heat becomes energy on targets without a heat cap", () => {
  const r = computeDamage(dmg({ Heat: 4 }), mech({ hasHeatcap: false }), {});
  assert.deepEqual([r.damage.Heat, r.damage.Energy, r.totalDamage], [0, 4, 4]);
});

test("half multiple resists everything, double multiple doubles everything", () => {
  assert.equal(computeDamage(dmg({ Kinetic: 5, Burn: 3 }), mech(), { multiple: 0.5 }).totalDamage, 3 + 2);
  assert.equal(computeDamage(dmg({ Kinetic: 5, Heat: 1 }), mech(), { multiple: 2 }).damage.Heat, 2);
});
