import type { Stage } from "../../content/stages";
import { Fires } from "./Fires";
import { Ice, shoreAt } from "./Ice";

/** Tall scenery keeps this far (m) from a brazier, low plants less: its circle is a place to fight in. */
const TALL_FROM = 3.4;
const LOW_FROM = 1.7;
/** What is spaced wider than this (m) is tall; trees keep off the shore as well. */
const TALL = 2;
const BANK = 1.2;

/**
 * Where 霜嶺雪原's scenery may not grow: by a brazier, and on the ice. `spacing`: how far apart pieces of
 * that kind stand (trees far, grass not at all). Undefined: this battlefield has neither.
 */
export function frostTaken(stage: Stage): ((x: number, z: number, spacing: number) => boolean) | undefined {
  if (!stage.frost) return undefined;
  const fires = new Fires();
  const ice = new Ice(fires);
  fires.use(stage.frost.fires);
  ice.use(stage.frost.ice);
  const widest = Math.max(stage.frost.ice.radius[1], stage.frost.ice.giant[2]);
  return (x, z, spacing) => {
    let taken = false;
    fires.forEachFire(x, z, spacing > TALL ? TALL_FROM : LOW_FROM, () => (taken = true));
    if (taken) return true;
    const bank = spacing > TALL ? BANK : 0;
    ice.forEachLake(x, z, widest + bank, (lx, lz, r, turn) => {
      const far = r * shoreAt(Math.atan2(z - lz, x - lx), turn) + bank;
      if ((lx - x) ** 2 + (lz - z) ** 2 < far * far) taken = true;
    });
    return taken;
  };
}
