import { describe, expect, it } from "vitest";
import {
  ARENA,
  ARMY_PRIZES,
  BEASTS,
  CHAMPION,
  CONTENDERS,
  FAVOUR,
  GIFT,
  GIFT_IDS,
  Lineup,
  MASTERS,
  PRIZE,
  TIERS,
  VOW,
  VOW_IDS,
  type Champion,
  type PrizeId,
} from "../../content/arena";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { HERO_IDS, HEROES } from "../../content/heroes";
import { RISEN } from "../../content/risen";
import { seededRng } from "../../util/rng";
import { DT, slay } from "../../test-support/towerRun";
import { enter, inRing, step, toGates, toRound, wait, win, type RingRun } from "../../test-support/arenaRun";
import { PLAIN_RUN } from "../Session";
import { NO_BOOSTS } from "../../content/armory";
import { Crowd } from "./Crowd";

const kindOf = ({ swarm }: RingRun, uid: number) => ENEMY_IDS[swarm.kind[swarm.indexOf(uid)]];
const hpOf = ({ swarm }: RingRun, uid: number) => swarm.maxHp[swarm.indexOf(uid)];
const livingKinds = ({ swarm }: RingRun): EnemyId[] =>
  Array.from({ length: swarm.count }, (_, i) => i)
    .filter((i) => swarm.isAlive(i))
    .map((i) => ENEMY_IDS[swarm.kind[i]]);
/** They are delighted this very moment. */
const cheer = (run: RingRun): void => {
  run.session.arena.crowd.favour = FAVOUR.most;
  step(run);
};
const PALADIN: Champion = { hero: "paladin", arms: ["holy", "fireball", "lance"], held: 0 };

/** The rounds of a line-up in which the first of the two is always taken. */
const walked = (seed: number) => {
  const line = new Lineup(seed);
  return TIERS.map((_, k) => {
    const offer = line.offer(k + 1);
    line.pick(offer[0], offer[1] ?? []);
    return offer;
  });
};

/** A run whose round `n` is won for a prize of this kind (undefined: no seed of forty offers it). */
function winning(prize: PrizeId, n = 2, card = {}): RingRun | undefined {
  for (let seed = 1; seed < 40; seed++) {
    const run = inRing(card, "commander", seed);
    toRound(run, n);
    const which = run.session.arena.gates.findIndex((g) => g.prize === prize);
    if (which < 0) continue;
    enter(run, which);
    run.drafts.length = 0;
    return run;
  }
  return undefined;
}

/** How far from the middle the farthest enemy is. */
const farthest = ({ swarm }: RingRun): number =>
  Math.max(
    0,
    ...Array.from({ length: swarm.count }, (_, i) =>
      swarm.isAlive(i) ? Math.hypot(swarm.x[i], swarm.z[i]) : 0,
    ),
  );

/** A fight in which the shades are delighted, and this comes down on the hero. */
function given(id: string): RingRun {
  const run = inRing({}, "commander", 4);
  toRound(run, 4);
  enter(run);
  wait(run, ARENA.overture + 0.1);
  const { crowd } = run.session.arena;
  const { x, z } = run.hero.position;
  const now = run.time.value;
  crowd.gifts.push({ id: id as never, x, z, fromX: 9, fromZ: 0, born: now, lands: now, until: now + 5 });
  return run;
}

/** One step without mending the hero first. */
const bare = (run: RingRun) => run.session.update(DT, { x: 0, z: 0 });

/** The champion steps forward. */
function facing(champion: Champion | null, seed = 3): RingRun {
  const run = inRing({ champion }, "commander", seed);
  toRound(run, ARENA.rounds);
  enter(run);
  wait(run, ARENA.overture + 0.1);
  return run;
}

/** The champion has this share of his HP left. */
const worn = (run: RingRun, share: number) => {
  const { swarm } = run;
  const i = swarm.indexOf(run.session.arena.bosses[0]);
  swarm.hp[i] = swarm.maxHp[i] * share;
};

