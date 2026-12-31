import type { SchoolHost, SchoolRule } from "./school";

/** 安魂曲: the chords are the harp's (heroes/harpist.ts), the sleep the crowd's; whoever is woken is reported here. */
export class Requiem implements SchoolRule {
  /** How many a blow has woken in this run. */
  woken = 0;

  constructor({ swarm, cues }: SchoolHost) {
    swarm.onWake = (i) => {
      this.woken++;
      cues?.emit("dreamBreaks", swarm.x[i], swarm.z[i]);
    };
  }

  update(): void {
    // (The harp has a clock of its own.)
  }

  clear(): void {
    // (…and is cleared with it.)
  }
}
