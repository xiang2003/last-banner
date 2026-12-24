import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { BALL, LAVA, OMEN, STATUES } from "../../content/omens";
import { place } from "../../test-support/fixtures";
import { DT, makeRun, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";
import type { Ball } from "./ball";
import type { Lava } from "./lava";
import type { Statues } from "./statues";

const RIGHT = { x: 1, z: 0 };

/** A run whose hero does no harm of its own, and nobody else on the field. */
function quiet(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  return run;
}

function enemy({ swarm }: Run, x: number, z: number, hp = 1e6): number {
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.skeleton);
  place(swarm, i, x, z);
  return i;
}

/** Step until `done` (at most `most` seconds); the seconds it took, or Infinity. */
function until(run: Run, done: () => boolean, most = 20, move = STILL): number {
  for (let t = 0; t < most; t += DT) {
    if (done()) return t;
    if (run.session.state === "levelup") run.session.choose(0);
    step(run, move);
  }
  return Infinity;
}

/** How often the hero has been hurt (the run heals it at every step). */
const hurts = ({ cues }: Run) => cues.count("heroHurt");

const nearest = ({ swarm, hero }: Run, i: number) =>
  Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);

function beginStatues(seed = 3) {
  const run = quiet(seed);
  run.session.omens.summon("statues");
  return { run, rule: run.session.omens.rule as Statues };
}

function beginLava(seed = 3) {
  const run = quiet(seed);
  run.session.omens.summon("lava");
  return { run, rule: run.session.omens.rule as Lava };
}

function beginBall(seed = 3) {
  const run = quiet(seed);
  run.session.omens.summon("ball");
  const rule = run.session.omens.rule as Ball;
  until(run, () => rule.high === 0);
  return { run, rule };
}

/** Lay the ball down at (x, z) from the hero, rolling at (vx, vz). */
function lay({ hero }: Run, rule: Ball, x: number, z: number, vx = 0, vz = 0): void {
  rule.x = hero.position.x + x;
  rule.z = hero.position.z + z;
  rule.vx = vx;
  rule.vz = vz;
}

describe("木頭人", () => {
  it("counts to three before it looks, never with quite the same beat", () => {
    const { run, rule } = beginStatues();
    const waits: number[] = [];
    for (let k = 0; k < 4; k++) {
      waits.push(until(run, () => rule.count === 1) + until(run, () => rule.looks));
      until(run, () => !rule.looks);
    }
    expect(waits.every((t) => t < 0.8 + 3.3 * STATUES.beat[1])).toBe(true);
    expect(new Set(waits.map((t) => t.toFixed(1))).size).toBeGreaterThan(2);
  });

  it("strikes a hero who takes a step under its eye, once a look, and spares one who stands", () => {
    const { run, rule } = beginStatues();
    until(run, () => rule.looks);
    until(run, () => !rule.looks);
    expect(hurts(run)).toBe(0);
    until(run, () => rule.looks);
    until(run, () => !rule.looks, 9, RIGHT);
    expect(hurts(run)).toBe(1);
    expect(run.cues.count("omenCaught")).toBe(1);
  });

  it("holds the whole field still, and nobody bites a hero who stands", () => {
    const { run, rule } = beginStatues();
    const beside = enemy(run, 0.9, 0);
    const far = enemy(run, 12, 0);
    until(run, () => rule.looks);
    const at = nearest(run, far);
    const before = hurts(run);
    wait(run, STATUES.open * 0.6);
    expect(at - nearest(run, far)).toBeLessThan(0.1);
    expect(nearest(run, beside)).toBeLessThan(1.5);
    expect(hurts(run)).toBe(before);
    // Once the eye has shut they come on, and they bite.
    until(run, () => !rule.looks);
    wait(run, 0.4);
    expect(hurts(run)).toBeGreaterThan(before);
  });

  it("strikes down those of the crowd who cannot hold still", () => {
    const { run, rule } = beginStatues();
    for (let k = 0; k < 20; k++) enemy(run, 3 + (k % 5), -2 + Math.floor(k / 5), 4);
    const { alive } = run.swarm;
    until(run, () => rule.looks);
    until(run, () => !rule.looks);
    expect(run.swarm.alive).toBeLessThan(alive - 5);
    expect(run.session.meter.list("omen").map((r) => r.id)).toEqual(["statues"]);
  });

  it("leaves nobody meek behind when it ends under the open eye", () => {
    const { run, rule } = beginStatues();
    until(run, () => rule.looks);
    expect(run.swarm.meek).toBe(true);
    run.session.omens.stop();
    expect(run.swarm.meek).toBe(false);
    expect(run.session.omens.pace).toBe(1);
  });
});

