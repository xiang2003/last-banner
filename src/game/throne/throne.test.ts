import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_IDS } from "../../content/enemies";
import { STAGE_IDS, type StageId } from "../../content/stages";
import {
  CARD_IDS,
  CARDS,
  EDICT,
  EDICT_IDS,
  HOSTS,
  STRATAGEMS,
  STRATAGEMS_A_NIGHT,
  THRONE,
  TRICKS,
  type CardId,
  type EdictId,
} from "../../content/throne";
import { deal, inNight, play, step, toWatch, wait, type NightRun } from "../../test-support/throneRun";
import { DT, makeRun, slay } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { Aim } from "./Aim";
import { cracks } from "./arts";
import { Hand } from "./Hand";
import { formation } from "./Throne";

const kinds = ({ swarm }: NightRun) =>
  Array.from({ length: swarm.count }, (_, i) => i)
    .filter((i) => swarm.isAlive(i))
    .map((i) => ENEMY_IDS[swarm.kind[i]]);
const from = ({ hero }: NightRun, x: number, z: number) =>
  Math.hypot(x - hero.position.x, z - hero.position.z);
/** A night in which `id` has been decreed. */
const under = (id: EdictId, ...rest: Parameters<typeof inNight>) => {
  const run = inNight(...rest);
  run.throne.decree(id);
  return run;
};
const decreed = (id: EdictId) => under(id).throne;
const lost = (run: NightRun) => run.hero.maxHp - run.hero.hp;
const harmOf = (run: NightRun) => run.throne.record(1)!.harm.map(({ by }) => by);

const LYING: ReadonlySet<string> = new Set(["throneFire", "throneMire", "throneThorns", "throneIce"]);
/** What the art of a land's master leaves on the ground, in the three seconds after it was played. */
const leftBy = (land: StageId) => {
  const run = inNight({}, land);
  const seen = () => run.cues.list.filter(({ name }) => LYING.has(name));
  play(run, "art", 6);
  // (Nothing before it lands.)
  expect(seen()).toHaveLength(0);
  wait(run, 3);
  return seen().map(({ name, size }) => ({ name, size }));
};

const dealt = (seed: number) => {
  const hand = new Hand();
  hand.reset(seededRng(seed));
  return hand;
};
/** Play the first card there is, and wait for the next. */
const turn = (hand: Hand): CardId => {
  const k = hand.slots.findIndex((id) => id !== null);
  const id = hand.slots[k]!;
  hand.spend(k);
  hand.update(THRONE.redraw + 0.01);
  return id;
};

describe("the hand", () => {
  it("holds five cards of the first watch, no three of them the same", () => {
    for (let seed = 1; seed < 60; seed++) {
      const { slots } = dealt(seed);
      expect(slots).toHaveLength(THRONE.hand);
      expect(slots.every((id) => id !== null && CARDS[id].from === 0)).toBe(true);
      const most = Math.max(...slots.map((id) => slots.filter((other) => other === id).length));
      expect(most).toBeLessThanOrEqual(2);
    }
  });

  it("leaves the place of a played card empty for a moment, then fills it", () => {
    const hand = dealt(2);
    hand.spend(3);
    expect(hand.slots[3]).toBeNull();
    expect(hand.arrives(3)).toBe(0);
    hand.update(THRONE.redraw / 2);
    expect(hand.slots[3]).toBeNull();
    expect(hand.arrives(3)).toBeCloseTo(0.5);
    hand.update(THRONE.redraw / 2 + 0.01);
    expect(hand.slots[3]).not.toBeNull();
    expect(hand.arrives(3)).toBe(1);
  });

  it("loses no card however long it is played, except the one that is gone for good", () => {
    const hand = dealt(5);
    for (let n = 0; n < THRONE.watches; n++) hand.open(n);
    const all = hand.size;
    const seen = new Set<CardId>();
    for (let k = 0; k < 200; k++) seen.add(turn(hand));
    expect(hand.size).toBe(all - 1);
    expect(seen.has("captain")).toBe(true);
    expect(hand.slots).not.toContain("captain");
  });

  it("brings one of a new watch's cards next", () => {
    const hand = dealt(7);
    hand.open(3);
    turn(hand);
    expect(hand.slots).toContain("captain");
  });

  it("knows only some of the stratagems in one night", () => {
    for (let seed = 1; seed < 20; seed++) {
      const hand = dealt(seed);
      for (let n = 0; n < THRONE.watches; n++) hand.open(n);
      const seen = new Set(Array.from({ length: 120 }, () => turn(hand)));
      expect(STRATAGEMS.filter((id) => seen.has(id))).toHaveLength(STRATAGEMS_A_NIGHT);
    }
  });
});

