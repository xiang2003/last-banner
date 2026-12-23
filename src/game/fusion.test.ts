import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../content/enemies";
import { FUSION_ICONS } from "../content/fusionIcons";
import { CORE, FUSIONS, FUSION_IDS, fusionDef, type FusionId } from "../content/fusions";
import { HEROES, HERO_IDS } from "../content/heroes";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { CueLog } from "./cues";
import {
  describeFusion,
  fusionHint,
  fusionsPossible,
  FusionWatch,
  readyFusions,
  recipesInReach,
  recipeWeights,
} from "./fusion";
import { describeOffer, Loadout, MAX_WEAPONS } from "./progression";
import { Session } from "./Session";
import { createFused } from "./weapons/fused";

const STILL = { x: 0, z: 0 };
const maxOf = (id: WeaponId) => WEAPONS[id].levels.length;

/** Bring everything recipe `id` needs to its max level. */
function complete(loadout: Loadout, id: FusionId): void {
  const { weapons, passive } = fusionDef(id).needs;
  for (const w of weapons) loadout.apply({ kind: "weapon", id: w, level: maxOf(w) });
  loadout.apply({ kind: "passive", id: passive, level: PASSIVES[passive].levels.length });
}

function loadoutWith(...ids: FusionId[]): Loadout {
  const loadout = new Loadout();
  loadout.reset("whirl");
  for (const id of ids) complete(loadout, id);
  return loadout;
}

function raise(loadout: Loadout, kind: "weapon" | "passive", id: WeaponId | PassiveId, to: number): void {
  loadout.apply({ kind, id, level: to } as Parameters<Loadout["apply"]>[0]);
}

/** The unluckiest roll there is. */
const never = () => 1;

describe("fusion recipes", () => {
  it("name things that exist, each its own set of parts, and say what they do", () => {
    const seen = new Set<string>();
    for (const id of FUSION_IDS) {
      const { needs, name, text } = fusionDef(id);
      for (const w of needs.weapons) expect(WEAPONS[w]).toBeDefined();
      expect(PASSIVES[needs.passive]).toBeDefined();
      seen.add([...needs.weapons].toSorted().join("+") + needs.passive);
      expect(name.length).toBeGreaterThan(1);
      expect(text.length).toBeGreaterThan(15);
    }
    expect(seen.size).toBe(FUSION_IDS.length);
    // Each weapon has one recipe of its own at most (fusionsPossible counts on it).
    const single = FUSION_IDS.map((id) => fusionDef(id).needs.weapons).filter((w) => w.length === 1);
    expect(new Set(single.flat()).size).toBe(single.length);
  });

  it("have an icon: 11 by 11 dots, every colour in its palette", () => {
    for (const id of FUSION_IDS) {
      const { rows, palette } = FUSION_ICONS[id];
      expect([id, rows.length, ...new Set(rows.map((r) => r.length))]).toEqual([id, 11, 11]);
      for (const dot of rows.join("")) expect(dot === "." || dot in palette).toBe(true);
    }
  });

  it("are made of a weapon that fights as the recipe says", () => {
    for (const id of FUSION_IDS) {
      const w = createFused(id);
      expect(w.fusion).toBe(id);
      expect(w.id).toBe(fusionDef(id).needs.weapons[0]);
      expect(w.form).toBeUndefined();
    }
  });
});

