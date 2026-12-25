import { describe, expect, it } from "vitest";
import { ENEMY_ARTS } from "../../../content/enemyArts";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../../content/enemies";
import { ANTLER, CROWN, FORESTER, SEER, STAG, THORNS, TREELING } from "../../../content/lands/forest/ways";
import { makeGameSwarm, makeHero, place } from "../../../test-support/fixtures";
import { seededRng } from "../../../util/rng";
import { CueLog } from "../../cues";
import { Hazards } from "../../Hazards";
import { EnemyAI } from "../EnemyAI";

const DT = 1 / 60;

/** A clearing with the hero in its middle; whoever is put there fights by the game's own rules. */
function clearing() {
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
    ai.arrived(i, 0, 0);
    return swarm.uid[i];
  };
  /** Play on for `seconds`; `each` looks on after every step. */
  const play = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ai.update(DT, time.value, hero.position.x, hero.position.z, 10);
      swarm.update(DT, hero.position.x, hero.position.z, 0.5, 0.25);
      hazards.update(DT, time.value, hero, undefined, true);
      each?.();
    }
  };
  const strikes = () => hazards.list.filter((h) => h.role === "strike");
  const far = (uid: number) => {
    const i = swarm.indexOf(uid);
    return Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
  };
  /** `seconds` later than they would have been (what lives long enough does something). */
  const age = (uid: number, seconds: number) => (swarm.timer[swarm.indexOf(uid)] += seconds);
  return { swarm, hazards, hero, put, play, strikes, far, time, cues, age };
}

/** One that has been a tree for a moment, at (x, z). */
function tree(field: ReturnType<typeof clearing>, x: number, z: number): number {
  const uid = field.put("treeling", x, z);
  field.age(uid, TREELING.after + 8 * TREELING.uneven);
  field.swarm.root(field.swarm.indexOf(uid), 0);
  field.play(TREELING.takes + 0.1);
  return uid;
}

/** The third volley of an archer at a hero who walks away from it at `walk` m/s, as far as its marks lie. */
function volley(walk: number) {
  const { put, play, strikes, hero } = clearing();
  while (put("antlerArcher", 7, 0) % 3 !== 2);
  play(0.05);
  const marks = strikes().map((h) => h.x);
  play(1.8, () => (hero.position.x = Math.max(-2.7, hero.position.x - walk * DT)));
  return { marks, lost: hero.maxHp - hero.hp };
}

/** Everybody there falls at once. */
function fellAll({ swarm }: ReturnType<typeof clearing>): void {
  for (let i = swarm.count - 1; i >= 0; i--) swarm.damage(i, 1e9, 0, 0);
}

/** A seer who has given its leaves to a sapling before it. */
function pair() {
  const field = clearing();
  const ally = field.put("treeling", 5, 0, 100);
  const seer = field.put("leafSeer", 9, 0, 50);
  field.play(SEER.looks + SEER.casts + 0.2);
  const at = (uid: number) => field.swarm.indexOf(uid);
  return { ...field, ally, seer, at };
}

/** The riders there are, by where they stand across the way to the hero. */
const row = ({ swarm }: ReturnType<typeof clearing>) => {
  const out: number[] = [];
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) out.push(swarm.z[i]);
  return out.toSorted((a, b) => a - b);
};

