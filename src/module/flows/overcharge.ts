// Import TypeScript modules
import { LancerActor } from "../actor/lancer-actor";
import { LANCER } from "../config";
import { LancerItem } from "../item/lancer-item";
import type { UUIDRef } from "../source-template";
import { renderTemplateStep } from "./_render";
import { Flow, type FlowState } from "./flow";
import { LancerFlowState } from "./interfaces";
import { confirmActionRepeat } from "../apps/action/actor-actions";

export function registerOverchargeSteps(flowSteps: Map<string, any>) {
  flowSteps.set("checkOverchargeOncePerTurn", checkOverchargeOncePerTurn);
  flowSteps.set("initOverchargeData", initOverchargeData);
  flowSteps.set("rollOvercharge", rollOvercharge);
  flowSteps.set("updateOverchargeActor", updateOverchargeActor);
  flowSteps.set("printOverchargeCard", printOverchargeCard);
}

export class OverchargeFlow extends Flow<LancerFlowState.OverchargeRollData> {
  static steps = [
    "checkOverchargeOncePerTurn",
    "initOverchargeData",
    "rollOvercharge",
    "updateOverchargeActor",
    "printOverchargeCard",
  ];

  constructor(uuid: UUIDRef | LancerItem | LancerActor, data?: Partial<LancerFlowState.OverchargeRollData>) {
    // Initialize data if not provided
    const initialData: LancerFlowState.OverchargeRollData = {
      type: "overcharge",
      title: data?.title || "",
      roll_str: data?.roll_str || "",
      level: data?.level || 0,
    };

    super(uuid, initialData);
  }
}

// Core rules: Overcharge once per turn
async function checkOverchargeOncePerTurn(state: FlowState<LancerFlowState.OverchargeRollData>): Promise<boolean> {
  return confirmActionRepeat(state.actor, "overcharge", "Overcharge");
}

async function initOverchargeData(state: FlowState<LancerFlowState.OverchargeRollData>, options?: { title?: string }) {
  if (!state.actor || !state.actor.is_mech()) throw new Error(`Only mechs can overcharge!`);
  if (!state.data) throw new Error(`Data not found for overcharge flow!`);

  state.data.title = options?.title || state.data.title || `${state.actor.name!.toUpperCase()} is OVERCHARGING`;
  state.data.roll_str = state.actor.strussHelper.getOverchargeRoll()!;
  state.data.level = Math.min(
    state.actor.system.overcharge + 1,
    state.actor.system.overcharge_sequence.split(",").length - 1
  );

  return state;
}

async function rollOvercharge(state: FlowState<LancerFlowState.OverchargeRollData>) {
  if (!state.actor || !state.actor.is_mech()) throw new Error(`Only mechs can overcharge!`);
  if (!state.data) throw new Error(`Data not found for overcharge flow!`);

  // This is really async despit the warning
  const roll = await new Roll(state.data.roll_str).evaluate();
  const tt = await roll.getTooltip();
  state.data.result = { roll, tt };
}

async function updateOverchargeActor(state: FlowState<LancerFlowState.OverchargeRollData>) {
  if (!state.actor || !state.actor.is_mech()) throw new Error(`Only mechs can overcharge!`);
  if (!state.data) throw new Error(`Data not found for overcharge flow!`);
  if (!state.data.result) throw new Error(`Overcharge hasn't been rolled yet!`);
  // Assume we can always increment overcharge here...
  const changes: Record<string, unknown> = { "system.overcharge": state.data.level };
  // Undo removes what this overcharge added, so heat taken afterwards survives
  const deltas: Record<string, number> = { "system.overcharge": state.actor.system.overcharge - state.data.level };
  // Only increase heat if we haven't disabled it
  if (game.settings.get(game.system.id, LANCER.setting_automation).overcharge_heat) {
    changes["system.heat.value"] = state.actor.system.heat.value + state.data.result.roll.total!;
    deltas["system.heat.value"] = -state.data.result.roll.total!;
  }
  // One update, so overcharge and heat change together
  state.data.consume_undo = [{ uuid: state.actor.uuid!, deltas }];
  await state.actor.update(changes);
}

async function printOverchargeCard(
  state: FlowState<LancerFlowState.OverchargeRollData>,
  options?: { template?: string }
) {
  if (!state.actor || !state.actor.is_mech()) throw new Error(`Only mechs can overcharge!`);
  if (!state.data) throw new Error(`Data not found for overcharge flow!`);

  const template = options?.template ?? `systems/${game.system.id}/templates/chat/overcharge-card.hbs`;
  return renderTemplateStep(state.actor, template, state.data);
}
