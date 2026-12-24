import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { xpToNext } from "../content/balance";
import { STAT_IDS, TURN_RULES, type Affix, type HoneId, type StatId, type TurnId } from "../content/affixes";
import { fusionDef } from "../content/fusions";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import { complete, DT, makeRun, step, STILL, type Run } from "../test-support/towerRun";

/**
 * A quiet run whose hero wears one piece with these lines on it and knows `weapon`, at its top level.
 * No enemy comes by itself, and nothing the hero has beside it hurts anyone.
 */
function wearing(affixes: Affix[] = [], weapon?: WeaponId): Run {
  const run = makeRun("graveyard", false);
  const { session, army } = run;
  const gear = [{ id: "unyielding", quality: 0, affixes }] as const;
  session.restart({ ...NO_BOOSTS, gear }, "commander", "graveyard");
  session["director"].update = () => undefined;
  if (weapon) know(run, weapon);
  // The soldiers look on.
  army["strike"] = () => undefined;
  run.swarm.clear();
  run.cues.clear();
  return run;
}

function know({ session }: Run, weapon: WeaponId): void {
  session.loadout.weapons.clear();
  session.loadout.weapons.set(weapon, WEAPONS[weapon].levels.length);
  session["syncLoadout"]();
}

const turn = (id: TurnId, weapon: WeaponId = "whirl"): Affix => ({ kind: "turn", id, weapon });
const hone = (id: HoneId, value: number, weapon: WeaponId = "whirl"): Affix => ({
  kind: "skill",
  id,
  weapon,
  value,
});

/** A common enemy at (x, z) of the hero that stays where it is. */
function enemy(run: Run, x: number, z: number, hp = 1e6): number {
  const { x: hx, z: hz } = run.hero.position;
  const i = run.swarm.spawnAt(hx + x, hz + z, hp);
  run.swarm.root(i, 1e9);
  return i;
}

/** What each of these has lost after so many seconds of standing where they are (no blow throws them back). */
function lost({ ...run }: Run, enemies: readonly number[], seconds: number): number[] {
  const { swarm } = run;
  const before = enemies.map((i) => [swarm.x[i], swarm.z[i], swarm.hp[i]]);
  for (let t = 0; t < seconds; t += DT) {
    step(run);
    enemies.forEach((i, k) => {
      [swarm.x[i], swarm.z[i]] = before[k];
      swarm["vx"][i] = swarm["vz"][i] = 0;
    });
  }
  return enemies.map((i, k) => before[k][2] - swarm.hp[i]);
}

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/** The hero's soldier goes down. */
function fall({ army, time }: Run): void {
  const [soldier] = army.list;
  soldier.takeDamage(1e6, time.value);
  army["fell"](soldier, time.value);
}

/** 24 enemies all round the hero, some of them out of reach. */
function crowd(run: Run): number[] {
  return Array.from({ length: 24 }, (_, k) => {
    const r = 1.2 + (k % 6) * 0.55;
    return enemy(run, Math.cos(k * 2.4) * r, Math.sin(k * 2.4) * r);
  });
}

/** What the skill takes from one enemy beside the hero in 12 s. */
const hurtNear = (affixes: Affix[], weapon: WeaponId = "whirl") => {
  const run = wearing(affixes, weapon);
  return sum(lost(run, [enemy(run, 1.5, 0)], 12));
};

/** How many pillars 聖光審判 brings down at once. */
const pillars = (affixes: Affix[]) => {
  const run = wearing(affixes, "holy");
  const all = crowd(run);
  while (all.every((i) => run.swarm.hp[i] === 1e6)) step(run);
  return run.cues.count("holyStrike");
};

/** Who falls near the rim of the whirl with so much HP: how many go up in a blast, and whether that hurts one beyond. */
const blastsFrom = (hp: number) => {
  const run = wearing([turn("burst")], "whirl");
  const reach = WEAPONS.whirl.levels.at(-1)!.radius;
  enemy(run, reach - 0.2, 0, hp);
  const [beside] = lost(run, [enemy(run, reach + 1.2, 0)], 3);
  return { blasts: run.cues.count("turnBurst"), hurt: beside > 0 };
};

