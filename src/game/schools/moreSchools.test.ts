import { describe, expect, it } from "vitest";
import { BONES, DRAW, FEAST, FLAGS, GUARDS, REQUIEM, STAKES } from "../../content/schools";
import { enemy, field, go, type Field } from "../../test-support/schools";
import { seededRng } from "../../util/rng";
import type { Offer, SkillOffer } from "../progression";
import type { BonePlates } from "./BonePlates";
import type { DrawnSword } from "./DrawnSword";
import type { Feast } from "./Feast";
import type { Flags } from "./Flags";
import type { Guards } from "./Guards";
import type { Stakes } from "./Stakes";
import { drawWay } from "./swordBot";

const now = ({ session }: Field) => session["parts"].time.value;
const strike = (run: Field, amount: number) => {
  run.hero.bare();
  return run.hero.takeDamage(amount, now(run));
};

/** So many fall beside the hero. */
function fell(run: Field, n: number): void {
  const { x, z } = run.hero.position;
  for (let k = 0; k < n; k++) run.swarm.damage(enemy(run, x + 2, z + k * 0.3), 1e9, x, z);
}

describe("親衛", () => {
  it("takes three kinds in, and raises whoever is called again", () => {
    const run = field("guards");
    const { roster } = run.session.loadout;
    const who = () => roster.list().map(({ type, star }) => `${type} ${star}`);
    expect(who()).toEqual(["footman 1"]);
    roster.recruit("archer");
    roster.recruit("priest");
    expect([roster.room, roster.preview("mage"), roster.recruit("mage")]).toEqual([false, null, null]);
    expect(roster.preview("archer")).toEqual({ isNew: false, star: 2 });
    roster.recruit("archer");
    roster.recruit("archer");
    expect(who()).toEqual(["footman 1", "priest 1", "archer 3"]);
    expect([roster.preview("archer"), roster.recruit("archer")]).toEqual([null, null]);
    expect(roster.promote("priest", 1)?.star).toBe(2);
    expect(roster.welcome("footman", 2)?.star).toBe(3);
  });

  it("counts each of them for more than one head, and only them", () => {
    const run = field("guards");
    const { army } = run.session;
    expect(army.synergyCount("guardian")).toBe(GUARDS.heads);
    expect(army.synergyCount("kingdom")).toBe(GUARDS.heads + 1);
    expect(field(undefined, "commander").session.army.synergyCount("guardian")).toBe(1);
  });

  it("has the nearest take a share of the blow", () => {
    const run = field("guards");
    const rule = run.session.school as Guards;
    go(run, 0, 0, 0.5);
    const [guard] = run.session.army.list;
    const { hp } = guard;
    expect(rule.hurtMul).toBeCloseTo(1 - GUARDS.takes);
    expect(strike(run, 60)).toBe(true);
    expect(guard.hp).toBeLessThan(hp);
    expect(run.cues.count("guardSteps")).toBe(1);
    guard.position.x += GUARDS.near + 1;
    expect(rule.hurtMul).toBe(1);
  });
});

/** The first barrel is there, and he walks to it. */
function drunk(): { run: Field; rule: Feast } {
  const run = field("feast");
  const rule = run.session.school as Feast;
  go(run, 0, 0, FEAST.first + 0.1);
  const { x, z } = run.hero.position;
  const [b] = rule.barrels;
  const d = Math.hypot(b.x - x, b.z - z);
  expect(d).toBeGreaterThanOrEqual(FEAST.from - 0.01);
  expect(d).toBeLessThanOrEqual(FEAST.to + 0.01);
  go(run, (b.x - x) / d, (b.z - z) / d, d / run.hero.speed);
  return { run, rule };
}

