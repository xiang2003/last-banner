import { describe, expect, it } from "vitest";
import { BOON } from "../content/secrets";
import { CueLog } from "../game/cues";
import { createWeapon } from "../game/weapons";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { FrostShow } from "./FrostShow";
import { FROST_LAND_SHOWS } from "./frostLandShows";

const DT = 1 / 30;

/** The gallery's card `id` for `seconds` (as fxPreview/Arena plays it). */
function watch(id: string, seconds: number) {
  const card = FROST_LAND_SHOWS.find((show) => show.id === id)!;
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const cues = new CueLog();
  const hero = makeHero();
  const [x, z] = card.at ?? [0, 0];
  hero.position.set(x, 0, z);
  const show = new FrostShow(card.frost!, { hero, swarm, cues });
  const weapon = card.weapon && createWeapon(card.weapon.id);
  if (weapon) weapon.level = 5;
  let coldest = 0;
  for (let t = 0; t < seconds; t += DT) {
    time.value += DT;
    const a = t * 2;
    if (swarm.alive < card.crowd)
      swarm.spawnAt(hero.position.x + 5 * Math.cos(a), hero.position.z + 5 * Math.sin(a), 400, 0, x, z);
    hero.update(DT, show.steer() ?? { x: Math.cos(a), z: Math.sin(a) }, time.value);
    show.slide(DT);
    swarm.update(DT, hero.position.x, hero.position.z, 0.5, 0.25);
    const { x: heroX, z: heroZ } = hero.position;
    weapon?.update(DT, { swarm, heroX, heroZ, now: time.value, areaMul: 1, cooldownMul: 1 });
    show.update(DT, time.value, 0.5);
    if (show.frost.cold) coldest += DT;
  }
  return { cues, show, coldest };
}

describe("the gallery's cards of 霜嶺雪原", () => {
  it("in a blizzard the hero gets to a fire in time, round after round", () => {
    const { cues, coldest } = watch("frost-storm", 52);
    expect(cues.count("blizzardBegin")).toBe(2);
    expect(cues.count("fireLit")).toBeGreaterThanOrEqual(2);
    expect(coldest).toBeLessThan(1);
  });

  it("on the ice enemies fall", () => {
    expect(watch("frost-ice", 20).show.frost.slips).toBeGreaterThan(3);
  });

  it("不滅火種 burns whoever comes near", () => {
    const { cues } = watch("frost-ember", 5);
    expect(cues.count("emberBurn")).toBeGreaterThanOrEqual(Math.floor(5 / BOON.undyingEmber.every) - 1);
  });
});
