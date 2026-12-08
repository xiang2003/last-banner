import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { EVOLUTIONS, formsOf } from "../../../content/evolutions";
import { WEAPONS, type WeaponId } from "../../../content/upgrades";
import { makeSwarm } from "../../../test-support/fixtures";
import type { EnemySwarm } from "../../EnemySwarm";
import type { CombatContext, Weapon } from "../Weapon";
import { ArcaneBeam, Singularity, SplittingMissiles } from "./arcane";
import { BallLightning, Overload, Thunderstorm } from "./chain";
import { ClusterBomb, Flamethrower, Meteor } from "./fireball";
import { Blizzard, Permafrost, Shatter } from "./frost";
import { Afterimage, FrenzyEdge, VacuumBlade } from "./gale";
import { HolyCross, JudgmentHammer, Sanctuary } from "./holy";
import { createEvolved } from "./index";
import { Avalanche, Fissure, ThunderGod } from "./quake";
import { BladeStorm, BloodWhirl, RendingWave } from "./whirl";

/** A swarm with still enemies at fixed spots (crowd kind unless given), its query grid built. */
function arena(spots: [number, number][], hp = 1000, kind = 0): EnemySwarm {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, hp, kind);
  settle(swarm);
  return swarm;
}

/** Rebuild the query grid without moving anyone (enemies chase a hero far away, at speed 0 dt). */
function settle(swarm: EnemySwarm): void {
  swarm.update(0, 0, 0, 0.5, 0.25);
}

interface Run {
  now: number;
  healed: number;
}

/** Run weapon `w` for `seconds` with the hero at the origin. */
function run(w: Weapon, swarm: EnemySwarm, seconds: number, state: Run = { now: 0, healed: 0 }): Run {
  const ctx: CombatContext = {
    swarm,
    heroX: 0,
    heroZ: 0,
    now: state.now,
    areaMul: 1,
    cooldownMul: 1,
    heal: (amount) => {
      state.healed += amount;
    },
  };
  for (let t = 0; t < seconds; t += 1 / 60) {
    state.now += 1 / 60;
    ctx.now = state.now;
    w.update(1 / 60, ctx);
    settle(swarm);
  }
  return state;
}

const lost = (swarm: EnemySwarm, i: number, hp = 1000): number => hp - swarm.hp[i];

describe("evolution data", () => {
  it("gives every weapon exactly three forms, each with its own behaviour", () => {
    const seen = new Set<string>();
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const forms = formsOf(id);
      expect(forms).toHaveLength(3);
      for (const form of forms) {
        const w = createEvolved(form);
        expect(w.id).toBe(id);
        expect(w.form).toBe(form);
        seen.add(w.constructor.name);
      }
    }
    expect(seen.size).toBe(3 * Object.keys(WEAPONS).length);
  });
});

describe("旋風劍斬 forms", () => {
  it("劍刃風暴 cuts the band its blades sweep, close in included, and nothing beyond", () => {
    const s = EVOLUTIONS.whirl.bladeStorm.stats;
    const swarm = arena([
      [s.orbit, 0],
      [0, 1], // pressed against the hero
      [s.orbit + s.reach + 1.5, 0],
    ]);
    run(new BladeStorm(), swarm, 2);
    expect(lost(swarm, 0)).toBeGreaterThan(0);
    expect(lost(swarm, 1)).toBeGreaterThan(0);
    expect(lost(swarm, 2)).toBe(0);
  });

  it("裂地斬 sends piercing waves far past the swing", () => {
    const s = EVOLUTIONS.whirl.rendingWave.stats;
    // The first swing's waves go along ±x and ±z; two enemies in a row on +x, beyond the swing.
    const swarm = arena([
      [6, 0],
      [8, 0],
      [5, 5],
    ]);
    run(new RendingWave(), swarm, 1.2);
    expect(lost(swarm, 0)).toBe(s.waveDamage);
    expect(lost(swarm, 1)).toBe(s.waveDamage);
    expect(lost(swarm, 2)).toBe(0);
  });

  it("血之迴旋 heals per enemy cut and stacks bloodlust in a crowd", () => {
    const s = EVOLUTIONS.whirl.bloodWhirl.stats;
    const spots: [number, number][] = Array.from({ length: 6 }, (_, k) => [Math.cos(k) * 2, Math.sin(k) * 2]);
    const swarm = arena(spots, 1e6);
    const w = new BloodWhirl();
    const state = run(w, swarm, 0.5);
    expect(state.healed).toBeCloseTo(6 * s.healPerHit);
    expect(w.stacks).toBe(1);
    run(w, swarm, s.cooldown, state);
    // The second swing hits harder than the first.
    // Health is 32-bit: a hair of rounding at a million.
    expect(lost(swarm, 0, 1e6)).toBeCloseTo(s.damage * (2 + s.stackBonus), 1);
  });
});

