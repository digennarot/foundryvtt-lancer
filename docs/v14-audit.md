# LANCER → Foundry VTT v14: audit e piano

Verificato sul sorgente installato di Foundry **14.370**, non su documentazione.
Build `vite build` ok; `tsc` 944 → 939 errori (tutti preesistenti, nessuno nuovo);
`check_system.py` su `dist/`: 0 errori, 155 warning (tutti AppV1/jQuery/MeasuredTemplate).

## 1. Audit

### Bloccanti in v14 — corretti in questo branch

| Problema                                                              | Effetto in v14                                                                                                                                                                | Fix                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `createChatMessageStep` passa `type: CHAT_MESSAGE_STYLES.IC` (= 2)    | `ChatMessage.type` è ora il subtype del documento: `"2" is not a valid type`, **nessuna chat card viene creata** (attacchi, tech, check, structure, overheat, danni: 16 flow) | `style:` al posto di `type:` (`flows/_render.ts`)                                                                                                                                                            |
| Effetti JSON custom (`AE_MODE_SET_JSON`=11, `AE_MODE_APPEND_JSON`=12) | v14 migra `mode: 11` in `type: "custom.11"`, ma l'hook `applyActiveEffect` scatta solo per `type === "custom"`: i bonus danno/gittata delle armi **non si applicano più**     | handler registrati in `CONFIG.ActiveEffect.changeTypes["custom.11"/"custom.12"]` (`lancer.ts`, `effects/lancer-active-effect.ts`). Nessuna migrazione dati: i dati salvati vengono già convertiti da Foundry |
| `system.json` `compatibility` 13/13/13                                | il sistema non si installa su v14                                                                                                                                             | `minimum "14"`, `verified "14.370"`, `maximum "14"`                                                                                                                                                          |

### Deprecati — corretti (una riga ciascuno)

- `game.settings.get("core","rollMode")` + `ChatMessage.applyRollMode` + chiavi `CHAT.RollBlind/Private/Self` (rimosse dal lang core) → `messageMode` + `ChatMessage.applyMode` + label di `CONFIG.ChatMessage.modes`.
- `"system.-=inherited_effects": null` → `_del` (`effects/effector.ts`).
- `game.i18n.format` senza dati → `localize` (`helpers/chat.ts`).

### Deprecati — funzionano fino a v16, da migrare (non toccati)

| Area                                                        | Dove                                                                                                                            | Quantità                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Schede AppV1 (`foundry.appv1.sheets.ActorSheet/ItemSheet`)  | `actor/lancer-actor-sheet.ts` (+ pilot, mech, npc, deployable), `item/item-sheet.ts` (+ frame, license, npc-class, npc-feature) | 10 classi                                                                              |
| `FormApplication`                                           | `apps/targeted-form-editor.ts`, `apps/text-editor.ts`                                                                           | 2                                                                                      |
| `Application`                                               | `apps/action/action-manager.ts`, `helpers/svelte-application.ts`                                                                | 2                                                                                      |
| `new Dialog(`                                               | `apps/simple-prompt.ts`, `flows/full-repair.ts`, `flows/stabilize.ts`, `helpers/automation/combat.ts`, `status-icons.ts`        | 5                                                                                      |
| jQuery (`html.find`, `$()`)                                 | soprattutto `helpers/item.ts`, `helpers/refs.ts`, `helpers/commons.ts`, `helpers/collapse.ts`, `helpers/dragdrop.ts`            | ~115                                                                                   |
| `CONST.ACTIVE_EFFECT_MODES.*` (proxy con warning)           | `effects/converter.ts`, `models/items/status.ts`                                                                                | 37 → `type: "override"/"add"`                                                          |
| `MeasuredTemplate` placeable (deprecato, fuso nelle Region) | `canvas/weapon-range-template.ts`                                                                                               | **da testare in app per primo**: è il punto più probabile di rottura oltre i due sopra |
| Testi "Foundry 13" hard-coded                               | `world_migration.ts` righe ~70, ~83                                                                                             | 2                                                                                      |

## 2. ECC: cosa esiste già

Il codice è già composto per componenti, solo con nomi diversi. Spostare i file in
`data/components/` cambierebbe ~100 import senza cambiare comportamento: sconsigliato.

| Componente richiesto        | Esiste già come                                                                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| StructureStressComponent    | `template_struss()`, `template_heat()` in `models/actors/shared.ts` + `actor/struss-util.ts` (`StrussHelper`) + flow `structure.ts` / `overheat.ts` |
| AccuracyDifficultyComponent | `apps/acc_diff/data.svelte.ts` (acc − diff netto, cover, spotter, invisibility)                                                                     |
| LoadoutMountComponent       | `actor/loadout-util.ts` (`LoadoutHelper`) + aggregazione SP/AI in `LancerActor.prepareBaseData`                                                     |
| ActionEconomyComponent      | `template_action_tracking()` (protocol/full/quick/reaction/free/used_reactions)                                                                     |
| TechAttackComponent         | `flows/tech.ts`, `flows/scan.ts`                                                                                                                    |
| NpcTemplateComponent        | `models/items/npc_class.ts`, `npc_template.ts`, `LancerActor._swapNpcClass`                                                                         |
| Composizione Mech ← Pilot   | `MechModel.pilot` (`SyncUUIDRefField`) risolto a runtime, nessun dato duplicato                                                                     |

Unico refactor ECC con valore reale: estrarre da `LancerActor.prepareBaseData` (blocchi `if is_pilot / is_mech / is_npc`)
la logica per tipo nei rispettivi `prepareBaseData` dei TypeDataModel. Da fare insieme alla migrazione schede, non prima.

## 3. Piano migrazione AppV2 (una PR per passo, ognuna testata in app)

1. 5 × `Dialog` → `foundry.applications.api.DialogV2` (isolati, nessuna dipendenza).
2. Helper jQuery in `helpers/*.ts`: firma `(root: HTMLElement, …)`; le schede AppV1 passano `html[0]`, così funzionano con entrambe.
3. ✅ Schede item piccole: npc-feature, npc-class (+ npc_template), license, frame → `LancerItemSheetV2` (`HandlebarsApplicationMixin(ItemSheetV2)`, in `item/item-sheet.ts`), un solo part col template per tipo. Listener e contesto condivisi con la `LancerItemSheet` AppV1 (`activateItemSheetListeners`, `addItemSheetData`). Root dei 5 template `<form>` → `<div>` (niente form annidati), `ref-portrait-img` con `data-action="editImage"`. `Items.registerSheet` in v14 inoltra già a `DocumentSheetConfig.registerSheet`: registrazione invariata.
4. Deployable → NPC → Mech → Pilot (`ActorSheetV2`, `actions` + `data-action`, `_prepareContext`, `_onRender` per collapse/drag&drop).
5. `FormApplication`/`Application` restanti; `WeaponRangeTemplate` → Region.
6. `ACTIVE_EFFECT_MODES` → stringhe `type`.

## 4. Migrazione dati

Nessuno schema è cambiato, quindi non serve un nuovo `migrateWorld()`. Gli effetti salvati con `mode` numerico
sono convertiti in memoria da `BaseActiveEffect.migrateData` di Foundry a ogni caricamento. Il `migrateWorld()`
esistente riscrive solo `system` (`toObject(true)`), non gli effetti: restano su disco nel vecchio formato, il che
va bene finché Foundry mantiene la migrazione. Se si vuole persisterli, basta aggiungere `effects` all'update in
`migrateActor`/`migrateItem`. Import COMP/CON (`actor/import.ts`) e LCP non toccati.
