import { describe, expect, it } from "vitest";
import { ENEMY_ARTS } from "../../../content/enemyArts";
import { ENEMY_INDEX, type EnemyId } from "../../../content/enemies";
import { BALL, BOAR, BREATH, DIG, RAM, SKATE, WALL, WEDGE } from "../../../content/lands/frost/ways";
import { makeGameSwarm, makeHero, place } from "../../../test-support/fixtures";
import { seededRng } from "../../../util/rng";
import { CueLog } from "../../cues";
import { Hazards } from "../../Hazards";
import { EnemyAI } from "../EnemyAI";

const DT = 1 / 60;

/** The pass with the hero in its middle; whoever is put there fights by the game's own rules. */
function pass() {
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const hazards = new Hazards();
  const cues = new CueLog();
  hazards.cues = cues;
  const ai = new EnemyAI(swarm, hazards);
  const hero = makeHero();
  hero.regen = 0;
  const put = (id: EnemyId, x: number, z: number, hp = 1e6) => {
    const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[id], 0, 0);
    place(swarm, i, x, z);
    return swarm.uid[i];
  };
  /** Whoever comes with the crowd, at (x, z). */
  const arrive = (id: EnemyId, x: number, z: number, hp = 1e6) => {
    const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[id], 0, 0);
    const uid = swarm.uid[i];
    ai.arrived(i, hero.position.x, hero.position.z);
    return uid;
  };
  /** Play on for `seconds`; `each` looks on after every step. While they are `watching` nobody strikes. */
  const play = (seconds: number, each?: () => void, watching = false) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ai.update(DT, time.value, hero.position.x, hero.position.z, 10, watching);
      swarm.update(DT, hero.position.x, hero.position.z, 0.5, 0.25);
      hazards.update(DT, time.value, hero, undefined, true);
      each?.();
    }
  };
  const strikes = () => hazards.list.filter((h) => h.role === "strike");
  const away = (uid: number) => swarm.away[swarm.indexOf(uid)] === 1;
  return { swarm, time, hazards, ai, hero, put, arrive, play, strikes, away, cues };
}

/** A miner who has just gone under the snow, `x` metres from the hero. */
function buried(x = 8) {
  const field = pass();
  const uid = field.put("dwarfMiner", x, 0);
  field.play(DIG.takes + 0.1);
  return { ...field, uid };
}

describe("矮人礦工", () => {
  it("under the snow he can neither be hurt nor be found, and comes nearer", () => {
    const { swarm, uid, away, play } = buried();
    expect(away(uid)).toBe(true);
    const i = swarm.indexOf(uid);
    const from = swarm.x[i];
    expect(swarm.damage(i, 1e9, 0, 0)).toBe(false);
    expect(swarm.hp[i]).toBe(1e6);
    expect(swarm.hidden(i)).toBe(true);
    expect(swarm.nearestAlive(0, 0, 4, 20, new Int32Array(4))).toBe(0);
    play(0.5);
    expect(from - swarm.x[swarm.indexOf(uid)]).toBeGreaterThan(DIG.speed * 0.4);
  });

  it("comes up through a marked ring: who stands in it is struck, once", () => {
    const { uid, away, play, strikes, hero, cues } = buried(5);
    let marked = 0;
    play(DIG.longest, () => (marked = Math.max(marked, strikes().length)));
    expect(marked).toBe(1);
    expect(away(uid)).toBe(false);
    expect(cues.count("minerUp")).toBe(1);
    expect(hero.hp).toBeLessThan(hero.maxHp);
  });

  it("who walks out of the ring is not struck, and he stands there dazed", () => {
    const { swarm, uid, play, strikes, hero } = buried(5);
    let [dazedAt, stood] = [Infinity, 0];
    play(4, () => {
      if (strikes().length > 0) hero.position.x -= 5 * DT;
      const i = swarm.indexOf(uid);
      if (swarm.away[i] === 0 && dazedAt === Infinity) dazedAt = swarm.x[i];
      if (dazedAt !== Infinity && swarm.x[i] === dazedAt) stood += DT;
    });
    expect(hero.hp).toBe(hero.maxHp);
    expect(stood).toBeGreaterThan(DIG.dazed * 0.8);
  });

  it("always comes up again: outrun, or while they watch a duel, and then without a blow", () => {
    const outrun = buried();
    outrun.play(DIG.longest + DIG.warn + 0.2, () => (outrun.hero.position.x -= 5 * DT));
    expect(outrun.away(outrun.uid)).toBe(false);
    expect(outrun.hero.hp).toBe(outrun.hero.maxHp);
    const watched = buried();
    watched.play(0.1, undefined, true);
    expect(watched.away(watched.uid)).toBe(false);
    expect(watched.strikes()).toEqual([]);
  });

  it("no more than so many of them are under the snow at once", () => {
    const { swarm, put, play } = pass();
    for (let k = 0; k < DIG.atOnce * 2; k++) put("dwarfMiner", 9 * Math.cos(k), 9 * Math.sin(k));
    let most = 0;
    play(
      6,
      () =>
        (most = Math.max(
          most,
          swarm.away.subarray(0, swarm.count).reduce((n, a) => n + a, 0),
        )),
    );
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThanOrEqual(DIG.atOnce);
  });
});