describe("火球投擲 forms", () => {
  it("隕石 lands on the crowd after its warning and leaves the ground burning", () => {
    const s = EVOLUTIONS.fireball.meteor.stats;
    const swarm = arena([
      [8, 0],
      [8.5, 0.5],
      [8, 1],
      [-3, 0],
    ]);
    const w = new Meteor();
    const state = run(w, swarm, 0.6 + s.delay * 0.5);
    expect(lost(swarm, 0)).toBe(0);
    run(w, swarm, s.delay, state);
    // The lone enemy nearer the hero is not where the crowd is.
    expect(lost(swarm, 3)).toBe(0);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(s.damage);
    expect(w.burning).toBe(1);
    const afterImpact = swarm.hp[1];
    run(w, swarm, s.burnTick * 2.1, state);
    expect(swarm.hp[1]).toBeLessThan(afterImpact);
  });

  it("連環爆 throws bomblets that reach past the first blast", () => {
    const s = EVOLUTIONS.fireball.clusterBomb.stats;
    // The first bomblet flies along +x from the blast at (6, 0).
    const swarm = arena([
      [6, 0],
      [6 + s.bombletReach, 0],
    ]);
    run(new ClusterBomb(), swarm, 1.6);
    const far = lost(swarm, 1);
    expect(far).toBeGreaterThan(0);
    expect(far % s.bombletDamage).toBe(0);
  });

  it("烈焰噴射 burns the cone in front and spares what is behind", () => {
    const swarm = arena([
      [2.5, 0],
      [4, 0.8],
      [-3, 0],
    ]);
    run(new Flamethrower(), swarm, 1);
    expect(lost(swarm, 0)).toBeGreaterThan(0);
    expect(lost(swarm, 1)).toBeGreaterThan(0);
    expect(lost(swarm, 2)).toBe(0);
  });
});

describe("連鎖閃電 forms", () => {
  it("雷暴 scatters strikes over many different enemies", () => {
    const spots: [number, number][] = Array.from({ length: 8 }, (_, k) => [
      Math.cos(k * 0.8) * 6,
      Math.sin(k * 0.8) * 6,
    ]);
    const swarm = arena(spots);
    run(new Thunderstorm(), swarm, 3);
    let struck = 0;
    for (let i = 0; i < spots.length; i++) if (lost(swarm, i) > 0) struck++;
    expect(struck).toBeGreaterThanOrEqual(6);
  });

  it("球狀閃電 sweeps along its path, zapping enemies beside it", () => {
    const swarm = arena([
      [5, 0],
      [9, 2],
    ]);
    const w = new BallLightning();
    run(w, swarm, 0.55);
    expect(w.inFlight).toBeGreaterThan(0);
    run(w, swarm, 2.5);
    expect(lost(swarm, 1)).toBeGreaterThan(0);
  });

  it("超載 makes every enemy it strikes burst", () => {
    const s = EVOLUTIONS.chain.overload.stats;
    const swarm = arena([
      [3, 0],
      [6, 0],
      [9, 0],
    ]);
    run(new Overload(), swarm, 0.65);
    for (let i = 0; i < 3; i++) expect(lost(swarm, i)).toBeGreaterThanOrEqual(s.damage + s.burstDamage);
  });
});

