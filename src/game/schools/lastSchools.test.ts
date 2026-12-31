import { describe, expect, it } from "vitest";
import {
  ANTHEM,
  BLOOD,
  BOMB,
  FORGE,
  PENANCE,
  RESOLVE,
  SHADE,
  STITCHED,
  VANGUARD,
  WHEEL,
  type SchoolId,
  type WheelField,
} from "../../content/schools";
import { DT, enemy, field, go, type Field } from "../../test-support/schools";
import type { BloodFrenzy } from "./BloodFrenzy";
import type { DraggedBomb } from "./DraggedBomb";
import type { Forge } from "./Forge";
import type { Penance } from "./Penance";
import type { Resolve } from "./Resolve";
import type { Shade } from "./Shade";
import { Stitched } from "./Stitched";
import type { Vanguard } from "./Vanguard";
import { RESTS, Wheel } from "./Wheel";

/** What enemy `i` has lost so far (they all come with a million). */
const lost = ({ swarm }: Field, i: number) => 1e6 - swarm.hp[i];

function rule<R>(id: SchoolId): { run: Field; own: R } {
  const run = field(id);
  return { run, own: run.session.school as R };
}

/** So many fall round him, near enough to be his. */
function fall(run: Field, n: number, x = 2, z = 0): void {
  for (let k = 0; k < n; k++) run.swarm.damage(enemy(run, x, z + k * 0.02), 1e9, 0, 0);
}

describe("先鋒", () => {
  it("forms while he keeps going one way, and falls apart when he stands or turns sharply", () => {
    const { run, own } = rule<Vanguard>("vanguard");
    go(run, 1, 0, VANGUARD.gathers * 0.5);
    expect(own.pace).toBeCloseTo(0.5, 1);
    expect(own.charging).toBe(false);
    go(run, 1, 0, VANGUARD.gathers * 0.6);
    expect(own.charging).toBe(true);
    expect(own.hurtMul).toBe(VANGUARD.guard);
    expect(run.cues.count("wedgeCharges")).toBe(1);
    go(run, 0.94, 0.34, 0.5);
    expect(own.charging).toBe(true);
    go(run, -1, 0, 0.35);
    expect(own.charging).toBe(false);
    go(run, 0, 0, 1);
    expect(own.pace).toBe(0);
    expect(run.session["parts"].army.wedge).toBeNull();
  });

  it("puts the soldiers before him, and whoever is in the way is run down once at a time", () => {
    const { run } = rule<Vanguard>("vanguard");
    go(run, 1, 0, VANGUARD.gathers + 0.6);
    const { army } = run.session["parts"];
    const { x, z } = run.hero.position;
    const [man] = army.list;
    expect(man.position.x - x).toBeGreaterThan(2.5);
    const [ahead, behind] = [enemy(run, x + 6, z), enemy(run, x - 4, z)];
    go(run, 1, 0, 0.6);
    expect(lost(run, ahead)).toBeGreaterThan(0);
    expect(lost(run, behind)).toBe(0);
    expect(run.cues.count("wedgeRams")).toBe(1);
  });
});

describe("苦行", () => {
  it("nothing heals him but his own light, and that the more, the more it hits", () => {
    const { run, own } = rule<Penance>("penance");
    const { hero, session } = run;
    session.update(DT, { x: 0, z: 0 });
    hero.hp = hero.maxHp * 0.5;
    hero.heal(50);
    expect(hero.hp).toBeCloseTo(hero.maxHp * 0.5);
    const [near, far] = [enemy(run, 2, 0), enemy(run, PENANCE.radius + 2, 0)];
    own.hurt(hero.maxHp * PENANCE.every * 0.9);
    session.update(DT, { x: 0, z: 0 });
    expect(lost(run, near)).toBe(0);
    own.hurt(hero.maxHp * PENANCE.every * 0.2);
    session.update(DT, { x: 0, z: 0 });
    expect(lost(run, near)).toBeGreaterThan(0);
    expect(lost(run, far)).toBe(0);
    expect(hero.hp).toBeCloseTo(hero.maxHp * (0.5 + PENANCE.heals), 1);
    expect(run.cues.count("painShines")).toBe(1);
  });

  it("gives back only so much at once, and does not shine again at once", () => {
    const { run, own } = rule<Penance>("penance");
    const { hero, session } = run;
    hero.spare(1e9);
    for (let k = 0; k < 40; k++) enemy(run, 2 + (k % 4) * 0.4, (k % 7) * 0.3 - 1);
    hero.hp = hero.maxHp * 0.5;
    own.hurt(hero.maxHp * PENANCE.every * 2.5);
    session.update(DT, { x: 0, z: 0 });
    expect(hero.hp).toBeCloseTo(hero.maxHp * (0.5 + PENANCE.most), 1);
    session.update(DT, { x: 0, z: 0 });
    expect(run.cues.count("painShines")).toBe(1);
    for (let t = 0; t < PENANCE.wait; t += DT) session.update(DT, { x: 0, z: 0 });
    expect(run.cues.count("painShines")).toBe(2);
  });
});