/** The HP of a champion who has won so often. */
const championHp = (held: number) => {
  const run = facing({ ...PALADIN, held });
  return hpOf(run, run.session.arena.bosses[0]);
};

/** What a run from this seed comes to in its fourth round. */
const told = () => {
  const run = inRing({}, "thane", 11);
  toRound(run, 4);
  enter(run, 1);
  wait(run, 6);
  const { session, swarm } = run;
  return [run.drafts, session.arena.crowd.favour, swarm.x.slice(0, swarm.count), session.xp.level];
};

describe("who comes out of the mirror", () => {
  it("is two of the same rank every round, and nobody for the last", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const offers = walked(seed);
      expect(offers.pop()).toEqual([[]]);
      offers.forEach((offer, k) => {
        expect(offer).toHaveLength(2);
        const everybody = offer.flat();
        expect(new Set(everybody).size).toBe(everybody.length);
        for (const foes of offer) {
          const masters = foes.filter((id) => MASTERS.includes(id)).length;
          const minors = foes.filter((id) => CONTENDERS.includes(id)).length;
          expect([masters, minors]).toEqual(
            { minor: [0, 1], master: [1, 0], pair: [0, 2], court: [1, 1], self: [0, 0] }[TIERS[k]],
          );
        }
      });
    }
  });

  it("has everybody come once before anybody comes twice", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const beaten = walked(seed).flatMap(([taken]) => taken);
      for (const all of [CONTENDERS, MASTERS]) {
        const met = beaten.filter((id) => all.includes(id)).slice(0, all.length);
        expect(new Set(met).size).toBe(met.length);
      }
    }
  });

  it("follows from the seed", () => {
    expect(walked(7)).toEqual(walked(7));
    expect(new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(walked(seed)))).size).toBe(5);
  });
});

describe("喝采", () => {
  const RNG = seededRng(1);

  it("rises when a blow misses by a hair, but not twice in a moment", () => {
    const crowd = new Crowd();
    expect(crowd.hair(1)).toBe(true);
    expect(crowd.hair(1.1)).toBe(false);
    expect(crowd.favour).toBeCloseTo(FAVOUR.start + FAVOUR.dodge);
    expect(crowd.uproar).toBe("gasp");
    expect(crowd.hair(1 + FAVOUR.dodgeEvery)).toBe(true);
    crowd.fame = 2;
    const before = crowd.favour;
    crowd.hair(9);
    expect(crowd.favour - before).toBeCloseTo(FAVOUR.dodge * (1 + 2 * PRIZE.fame));
    // Fame does not make them mind more.
    crowd.hurt(9);
    expect(crowd.favour - before).toBeCloseTo(FAVOUR.dodge * (1 + 2 * PRIZE.fame) - FAVOUR.hurt);
  });

  it("brings a gift when it is full", () => {
    const crowd = new Crowd();
    let gifts = 0;
    crowd.onCheer = () => gifts++;
    crowd.please(FAVOUR.most);
    crowd.watch(DT, 5, false);
    crowd.watch(DT, 5.1, false);
    expect([gifts, crowd.cheers, crowd.uproar]).toEqual([1, 1, "cheer"]);
    expect(crowd.favour).toBeLessThan(FAVOUR.after);
  });

  it("brings a beast when nothing has pleased them for a while", () => {
    const crowd = new Crowd();
    let beasts = 0;
    crowd.onBoo = () => beasts++;
    const empty = FAVOUR.start / FAVOUR.bores;
    for (let t = 0; t < empty + FAVOUR.patience - 1; t += DT) crowd.watch(DT, t, false);
    expect(beasts).toBe(0);
    for (let t = 0; t < 1.5; t += DT) crowd.watch(DT, 30 + t, false);
    expect([beasts, crowd.uproar]).toEqual([1, "boo"]);
    expect(crowd.favour).toBeGreaterThan(FAVOUR.afterBoo - 5);
  });

  it("has every gift come before long, and lets nobody take one out of the air", () => {
    const crowd = new Crowd();
    const seen = Array.from({ length: 12 }, () => crowd.throw(0, 0, 0, 9, 0, RNG).id);
    expect(new Set(seen)).toEqual(new Set(GIFT_IDS));
    expect(crowd.take(GIFT.flies - 0.1, 0, 0)).toHaveLength(0);
    expect(crowd.take(GIFT.flies, 5, 0)).toHaveLength(0);
    expect(crowd.take(GIFT.flies, GIFT.reach, 0)).toHaveLength(12);
    crowd.throw(20, 0, 0, 9, 0, RNG);
    expect(crowd.take(20 + GIFT.flies + GIFT.lies, 5, 0)).toHaveLength(0);
    expect(crowd.gifts).toHaveLength(0);
  });
});

