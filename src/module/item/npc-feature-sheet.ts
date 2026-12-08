import { EntryType, NpcFeatureType } from "../enums";
import type { SystemTemplates } from "../system-template";
import { LancerItemSheetV2 } from "./item-sheet";
import * as defaults from "../util/unpacking/defaults";
import { Damage } from "../models/bits/damage";

/**
 * Extend the generic Lancer item sheet
 * @extends {LancerItemSheetV2}
 */
export class LancerNPCFeatureSheet extends LancerItemSheetV2<EntryType.NPC_FEATURE> {
  async _onRender(context: any, options: any) {
    await super._onRender(context, options);

    // Everything below here is only needed if the sheet is editable
    if (!this.isEditable) return;

    // Watch for damage append. Can't use a gen-control for this one because it needs to
    // insert into 3 different arrays.
    this.element.querySelectorAll(".npc-damage-append").forEach(el =>
      el.addEventListener("click", () => {
        if (!this.item.is_npc_feature() || this.item.system.type !== NpcFeatureType.Weapon) return;
        const damages = (this.item.system as unknown as SystemTemplates.NPC.WeaponData).damage;
        damages[0].push(new Damage(defaults.DAMAGE()));
        damages[1].push(new Damage(defaults.DAMAGE()));
        damages[2].push(new Damage(defaults.DAMAGE()));
        this.item.update({ "system.damage": damages });
      })
    );
  }
}