describe("林地斥候", () => {
  it("comes from the flank rather than straight on", () => {
    const { put, play, swarm } = clearing();
    const uid = put("forester", 9, 0);
    let aside = 0;
    play(3, () => {
      const i = swarm.indexOf(uid);
      aside = Math.max(aside, Math.abs(Math.atan2(swarm.z[i], swarm.x[i])));
    });
    expect(aside).toBeGreaterThan(0.4);
  });

  it("announces its cut, cuts once, and springs back", () => {
    const { put, play, strikes, hero, far } = clearing();
    const uid = put("forester", 2, 0);
    play(0.1);
    expect(strikes().map((h) => h.shape)).toEqual(["arc"]);
    const { stand, damage } = ENEMY_ARTS.forester!;
    const from = far(uid);
    let farthest = 0;
    play(stand + FORESTER.air, () => (farthest = Math.max(farthest, far(uid))));
    expect(hero.maxHp - hero.hp).toBeCloseTo(damage);
    expect(farthest - from).toBeGreaterThan(FORESTER.spring * 0.9);
  });

  it("goes round the hero before the next cut", () => {
    const { put, play, strikes, far } = clearing();
    const uid = put("forester", 2, 0);
    play(ENEMY_ARTS.forester!.stand + FORESTER.air + 0.3);
    let nearest = Infinity;
    play(1, () => (nearest = Math.min(nearest, far(uid))));
    expect(nearest).toBeGreaterThan(2.2);
    expect(strikes()).toHaveLength(0);
    let again = false;
    play(6, () => (again ||= strikes().length > 0));
    expect(again).toBe(true);
  });

  it("is hard to make out until it is close", () => {
    const { put, play, swarm, cues } = clearing();
    const [near, off] = [put("forester", 3, 0), put("forester", -9, 0)];
    play(0.05);
    expect([near, off].map((uid) => swarm.faint[swarm.indexOf(uid)])).toEqual([0, 1]);
    play(1.5);
    expect(cues.count("grassStirs")).toBeGreaterThan(0);
  });

  it("only so many cut at once", () => {
    const { put, play, strikes } = clearing();
    for (let k = 0; k < 14; k++) put("forester", Math.cos(k) * 1.9, Math.sin(k) * 1.9);
    let most = 0;
    play(6, () => (most = Math.max(most, strikes().length)));
    expect(most).toBe(FORESTER.atOnce);
  });

  it("leaves nothing behind when it falls in the middle of it", () => {
    const { put, play, strikes, swarm, hero } = clearing();
    const uid = put("forester", 2, 0, ENEMIES.forester.hpMul);
    play(0.2);
    expect(strikes()).toHaveLength(1);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(1);
    expect(strikes()).toHaveLength(0);
    expect(hero.hp).toBe(hero.maxHp);
  });
});

describe("樹苗", () => {
  it("only walks at the hero while it is small", () => {
    const { put, play, strikes, far } = clearing();
    const uid = put("treeling", 5, 0);
    play(3);
    expect(far(uid)).toBeLessThan(2.5);
    play(2);
    expect(strikes()).toHaveLength(0);
  });

  it("takes root when it has lived long enough, and stands up as a tree", () => {
    const field = clearing();
    const { put, play, swarm, hazards, cues, age } = field;
    const uid = put("treeling", 9, 0, 40);
    play(0.5);
    const i = swarm.indexOf(uid);
    const [size, pace] = [swarm.scale[i], swarm.speedOf(i)];
    age(uid, TREELING.after + 8 * TREELING.uneven);
    play(0.1);
    expect(hazards.list.some((h) => h.role === "warning")).toBe(true);
    const at = swarm.x[i];
    play(TREELING.takes);
    expect(swarm.x[i]).toBeCloseTo(at, 0);
    expect(swarm.scale[i]).toBeCloseTo(size * TREELING.size);
    expect(swarm.hp[i]).toBeCloseTo(40 * TREELING.tougher);
    expect(swarm.speedOf(i)).toBeCloseTo(pace * TREELING.pace);
    expect(cues.count("treelingRoots")).toBe(1);
    expect(cues.count("treelingGrown")).toBe(1);
  });

  it("sweeps its branch before it, not behind it", () => {
    const field = clearing();
    const { play, strikes, hero, swarm, far } = field;
    const uid = tree(field, 2.4, 0);
    play(1.2, () => {
      if (strikes().length === 0 || hero.position.x > 0) return;
      hero.position.set(2 * swarm.x[swarm.indexOf(uid)], 0, 0);
    });
    expect(far(uid)).toBeLessThan(ENEMY_ARTS.treeling!.reach);
    expect(hero.hp).toBe(hero.maxHp);
    const still = clearing();
    tree(still, 2.4, 0);
    still.play(2);
    expect(still.hero.maxHp - still.hero.hp).toBeCloseTo(ENEMY_ARTS.treeling!.damage);
  });

  it("no more than so many stand there as trees", () => {
    const { put, play, age, swarm } = clearing();
    for (let k = 0; k < TREELING.most + 6; k++) age(put("treeling", 8 + (k % 4), k - 6), 30);
    play(3);
    let trees = 0;
    for (let i = 0; i < swarm.count; i++) if (swarm.scale[i] > ENEMIES.treeling.scale * 1.5) trees++;
    expect(trees).toBe(TREELING.most);
  });

  it("leaves thorns where it falls, which slow hero and crowd alike, and wither", () => {
    const { put, play, swarm, hazards, cues } = clearing();
    const uid = put("treeling", 0.8, 0);
    const other = put("skeleton", 1.2, 0.8);
    play(0.05);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(0.4);
    expect(cues.count("thorns")).toBe(1);
    expect(hazards.heroSlow).toBe(THORNS.slow);
    expect(swarm.isChilled(swarm.indexOf(other))).toBe(true);
    play(THORNS.seconds + 0.5);
    expect(hazards.heroSlow).toBe(1);
    expect(swarm.isChilled(swarm.indexOf(other))).toBe(false);
  });

  it("leaves none when it crumbles with everybody else", () => {
    const { put, play, swarm, hazards } = clearing();
    for (let k = 0; k < 5; k++) put("treeling", 3 + k, 0);
    play(0.05);
    swarm.crumble();
    play(0.5);
    expect(hazards.list).toHaveLength(0);
  });
});

