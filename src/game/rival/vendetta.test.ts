import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import {
  GIVEN,
  OWN_BLOW,
  RIVAL,
  STOLEN_ARTS,
  canRise,
  rivalName,
  spoilsOf,
  type Rival,
} from "../../content/rivals";
import { STAGE_IDS } from "../../content/stages";
import { WEAPONS, type WeaponId } from "../../content/upgrades";
import { NO_BOOSTS } from "../../content/armory";
import { makeRun, STILL, type Run } from "../../test-support/towerRun";
import { PLAIN_RUN } from "../Session";
import { artsOf } from "./Vendetta";

const RIVAL_OF: Rival = {
  enemy: "skeleton",
  given: 0,
  level: 1,
  arms: ["fireball"],
  hero: "commander",
  felled: 1,
};

/** A run on the graveyard where `rival` waits. */
function meet(rival: Partial<Rival> = {}): Run {
  const run = makeRun("graveyard", false);
  run.session.restart(NO_BOOSTS, "commander", "graveyard", false, PLAIN_RUN, null, { ...RIVAL_OF, ...rival });
  run.hero.immortal = true;
  return run;
}

function pass({ session }: Run, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    if (session.state === "levelup") session.choose(0);
    else session.update(1 / 30, STILL);
  }
}

/** Put the hero `d` metres from where he waits. */
function near({ session, hero }: Run, d: number): void {
  hero.position.x = session.vendetta.x + d;
  hero.position.z = session.vendetta.z;
}

/** The player knows of him, and goes up to him. */
function wake(run: Run): void {
  run.session.elapsed = Math.max(run.session.elapsed, RIVAL.knownAt);
  near(run, RIVAL.reach - 1);
  pass(run, 0.2);
}

/** The hero falls (or retreats) after so long, a boss at their side: who has made a name for himself? */
function slayerAfter(seconds: number, retreat = false): EnemyId | null {
  const run = makeRun("graveyard", false);
  const { session, hero, swarm } = run;
  for (const [id, d] of [
    ["lichKing", 1],
    ["mourner", 3],
    ["skeleton", 5],
  ] as const)
    swarm.spawnAt(hero.position.x + d, hero.position.z, 1e6, ENEMY_INDEX[id]);
  session.elapsed = seconds;
  if (retreat) session.retreat();
  else {
    hero.hp = 0;
    pass(run, 0.05);
  }
  return session.report().rival?.slayer?.enemy ?? null;
}