describe("a run in the ring", () => {
  it("begins with levels, and with two to choose from", () => {
    const run = inRing();
    const { arena, xp } = run.session;
    const [a, b] = toGates(run);
    expect(xp.level).toBe(1 + ARENA.opening);
    expect(run.drafts).toHaveLength(ARENA.opening);
    expect([a.foes, b.foes].every((foes) => foes.length === 1)).toBe(true);
    expect(a.prize).not.toBe(b.prize);
    expect(arena.coming).toEqual(expect.arrayContaining([...a.foes, ...b.foes, arena.beast]));
    // There is no crowd, nothing to pick up, and the clock stands still.
    expect(livingKinds(run)).toEqual([]);
    expect(run.gems.count).toBe(0);
    expect(run.session.elapsed).toBe(0);
  });

  it("lets the hero pick by standing before one, and only by that", () => {
    const run = inRing();
    const { arena } = run.session;
    const [left, right] = toGates(run);
    const { position } = run.hero;
    [position.x, position.z] = [left.plateX, left.plateZ];
    wait(run, ARENA.gate.fill * 0.6);
    // Only looked: it is forgotten again.
    [position.x, position.z] = [0, 3];
    wait(run, 1);
    expect([arena.phase, left.share]).toEqual(["gates", 0]);
    [position.x, position.z] = [right.plateX, right.plateZ];
    expect(arena.faced).toBe(right);
    wait(run, ARENA.gate.rise + ARENA.gate.fill + 0.2);
    expect(arena.phase).toBe("fight");
    expect(arena.bosses.map((uid) => kindOf(run, uid))).toEqual(right.foes);
    expect(arena.prize).toBe(right.prize);
  });

  it("has somebody step forward unasked in the end", () => {
    const run = inRing();
    toGates(run);
    wait(run, ARENA.gate.patience - 1);
    expect(run.session.arena.phase).toBe("gates");
    wait(run, 1.2);
    expect(run.session.arena.phase).toBe("fight");
  });

  it("gives them a moment nobody can hurt them in, and the strength of the round", () => {
    const run = inRing();
    for (const n of [1, 4, 6]) {
      toRound(run, n);
      const { foes } = enter(run);
      const { arena } = run.session;
      expect(arena.hurt).toBe(ARENA.hurt[n - 1]);
      const pair = foes.length > 1 ? ARENA.pairHp : 1;
      arena.bosses.forEach((uid, k) => {
        expect(run.swarm.invulnerable[run.swarm.indexOf(uid)]).toBe(1);
        expect(hpOf(run, uid) / (ARENA.hp[n - 1] * ENEMIES[foes[k]].hpMul * pair)).toBeCloseTo(1, 4);
      });
      wait(run, ARENA.overture + 0.2);
      expect(arena["overture"]).toBe(false);
      win(run);
    }
  });

  it("mends the hero after a round, raises the fallen, and goes up two levels", () => {
    const run = inRing({}, "commander");
    enter(run);
    const { arena, xp } = run.session;
    const level = xp.level;
    const { army, hero } = run;
    const fallen = army.list[0];
    army.hurt(fallen, 1e6, run.time.value);
    expect(fallen.alive).toBe(false);
    slay(run, arena.bosses[0]);
    hero.hp = hero.maxHp * 0.5;
    run.session.update(DT, { x: 0, z: 0 });
    expect(hero.hp / hero.maxHp).toBeCloseTo(0.5 + 0.5 * ARENA.heal, 1);
    expect(fallen.alive).toBe(true);
    expect([arena.round, arena.won, arena.phase]).toEqual([2, 1, "rest"]);
    toGates(run);
    expect(xp.level).toBe(level + ARENA.levels);
  });

  it("is over when the tenth is won, and only then", () => {
    const run = inRing();
    toRound(run, ARENA.rounds);
    const { session } = run;
    expect(session.arena.gates).toHaveLength(1);
    expect(session.arena.gates[0]).toMatchObject({ foes: [], prize: null, x: 0 });
    enter(run);
    expect(livingKinds(run)).toEqual(["reflection"]);
    win(run);
    expect(session.state).toBe("won");
    const { arena, won, bosses, legacy, rival, enemies } = session.report();
    expect(won).toBe(true);
    expect(arena).toMatchObject({ rounds: 10, vows: [], fell: null, challenged: true });
    expect(arena!.arms.length).toBeGreaterThan(0);
    expect(arena!.seconds).toBeGreaterThan(ARENA.overture * 0.02);
    expect(bosses).toBeGreaterThanOrEqual(10);
    expect(legacy!.left).toBeNull();
    expect(rival!.slayer).toBeNull();
    // Nobody finds their own reflection in the codex.
    expect(enemies).not.toContain("reflection");
  });

  it("leaves no banner and no 宿敵 behind when the hero falls, and says who it was", () => {
    const run = inRing();
    toRound(run, 3);
    const { foes } = enter(run);
    wait(run, 200 * DT);
    run.session.elapsed = 500;
    run.session.arena.seconds = 500;
    run.hero.hp = 0;
    run.session.update(DT, { x: 0, z: 0 });
    expect(run.session.state).toBe("dead");
    const { arena, legacy, rival, seconds } = run.session.report();
    expect(seconds).toBeGreaterThan(400);
    expect(arena).toMatchObject({ rounds: 2, challenged: false });
    expect(arena!.fell).toEqual([...foes]);
    expect(legacy!.left).toBeNull();
    expect(rival!.slayer).toBeNull();
  });

  it("is forgotten by the next run on a battlefield", () => {
    const run = inRing({ vows: [...VOW_IDS] });
    toRound(run, 3);
    enter(run);
    wait(run, 3);
    expect(run.swarm.veil).toBe(VOW.sees);
    run.session.restart(NO_BOOSTS, "commander", "graveyard", false, PLAIN_RUN);
    const { arena, ring, loadout } = run.session;
    expect([arena.inside, ring.inside, run.swarm.veil, run.hero.healMul]).toEqual([false, false, 0, 1]);
    expect(run.session["hazards"].onMiss).toBeNull();
    expect(run.session["hazards"].bounds).toBeNull();
    expect(loadout.banished.size).toBe(0);
    expect(run.session.report().arena).toBeUndefined();
    wait(run, 20);
    expect(run.swarm.alive).toBeGreaterThan(5);
  });

  it("goes the same way twice from the same seed", () => {
    expect(told()).toEqual(told());
  });
});

