import { EntryType } from "../enums";
import { fromLid } from "../helpers/from-lid";
import { LancerItemSheetV2 } from "./item-sheet";
import type { LancerNPC_CLASS, LancerNPC_TEMPLATE } from "./lancer-item";

/**
 * Extend the generic Lancer item sheet
 * @extends {LancerItemSheetV2}
 */
export class LancerNPCClassSheet extends LancerItemSheetV2<EntryType.NPC_CLASS | EntryType.NPC_TEMPLATE> {
  static DEFAULT_OPTIONS = {
    position: { width: 900, height: 750 },
  };

  async _prepareContext(options: any) {
    const data = await super._prepareContext(options);

    // Want to resolve all of our lids
    const item = this.item as LancerNPC_CLASS | LancerNPC_TEMPLATE;
    (data as any).base_features = await Promise.all(Array.from(item.system.base_features).map(lid => fromLid(lid)));
    (data as any).optional_features = await Promise.all(
      Array.from(item.system.optional_features).map(lid => fromLid(lid))
    );

    return data;
  }
}
