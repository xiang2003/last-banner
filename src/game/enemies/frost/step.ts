import type { Step } from "../ways";
import type { Lane } from "./boarRider";
import type { IceWalls } from "./IceWalls";
import type { Snowballs } from "./Snowballs";
import type { Wedges } from "./Wedges";

export { FELLED, LOST, OWN, STRIKE, aimed, beat, claim, find, flying, strike } from "../ways";

/** What everybody of the frost's crowd knows in a step. */
export interface FrostStep extends Step {
  /** Where the boars run. */
  readonly lanes: Lane[];
  readonly ice: IceWalls;
  readonly balls: Snowballs;
  readonly wedges: Wedges;
}
