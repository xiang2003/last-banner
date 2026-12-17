import { describe, expect, it, vi } from "vitest";
import { ENEMY_INDEX } from "../content/enemies";
import { AWAKEN, LIFESTEAL, PASSIVES, type PassiveId } from "../content/upgrades";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { CueLog } from "./cues";
import { Loadout } from "./progression";
import { Session } from "./Session";

const STILL = { x: 0, z: 0 };

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const hero = makeHero();
  const cues = new CueLog();
  const gems = makeGems();
  const session = new Session({ hero, army: makeArmy(), swarm, gems, time, cues, rng: seededRng(3) });
  return { session, hero, swarm, gems, cues };
}

function take(session: Session, id: PassiveId, level: number): void {
  session.state = "levelup";
  session.offers = [{ kind: "passive", id, level }];
  session.choose(0);
}

/** Play standing still; any level-up the kills bring is waved through with an empty heal. */
function run(session: Session, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (session.state === "levelup") {
      session.offers = [{ kind: "heal", amount: 0 }];
      session.choose(0);
    }
    session.update(1 / 60, STILL);
  }
}

/** The hero's life after `seconds` beside a tough enemy, starting at 60, with 嗜血 at `level`. */
function lifeAfter(level: number, seconds: number, enemies = 1, hp = 1e6): number {
  const { session, hero, swarm } = makeSession();
  if (level > 0) take(session, "lifesteal", level);
  for (let k = 0; k < enemies; k++) {
    const a = (k / enemies) * Math.PI * 2;
    swarm.spawnAt(Math.cos(a) * 1.5, Math.sin(a) * 1.5, hp, ENEMY_INDEX.skeleton);
  }
  hero.hp = 60;
  run(session, seconds);
  return hero.hp;
}

/** What the hero heals (from 60) when `kills` enemies die at once, with 嗜血 at `level`. */
function killAll(level: number, kills: number): number {
  const { session, hero, swarm } = makeSession();
  take(session, "lifesteal", level);
  hero.hp = 60;
  for (let k = 0; k < kills; k++)
    swarm.damage(swarm.spawnAt(40, k * 0.5, 1, ENEMY_INDEX.skeleton), 10, 40, 0);
  return hero.hp - 60;
}

/** Experience from one gem, with 學識 at level `taken` (0: without it). */
function xpFromGem(taken: number): number {
  const { session, gems } = makeSession();
  if (taken > 0) take(session, "learning", taken);
  gems.drop(0, 0, 1);
  run(session, 0.2);
  return session.xp.xp;
}

describe("嗜血", () => {
  it("heals from the hero's weapon damage, never more than its cap per second", () => {
    const without = lifeAfter(0, 2);
    const healed = lifeAfter(PASSIVES.lifesteal.levels.length - 1, 2) - without;
    expect(healed).toBeGreaterThan(0);
    expect(healed).toBeLessThanOrEqual(LIFESTEAL.perSecond * 2 + 0.01);
  });

  it("血祭 (awakened): every 100 kills heal a tenth of the hero's life", () => {
    const max = makeHero().maxHp;
    expect(killAll(PASSIVES.lifesteal.levels.length, AWAKEN.lifesteal.kills - 1)).toBe(0);
    expect(killAll(PASSIVES.lifesteal.levels.length, AWAKEN.lifesteal.kills)).toBeCloseTo(
      max * AWAKEN.lifesteal.healShare,
    );
    expect(killAll(PASSIVES.lifesteal.levels.length - 1, AWAKEN.lifesteal.kills)).toBe(0);
  });
});

describe("學識", () => {
  it("adds experience from every gem", () => {
    expect(xpFromGem(5) / xpFromGem(0)).toBeCloseTo(1 + 0.08 * 5);
  });

  it("博學 (awakened): upgrade drafts show four cards", () => {
    const l = new Loadout();
    l.reset("whirl");
    expect(l.rollOffers(seededRng(1), "upgrade")).toHaveLength(3);
    l.passives.set("learning", PASSIVES.learning.levels.length);
    expect(l.rollOffers(seededRng(1), "upgrade")).toHaveLength(AWAKEN.learning.draftSize);
  });
});

/** The damage the hero's weapons deal in `seconds` to eight tough enemies, with 利刃 at `level`. */
function dealtWithKeen(level: number, seconds: number): { dealt: number; crits: number } {
  const { session, swarm, cues } = makeSession();
  if (level > 0) take(session, "keen", level);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    swarm.spawnAt(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 1e7, ENEMY_INDEX.skeleton);
  }
  run(session, seconds);
  // The hero's weapons only: the commander's starting footman hits too, and never crits.
  let dealt = 0;
  for (const r of session.meter.list("weapon")) dealt += r.damage;
  return { dealt, crits: cues.count("crit") };
}

