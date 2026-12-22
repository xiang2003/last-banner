import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { ENEMIES, ENEMY_IDS } from "../../content/enemies";
import { TOWER, floorHp } from "../../content/tower";
import {
  DT,
  STILL,
  goIn,
  inTower,
  makeRun,
  rise,
  step,
  toPanel,
  wait,
  win,
  type Run,
} from "../../test-support/towerRun";

/** What lies and stands on the field. */
const field = ({ session, swarm, gems }: Run) => ({
  elapsed: session.elapsed,
  uids: Array.from(swarm.uid.slice(0, swarm.count)),
  alive: swarm.alive,
  gems: gems.count,
  chests: session.chests.count,
  crystals: session.crystals.count,
  relics: session.relics.count,
  summonCap: swarm.summonCap,
});

const bossHp = ({ swarm, session }: Run) => swarm.maxHp[swarm.indexOf(session.tower.bosses[0])];

/** The farthest anyone stands from the middle of the arena. */
function farthest({ session, hero, army, swarm }: Run): number {
  const { x, z } = session.tower;
  let most = Math.hypot(hero.position.x - x, hero.position.z - z);
  for (const s of army.list) most = Math.max(most, Math.hypot(s.position.x - x, s.position.z - z));
  for (let i = 0; i < swarm.count; i++) most = Math.max(most, Math.hypot(swarm.x[i] - x, swarm.z[i] - z));
  return most;
}

function climbed(seed: number): number[] {
  const run = inTower(seed);
  wait(run, 12, { x: 0.4, z: 0.2 });
  const { swarm } = run;
  return [swarm.count, ...swarm.x.slice(0, swarm.count), ...swarm.hp.slice(0, swarm.count)];
}

describe("the tower's gate", () => {
  it("rises when the usurper falls in the citadel's endless mode", () => {
    const run = makeRun();
    expect(run.session.tower.phase).toBe("none");
    rise(run);
    expect(run.session.tower.phase).toBe("gate");
    expect(run.cues.count("towerRise")).toBe(1);
    expect(run.session.announcement).toContain("通天塔");
  });

  it("rises nowhere else", () => {
    for (const run of [makeRun("graveyard"), makeRun("citadel", false)])
      expect(run.session.tower.rise()).toBe(false);
  });

  it("asks before letting the hero in, and can be put off", () => {
    const run = makeRun();
    rise(run);
    run.session.tower.ask();
    step(run);
    expect(run.session.state).toBe("levelup");
    expect(run.session.offers.map((o) => o.kind)).toEqual(["tower", "tower"]);
    expect(run.session.canReroll).toBe(false);
    run.session.choose(1);
    expect(run.session.tower.inside).toBe(false);
    expect(run.session.state).toBe("playing");
  });

  it("opens the panel when the hero walks into it, once per visit", () => {
    const run = makeRun();
    rise(run);
    const { hero, session } = run;
    const walkIn = () => {
      hero.position.set(session.tower.x, 0, session.tower.z);
      step(run);
    };
    walkIn();
    expect(session.draft).toBe("tower");
    session.choose(1);
    for (let k = 0; k < 5; k++) walkIn();
    expect(session.state).toBe("playing");
    hero.position.set(session.tower.x + 6, 0, session.tower.z);
    step(run);
    walkIn();
    expect(session.state).toBe("levelup");
  });
});

