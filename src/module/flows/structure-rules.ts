/** A Structure roll of 0, or of 1 with one Structure or less left, destroys the mech. */
export function structureDestroys(result: number, remStruct: number): boolean {
  return result === 0 || (result === 1 && remStruct <= 1);
}

/** Two or more 1s on the dice are a crushing hit: the mech takes the worst result. */
export function isCrushingHit(oneCount: number): boolean {
  return oneCount > 1;
}
