import { OrgType } from "../../enums";
import type { BaseData } from "../../base-data";
import { LancerDataModel } from "../shared";
import { template_universal_item } from "./shared";

import fields = foundry.data.fields;

const defineOrganizationModelSchema = () => {
  return {
    description: new fields.HTMLField(),
    actions: new fields.StringField({ initial: "" }),
    efficiency: new fields.NumberField({ integer: true, initial: 0, minimum: 0, maximum: 6 }),
    influence: new fields.NumberField({ integer: true, initial: 0, minimum: 0, maximum: 6 }),
    purpose: new fields.StringField({ initial: OrgType.Military }),
    ...template_universal_item(),
  };
};

type OrganizationModelSchema = ReturnType<typeof defineOrganizationModelSchema>;

export class OrganizationModel extends LancerDataModel<
  OrganizationModelSchema,
  Item.Implementation,
  BaseData.Organization
> {
  static DEFAULT_ICON = "systems/lancer/assets/icons/encounter.svg";
  static defineSchema() {
    return defineOrganizationModelSchema();
  }
}
