import type { Stage } from "../../content/stages";
import { Brambles } from "./Brambles";
import { Eldertrees } from "./Eldertrees";

/** Tall scenery keeps this far (m) from a great old tree, whose ring must stay free to walk; low plants less. */
const RING = 5;
const TRUNK = 2.2;
/** What is spaced wider than this (m) is tall. */
const TALL = 2;

/**
 * Where a battlefield's scenery may not grow: on a great old tree or its ring, and in the brambles.
 * `spacing`: how far apart pieces of that kind stand (trees far, grass not at all). Undefined: anywhere.
 */
export function groundTaken(stage: Stage): ((x: number, z: number, spacing: number) => boolean) | undefined {
  if (!stage.eldertrees && !stage.brambles) return undefined;
  const trees = new Eldertrees();
  const brambles = new Brambles(trees);
  trees.use(stage.eldertrees);
  brambles.use(stage.brambles);
  return (x, z, spacing) => {
    let taken = false;
    trees.forEachTree(x, z, spacing > TALL ? RING : TRUNK, () => (taken = true));
    if (!taken && spacing > 0) brambles.forEachBush(x, z, 1.2, () => (taken = true));
    return taken;
  };
}
