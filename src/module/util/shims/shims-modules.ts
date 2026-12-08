declare module "@massif/lancer-data" {
  const actions: any;
  const backgrounds: any;
  const core_bonuses: any;
  const environments: any;
  const factions: any;
  const frames: any;
  const glossary: any;
  const info: any;
  const manufacturers: any;
  const mods: any;
  const npc_classes: any;
  const npc_features: any;
  const npc_templates: any;
  const pilot_gear: any;
  const reserves: any;
  const rules: any;
  const sitreps: any;
  const skills: any;
  const statuses: any;
  const systems: any;
  const tables: any;
  const tags: any;
  const talents: any;
  const weapons: any;
}

// The other massif content packs (long-rim, wallflower, ...) ship no types; lcps.ts casts them to NpmLancerData
declare module "@massif/*-data";

// shortcut: fvtt-types is built against TypeScript 6, whose lib has Intl.DurationFormat; TS 5.9 lacks it. Delete when on TS 6.
declare namespace Intl {
  interface DurationFormatOptions {
    style?: "long" | "short" | "narrow" | "digital";
  }
  class DurationFormat {
    constructor(locales?: string | string[], options?: DurationFormatOptions);
    format(duration: Record<string, number>): string;
  }
}
