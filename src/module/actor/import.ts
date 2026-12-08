import { LANCER } from "../config";
import { replaceDefaultResource } from "../config";
import { EntryType, EntryTypeLidPrefix, FittingSize, MountType } from "../enums";
import {
  type LancerBOND,
  type LancerCORE_BONUS,
  type LancerFRAME,
  type LancerItem,
  type LancerLICENSE,
  type LancerMECH_SYSTEM,
  type LancerMECH_WEAPON,
  type LancerPILOT_ARMOR,
  type LancerPILOT_GEAR,
  type LancerPILOT_WEAPON,
  type LancerSKILL,
  type LancerTALENT,
  type LancerRESERVE,
  type LancerWEAPON_MOD,
} from "../item/lancer-item";
import { type PowerData, unpackPower } from "../models/bits/power";
import type { SourceData } from "../source-template";
import { get_pack_id, importDeployablesFor, insinuate, withIntegrated } from "../util/doc";
import { fromLid } from "../helpers/from-lid";
import { deleteStaleItems, type StaleItems, staleItemsOf } from "./stale-items";
import type {
  PackedPilotWrapper,
  PackedPilotData,
  PackedPilotEquipmentWrapper,
  PackedPilotEquipmentState,
  PackedPilotArmorData,
  PackedPilotGearData,
  PackedPilotWeaponData,
  PackedClockBurdenData,
  PackedCoreBonusData,
  PackedMechData,
  PackedMechWeaponSaveWrapper,
  PackedMechWeaponSaveData,
  PackedMechEquipmentData,
  PackedMountData,
  PackedBondPowerData,
} from "../util/unpacking/packed-types";
import { LancerActor, type LancerMECH, type LancerPILOT } from "./lancer-actor";
import { frameToPath } from "./retrograde-map";
import { unpackPilotArmor } from "../models/items/pilot_armor";
import type { UnpackContext } from "../models/shared";
import { unpackPilotWeapon } from "../models/items/pilot_weapon";
import { unpackPilotGear } from "../models/items/pilot_gear";
import { unpackCoreBonus } from "../models/items/core_bonus";
import { unpackSkill } from "../models/items/skill";
import { unpackTalent } from "../models/items/talent";
import { unpackBond } from "../models/items/bond";
import { unpackLicense } from "../models/items/license";
import { unpackMechSystem } from "../models/items/mech_system";
import { unpackMechWeapon } from "../models/items/mech_weapon";
import { unpackWeaponMod } from "../models/items/weapon_mod";
import { unpackReserve } from "../models/items/reserve";
import { unpackFrame } from "../models/items/frame";
const lp = LANCER.log_prefix;

/**
 * Updates the Pilot document, given COMP/CON data.
 * @param pilot   - The pilot actor
 * @param data    - `PackedPilotData`
 * @param armor   - Array of pilot armor UUIDs
 * @param gear    - Array of pilot gear UUIDs
 * @param weapons - Array of pilot weapon UUIDs
 */
async function updatePilot(
  pilot: LancerPILOT,
  data: PackedPilotData,
  armor?: string[],
  gear?: string[],
  weapons?: string[]
) {
  const portrait = data.cloud_portrait ?? data.img.cloud_portrait;
  const unpackClock = (clock: PackedClockBurdenData) => {
    return {
      lid: clock.id,
      name: clock.title,
      min: 0,
      max: clock.segments,
      value: clock.progress,
      default_value: 0,
    };
  };
  await pilot.update({
    name: data.name,
    img: replaceDefaultResource(pilot.img, portrait),
    system: {
      hp: {
        value: data.stats.current.hp,
      },

      // Pilot specific
      background: data.background,
      callsign: data.callsign,
      cloud_id: data.cloudID,
      history: data.history,
      level: data.level,
      loadout: {
        armor: armor ?? [],
        gear: gear ?? [],
        weapons: weapons ?? [],
      },
      hull: data.mechSkills[0],
      agi: data.mechSkills[1],
      sys: data.mechSkills[2],
      eng: data.mechSkills[3],
      mounted: data.state?.mounted ?? true,
      notes: data.notes,
      player_name: data.player_name,
      status: data.status,
      text_appearance: data.text_appearance,
      bond_state: data.bond
        ? {
            xp: {
              value: data.xp ?? data.bond.xp,
            },
            stress: {
              value: data.stress ?? data.bond.stress,
            },
            answers: data.bondAnswers ?? data.bond.bondAnswers,
            minor_ideal: data.minorIdeal ?? data.bond.minorIdeal,
            burdens: (data.burdens ?? data.bond.burdens).map(b => unpackClock(b)),
            clocks: (data.clocks ?? data.bond.clocks).map(c => unpackClock(c)),
          }
        : undefined,
    },
    prototypeToken: {
      name: data.name,
      texture: {
        src: replaceDefaultResource(pilot.prototypeToken?.texture?.src, portrait, pilot.img),
      },
    },
  });
}

/**
 * Updates the Mech document, given COMP/CON data.
 * @param mech              - The mech actor
 * @param pilot             - The pilot actor
 * @param data              - `PackedMechData`
 * @param ownershipLevel    - The `CONST.DOCUMENT_OWNERSHIP_LEVELS` to set the mech document
 * @param populatedMounts   - idk tbh lol
 * @param populatedSystems  - Array of mech system UUIDs
 * @param frame
 */