describe("彩頭", () => {
  it("is what stood at the plate", () => {
    const kinds: Partial<Record<PrizeId, string[]>> = {
      skill: ["upgrade", "upgrade"],
      recruit: ["recruit", "recruit"],
      chest: ["chest"],
      star: ["promote"],
    };
    for (const [prize, drafts] of Object.entries(kinds)) {
      const run = winning(prize as PrizeId, prize === "star" ? 3 : 2)!;
      const level = run.session.xp.level;
      win(run);
      toGates(run);
      for (const kind of new Set(drafts))
        expect(run.drafts.filter((d) => d === kind).length).toBeGreaterThanOrEqual(
          drafts.filter((d) => d === kind).length,
        );
      expect(run.drafts.length).toBeGreaterThanOrEqual(ARENA.levels + drafts.length);
      expect(run.session.xp.level).toBe(level + ARENA.levels);
    }
  });

  it("盛宴 makes the hero bigger and whole, 名聲 the shades fonder", () => {
    const feast = winning("feast")!;
    const { hero } = feast;
    const most = hero.maxHp;
    win(feast);
    toGates(feast);
    expect(hero.maxHp / most).toBeGreaterThan(1 + PRIZE.life - 0.01);
    expect(hero.hp).toBeCloseTo(hero.maxHp);
    const fame = winning("fame")!;
    win(fame);
    toGates(fame);
    expect(fame.session.arena.crowd.fame).toBe(1);
  });

  it("offers nothing that is of no use", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = inRing({ vows: ["alone"] }, "commander", seed);
      for (let n = 1; n <= 4; n++) {
        toRound(run, n);
        for (const { prize } of run.session.arena.gates) expect(ARMY_PRIZES.has(prize!)).toBe(false);
      }
    }
  });
});

