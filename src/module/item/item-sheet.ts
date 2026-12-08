import type { LancerItemSheetData } from "../interfaces";
import { LANCER } from "../config";
import type { LancerItem, LancerItemType } from "./lancer-item";
import { handleGenControls, handlePopoutTextEditor } from "../helpers/commons";
import { handleCounterInteraction, handleInputPlusMinusButtons } from "../helpers/item";
import {
  handleRefDragging,
  handleRefSlotDropping,
  handleDocListDropping,
  click_evt_open_ref,
  handleUsesInteraction,
  handleLIDListDropping,
} from "../helpers/refs";
import { handleContextMenus } from "../helpers/item";
import { applyCollapseListeners, CollapseHandler, initializeCollapses } from "../helpers/collapse";
import { ActionEditDialog } from "../apps/action-editor";
import { findLicenseFor, get_pack_id } from "../util/doc";
import { lookupOwnedDeployables } from "../util/lid";
import { EntryType, StatusConditionType } from "../enums";
import type { LancerDEPLOYABLE } from "../actor/lancer-actor";
import { BonusEditDialog } from "../apps/bonus-editor";
import { OrgType } from "../enums";
import { handleTagEditButtons } from "../helpers/tags";

const lp = LANCER.log_prefix;

/**
 * Extend the basic ItemSheet with some very simple modifications
 * @extends {ItemSheet}
 */
export class LancerItemSheet<T extends LancerItemType> extends foundry.appv1.sheets.ItemSheet<ItemSheet.Options> {
  constructor(document: LancerItem, options: Partial<ItemSheet.Options>) {
    super(document, options);
    if (this.item.is_mech_weapon()) {
      // TODO Figure out if this even does anything
      this.options.initial = `profile${this.item.system.selected_profile_index}`;
    }
  }

  // Tracks collapse state between renders
  protected collapse_handler = new CollapseHandler();

  /**
   * @override
   * Extend and override the default options used by the Item Sheet
   */
  static get defaultOptions(): ItemSheet.Options {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["lancer", "sheet", "item"],
      width: 700,
      height: 700,
      tabs: [
        {
          navSelector: ".lancer-tabs",
          contentSelector: ".sheet-body",
          initial: "description",
        },
      ],
    });
  }

  /** @override */
  get template() {
    const path = `systems/${game.system.id}/templates/item`;
    return `${path}/${this.item.type}.hbs`;
  }

  /* -------------------------------------------- */

  /**
   * Private helper that applies context menus according to the editability of the sheet.
   * @param html {JQuery}    The prepared HTML object ready to be rendered into the DOM
   * @param data_getter      Reference to a function which can provide the sheet data
   * @param commit_func      Reference to a function which can commit/save data back to the document
   */
  _activateContextListeners(root: HTMLElement) {
    // Enable custom context menu triggers. If the sheet is not editable, show only the "view" option.
    handleContextMenus(root, this.item, !this.options.editable);
    // Enable tag edit buttons
    handleTagEditButtons(root, this.item);
  }

  /**
   * @override
   * Activate event listeners using the prepared sheet HTML
   * @param html {JQuery}   The prepared HTML object ready to be rendered into the DOM
   */
  activateListeners(html: JQuery) {
    super.activateListeners(html);
    // Helpers take a plain element; the inner HTML is already inside .window-content when this runs
    const root = this.element[0].querySelector<HTMLElement>(".window-content")!;
    this._activateContextListeners(root);
    activateItemSheetListeners(root, this.item, !!this.options.editable);
  }

  /* -------------------------------------------- */

  /**
   * Implement the _updateObject method as required by the parent class spec
   * This defines how to update the subject of the form when the form is submitted
   * @private
   */
  async _updateObject(_event: Event | JQuery.Event, formData: any): Promise<any> {
    // Simple writeback
    await this.item.update(formData);
  }

  /**
   * Prepare data for rendering the frame sheet
   * The prepared data object contains both the actor data as well as additional sheet options
   */
  async getData(): Promise<LancerItemSheetData<T>> {
    const data = super.getData() as LancerItemSheetData<T>; // Not fully populated yet!
    return addItemSheetData(data, this.item);
  }
}