describe("a recipe", () => {
  it("is ready once every part is at its max level, evolved or not", () => {
    const loadout = new Loadout();
    loadout.reset("whirl");
    loadout.apply({ kind: "weapon", id: "whirl", level: maxOf("whirl") });
    loadout.apply({ kind: "passive", id: "lifesteal", level: 4 });
    expect(readyFusions(loadout)).toEqual([]);
    loadout.apply({ kind: "passive", id: "lifesteal", level: 5 });
    expect(readyFusions(loadout)).toEqual(["bloodTornado"]);
    loadout.apply({ kind: "evolve", id: "whirl", form: "bladeStorm" });
    expect(readyFusions(loadout)).toEqual(["bloodTornado"]);
  });

  it("replaces its weapon, keeps the passive, and offers the weapon nothing more", () => {
    const loadout = loadoutWith("bloodTornado");
    loadout.apply({ kind: "evolve", id: "whirl", form: "bladeStorm" });
    loadout.apply(loadout.fuseOffers()[0]);
    expect(loadout.fused.get("whirl")).toBe("bloodTornado");
    expect(loadout.evolved.size).toBe(0);
    expect([...loadout.formsTaken]).toEqual(["bladeStorm"]);
    expect(loadout.isAwakened("lifesteal")).toBe(true);
    expect(loadout.evolvable()).toEqual([]);
    expect(loadout.fuseOffers()).toEqual([]);
    expect(loadout.upgradeCandidates().some((o) => o.kind === "weapon" && o.id === "whirl")).toBe(false);
    expect(recipesInReach(loadout).some((r) => r.id === "bloodTornado")).toBe(false);
    loadout.reset("whirl");
    expect(loadout.fused.size + loadout.formsTaken.size).toBe(0);
  });

  it("tells on a card what is still missing, and when the card completes it", () => {
    const loadout = new Loadout();
    loadout.reset("whirl");
    const card = (id: PassiveId, level: number) => fusionHint({ kind: "passive", id, level }, loadout);
    expect(card("lifesteal", 1)?.text).toBe("融合：＋旋風劍斬 Lv.5（現在 1） → 噬血龍捲");
    expect(fusionHint({ kind: "weapon", id: "whirl", level: 2 }, loadout)).toBeNull();
    loadout.apply({ kind: "weapon", id: "whirl", level: 5 });
    expect(card("lifesteal", 4)).toMatchObject({ completes: false });
    expect(card("lifesteal", 4)?.text).toContain("旋風劍斬 已滿級");
    expect(card("lifesteal", 5)).toMatchObject({
      id: "bloodTornado",
      text: "選它就達成融合條件 → 噬血龍捲",
      completes: true,
      others: [{ kind: "weapon", id: "whirl", level: 5, max: 5 }],
    });
  });

  it("says on its card what it uses up and what stays", () => {
    for (const id of FUSION_IDS) {
      const card = describeOffer({ kind: "fuse", id });
      expect(card).toEqual(describeFusion(id));
      for (const w of fusionDef(id).needs.weapons) expect(card.note).toContain(WEAPONS[w].name);
      expect(card.note).toContain(PASSIVES[fusionDef(id).needs.passive].name);
    }
  });
});

describe("融合之核", () => {
  it("falls for certain from the next elite, by luck or patience from the crowd, never one too many", () => {
    const loadout = loadoutWith("bloodTornado");
    const watch = new FusionWatch();
    // Nothing falls before the recipe has been announced.
    expect(watch.drops(loadout, 0, true, never)).toBe(false);
    expect(watch.completed(loadout)).toEqual(["bloodTornado"]);
    expect(watch.completed(loadout)).toEqual([]);
    expect(watch.drops(loadout, 0, true, never)).toBe(true);
    expect(watch.drops(loadout, 1, true, () => 0)).toBe(false);
    expect(watch.drops(loadout, 0, false, () => 0)).toBe(true);
    let kills = 1;
    while (!watch.drops(loadout, 0, false, never)) kills++;
    expect(kills).toBe(CORE.pity);
    loadout.apply({ kind: "fuse", id: "bloodTornado" });
    expect(fusionsPossible(loadout)).toBe(0);
    expect(watch.drops(loadout, 0, true, () => 0)).toBe(false);
  });
});

function makeRun(seed = 5) {
  const { swarm, time } = makeSwarm();
  const cues = new CueLog();
  const hero = makeHero();
  const gems = makeGems();
  const parts = { hero, army: makeArmy(), swarm, gems, time, cues, rng: seededRng(seed) };
  const session = new Session(parts);
  session.restart();
  session.update(1 / 60, STILL);
  return { session, swarm, hero, gems, cues };
}

function play(): number {
  const { session, swarm } = makeRun(9);
  complete(session.loadout, "bloodTornado");
  session.loadout.apply({ kind: "fuse", id: "bloodTornado" });
  for (let t = 0; t < 20; t += 1 / 30) {
    if (session.state === "levelup") session.choose(0);
    else session.update(1 / 30, { x: Math.sin(t), z: Math.cos(t) });
  }
  let sum = session.kills * 1e4;
  for (let i = 0; i < swarm.count; i++) sum += swarm.x[i] * 3 + swarm.z[i] * 7 + swarm.hp[i];
  return sum;
}

/** The commander's recipe one card short, the last card on the table. */
function lastCard() {
  const run = makeRun();
  const { session } = run;
  complete(session.loadout, "bloodTornado");
  session.loadout.passives.set("lifesteal", 4);
  session.state = "levelup";
  session.draft = "upgrade";
  session.offers = [{ kind: "passive", id: "lifesteal", level: 5 }];
  return run;
}

