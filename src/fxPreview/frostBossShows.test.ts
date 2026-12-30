import { describe, expect, it } from "vitest";
import type { CueName } from "../game/cues";
import { CueLog } from "../game/cues";
import { Effects } from "../render/Effects";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { BossShow, isLed } from "./BossShow";
import type { FoeLook } from "./FoeShow";
import { FROST_BOSS_SHOWS } from "./frostBossShows";
import { sections } from "./shows";

const DT = 1 / 30;
/** (His body is not looked at here: a crowd animation is all it takes to need no model.) */
const LOOK = { vat: {} } as unknown as FoeLook;

/** Card `id` for `seconds`, with the hero standing where fxPreview/Arena puts them. */
function watch(id: string, seconds: number) {
  const { foe, scene } = FROST_BOSS_SHOWS.find((card) => card.id === id)!;
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const cues = new CueLog();
  const hero = makeHero();
  const show = new BossShow(foe!, LOOK, { hero, swarm, effects: new Effects(), cues }, scene?.left);
  let begun = false;
  for (let t = 0; t < seconds; t += DT) {
    time.value += DT;
    const { x, z } = hero.position;
    hero.update(DT, { x: 0, z: 0 }, time.value);
    swarm.update(DT, x, z, 0.5, 0.25);
    show.update(DT, time.value);
    begun ||= show.begun;
  }
  return { cues, swarm, hero, begun };
}

describe("the gallery's cards of 霜嶺雪原's bosses", () => {
  /** What each has to show again and again. */
  const SHOWN: [id: string, cues: CueName[], seconds: number][] = [
    ["boss-orcSeer", ["frostCall", "frostTotem"], 34],
    ["boss-demolitionMaster", ["frostFuse", "frostBlast"], 30],
    ["boss-demolitionMaster-ride", ["frostRide", "frostBlast"], 40],
    ["boss-thunderWarden", ["frostRod", "frostHum", "frostArc"], 30],
    ["boss-thunderWarden-hammer", ["frostHammer", "frostCatch", "frostCloud"], 40],
  ];

  it.each(SHOWN)("%s shows what it is about, over and over", (id, names, seconds) => {
    const { cues, swarm, hero, begun } = watch(id, seconds);
    for (const name of names) expect(cues.count(name)).toBeGreaterThanOrEqual(2);
    expect(begun).toBe(true);
    // Nobody has been called, and nobody hurt.
    expect(swarm.alive).toBe(1);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("each has one of these, all of them are led by a brain, and they are on the page", () => {
    expect(SHOWN.map(([id]) => id).toSorted()).toEqual(FROST_BOSS_SHOWS.map(({ id }) => id).toSorted());
    expect(FROST_BOSS_SHOWS.every(({ foe }) => isLed(foe!))).toBe(true);
    const ids = sections().flatMap(({ shows }) => shows.map(({ id }) => id));
    expect(ids).toEqual(expect.arrayContaining(FROST_BOSS_SHOWS.map(({ id }) => id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