describe("宿敵", () => {
  it("has a name for every weapon he may have taken, and an art for it that says so", () => {
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const name = rivalName({ arms: [id], given: 3 });
      expect(name).toContain(GIVEN[3]);
      expect(name).not.toContain("undefined");
      expect(STOLEN_ARTS[id].name).toBe(WEAPONS[id].name);
    }
    expect(new Set(GIVEN).size).toBe(GIVEN.length);
  });

  it("is anybody but a boss", () => {
    for (const id of ENEMY_IDS) {
      const def = ENEMIES[id];
      const known = ("boss" in def && def.boss) || ("bodiless" in def && def.bodiless);
      expect(canRise(id)).toBe(!known);
    }
  });

  it("is worth more the higher he has risen", () => {
    for (let level = 2; level <= RIVAL.top; level++) {
      const [less, more] = [spoilsOf(level - 1), spoilsOf(level)];
      expect(more.iron).toBeGreaterThan(less.iron);
      expect(more.merit).toBeGreaterThan(less.merit);
      expect(more.quality).toBeGreaterThanOrEqual(less.quality);
    }
    expect(spoilsOf(RIVAL.top).quality).toBe(3);
  });

  it("fights in his own way between the arts he took", () => {
    expect(artsOf({ enemy: "skeleton", arms: ["fireball", "axe"] })).toEqual([
      STOLEN_ARTS.fireball,
      OWN_BLOW,
      STOLEN_ARTS.axe,
      OWN_BLOW,
    ]);
    expect(artsOf({ enemy: "boneArcher", arms: ["whirl"] })[1].name).not.toBe(OWN_BLOW.name);
  });

  it("changes nothing on a field where nobody waits", () => {
    const run = makeRun("graveyard", false);
    pass(run, 3);
    expect(run.session.vendetta.phase).toBe("none");
    expect(run.session.report().rival).toEqual({ found: null, beaten: false, won: false, slayer: null });
  });

  it("waits far from the start on every battlefield, clear of the fallen banner", () => {
    const { session } = makeRun("graveyard", false);
    const banner = {
      hero: "commander" as const,
      seconds: 300,
      weapon: { id: "whirl" as const, level: 2 },
      soldier: null,
      passive: null,
      generation: 1,
    };
    for (const stage of STAGE_IDS) {
      for (let k = 0; k < 8; k++) {
        session.restart(NO_BOOSTS, "commander", stage, false, PLAIN_RUN, banner, RIVAL_OF);
        const { x, z } = session.vendetta;
        const far = Math.hypot(x, z);
        expect(far).toBeGreaterThanOrEqual(RIVAL.near);
        expect(far).toBeLessThanOrEqual(RIVAL.far);
        expect(Math.hypot(x - session.legacy.x, z - session.legacy.z)).toBeGreaterThanOrEqual(RIVAL.apart);
      }
    }
  });

  it("stands there only while the hero can see him, and lets them go again", () => {
    const run = meet();
    const { vendetta } = run.session;
    // Before the player knows of him nobody stands there.
    near(run, RIVAL.shows - 2);
    pass(run, 0.2);
    expect(vendetta.index).toBe(-1);
    run.session.elapsed = RIVAL.knownAt;
    pass(run, 0.1);
    const i = vendetta.index;
    expect(i).toBeGreaterThanOrEqual(0);
    expect(run.swarm.kind[i]).toBe(ENEMY_INDEX.skeleton);
    expect(run.swarm.common(i)).toBe(false);
    expect(vendetta.phase).toBe("waits");
    near(run, RIVAL.hides + 1);
    pass(run, 0.1);
    expect(vendetta.index).toBe(-1);
    expect(vendetta.phase).toBe("waits");
  });

  it("keeps after the hero, out of their sight", () => {
    const run = meet();
    const { session, hero } = run;
    near(run, 200);
    pass(run, 0.1);
    const { x, z } = session.vendetta;
    expect(Math.hypot(x - hero.position.x, z - hero.position.z)).toBeCloseTo(RIVAL.trails, 1);
    expect(session.vendetta.index).toBe(-1);
  });

  it("leaps at whoever runs from him, and the mark is where he comes down", () => {
    const run = meet();
    const { session, swarm, hero } = run;
    wake(run);
    near(run, RIVAL.leap.from + 4);
    let landing: { x: number; z: number } | null = null;
    for (let k = 0; k < 400 && !landing; k++) {
      near(run, RIVAL.leap.from + 4);
      pass(run, 1 / 30);
      if (swarm.tossUntil[session.vendetta.index] > run.time.value) landing = { ...hero.position };
    }
    expect(landing).not.toBeNull();
    expect(session.hazards.list.some((h) => Math.hypot(h.x - landing!.x, h.z - landing!.z) < 0.5)).toBe(true);
    pass(run, RIVAL.leap.air);
    const { x, z } = session.vendetta;
    expect(Math.hypot(x - landing!.x, z - landing!.z)).toBeLessThan(1.5);
  });

  it("takes up the fight when somebody comes near, under his own name", () => {
    const run = meet({ level: 3 });
    const { session, swarm } = run;
    wake(run);
    expect(session.vendetta.phase).toBe("fights");
    expect(session.threats().map((t) => t.name)).toContain(rivalName(RIVAL_OF));
    expect(session.bossBars()[0].name).toBe(rivalName(RIVAL_OF));
    // He comes after them, and announces what he took before it lands.
    near(run, RIVAL.reach + 4);
    const marks = new Set<number>();
    for (let k = 0; k < 40; k++) {
      pass(run, 0.2);
      const uid = swarm.uid[session.vendetta.index];
      for (const h of session.hazards.list) if (h.by === uid) marks.add(h.id);
    }
    expect(marks.size).toBeGreaterThan(4);
  });

  it("comes himself when nobody has come for him", () => {
    const run = meet();
    const { session, hero } = run;
    session.elapsed = RIVAL.knownAt;
    pass(run, 0.1);
    expect(session.vendetta.pointed).toBe(true);
    session.elapsed = RIVAL.comesAt + 1;
    pass(run, 0.1);
    expect(session.vendetta.phase).toBe("fights");
    const { x, z } = session.vendetta;
    expect(Math.hypot(x - hero.position.x, z - hero.position.z)).toBeLessThan(18);
    expect(session.vendetta.pointed).toBe(false);
  });

  it("leaves a chest when he falls, counts as an elite, and stays down", () => {
    const run = meet({ enemy: "gravedigger" });
    const { session, swarm } = run;
    wake(run);
    const { elites } = session.report();
    const chests = session.chests.count;
    swarm.damage(session.vendetta.index, 1e9, 0, 0);
    expect(session.vendetta.phase).toBe("beaten");
    expect(session.chests.count).toBe(chests + 1);
    expect(session.report()).toMatchObject({ elites: elites + 1, rival: { beaten: true, slayer: null } });
    pass(run, 1);
    expect(session.vendetta.phase).toBe("beaten");
  });

  it("wins when the hero falls while he is after them", () => {
    const run = meet();
    const { session, hero } = run;
    wake(run);
    session.elapsed = RIVAL.minSeconds + 1;
    hero.immortal = false;
    hero.hp = 0;
    pass(run, 0.05);
    const { rival } = session.report();
    expect(rival).toMatchObject({ won: true, beaten: false });
    expect(rival?.slayer?.arms[0]).toBe("whirl");
  });

  it("makes a name for whoever stands nearest, but not in a run that was over in no time", () => {
    expect(slayerAfter(RIVAL.minSeconds + 5)).toBe("mourner");
    expect(slayerAfter(RIVAL.minSeconds - 5)).toBeNull();
    expect(slayerAfter(RIVAL.minSeconds + 5, true)).toBeNull();
  });
});
