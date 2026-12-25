import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { BALANCE } from "../../content/balance";
import { DANCE, petalsAt } from "../../content/dancer";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { HeroId } from "../../content/heroes";
import { makeArmy, makeGameSwarm, makeGems, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { goIn, makeRun, rise } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { Bot, BOT_STEP } from "../Bot";
import { CueLog } from "../cues";
import { Session } from "../Session";

const DT = 1 / 60;

/** A run on an empty field: nobody comes, and the hero's own weapons stay quiet. */
function field(hero: HeroId = "dancer") {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const cues = new CueLog();
  const leader = makeHero();
  const gems = makeGems();
  // Nobody levels up in the middle of it.
  gems.drop = () => undefined;
  const session = new Session({
    hero: leader,
    army: makeArmy(),
    swarm,
    gems,
    time,
    cues,
    rng: seededRng(3),
  });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  session["director"].update = () => undefined;
  session["weapons"].clear();
  return { session, swarm, hero: leader, cues, dance: session.dance };
}
type Field = ReturnType<typeof field>;

/** Walk toward (x, z) for so long; (0, 0) stands. */
function go({ session, hero }: Field, x: number, z: number, seconds = DT): void {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    hero.hp = hero.maxHp;
    session.update(DT, { x, z });
  }
}

/** Walk on until the chain has `n` footprints. */
function bloom(run: Field, n: number, x = 1, z = 0): void {
  for (let k = 0; k < 600 && run.dance.count < n; k++) go(run, x, z);
}

/** Stand still until the figure is done. */
function finish(run: Field): void {
  go(run, 0, 0, DANCE.stop + DANCE.run + 0.1);
}

