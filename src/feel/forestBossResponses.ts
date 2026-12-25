import type { ForestBossCue } from "../game/forestBossCues";
import type { CueResponse } from "./responses";

/** How 千年古森's bosses are heard; spread into RESPONSES. Every season has a phrase of its own. */
export const FOREST_BOSS_RESPONSES: Record<ForestBossCue, CueResponse> = {
  harpBegins: { sound: "harpBegins" },
  harpString: { sound: "harpString" },
  harpSnaps: { sound: "harpSnaps" },
  seasonSpring: { sound: "seasonSpring" },
  seasonSummer: { sound: "seasonSummer" },
  seasonAutumn: { sound: "seasonAutumn" },
  seasonWinter: { sound: "seasonWinter" },
  groveNoon: { sound: "groveNoon" },
  groveGust: { sound: "groveGust" },
  groveRoot: { sound: "groveRoot" },
  saplingSprouts: {},
  saplingTrodden: { sound: "saplingTrodden" },
  starStep: { sound: "colossusSweep" },
  pirouette: { sound: "generalFeathers" },
  shotBack: { sound: "shieldHit" },
};
