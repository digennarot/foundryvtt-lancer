import type { DeepPartial } from "fvtt-types/utils";
import { LANCER, friendly_entrytype_name } from "../config";
import { EntryType, NpcFeatureType } from "../enums";
import type { SourceData } from "../source-template";
import { Flow, type FlowState, type Step } from "./flow";
import { type ConsumeUndo, LancerFlowState } from "./interfaces";
import { undoUpdate } from "./consume-undo";

export function registerItemUtilSteps(flowSteps: Map<string, Step<any, any> | Flow<any>>) {
  flowSteps.set("checkItemDestroyed", checkItemDestroyed);
  flowSteps.set("checkItemLimited", checkItemLimited);
  flowSteps.set("checkItemCharged", checkItemCharged);
  flowSteps.set("applySelfHeat", applySelfHeat);
  flowSteps.set("updateItemAfterAction", updateItemAfterAction);
}

export async function checkItemDestroyed(
  state: FlowState<LancerFlowState.WeaponRollData | LancerFlowState.TechAttackRollData | LancerFlowState.ActionUseData>
): Promise<boolean> {
  // If this automation option is not enabled, skip the check (same gate as updateItemAfterAction).
  if (!game.settings.get(game.system.id, LANCER.setting_automation).limited_loading) return true;
  if (!state.item) return true; // This flow is actor-based, so there is no item to be destroyed.
  if (
    state.item.is_frame() ||
    state.item.is_pilot_weapon() ||
    state.item.is_pilot_gear() ||
    state.item.is_pilot_armor() ||
    state.item.is_talent() ||
    state.item.is_reserve()
  ) {
    return true; // These items can't be destroyed
  }
  if (
    !state.item.is_mech_weapon() &&
    !state.item.is_mech_system() &&
    !state.item.is_weapon_mod() &&
    !state.item.is_npc_feature()
  ) {
    return false;
  }
  if (state.item.system.destroyed) {
    if (
      state.item.is_mech_system() ||
      (state.item.is_npc_feature() && state.item.system.type !== NpcFeatureType.Weapon)
    ) {
      ui.notifications!.warn(`System ${state.item.name} has no remaining uses!`);
    } else {
      ui.notifications!.warn(`Weapon ${state.item.name} has no remaining uses!`);
    }
    return false;
  }
  return true;
}

export async function checkItemLimited(
  state: FlowState<
    | LancerFlowState.WeaponRollData
    | LancerFlowState.TechAttackRollData
    | LancerFlowState.ActionUseData
    | LancerFlowState.SystemUseData
  >
): Promise<boolean> {
  if (!state.data) throw new TypeError(`Flow state missing!`);
  // If this automation option is not enabled, skip the check (same gate as updateItemAfterAction).
  if (!game.settings.get(game.system.id, LANCER.setting_automation).limited_loading) return true;
  if (!state.item) return true; // This flow is actor-based, so there is no item to be destroyed.
  if (state.item.is_talent()) {
    return true; // These items don't support limited uses
  }
  if (
    !state.item.is_mech_weapon() &&
    !state.item.is_mech_system() &&
    !state.item.is_frame() &&
    !state.item.is_weapon_mod() &&
    !state.item.is_pilot_weapon() &&
    !state.item.is_pilot_gear() &&
    !state.item.is_pilot_armor() &&
    !state.item.is_reserve() &&
    !state.item.is_npc_feature()
  ) {
    return false;
  }
  // No frame core system tracks limited uses
  if (state.item.is_frame()) return true;
  let cost = 1;
  // @ts-expect-error Yes, state.data.action might not exist, that's why we're checking
  if (state.data.action) cost = state.data.action.cost ?? 1;
  state.data.cost = cost;
  if (state.item.isLimited() && state.item.system.uses.value < cost) {
    let iType = friendly_entrytype_name(state.item.type as EntryType);
    ui.notifications!.warn(`${iType} ${state.item.name} has no remaining uses!`);
    return false;
  }
  if (state.item.is_reserve() && state.item.system.consumable) {
    const result = !state.item.system.used; // Reserve items have their own way of tracking limited uses
    if (!result) {
      ui.notifications!.warn(`Reserve ${state.item.name} has already been used!`);
    }
    return result;
  }
  return true;
}

export async function checkItemCharged(
  state: FlowState<LancerFlowState.WeaponRollData | LancerFlowState.TechAttackRollData | LancerFlowState.ActionUseData>
): Promise<boolean> {
  // If this automation option is not enabled, skip the check (same gate as updateItemAfterAction).
  if (!game.settings.get(game.system.id, LANCER.setting_automation).limited_loading) return true;
  if (!state.item) return true; // This flow is actor-based, so there is no item to be destroyed.
  if (!state.item.is_npc_feature()) return true; // Recharge only applies to NPC features

  if (state.item.isRecharge() && !state.item.system.charged) {
    if (state.item.system.type !== NpcFeatureType.Weapon) {
      ui.notifications!.warn(`System ${state.item.name} has not recharged!`);
    } else {
      ui.notifications!.warn(`Weapon ${state.item.name} has not recharged!`);
    }
    return false;
  }
  return true;
}

