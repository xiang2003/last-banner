import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { BUBBLES, DOMINOES, OMEN, YINYANG } from "../../content/omens";
import { place } from "../../test-support/fixtures";
import { DT, makeRun, step, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";
import type { Bubbles } from "./bubbles";
import type { Dominoes } from "./dominoes";
import type { Yinyang } from "./yinyang";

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

/** Somebody who does not walk, `dx`, `dz` from the hero. */
function enemy({ swarm, hero }: Run, dx: number, dz: number, hp = 1e6): number {
  const [x, z] = [hero.position.x + dx, hero.position.z + dz];
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.skeleton);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

function begin<T>(id: "dominoes" | "yinyang" | "bubbles", seed = 3) {
  const run = quiet(seed);
  run.session.omens.summon(id);
  return { run, rule: run.session.omens.rule as T };
}

/** What a blow of `amount` by the hero's weapons takes from enemy `i`. */
function struck({ swarm }: Run, i: number, amount = 10): number {
  const before = swarm.hp[i];
  swarm.damage(i, amount, swarm.x[i], swarm.z[i] + 1);
  return before - swarm.hp[i];
}

describe("骨牌", () => {
  it("makes stone of the crowd, and leaves none behind", () => {
    const { run } = begin<Dominoes>("dominoes");
    const i = enemy(run, 4, 0);
    expect(run.swarm.stony).toBe(true);
    expect(struck(run, i)).toBeCloseTo(10 * DOMINOES.stone, 3);
    run.session.omens.stop();
    expect(run.swarm.stony).toBe(false);
    expect(struck(run, i)).toBeCloseTo(10, 3);
  });

  it("topples a whole row, one after the other, and nobody beside it", () => {
    const { run, rule } = begin<Dominoes>("dominoes");
    const { swarm } = run;
    step(run);
    const row = Array.from({ length: 14 }, (_, k) => swarm.uid[enemy(run, 3 + k * 1.2, 0, 1)]);
    const beside = swarm.uid[enemy(run, 6, 2.4, 1)];
    const before = swarm.uid[enemy(run, 1.6, 0.4, 1)];
    step(run);
    const first = swarm.indexOf(row[0]);
    swarm.damage(first, 50, run.hero.position.x, run.hero.position.z);
    expect(rule.fallen).toBe(1);
    wait(run, DOMINOES.falls * 3 + 0.1);
    expect(rule.fallen).toBeGreaterThan(1);
    expect(rule.fallen).toBeLessThan(6);
    wait(run, 3);
    expect(rule.fallen).toBe(14);
    expect(rule.longest).toBe(14);
    expect(run.cues.count("omenTreasure")).toBe(1);
    expect(swarm.isAlive(swarm.indexOf(beside))).toBe(true);
    expect(swarm.isAlive(swarm.indexOf(before))).toBe(true);
  });

  it("falls the harder the longer the row", () => {
    const { run, rule } = begin<Dominoes>("dominoes");
    const { swarm } = run;
    step(run);
    const hp = run.session.omens["c"].baseHp;
    for (let k = 0; k < 5; k++) enemy(run, 3 + k * 1.2, 0, 1);
    const last = swarm.uid[enemy(run, 3 + 5 * 1.2, 0, hp * 100)];
    step(run);
    swarm.damage(swarm.indexOf(swarm.uid[0]), 50, run.hero.position.x, run.hero.position.z);
    wait(run, 2);
    expect(rule.fallen).toBe(5);
    const lost = hp * 100 - swarm.hp[swarm.indexOf(last)];
    expect(lost / run.session.omens["c"].baseHp).toBeCloseTo(DOMINOES.damage + 4 * DOMINOES.more, 1);
  });

  it("brings the crowd in along curved rows", () => {
    const { run, rule } = begin<Dominoes>("dominoes");
    const i = enemy(run, 9, 0.5);
    step(run);
    const way = { x: -1, z: 0 };
    rule.heading(i, way);
    expect(Math.hypot(way.x, way.z)).toBeCloseTo(1, 5);
    expect(way.x).toBeLessThan(0);
    expect(Math.abs(way.z)).toBeGreaterThan(0.05);
  });
});

/** A point `r` from the middle, `turn` round from the line's way (radians): 0 is in the light. */
const at = (rule: Yinyang, r: number, turn: number) => ({
  x: rule.x + Math.cos(rule.yaw + turn) * r,
  z: rule.z + Math.sin(rule.yaw + turn) * r,
});

const side = (rule: Yinyang, r: number, turn: number) => {
  const { x, z } = at(rule, r, turn);
  return rule.at(x, z);
};
/** Put the hero there, and let a step go by. */
function stand(run: Run, rule: Yinyang, r: number, turn: number) {
  const { x, z } = at(rule, r, turn);
  run.hero.position.set(x, 0, z);
  step(run);
}

describe("陰陽", () => {
  it("has a light half, a dark one, and an eye in each", () => {
    const { rule } = begin<Yinyang>("yinyang");
    const { wide } = YINYANG;
    expect(side(rule, wide * 0.7, 0)).toBe("light");
    expect(side(rule, wide * 0.7, Math.PI)).toBe("dark");
    expect(side(rule, wide / 2, Math.PI / 2)).toBe("eye");
    expect(side(rule, wide / 2, -Math.PI / 2)).toBe("eye");
    expect(side(rule, wide + 0.1, 1)).toBe("off");
    // The head reaches over into the other half, and the tail does.
    expect(side(rule, wide * 0.6, Math.PI / 2 + 0.3)).toBe("light");
    expect(side(rule, wide * 0.6, -Math.PI / 2 + 0.3)).toBe("dark");
  });

  it("makes the hero strike and suffer more in the light, less in the dark, where all mend", () => {
    const { run, rule } = begin<Yinyang>("yinyang");
    const { hero, session } = run;
    const i = enemy(run, 14, 0);
    let later = 1e4;
    const suffers = () => {
      hero.hp = hero.maxHp;
      hero.takeDamage(20, (later += 100));
      return hero.maxHp - hero.hp;
    };
    stand(run, rule, 5, 0);
    expect(rule.side).toBe("light");
    expect(struck(run, i)).toBeCloseTo(10 * YINYANG.light.might, 2);
    const light = suffers();
    stand(run, rule, 5, Math.PI);
    expect(rule.side).toBe("dark");
    expect(struck(run, i)).toBeCloseTo(10 * YINYANG.dark.might, 2);
    expect(light / suffers()).toBeCloseTo(YINYANG.light.frail, 1);
    stand(run, rule, YINYANG.wide / 2, Math.PI / 2);
    expect(rule.side).toBe("eye");
    expect(struck(run, i)).toBeCloseTo(10 * YINYANG.light.might, 2);
    session.omens.stop();
    expect(hero.weigh).toBeNull();
    expect(struck(run, i)).toBeCloseTo(10, 3);
  });

  it("mends the hero in the dark half and in the eyes only", () => {
    const { run, rule } = begin<Yinyang>("yinyang");
    const { hero } = run;
    const gains = (r: number, turn: number) => {
      const { x, z } = at(rule, r, turn);
      hero.position.set(x, 0, z);
      hero.hp = 10;
      rule.update({ ...run.session.omens["c"], hx: x, hz: z, dt: 0.5 });
      return hero.hp - 10;
    };
    expect(gains(5, 0)).toBe(0);
    expect(gains(5, Math.PI)).toBeCloseTo(hero.maxHp * YINYANG.dark.heals * 0.5, 2);
    expect(gains(YINYANG.wide / 2, Math.PI / 2)).toBeGreaterThan(0);
  });

  it("tears whoever the line passes, once each time", () => {
    const { run, rule } = begin<Yinyang>("yinyang");
    const { swarm } = run;
    step(run);
    // On the light side of the line, which turns over it.
    const { x, z } = at(rule, 7, 0.12 - Math.asin(7 / YINYANG.wide));
    const i = enemy(run, x - run.hero.position.x, z - run.hero.position.z);
    const uid = swarm.uid[i];
    const hp = () => swarm.hp[swarm.indexOf(uid)];
    const full = hp();
    const torn = () => run.cues.count("omenTorn");
    for (let t = 0; t < 2 && torn() === 0; t += DT) step(run);
    expect(torn()).toBe(1);
    expect(full - hp()).toBeCloseTo(run.session.omens["c"].baseHp * YINYANG.tears, -1);
    wait(run, 3);
    expect(torn()).toBe(1);
  });

  it("comes along with the hero", () => {
    const { run, rule } = begin<Yinyang>("yinyang");
    for (let t = 0; t < 6; t += DT) step(run, { x: 1, z: 0 });
    const far = Math.hypot(run.hero.position.x - rule.x, run.hero.position.z - rule.z);
    expect(run.hero.position.x).toBeGreaterThan(YINYANG.wide);
    expect(far).toBeLessThan(YINYANG.slack + 0.6);
  });
});

describe("泡影", () => {
  it("wraps whom the hero's weapons hurt, out of everybody's reach, until it bursts by itself", () => {
    const { run, rule } = begin<Bubbles>("bubbles");
    const { swarm } = run;
    const uid = swarm.uid[enemy(run, 6, 0)];
    const i = () => swarm.indexOf(uid);
    step(run);
    expect(struck(run, i())).toBeCloseTo(10, 3);
    step(run);
    expect(rule.many[0]).toBe(1);
    expect(swarm.away[i()]).toBe(1);
    expect(swarm.sinkOffset(i(), 0)).toBeGreaterThan(0.3);
    expect(struck(run, i())).toBe(0);
    wait(run, BUBBLES.lasts + 0.2);
    expect(rule.many[0]).toBe(0);
    expect(swarm.away[i()]).toBe(0);
    expect(swarm.sinkOffset(i(), 0)).toBe(0);
    expect(swarm.isRoused(i())).toBe(true);
  });

  it("keeps whoever the blow would have felled, and leaves alone whom a soldier strikes", () => {
    const { run, rule } = begin<Bubbles>("bubbles");
    const { swarm } = run;
    const a = enemy(run, 6, 0);
    const b = enemy(run, -6, 0, 5);
    step(run);
    swarm.sourceKind = "soldier";
    struck(run, a);
    swarm.sourceKind = "weapon";
    expect(struck(run, b)).toBeCloseTo(4, 3);
    expect(struck(run, b)).toBe(0);
    step(run);
    expect(rule.many[0]).toBe(1);
    expect(rule.many[1]).toBe(0);
    expect(swarm.away[a]).toBe(0);
    expect(swarm.away[b]).toBe(1);
  });

  it("flings those in it at the others when the hero runs into it", () => {
    const { run, rule } = begin<Bubbles>("bubbles");
    const { swarm } = run;
    const uid = swarm.uid[enemy(run, 2.6, 0)];
    const others = [6.6, 7, 7.4].map((x) => swarm.uid[enemy(run, x, 0)]);
    step(run);
    struck(run, swarm.indexOf(uid));
    for (let t = 0; t < 2 && run.cues.count("omenPop") === 0; t += DT) step(run, { x: 1, z: 0 });
    expect(run.cues.count("omenPop")).toBe(1);
    expect(swarm.away[swarm.indexOf(uid)]).toBe(0);
    wait(run, BUBBLES.air + 0.1);
    expect(Math.max(...rule.many)).toBe(0);
    expect(others.some((o) => swarm.hp[swarm.indexOf(o)] < 1e6)).toBe(true);
  });

  it("makes one of two that touch, and never of more than fit in", () => {
    const { run, rule } = begin<Bubbles>("bubbles");
    const { swarm } = run;
    for (let k = 0; k < 6; k++) enemy(run, 6 + (k % 3) * 0.5, k * 0.3);
    step(run);
    for (let i = 0; i < swarm.count; i++) struck(run, i);
    wait(run, 0.5);
    const full = [...rule.many].filter((n) => n > 0);
    expect(full.reduce((sum, n) => sum + n, 0)).toBe(6);
    expect(full.length).toBeLessThan(6);
    expect(Math.max(...full)).toBeLessThanOrEqual(BUBBLES.holds);
  });

  it("sets everybody free when it ends", () => {
    const { run } = begin<Bubbles>("bubbles");
    const { swarm } = run;
    for (let k = 0; k < 6; k++) enemy(run, 6, k * 2);
    step(run);
    for (let i = 0; i < swarm.count; i++) struck(run, i);
    wait(run, 1);
    expect(swarm.away.slice(0, swarm.count).some((a) => a === 1)).toBe(true);
    run.session.omens.stop();
    expect(swarm.away.slice(0, swarm.count).some((a) => a === 1)).toBe(false);
    expect(swarm.afloat.slice(0, swarm.count).some((a) => a > 0)).toBe(false);
    expect(swarm.mark.slice(0, swarm.count).some((a) => a !== 0)).toBe(false);
  });
});

describe("萬物有形 in a real run", () => {
  it.each(["dominoes", "yinyang", "bubbles"] as const)("%s runs its time with the bot, and is gone", (id) => {
    const run = makeRun("graveyard", false, 11);
    const { session, swarm } = run;
    const bot = new Bot(1);
    const move = { x: 0, z: 0 };
    let was = 0;
    for (let t = 0; t < 40 + OMEN.seconds; t += DT) {
      if (t > 40 && was === 0) {
        session.omens.summon(id);
        was = 1;
      }
      if (session.state === "levelup") session.choose(0);
      bot.steer(session, swarm, run.gems, move, DT);
      step(run, move);
    }
    wait(run, 1.5);
    expect(session.omens.ruling).not.toBe(id);
    expect(swarm.stony).toBe(false);
    expect(swarm.guard).toBeUndefined();
    expect(swarm.heading).toBeUndefined();
    expect(swarm.away.slice(0, swarm.count).some((a) => a === 1)).toBe(false);
  });
});