describe("血戰", () => {
  it("never has more than seven tenths, and is the faster the less there is", () => {
    const { run, own } = rule<BloodFrenzy>("blood");
    const { hero, session } = run;
    const at = (share: number) => {
      hero.hp = hero.maxHp * share;
      session.update(DT, { x: 0, z: 0 });
      return [own.depth, own.cooldownMul, own.speedMul];
    };
    at(1);
    expect(hero.hp).toBeCloseTo(hero.maxHp * BLOOD.cap);
    const [first, second, third] = [at(0.6), at(0.4), at(0.2)];
    expect([first[0], second[0], third[0]]).toEqual([1, 2, 3]);
    expect(second[1]).toBeLessThan(first[1]);
    expect(third[2]).toBeGreaterThan(second[2]);
    expect(run.cues.count("bloodBoils")).toBe(2);
    // (He lives down there: the picture's alarm comes later than for others.)
    expect(own.alarm).toBeLessThan(BLOOD.below[2]);
  });

  it("the blade cuts those on the side of the nearest, and drinks for him", () => {
    const { run } = rule<BloodFrenzy>("blood");
    const { hero, session } = run;
    const [near, beside, behind] = [enemy(run, 1.5, 0), enemy(run, 2, 1), enemy(run, -2.4, 0)];
    hero.hp = hero.maxHp * 0.3;
    session.update(DT, { x: 0, z: 0 });
    expect([near, beside, behind].map((i) => lost(run, i) > 0)).toEqual([true, true, false]);
    expect(hero.hp).toBeCloseTo(hero.maxHp * (0.3 + 2 * BLOOD.heals), 1);
    hero.hp = hero.maxHp * 0.3;
    hero.heal(10);
    expect(hero.hp).toBeCloseTo(hero.maxHp * 0.3 + 10 * BLOOD.others);
  });
});

describe("鍛爐", () => {
  it("iron falls, is carried to the anvil and beaten into his weapons for good", () => {
    const { run, own } = rule<Forge>("forge");
    const { hero, session } = run;
    expect(own.damageMul).toBeCloseTo(FORGE.begins);
    go(run, 0, 0, FORGE.first + 0.1);
    const anvil = own.anvil!;
    const far = Math.hypot(anvil.x - hero.position.x, anvil.z - hero.position.z);
    expect(far).toBeGreaterThanOrEqual(FORGE.from - 0.01);
    fall(run, FORGE.every * 4, 1, 0);
    expect(own.ingots).toHaveLength(4);
    go(run, 0, 0, 0.2);
    expect([own.carried, own.ingots.length]).toEqual([4, 0]);
    expect(own.speedMul).toBeLessThan(1);
    expect(own.hurtMul).toBeLessThan(1);
    expect(own.errand).toBe(anvil);
    hero.position.set(anvil.x + 1, 0, anvil.z);
    const beside = enemy(run, anvil.x - 2, anvil.z);
    for (let t = 0; t < FORGE.stroke * 5; t += DT) session.update(DT, { x: 0, z: 0 });
    expect([own.carried, own.strokes, own.anvil]).toEqual([0, 4, null]);
    expect(own.damageMul).toBeGreaterThan(FORGE.begins);
    expect(lost(run, beside)).toBeGreaterThan(0);
    expect(run.cues.count("anvilRings")).toBe(4);
  });

  it("with too little on his back he does not begin, and an anvil left behind comes after him", () => {
    const { run, own } = rule<Forge>("forge");
    const { hero } = run;
    go(run, 0, 0, FORGE.first + 0.1);
    own.carried = FORGE.least - 1;
    hero.position.set(own.anvil!.x, 0, own.anvil!.z);
    go(run, 0, 0, 1);
    expect(own.strokes).toBe(0);
    hero.position.x += FORGE.left + 5;
    go(run, 0, 0, 0.1);
    expect(Math.hypot(own.anvil!.x - hero.position.x, own.anvil!.z - hero.position.z)).toBeLessThan(10);
  });
});

/** What the sword does to one of three who stand together, with so many soldiers to lend him their strength. */
const strikes = (soldiers: number) => {
  const { run, own } = rule<Resolve>("resolve");
  const { army } = run.session["parts"];
  const alone = enemy(run, -6, 0);
  const crowd = [0, 1, 2].map((k) => enemy(run, 6, k * 0.8));
  if (soldiers === 0) army.clear();
  own["due"] = 0;
  go(run, 0, 0, RESOLVE.gathers + 0.05);
  expect(run.cues.count("swordFalls")).toBe(1);
  expect(lost(run, alone)).toBe(0);
  return lost(run, crowd[1]);
};

