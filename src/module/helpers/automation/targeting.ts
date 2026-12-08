import type { LancerActor } from "../../actor/lancer-actor";
import type { SystemTemplates } from "../../system-template";

export function getTargets(): LancerActor[] {
  const targets = game.user!.targets;
  const ret: LancerActor[] = [];
  targets.forEach(token => {
    ret.push(token.actor!);
  });

  return ret;
}

export async function checkForHit(tech: boolean, roll: Roll, target: LancerActor): Promise<boolean> {
  let sysData = (target as any).system as SystemTemplates.actor_universal;
  // 0 means "no value" in Lancer data (see deployable import); Smart treats missing E-Defense as 8
  let def: number = tech ? sysData.edef || 8 : sysData.evasion || 5;
  return (roll.total ?? 0) >= def;
}

// Quickly computes the distance between two tokens as a number of grid units
// TODO: Make it size aware, using the token.document.system.size if it exists? Prefer htss size
export function gridDist(token1: Token.Implementation, token2: Token.Implementation) {
  // BaseGrid types measurePath as (never, never); every concrete grid shares the 2D signature
  return (canvas!.grid as foundry.grid.SquareGrid).measurePath([token1.center, token2.center]).distance;
}