describe("冰霜新星 forms", () => {
  it("永凍領域 keeps grinding everything inside the aura", () => {
    const s = EVOLUTIONS.frost.permafrost.stats;
    const swarm = arena([
      [2, 0],
      [s.radius + 1, 0],
    ]);
    run(new Permafrost(), swarm, 2.1);
    expect(lost(swarm, 0)).toBe(s.damage * 5);
    expect(lost(swarm, 1)).toBe(0);
  });

  it("碎冰 shatters its kills, and the shards set off more shatters beyond the nova", () => {
    const s = EVOLUTIONS.frost.shatter.stats;
    const inner: [number, number][] = [
      [s.radius - 0.8, 0],
      [-(s.radius - 0.8), 0],
    ];
    // Outside the nova but within a shard's reach of the inner ones, and weak enough to die to it.
    const outer: [number, number][] = [
      [s.radius + 0.9, 0],
      [-(s.radius + 0.9), 0],
    ];
    const swarm = arena([...inner, ...outer], 20);
    const w = new Shatter();
    run(w, swarm, 1.05);
    expect(w.lastShatters).toBe(4);
    for (let i = 0; i < 4; i++) expect(swarm.isAlive(i)).toBe(false);
  });

  it("暴風雪 rages on the crowd for seconds, away from the hero", () => {
    const s = EVOLUTIONS.frost.blizzard.stats;
    const swarm = arena([
      [7, 0],
      [7.5, 0.5],
    ]);
    const w = new Blizzard();
    const state = run(w, swarm, 0.7);
    expect(w.active).toBe(1);
    run(w, swarm, s.duration, state);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(s.damage * (s.duration / s.tick - 1));
  });
});

describe("奧術飛彈 forms", () => {
  it("分裂飛彈 hits harder than its missiles alone: the halves add damage", () => {
    const s = EVOLUTIONS.arcane.splitting.stats;
    const swarm = arena([
      [4, 0],
      [4, 2],
      [5, -1.5],
    ]);
    run(new SplittingMissiles(), swarm, 1.5);
    const total = lost(swarm, 0) + lost(swarm, 1) + lost(swarm, 2);
    expect(total).toBeGreaterThan(s.count * s.damage);
  });

  it("奧術光束 burns through a whole line of enemies and nothing off it", () => {
    const swarm = arena([
      [3, 0],
      [6, 0],
      [9, 0],
      [3, 3],
    ]);
    run(new ArcaneBeam(), swarm, 1);
    expect(lost(swarm, 0)).toBeGreaterThan(0);
    expect(lost(swarm, 1)).toBeGreaterThan(0);
    expect(lost(swarm, 2)).toBeGreaterThan(0);
    expect(lost(swarm, 3)).toBe(0);
  });

  it("虛空奇點 drags enemies toward its centre, then bursts", () => {
    const swarm = arena([
      [6, 0],
      [6.4, 0.4],
      [6, 3.5],
    ]);
    const w = new Singularity();
    run(w, swarm, 2);
    expect(w.active).toBe(1);
    expect(Math.hypot(swarm.x[2] - 6, swarm.z[2])).toBeLessThan(3.2);
    // Arrives after ~0.9 s, lasts its life, then collapses (a second one may be on its way by then).
    run(w, swarm, 3);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(EVOLUTIONS.arcane.singularity.stats.finalDamage);
  });
});

describe("聖光審判 forms", () => {
  it("聖光十字 hits along its arms but not between them", () => {
    const s = EVOLUTIONS.holy.holyCross.stats;
    const swarm = arena([
      [-3, 0], // decoys: nearer, so they take two of the three marks
      [0, -3.5],
      [4, 0], // the third mark
      [4, 3.2], // on the cross's arm from (4, 0), not marked itself
      [6, 2], // between the arms
    ]);
    run(new HolyCross(), swarm, 1 + s.delay + 0.05);
    expect(lost(swarm, 3)).toBe(s.damage);
    expect(lost(swarm, 4)).toBe(0);
  });

  it("聖域 heals the hero standing in it and burns enemies that enter", () => {
    const s = EVOLUTIONS.holy.sanctuary.stats;
    const swarm = arena([
      [2, 0],
      [s.radius + 2, 0],
    ]);
    const state = run(new Sanctuary(), swarm, 1.4);
    expect(state.healed).toBeGreaterThanOrEqual(s.heal * 2);
    expect(lost(swarm, 0)).toBeGreaterThan(0);
    expect(lost(swarm, 1)).toBe(0);
  });

  it("審判之錘 picks the elite over a nearer crowd and hits it alone, hard", () => {
    const s = EVOLUTIONS.holy.hammer.stats;
    const { swarm } = makeSwarm({ knockback: 0 });
    swarm.spawnAt(2, 0, 1000, 0);
    const elite = swarm.spawnAt(8, 0, 5000, ENEMY_INDEX.boneGolem);
    settle(swarm);
    run(new JudgmentHammer(), swarm, 0.8 + s.delay + 0.05);
    expect(lost(swarm, elite, 5000)).toBe(s.damage);
    expect(lost(swarm, 0)).toBe(0);
  });
});