describe("鹿角弓手", () => {
  it("aims three arrows, with room to stand between them", () => {
    const { put, play, hazards, hero, swarm } = clearing();
    // (Its number says which volley is its first: this one begins with a fan.)
    let uid = put("antlerArcher", 7, 0);
    while (uid % 3 === 2) uid = put("antlerArcher", 7, 0);
    for (let i = swarm.count - 1; i >= 0; i--) if (swarm.uid[i] !== uid) swarm.dismiss(i);
    play(0.05);
    expect(hazards.list.filter((h) => h.role === "warning" && h.shape === "line")).toHaveLength(3);
    // Between the middle arrow and the next.
    hero.position.set(0, 0, 1.3);
    play(ENEMIES.antlerArcher.windup + 1.2);
    expect(hero.hp).toBe(hero.maxHp);
    const still = clearing();
    let other = still.put("antlerArcher", 7, 0);
    while (other % 3 === 2) other = still.put("antlerArcher", 7, 0);
    still.play(ENEMIES.antlerArcher.windup + 1.2);
    expect(still.hero.hp).toBeLessThan(still.hero.maxHp);
  });

  it("every third volley comes down behind the hero: who stands still is not hit, who runs away is", () => {
    const stands = volley(0);
    const art = ENEMY_ARTS.antlerArcher!;
    expect(stands.marks.length).toBeGreaterThanOrEqual(7);
    expect(Math.max(...stands.marks)).toBeLessThan(0);
    // (Arrows of the others there may meet the hero; the crescent's do more.)
    expect(volley(3).lost).toBeGreaterThanOrEqual(art.damage);
  });

  it("bounds away when the hero is near, and goes round them otherwise", () => {
    const { put, play, far, swarm, cues } = clearing();
    const uid = put("antlerArcher", ANTLER.shy - 1, 0);
    const from = far(uid);
    play(ANTLER.air + 0.1);
    expect(cues.count("deerBound")).toBe(1);
    expect(far(uid) - from).toBeGreaterThan(ANTLER.bound * 0.8);
    const i = swarm.indexOf(uid);
    const before = Math.atan2(swarm.z[i], swarm.x[i]);
    play(3);
    expect(Math.abs(Math.atan2(swarm.z[i], swarm.x[i]) - before)).toBeGreaterThan(0.15);
  });

  it("leaves nothing in the ground or the air's way when it falls while aiming", () => {
    const { put, play, hazards, swarm } = clearing();
    const uid = put("antlerArcher", 7, 0, 5);
    play(0.1);
    expect(hazards.list.length).toBeGreaterThan(0);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(2);
    expect(hazards.list).toHaveLength(0);
    expect(hazards.shotCount).toBe(0);
  });
});

