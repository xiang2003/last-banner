import { describe, expect, it } from "vitest";
import { ARMY, SOLDIERS, type SoldierId } from "../content/army";
import { FUSION_IDS, fusionDef } from "../content/fusions";
import type { FallenBanner } from "../content/legacy";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { DamageMeter } from "./DamageMeter";
import { bequest, bestOf, type InheritOffer } from "./inheritance";
import { Loadout, MAX_PASSIVES, MAX_WEAPONS, describeOffer } from "./progression";

const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
const PASSIVE_IDS = Object.keys(PASSIVES) as PassiveId[];
const maxOf = (id: WeaponId) => WEAPONS[id].levels.length;

const BANNER: FallenBanner = {
  hero: "paladin",
  seconds: 522.7,
  weapon: { id: "fireball", level: 5 },
  soldier: { id: "footman", star: 3 },
  passive: { id: "area", level: 4 },
  generation: 1,
};

function fresh(): Loadout {
  const loadout = new Loadout();
  loadout.reset("whirl");
  return loadout;
}

const cards = (loadout: Loadout, patch: Partial<FallenBanner> = {}) =>
  loadout.inheritOffers({ ...BANNER, ...patch });
const card = (loadout: Loadout, what: InheritOffer["what"], patch: Partial<FallenBanner> = {}) =>
  cards(loadout, patch).find((o) => o.what === what);
const kinds = (loadout: Loadout, patch: Partial<FallenBanner> = {}) =>
  cards(loadout, patch).map((o) => o.what);
const stars = (loadout: Loadout) => loadout.roster.list().map((e) => `${e.type}${e.star}`);

describe("the best of a run", () => {
  it("is the weapon that dealt the most, the soldier with the most stars, the highest passive", () => {
    const loadout = fresh();
    const meter = new DamageMeter();
    loadout.weapons.set("fireball", 2).set("whirl", 5);
    loadout.passives.set("area", 1).set("keen", 3);
    loadout.roster.welcome("archer", 1);
    loadout.roster.welcome("footman", 2);
    loadout.roster.welcome("mage", 2);
    meter.hit("weapon", "whirl", 100);
    meter.hit("weapon", "fireball", 900);
    meter.hit("soldier", "archer", 5000);
    meter.hit("soldier", "footman", 10);
    meter.hit("soldier", "mage", 20);
    expect(bestOf(loadout, meter)).toEqual({
      weapon: { id: "fireball", level: 2 },
      // Two of two stars: the one that dealt more.
      soldier: { id: "mage", star: 2 },
      passive: { id: "keen", level: 3 },
    });
  });

  it("counts a fused skill as the weapon it was made of", () => {
    for (const id of FUSION_IDS) {
      const loadout = new Loadout();
      const { weapons, passive } = fusionDef(id).needs;
      const other = WEAPON_IDS.find((w) => !weapons.includes(w))!;
      loadout.reset(other);
      for (const w of weapons) loadout.weapons.set(w, maxOf(w));
      loadout.passives.set(passive, PASSIVES[passive].levels.length);
      loadout.apply({ kind: "fuse", id });
      const meter = new DamageMeter();
      meter.hit("weapon", other, 500);
      meter.hit("weapon", id, 800);
      const { weapon } = bestOf(loadout, meter);
      expect(weapons).toContain(weapon!.id);
      expect(weapon!.level).toBe(maxOf(weapon!.id));
    }
  });

  it("leaves out what the run never had", () => {
    expect(bestOf(fresh(), new DamageMeter())).toEqual({
      weapon: { id: "whirl", level: 1 },
      soldier: null,
      passive: null,
    });
  });
});

