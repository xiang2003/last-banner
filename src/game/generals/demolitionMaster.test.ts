import { describe, expect, it } from "vitest";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { CREEDS, GENERAL, MOVES } from "../../content/generals";
import { place } from "../../test-support/fixtures";
import { makeRun, step, wait, type Run } from "../../test-support/towerRun";
import { EXPOSE_MUL } from "../EnemySwarm";

const MOVE = MOVES.demolitionMaster;

/** 爆破大師 serves, on an otherwise empty field, and strikes his great move next. */
function serving(): Run {
  const run = makeRun("graveyard", false);
  const { session, swarm, hero } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  run.gems.drop = () => undefined;
  step(run);
  swarm.clear();
  session.generals.fell("demolitionMaster", hero.position.x + 1, hero.position.z);
  wait(run, GENERAL.kneels + GENERAL.pledge + GENERAL.rises + 0.2);
  swarm.clear();
  run.cues.clear();
  session.generals["blows"] = GENERAL.great - 1;
  return run;
}

/** An enemy at (x, z) of the hero, rooted there. */
function enemy({ swarm, hero }: Run, x: number, z: number, hp = 1e6, kind: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(0, 0, hp, ENEMY_INDEX[kind]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  swarm.root(i, 1e9);
  return i;
}

const lost = ({ swarm }: Run, i: number) => swarm.maxHp[i] - swarm.hp[i];

describe("爆破大師 as a general", () => {
  it("serves, and his barrels go off one after another along a row of enemies", () => {
    const run = serving();
    const { session, cues } = run;
    expect(session.generals).toMatchObject({ id: "demolitionMaster", phase: "serving" });
    const row = [-3.4, -1.7, 0, 1.7, 3.4].map((z) => enemy(run, 4, z));
    const apart = enemy(run, -5, 0);
    wait(run, GENERAL.windup + 0.2);
    const { kegs } = session.hazards.frost;
    expect(kegs.list).toHaveLength(MOVE.barrels);
    // The row runs as the enemies stand.
    const [first, last] = [kegs.list[0], kegs.list[MOVE.barrels - 1]];
    expect(Math.abs(first.x - last.x)).toBeLessThan(0.1);
    expect(Math.abs(first.z - last.z)).toBeCloseTo((MOVE.barrels - 1) * MOVE.apart, 1);
    expect(cues.count("frostChainBlast")).toBe(0);
    wait(run, MOVE.burns);
    expect(cues.count("frostChain")).toBe(MOVE.barrels);
    expect(cues.count("frostChainBlast")).toBeGreaterThan(0);
    expect(kegs.list.length).toBeLessThan(MOVE.barrels);
    wait(run, MOVE.every * MOVE.barrels);
    expect(cues.count("frostChainBlast")).toBe(MOVE.barrels);
    expect(kegs.list).toHaveLength(0);
    for (const i of row) expect(lost(run, i)).toBeGreaterThan(0);
    expect(lost(run, apart)).toBe(0);
  });

  it("his flare hangs over the strongest in sight, whom everybody strikes harder while it does", () => {
    const run = serving();
    const { session, swarm, cues } = run;
    enemy(run, 3, 1);
    const giant = enemy(run, 4, -1, 1e6, "armoredGiant");
    wait(run, GENERAL.windup + 0.2);
    const { kegs } = session.hazards.frost;
    expect(cues.count("frostFlare")).toBe(1);
    expect(kegs.marked()).toBe(giant);
    const before = swarm.hp[giant];
    swarm.damage(giant, 100, 0, 0);
    expect(before - swarm.hp[giant]).toBeCloseTo(100 * EXPOSE_MUL, 0);
    session.generals["nextIn"] = 99;
    wait(run, MOVE.flare);
    expect(kegs.flare).toBeNull();
    expect(swarm.isExposed(giant)).toBe(false);
  });

  it("the flare goes out with whom it hangs over, and nothing is left when the field is cleared", () => {
    const run = serving();
    const { session, swarm } = run;
    const giant = enemy(run, 4, 0, 1e6, "armoredGiant");
    wait(run, GENERAL.windup + 0.2);
    const { frost } = session.hazards;
    expect([frost.kegs.marked(), frost.busy]).toEqual([giant, true]);
    session.generals["nextIn"] = 99;
    swarm.damage(giant, 1e9, 0, 0);
    wait(run, 0.1);
    expect(frost.kegs.flare).toBeNull();
    session.hazards.clear();
    expect(frost.busy).toBe(false);
  });

  it("barrels whose time never comes, because he was called away, are gone soon after", () => {
    const run = serving();
    enemy(run, 4, 0);
    wait(run, GENERAL.windup + 0.2);
    const { generals, hazards } = run.session;
    expect(hazards.frost.kegs.list.length).toBeGreaterThan(0);
    generals["drop"]();
    generals["nextIn"] = 99;
    wait(run, 2);
    expect(run.cues.count("frostChainBlast")).toBe(0);
    expect(hazards.frost.kegs.list).toHaveLength(0);
  });

  it("引信未熄: whoever he fells goes off a moment later and takes their neighbours along", () => {
    const run = serving();
    const { session, swarm } = run;
    session.generals["nextIn"] = 99;
    const weak = enemy(run, 4, 0, 1);
    const beside = enemy(run, 4 + CREEDS.demolitionMaster.radius * 0.8, 0);
    session.generals["muster"]();
    session.generals.hit(weak, 1);
    expect([swarm.isAlive(weak), lost(run, beside)]).toEqual([false, 0]);
    const uid = swarm.uid[beside];
    wait(run, CREEDS.demolitionMaster.fuse + 0.1);
    expect(lost(run, swarm.indexOf(uid))).toBeGreaterThan(0);
  });
});