/** Listeners shared by the AppV1 and AppV2 item sheets. Context menus are wired separately by each sheet. */
function activateItemSheetListeners(root: HTMLElement, item: LancerItem, editable: boolean) {
  // Enable collapse triggers.
  initializeCollapses(root);
  applyCollapseListeners(root);

  // Make refs clickable
  root.querySelectorAll(".ref.set.click-open").forEach(el => el.addEventListener("click", click_evt_open_ref));

  // Enable ref dragging
  handleRefDragging(root);

  // Everything below here is only needed if the sheet is editable
  if (!editable) return;

  // Make +/- buttons work
  handleInputPlusMinusButtons(root, item);

  // Make counter pips work
  handleCounterInteraction(root, item);

  // Enable hex use triggers.
  handleUsesInteraction(root, item);

  // Allow dragging items into lists
  handleDocListDropping(root, item);
  handleLIDListDropping(root, item);

  // Allow set things by drop. Mostly we use this for manufacturer/license dragging
  handleRefSlotDropping(root, item, null); // Don't restrict what can be dropped past type, and don't take ownership or whatever

  // Enable our subform editors editors
  BonusEditDialog.handle(root, ".editable.bonus", item);
  ActionEditDialog.handle(root, ".action-editor", item);

  // Enable popout editors
  handlePopoutTextEditor(root, item);

  // Enable general controls, so items can be deleted and such
  handleGenControls(root, item);
}

/** Adds the Lancer-specific keys (system alias, deployables, license…) to a sheet's template data. */
async function addItemSheetData<D extends Record<string, any>>(data: D, item: LancerItem): Promise<D & Record<string, any>> {
  const out = data as any;
  out.system = item.system; // Set our alias
  out.collapse = {};

  // Populate deployables depending on our context
  out.deployables = {};
  if (!item.pack && item.actor) {
    // Use those owned in the world
    out.deployables = lookupOwnedDeployables(item.actor);
  } else {
    // Use compendium. This is probably overkill but, who well
    let deps =
      (await game.packs.get(get_pack_id(EntryType.DEPLOYABLE))?.getDocuments({ type: EntryType.DEPLOYABLE })) ?? [];
    for (let d of deps as LancerDEPLOYABLE[]) {
      out.deployables[d.system.lid] = d;
    }
  }

  // Additionally we would like to find a matching license. Re-use ctx, try both a world and global reg, actor as well if it exists
  const actor = item.actor;
  out.license = actor?.is_pilot() || actor?.is_mech() ? await findLicenseFor(item, actor) : await findLicenseFor(item);

  if (item.is_organization()) {
    out.org_types = OrgType;
  }

  if (item.is_status()) {
    out.status_types = StatusConditionType;
    if (!out.system.lid) {
      out.system.lid = `status-${item.id}`;
    }
  }

  console.log(`${lp} Rendering with following item ctx: `, out);
  return out;
}

const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * AppV2 version of {@link LancerItemSheet}. Uses the same templates (one per item type) as a single part.
 */
export class LancerItemSheetV2<T extends LancerItemType> extends HandlebarsApplicationMixin(
  foundry.applications.sheets.ItemSheetV2
) {
  static DEFAULT_OPTIONS: any = {
    classes: ["lancer", "sheet", "item"],
    position: { width: 700, height: 700 },
    window: { resizable: true },
    form: { submitOnChange: true },
  };

  // @ts-expect-error fvtt-types types the accessor as the core Item
  declare item: LancerItem;

  _configureRenderParts(_options: any) {
    return {
      sheet: { template: `systems/${game.system.id}/templates/item/${this.item.type}.hbs`, templates: [], scrollable: [""] },
    };
  }

  async _prepareContext(options: any): Promise<any> {
    const context: any = await super._prepareContext(options);
    context.item = this.item;
    context.data = this.item; // Some helpers read root.data.system
    return addItemSheetData(context, this.item);
  }

  /** See {@link LancerItemSheet._activateContextListeners} */
  _activateContextListeners(root: HTMLElement) {
    handleContextMenus(root, this.item, !this.isEditable);
    handleTagEditButtons(root, this.item);
  }

  async _onRender(context: any, options: any) {
    await super._onRender(context, options);
    const root = this.element.querySelector<HTMLElement>(".window-content")!;
    this._activateContextListeners(root);
    activateItemSheetListeners(root, this.item, this.isEditable);
  }
}