describe("自縛", () => {
  it("孤身: nobody comes along, whatever the camp or the hero brings", () => {
    for (const hero of ["commander", "banner"] as const) {
      const run = inRing({ vows: ["alone"] }, hero, 5, { ...NO_BOOSTS, startSoldierPicks: 2 });
      toRound(run, 5);
      expect(run.army.list).toHaveLength(0);
      expect(run.drafts.filter((d) => ["recruit", "startSoldier", "promote"].includes(d))).toEqual([]);
    }
  });

  it("斷藥: only half of any healing", () => {
    const run = inRing({ vows: ["dry"] });
    const { hero } = run;
    hero.hp = 10;
    hero.heal(20);
    expect(hero.hp).toBeCloseTo(10 + 20 * VOW.healMul);
  });

  it("熄燈: it is dark while somebody fights, and light again after", () => {
    const run = inRing({ vows: ["dark"] });
    enter(run);
    wait(run, 0.2);
    expect(run.swarm.veil).toBe(VOW.sees);
    win(run);
    expect(run.swarm.veil).toBe(0);
  });

  it("縮台: the floor draws in, takes everybody along, and is whole again after the round", () => {
    const run = inRing({ vows: ["narrow"] }, "paladin");
    enter(run);
    const { arena } = run.session;
    const uid = arena.bosses[0];
    run.swarm.guard = () => 0;
    run.hero.position.x = ARENA.radius;
    wait(run, VOW.shrinks + 1);
    expect(arena.radius).toBeCloseTo(VOW.least);
    const { x, z } = run.hero.position;
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(VOW.least);
    expect(farthest(run)).toBeLessThanOrEqual(VOW.least + 0.01);
    slay(run, uid);
    step(run);
    expect(arena.radius).toBe(ARENA.radius);
  });

  it("雙影: from the third round on one more comes, who has to fall too", () => {
    const run = inRing({ vows: ["twins"] });
    toRound(run, 2);
    expect(enter(run).foes).toHaveLength(1);
    const { arena } = run.session;
    expect(arena.bosses).toHaveLength(1);
    win(run);
    toRound(run, VOW.twinsFrom);
    const { foes } = enter(run);
    expect(arena.bosses).toHaveLength(foes.length + 1);
    expect(foes).not.toContain(kindOf(run, arena.bosses[1]));
    slay(run, arena.bosses[0]);
    step(run);
    expect(arena.phase).toBe("fight");
    win(run);
    expect(arena.phase).toBe("rest");
  });
});