const pairs = (flat: number[]) => flat.flatMap((v, k) => (k % 2 === 0 ? [{ x: v, z: flat[k + 1] }] : []));

describe("how a band stands", () => {
  it("puts everybody somewhere of his own", () => {
    for (const shape of ["heap", "front", "bow", "wedge"] as const) {
      const all = pairs(formation(shape, 9, 1, 0));
      expect(all).toHaveLength(9);
      const apart = all.flatMap((a) =>
        all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z)),
      );
      expect(Math.min(...apart)).toBeGreaterThan(0.4);
    }
  });

  it("turns a front across the hero's way, and the tip of a wedge toward him", () => {
    // He is along +x.
    for (const { x } of pairs(formation("front", 7, 1, 0))) expect(x).toBeCloseTo(0);
    const [tip, ...others] = pairs(formation("wedge", 5, 1, 0));
    expect(others.every(({ x }) => x < tip.x)).toBe(true);
  });
});

describe("魔氣", () => {
  it("flows into the vessel until that is full", () => {
    const run = inNight();
    const { throne } = run;
    expect(throne.power).toBeCloseTo(THRONE.power);
    wait(run, 2);
    expect(throne.power).toBeCloseTo(THRONE.power + 2 * THRONE.flow[0], 1);
    wait(run, 20);
    expect(throne.power).toBe(THRONE.vessel);
  });

  it("pays for a card, and nothing is played without", () => {
    const run = inNight();
    const { throne } = run;
    const slot = deal(run, "line");
    throne.power = CARDS.line.price - 0.01;
    expect(throne.barred(slot)).toBe("power");
    expect(throne.play(slot, 6, 0)).toBe(false);
    throne.power = CARDS.line.price;
    expect(throne.barred(slot)).toBeNull();
    expect(throne.play(slot, 6, 0)).toBe(true);
    expect(throne.power).toBe(0);
    expect(throne.barred(slot)).toBe("gone");
  });

  it("comes from the hero's wounds as well", () => {
    const run = inNight();
    const { throne, hero } = run;
    throne.power = 0;
    hero.hp -= hero.maxHp * THRONE.wound.share * 2.5;
    step(run);
    expect(throne.power).toBeCloseTo(2 * THRONE.wound.power + THRONE.flow[0] * DT, 5);
  });
});

describe("what is sent", () => {
  it("lands where one points, but never on top of the hero, nor out of sight", () => {
    const run = inNight();
    const { throne } = run;
    const near = throne.spot(0.5, 0);
    expect(from(run, near.x, near.z)).toBeCloseTo(THRONE.near);
    const far = throne.spot(0, 80);
    expect(from(run, far.x, far.z)).toBeCloseTo(THRONE.far);
    const there = throne.spot(3, -6);
    expect(there.x).toBeCloseTo(3);
    expect(there.z).toBeCloseTo(-6);
    // Even where he stands himself.
    const { x, z } = run.hero.position;
    const self = throne.spot(x, z);
    expect(from(run, self.x, self.z)).toBeCloseTo(THRONE.near);
  });

  it("climbs out after a warning, so many as the card says, and of this land's people", () => {
    for (const land of STAGE_IDS) {
      const run = inNight({}, land);
      expect(play(run, "line")).toBe(true);
      expect(run.throne.rising).toHaveLength(1);
      wait(run, THRONE.warn - 0.1);
      expect(kinds(run)).toHaveLength(0);
      wait(run, 0.2);
      expect(run.throne.rising).toHaveLength(0);
      expect(run.cues.count("throneLeap")).toBe(1);
      const came = kinds(run);
      expect(came.length).toBeGreaterThan(CARDS.line.band! - 4);
      expect(new Set(came)).toEqual(new Set([HOSTS[land].roles.line]));
    }
  });

  it("stops when the field is full", () => {
    const run = inNight();
    for (let k = 0; k < THRONE.most; k++) run.swarm.spawnAt(10 + (k % 20), 10 + k / 20, 999, 0, 0, 0);
    expect(run.throne.barred(deal(run, "mob"))).toBe("crowd");
    expect(run.throne.barred(deal(run, "snare"))).toBeNull();
  });
});