describe("inside the tower", () => {
  it("leaves everything outside behind, and finds it again", () => {
    const run = makeRun();
    rise(run);
    const { session, gems, hero } = run;
    wait(run, 6);
    for (let k = 0; k < 5; k++) gems.drop(hero.position.x + 12 + k, hero.position.z + 12, 2);
    session.chests.drop(hero.position.x - 14, hero.position.z);
    session.crystals.drop(hero.position.x + 14, hero.position.z, "whirl");
    session.relics.drop("generalStar", hero.position.x, hero.position.z + 15);
    session.hazards.strike(run.time.value, 9, 50, { shape: "circle", x: 0, z: 0, radius: 3 });
    step(run);
    session.tower.ask();
    step(run);
    const before = field(run);
    expect(before.alive).toBeGreaterThan(1);
    session.choose(0);
    expect(session.tower.inside).toBe(true);
    expect(field(run)).toMatchObject({ alive: 1, gems: 0, chests: 0, crystals: 0, relics: 0 });
    expect(session.hazards.list).toHaveLength(0);
    wait(run, 5);
    expect(session.elapsed).toBe(before.elapsed);
    win(run);
    toPanel(run);
    session.choose(1);
    expect(session.tower.phase).toBe("gate");
    expect(field(run)).toEqual(before);
    wait(run, 1);
    expect(session.elapsed).toBeGreaterThan(before.elapsed + 0.9);
  });

  it("gives what was to last outside as long to go as before", () => {
    const run = makeRun();
    rise(run);
    wait(run, 6);
    const { swarm, time, session } = run;
    session.tower.ask();
    step(run);
    swarm.ward(1, 1e6, time.value + 4);
    swarm.resist(0, "physical", time.value + 3);
    const [a, b] = [swarm.uid[0], swarm.uid[1]];
    session.choose(0);
    wait(run, 8);
    win(run);
    toPanel(run);
    session.choose(1);
    expect(swarm.resistUntil[swarm.indexOf(a)] - time.value).toBeCloseTo(3, 1);
    expect(swarm.wardUntil[swarm.indexOf(b)] - time.value).toBeCloseTo(4, 1);
  });

  it("holds a boss of the floor's strength", () => {
    const run = inTower();
    const { session, swarm } = run;
    const [boss] = session.tower.ahead.bosses;
    expect(ENEMY_IDS[swarm.kind[swarm.indexOf(session.tower.bosses[0])]]).toBe(boss);
    expect(bossHp(run) / (floorHp(1) * ENEMIES[boss].hpMul)).toBeCloseTo(1, 2);
    expect(session.bossBars().map((b) => b.name)).toEqual([ENEMIES[boss].name]);
  });

  it("lets nobody out of the arena", () => {
    const run = inTower();
    let most = 0;
    for (let k = 0; k < 300; k++) {
      step(run, { x: 1, z: 0.3 });
      most = Math.max(most, farthest(run));
    }
    expect(most).toBeLessThanOrEqual(TOWER.radius);
    expect(most).toBeGreaterThan(TOWER.radius - 2);
  });

  it("is as hard whenever it is entered", () => {
    const early = makeRun();
    const late = makeRun();
    for (const run of [early, late]) rise(run);
    late.session.elapsed = 2400;
    for (const run of [early, late]) {
      goIn(run);
      step(run);
    }
    expect(bossHp(late)).toBe(bossHp(early));
    expect(late.hero.hurtMul).toBe(early.hero.hurtMul);
  });

  it("mends the hero and raises the fallen when the floor is cleared, then goes on up", () => {
    const run = inTower();
    const { session, hero, army } = run;
    // The commander starts with a footman of its own (統帥).
    const [s] = army.list;
    army.hurt(s, 1e6, run.time.value);
    expect(s.fallen).toBe(true);
    win(run);
    hero.hp = 20;
    session.update(DT, STILL);
    expect(hero.hp).toBeCloseTo(20 + (hero.maxHp - 20) * TOWER.heal, 0);
    expect(s.alive).toBe(true);
    expect(session.tower.cleared).toBe(1);
    expect(run.cues.count("towerClear")).toBe(1);
    toPanel(run);
    const next = session.tower.ahead;
    expect(next.n).toBe(2);
    session.choose(0);
    expect(session.tower.phase).toBe("fight");
    expect(session.tower.bosses).toHaveLength(next.bosses.length);
  });

  it("grants a chest's draft each floor, a star every third and a blessing every fifth", () => {
    const run = inTower();
    const drafts: string[][] = [];
    for (let n = 1; n <= 5; n++) {
      win(run);
      drafts.push(toPanel(run));
      run.session.choose(0);
    }
    for (const seen of drafts) expect(seen).toContain("chest");
    expect(drafts.map((d) => d.includes("blessing"))).toEqual([false, false, false, false, true]);
    expect(run.session.loadout.blessings).toHaveLength(1);
    expect(run.cues.count("relicPickup")).toBe(1);
  });

  it("ends the run when the hero falls, and says how far it got", () => {
    const run = inTower();
    const { session, hero } = run;
    win(run);
    toPanel(run);
    session.choose(0);
    wait(run, 1);
    for (let k = 0; k < 5 && session.state === "playing"; k++) {
      hero.takeDamage(1e6, run.time.value + k);
      session.update(DT, STILL);
    }
    expect(session.state).toBe("dead");
    expect(session.report().tower).toEqual({ cleared: 1, fell: 2 });
    session.restart(NO_BOOSTS, "commander", "citadel", true);
    expect(session.tower.phase).toBe("none");
    expect(session.tower.floor).toBe(1);
    expect(session.report().tower).toBeUndefined();
    expect(field(run)).toMatchObject({ alive: 0, gems: 0, chests: 0, crystals: 0, relics: 0 });
  });

  it("goes the same way twice from the same seed", () => {
    expect(climbed(5)).toEqual(climbed(5));
  });
});
