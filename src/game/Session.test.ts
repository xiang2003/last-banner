import { describe, expect, it } from "vitest";
import { BALANCE, xpToNext } from "../content/balance";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { MoveVector } from "./Input";
import { Session } from "./Session";

const STILL: MoveVector = { x: 0, z: 0 };

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const gems = makeGems();
  const session = new Session({ hero, army: makeArmy(), swarm, gems, time, rng: seededRng(3) });
  return { session, hero, swarm, gems, time };
}

function play(session: Session, seconds: number, move = STILL): void {
  for (let t = 0; t < seconds && session.state === "playing"; t += 1 / 60) session.update(1 / 60, move);
}

describe("Session", () => {
  it("starts a run with the starting weapon, full HP and no enemies", () => {
    const { session, hero, swarm } = makeSession();
    expect(session.state).toBe("playing");
    expect([...session.weaponLevels()]).toEqual([["whirl", 1]]);
    expect(hero.hp).toBe(BALANCE.hero.maxHp);
    expect(swarm.count).toBe(0);
  });

  it("spawns enemies over time, and the whirl kills the ones that reach the hero", () => {
    const { session, swarm } = makeSession();
    play(session, 20);
    expect(swarm.count).toBeGreaterThan(0);
    expect(session.kills).toBeGreaterThan(0);
  });

  it("turns kills into gems and gems into a level-up that freezes the run", () => {
    const { session, gems, time } = makeSession();
    for (let k = 0; k < xpToNext(1); k++) gems.drop(0.5, 0, 1);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("levelup");
    expect(session.offers.length).toBeGreaterThan(0);

    const frozen = time.value;
    session.update(1, STILL);
    expect(time.value).toBe(frozen);

    session.choose(0);
    expect(session.state).toBe("playing");
    expect(session.xp.level).toBe(2);
  });

  it("chains level-ups when one pickup is worth several levels", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1) + xpToNext(2));
    session.update(1 / 60, STILL);
    session.choose(0);
    expect(session.state).toBe("levelup");
    session.choose(1);
    expect(session.state).toBe("playing");
  });

  it("takes contact damage with invulnerability between hits", () => {
    const { session, hero, swarm } = makeSession();
    const i = swarm.spawn(0, 0, 1e9);
    place(swarm, i, 0.8, 0);
    session.update(1 / 60, STILL);
    expect(hero.hp).toBe(BALANCE.hero.maxHp - BALANCE.enemy.contactDamage);
    session.update(BALANCE.hero.invulnerableFor / 2, STILL);
    expect(hero.hp).toBe(BALANCE.hero.maxHp - BALANCE.enemy.contactDamage);
  });

  it("ends the run when the hero dies, and restarts cleanly", () => {
    const { session, hero, swarm, gems } = makeSession();
    for (let k = 0; k < 8; k++) {
      const i = swarm.spawn(0, 0, 1e9);
      place(swarm, i, Math.cos(k) * 0.9, Math.sin(k) * 0.9);
    }
    play(session, 60);
    expect(session.state).toBe("dead");
    expect(hero.alive).toBe(false);

    session.restart();
    expect(session.state).toBe("playing");
    expect(hero.hp).toBe(BALANCE.hero.maxHp);
    expect(swarm.count).toBe(0);
    expect(gems.count).toBe(0);
    expect(session.kills).toBe(0);
    expect(session.xp.level).toBe(1);
  });

  it("applies passives to the hero", () => {
    const { session, hero, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    session.offers = [{ kind: "passive", id: "vigor", level: 1 }];
    session.choose(0);
    expect(hero.maxHp).toBe(BALANCE.hero.maxHp + 20);
  });

  it("a recruit card adds a soldier to the army, and a restart disbands it", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    session.offers = [{ kind: "recruit", id: "footman", star: 1, isNew: true }];
    session.choose(0);
    expect(session.army.list.map((s) => s.type)).toEqual(["footman"]);
    session.restart();
    expect(session.army.list).toHaveLength(0);
  });

  it("switches formation only while playing", () => {
    const { session, gems } = makeSession();
    session.toggleFormation();
    expect(session.army.formation).toBe("spread");
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    expect(session.state).toBe("levelup");
    session.toggleFormation();
    expect(session.army.formation).toBe("spread");
  });

  it("every third level is a recruit draft, also inside a chain of level-ups", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1) + xpToNext(2));
    session.update(1 / 60, STILL);
    expect(session.draft).toBe("upgrade"); // Lv 2
    session.choose(0);
    expect(session.draft).toBe("recruit"); // Lv 3
    expect(session.offers.every((o) => o.kind === "recruit")).toBe(true);
    session.choose(0);
    expect(session.army.list).toHaveLength(1);
    expect(session.state).toBe("playing");
  });
});
