import type { PackedMountData, PackedWeaponSlotData } from "../util/unpacking/packed-types";

/** Main slots, then extra slots (aux/aux, flex mounts). Each slot keeps its own size. Shared by both Comp/Con importers. */
export function mountSlots(mount: PackedMountData): PackedWeaponSlotData[] {
  return [...mount.slots, ...mount.extra];
}
