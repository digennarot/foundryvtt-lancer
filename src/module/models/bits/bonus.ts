import {
  type DamageType,
  type DamageTypeChecklist,
  makeWeaponSizeChecklist,
  makeWeaponTypeChecklist,
  type RangeTypeChecklist,
  type WeaponSizeChecklist,
  type WeaponTypeChecklist,
} from "../../enums";
import { BONUS } from "../../util/unpacking/defaults";
import type { PackedBonusData } from "../../util/unpacking/packed-types";
import {
  DamageTypeChecklistField,
  RangeTypeChecklistField,
  WeaponSizeChecklistField,
  WeaponTypeChecklistField,
} from "../shared";
import { Damage } from "./damage";
import { Range } from "./range";

import fields = foundry.data.fields;

const defineBonusFieldSchema = () => {
  return {
    lid: new fields.StringField({ nullable: false, initial: "" }), // Don't really want an LID field here
    val: new fields.StringField({ nullable: false, initial: "" }),
    overwrite: new fields.BooleanField(),
    replace: new fields.BooleanField(),
    damage_types: new DamageTypeChecklistField(),
    range_types: new RangeTypeChecklistField(),
    weapon_types: new WeaponTypeChecklistField(),
    weapon_sizes: new WeaponSizeChecklistField(),
  };
};

type BonusFieldSchema = ReturnType<typeof defineBonusFieldSchema>;

export type BonusData = fields.SchemaField.InitializedData<BonusFieldSchema>;

export class BonusField<
  Options extends fields.SchemaField.Options<BonusFieldSchema> = fields.SchemaField.DefaultOptions,
> extends fields.SchemaField<BonusFieldSchema, Options> {
  constructor(options?: Options) {
    super(defineBonusFieldSchema(), options);
  }
}

// Just a more convenient constructor
export function generateBonus(
  lid: string,
  val: string | number,
  replace: boolean = false,
  overwrite: boolean = false
): BonusData {
  return {
    ...BONUS(),
    lid,
    val: "" + val,
    replace,
    overwrite,
  };
}

// Converts an lcp bonus into our expected format
export function unpackBonus(data: PackedBonusData): BonusData {
  return {
    lid: data.id,
    val: data.val?.toString() ?? "",
    // An empty list makes an all-true checklist: what the old `null` was cleaned to anyway.
    // Packed damage types may be lowercase; capitalize them as unpackDamage does, or they would match nothing.
    damage_types: Damage.MakeChecklist((data.damage_types ?? []).map(t => t.capitalize() as DamageType)),
    range_types: Range.MakeChecklist(data.range_types ?? []),
    weapon_sizes: makeWeaponSizeChecklist(data.weapon_sizes ?? []),
    weapon_types: makeWeaponTypeChecklist(data.weapon_types ?? []),
    overwrite: data.overwrite ?? false,
    replace: data.replace ?? false,
  };
}
