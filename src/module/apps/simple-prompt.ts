import { escapeAttr } from "../helpers/escape-attr";

// Spawn a simple dialogue to edit a string. Returns null on close
export async function promptText(title: string, prefill: string = ""): Promise<string | null> {
  const data = await foundry.applications.api.DialogV2.input({
    window: { title },
    classes: ["lancer"],
    content: `<input name="textval" type="text" style="width: 100%;" value="${escapeAttr(prefill)}" autofocus>`,
    ok: { label: "Confirm" },
  });
  return (data?.textval as string | undefined) ?? null;
}
