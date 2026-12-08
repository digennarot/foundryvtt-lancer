import type { PackedCounterData } from "../../util/unpacking/packed-types";
import { LIDField } from "../shared";

import fields = foundry.data.fields;

export type CounterData = fields.SchemaField.InitializedData<CounterFieldSchema>;

const defineCounterFieldSchema = () => {
  return {
    lid: new LIDField(),
    name: new fields.StringField({ initial: "" }),
    min: new fields.NumberField({ integer: true, nullable: false, initial: 0 }),
    max: new fields.NumberField({ integer: true, nullable: true, initial: 6 }),
    default_value: new fields.NumberField({ integer: true, nullable: false, initial: 0 }),
    value: new fields.NumberField({ integer: true, nullable: false, initial: 0 }),
  };
};

type CounterFieldSchema = ReturnType<typeof defineCounterFieldSchema>;

// A single <type, value> pairing for damage. mimics RegCounterData
export class CounterField<
  Options extends fields.SchemaField.Options<CounterFieldSchema> = fields.SchemaField.DefaultOptions,
> extends fields.SchemaField<CounterFieldSchema, Options> {
  constructor(options?: Options) {
    super(defineCounterFieldSchema(), options);
  }

  // Fields have no static migrateData (only data models do), so the old `val` key is migrated here
  protected override _migrate(value: any, options: any, _state: any) {
    if (value && typeof value === "object") value.value ??= value.val;
    return super._migrate(value, options, _state);
  }

  static bound_val(value: CounterData, sub_val: number) {
    sub_val = Math.round(sub_val);
    sub_val = Math.max(sub_val, value.min);
    if (value.max !== null) sub_val = Math.min(sub_val, value.max);
    return sub_val;
  }

  /** @inheritdoc */
  clean(value: fields.SchemaField.AssignmentData<CounterFieldSchema>, options: any) {
    // Move our values back in bounds. A partial update may carry no min/max: clamping it would give NaN.
    const cleaned = super.clean(value, options);
    const data = cleaned as CounterData | null | undefined;
    if (data && typeof data.min === "number") {
      data.value = CounterField.bound_val(data, data.value ?? 0);
      data.default_value = CounterField.bound_val(data, data.default_value ?? 0);
    }
    return cleaned;
  }

  /** @override */
  _validateType(value: CounterData) {
    if (value.max != null && value.min != null && value.max < value.min) throw new Error("max must be > min");
  }
}

// Converts an lcp counter entry into our expected format
export function unpackCounter(data: PackedCounterData): CounterData {
  let default_value = data.default_value ?? data.min ?? 0;
  return {
    default_value,
    value: default_value,
    lid: data.id,
    max: data.max ?? 6,
    min: data.min ?? 0,
    name: data.name,
  };
}
