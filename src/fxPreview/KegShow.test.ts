import { describe, expect, it } from "vitest";
import { BALANCE, enemyHpAt } from "../content/balance";
import { CueLog, type Cues } from "../game/cues";
import { createWeapon } from "../game/weapons";
import type { CombatContext } from "../game/weapons/Weapon";
import { Effects } from "../render/Effects";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { KegShow } from "./KegShow";
import { heroShow } from "./shows";

const DT = 1 / 30;

/** The sapper's card for so many seconds, as fxPreview/Arena stages it (but for his soldiers). */
function watch(seconds: number, seed: number) {
  const card = heroShow("sapper");
  const rng = seededRng(seed);
  const { swarm, time } = makeGameSwarm(rng);
  const hero = makeHero();
  const log = new CueLog();
  const effects = new Effects();
  const hp = enemyHpAt(420);
  const show = new KegShow(card.hero!, { hero, swarm, cues: log, effects, baseHp: () => hp });
  const weapon = createWeapon(card.weapon!.id);
  weapon.level = 5;
  const cues: Cues = {
    emit: (...moment) => {
      log.emit(...moment);
      show.heard(...moment);
    },
  };
  const ctx: CombatContext = { swarm, cues, heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 1 };
  swarm.onDeath = (x, z, _kind, i) => show.fell(x, z, i);
  for (let t = 0; t < seconds; t += DT) {
    const a = (t * hero.speed) / 3.4;
    hero.update(DT, { x: Math.cos(a), z: Math.sin(a) }, t);
    const { x, z } = hero.position;
    const way = rng() * Math.PI * 2;
    if (swarm.alive < card.crowd)
      swarm.spawnAt(x + Math.cos(way) * 8, z + Math.sin(way) * 7, hp * card.tough!, 0, x, z);
    time.value += DT;
    swarm.update(DT, x, z, BALANCE.hero.radius, BALANCE.enemy.contactReach);
    ctx.heroX = x;
    ctx.heroZ = z;
    ctx.now = time.value;
    weapon.update(DT, ctx);
    show.update(DT);
    effects.update(DT, x, z);
  }
  return { log, show };
}

describe("the gallery's card of 連環引信", () => {
  it("shows chains, one after the other, and kicks as he runs round", () => {
    const seen = [1, 2, 3].map((seed) => {
      const { log, show } = watch(30, seed);
      const longest = Math.max(...log.list.filter((m) => m.name === "kegBlast").map((m) => m.value));
      return { bursts: show.kegs.bursts, longest, kicks: log.count("kegKick") };
    });
    for (const { bursts, longest, kicks } of seen) {
      expect(bursts).toBeGreaterThan(15);
      expect(longest).toBeGreaterThanOrEqual(3);
      expect(kicks).toBeGreaterThan(1);
    }
  });
});