describe("whoever falls takes back what it has announced", () => {
  it("an archer whose arrows are in the air", () => {
    const field = clearing();
    const { put, play, swarm, strikes } = field;
    let uid = put("antlerArcher", 7, 0, 5);
    while (uid % 3 !== 2) uid = put("antlerArcher", 7, 0, 5);
    for (let i = swarm.count - 1; i >= 0; i--) if (swarm.uid[i] !== uid) swarm.dismiss(i);
    const art = ENEMY_ARTS.antlerArcher!;
    play(art.stand + 0.15);
    expect(strikes().length).toBeGreaterThan(0);
    fellAll(field);
    play(0.05);
    expect(strikes()).toHaveLength(0);
  });

  it("riders in the middle of their leap", () => {
    const field = clearing();
    const { put, play, swarm, strikes, hero } = field;
    put("stagRider", 7, 0, 30);
    play(ENEMY_ARTS.stagRider!.stand + 0.3);
    expect(strikes()).toHaveLength(STAG.riders);
    fellAll(field);
    expect(swarm.alive).toBe(0);
    play(1);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("the giant whose root is on its way, or who has raised its fists", () => {
    for (const turns of [0, 1]) {
      const field = clearing();
      const { put, play, swarm, strikes, hero } = field;
      const uid = put("elderTreant", turns === 1 ? 6 : 2.4, 0, 1000);
      swarm.turns[swarm.indexOf(uid)] = turns;
      let laid = 0;
      play(4, () => {
        if (laid > 0 || strikes().length === 0) return;
        laid = strikes().length;
        hero.hp = hero.maxHp;
        fellAll(field);
      });
      expect(laid).toBeGreaterThan(0);
      expect(hero.hp).toBe(hero.maxHp);
    }
  });
});

describe("who is raised from the dead begins anew", () => {
  it("an archer aims again before it shoots", () => {
    const { put, play, swarm, hazards } = clearing();
    const uid = put("antlerArcher", 7, 0, 5);
    play(0.1);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(0.05);
    expect(hazards.list).toHaveLength(0);
    expect(swarm.raise(7, 0, 3, 1, 5)).toBe(1);
    let [warned, unannounced] = [false, 0];
    play(ENEMIES.antlerArcher.windup + 0.3, () => {
      warned ||= hazards.list.length > 0;
      if (!warned) unannounced += hazards.shotCount;
    });
    expect(warned).toBe(true);
    expect(unannounced).toBe(0);
  });

  it("riders ride and leap together again", () => {
    const field = clearing();
    const { put, play, swarm, strikes } = field;
    put("stagRider", 12, 0, 30);
    play(0.1);
    fellAll(field);
    play(0.05);
    expect(swarm.raise(12, 0, 5, STAG.riders, 30)).toBe(STAG.riders);
    let most = 0;
    play(6, () => (most = Math.max(most, strikes().length)));
    expect(most).toBe(STAG.riders);
  });
});

describe("葉語者", () => {
  it("gives leaves to one of the crowd, and each takes one whole blow", () => {
    const { swarm, ally, at, cues, play } = pair();
    expect(swarm.leaves[at(ally)]).toBe(SEER.leaves);
    const hp = swarm.hp[at(ally)];
    for (let k = 1; k <= SEER.leaves; k++) {
      swarm.damage(at(ally), 60, 0, 0);
      expect(swarm.leaves[at(ally)]).toBe(SEER.leaves - k);
      play(DT);
    }
    expect(swarm.hp[at(ally)]).toBe(hp);
    expect(cues.count("leafStruck")).toBe(SEER.leaves);
    swarm.damage(at(ally), 60, 0, 0);
    expect(swarm.hp[at(ally)]).toBeCloseTo(hp - 60);
  });

  it("keeps behind whom it protects", () => {
    const { play, far, ally, seer } = pair();
    play(2);
    expect(far(seer)).toBeGreaterThan(far(ally) + 1);
  });

  it("its leaves fall with it", () => {
    const { swarm, ally, seer, at, play } = pair();
    swarm.damage(at(seer), 1e9, 0, 0);
    play(0.05);
    expect(swarm.leaves[at(ally)]).toBe(0);
  });

  it("alone it throws two leaves that meet where the hero stood, and come back", () => {
    const { put, play, hazards, hero, swarm } = clearing();
    const uid = put("leafSeer", 6, 0);
    play(0.1);
    expect(hazards.list.map((h) => h.role)).toEqual(["warning"]);
    hero.position.set(0, 0, 12);
    let most = 0;
    let nearest = Infinity;
    let back = Infinity;
    play(6, () => {
      most = Math.max(most, hazards.shotCount);
      const i = swarm.indexOf(uid);
      for (let k = 0; k < hazards.shotCount; k++) {
        const [x, z] = [hazards.shotX[k], hazards.shotZ[k]];
        nearest = Math.min(nearest, Math.hypot(x, z));
        if (nearest < 0.6)
          back = Math.min(back, Math.hypot(x - 6, z), Math.hypot(x - swarm.x[i], z - swarm.z[i]));
      }
      hero.position.set(0, 0, 12);
    });
    expect(most).toBe(2);
    expect(nearest).toBeLessThan(0.6);
    expect(back).toBeLessThan(1.5);
  });
});

describe("牡鹿騎兵", () => {
  it("comes in threes, side by side", () => {
    const field = clearing();
    field.put("stagRider", 14, 0);
    field.play(1.5);
    const across = row(field);
    expect(across).toHaveLength(STAG.riders);
    expect(across[1] - across[0]).toBeGreaterThan(1);
    expect(across[2] - across[1]).toBeGreaterThan(1);
  });

  it("brings no more than the field has room for", () => {
    const field = clearing();
    field.swarm.summonCap = 2;
    field.put("stagRider", 14, 0);
    field.play(0.5);
    expect(field.swarm.alive).toBe(2);
  });

  it("leaps onto the marked places, over whoever stands between, and turns round slowly", () => {
    const field = clearing();
    const { put, play, strikes, hero, swarm, cues } = field;
    put("stagRider", 7, 0);
    play(0.05);
    const marks = strikes().map((h) => [h.x, h.z]);
    expect(marks).toHaveLength(STAG.riders);
    const art = ENEMY_ARTS.stagRider!;
    let high = 0;
    play(art.stand + 0.72, () => {
      for (let i = 0; i < swarm.count; i++) high = Math.max(high, swarm.sinkOffset(i, field.time.value));
    });
    expect(high).toBeGreaterThan(1.5);
    expect(cues.count("stagLeap")).toBe(STAG.riders);
    expect(hero.maxHp - hero.hp).toBeCloseTo(art.damage);
    for (let i = 0; i < swarm.count; i++) {
      const near = Math.min(...marks.map(([x, z]) => Math.hypot(swarm.x[i] - x, swarm.z[i] - z)));
      expect(near).toBeLessThan(1.4);
      expect(swarm.isRooted(i)).toBe(true);
    }
  });

  it("rides out and comes again, also at a hero who stands still", () => {
    const field = clearing();
    const { put, play, cues, hero, swarm } = field;
    put("stagRider", 7, 0);
    let farthest = 0;
    play(16, () => {
      hero.hp = hero.maxHp;
      // (After the first leap.)
      if (cues.count("stagLeap") < STAG.riders) return;
      for (let i = 0; i < swarm.count; i++) farthest = Math.max(farthest, field.far(swarm.uid[i]));
    });
    expect(cues.count("stagLeap")).toBeGreaterThanOrEqual(2 * STAG.riders);
    expect(farthest).toBeGreaterThan(STAG.least + 1);
  });

  it("misses who has left the marks, and whoever falls while rearing leaps no more", () => {
    const { put, play, strikes, hero, swarm } = clearing();
    const uid = put("stagRider", 7, 0, 30);
    play(0.05);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    play(0.05);
    expect(strikes()).toHaveLength(STAG.riders - 1);
    hero.position.set(-4, 0, 0);
    play(1.6);
    expect(hero.hp).toBe(hero.maxHp);
  });
});

describe("牡鹿騎兵, held fast", () => {
  it("does not leap, and its mark does not strike", () => {
    const { put, play, swarm, hero, time, cues, strikes } = clearing();
    put("stagRider", 7, 0);
    play(0.05);
    expect(strikes()).toHaveLength(STAG.riders);
    for (let i = 0; i < swarm.count; i++) swarm.root(i, time.value + 1.6);
    play(1.5);
    expect(cues.count("stagLeap")).toBe(0);
    expect(hero.hp).toBe(hero.maxHp);
  });
});

describe("遠古樹人", () => {
  it("sends one winding root after the hero, which breaks out bit by bit", () => {
    const { put, play, strikes, swarm } = clearing();
    const uid = put("elderTreant", 6, 0);
    swarm.turns[swarm.indexOf(uid)] = 1;
    play(0.05);
    const marks = strikes().toSorted((a, b) => a.at - b.at);
    expect(marks.length).toBeGreaterThan(6);
    const xs = marks.map((h) => h.x);
    expect(xs).toEqual(xs.toSorted((a, b) => b - a));
    const off = marks.map((h) => h.z);
    expect(Math.max(...off)).toBeGreaterThan(0.5);
    expect(Math.min(...off)).toBeLessThan(-0.5);
  });

  it("drops saplings out of its crown at half its strength, once", () => {
    const { put, play, swarm, cues } = clearing();
    const uid = put("elderTreant", 9, 0, 1000);
    play(0.1);
    expect(swarm.alive).toBe(1);
    swarm.damage(swarm.indexOf(uid), 1000 * CROWN.at + 1, 0, 0);
    play(0.1);
    expect(swarm.alive).toBe(1 + CROWN.saplings);
    swarm.damage(swarm.indexOf(uid), 50, 0, 0);
    play(1);
    expect(swarm.alive).toBe(1 + CROWN.saplings);
    expect(cues.count("crownShaken")).toBe(1);
  });
});
