import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { ENEMIES, ENEMY_IDS, type EnemyId } from "../content/enemies";
import { OMEN } from "../content/omens";
import { BLACK, MAX_RANK, PLAIN_RANKS, rankRules } from "../content/ranks";
import { stageDef } from "../content/stages";
import { makeRun, STILL, type Run } from "../test-support/towerRun";
import { OmenSchedule } from "./omens/OmenSchedule";

/** A run on the graveyard under a banner of `rank`, whose hero cannot fall. */
function under(rank: number): Run {
  const run = makeRun("graveyard", false);
  run.session.restart(NO_BOOSTS, "commander", "graveyard", false, { rank, daily: null });
  run.hero.immortal = true;
  return run;
}

function pass({ session, hero }: Run, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    hero.immortal = true;
    if (session.state === "levelup") session.choose(0);
    else session.update(1 / 30, STILL);
  }
}

/** The stage sends `enemy` now. Everyone of that kind on the field. */
function send({ session, swarm }: Run, enemy: EnemyId): number[] {
  session["arrive"]({ at: session.elapsed, enemy, count: 1, announce: "" }, 5000);
  return alive(swarm, enemy);
}

const alive = (swarm: Run["swarm"], enemy: EnemyId) =>
  Array.from({ length: swarm.count }, (_, i) => i).filter(
    (i) => swarm.isAlive(i) && ENEMY_IDS[swarm.kind[i]] === enemy,
  );

/** A minute under a banner of `rank`. */
function risen(rank: number): Run {
  const run = under(rank);
  pass(run, 60);
  return run;
}

describe("黑旗", () => {
  it("adds a rule with each rank above the fifth, and none below", () => {
    for (let rank = 0; rank <= MAX_RANK; rank++)
      expect(rankRules(rank).size).toBe(Math.max(0, rank - PLAIN_RANKS));
  });

  it("六階: an elite comes with guards, and is hardly hurt before they have fallen", () => {
    const run = under(6);
    pass(run, 1);
    const { swarm, session } = run;
    const [i] = send(run, "boneGolem");
    const uid = swarm.uid[i];
    expect(session.blackBanner.guardsOf(uid)).toBe(BLACK.guards.count);
    expect(session.bossBar()).toMatchObject({ invulnerable: true, status: "護衛 ×4" });
    const before = swarm.hp[i];
    swarm.damage(i, 100, 0, 0);
    expect(before - swarm.hp[i]).toBeCloseTo(100 * BLACK.guards.through);

    const guards: number[] = [];
    session.blackBanner.forEachGuard((_x, _z, guard) => guards.push(guard));
    for (const guard of guards) swarm.damage(swarm.indexOf(guard), 1e9, 0, 0);
    expect(session.blackBanner.guardsOf(uid)).toBe(0);
    const now = swarm.indexOf(uid);
    const hp = swarm.hp[now];
    swarm.damage(now, 100, 0, 0);
    expect(hp - swarm.hp[now]).toBeCloseTo(100);
  });

  it("the master himself needs no guards, and below the sixth nobody has any", () => {
    const run = under(6);
    pass(run, 1);
    const [king] = send(run, "lichKing");
    expect(run.session.blackBanner.guardsOf(run.swarm.uid[king])).toBe(0);
    const plain = under(PLAIN_RANKS);
    pass(plain, 1);
    const [golem] = send(plain, "boneGolem");
    expect(plain.session.blackBanner.guardsOf(plain.swarm.uid[golem])).toBe(0);
    expect(plain.swarm.cover).toBeUndefined();
  });

  it("七階: twice as many omens, none of them while a master arrives", () => {
    expect(BLACK.skies).toHaveLength(OMEN.at.length * 2);
    const bosses = stageDef("graveyard")
      .events.filter((e) => "boss" in ENEMIES[e.enemy])
      .map((e) => e.at);
    for (const at of BLACK.skies)
      for (const boss of bosses) {
        const early = at + OMEN.jitter + OMEN.seconds <= boss - OMEN.clear;
        expect(early || at - OMEN.jitter - OMEN.lead >= boss + OMEN.clear).toBe(true);
      }
    const schedule = new OmenSchedule(1, false, undefined, BLACK.skies);
    let n = 0;
    for (; schedule.at < Infinity; schedule.advance()) n++;
    expect(n).toBe(BLACK.skies.length);
  });

  it("八階: some of the fallen stand up again", () => {
    const { cues, session, swarm } = risen(8);
    expect(cues.count("restless")).toBeGreaterThan(0);
    // They come as shades, and none of them twice.
    const up = Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.shade[i]);
    for (const i of up) expect(session.blackBanner.rose(swarm.uid[i])).toBe(true);
    expect(risen(7).cues.count("restless")).toBe(0);
  });

  it("九階: whoever has lost half their HP walks and strikes faster", () => {
    const run = under(9);
    pass(run, 1);
    const { swarm, session } = run;
    const [i] = send(run, "deathKnight");
    const uid = swarm.uid[i];
    const speed = swarm.speedOf(i);
    pass(run, 0.1);
    expect(session.blackBanner.paceOf(uid)).toBe(1);
    swarm.hp[swarm.indexOf(uid)] *= 0.4;
    pass(run, 0.1);
    expect(session.blackBanner.paceOf(uid)).toBe(BLACK.fury.pace);
    expect(swarm.speedOf(swarm.indexOf(uid))).toBeCloseTo(speed * BLACK.fury.speed);
  });

  it("十階: the master comes with everyone who was there before him, and they kneel no more", () => {
    const run = under(10);
    pass(run, 1);
    const { swarm, session } = run;
    send(run, "lichKing");
    const court = ["boneGolem", "necromancer", "deathKnight"] as const;
    for (const id of court) expect(alive(swarm, id)).toHaveLength(1);
    const golem = swarm.uid[alive(swarm, "boneGolem")[0]];
    expect(session.blackBanner.cameBack(golem)).toBe(true);
    session.blackBanner.forEachGuard((_x, _z, guard) => swarm.damage(swarm.indexOf(guard), 1e9, 0, 0));
    swarm.damage(swarm.indexOf(golem), 1e9, 0, 0);
    expect(session.mounts.kneeling).toBeNull();
  });

  it("holds for its run only", () => {
    const run = under(MAX_RANK);
    pass(run, 1);
    run.session.restart();
    pass(run, 1);
    const [golem] = send(run, "boneGolem");
    expect(run.session.blackBanner.guardsOf(run.swarm.uid[golem])).toBe(0);
  });
});