describe("what a raised banner offers", () => {
  it("is a weapon, a soldier and a passive, none stronger than their limits", () => {
    const loadout = fresh();
    loadout.roster.welcome("archer", 1);
    expect(cards(loadout)).toMatchObject([
      { what: "weapon", id: "fireball", before: 0, after: 3 },
      { what: "soldier", id: "footman", before: 0, after: 2 },
      { what: "passive", id: "area", before: 0, after: 2 },
    ]);
    for (const offer of cards(loadout)) loadout.apply(offer);
    expect(loadout.weapons.get("fireball")).toBe(3);
    expect(loadout.passives.get("area")).toBe(2);
    expect(stars(loadout)).toEqual(["archer1", "footman2"]);
    // A weapon or a soldier that never got that far comes as it was.
    const weak = { weapon: { id: "chain", level: 1 }, soldier: { id: "footman", star: 1 } } as const;
    expect(cards(fresh(), weak)).toMatchObject([{ after: 1 }, { after: 1 }, {}]);
  });

  it("raises what is there already", () => {
    const loadout = fresh();
    loadout.weapons.set("fireball", 2);
    loadout.passives.set("area", 1);
    loadout.roster.welcome("footman", 1);
    for (const offer of cards(loadout)) loadout.apply(offer);
    expect(loadout.weapons.get("fireball")).toBe(4);
    expect(loadout.passives.get("area")).toBe(3);
    expect(stars(loadout)).toEqual(["footman2"]);
  });

  it("raises the soldier with the most stars that can still rise, and says where a merge takes it", () => {
    const loadout = fresh();
    for (const star of [1, 2, 2]) loadout.roster.welcome("footman", star);
    loadout.roster.welcome("footman", 3);
    const offer = card(loadout, "soldier")!;
    expect(offer).toMatchObject({ before: 2, after: 3 });
    loadout.apply(offer);
    expect(stars(loadout).toSorted()).toEqual(["footman1", "footman2", "footman3", "footman3"]);
    // One of ★1 next to two of ★2: raised, it completes them.
    const merging = fresh();
    for (const star of [2, 2, 1]) merging.roster.welcome("archer", star);
    merging.roster.promote("archer", 2);
    expect(stars(merging).toSorted()).toEqual(["archer1", "archer2", "archer3"]);
  });

  it("never exceeds a last level", () => {
    const loadout = fresh();
    loadout.weapons.set("fireball", maxOf("fireball") - 1);
    const last = PASSIVES.area.levels.length;
    loadout.passives.set("area", last - 1);
    expect(card(loadout, "weapon")!.after).toBe(maxOf("fireball"));
    expect(card(loadout, "passive")!.after).toBe(last);
    expect(card(loadout, "soldier", { generation: 9 })!.after).toBe(ARMY.starMul.length);
  });

  it("leaves out a weapon or a passive at its maximum, or without a free slot", () => {
    const full = fresh();
    for (const id of WEAPON_IDS.filter((w) => w !== "fireball" && w !== "whirl").slice(0, MAX_WEAPONS - 1))
      full.weapons.set(id, 1);
    for (const id of PASSIVE_IDS.filter((p) => p !== "area").slice(0, MAX_PASSIVES)) full.passives.set(id, 1);
    expect([full.weapons.size, full.passives.size]).toEqual([MAX_WEAPONS, MAX_PASSIVES]);
    expect(kinds(full)).toEqual(["soldier"]);
    // The slots matter only to newcomers.
    expect(kinds(full, { weapon: { id: "whirl", level: 1 } })).toEqual(["weapon", "soldier"]);

    const maxed = fresh();
    maxed.weapons.set("fireball", maxOf("fireball"));
    maxed.passives.set("area", PASSIVES.area.levels.length);
    maxed.roster.welcome("footman", ARMY.starMul.length);
    expect(kinds(maxed)).toEqual([]);
  });

  it("leaves out a soldier there is no room for, and what was banished in this run", () => {
    const crowded = fresh();
    const others = (Object.keys(SOLDIERS) as SoldierId[]).filter((id) => id !== "footman");
    for (let k = 0; k < ARMY.maxSoldiers; k++) crowded.roster.welcome(others[k % others.length], 3);
    expect(kinds(crowded)).toEqual(["weapon", "passive"]);

    const banished = fresh();
    for (const key of ["weapon:fireball", "recruit:footman", "passive:area"]) banished.banished.add(key);
    expect(kinds(banished)).toEqual([]);
  });

  it("leaves out a passive of the army while there is none", () => {
    const id = PASSIVE_IDS.find((p) => "army" in PASSIVES[p])!;
    const loadout = fresh();
    expect(kinds(loadout, { passive: { id, level: 2 } })).toEqual(["weapon", "soldier"]);
    loadout.roster.welcome("archer", 1);
    expect(kinds(loadout, { passive: { id, level: 2 } })).toEqual(["weapon", "soldier", "passive"]);
  });

  it("is one level higher from the second generation on", () => {
    const loadout = fresh();
    expect(cards(loadout, { generation: 2 }).map((o) => o.after)).toEqual([4, 3, 3]);
    expect(cards(loadout, { generation: 7 }).map((o) => o.after)).toEqual([4, 3, 3]);
    loadout.weapons.set("fireball", 1);
    loadout.passives.set("area", 1);
    loadout.roster.welcome("footman", 1);
    for (const offer of cards(loadout, { generation: 2 })) loadout.apply(offer);
    expect(loadout.weapons.get("fireball")).toBe(4);
    expect(loadout.passives.get("area")).toBe(4);
    expect(stars(loadout)).toEqual(["footman3"]);
  });
});

describe("in words", () => {
  it("says what it gives and from whom", () => {
    const loadout = fresh();
    const [weapon, soldier, passive] = cards(loadout).map(describeOffer);
    expect(weapon).toMatchObject({ title: "火球投擲", tag: "直接學會 Lv 3" });
    expect(weapon.lines).toEqual([{ name: "已練到 Lv 3", text: "火球數 +1；傷害與爆炸範圍提升" }]);
    expect(soldier.tag).toBe("★2 直接入隊");
    expect(soldier.lines).toHaveLength(1);
    expect(passive).toMatchObject({ tag: "直接學會 Lv 2", text: "每級：武器範圍 +10%" });
    for (const d of [weapon, soldier, passive]) {
      expect(d.note).toBe("聖騎士，倒於 08:42");
      expect(d.text.length).toBeGreaterThan(3);
    }
    loadout.weapons.set("fireball", 1);
    const third = describeOffer(card(loadout, "weapon", { generation: 3 })!);
    expect(third.tag).toBe("Lv 1 → Lv 4");
    expect(third.note).toContain("薪火第 3 代");
  });

  it("tells of the awakening a passive reaches", () => {
    const loadout = fresh();
    loadout.passives.set("area", PASSIVES.area.levels.length - 1);
    const d = describeOffer(card(loadout, "passive")!);
    expect(d.tag).toContain("覺醒");
    expect(d.lines![0].text).toBe(PASSIVES.area.awakening.text);
  });

  it("lists what a banner holds", () => {
    expect(bequest(BANNER)).toEqual([
      { what: "weapon", id: "fireball", name: "火球投擲" },
      { what: "soldier", id: "footman", name: SOLDIERS.footman.name },
      { what: "passive", id: "area", name: PASSIVES.area.name },
    ]);
    expect(bequest({ ...BANNER, soldier: null, passive: null })).toHaveLength(1);
  });
});
