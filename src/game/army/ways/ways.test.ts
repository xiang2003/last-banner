import { describe, expect, it } from "vitest";
import { ARMY, FORMATIONS, SOLDIERS, type SoldierId } from "../../../content/army";
import { BALANCE } from "../../../content/balance";
import { ENEMY_IDS, type EnemyId } from "../../../content/enemies";
import { ANTLER, FURY, HORNS, LEAVES, MELODY, SHAFT, STAG, TUSKS } from "../../../content/soldierWays";
import { makeArmy, makeHero, makeSwarm, place } from "../../../test-support/fixtures";
import { CueLog } from "../../cues";
import { Roster } from "../Roster";

const STEP = 1 / 60;
const TOUGH = 1e6;

/** Recruits that make one soldier of `type` at `star`. */
const at = (type: SoldierId, star: number): SoldierId[] =>
  Array.from({ length: ARMY.mergeCount ** (star - 1) }, () => type);

/** A field with the hero at the origin and the soldiers `recruits` make, stepped as the session does it. */
function field(recruits: readonly SoldierId[]) {
  const { swarm, time } = makeSwarm({ despawnRadius: 100 });
  const hero = makeHero();
  const army = makeArmy();
  const cues = new CueLog();
  army.setCues(cues);
  const roster = new Roster();
  for (const id of recruits) roster.recruit(id);
  army.sync(roster, 0, 0);
  const foe = (x: number, z: number, hp = TOUGH, kind: EnemyId = "skeleton") => {
    const i = swarm.spawn(0, 0, hp, ENEMY_IDS.indexOf(kind));
    place(swarm, i, x, z);
    return swarm.uid[i];
  };
  /** Until `done` says so, or for so many seconds. True if it was done. */
  const run = (seconds: number, done?: () => boolean) => {
    for (let t = 0; t < seconds; t += STEP) {
      time.value += STEP;
      swarm.update(STEP, hero.position.x, hero.position.z, BALANCE.hero.radius, 0, army.blockers);
      army.applyContacts(STEP, time.value);
      army.update(STEP, time.value, swarm, hero, true);
      if (done?.()) return true;
    }
    return false;
  };
  const lost = (uid: number) => {
    const i = swarm.indexOf(uid);
    return i < 0 ? Infinity : swarm.maxHp[i] - swarm.hp[i];
  };
  return { swarm, time, hero, army, cues, foe, run, lost };
}

describe("鹿角弓手", () => {
  it("shoots through a whole line, and holds the first two together", () => {
    const f = field(["antlerArcher"]);
    f.run(1);
    const { x, z } = f.army.list[0].position;
    // Somebody nearer, but alone: the line is worth more.
    f.foe(x - 2, z);
    const line = [3, 5, 7].map((far) => f.foe(x + far, z));
    expect(f.run(4, () => f.cues.count("antlerPins") > 0)).toBe(true);
    f.run(0.6);
    for (const uid of line) expect(f.lost(uid)).toBeGreaterThan(0);
    const [a, b] = line.map((uid) => f.swarm.indexOf(uid));
    expect(Math.hypot(f.swarm.x[a] - f.swarm.x[b], f.swarm.z[a] - f.swarm.z[b])).toBeLessThan(
      ANTLER.carry.near + 0.5,
    );
    expect(f.swarm.isRooted(a) && f.swarm.isRooted(b)).toBe(true);
  });

  it("goes on until it finds two who live through it", () => {
    const f = field(["antlerArcher"]);
    f.run(1);
    const { x, z } = f.army.list[0].position;
    const line = [3, 4, 5, 6, 7].map((far, k) => f.foe(x + far, z, k === 1 || k === 4 ? 1000 : 1));
    expect(f.run(4, () => f.cues.count("antlerPins") > 0)).toBe(true);
    f.run(0.3);
    const [a, b] = [line[1], line[4]].map((uid) => f.swarm.indexOf(uid));
    expect(Math.hypot(f.swarm.x[a] - f.swarm.x[b], f.swarm.z[a] - f.swarm.z[b])).toBeLessThan(
      ANTLER.carry.near + 0.5,
    );
    expect(f.cues.count("antlerPins")).toBe(1);
  });

  it("branches at the end of its way with three stars", () => {
    const f = field(at("antlerArcher", 3));
    f.run(1);
    f.foe(4, 0);
    f.run(4);
    expect(f.cues.count("antlerBranches")).toBeGreaterThan(0);
    const once = field(["antlerArcher"]);
    once.foe(4, 0);
    once.run(4);
    expect(once.cues.count("antlerBranches")).toBe(0);
  });
});