describe("what is thrown in", () => {
  it("comes in when the shades are delighted, and down on the floor near the hero", () => {
    const run = inRing({}, "commander", 4);
    enter(run);
    wait(run, ARENA.overture + 0.1);
    const { arena } = run.session;
    run.hero.position.x = 11;
    run.cues.clear();
    arena.crowd.favour = 100;
    step(run);
    expect(arena.crowd.gifts).toHaveLength(1);
    expect(run.cues.count("arenaCheer")).toBe(1);
    const [gift] = arena.crowd.gifts;
    expect(Math.hypot(gift.x, gift.z)).toBeLessThanOrEqual(ARENA.radius - 0.5);
    expect(Math.hypot(gift.fromX, gift.fromZ)).toBeGreaterThan(ARENA.radius);
    wait(run, GIFT.flies + 0.1);
    expect(run.cues.count("arenaGift")).toBe(1);
  });

  it("靈果 heals, 花環 shields, 戰鼓 hurries, 金盃 teaches", () => {
    const fruit = given("fruit");
    fruit.hero.hp = fruit.hero.maxHp * 0.3;
    bare(fruit);
    expect(fruit.hero.hp / fruit.hero.maxHp).toBeGreaterThan(0.3 + GIFT.fruit - 0.12);
    const garland = given("garland");
    bare(garland);
    expect(garland.hero.shield).toBeGreaterThan(garland.hero.maxHp * GIFT.garland * 0.5);
    const drum = given("drum");
    bare(drum);
    bare(drum);
    expect(drum.hero.speedMul).toBeGreaterThan(1.1);
    const cup = given("cup");
    bare(cup);
    expect(cup.session.draft).toBe("upgrade");
  });

  it("漁網 slows whoever has to fall", () => {
    const run = given("net");
    bare(run);
    const { swarm } = run;
    for (const uid of run.session.arena.bosses) expect(swarm.isChilled(swarm.indexOf(uid))).toBe(true);
  });

  it("is riders when they are bored, and they need not fall", () => {
    const run = inRing({}, "commander", 4);
    enter(run);
    wait(run, ARENA.overture + 0.1);
    const { arena } = run.session;
    // (Out of everybody's reach: to stay near them would be something to look at.)
    run.hero.position.z = ARENA.radius - 1;
    arena.crowd.favour = 0;
    arena.crowd["bored"] = FAVOUR.patience;
    run.cues.clear();
    step(run);
    expect(run.cues.count("arenaBoo")).toBe(3);
    expect(BEASTS).toContain(arena.beast);
    expect(livingKinds(run).filter((id) => id === arena.beast).length).toBeGreaterThanOrEqual(3);
    win(run);
    expect(arena.phase).toBe("rest");
  });
});

describe("a trait that lives on the fallen", () => {
  it("is roused by a cheer: the blademaster rages, nobody else does", () => {
    for (const [hero, seconds] of [
      ["blademaster", HEROES.blademaster.frenzy.seconds * ARENA.rage],
      ["paladin", 0],
    ] as const) {
      const run = inRing({}, hero);
      enter(run);
      wait(run, ARENA.overture + 0.1);
      expect(run.session.frenzyLeft).toBe(0);
      cheer(run);
      expect(run.session.frenzyLeft).toBeCloseTo(seconds, 1);
      expect(run.cues.count("frenzy")).toBe(seconds > 0 ? 1 : 0);
    }
  });

  it("finds bones under the floor: the lich king's dead climb out of it", () => {
    const run = inRing({}, "lich");
    enter(run);
    wait(run, ARENA.overture + RISEN.bones * 3);
    const { pack } = run.session.risen;
    expect(pack.count).toBeGreaterThan(0);
    expect(pack.kind[0]).toBe(ENEMY_INDEX[ARENA.bones]);
  });
});