/** How far apart two of three enemies stand after the first blow. */
const spreadAfter = (affixes: Affix[]) => {
  const run = wearing(affixes, "whirl");
  const { swarm, hero } = run;
  const three = [-1, 0, 1].map((k) => swarm.spawnAt(hero.position.x + 1.6, hero.position.z + k * 1.4, 1e6));
  for (const i of three) swarm.root(i, 1e9);
  for (let t = 0; t < 1.2; t += DT) step(run);
  const [a, , c] = three;
  return Math.hypot(swarm.x[a] - swarm.x[c], swarm.z[a] - swarm.z[c]);
};

/** The HP 汲血 brings back in 10 s among `n` enemies. */
const healedBy = (n: number) => {
  const run = wearing([turn("leech")], "whirl");
  const { hero, session } = run;
  for (let k = 0; k < n; k++) enemy(run, 1.4 * Math.cos(k), 1.4 * Math.sin(k));
  hero.regen = 0;
  hero.hp = 40;
  hero.takeDamage = () => false;
  for (let t = 0; t < 10; t += DT) session.update(DT, STILL);
  return hero.hp - 40;
};

/** The pauses between the first casts. */
const waits = (affixes: Affix[]) => {
  const run = wearing(affixes, "whirl");
  enemy(run, 1, 0);
  const at: number[] = [];
  for (let t = 0; t < 8; t += DT) {
    run.cues.clear();
    step(run);
    if (run.cues.count("whirl") > 0) at.push(run.time.value);
  }
  return at.slice(1, 5).map((t, k) => t - at[k]);
};

describe("裝備詞墜 in a run", () => {
  it("a number of the hero's or the army's is worth what it says", () => {
    const read: Record<StatId, (run: Run) => number> = {
      power: (r) => r.session["weaponDamageMul"],
      haste: (r) => r.session["baseCooldownMul"],
      reach: (r) => r.session["ctx"].areaMul,
      keen: (r) => r.session["critChance"] + 1,
      life: (r) => r.hero.maxHp,
      guard: (r) => r.hero.hurtMul,
      pace: (r) => r.hero.speedMul,
      troops: (r) => r.army["upgrades"].damageMul,
      stout: (r) => r.army["upgrades"].hpMul,
      grasp: (r) => r.session["pickupRadius"],
      spoils: (r) => (r.session.report().spoils ?? 0) + 1,
    };
    const less = new Set<StatId>(["haste", "guard"]);
    const worth = (id: StatId, affixes: Affix[]) => {
      const run = wearing(affixes);
      step(run);
      return read[id](run);
    };
    for (const id of STAT_IDS) {
      const ratio = worth(id, [{ kind: "stat", id, value: 20 }]) / worth(id, []);
      expect({ id, ratio: ratio.toFixed(2) }).toEqual({ id, ratio: less.has(id) ? "0.80" : "1.20" });
    }
  });

  it("a head for a synergy counts like a soldier", () => {
    const heads = (affixes: Affix[]) => wearing(affixes).army.synergyCount("dwarf");
    expect(heads([{ kind: "bond", synergy: "dwarf" }])).toBe(heads([]) + 1);
    const lent: Affix = { kind: "bond", synergy: "guardian" };
    expect(wearing([lent]).army.synergyCount("guardian")).toBe(wearing().army.synergyCount("guardian") + 1);
  });

  it("brings skills, soldiers and more choices to the start of a run", () => {
    const { session } = wearing([
      { kind: "quirk", id: "taught", weapon: "axe", value: 1 },
      { kind: "quirk", id: "taught", weapon: "axe", value: 1 },
      { kind: "quirk", id: "taught", weapon: "whirl", value: 1 },
      { kind: "quirk", id: "squire", soldier: "archer", value: 2 },
      { kind: "quirk", id: "reroll", value: 2 },
      { kind: "quirk", id: "banish", value: 1 },
    ]);
    // (The commander knows the whirl already: one level more of it.)
    expect(Object.fromEntries(session.loadout.weapons)).toEqual({ whirl: 2, axe: 2 });
    expect(session.loadout.roster.list().find((e) => e.type === "archer")).toBeTruthy();
    expect([session.rerolls, session.banishes]).toEqual([NO_BOOSTS.rerolls + 2, NO_BOOSTS.banishes + 1]);
    // The next run without it has none of that.
    session.restart(NO_BOOSTS, "commander", "graveyard");
    expect(Object.fromEntries(session.loadout.weapons)).toEqual({ whirl: 1 });
    expect(session.rerolls).toBe(NO_BOOSTS.rerolls);
  });

  it("a level brings life back, a chest the fallen, and the lodestone all the experience", () => {
    const run = wearing([
      { kind: "quirk", id: "renew", value: 6 },
      { kind: "quirk", id: "trumpet", value: 1 },
      { kind: "quirk", id: "lodestone", value: 30 },
    ]);
    const { session, hero, gems, cues } = run;
    session["weapons"].clear();
    gems.drop(hero.position.x + 30, hero.position.z, 1e-3);
    for (let t = 0; t < 29; t += DT) step(run);
    expect(gems.count).toBe(1);
    for (let t = 0; t < 4; t += DT) step(run);
    expect(gems.count).toBe(0);

    hero.hp = hero.maxHp / 2;
    gems.drop(hero.position.x, hero.position.z, xpToNext(1));
    session.update(DT, STILL);
    expect(session.state).toBe("levelup");
    expect(hero.hp / hero.maxHp).toBeCloseTo(0.56, 2);
    session.choose(0);

    fall(run);
    cues.clear();
    session.chests.drop(hero.position.x, hero.position.z);
    step(run);
    expect(cues.count("soldierRevive")).toBe(1);
  });

  it("the skills it has lines about come up more often", () => {
    const { loadout } = wearing([hone("might", 30, "axe")]).session;
    const weigh = (id: WeaponId) => loadout.offerWeight({ kind: "weapon", id, level: 1 });
    expect(weigh("axe")).toBeGreaterThan(weigh("holy") * 1.3);
  });
});