describe("利刃", () => {
  it("makes some of the hero's hits critical, for more damage overall", () => {
    const plain = dealtWithKeen(0, 40);
    const keen = dealtWithKeen(PASSIVES.keen.levels.length - 1, 40);
    expect(plain.crits).toBe(0);
    expect(keen.crits).toBeGreaterThan(0);
    // 20% at level 4, doubling: about 1.2 times the damage.
    expect(keen.dealt / plain.dealt).toBeGreaterThan(1.08);
    expect(keen.dealt / plain.dealt).toBeLessThan(1.4);
  });

  it("致命一擊 makes critical hits triple instead of double", () => {
    const four = dealtWithKeen(PASSIVES.keen.levels.length - 1, 40);
    const awake = dealtWithKeen(PASSIVES.keen.levels.length, 40);
    // 20% doubling against 25% tripling: about 1.2 against 1.5 times the plain damage.
    expect(awake.dealt).toBeGreaterThan(four.dealt * 1.12);
  });

  it("only the hero's weapons crit: soldiers and other damage never do", () => {
    const { swarm } = makeSwarm({ knockback: 0 });
    const i = swarm.spawnAt(0, 0, 1000, ENEMY_INDEX.skeleton);
    swarm.damage(i, 10, 0, 0);
    expect(swarm.hp[i]).toBe(990);
    swarm.critChance = 1;
    swarm.critMul = AWAKEN.keen.critMul;
    swarm.damage(i, 10, 0, 0);
    expect(swarm.hp[i]).toBe(960);
  });
});

/** What the hero's axe (or, with `whirl`, the starting whirl) dealt in `seconds` with 多重施放 at `level`. */
function dealtWithMulticast(level: number, seconds: number, whirl = false): number {
  const { session, swarm } = makeSession();
  if (!whirl) {
    session.state = "levelup";
    session.offers = [{ kind: "weapon", id: "axe", level: 1 }];
    session.choose(0);
  }
  if (level > 0) take(session, "multicast", level);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    swarm.spawnAt(Math.cos(a) * 3, Math.sin(a) * 3, 1e7, ENEMY_INDEX.skeleton);
  }
  run(session, seconds);
  return session.meter.list("weapon").find((r) => r.id === (whirl ? "whirl" : "axe"))?.damage ?? 0;
}

describe("多重施放", () => {
  it("raises a multi-shot weapon's damage by 5% a level", () => {
    expect(dealtWithMulticast(1, 12) / dealtWithMulticast(0, 12)).toBeCloseTo(1.05, 2);
  });

  it("adds a shot at Lv 3, and another once awakened (齊射)", () => {
    const one = dealtWithMulticast(2, 12) / 1.1;
    const three = dealtWithMulticast(3, 12) / 1.15;
    const awake = dealtWithMulticast(PASSIVES.multicast.levels.length, 12) / 1.25;
    // One axe a throw at the start; two, then three.
    expect(three / one).toBeGreaterThan(1.5);
    expect(awake / three).toBeGreaterThan(1.25);
    expect(PASSIVES.multicast.levels[2].extraShots + AWAKEN.multicast.extraShots).toBe(2);
  });

  it("leaves the other weapons alone", () => {
    expect(dealtWithMulticast(PASSIVES.multicast.levels.length, 8, true)).toBe(
      dealtWithMulticast(0, 8, true),
    );
  });
});

describe("衝鋒號角", () => {
  it("speeds up the soldiers' attacks by 8% a level", () => {
    const { session } = makeSession();
    const setUpgrades = vi.spyOn(session.army, "setUpgrades");
    take(session, "warhorn", 2);
    expect(setUpgrades.mock.lastCall?.[0].attackSpeedMul).toBeCloseTo(1.16);
    expect(setUpgrades.mock.lastCall?.[0].horn).toBe(false);
  });

  it("衝鋒號 sounds the horn at once and every 20 seconds, speeding the soldiers up for 5", () => {
    const { session, cues } = makeSession();
    take(session, "warhorn", PASSIVES.warhorn.levels.length);
    run(session, 1);
    expect(cues.count("warhorn")).toBe(1);
    expect(session.army.hornSounding).toBe(true);
    run(session, AWAKEN.warhorn.duration);
    expect(session.army.hornSounding).toBe(false);
    run(session, AWAKEN.warhorn.every - AWAKEN.warhorn.duration);
    expect(cues.count("warhorn")).toBe(2);
  });

  it("is not blown with nobody to hear it", () => {
    const { session, cues } = makeSession();
    session.restart(undefined, "paladin");
    take(session, "warhorn", PASSIVES.warhorn.levels.length);
    run(session, 2);
    expect(cues.count("warhorn")).toBe(0);
  });
});