/** A night in which `id`'s people have just come out. */
const sent = (id: CardId) => {
  const run = inNight();
  play(run, id, 9);
  wait(run, THRONE.warn + 0.1, undefined, true);
  return run;
};
/** Everybody falls. */
const slayAll = (run: NightRun) => {
  const { swarm } = run;
  for (const uid of Array.from({ length: swarm.count }, (_, i) => swarm.uid[i])) slay(run, uid);
};
/** What there is for the hero to learn from `id`'s people when they have all fallen. */
const learnt = (id: CardId) => {
  const run = sent(id);
  const before = run.gems.count;
  slayAll(run);
  return { standing: kinds(run).length, gems: run.gems.count - before };
};

describe("what a card is worth", () => {
  it("sets its people running faster than they would by themselves", () => {
    const run = sent("mob");
    const { swarm } = run;
    const { speedMin, speedMax } = ENEMIES[HOSTS.graveyard.roles.mob];
    const pace = swarm.speedOf(0) / CARDS.mob.haste!;
    expect(CARDS.mob.haste).toBeGreaterThan(1);
    expect(pace).toBeGreaterThanOrEqual(speedMin);
    expect(pace).toBeLessThanOrEqual(speedMax);
  });

  it("makes every blow harder that it brings on him, and is told whose it was", () => {
    const run = sent("line");
    const { hero, swarm, throne } = run;
    const bare = 10 * hero.hurtMul - hero.armor;
    hero.bare();
    hero.foe = swarm.uid[0];
    const before = hero.hp;
    hero.takeDamage(10, run.time.value);
    expect(before - hero.hp).toBeCloseTo(10 * CARDS.line.might! * hero.hurtMul - hero.armor, 3);
    expect(before - hero.hp).toBeGreaterThan(bare);
    step(run);
    expect(throne.record(1)!.harm[0].by).toBe("line");
  });

  it("is booked for its archers' arrows, too, long after they have flown", () => {
    const run = sent("archers");
    const { x, z } = run.hero.position;
    // (They are tough enough to take their time, and he stays where they can see him.)
    run.swarm.hp.fill(1e6);
    for (let t = 0; t < 20 && lost(run) === 0; t += DT) {
      [run.hero.position.x, run.hero.position.z] = [x, z];
      step(run);
    }
    expect(lost(run)).toBeGreaterThan(0);
    step(run);
    expect(harmOf(run)).toEqual(["archers"]);
  });

  it("teaches him nothing when it is only the mob", () => {
    expect(learnt("mob")).toEqual({ standing: 0, gems: 0 });
    expect(learnt("line").gems).toBeGreaterThan(0);
  });

  it("is booked for a stratagem's trap although that is over once it has sprung", () => {
    const run = inNight();
    const { hero, session } = run;
    expect(play(run, "gate")).toBe(true);
    for (let t = 0; t < 30 && !run.cues.count("ployTrap"); t += DT) {
      hero.hp = hero.maxHp;
      step(run);
    }
    expect(run.cues.count("ployTrap")).toBe(1);
    wait(run, 0.2);
    expect(session.ploys.phase).toBe("idle");
    expect(harmOf(run)).toContain("gate");
    expect(harmOf(run)).not.toContain("land");
  });
});

