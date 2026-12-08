import { EntryType } from "../enums";
import { handleDocDropping } from "../helpers/dragdrop";
import { handleContextMenus } from "../helpers/item";
import { get_pack_id } from "../util/doc";
import { LancerItemSheetV2 } from "./item-sheet";
import { LancerItem } from "./lancer-item";

/**
 * Extend the generic Lancer item sheet
 * @extends {LancerItemSheetV2}
 */
export class LancerLicenseSheet extends LancerItemSheetV2<EntryType.LICENSE> {
  static DEFAULT_OPTIONS = {
    position: { width: 700, height: 750 },
  };

  async _prepareContext(options: any) {
    let data = await super._prepareContext(options);

    // Build an unlocks array
    let unlocks: LancerItem[][] = [[]];

    // Find the assoc frame
    for (let et of [EntryType.FRAME, EntryType.MECH_SYSTEM, EntryType.MECH_WEAPON, EntryType.WEAPON_MOD]) {
      let pack = game.packs.get(get_pack_id(et));
      if (pack) {
        let index = await pack.getIndex();
        let key = this.item.system.key;
        for (let [id, indexData] of index.entries()) {
          // system.license is indexed via CONFIG.Item.compendiumIndexFields
          let itemLicense = (indexData as { system?: { license?: string } }).system?.license;
          if (itemLicense !== key) continue;

          let doc = (await pack.getDocument(id)) as unknown as LancerItem;
          let rank = doc.system.license_level as number;
          while (unlocks.length <= rank) {
            unlocks.push([]);
          }
          // Don't add duplicates
          if (unlocks[rank].some(i => i.id === doc.id)) continue;
          unlocks[rank].push(doc as LancerItem);
        }
      }
    }
    // Sort the items in the unlocks. Frames first, then alphabetical by name.
    for (let i = 0; i < unlocks.length; i++) {
      unlocks[i].sort((a, b) => {
        if (a.is_frame() && !b.is_frame()) return -1;
        if (!a.is_frame() && b.is_frame()) return 1;
        return a.name!.localeCompare(b.name!);
      });
    }

    // Put the unlocks array in. Don't bother meddling the type
    (data as any)["unlocks"] = unlocks;

    // Pass it along
    return data;
  }

  /**
   * @override
   */
  _activateContextListeners(root: HTMLElement) {
    // Enable custom context menu triggers with only the "view" option.
    handleContextMenus(root, this.item, true);
  }

  async _onRender(context: any, options: any) {
    await super._onRender(context, options);

    // If an item is dropped on it, set its license & manufacturer to match the license
    handleDocDropping([this.element.querySelector<HTMLElement>(".window-content")!], (doc, dest, evt) => {
      if (doc.type == "Item") {
        doc.document.update({
          system: {
            license: this.item.system.key,
            manufacturer: this.item.system.manufacturer,
          },
        });
      }
    });
  }
}
