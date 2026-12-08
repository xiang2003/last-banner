import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX } from "../../content/enemies";
import { makeHero, makeSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { MODE, type EnemySwarm } from "../EnemySwarm";
import { Hazards } from "../Hazards";
import { STAGES } from "../../content/stages";
import { Eruptions, LAVA_COLOR } from "../Eruptions";
import {
  ASH_DUKE,
  AbyssExecutionerBrain,
  AshDukeBrain,
  DEATH_KNIGHT,
  DeathKnightBrain,
  EXECUTIONER,
  LICH_KING,
  LichKingBrain,
  type BossContext,
} from "./bosses";
import { EnemyAI } from "./EnemyAI";

const DT = 1 / 60;

/** A small world: swarm, hazards, AI and a hero at the origin, stepped together. */
function world() {
  const { swarm, time } = makeSwarm();
  const hazards = new Hazards();
  const ai = new EnemyAI(swarm, hazards);
  const hero = makeHero();
  const eruptions = new Eruptions();
  eruptions.use(STAGES.abyss.eruptions);
  const step = (seconds: number, brain?: { update(c: BossContext, i: number): void; uid: number }) => {
    const ctx: BossContext = {
      swarm,
      hazards,
      eruptions,
      rng: seededRng(4),
      dt: DT,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 10,
    };
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ctx.now = time.value;
      ai.update(DT, time.value, 0, 0, 10);
      if (brain) {
        const i = swarm.indexOf(brain.uid);
        if (i >= 0 && swarm.isAlive(i)) brain.update(ctx, i);
      }
      swarm.update(DT, 0, 0, 0.5, 0.25);
      hazards.update(DT, time.value, hero, undefined, true);
    }
  };
  return { swarm, hazards, hero, step, time };
}

function spawn(swarm: EnemySwarm, id: keyof typeof ENEMY_INDEX, x: number, z: number, hp = 1000): number {
  return swarm.spawnAt(x, z, hp, ENEMY_INDEX[id]);
}

describe("EnemyAI", () => {
  it("a bone archer in range aims along a warning line, then shoots down it", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "boneArcher", 6, 0);
    step(0.1);
    expect(swarm.mode[i]).toBe(MODE.hold);
    expect(hazards.list.some((h) => h.role === "warning" && h.shape === "line")).toBe(true);
    expect(hazards.shotCount).toBe(0);
    step(ENEMIES.boneArcher.windup);
    expect(hazards.shotCount).toBe(1);
  });

  it("a bone rider winds up, then dashes far faster than it walks", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "boneRider", 8, 0);
    step(0.1);
    expect(hazards.list.some((h) => h.role === "warning")).toBe(true);
    const x0 = swarm.x[i];
    step(ENEMIES.boneRider.windup + 0.3);
    expect(swarm.mode[i]).toBe(MODE.dash);
    expect(x0 - swarm.x[i]).toBeGreaterThan(2);
  });

  it("a bone golem announces a slam where its dash ends", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "boneGolem", 7, 0);
    step(0.1);
    const slam = hazards.list.find((h) => h.role === "strike");
    expect(slam?.shape).toBe("circle");
    expect(slam!.x).toBeCloseTo(7 - ENEMIES.boneGolem.dashRange, 0);
  });

  it("a necromancer keeps its distance and raises the dead around it", () => {
    const { swarm, step } = world();
    const n = spawn(swarm, "necromancer", 3, 0);
    const corpse = spawn(swarm, "skeleton", 4, 1, 5);
    swarm.damage(corpse, 99, 0, 0);
    const before = swarm.alive;
    step(1.5);
    expect(swarm.alive).toBeGreaterThan(before);
    step(3);
    const i = swarm.indexOf(swarm.uid[n]);
    expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeGreaterThan(5);
  });

  it("a cultist summoner calls imps from bare ground", () => {
    const { swarm, step } = world();
    spawn(swarm, "cultistSummoner", 3, 0);
    step(1.5);
    expect(aliveOf(swarm, "imp")).toBeGreaterThan(0);
    expect(aliveOf(swarm, "skeleton")).toBe(0);
  });
});

function aliveOf(swarm: EnemySwarm, id: keyof typeof ENEMY_INDEX): number {
  let n = 0;
  for (let j = 0; j < swarm.count; j++) if (swarm.isAlive(j) && swarm.kind[j] === ENEMY_INDEX[id]) n++;
  return n;
}