async function updateMech(
  mech: LancerMECH,
  pilot: LancerPILOT,
  data: PackedMechData,
  ownershipLevel: Record<string, CONST.DOCUMENT_OWNERSHIP_LEVELS>,
  populatedMounts: SourceData.Mech["loadout"]["weapon_mounts"],
  populatedSystems: string[],
  frame?: LancerFRAME | null
) {
  await mech.update({
    name: data.name,
    folder: pilot.folder?.id || null,
    img: replaceDefaultResource(mech.img, data.portrait, frameToPath(frame?.name ?? data.frameData.name)),
    ownershipLevel,
    prototypeToken: {
      name: pilot.system.callsign || data.name,
      disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
      texture: {
        src: replaceDefaultResource(
          mech.prototypeToken?.texture?.src,
          data.img.cloud_portrait,
          frame ? frameToPath(frame.name) : null
        ),
      },
    },
    system: {
      // Universal stuff
      lid: data.id,
      hp: {
        value: data.stats.current.hp,
        max: data.stats.max.hp,
      },
      overshield: {
        value: data.stats.current.overshield,
        max: data.stats.max.overshield,
      },
      burn: data.stats.current.burn,
      activations: data.stats.current.activations,
      heat: {
        value: data.stats.current.heat,
        max: data.stats.max.heat,
      },
      stress: {
        value: data.stats.current.stress,
        max: data.stats.max.stress,
      },
      structure: {
        value: data.stats.current.structure,
        max: data.stats.max.structure,
      },

      // Mech stuff
      overcharge: data.stats.current.overcharge,
      repairs: {
        value: data.stats.current.repairCapacity,
        max: data.stats.max.repairCapacity,
      },
      core_active: data.coreActive,
      core_energy: data.corePower,
      notes: data.notes,
      pilot: pilot.uuid,
      loadout: {
        frame: frame?.id ?? null,
        weapon_mounts: populatedMounts,
        systems: populatedSystems,
      },
    },
  });
}

/** The pilot and the mechs linked to it */
function pilotAndMechs(pilot: LancerPILOT): LancerActor[] {
  return [pilot, ...(game.actors?.filter((a: LancerActor) => a.is_mech() && a.system.pilot?.value == pilot) ?? [])];
}

/** Delete all items of an actor. Also used on a mech found by LID that is not linked to this pilot. */
async function clearItems(actor: LancerActor) {
  if (actor.items.size) await actor.deleteEmbeddedDocuments("Item", Array.from(actor.items.keys()));
}

/**
 * Checks whether the calling client is able to create Actors
 */
function hasCreatePermissions() {
  const canCreate = game.user?.can("ACTOR_CREATE");
  const gmsOnline = game.users?.some(u => u.isGM && u.active);
  if (!canCreate && !gmsOnline) {
    new foundry.applications.api.DialogV2({
      window: {
        title: `Cannot Create Actors`,
        icon: "fas fa-triangle-exclamation",
      },
      content: `
        <p>You are not permitted to create actors and no GM's are online, so sync will not produce any new mechs or deployables.</p>
        <p>Your GM can allow Players/Trusted Players to create actors in Settings->Configure Permissions.</p>
      `,
      buttons: [
        {
          action: "close",
          icon: "fas fa-check",
          label: "Close",
          default: true,
        },
      ],
    }).render(true);

    return false;
  }

  return true;
}

/**
 * Prompts a pilot loadout selector
 * @param loadouts - Array of loadout string names
 * @return The index of the choice made
 */
async function promptLoadoutSelection(loadouts: string[]) {
  let contentChoices = "";
  loadouts.map((l, i) => {
    contentChoices += `<label><input type="radio" name="choice" value=${i} ${i == 0 ? "checked" : ""}>${l}</label>`;
  });

  // @ts-ignore Please stop yelling at me :sob:
  return foundry.applications.api.DialogV2.prompt({
    window: {
      title: `Select Pilot Loadout`,
      icon: "fas fa-triangle-exclamation",
    },
    content: `
      <span>Multiple pilot loadouts found. Please select a single loadout to import and use:</span>
      ${contentChoices}
      <hr>
    `,
    ok: {
      label: "Import Selected Loadout",
      callback: (_event: Event, button: HTMLButtonElement, _dialog: any) =>
        (button.form?.elements as unknown as { choice: RadioNodeList }).choice.value,
    },
  });
}

/** Item data waiting to be created on one actor, in a single call by `flushItems` */
type ItemQueue = {
  actor: LancerPILOT | LancerMECH;
  items: object[];
  /** LIDs not found in any compendium */
  missing: { actor: string; lid: string }[];
};

/** Queue item data under a new id, so loadouts and mounts can point at it before it exists */
function queueItem(queue: ItemQueue, data: object): string {
  const _id = foundry.utils.randomID();
  queue.items.push({ ...data, _id });
  return _id;
}

/**
 * Queue the compendium item with this LID, with its integrated items.
 * Not in a compendium: record it as missing and queue `fallback()`, built from the Comp/Con data, instead.
 * @return The id the item will have
 */
async function queueItemByLid(queue: ItemQueue, lid: string, fallback: () => object): Promise<string> {
  const fromCompendium = (await fromLid(lid)) as LancerItem | null;
  if (!fromCompendium) {
    queue.missing.push({ actor: queue.actor.name, lid });
    return queueItem(queue, fallback());
  }
  const [main, ...integrated] = await withIntegrated(fromCompendium);
  const id = queueItem(queue, main);
  integrated.forEach(i => queueItem(queue, i));
  return id;
}

/** Create every queued item in one call, then import the deployables they need, as `insinuate` does */
async function flushItems(queue: ItemQueue) {
  const created = (await queue.actor.createEmbeddedDocuments("Item", queue.items as any, { keepId: true })) ?? [];
  queue.items = [];
  for (const item of created) await importDeployablesFor(item as LancerItem, queue.actor);
}

/**
 * Wrapper function to determine which importer to use
 */
