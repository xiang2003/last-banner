import { describe, expect, it } from "vitest";
import type { RunReport } from "../game/Session";
import { seededRng } from "../util/rng";
import {
  BOUNTY_GOALS,
  BOUNTY_KINDS,
  FULL_CAMP,
  TIERS,
  bountyOf,
  drawPoster,
  isMet,
  postersFor,
  type BountyCamp,
} from "./bounties";
import { EVOLUTIONS, type FormId } from "./evolutions";
import type { FactionId } from "./army";
import type { GeneralId } from "./generals";
import type { HeroId } from "./heroes";
import type { MountId } from "./mounts";
import { PLOY_IDS } from "./ploys";
import { STAGE_IDS, stageDef, type StageId } from "./stages";
import type { WeaponId } from "./upgrades";

/** What a new player has: one hero, one battlefield, nothing won. */
const NEW_CAMP: BountyCamp = {
  heroes: ["commander"],
  stages: ["graveyard"],
  cleared: [],
  factions: ["kingdom", "horde", "dwarf", "sylvan"],
  rankOpen: () => 0,
  floor: 0,
  banners: [],
  rivals: [],
  march: false,
  arena: false,
};

const NOTHING: RunReport = {
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 30,
  kills: 10,
  level: 2,
  elites: 0,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
};

const kindOf = (id: string) => id.split(":")[0];
const formsOf = (weapon: WeaponId) => Object.keys(EVOLUTIONS[weapon]) as FormId[];
const ringOf = (rounds: number) => ({
  rounds,
  seconds: 300,
  vows: [],
  cheers: 0,
  fell: null,
  challenged: rounds > 8,
  arms: [],
});
const stars = (n: number) => [{ id: "snow" as never, score: 1, stars: n }];

/** A run that does just what a poster asks. */
const DEEDS: Record<string, (subject: string, more: string) => Partial<RunReport>> = {
  slay: () => ({ kills: BOUNTY_GOALS.kills }),
  march: () => ({ march: { stops: BOUNTY_GOALS.stops, path: [], master: "ashDuke" as never } }),
  marchEnd: () => ({ won: true, march: { stops: 9, path: [], master: "ashDuke" as never } }),
  ring: () => ({ arena: ringOf(BOUNTY_GOALS.rounds) }),
  ringEnd: () => ({ won: true, arena: ringOf(10) }),
  elites: () => ({ elites: BOUNTY_GOALS.elites }),
  level: () => ({ level: BOUNTY_GOALS.level }),
  forms: () => ({ forms: formsOf("whirl").slice(0, BOUNTY_GOALS.forms) }),
  recruits: () => ({ soldiers: Array.from({ length: BOUNTY_GOALS.recruits }, () => "footman" as never) }),
  rift: () => ({ rifts: stars(1) }),
  mount: () => ({ mounts: ["boneGolem"] }),
  colossus: () => ({ colossi: ["dwarf"] }),
  win: (stage) => ({ won: true, stage: stage as StageId }),
  hero: (hero) => ({ won: true, hero: hero as HeroId }),
  evolve: (weapon) => ({ forms: formsOf(weapon as WeaponId).slice(0, 1) }),
  giant: (faction) => ({ colossi: [faction as FactionId] }),
  beast: (id) => ({ mounts: [id as MountId] }),
  general: (id) => ({ generals: [id as GeneralId] }),
  schemes: () => ({
    ploys: PLOY_IDS.slice(0, BOUNTY_GOALS.schemes).map((id) => ({ id, outcome: "seen" as const })),
  }),
  stars: () => ({ rifts: stars(3) }),
  banner: (stage) => ({ stage: stage as StageId, legacy: { found: null, raised: true, left: null } }),
  rival: (stage) => ({
    stage: stage as StageId,
    rival: { found: null, beaten: true, won: false, slayer: null },
  }),
  rank: (stage, rank) => ({ won: true, stage: stage as StageId, rank: Number(rank) }),
  tower: (floors) => ({ tower: { cleared: Number(floors), fell: 0 } }),
  night: () => ({ endless: true, seconds: BOUNTY_GOALS.night * 60 }),
  swift: (stage) => ({ won: true, stage: stage as StageId, seconds: 600 + BOUNTY_GOALS.swift - 1 }),
  all: () => ({ mounts: ["boneGolem"], colossi: ["dwarf"], rifts: stars(0), generals: ["deathKnight"] }),
  slaughter: () => ({ kills: BOUNTY_GOALS.slaughter }),
};

