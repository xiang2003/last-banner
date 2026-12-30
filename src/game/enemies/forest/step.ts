import type { Step } from "../ways";
import type { Bond } from "./leafSeer";
import type { Herd } from "./stagRider";
import type { Thorns } from "./Thorns";

export { FELLED, LOST, OWN, STRIKE, aimed, beat, claim, find, flying, strike } from "../ways";

/** What everybody of the forest's crowd knows in a step. */
export interface ForestStep extends Step {
  readonly thorns: Thorns;
  /** How many saplings have become trees. */
  grown: number;
  /** Whom the seers look after. */
  readonly bonds: Bond[];
  /** The riders who came together. */
  readonly herds: Herd[];
  /** Giants whose crown has been shaken out, by uid. */
  readonly shaken: number[];
}
