import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BALANCE } from "../content/balance";
import { HOSTS, type RoleId } from "../content/throne";
import { CueLog, type CueName } from "../game/cues";
import { createWeapon } from "../game/weapons";
import { Effects } from "../render/Effects";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { ThroneShow } from "./ThroneShow";
import { THRONE_SHOWS } from "./throneShows";

const DT = 1 / 30;
/** Two times over, whatever the card. */
const TWICE = 29;

/** The gallery's card `id` for `seconds` (as fxPreview/Arena plays it). */
function watch(id: string, seconds = TWICE) {
  const card = THRONE_SHOWS.find((show) => show.id === id)!;
  const rng = seededRng(5);
  const { swarm, time } = makeGameSwarm(rng);
  const cues = new CueLog();
  const hero = makeHero();
  const effects = new Effects();
  const show = new ThroneShow(card.throne!, { hero, swarm, effects, cues, time }, new Map());
  const weapon = card.weapon && createWeapon(card.weapon.id);
  if (weapon) weapon.level = card.level ?? 5;
  swarm.onDeath = (x, z, _kind, i) => show.fell(i, x, z);
  const came = new Set<string>();
  let dumb = 0;
  for (let t = 0; t < seconds; t += DT) {
    const now = (time.value += DT);
    const a = (now * hero.speed) / 3.4;
    hero.update(DT, show.steer(card.runs ? { x: Math.cos(a), z: Math.sin(a) } : { x: 0, z: 0 }), now);
    show.update(DT, now);
    const { x, z } = hero.position;
    const way = rng() * Math.PI * 2;
    if (swarm.alive < card.crowd)
      swarm.spawnAt(x + Math.cos(way) * 6, z + Math.sin(way) * 6, 300 * (card.tough ?? 1), 0, x, z);
    swarm.update(DT, x, z, BALANCE.hero.radius, BALANCE.enemy.contactReach);
    if (show.sealed) dumb += DT;
    else weapon?.update(DT, { swarm, heroX: x, heroZ: z, now, areaMul: 1, cooldownMul: 1 });
    effects.update(DT, x, z);
    for (const who of show.present) came.add(who);
  }
  return { cues, came, dumb, hero };
}

describe("the gallery's cards of 換你當魔王", () => {
  // (The marks over heads and chests are drawn on a canvas.)
  beforeEach(() => {
    const context = {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => undefined,
    };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(THRONE_SHOWS.filter(({ throne }) => throne!.card in HOSTS.graveyard.roles))(
    "$name: they come out of the ground, time after time",
    ({ id, throne }) => {
      const { cues, came } = watch(id);
      expect(cues.count("thronePool")).toBeGreaterThanOrEqual(2);
      expect(cues.count("throneLeap")).toBeGreaterThanOrEqual(2);
      expect([...came]).toContain(HOSTS[throne!.land].roles[throne!.card as RoleId]);
    },
  );

  it.each<[string, CueName, number]>([
    ["throne-snare", "throneSnare", 4],
    ["throne-mimic", "throneBite", 3],
    ["throne-drum", "throneDrum", 2],
    ["throne-seal", "throneSeal", 3],
    ["throne-burst", "throneBurst", 12],
    ["throne-master", "throneMaster", 2],
    ["throne-graves", "throneRise", 6],
    ["throne-fissure", "throneArt", 3],
    ["throne-mire", "throneArt", 2],
    ["throne-judgement", "throneArt", 3],
    ["throne-siege", "throneArt", 3],
    ["throne-thorns", "throneArt", 2],
    ["throne-hail", "throneArt", 3],
  ])("%s shows what it is about", (id, cue, times) => {
    expect(watch(id).cues.count(cue)).toBeGreaterThanOrEqual(times);
  });

  it("封印 keeps the weapon still, and the prey never falls", () => {
    const { dumb } = watch("throne-seal");
    expect(dumb).toBeGreaterThan(14);
    expect(watch("throne-master").hero.alive).toBe(true);
  });

  it("every card has a name of its own", () => {
    expect(new Set(THRONE_SHOWS.map(({ id }) => id)).size).toBe(THRONE_SHOWS.length);
    expect(new Set(THRONE_SHOWS.map(({ name }) => name)).size).toBe(THRONE_SHOWS.length);
  });
});