const EVERY = TIERS.flatMap((tier) => postersFor(tier, FULL_CAMP).map((id) => ({ id, tier })));

describe("懸賞", () => {
  it("has posters of every kind, short enough for the paper", () => {
    expect(new Set(EVERY.map(({ id }) => kindOf(id)))).toEqual(new Set(BOUNTY_KINDS));
    expect(new Set(EVERY.map(({ id }) => id)).size).toBe(EVERY.length);
    for (const { id, tier } of EVERY) {
      const bounty = bountyOf(id);
      expect(bounty.tier).toBe(tier);
      expect(bounty.name.length).toBeLessThanOrEqual(4);
      expect(bounty.text.length).toBeLessThanOrEqual(24);
      expect(bounty.goal).toBeGreaterThan(0);
    }
  });

  it("is met by a run that does what it asks, and by no other", () => {
    for (const { id } of EVERY) {
      const [kind, subject, more] = id.split(":");
      const bounty = bountyOf(id);
      expect(isMet(bounty, NOTHING)).toBe(false);
      expect(isMet(bounty, { ...NOTHING, ...DEEDS[kind](subject, more) })).toBe(true);
    }
  });

  it("counts the fall of the stage's master in endless mode as winning there", () => {
    const run = { ...NOTHING, endless: true, fieldTaken: true, stage: "swamp" as const };
    expect(isMet(bountyOf("win:swamp"), run)).toBe(true);
    expect(isMet(bountyOf("win:abyss"), run)).toBe(false);
    expect(isMet(bountyOf("hero:commander"), run)).toBe(true);
    // Nobody measured how fast he fell there.
    expect(isMet(bountyOf("swift:swamp"), run)).toBe(false);
  });

  it("times the quick kill from the master's arrival, which is at ten minutes everywhere", () => {
    for (const id of STAGE_IDS) {
      const { events, finalBoss } = stageDef(id);
      expect(events.find((e) => e.enemy === finalBoss)?.at).toBe(600);
    }
    const slow = { ...NOTHING, won: true, seconds: 600 + BOUNTY_GOALS.swift + 1 };
    expect(isMet(bountyOf("swift:graveyard"), slow)).toBe(false);
  });

  it("asks a new player only for what is open", () => {
    const asked = TIERS.map((tier) => postersFor(tier, NEW_CAMP));
    // Something to choose from in every tier.
    for (const ids of asked) expect(new Set(ids.map(kindOf)).size).toBeGreaterThan(1);
    const all = asked.flat();
    for (const kind of ["hero", "banner", "rival", "rank", "tower", "night", "slaughter"])
      expect(all.map(kindOf)).not.toContain(kind);
    expect(all.filter((id) => kindOf(id) === "win")).toEqual(["win:graveyard"]);
    expect(all.filter((id) => kindOf(id) === "beast")).toEqual(["beast:boneGolem"]);
    expect(all).not.toContain("giant:demon");
  });

  it("asks for the next rank, and for floors just out of reach", () => {
    const camp: BountyCamp = {
      ...NEW_CAMP,
      stages: STAGE_IDS,
      cleared: STAGE_IDS,
      rankOpen: (id) => (id === "abyss" ? 2 : 1),
      floor: 6,
    };
    const hard = postersFor(2, camp);
    expect(hard).toContain("rank:abyss:2");
    expect(hard).toContain("rank:swamp:1");
    expect(hard.filter((id) => kindOf(id) === "tower")).toEqual(["tower:5", "tower:8"]);
  });

  it("draws another kind than the last, and only what can be done", () => {
    const rng = seededRng(5);
    for (const camp of [NEW_CAMP, FULL_CAMP]) {
      for (const tier of TIERS) {
        const possible = postersFor(tier, camp);
        let last = "";
        for (let k = 0; k < 60; k++) {
          const id = drawPoster(tier, camp, rng, last);
          expect(possible).toContain(id);
          expect(kindOf(id)).not.toBe(kindOf(last));
          last = id;
        }
      }
    }
  });
});