/** An enemy that stays where it is put. */
function enemy({ swarm }: Field, x: number, z: number, kind: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(x, z, 1e6, ENEMY_INDEX[kind]);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

/** Once round, so that the chain closes; the middle of the round. */
function round(run: Field): { x: number; z: number } {
  const { dance } = run;
  const turn = (DANCE.stride * 10) / 5.5;
  for (let t = 0; t < turn * 1.5 && dance.loops.count === 0; t += DT) {
    const a = (t / turn) * Math.PI * 2;
    go(run, Math.cos(a), Math.sin(a));
  }
  let x = 0;
  let z = 0;
  for (let k = 0; k < dance.count; k++) {
    x += dance.x[k] / dance.count;
    z += dance.z[k] / dance.count;
  }
  return { x, z };
}

/** What one figure does to somebody of `kind` beside it, with weapons of so many levels. */
function figure(levels: number, kind: EnemyId = "skeleton"): number {
  const run = field();
  run.session.loadout.weapons.set("gale", levels);
  bloom(run, 8);
  const i = enemy(run, run.dance.x[3], run.dance.z[3] + 0.4, kind);
  const { uid } = run.swarm;
  const was = uid[i];
  finish(run);
  return 1e6 - run.swarm.hp[run.swarm.indexOf(was)];
}

describe("步步生花", () => {
  it("leaves a footprint at every stride, and the oldest fades when the chain is full", () => {
    const run = field();
    bloom(run, 5);
    const { dance } = run;
    expect(dance.x[1] - dance.x[0]).toBeGreaterThanOrEqual(DANCE.stride - 1e-3);
    expect(dance.x[1] - dance.x[0]).toBeLessThan(DANCE.stride + 0.15);
    go(run, 1, 0, 6);
    expect(dance.count).toBe(DANCE.petals);
    expect(dance.x[0]).toBeGreaterThan(5);
  });

  it("holds a longer chain with the level", () => {
    expect(petalsAt(1)).toBe(DANCE.petals);
    expect(petalsAt(1 + DANCE.perLevels)).toBe(DANCE.petals + 1);
    expect(petalsAt(99)).toBe(DANCE.most);
  });

  it("cuts whoever is beside the line when she stops, the oldest end first, and nobody else", () => {
    const run = field();
    bloom(run, 8);
    const { x, z } = run.dance;
    const first = enemy(run, x[1], z[1] + 0.6);
    const last = enemy(run, x[6], z[6] - 0.6);
    const away = enemy(run, x[4], z[4] + 4);
    go(run, 0, 0, DANCE.stop + DT);
    expect(run.dance.phase).toBe("figure");
    go(run, 0, 0, DANCE.run * 0.5);
    expect(run.swarm.hp[first]).toBeLessThan(1e6);
    expect(run.swarm.hp[last]).toBe(1e6);
    finish(run);
    expect(run.swarm.hp[last]).toBeLessThan(1e6);
    expect(run.swarm.hp[away]).toBe(1e6);
  });

  it("ends in its figure at a sharp turn, and goes on round a corner", () => {
    const run = field();
    bloom(run, 6);
    go(run, 0, 1);
    expect(run.dance.phase).toBe("steps");
    go(run, 0, 1, 0.4);
    go(run, 0, -1);
    expect(run.dance.phase).toBe("figure");
  });

  it("costs a breath before new footprints bloom", () => {
    const run = field();
    bloom(run, 6);
    go(run, -1, 0);
    go(run, -1, 0, DANCE.breath - 0.1);
    expect(run.dance.count === 0 || run.dance.phase !== "steps").toBe(true);
    go(run, -1, 0, 0.6);
    expect(run.dance.phase).toBe("steps");
    expect(run.dance.count).toBeGreaterThan(0);
  });

  it("gives nothing for standing still, and nothing to anybody else", () => {
    const run = field();
    go(run, 0, 0, 3);
    expect(run.dance.figures).toBe(0);
    const other = field("blademaster");
    go(other, 1, 0, 3);
    go(other, 0, 0, 1);
    expect(other.dance.count).toBe(0);
    expect(other.cues.count("petal")).toBe(0);
  });

  it("cuts once more what lies inside a chain that has closed itself, and harder", () => {
    const run = field();
    const middle = round(run);
    expect(run.dance.loops.count).toBe(1);
    expect(run.cues.count("danceClosed")).toBe(1);
    const inside = enemy(run, middle.x, middle.z);
    const away = enemy(run, middle.x + 6, middle.z);
    finish(run);
    expect(run.dance.rounds).toBe(1);
    expect(run.cues.count("roundDance")).toBe(1);
    expect(1e6 - run.swarm.hp[inside]).toBeGreaterThan(0);
    expect(run.swarm.hp[away]).toBe(1e6);
  });

  it("loses the last three footprints to a hit, and dances on", () => {
    const run = field();
    bloom(run, 8);
    const first = run.dance.x[0];
    run.dance.hurt();
    expect(run.dance.count).toBe(8 - DANCE.lost);
    expect(run.dance.x[0]).toBe(first);
    expect(run.dance.phase).toBe("steps");
    go(run, 1, 0, 0.3);
    expect(run.dance.count).toBe(8 - DANCE.lost + 1);
  });

  it("is told of every hit she takes", () => {
    const run = field();
    bloom(run, 8);
    run.hero.takeDamage(5, 100);
    expect(run.dance.count).toBe(8 - DANCE.lost);
    expect(run.cues.count("petalsLost")).toBe(1);
  });

  it("starts anew when she is put somewhere else", () => {
    const run = field();
    bloom(run, 6);
    run.hero.position.x += 40;
    go(run, 1, 0);
    expect(run.dance.count).toBe(0);
  });

  it("cuts harder with the levels of her weapons, and elites harder than the crowd", () => {
    const plain = figure(1);
    expect(figure(5) / plain).toBeCloseTo(1 + 4 * DANCE.perWeaponLevel, 1);
    expect(figure(1, "boneGolem") / plain).toBeCloseTo(DANCE.big, 1);
  });

  it("sends the blade on the way she was going, three of them from a full chain", () => {
    const run = field();
    bloom(run, 6);
    const ahead = enemy(run, run.hero.position.x + 3.2, run.hero.position.z);
    finish(run);
    go(run, 0, 0, 0.4);
    expect(run.cues.count("danceCrescent")).toBe(1);
    expect(run.swarm.hp[ahead]).toBeLessThan(1e6);
    const full = field();
    bloom(full, DANCE.petals);
    finish(full);
    expect(full.cues.count("danceCrescent")).toBe(3);
  });

  it("earns a petal for every figure in the beat, and loses one for any other", () => {
    const run = field();
    const turn = (seconds: number) => {
      go(run, 1, 0, seconds);
      go(run, 0, 0, 0.3);
    };
    for (let k = 0; k < 6; k++) turn(2.4);
    expect(run.dance.beat).toBe(DANCE.beats);
    turn(4);
    expect(run.dance.beat).toBe(DANCE.beats - 1);
    go(run, 0, 0, DANCE.rest + 1);
    turn(2.4);
    expect(run.dance.beat).toBe(0);
  });

  it("is danced on the other side of the mirror as well, but never cuts the reflection by that", () => {
    const run = field();
    const mirror = { line: -4, uid: 0 };
    run.dance["host"].mirror = () => mirror;
    bloom(run, 8);
    const { x, z } = run.dance;
    const beyond = enemy(run, x[4], 2 * mirror.line - z[4]);
    const reflection = enemy(run, x[6], 2 * mirror.line - z[6]);
    mirror.uid = run.swarm.uid[reflection];
    finish(run);
    expect(run.swarm.hp[beyond]).toBeLessThan(1e6);
    expect(run.swarm.hp[reflection]).toBe(1e6);
  });

  it("does not follow her into 通天塔, and works there", () => {
    const run = makeRun("citadel", true);
    const { session, hero } = run;
    session.restart(NO_BOOSTS, "dancer", "citadel", true);
    rise(run);
    const { dance } = session;
    for (let t = 0; t < 1.2; t += DT) session.update(DT, { x: -1, z: 0 });
    expect(dance.count).toBeGreaterThan(4);
    goIn(run);
    expect(session.tower.inside).toBe(true);
    for (let k = 0; k < dance.count; k++)
      expect(Math.hypot(dance.x[k] - hero.position.x, dance.z[k] - hero.position.z)).toBeLessThan(12);
    const { figures } = dance;
    for (let t = 0; t < 1.6; t += DT) session.update(DT, { x: 1, z: 0 });
    for (let t = 0; t < 0.4; t += DT) session.update(DT, { x: 0, z: 0 });
    expect(dance.figures).toBeGreaterThan(figures);
  });
});

/** A real run of `seconds` with the bot at the keys; nobody falls in it. Where everybody stands at its end. */
function botRun(hero: HeroId, seconds: number, prepare?: (session: Session) => void) {
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({
    hero: makeHero(),
    army: makeArmy(5),
    swarm,
    gems,
    time,
    rng: seededRng(105),
  });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  prepare?.(session);
  const bot = new Bot(5);
  const move = { x: 0, z: 0 };
  for (let t = 0; t < seconds; t += BOT_STEP) {
    if (session.state === "levelup") session.choose(bot.pick(session));
    bot.steer(session, swarm, gems, move, BOT_STEP);
    session.update(BOT_STEP, move);
    session.hero.hp = session.hero.maxHp;
  }
  const { kills, xp, meter } = session;
  const crowd = swarm.x.slice(0, swarm.count).join(" ");
  const print = JSON.stringify([session.hero.position, kills, xp.level, meter.total, crowd]);
  return { session, print };
}

describe("步步生花 in a run", () => {
  it("earns figures all the time as the bot walks", () => {
    const { dance, meter } = botRun("dancer", 90).session;
    expect(dance.figures).toBeGreaterThan(12);
    expect(meter.list("trait")[0].damage).toBeGreaterThan(0);
  });

  it("leaves a run of anybody else as it was", () => {
    const without = botRun("blademaster", 30, (session) => {
      session.dance.update = () => undefined;
    });
    expect(botRun("blademaster", 30).print).toBe(without.print);
  });
});