describe("traps", () => {
  it("wait where nobody sees them, hold the hero and hurt him", () => {
    const run = inNight();
    const { throne, hero, cues } = run;
    expect(play(run, "snare", 5)).toBe(true);
    const [{ x, z }] = throne.snares;
    [hero.position.x, hero.position.z] = [x, z];
    step(run);
    expect(throne.snares).toHaveLength(0);
    expect(cues.count("throneSnare")).toBe(1);
    expect(lost(run)).toBeCloseTo(hero.maxHp * TRICKS.snare.share, 1);
    // He cannot get away.
    const at = hero.position.clone();
    wait(run, TRICKS.snare.seconds - 0.4);
    expect(hero.position.distanceTo(at)).toBeLessThan(0.3);
    expect(harmOf(run)).toEqual(["snare"]);
  });

  it("are no more than so many at a time", () => {
    const run = inNight();
    for (let k = 0; k < TRICKS.snare.most; k++) expect(play(run, "snare", 6, k)).toBe(true);
    expect(run.throne.barred(deal(run, "snare"))).toBe("snares");
  });

  it("can look like a chest: nothing is in it but teeth and friends", () => {
    const run = inNight();
    const { throne, hero, session, cues } = run;
    expect(play(run, "mimic", 5)).toBe(true);
    expect(session.chests.count).toBe(1);
    const [{ x, z }] = throne.baits.values();
    [hero.position.x, hero.position.z] = [x, z];
    step(run);
    expect(cues.count("throneBite")).toBe(1);
    expect(throne.baits.size).toBe(0);
    expect(session.state).toBe("playing");
    expect(lost(run)).toBeCloseTo(hero.maxHp * TRICKS.mimic.share, 1);
    wait(run, THRONE.warn + 0.1);
    expect(kinds(run).length).toBeGreaterThan(0);
    // Whoever jumps out of it is its doing, too.
    expect(harmOf(run)).toEqual(["mimic"]);
  });
});

describe("封印 and 戰鼓", () => {
  it("make his weapons dumb for a while", () => {
    const run = inNight();
    const done = () => run.session.meter.list("weapon").reduce((sum, r) => sum + r.damage, 0);
    /** Somebody to strike at, right beside him; then so long. */
    const besiege = (seconds: number) => {
      const { x, z } = run.hero.position;
      for (let k = 0; k < 6; k++) run.swarm.spawnAt(x + 1, z + k * 0.3, 1e5, 0, x, z);
      wait(run, seconds, undefined, true);
    };
    besiege(1);
    const before = done();
    expect(before).toBeGreaterThan(0);
    expect(play(run, "seal")).toBe(true);
    expect(run.throne.sealed).toBe(true);
    // (What had been swung already may still land.)
    wait(run, 0.5, undefined, true);
    const swung = done();
    for (let k = 0; k < 4; k++) besiege(1);
    expect(done()).toBe(swung);
    wait(run, TRICKS.seal.seconds - 4, undefined, true);
    expect(run.throne.sealed).toBe(false);
    expect(run.cues.count("throneUnseal")).toBe(1);
    for (let k = 0; k < 4; k++) besiege(1);
    expect(done()).toBeGreaterThan(swung);
  });

  it("rouse everybody who is there, and who comes while they go", () => {
    const run = inNight();
    const { swarm, throne } = run;
    const roused = () => Array.from({ length: swarm.count }, (_, i) => swarm.isRoused(i));
    play(run, "line", 9);
    wait(run, THRONE.warn + 0.1, undefined, true);
    expect(roused()).toContain(false);
    play(run, "drum");
    expect(roused()).not.toContain(false);
    expect([swarm.rouseHaste, swarm.rouseDamage]).toEqual([TRICKS.drum.haste, TRICKS.drum.might]);
    play(run, "mob", 9);
    wait(run, THRONE.warn + 0.1, undefined, true);
    expect(throne.drumUntil).toBeGreaterThan(run.time.value);
    expect(roused()).not.toContain(false);
    wait(run, TRICKS.drum.seconds, undefined, true);
    expect(roused()).not.toContain(true);
  });
});