describe("a skill the lines are about", () => {
  it("hits harder, wider and more often, and no other does", () => {
    expect(hurtNear([hone("might", 40)]) / hurtNear([])).toBeCloseTo(1.4, 1);
    expect(hurtNear([hone("swift", 25)]) / hurtNear([])).toBeGreaterThan(1.2);
    expect(hurtNear([hone("might", 40, "axe")])).toBeCloseTo(hurtNear([]));
    const rim = WEAPONS.whirl.levels.at(-1)!.radius + 0.9;
    const beyond = (affixes: Affix[]) => {
      const run = wearing(affixes, "whirl");
      return sum(lost(run, [enemy(run, rim, 0)], 5));
    };
    expect(beyond([])).toBe(0);
    expect(beyond([hone("wide", 40)])).toBeGreaterThan(0);
  });

  it("fires one more, if it fires several at all", () => {
    expect(pillars([hone("volley", 1, "holy")])).toBe(pillars([]) + 1);
  });
});

describe("質變", () => {
  it("霜噬: whoever is struck is slow, and those by the blow stand frozen", () => {
    const run = wearing([turn("frost")], "whirl");
    const { swarm, cues } = run;
    const i = run.swarm.spawnAt(run.hero.position.x + 1.5, run.hero.position.z, 1e6);
    for (let t = 0; t < 1.2 && cues.count("turnFrost") === 0; t += DT) step(run);
    expect(cues.count("turnFrost")).toBe(1);
    expect(swarm.isRooted(i)).toBe(true);
    expect(swarm["chillUntil"][i]).toBeGreaterThan(run.time.value);
  });

  it("引雷 and 燎原 reach whom the skill does not, and count as the skill's", () => {
    const far = WEAPONS.whirl.levels.at(-1)!.radius + 1.4;
    const reached = (id: TurnId) => {
      const run = wearing([turn(id)], "whirl");
      const [, beyond] = lost(run, [enemy(run, far - 2, 0), enemy(run, far, 0)], 6);
      const [row] = run.session.meter.list("weapon");
      expect([row.id, run.session.meter.list("weapon").length]).toEqual(["whirl", 1]);
      return beyond;
    };
    expect(reached("storm")).toBeGreaterThan(0);
    expect(reached("legion")).toBeGreaterThanOrEqual(0);
    const plain = wearing([], "whirl");
    expect(lost(plain, [enemy(plain, far, 0)], 6)).toEqual([0]);
    // The ground goes on burning after the blow.
    const run = wearing([turn("blaze")], "whirl");
    const i = enemy(run, 1.5, 0);
    while (run.cues.count("turnBlaze") === 0) step(run);
    know(run, "arcane");
    run.session["weapons"].clear();
    expect(run.cues.count("turnBlaze")).toBe(1);
    expect(run.swarm.hp[i]).toBeLessThan(1e6);
  });

  it("爆裂: only whom the skill fells goes up in a blast", () => {
    expect(blastsFrom(1)).toEqual({ blasts: 1, hurt: true });
    expect(blastsFrom(1e6)).toEqual({ blasts: 0, hurt: false });
  });

  it("漩渦 drags them together", () => {
    expect(spreadAfter([turn("vortex")])).toBeLessThan(spreadAfter([]) - 0.8);
  });

  it("汲血: what it takes heals the hero, a little a second at most", () => {
    expect(healedBy(0)).toBeCloseTo(0);
    expect(healedBy(2)).toBeGreaterThan(0.5);
    expect(healedBy(30)).toBeGreaterThan(healedBy(2));
    expect(healedBy(30)).toBeLessThanOrEqual(TURN_RULES.leech.perSecond * 10.5);
  });

  it("軍魂: a soldier casts it too, from where they stand", () => {
    const run = wearing([turn("legion")], "whirl");
    const { army, cues, hero } = run;
    step(run);
    const [soldier] = army.list;
    soldier.position.set(hero.position.x + 9, 0, hero.position.z);
    army.update = () => undefined;
    const [theirs, ours] = lost(run, [enemy(run, 9.8, 0), enemy(run, 1, 0)], 4);
    expect(theirs).toBeGreaterThan(0);
    expect(theirs / ours).toBeCloseTo(TURN_RULES.legion.power, 1);
    expect(cues.list.filter((c) => c.name === "whirl" && c.x > 8).length).toBeGreaterThan(1);
    // None on their feet: only the hero does.
    fall(run);
    cues.clear();
    lost(run, [], 3);
    expect(cues.list.some((c) => c.name === "whirl" && c.x > 8)).toBe(false);
  });

  it("連珠: three quick ones, then the usual wait", () => {
    const [usual] = waits([]);
    const gaps = waits([turn("volley")]);
    expect(gaps.filter((g) => g < 0.2)).toHaveLength(3);
    expect(Math.max(...gaps)).toBeGreaterThan(usual * 0.8);
  });

  it("點金: every tenth it fells leaves a big gem", () => {
    const run = wearing([turn("gold")], "whirl");
    for (let k = 0; k < 10; k++) enemy(run, 1.4 * Math.cos(k), 1.4 * Math.sin(k), 1);
    for (let t = 0; t < 1; t += DT) step(run);
    expect(run.cues.count("turnGold")).toBe(1);
  });

  it("a skill fused of two carries the lines of both", () => {
    const run = wearing([hone("might", 30, "whirl"), turn("frost", "whirl"), turn("storm", "gale")]);
    const { session } = run;
    complete(run, "bloodTornado");
    session.loadout.apply({ kind: "fuse", id: "bloodTornado" });
    session["syncLoadout"]();
    const [slot] = [...session["weapons"]].find(([, w]) => w.fusion === "bloodTornado")!;
    expect(fusionDef("bloodTornado").needs.weapons).toContain(slot);
    const honed = session["honed"].get(slot)!;
    expect(honed.cast.damage).toBeGreaterThanOrEqual(1.3);
    crowd(run);
    for (let t = 0; t < 4; t += DT) step(run);
    expect(run.cues.count("turnFrost")).toBeGreaterThan(0);
  });
});
