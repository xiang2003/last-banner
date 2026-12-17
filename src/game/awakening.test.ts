import { describe, expect, it } from "vitest";
import { BALANCE } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import { AWAKEN, PASSIVES, type PassiveId } from "../content/upgrades";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { CueLog } from "./cues";
import { Loadout, describeOffer } from "./progression";
import { Session } from "./Session";
import { WhirlSlash } from "./weapons/WhirlSlash";
import { nextCooldown, type CombatContext } from "./weapons/Weapon";

const STILL = { x: 0, z: 0 };
const EAST = { x: 1, z: 0 };

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const cues = new CueLog();
  const gems = makeGems();
  const session = new Session({
    hero,
    army: makeArmy(),
    swarm,
    gems,
    time,
    cues,
    rng: seededRng(3),
  });
  return { session, hero, swarm, gems, cues };
}

/** Where a skeleton next to the hero ends up after the first whirl, with 擴散 at `level`. */
function pushedTo(level: number): number {
  const { session, swarm } = makeSession();
  take(session, "area", level);
  const i = swarm.spawnAt(1.6, 0, 1e6, ENEMY_INDEX.skeleton);
  for (let t = 0; t < 0.7; t += 1 / 60) session.update(1 / 60, STILL);
  return swarm.x[i];
}

/** Play standing still; any level-up the crowd's gems bring is waved through with an empty heal. */
function run(session: Session, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (session.state === "levelup") {
      session.offers = [{ kind: "heal", amount: 0 }];
      session.choose(0);
    }
    session.update(1 / 60, STILL);
  }
}

/** Take a passive's card on an open draft, as a level-up would offer it. */
function take(session: Session, id: PassiveId, level: number): void {
  session.state = "levelup";
  session.offers = [{ kind: "passive", id, level }];
  session.choose(0);
}