describe("眾志", () => {
  it("falls where they stand thickest, the harder the more soldiers are near", () => {
    const [one, none] = [strikes(1), strikes(0)];
    expect(none).toBeGreaterThan(0);
    expect(one).toBeGreaterThan(none * 1.3);
  });

  it("waits as long as nobody is there to strike at", () => {
    const { run, own } = rule<Resolve>("resolve");
    go(run, 0, 0, RESOLVE.every * 2);
    expect(run.cues.count("swordFalls")).toBe(0);
    enemy(run, 5, 0);
    go(run, 0, 0, RESOLVE.gathers + 0.05);
    expect(own.sword).not.toBeNull();
    go(run, 0, 0, RESOLVE.stays + 0.1);
    expect(own.sword).toBeNull();
  });
});

describe("縫屍", () => {
  it("rises from the fallen, grows with every seven, strikes, and bursts when it can hold no longer", () => {
    const { run, own } = rule<Stitched>("stitched");
    fall(run, STITCHED.first - 1);
    go(run, 0, 0, 0.1);
    expect(own.monster).toBeNull();
    fall(run, 1);
    go(run, 0, 0, 0.1);
    const monster = own.monster!;
    const small = Stitched.size(monster);
    fall(run, STITCHED.every * 3);
    go(run, 0, 0, 0.1);
    expect(monster.parts).toBe(3);
    expect(Stitched.size(monster)).toBeGreaterThan(small);
    const { swarm } = run;
    const uid = swarm.uid[enemy(run, 4, 0)];
    go(run, 0, 0, 2.5);
    // (The fallen are gone by now, and the numbers have moved up.)
    expect(lost(run, swarm.uid.indexOf(uid))).toBeGreaterThan(0);
    expect(run.cues.count("stitchedStrikes")).toBeGreaterThan(0);
    monster.holds = 0.01;
    go(run, 0, 0, 0.1);
    expect(own.monster).toBeNull();
    expect(run.cues.count("stitchedBursts")).toBe(1);
    expect(run.swarm.lure).toBeUndefined();
  });

  it("whoever is near turns on it, and wears it down", () => {
    const { run, own } = rule<Stitched>("stitched");
    fall(run, STITCHED.first);
    go(run, 0, 0, 0.1);
    const { monster } = own;
    const i = enemy(run, monster!.x + 1.2, monster!.z);
    const way = { x: 9, z: 9 };
    run.swarm.lure!(i, way);
    expect(way.x).toBeLessThan(0);
    const before = monster!.holds;
    go(run, 0, 0, 1);
    expect(before - monster!.holds).toBeGreaterThan(1.05);
  });
});

/** A wheel that stops at this field, with somebody beside him. */
const stopped = (given: WheelField) => {
  const { run, own } = rule<Wheel>("wheel");
  const near = enemy(run, 2, 0);
  own.clock = WHEEL.runs + WHEEL.slows - DT / 2;
  own.needle = 0;
  own.turn = -(WHEEL.fields.indexOf(given) / WHEEL.fields.length) * Math.PI * 2;
  run.session.update(DT, { x: 0, z: 0 });
  expect(own.given).toBe(given);
  return { run, own, near };
};

describe("輪盤", () => {
  it("stops every nine seconds, and starts again", () => {
    const { run, own } = rule<Wheel>("wheel");
    go(run, 0, 0, WHEEL.runs + WHEEL.slows - 0.1);
    expect(own.given).toBeNull();
    go(run, 0, 0, 0.2);
    expect(own.given).not.toBeNull();
    expect(run.cues.count("wheelStops")).toBe(1);
    go(run, 0, 0, RESTS);
    expect(own.given).toBeNull();
  });

  it("its needle turns slowly to where he walks", () => {
    const { run, own } = rule<Wheel>("wheel");
    own.needle = 0;
    go(run, 0, 1, 0.3);
    expect(own.needle).toBeCloseTo(WHEEL.needle * 0.3, 1);
    go(run, 0, 1, 1);
    expect(own.needle).toBeCloseTo(Math.PI / 2);
  });

  it("blades cut, frost holds, fire burns on, coins fall, haste quickens", () => {
    const blades = stopped("blades");
    expect(lost(blades.run, blades.near)).toBeGreaterThan(0);
    const frost = stopped("frost");
    expect(frost.run.swarm.isChilled(frost.near)).toBe(true);
    const fire = stopped("fire");
    go(fire.run, 0, 0, 1.1);
    const early = lost(fire.run, fire.near);
    go(fire.run, 0, 0, 1);
    expect(lost(fire.run, fire.near)).toBeGreaterThan(early);
    const gold = stopped("gold");
    expect(gold.own.coins).toHaveLength(WHEEL.gold.coins);
    go(gold.run, 0, 0, 2);
    expect(gold.own.coins).toHaveLength(0);
    expect(lost(gold.run, gold.near)).toBeGreaterThan(0);
    expect(stopped("haste").own.cooldownMul).toBe(WHEEL.haste.cooldown);
  });

  it("the heart heals, the joker bites but never kills, the jackpot gives four at once", () => {
    const { run, own } = rule<Wheel>("wheel");
    const { hero } = run;
    hero.hp = 40;
    own["pay"]("heart");
    expect(hero.hp).toBeGreaterThan(40);
    hero.hp = 3;
    own["pay"]("joker");
    expect(hero.hp).toBe(1);
    const jackpot = stopped("jackpot");
    expect(jackpot.own.coins.length).toBeGreaterThan(0);
    expect(jackpot.own.quick).toBeGreaterThan(0);
    expect(jackpot.run.cues.count("wheelBlades")).toBe(1);
    expect(jackpot.run.cues.count("wheelFrost")).toBe(1);
  });
});