describe("絕活", () => {
  it("of a master who has power over fire, water, light, stone or ice hurts whoever stays", () => {
    for (const land of ["abyss", "swamp", "heaven", "citadel", "frost"] as const) {
      const run = inNight({}, land);
      run.throne.realm = HOSTS[land];
      // Right beside him: it is told where he stands.
      const { x, z } = run.hero.position;
      play(run, "art", THRONE.near);
      const spot = run.cues.list.find(({ name }) => name === "throneArt")!;
      expect(from(run, spot.x, spot.z)).toBeCloseTo(THRONE.near);
      for (let t = 0; t < 4; t += DT) {
        // (He would go away; here he stands in it.)
        [run.hero.position.x, run.hero.position.z] = land === "abyss" ? [x, z] : [spot.x, spot.z];
        step(run);
      }
      expect({ land, by: harmOf(run) }).toEqual({ land, by: ["art"] });
    }
  });

  it("of the 灰燼公爵 cracks the ground toward where he is going to be", () => {
    const [still, running] = [0, 6].map((vz) =>
      cracks(-8, 0, { x: 0, z: 0, vx: 0, vz }).map(({ dirX, dirZ }) => Math.atan2(dirZ, dirX)),
    );
    const { forks, fan, warn } = TRICKS.fissure;
    expect(still).toHaveLength(forks);
    const middle = (forks - 1) / 2;
    expect(still[middle]).toBeCloseTo(0);
    expect(still[middle + 1] - still[middle]).toBeCloseTo(fan);
    expect(running[middle]).toBeCloseTo(Math.atan2(6 * warn, 8));
  });

  it("of the 古森之主 grows a cage round him, open on the side one points to", () => {
    const run = inNight({}, "forest");
    const { x, z } = run.hero.position;
    play(run, "art", 0, 8);
    wait(run, TRICKS.thorns.warn + 0.1);
    const { inner, outer, slow } = TRICKS.thorns;
    const r = (inner + outer) / 2;
    const slowed = (dx: number, dz: number) => {
      [run.hero.position.x, run.hero.position.z] = [x + dx, z + dz];
      step(run);
      return run.session.hazards.heroSlow;
    };
    expect([slowed(0, r), slowed(r, 0), slowed(0, -r), slowed(0, 0)]).toEqual([1, slow, slow, 1]);
    // What one sees of it stands for just as long.
    const [cage] = run.throne.cages;
    expect(cage).toMatchObject({ x, z, gap: Math.PI / 2 });
    expect(cage.until - cage.from).toBeCloseTo(TRICKS.thorns.seconds);
    wait(run, TRICKS.thorns.seconds - 0.4);
    expect(run.throne.cages).toHaveLength(1);
    wait(run, 0.5);
    expect(run.throne.cages).toHaveLength(0);
  });

  it("shows what stays on the ground once it has landed, as wide as it lies there", () => {
    const { fissure, mire, thorns, hail } = TRICKS;
    const crack = { name: "throneFire", size: fissure.length };
    expect(leftBy("abyss")).toEqual(Array.from({ length: fissure.forks }, () => crack));
    expect(leftBy("swamp")).toEqual([{ name: "throneMire", size: mire.radius }]);
    expect(leftBy("forest")).toEqual([{ name: "throneThorns", size: thorns.outer }]);
    expect(leftBy("frost")).toEqual([{ name: "throneIce", size: hail.spread + hail.radius }]);
    expect([leftBy("heaven"), leftBy("citadel")]).toEqual([[], []]);
  });

  it("of the 巫妖王 calls up the fallen, who leave nothing a second time", () => {
    const run = inNight();
    const { throne, gems } = run;
    play(run, "line", 8);
    wait(run, THRONE.warn + 0.1, undefined, true);
    slayAll(run);
    step(run);
    expect(kinds(run)).toHaveLength(0);
    const left = gems.count;
    expect(left).toBeGreaterThan(0);
    // (One sees beforehand who would get up.)
    const { x, z } = run.hero.position;
    const lying = throne.risers(x + 8, z).length;
    expect(lying).toBeGreaterThan(3);
    play(run, "art", 8);
    expect(kinds(run)).toHaveLength(lying);
    slayAll(run);
    step(run);
    // Nobody gets up twice.
    expect(throne.risers(x + 8, z)).toHaveLength(0);
    expect(gems.count).toBeLessThanOrEqual(left);
    expect(throne.record(1)!.sent).toBeGreaterThan(CARDS.line.band!);
  });
});

/** He stands 6 m to the right of the hero. */
const present = () => {
  const run = inNight();
  toWatch(run, THRONE.master.from);
  run.throne.power = 99;
  const { x, z } = run.hero.position;
  run.throne.summon(x + 6, z);
  const { uid } = run.throne.master!;
  const at = () => {
    const i = run.swarm.indexOf(uid);
    return i < 0 ? null : { x: run.swarm.x[i], z: run.swarm.z[i] };
  };
  return { run, uid, at };
};