describe("passive awakenings", () => {
  it("a passive awakens at its max level, and its last card says so", () => {
    const loadout = new Loadout();
    loadout.reset("whirl");
    loadout.apply({ kind: "passive", id: "swift", level: 4 });
    loadout.apply({ kind: "passive", id: "magnet", level: 3 });
    expect(loadout.isAwakened("swift")).toBe(false);
    expect(loadout.awakened()).toEqual(["magnet"]);

    const last = describeOffer({ kind: "passive", id: "swift", level: PASSIVES.swift.levels.length });
    expect(last.awaken).toBe(true);
    expect(last.note).toContain(PASSIVES.swift.awakening.name);
    expect(describeOffer({ kind: "passive", id: "swift", level: 4 }).awaken).toBeUndefined();
  });

  it("taking the last level announces the awakening", () => {
    const { session, cues } = makeSession();
    take(session, "vigor", 4);
    expect(cues.count("awaken")).toBe(0);
    take(session, "vigor", 5);
    expect(cues.count("awaken")).toBe(1);
    expect(session.announcement).toBe(`覺醒：${PASSIVES.vigor.awakening.name}`);
    expect(session.awakened()).toEqual(["vigor"]);
    expect(session.hero.rally).toEqual(AWAKEN.vigor);
  });

  it("疾風步: after moving a while the next blow is dodged, then it needs time again", () => {
    const hero = makeHero();
    hero.dodge = AWAKEN.swift;
    hero.update(AWAKEN.swift.moveFor - 0.1, EAST, 0);
    expect(hero.dodgeReady(0)).toBe(false);
    hero.update(0.2, EAST, 0);
    expect(hero.dodgeReady(0)).toBe(true);
    expect(hero.takeDamage(30, 1)).toBe(false);
    expect(hero.hp).toBe(hero.maxHp);
    // Still moving, but on cooldown: the next blow (after the brief invulnerability) lands.
    hero.update(AWAKEN.swift.moveFor + 0.1, EAST, 2);
    expect(hero.dodgeReady(2)).toBe(false);
    expect(hero.takeDamage(30, 2)).toBe(true);

    const still = makeHero();
    still.dodge = AWAKEN.swift;
    still.cues = new CueLog();
    still.update(5, STILL, 0);
    expect(still.takeDamage(30, 0)).toBe(true);
  });

  it("疾風步's dodge says which way the hero runs, for the afterimages behind", () => {
    const hero = makeHero();
    const cues = new CueLog();
    hero.cues = cues;
    hero.dodge = AWAKEN.swift;
    // Long enough for the turn toward the run to settle.
    hero.update(AWAKEN.swift.moveFor + 2, { x: 0, z: 1 }, 0);
    hero.takeDamage(30, 1);
    const dodge = cues.list.find((c) => c.name === "heroDodge")!;
    expect(dodge.value).toBeCloseTo(Math.PI / 2, 2);
  });

  it("不屈: the first killing blow leaves the hero standing, invulnerable for a moment; the next one kills", () => {
    const hero = makeHero();
    hero.rally = AWAKEN.vigor;
    hero.hp = 5;
    hero.ignite(3, 0);
    hero.takeDamage(50, 0);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBe(Math.round(hero.maxHp * AWAKEN.vigor.hpShare));
    expect(hero.burnStacks).toBe(0);
    expect(hero.takeDamage(500, AWAKEN.vigor.invulnerable - 0.1)).toBe(false);
    hero.takeDamage(500, AWAKEN.vigor.invulnerable + 0.1);
    expect(hero.alive).toBe(false);
  });

  it("不屈 also catches a boss's fire", () => {
    const hero = makeHero();
    hero.rally = AWAKEN.vigor;
    hero.hp = 2;
    hero.ignite(BALANCE.burn.maxStacks, 0, true);
    hero.updateBurn(1);
    expect(hero.alive).toBe(true);
    expect(hero.burnStacks).toBe(0);
  });

  it("荊棘: an awakened 鐵甲 caps burning, and a blow from a body strikes back at the crowd", () => {
    const { session, hero, swarm, cues } = makeSession();
    take(session, "armor", 5);
    hero.ignite(5, 0);
    expect(hero.burnStacks).toBe(AWAKEN.armor.maxBurnStacks);
    hero.extinguish();

    const i = swarm.spawnAt(0.8, 0, 1000, ENEMY_INDEX.skeleton);
    swarm.root(i, 1e9);
    for (let t = 0; t < 0.3; t += 1 / 60) session.update(1 / 60, STILL);
    expect(cues.count("thorns")).toBeGreaterThan(0);
    expect(swarm.hp[i]).toBeLessThanOrEqual(1000 - AWAKEN.armor.damage);
  });

  it("生命湧泉: regen past full HP fills a shield up to its cap, never lowering a bigger one", () => {
    const hero = makeHero();
    hero.regen = 2;
    hero.overflowShield = AWAKEN.regen.maxShield;
    const cues = new CueLog();
    hero.cues = cues;
    hero.hp = hero.maxHp - 1;
    hero.update(1, STILL, 0);
    expect(hero.hp).toBe(hero.maxHp);
    expect(hero.shield).toBeCloseTo(1);
    expect(cues.count("wellspring")).toBe(0);
    hero.update(100, STILL, 1);
    expect(hero.shield).toBe(AWAKEN.regen.maxShield);
    // Shown once, when the shield fills, not every frame it stays full.
    hero.update(1, STILL, 2);
    expect(cues.count("wellspring")).toBe(1);

    hero.addShield(50);
    hero.update(1, STILL, 101);
    expect(hero.shield).toBe(50);

    const plain = makeHero();
    plain.regen = 2;
    plain.update(10, STILL, 0);
    expect(plain.shield).toBe(0);
  });

  it("連發: a weapon sometimes skips its cooldown and goes off again at once", () => {
    const { swarm } = makeSwarm();
    const cues = new CueLog();
    const ctx: CombatContext = { swarm, cues, heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 0.5 };
    expect(nextCooldown(ctx, 2)).toBe(1);
    ctx.echoChance = 1;
    expect(nextCooldown(ctx, 2)).toBeLessThan(0.2);
    expect(cues.count("echo")).toBe(1);

    // Over a few seconds an echoing whirl swings far more often.
    const swings = (echo: number) => {
      const log = new CueLog();
      const whirl = new WhirlSlash();
      const c: CombatContext = { swarm, cues: log, heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 1 };
      c.echoChance = echo;
      c.rng = seededRng(1);
      for (let t = 0; t < 30; t += 1 / 60) whirl.update(1 / 60, c);
      return log.count("whirl");
    };
    // Half the swings echo: about twice as many over the same time.
    expect(swings(0.5)).toBeGreaterThan(swings(0) * 1.6);
  });

  it("餘波: the hero's weapons knock the crowd back twice as far", () => {
    expect(pushedTo(5)).toBeGreaterThan(pushedTo(4) + 0.3);
  });

  it("引力場: on awakening and then every so often, every gem on the field comes to the hero", () => {
    // Gems worth almost nothing, so collecting them never stops the run for a level-up.
    const { session, gems, cues } = makeSession();
    gems.drop(25, 0, 0.01);
    take(session, "magnet", 2);
    run(session, 4);
    expect(gems.count).toBe(1);

    take(session, "magnet", 3);
    run(session, 4);
    expect(gems.count).toBe(0);
    expect(cues.count("gravity")).toBe(1);

    // The next pull comes on the timer (the crowd's own gems fall near the hero meanwhile).
    gems.drop(25, 0, 0.01);
    const far = () => [...gems.x.subarray(0, gems.count)].some((x) => x > 20);
    run(session, AWAKEN.magnet.every - 6);
    expect(cues.count("gravity")).toBe(1);
    expect(far()).toBe(true);
    run(session, 6);
    expect(cues.count("gravity")).toBe(2);
    expect(far()).toBe(false);
  });

  it("引力場 also brings the soul crystals that evolve skills, but leaves chests where they lie", () => {
    const { session, gems } = makeSession();
    gems.drop(25, 0, 0.01);
    session.chests.drop(0, 30);
    session.crystals.drop(0, -30, "whirl");
    take(session, "magnet", 3);
    run(session, 3);
    expect(session.crystals.count).toBe(0);
    expect(session.chests.count).toBe(1);
  });
});