describe("牡鹿騎兵", () => {
  it("rides round the army and then leaps into the crowd", () => {
    const f = field(["stagRider"]);
    const crowd = [0, 1, 2, 3].map((k) => f.foe(6 + (k % 2) * 0.7, (k >> 1) * 0.7));
    const [s] = f.army.list;
    const angles = new Set<number>();
    const leapt = f.run(8, () => {
      angles.add(Math.round((Math.atan2(s.position.z, s.position.x) * 4) / Math.PI));
      return f.cues.count("stagLands") > 0;
    });
    expect(leapt).toBe(true);
    expect(angles.size).toBeGreaterThan(4);
    for (const uid of crowd) expect(f.lost(uid)).toBeGreaterThan(s.damage);
  });

  it("is out of reach in the air", () => {
    const f = field(["stagRider"]);
    f.foe(6, 0);
    const [s] = f.army.list;
    expect(f.run(8, () => s.aloof && s.position.y > 1)).toBe(true);
    const { hp } = s;
    f.army.hurt(s, 50, f.time.value);
    expect(s.hp).toBe(hp);
    expect(f.army.blockers.count).toBe(0);
  });

  it("stands with the others while nobody is about", () => {
    const f = field(["stagRider"]);
    f.run(3);
    const [s] = f.army.list;
    const before = s.position.clone();
    f.run(1);
    expect(s.position.distanceTo(before)).toBeLessThan(0.01);
  });

  it("leaves brambles with two stars, and a shade leaps after him with three", () => {
    const two = field(at("stagRider", 2));
    two.foe(6, 0);
    two.run(8, () => two.cues.count("stagLands") > 0);
    expect(two.cues.count("thornGround")).toBe(1);
    const three = field(at("stagRider", 3));
    three.foe(6, 0);
    three.run(8, () => three.cues.count("stagLands") > 0);
    expect(three.run(STAG.shade.after + 0.1, () => three.cues.count("stagShade") > 0)).toBe(true);
  });
});

describe("葉語者", () => {
  it("hangs leaves round whoever is worst off; they take the blows, and cut", () => {
    const f = field(["footman", "grunt", "leafSeer"]);
    const [footman, grunt] = f.army.list;
    grunt.hp *= 0.5;
    expect(f.run(6, () => grunt.leaves > 0)).toBe(true);
    expect(footman.leaves).toBe(0);
    const { hp } = grunt;
    const uid = f.foe(4.5, 0);
    f.army.hurt(grunt, 1, f.time.value);
    expect(grunt.hp).toBe(hp);
    // More than all of them can take: the rest of it gets through.
    f.army.hurt(grunt, grunt.maxHp, f.time.value);
    expect(grunt.leaves).toBe(0);
    expect(f.cues.count("leafDarts")).toBe(LEAVES.count);
    expect(f.lost(uid)).toBeCloseTo(LEAVES.sting * LEAVES.count, 3);
  });

  it("looks after two with two stars", () => {
    const f = field(["footman", "grunt", ...at("leafSeer", 2)]);
    f.run(0.1);
    expect(f.army.list.filter((s) => s.leaves > 0)).toHaveLength(2);
  });

  it("does not keep them up for ever", () => {
    const f = field(["footman", "leafSeer"]);
    f.run(0.1);
    const [footman, seer] = f.army.list;
    expect(footman.leaves).toBe(LEAVES.count);
    seer.cooldown = 100;
    f.run(LEAVES.seconds + LEAVES.count * LEAVES.late.every + 0.1);
    expect(footman.leaves).toBe(0);
    expect(f.cues.count("leafDarts")).toBe(0);
  });

  it("sends those nobody needed at the enemy as well, one after the other", () => {
    const f = field(["footman", "leafSeer"]);
    f.run(0.1);
    const [footman, seer] = f.army.list;
    seer.cooldown = 100;
    footman.cooldown = 100;
    const uid = f.foe(5, 0);
    expect(f.run(LEAVES.seconds + 0.1, () => footman.leaves === LEAVES.count - 1)).toBe(true);
    f.run(LEAVES.count * LEAVES.late.every + 0.1);
    expect(f.cues.count("leafDarts")).toBe(LEAVES.count);
    expect(f.lost(uid)).toBeCloseTo(LEAVES.sting * LEAVES.late.share * LEAVES.count, 0);
  });

  it("has whoever falls near her back sooner with three stars", () => {
    const f = field(["footman", ...at("leafSeer", 3)]);
    f.run(1);
    const [s] = f.army.list;
    const { value: now } = f.time;
    s.leaves = 0;
    f.army.hurt(s, 1e5, now);
    expect(s.fallen).toBe(true);
    expect(s.respawnAt - now).toBeCloseTo(f.army.respawnTime(1) * LEAVES.sprout.share, 3);
  });
});

