// Import TypeScript modules
import type { LancerActor } from "../actor/lancer-actor";

/**
 *
 */
// TODO: Indexed types for templates
export async function renderTemplateStep(actor: LancerActor, template: string, templateData: any, flags?: any) {
  templateData._uuid = foundry.utils.randomID();

  const html = await foundry.applications.handlebars.renderTemplate(template, templateData);

  // Schlorp up all the rolls into a mega-roll so DSN sees the stuff to throw
  // on screen
  const aggregate: Roll[] = [];
  if (templateData.roll) {
    aggregate.push(templateData.roll);
  }
  if (templateData.result) {
    aggregate.push(templateData.result.roll);
  }
  if ((templateData.attack_results?.length ?? 0) > 0) {
    aggregate.push(...templateData.attack_results.map((a: { roll: Roll }) => a.roll));
  }
  if ((templateData.crit_damage_results?.length ?? 0) > 0) {
    aggregate.push(...templateData.crit_damage_results.map((d: { roll: Roll }) => d.roll));
  } else if ((templateData.damage_results?.length ?? 0) > 0) {
    aggregate.push(...templateData.damage_results.map((d: { roll: Roll }) => d.roll));
  }
  if (templateData.self_heat_result) {
    aggregate.push(templateData.self_heat_result.roll);
  }
  // Consumed resources are stored on the card so its "Undo consumption" button can restore them
  if (templateData.consume_undo?.length) {
    flags = { ...flags, consumeUndo: templateData.consume_undo };
  }
  return createChatMessageStep(actor, html, aggregate, flags);
}

export async function createChatMessageStep(
  actor: LancerActor,
  html: HTMLElement | string,
  rolls?: Roll | Roll[],
  flags?: any
) {
  if (rolls && !Array.isArray(rolls)) rolls = [rolls];
  let chat_data = {
    // V14: `type` is the document subtype; a numeric style there fails validation and no message is created.
    style: CONST.CHAT_MESSAGE_STYLES.IC,
    rolls,
    speaker: {
      actor: actor.id,
      token: actor?.token?.id,
      alias: !!actor?.token ? actor.token.name : null,
    },
    content: typeof html === "string" ? html : html.outerHTML,
    flavor: "",
    flags: flags ? { lancer: flags } : undefined,
  };

  // Respect the chat visibility setting (V14 message modes: public, ic, gm, blind, self)
  const messageMode = (game.settings as any).get("core", "messageMode") as string;
  if (!["public", "ic"].includes(messageMode)) {
    chat_data.flavor = game.i18n.localize((CONFIG.ChatMessage as any).modes[messageMode]?.label ?? "");
  }
  (ChatMessage as any).applyMode(chat_data, messageMode);

  if (!rolls) delete chat_data.rolls;
  const cm = await ChatMessage.implementation.create(chat_data);
  (cm as ChatMessage.Implementation | undefined)?.render();
}
