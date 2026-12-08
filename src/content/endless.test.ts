import { describe, expect, it } from "vitest";
import { ENEMIES } from "../content/enemies";
import { seededRng } from "../util/rng";
import { Director, type DirectorSink } from "../game/Director";
import { Loadout, curseOffers, describeOffer } from "../game/progression";
import { enemyHpAt } from "./balance";
import {
  CORRUPTION,
  CURSE_IDS,
  ENDLESS,
  ENDLESS_BOOSTS,
  NO_CURSES,
  curseEffects,
  endlessHurtMul,
  endlessPlan,
} from "./endless";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "./upgrades";
import { STAGES } from "./stages";

function events(seconds: number, endless: boolean) {
  const d = new Director(STAGES.graveyard, seededRng(5));
  d.reset(STAGES.graveyard, endless ? endlessPlan("graveyard", ["graveyard", "abyss"]) : null);
  const log: { enemy: string; count: number; at: number; announce: string }[] = [];
  const sink: DirectorSink = {
    spawn: () => {},
    event: (ev) => log.push({ enemy: ev.enemy, count: ev.count, at: ev.at, announce: ev.announce }),
  };
  for (let t = 0; t <= seconds; t += 0.25) d.update(0.25, t, 350, sink);
  return { log, director: d };
}

describe("endless mode", () => {
  it("the plan rotates the stage's later waves and elites, and the bosses of every stage won", () => {
    const plan = endlessPlan("graveyard", []);
    expect(plan.waves.length).toBeGreaterThan(1);
    expect(plan.waves.every((w) => w.rateMul >= 1 && w.from >= 360 && w.from <= 540)).toBe(true);
    expect(plan.elites).toEqual(["boneGolem", "necromancer"]);
    expect(plan.bosses).toEqual(["deathKnight", "lichKing"]);
    expect(endlessPlan("graveyard", ["graveyard", "abyss"]).bosses).toEqual([
      "deathKnight",
      "lichKing",
      "abyssExecutioner",
      "ashDuke",
    ]);
  });

  it("a normal run's timeline ends with the final boss; an endless one goes on", () => {
    expect(events(1500, false).log.at(-1)!.enemy).toBe("lichKing");
    const { log } = events(1500, true);
    const after = log.filter((e) => e.at > STAGES.graveyard.bossAt);
    // An elite group every minute from 11:00 …
    const elites = after.filter((e) => !("boss" in ENEMIES[e.enemy as keyof typeof ENEMIES]));
    expect(elites.map((e) => e.at).slice(0, 3)).toEqual([660, 720, 780]);
    expect(elites.find((e) => e.at === 1260)!.count).toBe(2);
    // … a boss at 15:00, two at 20:00 and 25:00, rotating through the pool.
    const bosses = after.filter((e) => "boss" in ENEMIES[e.enemy as keyof typeof ENEMIES]);
    expect(bosses.map((e) => [e.at, e.enemy])).toEqual([
      [900, "deathKnight"],
      [1200, "lichKing"],
      [1200, "abyssExecutioner"],
      [1500, "ashDuke"],
      [1500, "deathKnight"],
    ]);
    // A pair is announced once.
    expect(bosses.filter((e) => e.at === 1200).map((e) => e.announce !== "")).toEqual([true, false]);
  });

  it("blows on the hero grow by 10% a minute past ten minutes", () => {
    expect(endlessHurtMul(0)).toBe(1);
    expect(endlessHurtMul(ENDLESS.hurtFrom)).toBe(1);
    expect(endlessHurtMul(ENDLESS.hurtFrom + 60)).toBeCloseTo(1.1);
    expect(endlessHurtMul(1200)).toBeCloseTo(1.1 ** 10);
  });

  it("counts down to the next rotating boss", () => {
    const { director } = events(ENDLESS.bossFrom + 1, true);
    expect(director.nextBossAt).toBe(ENDLESS.bossFrom + ENDLESS.bossEvery);
  });
});

/** A loadout with six max-level weapons and six max-level passives: nothing left to upgrade. */
function maxedLoadout(endless: boolean): Loadout {
  const l = new Loadout();
  l.reset("whirl");
  l.endless = endless;
  const weapons = (Object.keys(WEAPONS) as WeaponId[]).filter((id) => !("exclusive" in WEAPONS[id]));
  for (const id of weapons.slice(0, 6)) l.weapons.set(id, WEAPONS[id].levels.length);
  const passives = (Object.keys(PASSIVES) as PassiveId[]).filter((id) => !("army" in PASSIVES[id]));
  for (const id of passives.slice(0, 6)) l.passives.set(id, PASSIVES[id].levels.length);
  return l;
}

