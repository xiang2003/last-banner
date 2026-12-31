import type { SchoolRule } from "./school";

/** 行軍曲: the harp plays it and the army strikes to it (heroes/harpist.ts); the school itself has nothing to do. */
export class Anthem implements SchoolRule {
  update(): void {
    // (The harp has a clock of its own.)
  }

  clear(): void {
    // (…and is cleared with it.)
  }
}