describe("酒宴", () => {
  it("brings a barrel, and is the better for it once it is drunk", () => {
    const { run, rule } = drunk();
    expect(rule.barrels).toHaveLength(0);
    expect(rule.drunk).toBeGreaterThan(FEAST.seconds - 1);
    expect(rule.hurtMul).toBe(FEAST.guard);
    expect(run.cues.count("aleDrunk")).toBe(1);
    go(run, 0, 0, FEAST.seconds);
    expect([rule.drunk, rule.hurtMul]).toEqual([0, 1]);
  });

  it("lashes out when he is hurt while drunk, and only then", () => {
    const { run, rule } = drunk();
    const { x, z } = run.hero.position;
    const near = enemy(run, x + 2.5, z);
    go(run, 0, 0, 0.1);
    strike(run, 10);
    const left = run.swarm.hp[near];
    expect(left).toBeLessThan(1e6);
    rule.drunk = 0;
    go(run, 0, 0, FEAST.lash.every);
    strike(run, 10);
    expect(run.swarm.hp[near]).toBe(left);
  });

  it("has two barrels waiting at most, and takes one away that nobody comes for", () => {
    const run = field("feast");
    const rule = run.session.school as Feast;
    // (He keeps out of their way.)
    const seen: number[] = [];
    for (let t = 0; t < 60; t++) {
      const { x, z } = run.hero.position;
      for (const b of rule.barrels) if (Math.hypot(b.x - x, b.z - z) < 3) b.x += 5;
      go(run, 0, 0, 1);
      seen.push(rule.barrels.length);
    }
    expect(Math.max(...seen)).toBe(FEAST.most);
    expect(Math.max(...rule.barrels.map((b) => b.age))).toBeLessThanOrEqual(FEAST.lasts);
    expect(run.cues.count("aleBarrel")).toBeGreaterThan(FEAST.most);
  });
});

/** Once round in a ring of five sides. */
function ringed(): { run: Field; rule: Flags } {
  const run = field("flags");
  const rule = run.session.school as Flags;
  for (let k = 0; k < 5; k++) {
    const way = (k / 5) * Math.PI * 2;
    go(run, Math.cos(way), Math.sin(way), 5.6 / run.hero.speed);
  }
  return { run, rule };
}

describe("旗陣", () => {
  it("plants flags on his way, five at most, none near another", () => {
    const run = field("flags");
    const rule = run.session.school as Flags;
    go(run, 1, 0, (FLAGS.apart * 9) / run.hero.speed);
    expect(rule.flags).toHaveLength(FLAGS.most);
    expect(rule.cords).toHaveLength(FLAGS.most - 1);
    expect(rule.closed).toBe(false);
    const gaps = rule.flags.slice(1).map((f, k) => f.x - rule.flags[k].x);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(FLAGS.apart - 1e-6);
    // Standing plants none.
    const planted = run.cues.count("flagPlanted");
    go(run, 0, 0, 3);
    expect(run.cues.count("flagPlanted")).toBe(planted);
  });

  it("closes the ring when he comes round, and stays closed while he walks in it", () => {
    const { run, rule } = ringed();
    expect(rule.closed).toBe(true);
    expect(run.cues.count("flagsClosed")).toBe(1);
    const [x, z] = rule.middle;
    expect(rule.inside(x, z)).toBe(true);
    expect(rule.inside(x + 9, z)).toBe(false);
    run.hero.position.set(x, 0, z);
    const flags = [...rule.flags];
    go(run, 1, 0, 0.3);
    go(run, -1, 0, 0.6);
    expect(rule.flags).toEqual(flags);
    run.hero.position.set(x + 30, 0, z);
    go(run, 1, 0, 0.1);
    expect(rule.closed).toBe(false);
  });

  it("cuts and slows whoever is at a cord, and exposes whoever is inside", () => {
    const { run, rule } = ringed();
    const [x, z] = rule.middle;
    const [{ a, b }] = rule.cords;
    const at = enemy(run, (a.x + b.x) / 2, (a.z + b.z) / 2);
    const within = enemy(run, x, z);
    const out = enemy(run, x + 15, z);
    go(run, 0, 0, FLAGS.tick * 2);
    expect(run.swarm.hp[at]).toBeLessThan(1e6);
    expect([at, within, out].map((i) => run.swarm.isChilled(i))).toEqual([true, false, false]);
    expect([within, out].map((i) => run.swarm.isExposed(i))).toEqual([true, false]);
    expect(run.swarm.hp[out]).toBe(1e6);
  });

  it("spurs on the soldiers by the flags instead of those round him", () => {
    const { run, rule } = ringed();
    const banner = run.session.army.heroBanner!;
    const [{ x, z }] = rule.flags;
    expect(banner.reaches!(x + FLAGS.rally - 0.1, z)).toBe(true);
    expect(banner.reaches!(x + 60, z)).toBe(false);
    expect(run.session.army.aura.ringShown).toBe(false);
  });
});

/** With so many plates on. */
function clad(plates: number): { run: Field; rule: BonePlates } {
  const run = field("bones");
  const rule = run.session.school as BonePlates;
  for (let k = 0; k < plates; k++) {
    fell(run, BONES.every);
    go(run, 0, 0, BONES.wait + 0.1);
  }
  return { run, rule };
}