describe("the master in person", () => {
  it("waits for his watch, and comes once", () => {
    const run = inNight();
    const { throne, cues } = run;
    throne.power = 99;
    expect(throne.summon(6, 0)).toBe(false);
    toWatch(run, THRONE.master.from);
    throne.power = THRONE.master.price;
    expect(throne.ready).toBe(true);
    const { x, z } = run.hero.position;
    expect(throne.summon(x + 6, z)).toBe(true);
    expect(kinds(run)).toContain("lichKing");
    expect(throne.power).toBe(0);
    expect(cues.count("throneMaster")).toBe(1);
    throne.power = 99;
    expect(throne.summon(x + 6, z)).toBe(false);
  });

  it("goes where the player sends him", () => {
    const { run, at } = present();
    const before = at()!;
    wait(run, 2.5, { x: 1, z: 0 }, true);
    expect(at()!.x - before.x).toBeGreaterThan(3);
  });

  it("goes back when his time is up", () => {
    const { run, at } = present();
    // (He is kept from harm.)
    for (let t = 0; t < THRONE.master.stays - 1; t += DT) {
      const i = run.swarm.indexOf(run.throne.master!.uid);
      run.swarm.hp[i] = run.swarm.maxHp[i];
      run.hero.hp = run.hero.maxHp;
      step(run);
    }
    expect(at()).not.toBeNull();
    wait(run, 1.5, undefined, true);
    expect(at()).toBeNull();
    expect(run.throne.master).toBeNull();
    expect(run.cues.count("throneLeaves")).toBe(1);
    expect(run.session.state).toBe("playing");
    expect(run.throne.record(1)).toMatchObject({ called: true, inPerson: false });
  });

  it("can fall, and the night goes on", () => {
    const { run, uid } = present();
    slay(run, uid);
    step(run);
    expect(run.throne.master).toBeNull();
    expect(run.throne.called).toBe(true);
    expect(run.throne.word!.moment).toBe("masterFell");
    expect(run.session.state).toBe("playing");
  });
});

/** Everything a whole night offers its master, draft by draft. */
function decrees(run: NightRun): string[][] {
  const offered: string[][] = [];
  while (offered.length < THRONE.watches - 1) {
    if (run.session.state === "levelup")
      offered.push(run.session.offers.map((o) => (o.kind === "edict" ? o.id : o.kind)));
    run.hero.hp = run.hero.maxHp;
    step(run);
  }
  return offered;
}

describe("魔令", () => {
  it("come three at a time with every new watch, none of them twice", () => {
    const run = inNight();
    const offered = decrees(run);
    const taken = offered.map(([first]) => first);
    expect(offered.map((ids) => new Set(ids).size)).toEqual(taken.map(() => EDICT.choices));
    expect(offered.flat().every((id) => (EDICT_IDS as string[]).includes(id))).toBe(true);
    // Whatever has been decreed is not offered again.
    expect(offered.flatMap((ids, k) => ids.filter((id) => taken.slice(0, k).includes(id)))).toEqual([]);
    expect([...run.throne.edicts]).toEqual(taken);
  });

  it("each change what they say", () => {
    const plain = inNight().throne;
    expect(decreed("blades").hurt / plain.hurt).toBeCloseTo(EDICT.blades);
    expect(decreed("hides").commonHp / plain.commonHp).toBeCloseTo(EDICT.hides);
    expect(decreed("spring").flow / plain.flow).toBeCloseTo(EDICT.spring);
    expect(decreed("famine").worth / plain.worth).toBeCloseTo(EDICT.famine);
    expect(decreed("longNight").night - plain.night).toBe(EDICT.longNight);
    expect(decreed("close").near).toBe(EDICT.close);
    expect(decreed("crowd").people("mob")).toBe(Math.round(CARDS.mob.band! * EDICT.crowd));
    expect(decreed("crowd").people("riders")).toBe(CARDS.riders.band);
    expect(decreed("quiver").people("archers")).toBe(CARDS.archers.band! + EDICT.quiver);
    expect(decreed("thrift").price("giant")).toBe(CARDS.giant.price - 1);
    expect(decreed("thrift").price("mob")).toBe(CARDS.mob.price);
    const vessel = decreed("vessel");
    expect([vessel.vessel, vessel.power]).toEqual([EDICT.vessel, EDICT.vessel]);
    expect(under("march").swarm.speedMul).toBeCloseTo(EDICT.march);
  });

  it("let the night go on by its watches, also when the sun comes later", () => {
    for (const run of [inNight(), under("longNight")]) {
      const { throne } = run;
      expect(throne.hour).toBe(0);
      for (let watch = 1; watch < THRONE.watches; watch++) {
        toWatch(run, watch);
        expect(throne.hour).toBeCloseTo(watch / THRONE.watches, 2);
      }
      wait(run, throne.left / 2);
      expect(throne.hour).toBeCloseTo(1 - 0.5 / THRONE.watches, 2);
    }
  });

  it("make him bleed more power, and the dead burst", () => {
    const run = under("blood");
    run.throne.power = 0;
    run.hero.hp -= run.hero.maxHp * THRONE.wound.share * 1.1;
    step(run);
    expect(run.throne.power).toBeGreaterThanOrEqual(THRONE.wound.power + EDICT.blood);
    const other = under("burst");
    play(other, "line", 5);
    wait(other, THRONE.warn + 0.1, undefined, true);
    slay(other, other.swarm.uid[0]);
    step(other);
    expect(other.cues.count("throneBurst")).toBeGreaterThan(0);
  });
});