describe("Bosses", () => {
  it("the Death Knight cleaves three times in a row when the hero is close", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "deathKnight", 3, 0, 1e6);
    const brain = new DeathKnightBrain(swarm.uid[i]);
    let arcs = 0;
    const seen = new Set<number>();
    for (let t = 0; t < DEATH_KNIGHT.every + DEATH_KNIGHT.slashGap * 3 + 0.5; t += 0.1) {
      step(0.1, brain);
      for (const h of hazards.list) {
        if (h.shape === "arc" && !seen.has(h.id)) {
          seen.add(h.id);
          arcs++;
        }
      }
    }
    expect(arcs).toBe(DEATH_KNIGHT.slashes);
  });

  it("the Lich King turns invulnerable behind four necromancers, then brings the storm", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "lichKing", 7, 0, 1000);
    const brain = new LichKingBrain(swarm.uid[i]);
    step(0.1, brain);
    expect(brain.phase).toBe(1);

    swarm.damage(i, 400, 0, 0);
    step(0.1, brain);
    expect(brain.phase).toBe(2);
    expect(swarm.invulnerable[swarm.indexOf(brain.uid)]).toBe(1);
    const necros: number[] = [];
    for (let j = 0; j < swarm.count; j++) {
      if (swarm.isAlive(j) && swarm.kind[j] === ENEMY_INDEX.necromancer) necros.push(swarm.uid[j]);
    }
    expect(necros).toHaveLength(LICH_KING.necromancers);
    // The ward's necromancers stand their ground instead of running from the hero.
    const before = necros.map((uid) => swarm.x[swarm.indexOf(uid)]);
    step(1, brain);
    expect(necros.map((uid) => swarm.x[swarm.indexOf(uid)])).toEqual(before);
    expect(swarm.damage(swarm.indexOf(brain.uid), 1e6, 0, 0)).toBe(false);

    for (const uid of necros) swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    step(0.1, brain);
    expect(brain.phase).toBe(3);
    expect(swarm.invulnerable[swarm.indexOf(brain.uid)]).toBe(0);
    let storm = false;
    for (let t = 0; t < LICH_KING.stormEvery + 0.5 && !storm; t += 0.1) {
      step(0.1, brain);
      storm = hazards.list.some((h) => h.shape === "storm");
    }
    expect(storm).toBe(true);
  });

  it("the Executioner chops twice along a line, then slams around itself; every third time calls imps", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "abyssExecutioner", 3, 0, 1e6);
    const brain = new AbyssExecutionerBrain(swarm.uid[i]);
    const seen = new Set<number>();
    const order: string[] = [];
    const pattern = EXECUTIONER.every + EXECUTIONER.chopGap * EXECUTIONER.chops + 0.5;
    for (let t = 0; t < pattern; t += 0.1) {
      step(0.1, brain);
      for (const h of hazards.list) {
        if (h.role === "strike" && !seen.has(h.id)) {
          seen.add(h.id);
          order.push(h.shape);
        }
      }
    }
    expect(order).toEqual(["line", "line", "circle"]);
    expect(aliveOf(swarm, "imp")).toBe(0);
    for (let t = 0; t < EXECUTIONER.every * 2 + 3 && aliveOf(swarm, "imp") === 0; t += 0.1) step(0.1, brain);
    expect(aliveOf(swarm, "imp")).toBe(EXECUTIONER.summonCount);
  });

  it("the Ash Duke rains meteors, then surges the lava, then judges with crosses of fire", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "ashDuke", 7, 0, 1000);
    const brain = new AshDukeBrain(swarm.uid[i]);
    step(ASH_DUKE.meteorEvery * 0.6 + 0.2, brain);
    expect(brain.phase).toBe(1);
    // One meteor always falls right on the hero.
    expect(hazards.list.some((h) => h.shape === "circle" && Math.hypot(h.x, h.z) < 0.01)).toBe(true);

    swarm.damage(i, 1000 * (1 - ASH_DUKE.surgeAt) + 1, 0, 0);
    hazards.clear();
    step(ASH_DUKE.castTime + 0.2, brain);
    expect(brain.phase).toBe(2);
    expect(aliveOf(swarm, "imp")).toBe(ASH_DUKE.surgeImps);
    expect(hazards.list.filter((h) => h.color === LAVA_COLOR).length).toBeGreaterThan(1);

    swarm.damage(swarm.indexOf(brain.uid), 1000 * (ASH_DUKE.surgeAt - ASH_DUKE.judgementAt), 0, 0);
    hazards.clear();
    step(ASH_DUKE.castTime + 0.2, brain);
    expect(brain.phase).toBe(3);
    expect(hazards.list.filter((h) => h.shape === "line" && h.role === "strike")).toHaveLength(4);
  });
});