describe("疾風連斬 forms", () => {
  it("殘影連斬 cuts the same cone again with its afterimages", () => {
    const s = EVOLUTIONS.gale.afterimage.stats;
    const swarm = arena([[1.5, 0]]);
    const w = new Afterimage();
    run(w, swarm, 0.32);
    expect(lost(swarm, 0)).toBeCloseTo(s.damage);
    expect(w.pending).toBe(s.echoes);
    run(w, swarm, s.echoDelay * s.echoes + 0.02, { now: 0.32, healed: 0 });
    expect(lost(swarm, 0)).toBeCloseTo(s.damage * (1 + s.echoes * s.echoDamage));
  });

  it("真空刃 throws a blade that cuts a whole line far past the slash", () => {
    const s = EVOLUTIONS.gale.vacuumBlade.stats;
    const swarm = arena([
      [1.5, 0],
      [6, 0],
      [8.5, 0],
      [6, 4],
    ]);
    const w = new VacuumBlade();
    run(w, swarm, 0.32);
    expect(w.inFlight).toBeGreaterThan(0);
    run(w, swarm, 1, { now: 0.32, healed: 0 });
    expect(lost(swarm, 1)).toBeGreaterThanOrEqual(s.bladeDamage);
    expect(lost(swarm, 2)).toBeGreaterThanOrEqual(s.bladeDamage);
    expect(lost(swarm, 3)).toBe(0);
  });

  it("狂刃亂舞 stacks while it keeps cutting, and the stacks fade when it stops", () => {
    const s = EVOLUTIONS.gale.frenzyEdge.stats;
    const swarm = arena([[1.5, 0]], 1e9);
    const w = new FrenzyEdge();
    const state = run(w, swarm, 3);
    expect(w.stacks).toBeGreaterThan(5);
    swarm.crumble();
    settle(swarm);
    run(w, swarm, s.keep + 0.5, state);
    expect(w.stacks).toBe(0);
  });
});

describe("雷錘震地 forms", () => {
  it("地裂 opens fissures that hurt far beyond the slam, along their lines only", () => {
    const s = EVOLUTIONS.quake.fissure.stats;
    const swarm = arena([
      [1, 0],
      [6, 0],
      [6 * Math.cos(Math.PI / 6), 6 * Math.sin(Math.PI / 6)],
    ]);
    const w = new Fissure();
    run(w, swarm, 1.3);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(s.damage);
    expect(lost(swarm, 1)).toBe(s.lineDamage);
    expect(lost(swarm, 2)).toBe(0);
  });

  it("雷神之錘 calls lightning on the enemies around the slam", () => {
    const s = EVOLUTIONS.quake.thunderGod.stats;
    const swarm = arena([
      [1, 0],
      [5, 0],
      [0, -6],
    ]);
    run(new ThunderGod(), swarm, 0.85);
    expect(lost(swarm, 0)).toBe(s.damage + s.boltDamage);
    expect(lost(swarm, 1)).toBe(s.boltDamage);
    expect(lost(swarm, 2)).toBe(s.boltDamage);
  });

  it("山崩 reaches much further and leaves its targets exposed", () => {
    const s = EVOLUTIONS.quake.avalanche.stats;
    const swarm = arena([[4, 0]]);
    run(new Avalanche(), swarm, 0.85);
    expect(lost(swarm, 0)).toBe(s.damage);
    expect(swarm.isExposed(0) || swarm.isRooted(0)).toBe(true);
  });
});