/** A short night in which the same is always done. */
function told() {
  const run = inNight({ grade: 1 }, "swamp", "thane", 11);
  for (let k = 0; k < 6; k++) {
    play(run, k % 2 === 0 ? "line" : "archers", 6 - k, k);
    wait(run, 3);
  }
  const { harm, ...night } = run.throne.record(run.session.xp.level)!;
  return { ...night, harm: harm.map(({ by, hp }) => `${by} ${hp.toFixed(3)}`) };
}

describe("the night", () => {
  it("is won when the hero falls, by whoever did it", () => {
    const run = inNight({ grade: 1 });
    play(run, "line", 5);
    wait(run, 2, undefined, true);
    run.hero.takeDamage(1e6, run.time.value + 10);
    step(run);
    step(run);
    expect(run.throne.phase).toBe("fallen");
    expect(run.session.state).toBe("won");
    const night = run.throne.record(run.session.xp.level)!;
    expect(night).toMatchObject({ felled: true, grade: 1, hero: "commander", land: "graveyard", cards: 1 });
    expect(run.session.report()).toMatchObject({ won: true, throne: night });
  });

  it("puts the last blow, too, to the account of whoever dealt it", () => {
    const run = inNight({}, "heaven");
    const { hero, throne } = run;
    hero.hp = 1;
    step(run);
    // (He was hurt by nobody so far; now he stands still in the light.)
    const before = throne.record(1)!.harm;
    expect(before.map(({ by }) => by)).toEqual(["land"]);
    play(run, "art", THRONE.near);
    const spot = run.cues.list.find(({ name }) => name === "throneArt")!;
    for (let t = 0; t < 4 && run.session.state !== "won"; t += DT) {
      [hero.position.x, hero.position.z] = [spot.x, spot.z];
      hero.hp = Math.min(hero.hp, 1);
      step(run);
    }
    expect(throne.phase).toBe("fallen");
    expect(throne.record(1)!.harm.find(({ by }) => by === "art")!.hp).toBeCloseTo(1, 1);
  });

  it("is won when he falls in the very moment the sun rises", () => {
    const run = inNight();
    const { hero, throne, session } = run;
    throne.seconds = throne.night - DT / 2;
    // (The blow falls between the sun's step and the count of the dead.)
    const { updateBurn } = hero;
    hero.updateBurn = (now) => {
      updateBurn.call(hero, now);
      hero.takeDamage(1e6, now + 10);
    };
    step(run);
    expect(run.cues.count("throneDawn")).toBe(1);
    expect([throne.phase, session.state]).toEqual(["fallen", "won"]);
    expect(throne.record(1)).toMatchObject({ felled: true, dawn: false });
  });

  it("is lost at sunrise, when nobody was sent", () => {
    const run = inNight();
    let guard = 0;
    while (run.session.state !== "dead" && guard++ < 20_000) step(run);
    expect(run.throne.phase).toBe("dawn");
    expect(run.session.elapsed).toBeGreaterThanOrEqual(THRONE.watches * THRONE.watch);
    expect(run.session.elapsed).toBeLessThan(THRONE.watches * THRONE.watch + 5);
    expect(run.cues.count("throneDawn")).toBe(1);
    expect(run.throne.record(1)).toMatchObject({
      felled: false,
      dawn: true,
      watch: THRONE.watches - 1,
      called: false,
      harm: [],
    });
  });

  it("is neither when the player gets up from the throne", () => {
    const run = inNight();
    wait(run, 3);
    run.session.retreat();
    expect(run.session.report()).toMatchObject({ won: false, throne: { felled: false, dawn: false } });
  });

  it("asks the player for nothing but 魔令: the hero makes up his own mind", () => {
    const run = inNight({ grade: 2 });
    expect(run.session.xp.level).toBeGreaterThanOrEqual(12);
    expect(run.throne.learnt.length).toBeGreaterThan(0);
    const { level } = run.session.xp;
    const { x, z } = run.hero.position;
    run.gems.drop(x, z, 2000);
    for (let k = 0; k < 60; k++) {
      expect(run.session.state === "playing" || run.session.draft === "edict").toBe(true);
      step(run);
    }
    expect(run.session.xp.level).toBeGreaterThan(level);
  });

  it("goes the same way twice when the same is done", () => {
    expect(told()).toEqual(told());
  });

  it("does not tell the master what the hero is told, but proclaims his own words", () => {
    const run = inNight({}, "citadel");
    const { session } = run;
    session.announce("奪回戰旗！");
    expect(session.announcement).toBe("");
    run.throne.decree("blades");
    expect(session.announcement).toBe("魔令：磨刀");
  });

  it("is nothing an ordinary run knows of", () => {
    const run = makeRun("graveyard", false, 4);
    const { throne } = run.session;
    expect([throne.on, throne.life, throne.might, throne.worth]).toEqual([false, 1, 1, 1]);
    expect(throne.record(5)).toBeUndefined();
    expect(run.session.report().throne).toBeUndefined();
    for (let k = 0; k < 90; k++) run.session.update(DT, { x: 0, z: 0 });
    expect(throne.seconds).toBe(0);
  });
});

