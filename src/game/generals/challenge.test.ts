import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { DUEL, GENERAL, GENERAL_IDS, isGeneral, STORY_GENERALS } from "../../content/generals";
import { STAGE_IDS, STAGES, STORY_STAGES, type StageId } from "../../content/stages";
import { place } from "../../test-support/fixtures";
import { DT, makeRun, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";
import { DEATH_KNIGHT } from "../enemies/bosses";

/** The third minute on an empty field: nobody comes, and the hero has neither weapons nor soldiers. */
function field(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  run.gems.drop = () => undefined;
  step(run);
  run.swarm.clear();
  run.cues.clear();
  session.elapsed = DUEL.at - DT;
  return run;
}

/** An enemy at (x, z) of the hero. */
function enemy(run: Run, x: number, z: number, kind: EnemyId = "skeleton"): number {
  const { swarm, hero } = run;
  const i = swarm.spawnAt(0, 0, 1e6, ENEMY_INDEX[kind]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  return swarm.uid[i];
}

/** The ring is closed, and he stands in it. */
function duel(run = field()): Run {
  wait(run, DUEL.lead + 3 * DT);
  expect(run.session.challenge.phase).toBe("fight");
  return run;
}

/** He who came, in the swarm. */
const foe = ({ session, swarm }: Run) => swarm.indexOf(session.challenge["uid"]);

/** How far `uid` is from the middle of the ring. */
const off = ({ session: { challenge }, swarm }: Run, uid: number) => {
  const i = swarm.indexOf(uid);
  return Math.hypot(swarm.x[i] - challenge.x, swarm.z[i] - challenge.z);
};

/** Who calls the hero out on a battlefield, over sixty runs. */
const callersOn = (stage: StageId) =>
  new Set(Array.from({ length: 60 }, (_, seed) => makeRun(stage, false, seed).session.challenge.id));

describe("叫陣", () => {
  it("one of another battlefield comes, the same in the same run", () => {
    for (const stage of STAGE_IDS) {
      const own = STAGES[stage].events.find((ev) => isGeneral(ev.enemy))!.enemy;
      const came = Array.from({ length: 12 }, (_, seed) => makeRun(stage, false, seed).session.challenge.id);
      expect(came).not.toContain(own);
      expect(new Set(came).size).toBeGreaterThan(1);
      expect(makeRun(stage, false, 5).session.challenge.id).toBe(came[5]);
    }
  });

  it("on the story's battlefields only their own call the hero out, on the later ones everybody", () => {
    for (const stage of STORY_STAGES)
      expect(STORY_GENERALS).toEqual(expect.arrayContaining([...callersOn(stage)]));
    // (Somebody of a later battlefield than the one stood on: the forest's own calls nobody out there.)
    const late = GENERAL_IDS.filter((id) => !STORY_GENERALS.includes(id) && id !== "bladeDancer");
    expect(late.length === 0 || late.some((id) => callersOn("forest").has(id))).toBe(true);
  });

  it("is heard ahead; then he steps into the ring, and the crowd out of it", () => {
    const run = field();
    const { session, hero } = run;
    const { challenge } = session;
    const crowd = [enemy(run, 3, 0), enemy(run, -2, 2), enemy(run, 0, 5, "boneGolem"), enemy(run, 12, 3)];
    step(run);
    expect(challenge).toMatchObject({ phase: "coming", closed: false });
    expect(run.cues.count("duelCall")).toBe(1);
    duel(run);
    expect(run.cues.count("duelBegin")).toBe(1);
    expect(run.cues.count("bossArrive")).toBe(1);
    expect(run.swarm.kind[foe(run)]).toBe(ENEMY_INDEX[challenge.id]);
    expect(session.bossBar()?.name).toContain(ENEMIES[challenge.id].name);
    // They would be at the hero's throat in seconds; they stay where they are.
    hero.position.set(challenge.x, 0, challenge.z);
    wait(run, 1);
    let nearest = Infinity;
    for (let k = 0; k < 240; k++) {
      step(run);
      nearest = Math.min(nearest, ...crowd.map((uid) => off(run, uid)));
    }
    expect(nearest).toBeGreaterThan(DUEL.radius - 0.1);
    expect(off(run, run.swarm.uid[foe(run)])).toBeLessThan(DUEL.radius);
  });

  it("whoever watches does not lift a hand, and nobody is called to his side", () => {
    const run = duel();
    const { session, swarm } = run;
    swarm.dismiss(foe(run));
    // (Without him it would be over: he is only out of the way.)
    session.challenge.update = () => undefined;
    for (let k = 0; k < 6; k++) enemy(run, 7 + k * 0.2, k, "boneArcher");
    wait(run, 5);
    expect(run.cues.count("enemyShot")).toBe(0);
    expect(swarm.summonRoom).toBe(0);
    session.challenge.phase = "none";
    wait(run, 5);
    expect(run.cues.count("enemyShot")).toBeGreaterThan(0);
  });

  it("only he has a health bar and an arrow while the ring is closed", () => {
    const run = field();
    const { session, swarm } = run;
    session["arrive"]({ at: 0, enemy: "boneGolem", count: 1, announce: "" }, 10);
    expect(session.threats()).toHaveLength(1);
    duel(run);
    const { challenge } = session;
    expect(session.threats().map((t) => t.uid)).toEqual([challenge["uid"]]);
    expect(session.bossBar()?.name).toBe(ENEMIES[challenge.id].name);
    swarm.damage(foe(run), 1e9, 0, 0);
    expect(session.threats()).toEqual([]);
    expect(session.bossBar()).toBeNull();
    challenge.stop();
    expect(session.bossBar()?.name).toBe(ENEMIES.boneGolem.name);
  });

  it("beaten in time he kneels; the ring holds until he has his answer, then all are thrown back", () => {
    const run = duel();
    const { session, swarm, hero } = run;
    const { challenge, generals } = session;
    const crowd = [enemy(run, 9, 0), enemy(run, -9, 1)];
    // At the very edge: his treasure would lie outside.
    place(swarm, foe(run), challenge.x + DUEL.radius - 1, challenge.z);
    hero.position.set(challenge.x + 1, 0, challenge.z);
    step(run);
    swarm.damage(foe(run), 1e9, 0, 0);
    expect(challenge).toMatchObject({ phase: "yield", end: "won", rages: false, closed: true });
    expect(generals.offer?.id).toBe(challenge.id);
    // His treasure, but no 將星: that is what the field's own one carries.
    const { chests, relics } = session;
    expect(chests.count).toBe(1);
    expect(relics.count).toBe(0);
    expect(Math.hypot(chests.x(0) - challenge.x, chests.z(0) - challenge.z)).toBeLessThan(DUEL.radius);
    wait(run, 6);
    for (const uid of crowd) expect(off(run, uid)).toBeGreaterThan(DUEL.radius - 0.1);
    hero.position.set(generals.offer!.x, 0, generals.offer!.z);
    wait(run, GENERAL.pledge + 0.1);
    expect(generals.id).toBe(challenge.id);
    expect(challenge).toMatchObject({ phase: "none", closed: false, end: "won" });
    expect(run.cues.count("duelEnd")).toBe(1);
    expect(swarm.summonRoom).toBeGreaterThan(0);
    const before = crowd.map((uid) => off(run, uid));
    wait(run, 0.4);
    crowd.forEach((uid, k) => expect(off(run, uid)).toBeGreaterThan(before[k]));
  });

  it("when the time is up he goes, and leaves nothing", () => {
    const run = duel();
    const { session } = run;
    // (His blows would drive nobody out: the hero cannot be hurt for long here.)
    wait(run, DUEL.seconds - 1);
    const { challenge, hazards } = session;
    expect(challenge.rages).toBe(true);
    // A last blow that would come down after he has gone.
    hazards.actor = challenge["uid"];
    hazards.strike(run.time.value, 3, 10, { shape: "circle", x: challenge.x, z: challenge.z, radius: 9 });
    hazards.actor = 0;
    wait(run, 1.2);
    expect(hazards.list.filter((h) => h.role === "strike")).toEqual([]);
    expect(session.challenge).toMatchObject({ phase: "none", end: "drawn" });
    expect(run.cues.count("duelLeave")).toBe(1);
    expect(session.chests.count).toBe(0);
    expect(session.generals.offer).toBeNull();
    expect(session.bossBar()).toBeNull();
  });

  it("whoever walks out of the ring has given up; a step over the line is not that yet", () => {
    const run = duel();
    const { session, hero } = run;
    const { challenge } = session;
    const far = challenge.x + DUEL.radius + 1;
    hero.position.set(far, 0, challenge.z);
    wait(run, DUEL.out * 0.7);
    hero.position.set(challenge.x, 0, challenge.z);
    wait(run, 0.2);
    expect(challenge).toMatchObject({ rages: true, outFor: 0 });
    hero.position.set(far, 0, challenge.z);
    wait(run, DUEL.out + 0.1);
    expect(challenge).toMatchObject({ phase: "none", end: "fled" });
  });

  it("waits for his looks and for whatever else has the field, but not for ever", () => {
    const run = field();
    const { session } = run;
    const { challenge } = session;
    challenge.ready = false;
    wait(run, 2);
    expect(challenge.phase).toBe("none");
    challenge.ready = true;
    session.omens.summon("gold");
    wait(run, 2);
    expect(challenge.phase).toBe("none");
    session.omens.stop();
    step(run);
    expect(challenge.phase).toBe("coming");
    const late = field();
    late.session.elapsed = DUEL.latest + 1;
    wait(late, 1);
    late.session.elapsed = DUEL.at;
    wait(late, 1);
    expect(late.session.challenge.phase).toBe("none");
  });

  it("he does not strike as hard as on a field of his own", () => {
    const run = field();
    run.session.challenge.id = "deathKnight";
    duel(run);
    const { hazards, challenge } = run.session;
    const blows = new Set<number>();
    for (let k = 0; k < 60 * 12; k++) {
      // Within his reach, so that he strikes.
      run.hero.position.set(challenge.x, 0, challenge.z);
      step(run);
      for (const h of hazards.list) if (h.damage > 0) blows.add(h.damage);
    }
    expect([...blows]).toContain(DEATH_KNIGHT.slashDamage * DUEL.might);
    expect(Math.max(...blows)).toBeLessThan(DEATH_KNIGHT.slashDamage);
    expect(hazards.might).toBe(1);
  });

  it("the simulated player fights him inside the ring", () => {
    const run = duel();
    const { session, swarm, gems, hero } = run;
    const { challenge } = session;
    const bot = new Bot(1);
    const move = { ...STILL };
    let widest = 0;
    for (let k = 0; k < 60 * 15; k++) {
      bot.steer(session, swarm, gems, move);
      step(run, move);
      widest = Math.max(widest, Math.hypot(hero.position.x - challenge.x, hero.position.z - challenge.z));
    }
    expect(challenge.rages).toBe(true);
    expect(widest).toBeLessThan(DUEL.radius + 1.5);
  });

  it("nobody comes in a new player's first run", () => {
    const run = field();
    run.session.restart(undefined, undefined, undefined, false, { rank: 0, daily: null, calm: true });
    run.session["director"].update = () => undefined;
    run.session.elapsed = DUEL.at;
    wait(run, DUEL.lead + 1);
    expect(run.session.challenge.phase).toBe("none");
  });

  it("every one of them can come", () => {
    for (const id of GENERAL_IDS) {
      const run = field();
      run.session.challenge.id = id;
      duel(run);
      wait(run, 12);
      expect({ id, rages: run.session.challenge.rages }).toEqual({ id, rages: true });
    }
  });
});