describe("骨甲", () => {
  it("puts a plate on for so many who fall near him, and none for those far off", () => {
    const { run, rule } = clad(1);
    expect(rule.plates).toBe(1);
    const { x, z } = run.hero.position;
    for (let k = 0; k < 20; k++) run.swarm.damage(enemy(run, x + BONES.near + 3, z + k), 1e9, x, z);
    go(run, 0, 0, BONES.wait + 0.1);
    expect(rule.plates).toBe(1);
    expect(run.session.risen.raises).toBe(false);
  });

  it("softens a blow with a plate, which bursts", () => {
    const { run, rule } = clad(1);
    const { x, z } = run.hero.position;
    const near = enemy(run, x + 3, z);
    go(run, 0, 0, 0.1);
    run.hero.hp = run.hero.maxHp;
    strike(run, 40);
    const first = run.hero.maxHp - run.hero.hp;
    expect(rule.plates).toBe(0);
    expect(run.swarm.hp[near]).toBeLessThan(1e6);
    go(run, 0, 0, 1);
    run.hero.hp = run.hero.maxHp;
    strike(run, 40);
    expect(first / (run.hero.maxHp - run.hero.hp)).toBeCloseTo(BONES.guard);
  });

  it("throws all but two of them when there is one too many", () => {
    const { run, rule } = clad(BONES.most);
    expect(rule.plates).toBe(BONES.most);
    fell(run, BONES.every);
    go(run, 0, 0, 0.1);
    expect(rule.plates).toBe(BONES.keeps);
    expect(run.cues.count("boneSpear")).toBe(BONES.most - BONES.keeps);
  });
});

const skill = (o: Offer): o is SkillOffer => o.kind === "weapon" || o.kind === "passive";

/** Upgrades are being dealt. */
function dealt(): Field {
  const run = field("stakes");
  run.session["drafts"].push("upgrade");
  run.session["openDraft"]();
  return run;
}

const taken = ({ session: { loadout } }: Field) =>
  [...loadout.weapons.values(), ...loadout.passives.values()].reduce((a, b) => a + b, 0);

describe("加注", () => {
  it("deals one card open and one face down; each that is turned joins it, never the same twice", () => {
    const { loadout } = field("stakes").session;
    const rng = seededRng(5);
    let offers = loadout.rollOffers(rng, "upgrade");
    expect(offers.map((o) => o.kind).slice(1)).toEqual(["stake"]);
    for (let n = 2; n <= STAKES.joker.length + 1; n++) {
      const open = offers.filter(skill);
      const hidden = loadout.upgradeCandidates().filter(skill);
      const next = hidden.find((o) => !open.some((other) => other.id === o.id))!;
      offers = loadout.raiseStake([...open, next], rng);
      expect(offers.filter(skill)).toHaveLength(n);
      expect(new Set(offers.filter(skill).map((o) => o.id)).size).toBe(n);
    }
    // There is an end to it.
    expect(offers.some((o) => o.kind === "stake")).toBe(false);
  });

  it("gives everything that lies open, and the cards fly", () => {
    const run = dealt();
    const { session } = run;
    const before = taken(run);
    const [first] = session.offers;
    const other = session.loadout
      .upgradeCandidates()
      .filter(skill)
      .find((o) => o.id !== (first as SkillOffer).id)!;
    session.offers = [first, { kind: "stake", joker: 0.2, card: other }];
    session.choose(1);
    expect(session.state).toBe("levelup");
    expect(session.staked).toEqual([first, other]);
    expect(taken(run)).toBe(before);
    session.choose(0);
    expect(session.state).toBe("playing");
    expect(taken(run)).toBe(before + 2);
    expect((session.school as Stakes).hand).toBe(2 * STAKES.throws);
    const i = enemy(run, run.hero.position.x + 4, run.hero.position.z);
    go(run, 0, 0, 1);
    expect(run.swarm.hp[i]).toBeLessThan(1e6);
  });

  it("loses everything to the joker, and is dealt two open cards next", () => {
    const run = dealt();
    const { session } = run;
    const before = taken(run);
    session.offers = [session.offers[0], { kind: "stake", joker: 1, card: null }];
    session.choose(1);
    expect([session.state, taken(run)]).toEqual(["playing", before]);
    expect(session.announcement).toContain("鬼牌");
    session["drafts"].push("upgrade");
    session["openDraft"]();
    expect(session.staked).toHaveLength(STAKES.consoled);
    session.choose(0);
    session["drafts"].push("upgrade");
    session["openDraft"]();
    expect(session.staked).toHaveLength(1);
  });

  it("never lays out a card that could not be taken: with every slot full, only what is owned", () => {
    const run = dealt();
    const { session } = run;
    const { loadout } = session;
    // Four more weapons and as many passives as there are slots for.
    for (let k = 0; k < 40; k++) {
      const news = loadout.upgradeCandidates().filter(skill);
      const next = news.find((o) => o.level === 1);
      if (!next) break;
      loadout.apply(next);
    }
    const owned = new Set([...loadout.weapons.keys(), ...loadout.passives.keys()] as string[]);
    const rng = seededRng(9);
    for (let deal = 0; deal < 20; deal++) {
      let offers = loadout.rollOffers(rng, "upgrade");
      for (let n = 0; n < STAKES.joker.length; n++) {
        const open = offers.filter(skill);
        expect(open.every((o) => owned.has(o.id))).toBe(true);
        const next = loadout
          .upgradeCandidates()
          .filter(skill)
          .find((o) => !open.some((other) => other.id === o.id));
        if (!next) break;
        offers = loadout.raiseStake([...open, next], rng);
      }
    }
  });

  it("is played for upgrades only", () => {
    const run = field("stakes");
    run.session["drafts"].push("recruit");
    run.session["openDraft"]();
    expect(run.session.offers.length).toBeGreaterThan(1);
    expect(run.session.staked).toEqual([]);
  });
});