/** An axe thrown at a hero who then stands `off` metres to the side the second way goes to. */
function thrown(off: number) {
  const field = pass();
  field.put("iceAxer", 6, 0);
  const shown = () => field.hazards.list.filter((h) => h.role === "warning" && h.shape === "line");
  field.play(0.1);
  const before = shown();
  field.play(ENEMY_ARTS.iceAxer!.stand);
  const lines = shown();
  const second = lines.at(-1)!;
  field.hero.position.z = off * Math.sign(second.dirZ);
  field.hero.position.x = second.x + (second.dirX / Math.abs(second.dirZ)) * Math.abs(off);
  field.play(1.8);
  return { ...field, before, lines };
}

describe("霜斧手", () => {
  it("shows both ways of the axe, the second as it flies: it begins where the first ends", () => {
    const { before, lines, cues } = thrown(3);
    expect(before).toHaveLength(1);
    expect(lines).toHaveLength(2);
    const [first, second] = lines;
    expect(Math.hypot(first.x + first.dirX * first.length - second.x, first.z - second.z)).toBeLessThan(0.1);
    expect(cues.count("axeBounce")).toBeLessThanOrEqual(1);
  });

  it("strikes on the second way as well, and nowhere beside the two", () => {
    const [on, beside] = [thrown(3), thrown(-3)];
    expect(on.hero.hp).toBeLessThan(on.hero.maxHp);
    expect(beside.hero.hp).toBe(beside.hero.maxHp);
    expect(beside.cues.count("axeBounce")).toBe(1);
  });
});

describe("many 霜斧手", () => {
  it("wait until an axe has come to rest: only so many are on their way, however many throwers there are", () => {
    const { put, play, hazards, cues } = pass();
    for (let k = 0; k < SKATE.atOnce * 4; k++) put("iceAxer", 6 * Math.cos(k), 6 * Math.sin(k));
    let most = 0;
    play(8, () => {
      const lines = hazards.list.filter((h) => h.role === "warning" && h.shape === "line");
      most = Math.max(most, lines.length);
    });
    expect(cues.count("axeSlides")).toBeGreaterThan(SKATE.atOnce * 2);
    expect(most).toBeLessThanOrEqual(SKATE.atOnce * 2);
  });
});

