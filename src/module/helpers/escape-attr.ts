// Makes typed text safe inside an HTML attribute, so a quote in it cannot end the attribute. Kept free of Foundry imports so it runs under `node --test`.
export function escapeAttr(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}