describe("a blow that misses", () => {
  it("pleases them if it comes down beside the hero, not if it does so far off or in an ordinary run", () => {
    const run = inRing();
    enter(run);
    wait(run, ARENA.overture + 0.1);
    const { session, hero } = run;
    const hazards = session["hazards"];
    const { x, z } = hero.position;
    const blow = (off: number) => {
      run.cues.clear();
      hazards.strike(run.time.value, 0.01, 1, { shape: "circle", x: x + off, z, radius: 1 });
      wait(run, 0.1);
      const heard = run.cues.count("arenaHair");
      wait(run, 0.5);
      return heard;
    };
    // (Whoever is up here has his own blows: it is the difference that counts.)
    for (const uid of session.arena.bosses) run.swarm.root(run.swarm.indexOf(uid), run.time.value + 60);
    expect(blow(1.9)).toBe(1);
    expect(blow(6)).toBe(0);
    expect(blow(0)).toBe(0);
  });
});

describe("the last round", () => {
  it("is against whoever won here last, or against the hero's own reflection", () => {
    const own = facing(null).session;
    expect(own.arena.holder.hero).toBeNull();
    expect(own.arena.holder.arms.length).toBeGreaterThan(0);
    expect(own.arena.holderName).toBe("鏡中之我");
    const run = facing(PALADIN);
    const { arena } = run.session;
    expect(arena.holder).toEqual(PALADIN);
    expect(arena.holderName).toContain("擂主");
    expect(run.session["nameOf"](arena.bosses[0])).toBe(arena.holderName);
  });

  it("has the last verse of the ring's song, and nobody before", () => {
    const run = inRing();
    const { session } = run;
    toGates(run);
    expect(session.foe()).toBe("none");
    enter(run);
    expect(session.foe()).toBe("elite");
    expect(facing(null).session.foe()).toBe("final");
  });

  it("is the harder the longer he has held the ring, but not without end", () => {
    const [first, third, sixth, ninth] = [0, 3, CHAMPION.most, 9].map(championHp);
    expect(third / first).toBeCloseTo(1 + 3 * CHAMPION.hpPer, 4);
    expect(sixth).toBeGreaterThan(third);
    expect(ninth).toBe(sixth);
  });

  it("has him walk round the hero and use what he carries", () => {
    const run = facing(PALADIN);
    const { swarm } = run;
    const i = swarm.indexOf(run.session.arena.bosses[0]);
    const from = [swarm.x[i], swarm.z[i]];
    run.hero.position.x = run.hero.position.z = 0;
    run.cues.clear();
    wait(run, 6);
    expect(Math.hypot(swarm.x[i] - from[0], swarm.z[i] - from[1])).toBeGreaterThan(1);
    expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(CHAMPION.keeps + 2);
    expect(run.cues.count("strike")).toBeGreaterThan(0);
  });

  it("has him step through the mirror to whoever runs", () => {
    const run = facing(PALADIN);
    const { swarm, hero } = run;
    const { arena } = run.session;
    const i = swarm.indexOf(arena.bosses[0]);
    swarm.moveTo(i, 0, -10);
    let gone = false;
    for (let t = 0; t < 12 && !gone; t += DT) {
      hero.position.x = 0;
      hero.position.z = 10;
      step(run);
      gone = swarm.away[i] === 1;
    }
    expect(gone).toBe(true);
    wait(run, CHAMPION.step.warn + 0.2);
    expect(swarm.away[i]).toBe(0);
    expect(Math.hypot(swarm.x[i], swarm.z[i] - 10)).toBeLessThan(4);
  });

  it("has three of him when he is worn, of which one bleeds and the others break", () => {
    const run = facing(PALADIN);
    const { arena } = run.session;
    worn(run, CHAMPION.splits - 0.05);
    run.cues.clear();
    wait(run, 1.5);
    expect(run.cues.count("arenaSplit")).toBe(1);
    const { bodies, status } = arena.last!;
    expect(bodies).toHaveLength(1 + CHAMPION.images);
    expect(status).not.toBe("");
    expect(bodies[0].uid).toBe(arena.bosses[0]);
    for (const { uid } of bodies) expect(run.session["nameOf"](uid)).toBe(arena.holderName);
    const { kills } = run.session;
    slay(run, bodies[1].uid);
    wait(run, 0.1);
    expect(run.cues.count("arenaBreak")).toBe(1);
    expect(run.session.kills).toBeGreaterThanOrEqual(kills);
    expect(arena.phase).toBe("fight");
    expect(bodies).toHaveLength(CHAMPION.images);
    // With the true one all are gone.
    win(run);
    expect(run.session.state).toBe("won");
    expect(livingKinds(run)).toEqual([]);
  });

  it("breaks the whole floor near his end, but for one place that can be reached in time", () => {
    const run = facing(PALADIN);
    const { arena } = run.session;
    worn(run, CHAMPION.shatters - 0.05);
    const { hazards } = run.session as unknown as { hazards: RingRun["session"]["hazards"] };
    let storm;
    for (let t = 0; t < CHAMPION.first + 3 && !storm; t += DT) {
      worn(run, CHAMPION.shatters - 0.05);
      step(run);
      storm = hazards.list.find((h) => h.shape === "storm");
    }
    expect(storm).toBeDefined();
    const [x, z] = storm!.safe!;
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(arena.radius - CHAMPION.safe);
    expect(storm!.radius).toBeGreaterThan(arena.radius);
    // From one edge of the floor to the other in the time it is announced.
    const { speed } = run.hero;
    expect((Math.hypot(x, z) + arena.radius - CHAMPION.safe) / speed).toBeLessThan(
      storm!.at - storm!.born + 1.5,
    );
  });
});