describe("山羊騎兵", () => {
  it("leaps from mark to mark, each shown well before it comes down there", () => {
    const { put, play, hazards, cues, hero } = pass();
    put("ramRider", 7, 0);
    const shown = new Map<number, number>();
    play(5, () => {
      for (const h of hazards.list) if (h.role === "strike") shown.set(h.id, h.at - h.born);
    });
    expect(cues.count("ramHop")).toBe(3);
    expect(shown.size).toBe(3);
    expect(Math.min(...shown.values())).toBeGreaterThan(1);
    // The last one goes to the hero's place.
    expect(hero.hp).toBeLessThan(hero.maxHp);
  });

  it("does not strike who leaves the mark, and from close by leaps but twice", () => {
    const { put, play, cues, hero } = pass();
    put("ramRider", 4.5, 0);
    play(3.4, () => {
      if (cues.count("ramHop") > 0 && hero.position.z < 3) hero.position.z += 5 * DT;
    });
    expect(cues.count("ramHop")).toBe(2);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("fallen in the middle of it, leaves no mark; held fast it does not leap", () => {
    const { swarm, put, play, strikes, cues } = pass();
    const uid = put("ramRider", 7, 0);
    play(ENEMY_ARTS.ramRider!.stand + 0.2);
    expect(strikes().length).toBeGreaterThan(0);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(0.1);
    expect(strikes()).toEqual([]);
    const held = pass();
    const other = held.put("ramRider", 7, 0);
    held.play(0.1);
    held.swarm.root(held.swarm.indexOf(other), 1e9);
    held.play(2);
    expect(held.cues.count("ramHop")).toBe(0);
    expect(held.strikes()).toEqual([]);
    expect(cues.count("ramHop")).toBe(1);
  });

  it("no more than so many leap at the same time", () => {
    const { swarm, put, play } = pass();
    for (let k = 0; k < 8; k++) put("ramRider", 7 * Math.cos(k), 7 * Math.sin(k));
    let most = 0;
    play(4, () => {
      let now = 0;
      for (let i = 0; i < swarm.count; i++) if (swarm.phase[i] >= 11) now++;
      most = Math.max(most, now);
    });
    expect(most).toBe(RAM.atOnce);
  });
});

/** A boar rider `x` metres off who paws the ground, and the hero who then steps `aside` (m). */
function charged(x: number, aside: number) {
  const field = pass();
  const uid = field.put("boarRider", x, 0);
  const { hazards, hero, swarm, cues, play } = field;
  const at = { shown: Infinity, ran: Infinity, struck: Infinity };
  let t = 0;
  const run = (seconds: number) =>
    play(seconds, () => {
      t += DT;
      const lane = hazards.list.find((h) => h.role === "warning");
      if (lane) at.shown = Math.min(at.shown, t);
      if (lane && hero.position.z < aside) hero.position.z += 5 * DT;
      if (cues.count("boarRuns") > 0) at.ran = Math.min(at.ran, t);
      if (hero.hp < hero.maxHp) at.struck = Math.min(at.struck, t);
    });
  return { ...field, uid, at, run, i: () => swarm.indexOf(uid) };
}

describe("野豬騎兵", () => {
  it("shows the lane long before it runs, and gores whoever stands in it, once", () => {
    const { at, run, cues, hero, swarm, i } = charged(7, 0);
    run(BOAR.paws + 7 / BOAR.speed + 0.2);
    expect(at.ran - at.shown).toBeGreaterThan(BOAR.paws - 0.1);
    expect(at.struck).toBeGreaterThan(at.ran);
    expect(cues.count("boarPaws")).toBeGreaterThanOrEqual(2);
    const { hp } = hero;
    expect(hp).toBeLessThan(hero.maxHp);
    run(1);
    expect(hero.hp).toBe(hp);
    // Far past the hero, and not in the snow.
    expect(swarm.x[i()]).toBeLessThan(-3);
    expect(cues.count("boarStuck")).toBe(0);
  });

  it("does not hurt who steps out of the lane, and ends in the snow: dazed, and easy to hurt", () => {
    const { run, cues, hero, swarm, i } = charged(7, BOAR.half + 0.8);
    run(BOAR.paws + BOAR.lane / BOAR.speed + 0.4);
    expect(hero.hp).toBe(hero.maxHp);
    expect(cues.count("boarStuck")).toBe(1);
    expect(swarm.isExposed(i())).toBe(true);
    const [x, z] = [swarm.x[i()], swarm.z[i()]];
    run(BOAR.stuck - 0.6);
    expect(Math.hypot(swarm.x[i()] - x, swarm.z[i()] - z)).toBeLessThan(0.3);
    run(1.4);
    expect(swarm.isExposed(i())).toBe(false);
    expect(Math.hypot(swarm.x[i()] - x, swarm.z[i()] - z)).toBeGreaterThan(1);
  });

  it("too near for a run-up, goes back first", () => {
    const { run, cues, swarm, i, hero } = charged(1.4, 0);
    let from = 0;
    for (let k = 0; k < 60 && cues.count("boarRuns") === 0; k++) {
      run(0.1);
      from = Math.hypot(swarm.x[i()] - hero.position.x, swarm.z[i()] - hero.position.z);
    }
    expect(cues.count("boarRuns")).toBe(1);
    expect(from).toBeGreaterThan(BOAR.least - 1.4);
  });

  it("fallen or held fast, leaves no lane behind", () => {
    const { run, swarm, i, hazards } = charged(7, 0);
    run(0.5);
    expect(hazards.list).toHaveLength(1);
    swarm.damage(i(), 1e9, 0, 0);
    run(0.1);
    expect(hazards.list).toEqual([]);
    const held = charged(7, 0);
    held.run(0.5);
    held.swarm.root(held.i(), 1e9);
    held.run(BOAR.paws);
    expect(held.hazards.list).toEqual([]);
    expect(held.cues.count("boarRuns")).toBe(0);
  });

  it("no more than so many are at it at the same time", () => {
    const { hazards, put, play } = pass();
    for (let k = 0; k < 6; k++) put("boarRider", 7 * Math.cos(k), 7 * Math.sin(k));
    let most = 0;
    play(4, () => (most = Math.max(most, hazards.list.filter((h) => h.role === "warning").length)));
    expect(most).toBe(BOAR.atOnce);
  });
});

/** A shaman four metres off whose turn it is to breathe, or to call up a wall. */
function chants(breath: boolean) {
  const field = pass();
  const uid = field.put("frostShaman", 4, 0);
  const i = () => field.swarm.indexOf(uid);
  if (breath) field.swarm.turns[i()] = 1;
  return { ...field, uid, i };
}

describe("霜語薩滿", () => {
  it("raises a wall behind the hero, where it was marked, and hurts nobody who stands still", () => {
    const { play, strikes, ai, hero, cues } = chants(false);
    play(0.2);
    const [mark] = strikes();
    expect(mark.shape).toBe("line");
    expect(mark.at - mark.born).toBeGreaterThan(0.9);
    play(WALL.takes);
    expect(cues.count("iceWall")).toBe(1);
    expect(ai.frost.blocks).toHaveLength(WALL.blocks);
    // On the far side of them, seen from him.
    expect(Math.max(...ai.frost.blocks.map((b) => b.x))).toBeLessThan(-1.5);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("whoever walks into the wall breaks a block, is hurt once and slowed; the rest melts in time", () => {
    const { swarm, play, ai, hero, hazards, cues, i } = chants(false);
    play(WALL.takes + 0.3);
    swarm.root(i(), 1e9);
    play(0.6, () => {
      if (cues.count("iceBreak") === 0) hero.position.x -= 5 * DT;
    });
    const { hp } = hero;
    expect(cues.count("iceBreak")).toBe(1);
    expect(hp).toBeLessThan(hero.maxHp);
    expect(hazards.heroSlow).toBe(WALL.chill);
    hero.position.x = 0;
    play(WALL.chilled);
    expect(hazards.heroSlow).toBe(1);
    expect(hero.hp).toBe(hp);
    play(WALL.stands);
    expect(ai.frost.blocks.filter((b) => b.x < -1.5)).toEqual([]);
    expect(cues.count("iceMelt")).toBeGreaterThanOrEqual(WALL.blocks - 1);
  });

  it("breathes a cone that turns after the hero, every bite of it shown before", () => {
    const { swarm, play, strikes, hero, hazards, i } = chants(true);
    const shown = new Map<number, { warn: number; way: number }>();
    let [slowed, bitten] = [false, 0];
    play(BREATH.takes + BREATH.ticks * BREATH.tick, () => {
      for (const h of strikes()) shown.set(h.id, { warn: h.at - h.born, way: Math.atan2(h.dirZ, h.dirX) });
      slowed ||= hazards.heroSlow < 1;
      if (hero.hp < hero.maxHp) bitten++;
      hero.hp = hero.maxHp;
      // Round him, always within his reach.
      const [dx, dz] = [hero.position.x - swarm.x[i()], hero.position.z - swarm.z[i()]];
      const a = Math.atan2(dz, dx) + 0.4 * DT;
      hero.position.x = swarm.x[i()] + 4 * Math.cos(a);
      hero.position.z = swarm.z[i()] + 4 * Math.sin(a);
    });
    const bites = [...shown.values()];
    expect(bites).toHaveLength(BREATH.ticks);
    expect(Math.min(...bites.map((b) => b.warn))).toBeGreaterThan(BREATH.tick - 0.02);
    expect(bites[0].warn).toBeCloseTo(BREATH.takes, 1);
    const turned = bites.at(-1)!.way - bites[0].way;
    expect(Math.abs(turned)).toBeGreaterThan(0.5);
    expect(slowed).toBe(true);
    expect(bitten).toBeGreaterThanOrEqual(3);
  });

  it("does not hurt who steps behind him", () => {
    const { swarm, play, hero, i } = chants(true);
    play(0.3);
    hero.position.x = swarm.x[i()] + 2.2;
    play(BREATH.takes + BREATH.tick);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("fallen, leaves neither cold nor ice", () => {
    for (const breath of [true, false]) {
      const { swarm, play, strikes, hazards, ai, i } = chants(breath);
      play(WALL.takes + 0.4);
      expect(breath ? strikes().length : ai.frost.blocks.length).toBeGreaterThan(0);
      swarm.damage(i(), 1e9, 0, 0);
      play(0.8);
      expect(ai.frost.blocks).toHaveLength(0);
      expect(hazards.list).toEqual([]);
    }
  });
});

/** The giant seven metres off, about to roll a snowball, or to beat the ground. */
function giant(rings = false) {
  const field = pass();
  const uid = field.put("mountainBrute", 7, 0);
  const i = () => field.swarm.indexOf(uid);
  if (rings) field.swarm.turns[i()] = 1;
  return { ...field, uid, i };
}
/** How long a ball takes from the first step to the end of its lane, seven metres off (s). */
const ROLLS = BALL.takes + (7 - BALL.ahead + BALL.past) / BALL.speed;

describe("雪山蠻王", () => {
  it("rolls a ball down a marked lane: it grows, and runs over whoever stays there", () => {
    const { play, hazards, hero, ai } = giant();
    play(0.1);
    const [lane] = hazards.list;
    expect(lane.role).toBe("warning");
    let [least, most, off] = [Infinity, 0, 0];
    play(ROLLS - 0.2, () => {
      const [ball] = ai.frost.balls;
      if (!ball?.rolls) return;
      least = Math.min(least, ball.r);
      most = Math.max(most, ball.r);
      off = Math.max(off, Math.abs(ball.z - lane.z) + ball.r - lane.width);
    });
    expect(least).toBeCloseTo(BALL.from, 1);
    expect(most).toBeGreaterThan(BALL.to * 0.85);
    expect(off).toBeLessThanOrEqual(0);
    expect(hero.hp).toBeLessThan(hero.maxHp);
  });

  it("does not hurt who leaves the lane and keeps away from its end, which is shown long before", () => {
    const { play, hazards, hero, cues } = giant();
    let shown = 0;
    play(ROLLS + 1.5, () => {
      if (hero.position.z < 5) hero.position.z += 5 * DT;
      const end = hazards.list.find((h) => h.role === "strike" && h.radius === BALL.burst);
      if (end) shown = end.at - end.born;
    });
    expect(shown).toBeGreaterThan(BALL.shown - 0.05);
    expect(cues.count("ballBursts")).toBe(1);
    // Between two of the splinters.
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("takes his own people along, and throws them out dazed and easy to hurt", () => {
    const { swarm, play, put, ai, hero, cues } = giant();
    hero.position.z = 0.1;
    const people = [0, 1, 2, 3].map((k) => put("frostGrunt", 4 - k, 0.3 * (k - 1)));
    for (const uid of people) swarm.root(swarm.indexOf(uid), 1e9);
    let most = 0;
    play(ROLLS + 0.1, () => (most = Math.max(most, ai.frost.balls[0]?.inside.length ?? 0)));
    expect(most).toBe(people.length);
    expect(cues.count("ballSwallows")).toBe(people.length);
    play(BALL.air);
    for (const uid of people) {
      const j = swarm.indexOf(uid);
      expect(swarm.away[j]).toBe(0);
      expect(swarm.isExposed(j)).toBe(true);
      expect(swarm.isRooted(j)).toBe(true);
      expect(swarm.hp[j]).toBe(1e6);
    }
    expect(ai.frost.dizzy).toHaveLength(people.length);
  });

  it("fallen while it rolls, lets everybody out, and nothing is left of it", () => {
    const { swarm, play, put, ai, i, hazards } = giant();
    const uid = put("frostGrunt", 4, 0);
    swarm.root(swarm.indexOf(uid), 1e9);
    play(BALL.takes + 0.6);
    expect(swarm.away[swarm.indexOf(uid)]).toBe(1);
    swarm.damage(i(), 1e9, 0, 0);
    play(0.1);
    expect(swarm.away[swarm.indexOf(uid)]).toBe(0);
    expect(ai.frost.balls).toHaveLength(0);
    expect(hazards.list).toEqual([]);
  });

  it("beats the ground in three rings, one after the other, not all open on the same side", () => {
    const { play, hazards, cues } = giant(true);
    const rings = new Map<number, { born: number; way: number }>();
    play(ENEMY_ARTS.mountainBrute!.stand + 3, () => {
      for (const w of hazards.waves) rings.set(w.id, { born: w.born, way: Math.atan2(w.dirZ, w.dirX) });
    });
    const all = [...rings.values()].toSorted((a, b) => a.born - b.born);
    expect(all).toHaveLength(3);
    expect(cues.count("bruteBeats")).toBe(3);
    expect(all[1].born - all[0].born).toBeGreaterThan(0.6);
    expect(Math.abs(all[1].way - all[0].way)).toBeGreaterThan(0.5);
  });
});

/** Five beast warriors who came one after the other, all round the field; the first leads them. */
function wedge(count: number = WEDGE.size) {
  const field = pass();
  const { swarm } = field;
  const uids = Array.from({ length: count }, (_, k) =>
    field.arrive("frostGrunt", 15 * Math.cos(k * 1.7), 15 * Math.sin(k * 1.7)),
  );
  const at = (uid: number) => {
    const i = swarm.indexOf(uid);
    return { i, x: swarm.x[i], z: swarm.z[i], d: Math.hypot(swarm.x[i], swarm.z[i]) };
  };
  return { ...field, uids, at };
}

describe("霜原獸兵", () => {
  it("those who come one after the other walk in a wedge behind the first", () => {
    const { uids, at, play, ai } = wedge();
    expect(ai.frost.wedges).toHaveLength(1);
    play(2);
    const [lead, ...men] = uids.map(at);
    expect(lead.d).toBeLessThan(13);
    const sides = men.map((m) => Math.sign(m.x * lead.z - m.z * lead.x));
    for (const m of men) {
      // Behind him, seen from the hero, and close to him.
      expect(m.d).toBeGreaterThan(lead.d + 0.3);
      expect(Math.hypot(m.x - lead.x, m.z - lead.z)).toBeLessThan(3);
    }
    expect(sides.toSorted((a, b) => a - b)).toEqual([-1, -1, 1, 1]);
  });

  it("the first waits out of sight for the others, but not for long", () => {
    const { uids, at, play } = wedge(1);
    play(WEDGE.waits - 0.3);
    expect(at(uids[0]).d).toBeCloseTo(15, 0);
    play(2);
    expect(at(uids[0]).d).toBeLessThan(12.5);
  });

  it("behind a leader they come on quicker, and a shove hardly moves them", () => {
    const led = wedge();
    led.play(1);
    const alone = pass();
    const uid = alone.put("frostGrunt", 12, 0);
    alone.play(1);
    /** How much farther off a shove leaves whoever is on his way (m). */
    const thrownBack = (field: typeof alone, who: number) => {
      const i = field.swarm.indexOf(who);
      const far = () => Math.hypot(field.swarm.x[i], field.swarm.z[i]);
      const before = far();
      field.swarm.shove(i, 0, 0, 9);
      field.play(0.25);
      return far() - before;
    };
    const before = led.at(led.uids[0]).d;
    led.play(1);
    expect(before - led.at(led.uids[0]).d).toBeGreaterThan(2.1 * WEDGE.haste * 0.95);
    expect(thrownBack(alone, uid)).toBeGreaterThan(0.2);
    expect(thrownBack(led, led.uids[3])).toBeLessThan(0);
  });

  it("without him they falter for a moment, and then come on by themselves", () => {
    const { uids, at, play, swarm, cues, ai } = wedge();
    play(1.5);
    swarm.damage(swarm.indexOf(uids[0]), 1e9, 0, 0);
    play(0.1);
    expect(cues.count("wedgeBreaks")).toBe(1);
    expect(ai.frost.wedges).toHaveLength(0);
    const before = at(uids[2]).d;
    play(WEDGE.falter - 0.3);
    expect(Math.abs(at(uids[2]).d - before)).toBeLessThan(0.45);
    play(2);
    expect(at(uids[2]).d).toBeLessThan(before - 2);
  });

  it("strikes straight down before him: who stands beside the strip is not struck", () => {
    for (const aside of [0, 1.4]) {
      const { put, play, strikes, hero } = pass();
      put("frostGrunt", 1.6, 0);
      let shown = 0;
      play(ENEMY_ARTS.frostGrunt!.stand + 0.3, () => {
        for (const h of strikes()) shown = Math.max(shown, h.at - h.born);
        if (strikes().length > 0) hero.position.z = aside;
      });
      expect(shown).toBeGreaterThan(0.7);
      expect(hero.hp < hero.maxHp).toBe(aside === 0);
    }
  });
});

describe("霜斧手, on the ice", () => {
  it("glides across while he waits, now to this side, now to that, and never far off", () => {
    const { swarm, put, play, cues } = pass();
    const uid = put("iceAxer", 5.4, 0);
    play(ENEMY_ARTS.iceAxer!.stand + 0.1);
    let [left, right, farthest, z] = [0, 0, 0, 0];
    play(SKATE.every * 2 + 0.2, () => {
      const i = swarm.indexOf(uid);
      if (swarm.z[i] > z) right += swarm.z[i] - z;
      else left += z - swarm.z[i];
      z = swarm.z[i];
      farthest = Math.max(farthest, Math.hypot(swarm.x[i], z));
    });
    expect(cues.count("axerGlides")).toBeGreaterThanOrEqual(2);
    expect(Math.min(left, right)).toBeGreaterThan(1);
    expect(farthest).toBeLessThan(ENEMY_ARTS.iceAxer!.reach);
  });
});

/** A giant's snowball with two of his people in it. */
function rolling() {
  const field = pass();
  const brute = field.put("mountainBrute", 8, 0);
  const men = [field.put("dwarfMiner", 3.4, 0.1), field.put("frostGrunt", 2.6, -0.1)];
  const inside = () => men.filter((uid) => field.away(uid)).length;
  for (let k = 0; k < 40 && inside() < 2; k++) field.play(0.1);
  return { ...field, brute, inside };
}

describe("霜嶺雪原's crowd, all together", () => {
  it("nobody stays inside a snowball when the giant kneels, his body gone at once", () => {
    const { swarm, time, brute, inside, play, ai } = rolling();
    expect(inside()).toBe(2);
    const i = swarm.indexOf(brute);
    swarm.damage(i, 1e9, 0, 0);
    swarm.vanish(i);
    time.value += DT;
    swarm.update(DT, 0, 0, 0.5, 0.25);
    expect(swarm.indexOf(brute)).toBe(-1);
    play(0.1);
    expect(inside()).toBe(0);
    expect(ai.frost.balls).toHaveLength(0);
  });

  it("nor when the hero has been away (in the tower), and nothing of before goes on", () => {
    const { time, inside, play, ai } = rolling();
    expect(inside()).toBe(2);
    time.value += 20;
    play(0.1);
    expect(inside()).toBe(0);
    expect(ai.frost.balls).toHaveLength(0);
  });

  it("a minute of all of them at once, some falling all the time, leaves nothing behind", () => {
    const { swarm, hazards, ai, hero, arrive, play } = pass();
    const rng = seededRng(11);
    const kinds: readonly EnemyId[] = [
      "frostGrunt",
      "frostGrunt",
      "frostGrunt",
      "dwarfMiner",
      "dwarfMiner",
      "iceAxer",
      "frostShaman",
      "boarRider",
      "ramRider",
    ];
    let [t, broken] = [0, 0];
    play(60, () => {
      t += DT;
      hero.hp = hero.maxHp;
      const speed = Math.floor(t / 7) % 3 === 2 ? 0 : 5;
      hero.position.x += speed * Math.cos(t * 0.8) * DT;
      hero.position.z += speed * Math.sin(t * 0.8) * DT;
      if (swarm.alive < 70) {
        const a = rng() * Math.PI * 2;
        const id = rng() < 0.01 ? "mountainBrute" : kinds[Math.floor(rng() * kinds.length)];
        arrive(id, hero.position.x + 15 * Math.cos(a), hero.position.z + 15 * Math.sin(a), 40);
      }
      if (rng() < 0.12) swarm.damage(Math.floor(rng() * swarm.count), 1e9, 0, 0);
      for (let i = 0; i < swarm.count; i++) if (!Number.isFinite(swarm.x[i] + swarm.z[i])) broken++;
    });
    expect(broken).toBe(0);
    for (let i = 0; i < swarm.count; i++) {
      swarm.away[i] = 0;
      swarm.damage(i, 1e9, 0, 0);
    }
    expect(swarm.alive).toBe(0);
    play(4);
    expect(hazards.list).toEqual([]);
    expect(hazards.shotCount).toBe(0);
    const { balls, blocks, wedges, dizzy } = ai.frost;
    expect([balls, blocks, wedges, dizzy].map(({ length }) => length)).toEqual([0, 0, 0, 0]);
  });
});