/** `id` has been taken up. */
const held = (id: CardId = "line") => {
  const run = inNight();
  const aim = new Aim(run.throne);
  aim.press(deal(run, id));
  return { run, aim };
};

describe("the aim", () => {
  it("takes up a card, puts it down where it points, and has nothing in the hand then", () => {
    const { run, aim } = held();
    expect(aim.held).toBe(0);
    expect(aim.role).toBe("line");
    expect(aim.ready).toBe(true);
    aim.point(7, 0);
    expect(aim.play()).toBe(true);
    expect(aim.held).toBeNull();
    expect(run.throne.rising[0].x).toBeCloseTo(7);
  });

  it("lays a card down when it is pressed again, but plays one that needs no place", () => {
    const { aim } = held();
    expect(aim.press(0)).toBe(false);
    expect(aim.held).toBeNull();
    const drum = held("drum");
    expect(drum.aim.everywhere).toBe(true);
    expect(drum.aim.press(0)).toBe(true);
    expect(drum.run.cues.count("throneDrum")).toBe(1);
  });

  it("keeps in the hand what cannot be paid", () => {
    const { run, aim } = held();
    run.throne.power = 0;
    aim.point(6, 0);
    expect(aim.ready).toBe(false);
    expect(aim.play()).toBe(false);
    expect(aim.held).toBe(0);
    expect(aim.refused).toBe(1);
  });

  it("lets go of what is gone", () => {
    const { run, aim } = held();
    run.throne.play(0, 6, 0);
    aim.update();
    expect(aim.held).toBeNull();
    aim.press("master");
    expect(aim.held).toBe("master");
    run.throne.called = true;
    aim.update();
    expect(aim.held).toBeNull();
    expect(aim.press("master")).toBe(false);
    expect(aim.held).toBeNull();
  });
});

it("knows every card it deals", () => {
  const run = inNight();
  toWatch(run, 1);
  for (const id of CARD_IDS) {
    const fresh = inNight({}, "abyss", "paladin", 9);
    expect({ id, played: play(fresh, id) }).toEqual({ id, played: true });
    wait(fresh, 1.5, undefined, true);
    expect(fresh.session.state).toBe("playing");
  }
});
