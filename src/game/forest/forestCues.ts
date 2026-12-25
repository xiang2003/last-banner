import type { Beast } from "../../content/lands/forest/beasts";

/** What happens in 千年古森 itself, announced to the views, the sounds and the effects. */
export type ForestCue =
  /** 古樹: one wakes (size = how far its roots reach, value 1: it holds a chest); its roots strike. */
  | "treeWake"
  | "treeRoots"
  /** 荊棘: the hero's blows cut bushes (value = how many). */
  | "brambleCut"
  /** The stones of the secret cry, each like its animal. */
  | `cry${Capitalize<Beast>}`
  /** 森林之友: the white stag sets out (size = how far it runs, value = its heading), and tosses somebody. */
  | "stagRun"
  | "stagToss";
