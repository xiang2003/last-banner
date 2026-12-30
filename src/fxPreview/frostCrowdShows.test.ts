import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../content/enemies";
import type { FrostCrowdCue } from "../game/enemies/frost/frostCues";
import { CueLog } from "../game/cues";
import type { Effects } from "../render/Effects";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { FoeShow, type FoeLook } from "./FoeShow";
import { FROST_CROWD_SHOWS } from "./frostCrowdShows";
import { sections } from "./shows";

const DT = 1 / 30;
/** (Its body is not looked at here: a crowd animation is all it takes to need no model.) */
const LOOK = { vat: {} } as unknown as FoeLook;

/** Card `id` for `seconds`, with the hero standing or running as fxPreview/Arena lets them. */
function watch(id: string, seconds: number) {
  const show = FROST_CROWD_SHOWS.find((card) => card.id === id)!;
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const cues = new CueLog();
  const hero = makeHero();
  const parts = { hero, swarm, effects: undefined as unknown as Effects, cues };
  const foe = new FoeShow(show.foe!, LOOK, parts, show.scene);
  for (let t = 0; t < seconds; t += DT) {
    time.value += DT;
    const a = show.runs ? (time.value * hero.speed) / (show.runs as number) : 0;
    hero.update(DT, show.runs ? { x: Math.cos(a), z: Math.sin(a) } : { x: 0, z: 0 }, time.value);
    const { x, z } = hero.position;
    swarm.update(DT, x, z, 0.5, 0.25);
    foe.update(DT, time.value);
  }
  return { cues, swarm };
}

describe("the gallery's cards of 霜嶺雪原's crowd", () => {
  /** What each has to show again and again. */
  const SHOWN: [id: string, cue: FrostCrowdCue | "strike", seconds: number][] = [
    ["foe-frostGrunt-wedge", "wedgeBreaks", 18],
    ["foe-frostGrunt", "strike", 14],
    ["foe-dwarfMiner", "minerUp", 14],
    ["foe-iceAxer", "axeBounce", 14],
    ["foe-frostShaman-wall", "iceWall", 14],
    ["foe-frostShaman", "frostBreath", 14],
    ["foe-boarRider", "boarStuck", 18],
    ["foe-ramRider", "ramLands", 14],
    ["foe-mountainBrute-ball", "ballBursts", 20],
    ["foe-mountainBrute", "bruteBeats", 14],
  ];

  it.each(SHOWN)("%s shows what it is about, over and over", (id, cue, seconds) => {
    expect(watch(id, seconds).cues.count(cue)).toBeGreaterThanOrEqual(2);
  });

  it("each has one of these, and no two have the same name", () => {
    expect(SHOWN.map(([id]) => id).toSorted()).toEqual(FROST_CROWD_SHOWS.map(({ id }) => id).toSorted());
    expect(new Set(FROST_CROWD_SHOWS.map(({ name }) => name)).size).toBe(FROST_CROWD_SHOWS.length);
  });

  it("the shaman's two cards show one thing each, and so do the giant's", () => {
    expect(watch("foe-frostShaman-wall", 14).cues.count("frostBreath")).toBe(0);
    expect(watch("foe-frostShaman", 14).cues.count("iceWall")).toBe(0);
    expect(watch("foe-mountainBrute-ball", 14).cues.count("bruteBeats")).toBe(0);
    expect(watch("foe-mountainBrute", 14).cues.count("ballForms")).toBe(0);
  });

  it("the snowball takes somebody along", () => {
    const { cues, swarm } = watch("foe-mountainBrute-ball", 20);
    expect(cues.count("ballSwallows")).toBeGreaterThanOrEqual(2);
    expect(swarm.kind.subarray(0, swarm.count)).toContain(ENEMY_INDEX.dwarfMiner);
  });

  it("nobody of them is on the page as long as their battlefield cannot be met", () => {
    const ids = sections().flatMap(({ shows }) => shows.map(({ id }) => id));
    const own = FROST_CROWD_SHOWS.filter(({ id }) => ids.includes(id));
    expect([0, FROST_CROWD_SHOWS.length]).toContain(own.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