/** With so many notches, looking down, and a row of six to his right. */
function facing(notches: number) {
  const run = field("draw");
  const rule = run.session.school as DrawnSword;
  go(run, 0, 1, 0.1);
  const { x, z } = run.hero.position;
  for (let k = 0; k < 6; k++) enemy(run, x + 1.5 + k * 0.7, z);
  go(run, 0, 0, 0.05);
  rule.notches = notches;
  return { run, rule };
}

describe("居合 as the bot plays it", () => {
  it("keeps running until it has every notch, turns to where most stand in a row, and lets go", () => {
    const early = facing(DRAW.most - 1);
    expect(drawWay(early.rule, early.run.swarm, early.run.hero.position)).toBeNull();
    const { rule, run } = facing(DRAW.most);
    const [x, z] = drawWay(rule, run.swarm, run.hero.position)!;
    expect(x).toBeGreaterThan(0.9);
    run.session.update(1 / 60, { x, z });
    expect(drawWay(rule, run.swarm, run.hero.position)).toEqual([0, 0]);
  });

  it("finds nothing worth it on an empty field", () => {
    const run = field("draw");
    const rule = run.session.school as DrawnSword;
    rule.notches = DRAW.most;
    expect(drawWay(rule, run.swarm, run.hero.position)).toBeNull();
  });
});

describe("安魂曲", () => {
  it("has whoever sleeps stand still and harm nobody", () => {
    const run = field("requiem");
    const { swarm, hero } = run;
    const i = swarm.spawnAt(hero.position.x + 5, hero.position.z, 1e6);
    go(run, 0, 0, 0.5);
    swarm.lull(i, now(run) + 1.6);
    go(run, 0, 0, 0.8);
    const at = swarm.x[i];
    go(run, 0, 0, 0.7);
    expect(swarm.x[i]).toBeCloseTo(at, 2);
    go(run, 0, 0, 0.6);
    expect(swarm.asleep(i)).toBe(false);
    expect(swarm.x[i]).toBeLessThan(at - 0.3);
  });

  it("wakes them with a blow that hits all the harder, but not with a scratch", () => {
    const run = field("requiem");
    const { swarm } = run;
    const i = enemy(run, 5, 0);
    swarm.lull(i, now(run) + 2);
    swarm.damage(i, 1e6 * REQUIEM.stirs * 0.5, 0, 0);
    expect(swarm.asleep(i)).toBe(true);
    const { [i]: hp } = swarm.hp;
    swarm.damage(i, 1e5, 0, 0);
    expect(hp - swarm.hp[i]).toBeCloseTo(1e5 * REQUIEM.wakes, -1);
    expect(swarm.asleep(i)).toBe(false);
    expect(run.cues.count("dreamBreaks")).toBe(1);
  });
});
