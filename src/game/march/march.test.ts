import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { ENEMY_INDEX, ENEMIES } from "../../content/enemies";
import { isGeneral } from "../../content/generals";
import { MARCH, REST, type StopKind } from "../../content/march";
import { STAGE_IDS, STAGES } from "../../content/stages";
import { DT, makeRun, slay, STILL, wait, type Run } from "../../test-support/towerRun";
import { PLAIN_RUN } from "../Session";
import { enemiesAt } from "./March";
import type { Stop } from "./Route";

/** A run on a march over the whole land, with the map before it. */
function march(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  run.session.restart(NO_BOOSTS, "commander", "graveyard", false, { ...PLAIN_RUN, march: STAGE_IDS });
  return run;
}

/** On until the map is unrolled, whatever is offered on the way; the seconds it took. */
function toMap(run: Run): number {
  const { session, hero } = run;
  const from = session.elapsed;
  for (let k = 0; k < 6000; k++) {
    if (session.state === "levelup") {
      if (session.draft === "road") return session.elapsed - from;
      session.choose(0);
    }
    hero.hp = hero.maxHp;
    session.update(DT, STILL);
  }
  throw new Error("the map did not open");
}

/** The hero is at some stop of this `kind` (and `layer`), however they got there. */
function at(kind: StopKind, layer?: number): Run & { stop: Stop } {
  for (let seed = 1; seed < 200; seed++) {
    const run = march(seed);
    const stop = run.session.march.route!.stops.find(
      (s) => s.kind === kind && (layer === undefined || s.layer === layer),
    );
    if (!stop) continue;
    run.session.offers = [{ kind: "road", stop }];
    run.session.elapsed = stop.layer * MARCH.seconds;
    run.session.choose(0);
    return { ...run, stop };
  }
  throw new Error(`no map has a ${kind} there`);
}

const kindsOn = ({ swarm }: Run) =>
  Array.from({ length: swarm.count }, (_, i) => i)
    .filter((i) => swarm.isAlive(i) && !swarm.common(i))
    .map((i) => swarm.kinds[swarm.kind[i]].name);

/** Where the first forty seconds of a march lead. */
function walk(seed: number) {
  const run = march(seed);
  run.session.choose(0);
  wait(run, 40);
  const { session, hero, swarm } = run;
  return [session.kills, session.stageId, hero.position.x, swarm.count, session.xp.level];
}

describe("a march", () => {
  it("begins on the map: nobody fights before a road is picked", () => {
    const { session, swarm } = march();
    expect([session.state, session.draft]).toEqual(["levelup", "road"]);
    expect(session.offers.map((o) => o.kind === "road" && o.stop.layer)).toEqual([0, 0, 0]);
    session.update(1, STILL);
    expect(session.elapsed).toBe(0);
    expect(swarm.count).toBe(0);
  });

  it("goes to the battlefield that was picked, and fights there in its own strength", () => {
    const { session, hero } = march();
    const { stop } = session.offers[1] as { stop: Stop };
    let moved = 0;
    session.onMarch = () => moved++;
    session.choose(1);
    expect(session.state).toBe("playing");
    expect(session.stageId).toBe(stop.stage);
    expect(session.stage.name).toBe(STAGES[stop.stage].name);
    expect(session.march.at).toBe(stop);
    expect(session.stage.hpMul).toBe(MARCH.hp[0]);
    expect(Math.hypot(hero.position.x, hero.position.z)).toBeLessThanOrEqual(MARCH.spread);
    expect(moved).toBe(1);
  });

  it("holds a stop so long, then the field empties and the next roads open", () => {
    const run = march();
    const { session, swarm, cues } = run;
    session.choose(0);
    expect(session.bossIn).toBeCloseTo(MARCH.seconds);
    wait(run, 30);
    expect(swarm.alive).toBeGreaterThan(0);
    expect(session.bossIn).toBeCloseTo(MARCH.seconds - 30, 0);
    const { next } = session.march.at!;
    const took = 30 + toMap(run);
    expect(took).toBeCloseTo(MARCH.seconds + MARCH.closing, 0);
    expect(cues.count("marchHorn")).toBe(1);
    expect(swarm.alive).toBe(0);
    expect(session.offers.map((o) => o.kind === "road" && o.stop.id)).toEqual([...next]);
  });

  it("takes along what lies about: the experience at once, a chest to the next field", () => {
    const run = march();
    const { session, gems, hero } = run;
    session.choose(0);
    wait(run, 60);
    toMap(run);
    const { level } = session.xp;
    session.choose(0);
    wait(run, 50);
    session.chests.drop(hero.position.x + 200, hero.position.z);
    for (let k = 0; k < 20; k++) gems.drop(hero.position.x + 200, hero.position.z, 40);
    toMap(run);
    expect(gems.count).toBe(0);
    expect(session.xp.level).toBeGreaterThan(level + 3);
    session.choose(0);
    const { chests } = session;
    expect(chests.count).toBeGreaterThan(0);
    for (let k = 0; k < chests.count; k++) {
      const far = Math.hypot(chests.x(k) - hero.position.x, chests.z(k) - hero.position.z);
      expect(far).toBeCloseTo(MARCH.beside);
    }
  });

  it("grows harder from stop to stop, wherever they lie", () => {
    const strength = [0, 2, 5, 7].map((layer) => {
      const { session } = at("battle", layer);
      return [session.stage.hpMul, session.stage.hurtMul];
    });
    expect(strength).toEqual([0, 2, 5, 7].map((layer) => [MARCH.hp[layer], MARCH.hurt[layer]]));
  });

  it("has nothing come by itself that waits at a stop", () => {
    const run = march();
    const { session } = run;
    session.elapsed = 390;
    session.offers = [{ kind: "road", stop: session.march.route!.stops.find((s) => s.kind === "battle")! }];
    session.choose(0);
    toMap(run);
    expect(session.omens.seen).toEqual([]);
    expect(session.ploys.record).toEqual([]);
    expect(session.rift.past).toEqual([]);
    expect(session.challenge.end).toBeNull();
  });
});