describe("岩漿地板", () => {
  it("begins with ground under the hero, and always has another island within reach", () => {
    for (const seed of [1, 2, 3, 4]) {
      const { run, rule } = beginLava(seed);
      expect(rule.stands(run.hero.position.x, run.hero.position.z)).toBe(true);
      expect(rule.isles.length).toBeGreaterThan(1);
      const way = { x: 0, z: 0 };
      let least = Infinity;
      for (let t = 0; t < OMEN.seconds - 1; t += DT) {
        const go = rule.refuge(run.hero.position.x, run.hero.position.z, way);
        step(run, go ?? STILL);
        least = Math.min(least, rule.isles.filter((isle) => rule.sinking(isle) === 0).length);
      }
      expect(least).toBeGreaterThan(0);
      // Hopping from one to the next in time costs next to nothing.
      expect(hurts(run)).toBeLessThan(4);
    }
  });

  it("burns a hero who stays where the ground was", () => {
    const { run, rule } = beginLava();
    until(run, () => rule.burning > 0);
    expect(hurts(run)).toBe(0);
    wait(run, LAVA.grace + 2 * LAVA.tick);
    expect(hurts(run)).toBeGreaterThan(0);
  });

  it("burns whoever wades through it, and nobody on an island", () => {
    const { run, rule } = beginLava();
    const wading = enemy(run, 11, 0);
    const safe = enemy(run, 0.8, 0);
    run.swarm.root(wading, 1e9);
    run.swarm.root(safe, 1e9);
    wait(run, 2);
    expect(rule.stands(run.swarm.x[safe], run.swarm.z[safe])).toBe(true);
    expect(run.swarm.hp[wading]).toBeLessThan(1e6);
    expect(run.swarm.hp[safe]).toBe(1e6);
  });
});

describe("蹴鞠", () => {
  it("is kicked by a hero who runs into it, the way the hero runs", () => {
    const { run, rule } = beginBall();
    lay(run, rule, 1.4, 0);
    until(run, () => rule.speed > 1, 2, RIGHT);
    expect(rule.vx).toBeGreaterThan(BALL.kick * 0.8);
    expect(Math.abs(rule.vz)).toBeLessThan(BALL.kick * 0.3);
  });

  it("never leaves the hero's pitch, and bowls over whoever is in its way", () => {
    const { run, rule } = beginBall();
    const i = enemy(run, 3, 0);
    run.swarm.root(i, 1e9);
    lay(run, rule, 1.6, 0, BALL.kick, 0);
    let furthest = 0;
    for (let t = 0; t < 3; t += DT) {
      step(run, STILL);
      const { x, z } = run.hero.position;
      furthest = Math.max(furthest, Math.hypot(rule.x - x, rule.z - z));
    }
    expect(furthest).toBeLessThan(BALL.pitch + 0.3);
    expect(run.swarm.hp[i]).toBeLessThan(1e6);
    expect(run.session.meter.list("omen").map((r) => r.id)).toEqual(["ball"]);
  });

  it("comes back off the big ones", () => {
    const { run, rule } = beginBall();
    const i = run.swarm.spawnAt(3, 0, 1e6, ENEMY_INDEX.boneGolem);
    place(run.swarm, i, 3, 0);
    lay(run, rule, 1, 0, BALL.kick, 0);
    expect(until(run, () => rule.vx < 0, 1)).toBeLessThan(1);
    expect(run.swarm.hp[i]).toBeLessThan(1e6);
  });

  it("at rest is kicked back by an enemy, along a line long shown", () => {
    const { run, rule } = beginBall();
    lay(run, rule, 3, 0);
    enemy(run, 3.4, 0);
    expect(until(run, () => rule.theirs, 3)).toBeLessThan(3);
    const line = run.session.hazards.list.find((h) => h.shape === "line");
    expect(line?.at).toBeGreaterThan(run.session.time + BALL.aim * 0.8);
    const before = hurts(run);
    until(run, () => rule.speed > 0, 2);
    wait(run, 2 * DT);
    expect(hurts(run)).toBeGreaterThan(before);
    // Once it has met the edge of the pitch it is anybody's again.
    expect(until(run, () => !rule.theirs, 2)).toBeLessThan(2);
  });
});

describe("the bot in 眾神的遊戲", () => {
  it("stops under the eye, keeps off the lava and kicks the ball", () => {
    const plays = (["statues", "lava", "ball"] as const).map((id) => {
      const run = quiet(5);
      const bot = new Bot(1);
      const move = { x: 0, z: 0 };
      const { session, swarm, gems } = run;
      session.omens.summon(id);
      let kicked = false;
      for (let t = 0; t < 12; t += DT) {
        bot.steer(session, swarm, gems, move, DT);
        step(run, move);
        const { rule } = session.omens;
        kicked ||= id === "ball" && (rule as Ball).speed > BALL.kick * 0.7;
      }
      return { hurt: hurts(run), kicked };
    });
    expect(plays[0].hurt).toBeLessThan(3);
    expect(plays[1].hurt).toBeLessThan(3);
    expect(plays[2].kicked).toBe(true);
  });
});
