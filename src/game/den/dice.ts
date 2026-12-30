import type { Dice } from "../../content/den";
import type { Rng } from "../../util/rng";

const face = (rng: Rng) => 1 + Math.floor(rng() * 6);

/** Three dice as they lie under the cup. */
export const throwDice = (rng: Rng): Dice => [face(rng), face(rng), face(rng)];

export const pointsOf = (dice: Dice): number => dice[0] + dice[1] + dice[2];
