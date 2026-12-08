import { EntryType } from "../enums";
import { fromLidMany } from "../helpers/from-lid";
import { LancerItemSheetV2 } from "./item-sheet";

/**
 * Extend the generic Lancer item sheet
 * @extends {LancerItemSheetV2}
 */
export class LancerFrameSheet extends LancerItemSheetV2<EntryType.FRAME> {
  static DEFAULT_OPTIONS = {
    position: { width: 700, height: 750 },
  };

  // Handle the "delete" option of the mounts
  async _onChangeMount(event: Event) {
    const elt = event.currentTarget as HTMLSelectElement;
    if (elt.value !== "delete") return;
    // If delete, then circumvent normal form submit to delete the mount
    event.stopPropagation();
    const mounts = [...(this.item.system as any).mounts];
    mounts.splice(Number(elt.getAttribute("index")), 1);
    this.item.update({ "system.mounts": mounts });
  }

  async _onRender(context: any, options: any) {
    await super._onRender(context, options);
    // Everything below here is only needed if the sheet is editable
    if (!this.isEditable) return;
    // Watch for select delete on mount
    this.element
      .querySelectorAll(".mount-selector")
      .forEach(el => el.addEventListener("change", e => this._onChangeMount(e)));
  }

  async _prepareContext(options: any) {
    const data = await super._prepareContext(options);
    (data as any).coreDeployables = await fromLidMany(data.system.core_system.deployables);
    return data;
  }
}