export async function applySelfHeat(
  state: FlowState<
    | LancerFlowState.AttackRollData
    | LancerFlowState.WeaponRollData
    | LancerFlowState.TechAttackRollData
    | LancerFlowState.ActionUseData
    | LancerFlowState.SystemUseData
  >,
  options?: {}
): Promise<boolean> {
  if (!state.data) throw new TypeError(`Flow state missing!`);
  let self_heat = 0;

  if (state.data.self_heat) {
    const roll = await new Roll(state.data.self_heat).evaluate();
    self_heat = roll.total!;
    state.data.self_heat_result = {
      roll,
      tt: await roll.getTooltip(),
    };
  }

  if (game.settings.get(game.system.id, LANCER.setting_automation).attack_self_heat) {
    if (state.actor.is_mech() || state.actor.is_npc()) {
      // Overkill heat is applied by the damage flow
      if (self_heat) {
        state.data.consume_undo = [
          ...(state.data.consume_undo ?? []),
          { uuid: state.actor.uuid!, deltas: { "system.heat.value": -self_heat } },
        ];
      }
      await state.actor.update({
        "system.heat.value": state.actor.system.heat.value + self_heat,
      });
    }
  }

  return true;
}

export async function updateItemAfterAction(
  state: FlowState<
    | LancerFlowState.WeaponRollData
    | LancerFlowState.TechAttackRollData
    | LancerFlowState.ActionUseData
    | LancerFlowState.SystemUseData
  >,
  options?: {}
): Promise<boolean> {
  if (!state.data) throw new TypeError(`Flow state missing!`);
  const { limited_loading } = game.settings.get(game.system.id, LANCER.setting_automation);
  if (state.item && limited_loading) {
    let itemChanges: DeepPartial<SourceData.MechWeapon | SourceData.NpcFeature | SourceData.PilotWeapon> = {};
    if (state.item.isLoading()) itemChanges.loaded = false;
    if (state.item.isLimited()) {
      itemChanges.uses = { value: Math.max(state.item.system.uses.value - (state.data.cost ?? 1), 0) };
    }
    if (state.item.is_npc_feature() && state.item.isRecharge())
      (itemChanges as DeepPartial<SourceData.NpcFeature>).charged = false;
    if (state.item.is_reserve() && state.item.system.consumable) {
      (itemChanges as DeepPartial<SourceData.Reserve>).used = true;
    }
    if (Object.keys(itemChanges).length === 0) return true;
    // Remember what the consumption spent, so the chat card can undo it. Uses are a refund, so later shots survive.
    const before = state.item.toObject().system as Record<string, any>;
    const changes: Record<string, unknown> = {};
    const deltas: Record<string, number> = {};
    for (const key of Object.keys(itemChanges)) {
      if (key === "uses") deltas["system.uses.value"] = before.uses.value - itemChanges.uses!.value!;
      else changes[`system.${key}`] = before[key];
    }
    state.data.consume_undo = [...(state.data.consume_undo ?? []), { uuid: state.item.uuid!, changes, deltas }];
    await state.item.update({ system: itemChanges });
  }
  return true;
}

/**
 * Chat-card handler for "Undo consumption": restores the values a flow overwrote when it spent
 * Limited uses, Loading, Charged, self-heat or Overcharge. Only documents the user owns are restored.
 */
export async function undoConsumption(event: JQuery.ClickEvent) {
  const button = event.currentTarget as HTMLElement;
  if (button.dataset.applied) return;
  button.dataset.applied = "true";
  const messageId = button.closest<HTMLElement>(".chat-message.message")?.dataset.messageId ?? "";
  const message = game.messages?.get(messageId);
  const undo = message?.getFlag(game.system.id, "consumeUndo") as ConsumeUndo[] | undefined;
  if (!message || !undo) {
    ui.notifications?.error("No consumption to undo on this message");
    return;
  }
  // Only someone who may edit the message may refund it; otherwise a second owner could refund the same uses again
  if (!message.canUserModify(game.user!, "update")) {
    ui.notifications?.error("You cannot undo consumption from a message you cannot edit");
    return;
  }
  // Entries this user may not restore stay on the message, so an owner can still refund them later
  const remaining: ConsumeUndo[] = [];
  for (const entry of undo) {
    const doc = (await fromUuid(entry.uuid)) as {
      isOwner: boolean;
      update(c: Record<string, unknown>): Promise<unknown>;
    } | null;
    if (!doc) continue; // deleted since: nothing left to restore
    if (!doc.isOwner) {
      ui.notifications?.error("You cannot undo consumption on a document you do not own");
      remaining.push(entry);
      continue;
    }
    await doc.update(undoUpdate(entry, path => foundry.utils.getProperty(doc, path)));
  }
  if (remaining.length) {
    await message.setFlag(game.system.id, "consumeUndo", remaining); // re-renders the message with a fresh button
    return;
  }
  button.remove();
  await message.unsetFlag(game.system.id, "consumeUndo");
}