export async function importCC(pilot: LancerPILOT, importedData: PackedPilotData | PackedPilotWrapper) {
  // CCv3 JSON exports have a wrapper that is missing in sharecode/cloud fetching
  // `originId` is some arbitrary V3 exclusive data; it can be anything else.
  // `EXPORT_TYPE` is exclusive to V3 and only in JSON exports.
  if ("originId" in importedData || "EXPORT_TYPE" in importedData) {
    await importCCv3(pilot, importedData);
  } else {
    await importCCv2(pilot, importedData);
  }
}

/**
 * Imports packed pilot data from CCv3.
 * Minimum import version: CCv3.0.4
 */
export async function importCCv3(pilot: LancerPILOT, importedData: PackedPilotWrapper | PackedPilotData) {
  console.log(`${lp} Importing v3 Pilot`, pilot, importedData);
  if (!pilot.is_pilot()) {
    console.error(`${lp} Actor was not a pilot type`, pilot);
    return;
  }
  if (!importedData) {
    console.error(`${lp} Imported data is missing`, importedData);
    return;
  }
  // CCv3 JSON exports have a wrapper that is missing in sharecode/cloud fetching
  const data: PackedPilotData = "EXPORT_TYPE" in importedData ? importedData.data : importedData;
  if (!data) {
    console.error(`${lp} Tried using CCv3 importer on CCv2 data`, importedData);
    return;
  }

  // Ask before clearing: cancelling here must leave the pilot untouched
  let selectedLoadout = 0;
  if (data.loadouts && data.loadouts.length > 1) {
    try {
      selectedLoadout = Number(await promptLoadoutSelection(data.loadouts.map(l => l.name)));
    } catch {
      console.log(`${lp} User cancelled pilot import`);
      return;
    }
  }

  // Check before clearing: a sync that cannot create mechs would leave the pilot stripped
  if (!hasCreatePermissions()) return;

  // Extract data
  try {
    // Immediately fix the name, so deployables get named properly
    await pilot.update({
      name: data.name,
      system: {
        callsign: data.callsign,
      },
    });
    const _context: UnpackContext = { createdDeployables: [] };

    // Keep track of which actors and items could not be found/created
    const _missingActors: { name: string; lid: string }[] = [];
    const _missingItems: { actor: string; lid: string }[] = [];

    // --- Pilot ---
    const pilotItems: ItemQueue = { actor: pilot, items: [], missing: _missingItems };
    const pilotItemUpdates: any = [];

    // Get the object by LIDs first or create from scratch using CC data
    const gears: string[] = [];
    const armors: string[] = [];
    const weapons: string[] = [];
    if (data.loadouts) {
      let flatData: ((PackedPilotEquipmentState & PackedPilotEquipmentWrapper) | null)[];

      // Gear
      flatData = (data.loadouts[selectedLoadout].gear ?? []).filter(a => a);
      for (const item of flatData) {
        if (!item) continue;
        const id = await queueItemByLid(pilotItems, item.id, () => ({
          ...unpackPilotGear(item.data as PackedPilotGearData, _context),
          type: EntryType.PILOT_GEAR,
          name: item.data.name,
        }));

        gears.push(id);

        pilotItemUpdates.push({
          _id: id,
          ...(item.flavorName ? { name: item.flavorName } : {}),
          system: {
            ...(item.flavorDescription ? { description: item.flavorDescription } : {}),
          },
        });
      }

      // Armor
      flatData = (data.loadouts[selectedLoadout].armor ?? []).filter(a => a);
      for (const item of flatData) {
        if (!item) continue;
        const id = await queueItemByLid(pilotItems, item.id, () => ({
          ...unpackPilotArmor(item.data as PackedPilotArmorData, _context),
          type: EntryType.PILOT_ARMOR,
          name: item.data.name,
        }));

        armors.push(id);

        pilotItemUpdates.push({
          _id: id,
          ...(item.flavorName ? { name: item.flavorName } : {}),
          system: {
            ...(item.flavorDescription ? { description: item.flavorDescription } : {}),
          },
        });
      }

      // Weapons
      flatData = (data.loadouts[selectedLoadout].weapons ?? []).filter(a => a);
      for (const item of flatData) {
        if (!item) continue;
        const id = await queueItemByLid(pilotItems, item.id, () => ({
          ...unpackPilotWeapon(item.data as PackedPilotWeaponData, _context),
          type: EntryType.PILOT_WEAPON,
          name: item.data.name,
        }));

        weapons.push(id);

        pilotItemUpdates.push({
          _id: id,
          ...(item.flavorName ? { name: item.flavorName } : {}),
          system: {
            ...(item.flavorDescription ? { description: item.flavorDescription } : {}),
          },
        });
      }
    }

    // Core Bonuses
    for (const item of data.core_bonuses as PackedCoreBonusData[]) {
      await queueItemByLid(pilotItems, item.id, () => ({
        ...unpackCoreBonus(item, _context),
        type: EntryType.CORE_BONUS,
        name: item.name,
      }));
    }

    // Skills
    for (const item of data.skills) {
      if ("custom" in item && item.custom) {
        queueItem(pilotItems, {
          type: EntryType.SKILL,
          name: item.id ?? "Custom Skill",
          system: <any>{
            rank: item.rank,
            description: item.custom_desc || item.custom_detail || "",
          },
        });
      } else if ("data" in item) {
        const id = await queueItemByLid(pilotItems, item.id, () => ({
          ...unpackSkill(item.data, _context),
          type: EntryType.SKILL,
          name: item.data.name,
        }));

        pilotItemUpdates.push({
          _id: id,
          system: {
            curr_rank: item.rank ?? 1,
          },
        });
      }
    }

    // Talents
    for (const item of data.talents) {
      const id = await queueItemByLid(pilotItems, item.id, () => ({
        ...unpackTalent(item.data, _context),
        type: EntryType.TALENT,
        name: item.data.name,
      }));

      pilotItemUpdates.push({
        _id: id,
        system: {
          curr_rank: item.rank,
        },
      });
    }

    // Bonds: powers are set below, once the bond item exists
    const packedBond = data.bond?.bondId ? data.bond : null;
    const bondId = packedBond
      ? await queueItemByLid(pilotItems, packedBond.bondId, () => ({
          ...unpackBond(packedBond.data),
          type: EntryType.BOND,
          name: packedBond.data.name,
        }))
      : null;

    // Licenses
    for (const item of data.licenses) {
      const lid = EntryTypeLidPrefix(EntryType.LICENSE) + item.id;
      const id = await queueItemByLid(pilotItems, lid, () => ({
        ...unpackLicense(item.stub.name, lid, item.stub.source, _context),
        type: EntryType.LICENSE,
        name: item.stub.name,
      }));

      pilotItemUpdates.push({
        _id: id,
        system: {
          curr_rank: item.rank,
        },
      });
    }

    // Reserves
    for (const item of data.reserves) {
      await queueItemByLid(pilotItems, item.id, () => ({
        ...unpackReserve(item, _context),
        type: EntryType.RESERVE,
        name: item.name,
      }));
    }

    // Clear only now, with all new data built: an error above must leave the old items in place
    await clearItems(pilot);
    // Create all pilot items in one call, then apply their Comp/Con state
    await flushItems(pilotItems);
    await pilot.updateEmbeddedDocuments("Item", pilotItemUpdates);

    // Update bond powers
    const bond = bondId ? (pilot.items.get(bondId) as LancerBOND | undefined) : undefined;
    if (bond) {
      const collectCompendiumPowers = async () => {
        // Build a map of collected powers from all compendiums
        const compendiumPacks = game.packs.get(get_pack_id(EntryType.BOND));
        const compendiumBonds =
          ((await compendiumPacks?.getDocuments({
            type: EntryType.BOND,
          })) as LancerBOND[]) ?? [];
        const compendiumPowerMap = new Map<string, PowerData>();
        for (const bond of compendiumBonds) {
          for (const p of bond.system.powers) {
            if (p.name && !compendiumPowerMap.has(p.name)) compendiumPowerMap.set(p.name, p);
          }
        }

        return compendiumPowerMap;
      };
      const getOrCreatePowers = async (data: PackedPilotData, currentBond: LancerBOND) => {
        if (!data.bond) return;

        const compendiumPowerMap = await collectCompendiumPowers();
        const unlockedPowersMap = new Map<string, PackedBondPowerData>();
        for (const p of data.bond.bondPowers) {
          if (!unlockedPowersMap.has(p.name)) unlockedPowersMap.set(p.name, p);
        }

        // Build new array of powers and unlock them on the way
        const unlockedPowers: PowerData[] = [];
        for (const power of currentBond.system.powers) {
          if (!power.name) continue;
          unlockedPowers.push({
            ...power,
            unlocked: unlockedPowersMap.has(power.name),
          });
          unlockedPowersMap.delete(power.name);
        }
        // Add other bonds' powers if any
        for (const [name, packedForeignPowerData] of unlockedPowersMap) {
          // Prioritize compendium data before unpacking CC's data as is preference
          const power = compendiumPowerMap.get(name) ?? unpackPower(packedForeignPowerData);
          unlockedPowers.push({
            ...power,
            unlocked: true, // If a foreign power is being added it can be safely assumed it is unlocked
          });
        }

        return unlockedPowers;
      };

      const updatedPowers = (await getOrCreatePowers(data, bond)) ?? [];
      await bond.update({
        system: {
          powers: updatedPowers,
        },
      });
    }

    // Perform base pilot update
    await updatePilot(pilot, data, armors, gears, weapons);

    // --- Mechs ---
    let activeMechUuid: string | null = null;
    const ownershipLevel = foundry.utils.deepClone(pilot.ownership);
    const createNewMech = async (importData: PackedMechData) => {
      if (!game.user?.can("ACTOR_CREATE")) {
        ui.notifications!.warn(
          `Could not import mech '${importData.name}' as you lack the permission to create new actors. Please ask your GM for assistance (either they import for you, or give you permissions)`,
          { permanent: true }
        );
        _missingActors.push({ name: importData.name, lid: importData.frameData.id });
      } else {
        return (await LancerActor.create({
          name: importData.name,
          type: EntryType.MECH,
          folder: pilot.folder?.id,
          ownership: ownershipLevel,
          system: {
            pilot: pilot.uuid,
          },
        })) as LancerMECH;
      }
    };

    for (const importedMech of data.mechs) {
      // Find the existing mech, or create one as necessary
      let mech = game.actors!.find((m: LancerActor) => m.is_mech() && m.system.lid == importedMech.id) as
        | LancerMECH
        | undefined;
      if (!mech) mech = await createNewMech(importedMech);
      if (!mech) continue; // createNewMech already warned
      if (!mech.canUserModify(game.user!, "update")) {
        ui.notifications!.warn(
          `Could not import mech '${importedMech.name}' as you lack the permission to update the actor. Please ask your GM for assistance.`,
          { permanent: true }
        );
        _missingActors.push({ name: importedMech.name, lid: importedMech.frameData.id });
        continue;
      }

      const mechItems: ItemQueue = { actor: mech, items: [], missing: _missingItems };
      const mechItemUpdates: any = [];
      const loadout = importedMech.loadouts[importedMech.active_loadout_index];
      const populatedMounts: SourceData.Mech["loadout"]["weapon_mounts"] = [];
      const populatedSystems: string[] = [];

      // Mech Frame
      const frameId = await queueItemByLid(mechItems, importedMech.frame, () => ({
        ...unpackFrame(importedMech.frameData, _context),
        type: EntryType.FRAME,
        name: importedMech.frameData.name,
      }));

      // Mech Systems
      const flatSystems = [...loadout.integratedSystems, ...loadout.systems];
      for (const item of flatSystems) {
        const id = await queueItemByLid(mechItems, item.data.id, () => ({
          ...unpackMechSystem(item.data, _context),
          type: EntryType.MECH_SYSTEM,
          name: item.data.name,
        }));

        populatedSystems.push(id);

        mechItemUpdates.push({
          _id: id,
          ...(item.flavorName ? { name: item.flavorName } : {}),
          system: {
            uses: {
              value: Math.max(0, (item.maxUses ?? 0) - (item.currentUses ?? 0)),
              max: item.maxUses,
            } as const,
            ...(item.flavorDescription ? { description: item.flavorDescription } : {}),
          },
        });
      }

      // Mech Mounts
      const flatMounts: PackedMountData[] = [
        loadout.integratedWeapon,
        loadout.improved_armament,
        loadout.superheavy_mounting,
        ...loadout.integratedMounts.map(im => ({
          mount_type: MountType.Integrated,
          slots: [
            {
              weapon: im.weapon,
              mod: null,
              size: FittingSize.Integrated,
            },
          ],
          extra: [],
          bonus_effects: [],
        })),
        ...loadout.mounts,
      ].filter(m => m?.slots.some(x => x.weapon));

      for (const mount of flatMounts) {
        const populatedSlots: (typeof populatedMounts)[0]["slots"] = [];
        // Helper that queues a weapon and maybe its mod for the mech
        const processMechWeapon = async (weaponSlot: PackedMechWeaponSaveData & PackedMechWeaponSaveWrapper) => {
          const weaponId = await queueItemByLid(mechItems, weaponSlot.id, () => ({
            ...unpackMechWeapon(weaponSlot.data, _context),
            type: EntryType.MECH_WEAPON,
            name: weaponSlot.data.name,
          }));

          mechItemUpdates.push({
            _id: weaponId,
            ...(weaponSlot.flavorName ? { name: weaponSlot.flavorName } : {}),
            system: {
              uses: {
                value: Math.max(0, (weaponSlot.maxUses ?? 0) - (weaponSlot.currentUses ?? 0)),
                max: weaponSlot.maxUses,
              } as const,
              ...(weaponSlot.flavorDescription ? { description: weaponSlot.flavorDescription } : {}),
            },
          });

          let modId: string | null = null;
          if (weaponSlot.mod) {
            const mod = weaponSlot.mod;
            modId = await queueItemByLid(mechItems, mod.id, () => ({
              ...unpackWeaponMod(mod.data, _context),
              type: EntryType.WEAPON_MOD,
              name: mod.data.name,
            }));

            mechItemUpdates.push({
              _id: modId,
              system: {
                uses: {
                  value: Math.max(0, (mod.maxUses ?? 0) - (mod.currentUses ?? 0)),
                  max: mod.maxUses,
                } as const,
              },
            });
          }

          return { weaponId, modId };
        };

        for (const slot of mount.slots) {
          if (!slot.weapon) continue;
          const { weaponId, modId } = await processMechWeapon(slot.weapon);
          populatedSlots.push({
            mod: modId,
            weapon: weaponId,
            size: slot.size,
          });
        }

        for (const extraSlot of mount.extra) {
          if (!extraSlot.weapon) continue;
          const { weaponId, modId } = await processMechWeapon(extraSlot.weapon);
          populatedSlots.push({
            mod: modId,
            weapon: weaponId,
            size: extraSlot.size,
          });
        }

        populatedMounts.push({
          bracing: mount.lock ?? false,
          type: mount.mount_type as MountType,
          slots: populatedSlots,
        });
      }

      // Clear only now, with all new data built: an error above must leave the old items in place
      await clearItems(mech);
      // Create all mech items in one call, then apply their Comp/Con state
      await flushItems(mechItems);
      await mech.updateEmbeddedDocuments("Item", mechItemUpdates);

      // Perform base mech update
      const frame = mech.items.get(frameId) as LancerFRAME | undefined;
      await updateMech(mech, pilot, importedMech, ownershipLevel, populatedMounts, populatedSystems, frame);

      // Try to use CC's starred mech otherwise set the first one as active.
      if (!activeMechUuid) activeMechUuid = mech.uuid;
      else if (data.favorite_mech === mech.system.lid) activeMechUuid = mech.uuid;
    }
    // Linked mechs no longer in Comp/Con are emptied, as before. Imported ones were cleared right before their flush.
    for (const m of pilotAndMechs(pilot)) {
      if (m.is_mech() && !data.mechs.some(im => im.id == m.system.lid)) await clearItems(m);
    }

    // Update active mech and last imported timestamp
    await pilot.update({
      system: {
        active_mech: activeMechUuid,
        last_cloud_update: new Date().toISOString(),
      },
    });

    pilot.effectHelper.propagateEffects(true);
    // Reset current data and render all
    pilot.render();
    ui.notifications!.info("Successfully loaded pilot new state.");
  } catch (e) {
    console.warn(e);
    ui.notifications!.warn(`Failed to update pilot: ${e instanceof Error ? e.message : e}`, { permanent: true });
  }
}