describe("the stops of a march", () => {
  it("異象: the omen that was told, and a chest for whoever is still there afterwards", () => {
    const run = at("omen");
    const { session, stop, cues } = run;
    wait(run, 4);
    expect([session.omens.phase, session.omens.id]).toEqual(["coming", stop.omen]);
    wait(run, 4);
    expect(session.omens.ruling).toBe(stop.omen);
    const chests = cues.count("chestDrop");
    for (let t = 0; t < 40 && session.omens.phase !== "idle"; t += 0.5) wait(run, 0.5);
    wait(run, 0.2);
    expect(session.omens.seen).toEqual([stop.omen]);
    expect(cues.count("chestDrop")).toBeGreaterThan(chests);
  });

  it("軍師: two stratagems, one after the other", () => {
    const run = at("ploy");
    toMap(run);
    const ids = run.session.ploys.record.map((r) => r.id);
    expect(ids.length).toBe(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("叫陣: the one who was told of calls the hero out", () => {
    const run = at("duel");
    const { session, stop } = run;
    wait(run, 5);
    expect([session.challenge.phase, session.challenge.id]).toEqual(["coming", stop.duel]);
    wait(run, 5);
    expect(session.challenge.rages).toBe(true);
    expect(kindsOn(run)).toContain(ENEMIES[stop.duel!].name);
  });

  it("裂縫: it leads to the world that was told, and the stop goes on behind it", () => {
    const run = at("rift");
    const { session, stop, hero } = run;
    wait(run, 4);
    expect([session.rift.phase, session.rift.id]).toEqual(["open", stop.rift]);
    hero.position.x = session.rift.x;
    hero.position.z = session.rift.z;
    wait(run, 0.2);
    expect(session.rift.inside).toBe(true);
    const { elapsed } = session;
    toMap(run);
    expect(session.rift.past.map((v) => v.id)).toEqual([stop.rift]);
    expect(session.elapsed - elapsed).toBeLessThan(MARCH.seconds + MARCH.closing);
  });

  it("強敵: elites from the start; later on the field's own mini-boss leads them", () => {
    const early = at("elite", 2);
    wait(early, 7);
    expect(kindsOn(early).length).toBeGreaterThanOrEqual(2);
    const late = at("elite", 6);
    wait(late, 7);
    const chief = STAGES[late.stop.stage].events.find((ev) => isGeneral(ev.enemy))!.enemy;
    expect(kindsOn(late)).toContain(ENEMIES[chief].name);
  });

  it("waits for what is under way, but not for ever", () => {
    const run = at("omen");
    const { session } = run;
    wait(run, 60);
    session.omens.call("ghosts");
    wait(run, MARCH.seconds - 60 + 5);
    expect(session.march.phase).toBe("held");
    expect(session.bossIn).toBe(0);
    session.ploys.summon("fort");
    wait(run, MARCH.patience - 4);
    expect(session.march.phase).not.toBe("held");
    expect(session.omens.phase).toBe("idle");
    expect(session.ploys.phase).toBe("idle");
  });

  it("names every enemy that can come there", () => {
    for (const kind of ["battle", "elite", "duel", "boss"] as const) {
      const run = at(kind);
      const known = new Set(enemiesAt(run.stop).map((id) => ENEMY_INDEX[id]));
      wait(run, 50);
      const { swarm } = run;
      const there = Array.from({ length: swarm.count }, (_, i) => swarm.kind[i]);
      expect(there.length).toBeGreaterThan(5);
      expect(there.filter((k) => !known.has(k))).toEqual([]);
    }
    expect(enemiesAt(at("camp").stop)).toEqual([]);
  });
});

describe("a night in the camp", () => {
  it("takes the time of a stop without a fight, and then the map opens again", () => {
    const { session, swarm, stop } = at("camp");
    expect(session.draft).toBe("rest");
    expect(session.elapsed).toBe((stop.layer + 1) * MARCH.seconds);
    expect(swarm.count).toBe(0);
    session.choose(0);
    expect(session.draft).toBe("road");
    expect(session.offers.map((o) => o.kind === "road" && o.stop.layer)).toContain(stop.layer + 1);
  });

  it("圍爐: whole again, and with more to lose", () => {
    const { session, hero } = at("camp");
    const { maxHp } = hero;
    hero.hp = 10;
    session.choose(0);
    expect(hero.maxHp).toBe(Math.round(maxHp * (1 + REST.life)));
    expect(hero.hp).toBe(hero.maxHp);
    // Only for this march.
    session.restart();
    expect(hero.maxHp).toBe(maxHp);
  });

  it("操練: draft after draft of skills, then the road", () => {
    const { session } = at("camp");
    session.choose(1);
    const drafts: string[] = [];
    while (session.draft !== "road") {
      drafts.push(session.draft);
      session.choose(0);
    }
    expect(drafts).toEqual(Array.from({ length: REST.drafts }, () => "upgrade"));
  });

  it("點兵: a star, and new soldiers", () => {
    const run = at("camp");
    const { session, army } = run;
    const before = army.list.length;
    session.choose(2);
    const drafts: string[] = [];
    while (session.draft !== "road") {
      drafts.push(session.draft);
      session.choose(0);
    }
    expect(drafts.length).toBe(1 + REST.recruits);
    expect(army.list.length + army.list.reduce((sum, s) => sum + s.star, 0)).toBeGreaterThan(before);
  });
});

describe("the end of a march", () => {
  it("is its master's fall", () => {
    const run = at("boss");
    const { session, swarm, stop } = run;
    const { finalBoss } = STAGES[stop.stage];
    expect(session.bossIn).toBeCloseTo(MARCH.masterAfter);
    wait(run, MARCH.masterAfter + 1);
    const i = Array.from({ length: swarm.count }, (_, k) => k).find(
      (k) => swarm.isAlive(k) && swarm.kind[k] === ENEMY_INDEX[finalBoss],
    )!;
    expect(i).toBeDefined();
    slay(run, swarm.uid[i]);
    session.update(DT, STILL);
    expect(session.state).toBe("won");
    const { march: record, won } = session.report();
    expect(won).toBe(true);
    expect(record!.master).toBe(finalBoss);
    expect(record!.stops).toBe(record!.path.length);
  });

  it("tells how far it went when the hero falls", () => {
    const run = march();
    const { session, hero } = run;
    session.choose(0);
    toMap(run);
    session.choose(0);
    wait(run, 10);
    expect(session.report().march!.stops).toBe(1);
    hero.hp = 0;
    session.update(DT, STILL);
    expect(session.state).toBe("dead");
    const { march: record } = session.report();
    expect([record!.stops, record!.path.length]).toEqual([1, 2]);
    expect(record!.path[1].stage).toBe(session.stageId);
  });

  it("leaves nothing of itself in the next, ordinary run", () => {
    const run = march();
    const { session } = run;
    session.choose(0);
    wait(run, 5);
    session.restart(NO_BOOSTS, "commander", "abyss");
    expect(session.state).toBe("playing");
    expect(session.stage).toBe(STAGES.abyss);
    expect(session.report().march).toBeUndefined();
    expect(session.bossIn).toBe(STAGES.abyss.bossAt);
  });

  it("is the same march for the same seed", () => {
    expect(walk(11)).toEqual(walk(11));
  });
});