describe("影舞", () => {
  it("the shadow goes her way behind her, and cuts whenever a weapon of hers goes off", () => {
    const { run, own } = rule<Shade>("shade");
    go(run, 1, 0, SHADE.lag - 0.1);
    expect(own.shadow).toBeNull();
    go(run, 1, 0, 0.6);
    const behind = run.hero.position.x - own.shadow!.x;
    expect(behind).toBeCloseTo(run.hero.speed * SHADE.lag, 0);
    const i = enemy(run, own.shadow!.x + 1, own.shadow!.z);
    own.cast();
    go(run, 1, 0, 0.05);
    expect(lost(run, i)).toBeGreaterThan(0);
    expect(run.cues.count("shadeCuts")).toBe(1);
  });

  it("where they meet they turn together, but not again before they have parted", () => {
    const { run, own } = rule<Shade>("shade");
    go(run, 1, 0, 2.5);
    go(run, -1, 0, 0.9);
    expect(run.cues.count("shadeMeets")).toBe(1);
    expect(own.cooldownMul).toBe(SHADE.haste.cooldown);
    go(run, 0, 0, SHADE.again - 1);
    expect(run.cues.count("shadeMeets")).toBe(1);
    const { run: still } = rule<Shade>("shade");
    go(still, 0, 0, 6);
    expect(still.cues.count("shadeMeets")).toBe(0);
  });
});

describe("滾雷", () => {
  it("rolls after her on its rope, grows, and goes off", () => {
    const { run, own } = rule<DraggedBomb>("bomb");
    go(run, 1, 0, 2);
    const ball = own.ball!;
    expect(Math.hypot(ball.x - run.hero.position.x, ball.z - run.hero.position.z)).toBeCloseTo(BOMB.rope, 1);
    expect(ball.r).toBeGreaterThan(BOMB.from);
    ball.rolled = BOMB.rolls;
    go(run, 1, 0, 0.1);
    expect(run.cues.count("bombLit")).toBe(1);
    expect(ball.r).toBeCloseTo(BOMB.to);
    go(run, 1, 0, BOMB.fuse - 0.3);
    const i = enemy(run, ball.x + 3, ball.z + 2);
    go(run, 0, 0, 0.4);
    expect(run.cues.count("bombBlast")).toBe(1);
    expect(lost(run, i)).toBeGreaterThan(0);
    expect(own.ball).toBeNull();
    go(run, 1, 0, BOMB.next + 0.1);
    expect(own.ball).not.toBeNull();
  });

  it("rolls over whoever is in its way, but lying still it hurts nobody", () => {
    const { run, own } = rule<DraggedBomb>("bomb");
    go(run, 1, 0, 2);
    const ball = own.ball!;
    const i = enemy(run, ball.x + 1.5, ball.z);
    go(run, 1, 0, 0.6);
    expect(lost(run, i)).toBeGreaterThan(0);
    go(run, 0, 0, 5);
    const quiet = enemy(run, ball.x, ball.z);
    go(run, 0, 0, 0.5);
    expect(lost(run, quiet)).toBe(0);
  });
});

describe("行軍曲", () => {
  it("a chord hurts nobody, but every soldier who hears it strikes at once, and harder", () => {
    const { run } = rule("anthem");
    const { harp } = run.session;
    const { army } = run.session["parts"];
    const [archer] = army.list;
    expect(archer).toBeDefined();
    const i = enemy(run, 4, 0);
    archer.cooldown = 9;
    harp["begin"](harp.chords[0], 1);
    expect(archer.cooldown).toBe(0);
    expect(archer.roused).toBeCloseTo(ANTHEM.stroke * harp.chords[0].deep);
    expect(run.cues.count("anthemCalls")).toBe(1);
    expect(lost(run, i)).toBe(0);
  });
});