describe("every one of them", () => {
  it("can be fought to the end, with nobody leaving the floor", { timeout: 60_000 }, () => {
    const everybody = [...CONTENDERS, ...MASTERS];
    everybody.forEach((id, k) => {
      const run = inRing({}, HERO_IDS[k % HERO_IDS.length], k + 1);
      const { arena } = run.session;
      toGates(run);
      // (Whoever stands there, it is this one that comes.)
      arena.gates.forEach((g, n) => (arena.gates[n] = { ...g, foes: [id] }));
      enter(run);
      expect(arena.bosses.map((uid) => kindOf(run, uid))).toEqual([id]);
      const { swarm } = run;
      for (let t = 0; t < 14 && arena.phase === "fight"; t += DT) {
        step(run, { x: Math.cos(t), z: Math.sin(t) });
        // (Whatever its nature: it is worn down bit by bit, so that every one of its stages is seen.)
        const i = swarm.indexOf(arena.bosses[0]);
        if (i >= 0 && t > ARENA.overture && !swarm.invulnerable[i])
          swarm.damage(i, (swarm.maxHp[i] * DT) / 16, 0, 0);
        for (let n = 0; n < swarm.count; n++) {
          if (!swarm.isAlive(n)) continue;
          expect(Number.isFinite(swarm.x[n] + swarm.z[n] + swarm.hp[n])).toBe(true);
          expect(Math.hypot(swarm.x[n], swarm.z[n])).toBeLessThanOrEqual(arena.radius + 0.01);
        }
        const { x, z } = run.hero.position;
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(arena.radius + 0.01);
      }
      if (arena.phase === "fight") win(run);
      expect([id, arena.round, arena.phase]).toEqual([id, 2, "rest"]);
      expect(swarm.alive).toBe(0);
    });
  });

  it("is somebody the enemies' list knows", () => {
    for (const id of [...CONTENDERS, ...MASTERS, ...BEASTS])
      expect(ENEMY_INDEX[id]).toBeGreaterThanOrEqual(0);
    expect(CONTENDERS).toHaveLength(7);
    expect(MASTERS).toHaveLength(7);
  });
});
