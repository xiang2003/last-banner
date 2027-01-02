import { describe, expect, it } from "vitest";
import { openedFactions, openedSoldiers, openedWeapons } from "../../content/armory";
import { HERO_IDS } from "../../content/heroes";
import { STAGE_IDS } from "../../content/stages";
import { taleBoosts, TALES } from "../../content/tales";
import { again, makeField, record, type Plan } from "../../test-support/tapes";
import { TICKS } from "./tape";

/**
 * 重演 over whole runs, one after the other in the same window, as somebody plays them: whatever a run leaves
 * behind for the next one shows here as a tape that goes astray. Every new system of the game has to pass it.
 */
const STRONG = {
  heroHpMul: 9,
  soldierHpMul: 4,
  soldierDamageMul: 3,
  rerolls: 6,
  banishes: 4,
  startSkillPicks: 2,
  startSoldierPicks: 2,
  factions: openedFactions(STAGE_IDS),
  soldiers: openedSoldiers(STAGE_IDS),
  weapons: openedWeapons(STAGE_IDS),
  cleared: STAGE_IDS,
};
const PLANS: Record<string, Plan[]> = {
  battlefields: [
    { hero: "paladin", stage: "graveyard", seconds: 620 },
    { hero: "commander", stage: "abyss", seconds: 420, mode: { rank: 7 } },
    { hero: "harpist", stage: "swamp", seconds: 420 },
    { hero: "blademaster", stage: "heaven", seconds: 420, mode: { rank: 7 } },
  ],
  far: [
    { hero: "sapper", stage: "citadel", seconds: 620 },
    { hero: "dancer", stage: "forest", seconds: 420, mode: { rank: 7 } },
    { hero: "lich", stage: "frost", seconds: 420 },
  ],
  "other ways": [
    { mode: { march: ["graveyard", "abyss", "swamp"] }, seconds: 600 },
    { mode: { arena: { vows: [], champion: null } }, seconds: 240 },
    { mode: { throne: { grade: 2 } }, seconds: 240 },
    { hero: "lich", mode: { sand: { grade: 0, lands: ["abyss", "swamp", "citadel"] } }, seconds: 400 },
    {
      hero: "paladin",
      mode: {
        raid: {
          grade: 1,
          lands: ["abyss", "swamp", "citadel"],
          guards: ["lich", "gambler", "harpist", "thane"],
          posts: { records: 2, armory: 1, stable: 3, smithy: 1, unlocks: 1, codex: 2, den: 2, banner: 1 },
        },
      },
      seconds: 300,
    },
    { stage: "citadel", endless: true, seconds: 700 },
  ],
  // (An ordinary run comes last: no story may leave anything behind for it.)
  stories: [
    ...HERO_IDS.map((hero) => ({
      hero,
      stage: TALES[hero].land,
      mode: { tale: true },
      boosts: taleBoosts(hero),
      seconds: 220,
    })),
    { hero: "commander", stage: "graveyard", seconds: 200 },
  ],
};

describe("重演 of whole runs", () => {
  it.concurrent.each(Object.entries(PLANS))(
    "plays each of a chain of them again: %s",
    async (_, plans) => {
      const field = makeField(3);
      const shown = plans.flatMap((plan, k) => {
        const { tape, states } = record(field, { boosts: STRONG, ...plan }, 20 + k);
        const long = tape.length / TICKS > 60;
        return [makeField(40 + k), field].map((where) => {
          const { player, state } = again(where, tape);
          return { plan, long, astray: player.astray, same: state === states.at(-1) };
        });
      });
      expect(shown).toEqual(shown.map(({ plan }) => ({ plan, long: true, astray: false, same: true })));
    },
    600_000,
  );
});