describe("風琴師", () => {
  it("parts the crowd to the left and the right", () => {
    const f = field(["windHarpist"]);
    f.run(1);
    const [s] = f.army.list;
    const { x, z } = s.position;
    const left = f.foe(x + 3, z + 0.3);
    const right = f.foe(x + 3.1, z - 0.3);
    expect(f.run(4, () => f.cues.count("windMelody") > 0)).toBe(true);
    f.run(0.4);
    expect(f.lost(left)).toBeGreaterThan(0);
    expect(f.lost(right)).toBeGreaterThan(0);
    const apart = Math.abs(f.swarm.z[f.swarm.indexOf(left)] - f.swarm.z[f.swarm.indexOf(right)]);
    expect(apart).toBeGreaterThan(1);
  });

  it("has those near attack faster with two stars", () => {
    const f = field(["footman", ...at("windHarpist", 2)]);
    f.foe(3, 0);
    expect(f.run(4, () => f.cues.count("windChorus") > 0)).toBe(true);
    expect(f.army.list[0].tuneUntil).toBeGreaterThan(f.time.value);
    expect(f.army.list[0].tune).toBe(MELODY.chorus.haste);
  });

  it("turns the enemy's shots round with every third melody and three stars", () => {
    const f = field(at("windHarpist", 3));
    let asked = 0;
    f.army.ground = {
      hazards: {
        takeShots: (x, z, _r, fn) => {
          asked++;
          fn?.(x + 1, z, 0, 0);
          return 1;
        },
      },
    };
    f.foe(3, 0);
    expect(f.run(12, () => f.cues.count("windTurns") > 0)).toBe(true);
    expect(f.cues.count("windMelody")).toBe(MELODY.turn.every);
    expect(asked).toBe(1);
    expect(f.cues.count("shotBack")).toBe(1);
  });
});

describe("獸人蠻兵", () => {
  it("gets angrier with every blow, hits harder for it, and brings both fists down", () => {
    const f = field(["orcBrute"]);
    f.run(1);
    const [s] = f.army.list;
    f.army.hurt(s, s.maxHp * FURY.full * 0.6, f.time.value);
    f.run(0.05);
    expect(s.glow).toBeGreaterThan(0.2);
    expect(s.way?.power?.(s)).toBeGreaterThan(1.1);
    f.foe(s.position.x + 1, s.position.z);
    f.army.hurt(s, s.maxHp * FURY.full * 1.5, f.time.value);
    expect(f.run(0.1, () => f.cues.count("furySlam") > 0)).toBe(true);
    f.run(0.05);
    expect(s.glow).toBeLessThan(0.3);
  });

  it("gets there by his own blows too, if nobody dares to touch him", () => {
    const f = field(["orcBrute"]);
    f.run(1);
    const [s] = f.army.list;
    f.foe(s.position.x + 1, s.position.z);
    let t = 0;
    for (; t < 40 && f.cues.count("furySlam") === 0; t += STEP) {
      f.time.value += STEP;
      f.swarm.update(STEP, 0, 0, BALANCE.hero.radius, 0);
      f.army.update(STEP, f.time.value, f.swarm, f.hero, true);
    }
    expect(s.hp).toBe(s.maxHp);
    expect(t).toBeGreaterThan(8);
    expect(t).toBeLessThan(25);
  });

  it("throws them on the others with three stars", () => {
    const f = field(at("orcBrute", 3));
    f.run(1);
    const [s] = f.army.list;
    const { x, z } = s.position;
    f.foe(x + 1, z);
    const far = f.foe(x + 1 + FURY.throws.out, z);
    f.army.hurt(s, s.maxHp * 0.9, f.time.value);
    f.run(FURY.throws.seconds + 0.2);
    expect(f.cues.count("furyThrown")).toBeGreaterThan(0);
    expect(f.lost(far)).toBeGreaterThan(0);
  });
});