describe("endless boosts", () => {
  it("fill the draft once everything is maxed, only in endless mode", () => {
    const rng = seededRng(3);
    expect(maxedLoadout(false).rollOffers(rng, "upgrade")).toEqual([{ kind: "heal", amount: 30 }]);
    const offers = maxedLoadout(true).rollOffers(rng, "upgrade");
    expect(offers).toHaveLength(3);
    expect(offers.every((o) => o.kind === "endless")).toBe(true);
    // No army: the soldiers' boosts stay out.
    expect(offers.some((o) => o.kind === "endless" && ENDLESS_BOOSTS[o.id].army)).toBe(false);
  });

  it("top up a short draft and stack without end", () => {
    const l = maxedLoadout(true);
    l.weapons.set("whirl", 1);
    const offers = l.rollOffers(seededRng(1), "upgrade");
    expect(offers.filter((o) => o.kind === "weapon")).toHaveLength(1);
    expect(offers.filter((o) => o.kind === "endless")).toHaveLength(2);

    const before = l.passiveStats();
    for (let k = 1; k <= 3; k++) l.apply({ kind: "endless", id: "might", stacks: k });
    l.apply({ kind: "endless", id: "vitality", stacks: 1 });
    expect(l.boostCount).toBe(4);
    const after = l.passiveStats();
    expect(after.damageMul).toBeCloseTo(before.damageMul * 1.05 ** 3);
    expect(after.maxHpBonus).toBe(before.maxHpBonus + 12);
    expect(describeOffer({ kind: "endless", id: "might", stacks: 4 })).toMatchObject({
      tag: "無盡強化 ×4",
      endless: true,
    });
    l.reset("whirl");
    expect(l.boostCount).toBe(0);
  });
});

describe("corruption", () => {
  it("curses add up: multipliers multiply, the boss gap is replaced", () => {
    expect(curseEffects([])).toEqual(NO_CURSES);
    expect(curseEffects(["frenzy", "horde", "hunt"])).toEqual({
      ...NO_CURSES,
      speedMul: 1.12,
      rateMul: 1.25,
      bossEvery: 240,
    });
  });

  it("a draft offers three curses not taken yet, then a refuse card; none once all are taken", () => {
    const offers = curseOffers([], seededRng(3));
    expect(offers).toHaveLength(CORRUPTION.choices + 1);
    expect(offers.at(-1)).toEqual({ kind: "refuse" });
    const ids = offers.flatMap((o) => (o.kind === "curse" ? [o.id] : []));
    expect(new Set(ids).size).toBe(CORRUPTION.choices);

    const taken = CURSE_IDS.slice(0, -2);
    const late = curseOffers(taken, seededRng(3));
    expect(late).toHaveLength(3);
    expect(late.some((o) => o.kind === "curse" && taken.includes(o.id))).toBe(false);
    expect(curseOffers(CURSE_IDS, seededRng(3))).toEqual([]);

    expect(describeOffer({ kind: "curse", id: "wither" })).toMatchObject({
      curse: true,
      tag: "腐化・功勳 +25%",
    });
  });

  it("curses reach the director: bigger elite groups, sooner bosses, tougher enemies", () => {
    const d = new Director(STAGES.graveyard, seededRng(5));
    d.reset(STAGES.graveyard, endlessPlan("graveyard", ["graveyard", "abyss"]));
    d.curse = curseEffects(["legion", "hunt", "tough"]);
    const log: { enemy: string; count: number; at: number; hp: number }[] = [];
    const sink: DirectorSink = {
      spawn: () => {},
      event: (ev, hp) => log.push({ enemy: ev.enemy, count: ev.count, at: ev.at, hp }),
    };
    for (let t = 0; t <= 1400; t += 0.25) d.update(0.25, t, 350, sink);
    const after = log.filter((e) => e.at > STAGES.graveyard.bossAt);
    const golem = after.find((e) => e.at === 660)!;
    expect(golem).toMatchObject({ enemy: "boneGolem", count: 2 });
    expect(golem.hp).toBeCloseTo(enemyHpAt(660) * STAGES.graveyard.hpMul * 1.2 * ENEMIES.boneGolem.hpMul);
    const bosses = after.filter((e) => "boss" in ENEMIES[e.enemy as keyof typeof ENEMIES]);
    expect(bosses.map((e) => e.at)).toEqual([900, 1140, 1380, 1380]);
    d.reset();
    expect(d.curse).toBe(NO_CURSES);
  });
});