describe("a run", () => {
  it("announces the recipe, drops one core from an elite, and fuses when it is picked up", () => {
    const { session, swarm, hero, gems, cues } = lastCard();
    session.choose(0);
    expect(cues.count("fusionReady")).toBe(1);
    // The awakening is told first, the recipe after it.
    expect(session.announcement).toContain("覺醒");
    for (let t = 0; t < 4; t += 1 / 60) session.update(1 / 60, STILL);
    expect(session.announcement).toContain("融合條件達成：噬血龍捲");
    swarm.damage(swarm.spawnAt(0, 9, 5, ENEMY_INDEX.boneGolem), 99, 0, 0);
    swarm.damage(swarm.spawnAt(3, 9, 5, ENEMY_INDEX.boneGolem), 99, 0, 0);
    expect(session.relics.count).toBe(1);
    expect(session.announcement).toContain("融合之核");
    gems.clear();
    session.chests.clear();
    session.crystals.clear();
    hero.position.set(0, 0, 9);
    for (let t = 0; t < 2 && session.state === "playing"; t += 1 / 60) session.update(1 / 60, STILL);
    expect(session.draft).toBe("fuse");
    expect(session.offers).toEqual([{ kind: "fuse", id: "bloodTornado" }]);
    expect(session.canReroll).toBe(false);
    expect(session.canBanish(0)).toBe(false);
    session.choose(0);
    expect(session.state).toBe("playing");
    expect(session.fusedSkill("whirl")).toBe("bloodTornado");
    expect(cues.count("fuse")).toBe(1);
    // It fights under its own name on the damage meter.
    swarm.spawnAt(hero.position.x + 1, hero.position.z, 1e6);
    for (let t = 0; t < 3; t += 1 / 60) session.update(1 / 60, STILL);
    expect(session.meter.list("weapon").some((r) => r.id === "bloodTornado" && r.damage > 0)).toBe(true);
    session.restart();
    expect(session.fusedSkill("whirl")).toBeUndefined();
    expect(session.relics.count).toBe(0);
    session.update(1 / 60, STILL);
    swarm.damage(swarm.spawnAt(9, 9, 5, ENEMY_INDEX.boneGolem), 99, 0, 0);
    expect(session.relics.count).toBe(0);
  });

  it("turns a core or a soul crystal that comes too late into a chest's upgrades", () => {
    const { session, hero } = makeRun();
    const { loadout } = session;
    complete(loadout, "bloodTornado");
    session.crystals.drop(0, 5, "whirl");
    loadout.apply({ kind: "fuse", id: "bloodTornado" });
    session.relics.drop("fusionCore", 0, 6);
    hero.position.set(0, 0, 5);
    for (let picked = 0; picked < 2; picked++) {
      for (let t = 0; t < 2 && session.state === "playing"; t += 1 / 60) session.update(1 / 60, STILL);
      expect(session.draft).toBe("chest");
      session.choose(0);
    }
  });

  it("plays out the same from the same seed", () => {
    expect(play()).toBe(play());
  });
});

it("leaves room in the bag: a two-weapon fusion frees the second slot", () => {
  for (const id of FUSION_IDS.filter((f) => fusionDef(f).needs.weapons.length > 1)) {
    const loadout = loadoutWith(id);
    const [slot, second] = fusionDef(id).needs.weapons as [WeaponId, WeaponId];
    const before = loadout.weapons.size;
    loadout.apply({ kind: "fuse", id });
    expect(loadout.weapons.size).toBe(before - 1);
    expect(loadout.weapons.has(slot)).toBe(true);
    expect(loadout.weapons.size).toBeLessThan(MAX_WEAPONS);
    // The one used up can be learnt anew, from its first level.
    expect(loadout.upgradeCandidates()).toContainEqual({ kind: "weapon", id: second, level: 1 });
  }
});

it("every hero's own weapon has a one-weapon recipe", () => {
  const single = new Set<string>(
    FUSION_IDS.filter((id) => fusionDef(id).needs.weapons.length === 1).map(
      (id) => FUSIONS[id].needs.weapons[0],
    ),
  );
  const missing = HERO_IDS.filter((h) => !single.has(HEROES[h].weapon));
  expect(missing).toEqual([]);
});

describe("the drafts", () => {
  it("lean on the recipe furthest along, and less on what other weapons would fuse with", () => {
    const loadout = new Loadout();
    loadout.reset("whirl");
    expect([...recipeWeights(loadout).keys()]).toEqual(["weapon:whirl"]);
    raise(loadout, "weapon", "whirl", 3);
    raise(loadout, "weapon", "quake", 2);
    const weights = recipeWeights(loadout);
    expect(weights.get("passive:lifesteal")).toBe(weights.get("weapon:whirl"));
    expect(weights.get("passive:area")).toBeLessThan(weights.get("weapon:whirl")!);
    expect(weights.has("weapon:quake")).toBe(false);
    // Once it is complete, the next recipe takes the lead.
    complete(loadout, "bloodTornado");
    expect(recipeWeights(loadout).get("weapon:quake")).toBe(weights.get("weapon:whirl"));
  });

  it("never push a second weapon on the hero", () => {
    const loadout = new Loadout();
    loadout.reset("fireball");
    raise(loadout, "weapon", "fireball", 5);
    raise(loadout, "passive", "multicast", 3);
    expect(recipeWeights(loadout).size).toBe(0);
  });
});