// Imports packed pilot data, from either a vault id or gist id
export async function importCCv2(pilot: LancerPILOT, data: PackedPilotData) {
  const coreVersion = game.settings.get(game.system.id, LANCER.setting_core_data);
  if (!coreVersion) {
    ui.notifications!.warn(
      "You must import the Core Book Data in the Lancer Compendium Manager before importing a pilot.",
      { permanent: true }
    );
    return;
  }
  console.log(`${lp} Importing v2 Pilot`, pilot, data);
  if (!pilot.is_pilot() || !data) return;
  if (!hasCreatePermissions()) return;
  // This importer creates items as it goes, so old ones are deleted only at the end: an error keeps them
  const staleItems: StaleItems = pilotAndMechs(pilot).map(staleItemsOf);

  // Immediately fix the name, so deployables get named properly
  await pilot.update({
    name: data.name,
  });

  try {
    let unitFolder = pilot.folder;
    let permission = { ...pilot.ownership };

    // Keep track of which actors and items could not be found/created
    const missingActors: { name: string; lid: string }[] = [];
    const missingItems: { actor: string; lid: string }[] = [];

    // Synchronize pilot
    let populatedGear: string[] = [];
    let populatedArmor: string[] = [];
    let populatedWeapons: string[] = [];
    let bond: LancerBOND | null = null;
    if (data.loadout) {
      // Make a helper to import a copy of a given lid item
      const getPilotItemByLid = async (lid: string) => {
        let fromCompendium = (await fromLid(lid)) as LancerItem | null;
        if (!fromCompendium) {
          missingItems.push({ actor: pilot.name, lid });
          return;
        }
        return (await insinuate([fromCompendium], pilot!))[0];
      };
      let itemUpdates: any = [];

      // Do gear
      let flatGear = [...(data.loadout.gear ?? []), ...(data.loadout.extendedGear ?? [])].filter(g => g);
      for (let gear of flatGear as PackedPilotEquipmentState[]) {
        let g = (await getPilotItemByLid(gear?.id)) as LancerPILOT_GEAR | null;
        if (g) {
          populatedGear.push(g.id!);
        }
      }

      // Do armor
      let flatArmor = (data.loadout.armor ?? []).filter(a => a);
      for (let armor of flatArmor as PackedPilotEquipmentState[]) {
        let a = (await getPilotItemByLid(armor?.id)) as LancerPILOT_ARMOR | null;
        if (a) {
          populatedArmor.push(a.id!);
        }
      }

      // Do weapons
      let flatWeapons = [...(data.loadout.weapons ?? []), ...(data.loadout.extendedWeapons ?? [])].filter(w => w);
      for (let weapon of flatWeapons as PackedPilotEquipmentState[]) {
        let w = (await getPilotItemByLid(weapon?.id)) as LancerPILOT_WEAPON | null;
        if (w) {
          populatedWeapons.push(w.id!);
        }
      }

      // Do core bonuses
      for (let coreBonus of data.core_bonuses) {
        // CCv3 data may hold the full core bonus instead of its id
        await getPilotItemByLid(typeof coreBonus === "string" ? coreBonus : coreBonus.id);
      }

      // Do skills
      for (let skill of data.skills) {
        if ("custom" in skill && skill.custom) {
          await pilot.createEmbeddedDocuments("Item", [
            {
              type: EntryType.SKILL,
              name: skill.id ?? "Custom Skill",
              system: { curr_rank: skill.rank, description: skill.custom_desc || skill.custom_detail || "" },
            },
          ]);
        } else {
          let s = (await getPilotItemByLid(skill.id)) as LancerSKILL | null;
          if (s) {
            itemUpdates.push({
              _id: s.id,
              "system.curr_rank": skill.rank,
            });
          }
        }
      }

      // Do talents
      for (let talent of data.talents) {
        let t = (await getPilotItemByLid(talent.id)) as LancerTALENT | null;
        if (t) {
          itemUpdates.push({
            _id: t.id,
            "system.curr_rank": talent.rank,
          });
        }
      }

      // Populate bond data
      bond = (data.bondId ? await getPilotItemByLid(data.bondId) : null) as LancerBOND | null;
      if (bond && data.bondPowers) {
        // Disable all powers, in case the pilot already had this bond
        bond.system.powers.forEach(p => {
          p.unlocked = false;
        });

        const bondPack = game.packs.get(get_pack_id(EntryType.BOND));
        await bondPack?.getIndex();
        const bonds: LancerItem[] | null =
          ((await bondPack?.getDocuments({ type: EntryType.BOND })) as unknown as LancerItem[]) ?? null;
        const unlockAndRefill = function (power: PowerData) {
          power.unlocked = true;
          if (power.uses) {
            power.uses.value = power.uses.max;
          }
        };
        data.bondPowers.forEach(p => {
          // Find and unlock the power on the bond
          let i = bond!.system.powers.findIndex(x => x.name == p.name);
          if (i != undefined && i != -1) {
            const power = bond!.system.powers[i];
            unlockAndRefill(power);
            return;
          }
          // The power isn't from this bond - look for it in the compendium
          let found = false;
          for (const b of bonds) {
            if (found || !b.is_bond()) return;
            const newPower = b.system.powers.find(x => x.name == p.name);
            if (newPower) {
              found = true;
              unlockAndRefill(newPower);
              bond!.system.powers.push(newPower);

              // The pilot has a power from another bond - unlock the veteran power
              i = bond!.system.powers.findIndex(x => x.veteran);
              if (i != undefined && i != -1) {
                const power = bond!.system.powers[i];
                unlockAndRefill(power);
              }
              break;
            }
          }
        });
        // Commit the updates
        await bond.update({ "system.powers": bond.system.powers });
      }

      // Do licenses
      for (let license of data.licenses) {
        let t = (await getPilotItemByLid(`lic_${license.id}`)) as LancerLICENSE | null;
        if (t) {
          itemUpdates.push({
            _id: t.id,
            "system.curr_rank": license.rank,
          });
        }
      }

      // Do reserves
      for (let reserve of data.reserves) {
        await getPilotItemByLid(reserve.id);
      }

      // Update all items
      await pilot.updateEmbeddedDocuments("Item", itemUpdates);
    }

    // Perform base pilot update
    await pilot.update({
      name: data.name,
      img: replaceDefaultResource(pilot.img, data.cloud_portrait),
      system: {
        "hp.value": data.current_hp,

        // Pilot specific
        background: data.background,
        callsign: data.callsign,
        cloud_id: data.cloudID,
        history: data.history,
        level: data.level,
        loadout: {
          armor: populatedArmor,
          gear: populatedGear,
          weapons: populatedWeapons,
        },
        hull: data.mechSkills[0],
        agi: data.mechSkills[1],
        sys: data.mechSkills[2],
        eng: data.mechSkills[3],
        mounted: data.state?.mounted ?? true,
        notes: data.notes,
        player_name: data.player_name,
        status: data.status,
        text_appearance: data.text_appearance,
        bond_state: bond
          ? {
              "xp.value": data.xp,
              "stress.value": data.stress,
              answers: data.bondAnswers,
              minor_ideal: data.minorIdeal,
              burdens: data.burdens.map(b => ({
                lid: b.id,
                name: b.title,
                min: 0,
                max: b.segments,
                value: b.progress,
                default_value: 0,
              })),
              clocks: data.clocks.map(c => ({
                lid: c.id,
                name: c.title,
                min: 0,
                max: c.segments,
                value: c.progress,
                default_value: 0,
              })),
            }
          : undefined,
      },
      prototypeToken: {
        name: data.name,
        "texture.src": replaceDefaultResource(pilot.prototypeToken?.texture?.src, data.cloud_portrait, pilot.img),
      },
    });

    // Iterate over mechs
    let activeMechUuid: string | null = null;
    for (const cloudMech of data.mechs) {
      // Find the existing mech, or create one as necessary
      let mech = game.actors!.find((m: LancerActor) => m.is_mech() && m.system.lid == cloudMech.id) as
        | LancerMECH
        | undefined;
      if (!mech) {
        if (!game.user?.can("ACTOR_CREATE")) {
          ui.notifications!.warn(
            `Could not import mech '${cloudMech.name}' as you lack the permission to create new actors. Please ask your GM for assistance (either they import for you, or give you permissions)`,
            { permanent: true }
          );
          missingActors.push({ name: cloudMech.name, lid: cloudMech.frame });
          continue;
        }

        mech = (await LancerActor.create({
          name: cloudMech.name,
          type: EntryType.MECH,
          folder: unitFolder?.id,
          ownership: permission,
          system: {
            pilot: pilot.uuid,
          },
        })) as LancerMECH;
      }
      if (!mech.canUserModify(game.user!, "update")) {
        ui.notifications!.warn(
          `Could not import mech '${cloudMech.name}' as you lack the permission to update the actor. Please ask your GM for assistance.`,
          { permanent: true }
        );
        missingActors.push({ name: cloudMech.name, lid: cloudMech.frame });
        continue;
      }

      staleItems.push(staleItemsOf(mech));

      // Make a helper to import a copy of a given lid item
      const getMechItemByLid = async (lid: string) => {
        let fromCompendium = (await fromLid(lid)) as LancerItem | null;
        if (!fromCompendium) {
          missingItems.push({ actor: mech.name, lid });
          return;
        }
        return (await insinuate([fromCompendium], mech!))[0];
      };

      // Do our preliminary loadout buildup
      let loadout = cloudMech.loadouts[cloudMech.active_loadout_index];

      // Populate our frame
      let frame = (await getMechItemByLid(cloudMech.frame)) as LancerFRAME | null;

      // Populate our systems
      let flatSystems = [...loadout.integratedSystems, ...loadout.systems];
      let populatedSystems: string[] = [];
      let assocSystemData = new Map<string, PackedMechEquipmentData>();
      for (let sys of flatSystems) {
        let realSys = (await getMechItemByLid(sys.id)) as LancerMECH_SYSTEM | null;
        if (realSys) {
          populatedSystems.push(realSys.id!);
          assocSystemData.set(realSys.id!, sys);
        }
      }

      // Populate our weapons and mods
      let flatMounts: PackedMountData[] = [];
      let assocWeaponData = new Map<string, PackedMechWeaponSaveData>();
      if (loadout.integratedWeapon?.slots.some(x => x.weapon)) flatMounts.push(loadout.integratedWeapon);
      if (loadout.improved_armament?.slots.some(x => x.weapon)) flatMounts.push(loadout.improved_armament);
      if (loadout.superheavy_mounting?.slots.some(x => x.weapon)) flatMounts.push(loadout.superheavy_mounting);
      flatMounts.push(
        ...loadout.integratedMounts
          .map(im => ({
            mount_type: MountType.Integrated,
            slots: [
              {
                weapon: im.weapon,
                mod: null,
                size: FittingSize.Integrated,
              },
            ],
            extra: [],
            bonus_effects: [],
          }))
          .filter(im => im.slots.some(x => x.weapon))
      );
      flatMounts.push(...loadout.mounts);
      let populatedMounts: SourceData.Mech["loadout"]["weapon_mounts"] = [];
      for (let mount of flatMounts) {
        let populatedSlots: (typeof populatedMounts)[0]["slots"] = [];
        for (const slot of mount.slots) {
          let weapon = slot.weapon ? ((await getMechItemByLid(slot.weapon.id)) as LancerMECH_WEAPON | null) : null;
          let mod =
            weapon && slot.weapon?.mod
              ? ((await getMechItemByLid(slot.weapon.mod.id)) as LancerWEAPON_MOD | null)
              : null;
          populatedSlots.push({
            mod: mod?.id ?? null,
            weapon: weapon?.id ?? null,
            size: slot.size,
          });
          // 2nd weapons are in extra, e.g. aux/aux and flex mounts
          for (const extraSlot of mount.extra) {
            let weapon = extraSlot.weapon
              ? ((await getMechItemByLid(extraSlot.weapon.id)) as LancerMECH_WEAPON | null)
              : null;
            let mod =
              weapon && extraSlot.weapon?.mod
                ? ((await getMechItemByLid(extraSlot.weapon.mod.id)) as LancerWEAPON_MOD | null)
                : null;
            populatedSlots.push({
              mod: mod?.id ?? null,
              weapon: weapon?.id ?? null,
              size: slot.size,
            });
          }
          if (weapon) assocWeaponData.set(weapon.id!, slot.weapon!);
          if (mod) assocSystemData.set(weapon!.id!, slot.weapon!.mod!);
        }
        populatedMounts.push({
          bracing: mount.lock ?? false,
          type: mount.mount_type as MountType,
          slots: populatedSlots,
        });
      }

      // Do base actor update, collecting weapons as we go
      await mech.update({
        name: cloudMech.name,
        folder: unitFolder ? unitFolder.id : null,
        img: replaceDefaultResource(mech.img, cloudMech.portrait, frame ? frameToPath(frame.name) : null),
        permission,
        prototypeToken: {
          name: pilot.system.callsign || cloudMech.name,
          disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
          "texture.src": replaceDefaultResource(
            mech.prototypeToken?.texture?.src,
            cloudMech.cloud_portrait,
            frame ? frameToPath(frame.name) : null
          ),
        },
        system: {
          // Universal stuff
          lid: cloudMech.id,
          "hp.value": cloudMech.current_hp,
          "overshield.value": cloudMech.overshield,
          burn: cloudMech.burn,
          activations: cloudMech.activations,
          // custom_counters: cloud_mech. - CC Doesn't have these except on pilots
          "heat.value": cloudMech.current_heat,
          "stress.value": cloudMech.current_stress,
          "structure.value": cloudMech.current_structure,

          // Mech stuff
          overcharge: cloudMech.current_overcharge,
          "repairs.value": cloudMech.current_repairs,
          core_active: cloudMech.core_active,
          core_energy: cloudMech.current_core_energy,
          // meltdown_timer: - CC doesn't help with this
          notes: cloudMech.notes,
          pilot: pilot.uuid,
          // Maybe handle ejected state? Who cares?
          loadout: {
            frame: frame?.id ?? null,
            weapon_mounts: populatedMounts,
            systems: populatedSystems,
          },
        },
      });

      // If the pilot does not have an active mech, set the first one as active.
      // Otherwise, this will set the active mech to match Comp/Con.
      if (!data.state?.active_mech_id || mech.system.lid == data.state?.active_mech_id) {
        activeMechUuid = mech.uuid;
      }

      // Synchronize our weapon states
      let itemUpdates: any = [];
      // Weapons/mods
      for (let mount of mech.system.loadout.weapon_mounts) {
        for (let slot of mount.slots) {
          if (slot.weapon) {
            let data = assocWeaponData.get(slot.weapon.id);
            if (data) {
              itemUpdates.push({
                _id: slot.weapon.id,
                system: {
                  loaded: data.loaded,
                  destroyed: data.destroyed,
                  cascading: data.cascading,
                  "uses.value": data.uses,
                },
              });
            }
          }
          if (slot.mod) {
            let data = assocSystemData.get(slot.mod.id);
            if (data) {
              itemUpdates.push({
                _id: slot.mod.id,
                system: {
                  destroyed: data.destroyed,
                  cascading: data.cascading,
                  "uses.value": data.uses,
                },
              });
            }
          }
        }
      }
      // Systems
      for (let system of mech.system.loadout.systems) {
        if (!system?.value) continue;
        let data = assocSystemData.get(system.id);
        if (data) {
          itemUpdates.push({
            _id: system.id,
            system: {
              destroyed: data.destroyed,
              cascading: data.cascading,
              uses: data.uses,
            },
          });
        }
      }

      // Apply all of these weapon updates
      await mech.updateEmbeddedDocuments("Item", itemUpdates);
    }

    // Update active mech and last imported timestamp
    await pilot.update({
      "system.active_mech": activeMechUuid,
      "system.last_cloud_update": new Date().toISOString(),
    });
    await deleteStaleItems(staleItems);
    pilot.effectHelper.propagateEffects(true);

    // Reset curr data and render all
    pilot.render();
    if (missingItems.length || missingActors.length) {
      let message = `Partially loaded '${pilot.name}'s new state.`;
      if (missingActors.length) {
        message += ` ${missingActors.length} actors could not be created/updated.`;
      }
      if (missingItems.length) {
        message += ` ${missingItems.length} items could not be found.`;
      }
      message += ` See dialog for details.`;
      ui.notifications!.warn(message, { permanent: true });
      console.warn(`${lp} Some actors and/or items were missed during pilot import:`, missingActors, missingItems);

      let content = "";
      if (missingActors.length) {
        content += `<div><span>The following Actors could not be created or updated:</span>
        <ul>${missingActors.map(i => `<li>${i.name} - ${i.lid}</li>`).join("")}</ul></div>`;
      }
      if (missingItems.length) {
        content += `<div><span>The following Items were not found in the compendium and could not be imported:</span>
        <ul>${missingItems.map(i => `<li>${i.actor} - ${i.lid}</li>`).join("")}</ul>
        <span>Import all necessary LCPs first using the <b>Lancer Compendium Manager</b>.</span></div>`;
      }
      new foundry.applications.api.DialogV2({
        window: { title: `Incomplete Pilot Import`, icon: "fas fa-triangle-exclamation" },
        content,
        buttons: [
          {
            action: "close",
            icon: "fas fa-check",
            label: "Close",
            default: true,
          },
        ],
      }).render(true);
    } else {
      ui.notifications!.info("Successfully loaded pilot new state.");
    }
  } catch (e) {
    console.warn(e);
    ui.notifications!.warn(`Failed to update pilot: ${e instanceof Error ? e.message : e}`, { permanent: true });
  }
}