describe("野豬騎兵", () => {
  it("runs through the crowd and back again", () => {
    const f = field(["boarRider"]);
    const [s] = f.army.list;
    const line = [4, 5, 6].map((x) => f.foe(x, 0));
    expect(f.run(8, () => f.cues.count("tuskSkids") === 1)).toBe(true);
    for (const uid of line) expect(f.lost(uid)).toBeGreaterThan(0);
    expect(s.position.length()).toBeGreaterThan(4);
    expect(f.run(3, () => f.cues.count("tuskSkids") === 2)).toBe(true);
    f.run(TUSKS.skids + 1);
    expect(s.position.length()).toBeLessThan(FORMATIONS.wall.ringRadius + 1.6);
    expect(s.apart).toBe(false);
  });

  it("burns its furrow with three stars", () => {
    const f = field(at("boarRider", 3));
    f.foe(4, 0);
    f.run(8, () => f.cues.count("tuskSkids") === 1);
    expect(f.cues.count("burningGround")).toBeGreaterThan(2);
    expect(f.army.zoneCount).toBeGreaterThan(2);
  });
});

/** What a miner of so many stars has dug out by the time he has come up so often. */
function dugUp(star: number, times: number) {
  const f = field(at("dwarfMiner", star));
  let gems = 0;
  f.army.ground = { treasure: () => void gems++ };
  f.foe(4, 0);
  f.run(60, () => f.cues.count("shaftUp") + f.cues.count("shaftVein") >= times);
  return { gems, veins: f.cues.count("shaftVein") };
}

describe("矮人礦工", () => {
  it("comes up in the middle of the crowd and throws it up", () => {
    const f = field(["dwarfMiner"]);
    const [s] = f.army.list;
    const crowd = [0, 1, 2].map((k) => f.foe(5 + k * 0.6, 0.3 * k));
    expect(f.run(6, () => s.under)).toBe(true);
    expect(s.object.visible).toBe(false);
    expect(f.army.blockers.count).toBe(0);
    expect(f.run(3, () => f.cues.count("shaftUp") > 0)).toBe(true);
    expect(s.object.visible).toBe(true);
    for (const uid of crowd) {
      expect(f.lost(uid)).toBeGreaterThan(0);
      expect(f.swarm.isRooted(f.swarm.indexOf(uid))).toBe(true);
    }
  });

  it("brings up a gem every so often, and a vein of them with three stars", () => {
    expect(dugUp(1, SHAFT.gemEvery)).toEqual({ gems: 1, veins: 0 });
    expect(dugUp(3, SHAFT.vein.every)).toEqual({ gems: 1 + SHAFT.vein.gems, veins: 1 });
  });
});

describe("山羊騎兵", () => {
  it("hops to whoever has the most HP and butts them, again and again", () => {
    const f = field(["ramRider"]);
    const [s] = f.army.list;
    const weak = f.foe(3, 0, 1000);
    const strong = f.foe(-6, 0);
    expect(f.run(6, () => f.cues.count("hornButt") >= 2)).toBe(true);
    expect(f.lost(strong)).toBeGreaterThan(s.damage * 1.5);
    expect(f.lost(weak)).toBe(0);
    expect(f.swarm.isRooted(f.swarm.indexOf(strong))).toBe(true);
    const i = f.swarm.indexOf(strong);
    expect(Math.hypot(s.position.x - f.swarm.x[i], s.position.z - f.swarm.z[i])).toBeLessThan(2.5);
    expect(HORNS.daze).toBeLessThan(SOLDIERS.ramRider.cooldown);
  });
});

describe("whoever fights in a way of their own", () => {
  const roaming: SoldierId[] = ["stagRider", "ramRider", "boarRider", "dwarfMiner"];

  it("stands on the ground again when the army is put down elsewhere, or called away", () => {
    for (const id of roaming) {
      const f = field([id]);
      const [s] = f.army.list;
      f.foe(5, 0);
      expect(f.run(8, () => s.apart)).toBe(true);
      f.army.regroup(20, 0, f.time.value);
      expect(s.apart).toBe(false);
      expect(s.position.y).toBe(0);
      expect(s.object.visible).toBe(true);
      f.foe(25, 0);
      f.hero.position.set(20, 0, 0);
      expect(f.run(8, () => s.apart)).toBe(true);
      const giant = { x: 0, z: 0, radius: 1.5, lift: 0 };
      f.army.gather(giant);
      expect(s.apart).toBe(false);
      f.run(1);
      expect(s.object.visible).toBe(false);
      f.army.release(0, 0);
      expect(s.object.visible).toBe(true);
    }
  });

  it("leaves the others their places in the formation", () => {
    const f = field(["footman", "footman", "stagRider", "ramRider"]);
    f.run(2);
    const [a, b] = f.army.list;
    // Two on the first ring stand across from each other, as if the riders were not there.
    expect(a.position.x + b.position.x).toBeCloseTo(0, 1);
    expect(a.position.z + b.position.z).toBeCloseTo(0, 1);
  });
});
