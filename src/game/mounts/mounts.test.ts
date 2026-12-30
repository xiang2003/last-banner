import { describe, expect, it } from "vitest";
import { BALANCE, enemyHpAt } from "../../content/balance";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { TENTH } from "../../content/lands/frost/ways";
import { isMount, MOUNT, MOUNT_IDS, MOUNTS, STRIDES, TRAMPLE, type MountId } from "../../content/mounts";
import { STAGE_IDS } from "../../content/stages";
import { stageEnemies } from "../../content/stageEnemies";
import { place } from "../../test-support/fixtures";
import { DT, goIn, makeRun, rise, step, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";

const EAST = { x: 1, z: 0 };
const WEST = { x: -1, z: 0 };

/** An empty field: nobody comes, and the hero has neither weapons nor soldiers. */
function field(stage: Parameters<typeof makeRun>[0] = "graveyard"): Run {
  const run = makeRun(stage, false);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  // Nor does anything it kills teach it: no draft gives it a weapon after all.
  run.gems.drop = () => undefined;
  step(run);
  run.swarm.clear();
  run.cues.clear();
  return run;
}

/** An enemy at (x, z) of the hero, rooted there unless `free`. */
function enemy(
  run: Run,
  x: number,
  z: number,
  { hp = 1e6, free = false, kind = "skeleton" as EnemyId } = {},
): number {
  const { swarm, hero } = run;
  const i = swarm.spawnAt(0, 0, hp, ENEMY_INDEX[kind]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  if (!free) swarm.root(i, 1e9);
  return i;
}

/** A giant falls at (x, z) of the hero. */
function fell(run: Run, id: EnemyId = "boneGolem", x = 5, z = 0): void {
  run.swarm.damage(enemy(run, x, z, { hp: 5, kind: id }), 10, 0, 0);
}

/** On the back of `id`, with nobody else around, nor the chest it left (there might be a weapon in it). */
function mounted(id: MountId): Run {
  const run = field();
  fell(run, id, 1, 0);
  wait(run, MOUNT.kneels + 2 * DT);
  expect(run.session.mounts.riding).toBe(id);
  run.session.chests.clear();
  run.swarm.clear();
  run.cues.clear();
  return run;
}

const lost = (run: Run, i: number) => run.swarm.maxHp[i] - run.swarm.hp[i];
const worth = (run: Run) => enemyHpAt(run.session.elapsed);

describe("a beaten giant", () => {
  it("each battlefield has one of its own", () => {
    for (const stage of STAGE_IDS) {
      const giants = stageEnemies(stage).filter((id) => isMount(id));
      expect({ stage, some: giants.length > 0 }).toEqual({ stage, some: true });
    }
    for (const id of MOUNT_IDS) expect(ENEMIES[id]).toMatchObject({ elite: true });
  });

  it("goes down on its knees where it fell, and everything else about its death stays", () => {
    const run = field();
    const { session, swarm, hero, cues } = run;
    const { kills } = session;
    fell(run);
    expect(session.mounts.kneeling).toMatchObject({ id: "boneGolem", x: hero.position.x + 5 });
    expect(session.kills).toBe(kills + 1);
    expect(session.announcement).toContain("骨魔像");
    // Its body is not the swarm's any more, not even as a corpse.
    step(run);
    expect(swarm.count).toBe(0);
    // Its chest lies behind it, not under its feet.
    expect(session.chests.count).toBe(1);
    expect(session.chests.x(0) - (hero.position.x + 5)).toBeGreaterThan(1.5);
    expect(cues.count("mountKneel")).toBe(1);
  });

  it("nobody else kneels: common enemies, the mini-boss and the stage's master die", () => {
    const run = field();
    for (const id of Object.keys(ENEMIES) as EnemyId[]) {
      if (isMount(id)) continue;
      fell(run, id);
      expect({ id, kneels: run.session.mounts.kneeling !== null }).toEqual({ id, kneels: false });
    }
  });

  it("lets the hero up once it is down, not before, and only from near", () => {
    const run = field();
    const { mounts } = run.session;
    fell(run, "boneGolem", 1, 0);
    wait(run, MOUNT.kneels - 3 * DT);
    expect(mounts.riding).toBeNull();
    wait(run, 6 * DT);
    expect(mounts.riding).toBe("boneGolem");
    expect(run.cues.count("mountUp")).toBe(1);
    expect(run.session.announcement).toContain(MOUNTS.boneGolem.trait);

    const far = field();
    fell(far, "boneGolem", MOUNT.reach + 1, 0);
    wait(far, 5);
    expect(far.session.mounts.riding).toBeNull();
    wait(far, 0.6, EAST);
    expect(far.session.mounts.riding).toBe("boneGolem");
  });

  it("waits so long and no longer", () => {
    const run = field();
    fell(run);
    wait(run, MOUNT.kneels + MOUNT.waits - 0.2);
    expect(run.session.mounts.kneeling).not.toBeNull();
    wait(run, 0.4);
    expect(run.session.mounts.kneeling).toBeNull();
    expect(run.cues.count("mountGone")).toBe(1);
  });

  it("throws the crowd back as it goes down, and whoever comes again stands in awe", () => {
    const run = field();
    const { swarm, hero } = run;
    const near = swarm.uid[enemy(run, 7, 0, { free: true })];
    step(run);
    fell(run, "boneGolem", 6, 0);
    const comes = swarm.uid[enemy(run, 6 + MOUNT.awe.radius + 1, 0.5, { free: true })];
    const off = (uid: number) =>
      Math.hypot(swarm.x[swarm.indexOf(uid)] - hero.position.x - 6, swarm.z[swarm.indexOf(uid)]);
    wait(run, 0.3);
    expect(off(near)).toBeGreaterThan(1.8);
    wait(run, 4);
    expect(off(comes)).toBeGreaterThan(MOUNT.awe.radius - 1);
    expect(off(comes)).toBeLessThan(MOUNT.awe.radius + 0.1);
  });

  it("is the only one: others die meanwhile, and for a while after a ride", () => {
    const run = field();
    const { mounts } = run.session;
    fell(run, "boneGolem", 6, 0);
    fell(run, "boneGolem", -6, 0);
    expect(mounts.kneeling!.x).toBeGreaterThan(run.hero.position.x);
    expect(run.cues.count("mountKneel")).toBe(1);

    const after = mounted("boneGolem");
    after.session.mounts.strength = 0;
    step(after);
    expect(after.session.mounts.riding).toBeNull();
    fell(after);
    expect(after.session.mounts.kneeling).toBeNull();
    wait(after, MOUNT.rest + 0.1);
    fell(after);
    expect(after.session.mounts.kneeling).not.toBeNull();
  });

  it("is no shade: what fights for a fallen army does not kneel", () => {
    const run = field();
    const i = enemy(run, 5, 0, { hp: 5, kind: "boneGolem" });
    run.swarm.shade[i] = 1;
    run.swarm.damage(i, 10, 0, 0);
    expect(run.session.mounts.kneeling).toBeNull();
  });

  it("the bot walks up to it", () => {
    const run = field();
    fell(run, "boneGolem", 7, 3);
    const bot = new Bot(1);
    const move = { x: 0, z: 0 };
    for (let t = 0; t < 6 && !run.session.mounts.riding; t += DT) {
      if (run.session.state === "levelup") run.session.choose(bot.pick(run.session));
      bot.steer(run.session, run.swarm, run.gems, move, DT);
      step(run, move);
    }
    expect(run.session.mounts.riding).toBe("boneGolem");
  });
});

describe("riding", () => {
  it("is faster, and nothing on the ground slows it", () => {
    const run = mounted("marbleColossus");
    const { hero, session } = run;
    const { x } = hero.position;
    wait(run, 1, EAST);
    expect(hero.position.x - x).toBeGreaterThan(hero.speed * MOUNT.pace * 0.95);
    expect(hero.slowMul).toBe(1);
    expect(session.army.room).toBe(MOUNT.room);
  });

  it("takes every blow in the hero's place, and is worn down by it", () => {
    const run = mounted("marbleColossus");
    const { hero, session, time } = run;
    const { mounts } = session;
    const { strength } = mounts;
    hero.hp = hero.maxHp;
    expect(hero.takeDamage(hero.maxHp * 0.5, time.value)).toBe(false);
    expect(hero.hp).toBe(hero.maxHp);
    expect(mounts.strength).toBeCloseTo(strength - 0.5 * BALANCE.hero.hurt * MOUNT.blow, 2);
    // Neither does fire take hold.
    hero.ignite(5, time.value);
    session.update(DT, { x: 0, z: 0 });
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("tramples whoever is in its way, each once in a while, and leaves alone those behind", () => {
    const run = mounted("marbleColossus");
    const { swarm, session } = run;
    session.mounts["stampAt"] = Infinity;
    const ahead = swarm.uid[enemy(run, 2, 0)];
    const aside = swarm.uid[enemy(run, 1.5, 4)];
    const behind = swarm.uid[enemy(run, -1.9, 0)];
    wait(run, 0.2, EAST);
    const hurt = (uid: number) => lost(run, swarm.indexOf(uid)) / worth(run);
    expect(hurt(ahead)).toBeCloseTo(TRAMPLE.damage, 1);
    expect(hurt(aside)).toBe(0);
    expect(hurt(behind)).toBe(0);
    // Standing still it does nothing.
    const still = mounted("marbleColossus");
    const i = enemy(still, 1.2, 0);
    wait(still, 0.6);
    expect(lost(still, i)).toBe(0);
  });

  it("rams elites and bosses harder", () => {
    const run = mounted("marbleColossus");
    run.session.mounts["stampAt"] = Infinity;
    const i = enemy(run, 2, 0, { kind: "abyssExecutioner" });
    wait(run, 0.2, EAST);
    expect(lost(run, i) / worth(run)).toBeCloseTo(TRAMPLE.damage * TRAMPLE.big, 1);
    expect(run.cues.count("mountRam")).toBe(1);
  });

  it("books what it does as its own", () => {
    const run = mounted("marbleColossus");
    enemy(run, 2, 0);
    wait(run, 0.3, EAST);
    const [row] = run.session.meter.list("mount");
    expect(row).toMatchObject({ id: "marbleColossus" });
    expect(row.damage).toBeGreaterThan(0);
    expect(row.time).toBeGreaterThan(0.25);
  });

  it("another giant felled on the way gives it strength", () => {
    const run = mounted("marbleColossus");
    const { mounts } = run.session;
    mounts.strength = 0.3;
    fell(run, "boneGolem", 6, 0);
    expect(mounts.strength).toBeCloseTo(0.3 + MOUNT.again, 5);
    expect(mounts.kneeling).toBeNull();
  });

  it("ends in a burst that spares the hero", () => {
    const run = mounted("marbleColossus");
    const { hero, session, cues, time } = run;
    const near = enemy(run, 2.5, 0);
    session.mounts.strength = 0.001;
    step(run);
    expect(session.mounts.riding).toBeNull();
    expect(cues.count("mountFall")).toBe(1);
    expect(lost(run, near) / worth(run)).toBeCloseTo(MOUNT.fall.damage, 1);
    expect(hero.guard).toBeNull();
    expect(hero.takeDamage(hero.maxHp * 0.5, time.value)).toBe(false);
    expect(hero.hp).toBe(hero.maxHp);
    wait(run, MOUNT.fall.safe + 0.1);
    hero.takeDamage(hero.maxHp * 0.5, time.value);
    expect(hero.hp).toBeLessThan(hero.maxHp);
    step(run);
    expect(session.army.room).toBe(0);
  });

  it("lasts about as long as it says when nobody touches it", () => {
    const run = mounted("marbleColossus");
    let t = 0;
    for (; run.session.mounts.riding && t < 60; t += DT) step(run);
    expect(t).toBeGreaterThan(MOUNT.seconds - 0.5);
    expect(t).toBeLessThan(MOUNT.seconds + 0.5);
  });

  it("stays outside the tower", () => {
    const run = makeRun("citadel", true);
    rise(run);
    fell(run, "armoredGiant", 1, 0);
    wait(run, MOUNT.kneels + 2 * DT);
    expect(run.session.mounts.riding).toBe("armoredGiant");
    goIn(run);
    expect(run.session.tower.inside).toBe(true);
    step(run);
    expect(run.session.mounts.riding).toBeNull();
    expect(run.hero.guard).toBeNull();
    fell(run, "armoredGiant", 1, 0);
    expect(run.session.mounts.kneeling).toBeNull();
  });

  it("no longer carries the hero once the run is put away", () => {
    const { session, hero } = mounted("armoredGiant");
    session.retreat();
    // (The results still show how it ended.)
    expect(session.mounts.riding).toBe("armoredGiant");
    session.disband();
    expect(session.mounts.riding).toBeNull();
    expect(hero.guard).toBeNull();
  });

  it("is told of when the run is over, and gone in the next", () => {
    const run = mounted("magmaColossus");
    const { session, hero } = run;
    session.retreat();
    expect(session.report().mounts).toEqual(["magmaColossus"]);
    session.restart();
    expect(session.mounts).toMatchObject({ riding: null, kneeling: null, ridden: [] });
    expect(hero.guard).toBeNull();
    expect(session.report().mounts).toEqual([]);
  });
});

describe("what each of them is good for", () => {
  it("拾骨: whoever it tramples to death keeps it going", () => {
    const run = mounted("boneGolem");
    const { mounts } = run.session;
    mounts.strength = 0.5;
    for (let k = 0; k < 12; k++) enemy(run, 2 + 0.8 * k, k % 2 ? 0.6 : -0.6, { hp: 1 });
    wait(run, 1.6, EAST);
    expect(run.swarm.alive).toBe(0);
    expect(mounts.strength).toBeCloseTo(0.5 + 12 * STRIDES.boneGolem.perKill - 1.6 / MOUNT.seconds, 2);
    expect(run.cues.count("mountBones")).toBeGreaterThan(0);
  });

  it("焦土: the ground it ran over burns those who come after it", () => {
    const run = mounted("magmaColossus");
    wait(run, 1.2, EAST);
    expect(run.cues.count("colossusEmber")).toBeGreaterThan(1);
    const i = enemy(run, -4, 0);
    wait(run, 1.1);
    expect(lost(run, i) / worth(run)).toBeGreaterThan(STRIDES.magmaColossus.burn * 0.9);
    expect(run.session.meter.list("mount")[0].id).toBe("magmaColossus");
  });

  it("開路: it reaches farther, and throws them off its way", () => {
    const run = mounted("swampBulwark");
    const { swarm } = run;
    const far = enemy(run, 1, STRIDES.swampBulwark.reach - 0.1);
    const front = swarm.uid[enemy(run, 2.2, 0.2, { free: true })];
    const z = swarm.z[swarm.indexOf(front)];
    wait(run, 0.3, EAST);
    expect(lost(run, far)).toBeGreaterThan(0);
    expect(swarm.z[swarm.indexOf(front)] - z).toBeGreaterThan(1);
  });

  it("震地: it stamps as it runs, and holds those around it", () => {
    const run = mounted("marbleColossus");
    const i = enemy(run, 5, 3.4, { free: true });
    const { swarm } = run;
    wait(run, STRIDES.marbleColossus.every + 0.4, EAST);
    expect(run.cues.count("mountQuake")).toBeGreaterThan(0);
    expect(lost(run, i) / worth(run)).toBeCloseTo(STRIDES.marbleColossus.damage, 1);
    expect(swarm.isAlive(i)).toBe(true);
  });

  it("衝鋒: straight on it gains speed and force, and turning back costs it", () => {
    const run = mounted("armoredGiant");
    const { session, hero, cues } = run;
    const { mounts } = session;
    const slow = mounts.pace;
    wait(run, STRIDES.armoredGiant.build + 0.2, EAST);
    expect(mounts.charge).toBe(1);
    expect(cues.count("mountCharge")).toBe(1);
    expect(cues.count("mountRush")).toBeGreaterThan(0);
    expect(mounts.pace).toBeGreaterThan(slow * 1.3);
    const i = enemy(run, 2.2, 0);
    const { x } = hero.position;
    wait(run, 0.15, EAST);
    expect(hero.position.x).toBeGreaterThan(x);
    expect(lost(run, i) / worth(run)).toBeCloseTo(TRAMPLE.damage * (1 + STRIDES.armoredGiant.damage), 1);
    wait(run, 2 * DT, WEST);
    expect(mounts.charge).toBeLessThan(0.1);
  });
});

describe("雪山蠻王", () => {
  it("every tenth of its steps shakes the ground, and no other", () => {
    const run = mounted("mountainBrute");
    const { cues } = run;
    /** How many steps it had taken at each quake, and what that took off somebody beside it. */
    const steps: number[] = [];
    const struck: number[] = [];
    for (let k = 0; k < 400 && steps.length < 2; k++) {
      // (Far enough aside not to be run over.)
      const i = enemy(run, 0.4, TENTH.radius - 0.6);
      step(run, EAST);
      if (cues.count("mountQuake") > steps.length) {
        steps.push(cues.count("mountStep"));
        struck.push(Math.round((lost(run, i) / worth(run)) * 10) / 10);
      }
      run.swarm.clear();
    }
    expect(steps).toEqual([TENTH.every, TENTH.every * 2]);
    expect(struck).toEqual([TENTH.damage, TENTH.damage]);
  });
});
