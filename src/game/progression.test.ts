import { describe, expect, it } from "vitest";
import { ARMY, BASE_FACTIONS, SOLDIERS, STAR_TRAITS, type SoldierId } from "../content/army";
import { openedFactions, openedSoldiers, openedWeapons } from "../content/armory";
import { xpToNext } from "../content/balance";
import { STAGE_IDS, STORY_STAGES } from "../content/stages";
import { PASSIVES, WEAPONS } from "../content/upgrades";
import { seededRng } from "../util/rng";
import {
  Experience,
  Loadout,
  OWNED_OFFER_WEIGHT,
  OWNED_UPGRADE_WEIGHT,
  describeOffer,
  draftKindAt,
  offerKey,
} from "./progression";

describe("Experience", () => {
  it("needs more XP for each level", () => {
    for (let l = 1; l < 20; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
  });

  it("levels up and carries the remainder", () => {
    const xp = new Experience();
    expect(xp.add(xpToNext(1) - 1)).toBe(0);
    expect(xp.add(3)).toBe(1);
    expect(xp.level).toBe(2);
    expect(xp.xp).toBe(2);
  });

  it("can gain several levels from one big pickup", () => {
    const xp = new Experience();
    expect(xp.add(xpToNext(1) + xpToNext(2) + xpToNext(3))).toBe(3);
    expect(xp.level).toBe(4);
    expect(xp.xp).toBe(0);
  });
});

describe("Loadout", () => {
  it("starts with only the starting weapon", () => {
    const l = new Loadout();
    l.reset("whirl");
    expect([...l.weapons]).toEqual([["whirl", 1]]);
    expect(l.passives.size).toBe(0);
  });

  it("offers three distinct upgrades for the next level of each item, and no soldiers", () => {
    const l = new Loadout();
    l.reset("whirl");
    const offers = l.rollOffers(seededRng(1), "upgrade");
    expect(offers).toHaveLength(3);
    expect(offers.every((o) => o.kind === "weapon" || o.kind === "passive")).toBe(true);
    const keys = offers.map((o) => (o.kind === "weapon" || o.kind === "passive" ? `${o.kind}:${o.id}` : ""));
    expect(new Set(keys).size).toBe(3);
    // The owned whirl offers its next level; anything new starts at level 1.
    const levels = offers.map((o) => (o.kind === "weapon" || o.kind === "passive" ? o.level : 0));
    const expected = offers.map((o) => (o.kind === "weapon" && o.id === "whirl" ? 2 : 1));
    expect(levels).toEqual(expected);
  });

  it("a recruit draft offers soldiers only, including a merge when one is possible", () => {
    const l = new Loadout();
    l.reset("whirl");
    const first = l.rollOffers(seededRng(1), "recruit");
    expect(first).toHaveLength(Math.min(ARMY.recruitDraftSize, Object.keys(SOLDIERS).length));
    expect(first.every((o) => o.kind === "recruit" && o.isNew)).toBe(true);

    l.roster.recruit("archer");
    l.roster.recruit("archer");
    for (let seed = 0; seed < 20; seed++) {
      const draft = l.rollOffers(seededRng(seed), "recruit");
      expect(draft).toContainEqual({ kind: "recruit", id: "archer", star: 2, isNew: false });
    }
  });

  it("never offers a banished card, and a reset forgets the banishes", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.banished.add("weapon:fireball");
    l.banished.add("passive:vigor");
    l.banished.add("recruit:archer");
    expect(l.upgradeCandidates().map(offerKey)).not.toContain("weapon:fireball");
    expect(l.upgradeCandidates().map(offerKey)).not.toContain("passive:vigor");
    expect(l.recruitCandidates().map(offerKey)).not.toContain("recruit:archer");
    l.reset("whirl");
    expect(l.banished.size).toBe(0);
  });

  it("offers a faction's soldiers only once it has joined", () => {
    const l = new Loadout();
    l.reset("whirl");
    const demons = (Object.keys(SOLDIERS) as SoldierId[]).filter((id) => SOLDIERS[id].faction === "demon");
    expect(demons).toHaveLength(4);
    const offered = () => l.recruitCandidates().map(offerKey);
    for (const id of demons) expect(offered()).not.toContain(`recruit:${id}`);
    l.factions = new Set([...BASE_FACTIONS, "demon"]);
    for (const id of demons) expect(offered()).toContain(`recruit:${id}`);
  });

  it("offers a soldier of an open faction that a stage opens only once that stage is won", () => {
    const l = new Loadout();
    l.reset("whirl");
    const offered = () => l.recruitCandidates().map(offerKey);
    expect(offered()).toContain("recruit:footman");
    expect(offered()).not.toContain("recruit:halberdier");
    l.soldiers = new Set(["halberdier"]);
    expect(offered()).toContain("recruit:halberdier");
    expect(offered()).not.toContain("recruit:crossbowman");
  });

  it("a larger recruit draft shows more soldiers", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.recruitDraftSize = ARMY.recruitDraftSize + 1;
    expect(l.rollOffers(seededRng(2), "recruit")).toHaveLength(ARMY.recruitDraftSize + 1);
  });

  it("never offers an item past its max level, and heals when all is maxed", () => {
    const l = new Loadout();
    l.reset("whirl");
    for (const id of Object.keys(WEAPONS) as (keyof typeof WEAPONS)[])
      l.weapons.set(id, WEAPONS[id].levels.length);
    for (const id of Object.keys(PASSIVES) as (keyof typeof PASSIVES)[])
      l.passives.set(id, PASSIVES[id].levels.length);
    // A full army of ★3 soldiers (27 recruits of a type make three ★3): nobody can join.
    for (const id of Object.keys(SOLDIERS) as SoldierId[]) for (let k = 0; k < 27; k++) l.roster.recruit(id);
    expect(l.roster.size).toBe(ARMY.maxSoldiers);
    expect(l.upgradeCandidates()).toEqual([]);
    expect(l.recruitCandidates()).toEqual([]);
    const heal = [{ kind: "heal", amount: 30 }];
    expect(l.rollOffers(seededRng(2), "upgrade")).toEqual(heal);
    // A recruit draft with nobody to recruit falls back to the upgrade draft.
    expect(l.rollOffers(seededRng(2), "recruit")).toEqual(heal);
  });

  it("offers army upgrades only once there are soldiers", () => {
    const l = new Loadout();
    l.reset("whirl");
    const armyCards = () =>
      l.upgradeCandidates().filter((o) => o.kind === "passive" && "army" in PASSIVES[o.id]).length;
    expect(armyCards()).toBe(0);
    l.roster.recruit("footman");
    expect(armyCards()).toBe(4);
  });

  it("makes every third level a recruit draft", () => {
    expect([2, 3, 4, 5, 6, 9, 10].map((l) => draftKindAt(l))).toEqual([
      "upgrade",
      "recruit",
      "upgrade",
      "upgrade",
      "recruit",
      "recruit",
      "upgrade",
    ]);
  });

  it("combines passives", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.apply({ kind: "passive", id: "swift", level: 2 });
    l.apply({ kind: "passive", id: "vigor", level: 1 });
    const s = l.passiveStats();
    expect(s.moveSpeedMul).toBeCloseTo(1.2);
    expect(s.maxHpBonus).toBe(20);
    expect(s.pickupRadiusMul).toBe(1);
    l.apply({ kind: "passive", id: "haste", level: 2 });
    l.apply({ kind: "passive", id: "armor", level: 3 });
    const t = l.passiveStats();
    expect(t.cooldownMul).toBeCloseTo(0.84);
    expect(t.armor).toBe(3);
    expect(t.areaMul).toBe(1);
  });

  it("describes new items and level-ups differently", () => {
    expect(describeOffer({ kind: "weapon", id: "fireball", level: 1 }).tag).toBe("新武器");
    expect(describeOffer({ kind: "weapon", id: "fireball", level: 2 }).tag).toBe("Lv 2");
  });

  it("says what a soldier's stars bring on its recruit cards", () => {
    const [two, three] = STAR_TRAITS.footman;
    const fresh = describeOffer({ kind: "recruit", id: "footman", star: 1, isNew: true });
    expect(fresh.note).toContain(two.name);
    expect(fresh.note).toContain(three.name);
    const merge = describeOffer({ kind: "recruit", id: "footman", star: 3, isNew: false });
    expect(merge.tag).toBe("合成 ★3");
    expect(merge.note).toContain(three.text);
  });
});

/** How often (0–1) a draft of `kind` holds a card `match` accepts, over many seeds. */
function rate(l: Loadout, kind: "upgrade" | "recruit", match: (id: string) => boolean): number {
  let hits = 0;
  const runs = 4000;
  for (let seed = 1; seed <= runs; seed++) {
    if (l.rollOffers(seededRng(seed), kind).some((o) => "id" in o && match(o.id))) hits++;
  }
  return hits / runs;
}

describe("drafts favour what was already taken", () => {
  it("weighs a held weapon's or passive's next level above a new card", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.passives.set("swift", 1);
    expect(l.offerWeight({ kind: "weapon", id: "whirl", level: 2 })).toBe(OWNED_UPGRADE_WEIGHT);
    expect(l.offerWeight({ kind: "passive", id: "swift", level: 2 })).toBe(OWNED_UPGRADE_WEIGHT);
    expect(l.offerWeight({ kind: "passive", id: "armor", level: 1 })).toBe(1);
    // A held card turns up clearly more often than a new one of the same draft, but not always.
    const held = rate(l, "upgrade", (id) => id === "whirl");
    const fresh = rate(l, "upgrade", (id) => id === "armor");
    expect(held).toBeGreaterThan(fresh * 1.1);
    expect(held).toBeLessThan(0.6);
  });

  it("weighs a soldier already in the army above a new one", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.roster.recruit("footman");
    expect(
      l.offerWeight({ kind: "recruit", id: "footman", star: 1, factionCount: 0, classCount: 0 } as never),
    ).toBe(OWNED_OFFER_WEIGHT);
    const held = rate(l, "recruit", (id) => id === "footman");
    const fresh = rate(l, "recruit", (id) => id === "archer");
    expect(held).toBeGreaterThan(fresh * 1.1);
  });

  it("offers a soldier of the army as often, however many kinds there are to draw from", () => {
    const [few, all] = [STORY_STAGES, STAGE_IDS].map((cleared) => {
      const l = new Loadout();
      l.reset("whirl");
      l.factions = new Set([...BASE_FACTIONS, ...openedFactions(cleared)]);
      l.soldiers = new Set(openedSoldiers(cleared));
      l.roster.recruit("footman");
      return { l, kinds: l.recruitCandidates().length, held: rate(l, "recruit", (id) => id === "footman") };
    });
    expect(all.kinds).toBeGreaterThan(few.kinds + 6);
    expect(Math.abs(all.held - few.held)).toBeLessThan(0.03);
  });

  it("offers a weapon a stage opens only once that stage is won, and then no less of what is held", () => {
    const [before, after] = [STORY_STAGES, STAGE_IDS].map((cleared) => {
      const l = new Loadout();
      l.reset("whirl");
      l.passives.set("swift", 1);
      l.opened = new Set(openedWeapons(cleared));
      const share = (id: string) => rate(l, "upgrade", (other) => other === id);
      return {
        cards: l.upgradeCandidates().length,
        held: [share("whirl"), share("swift")],
        fresh: share("axe"),
        late: [share("fireworks"), share("brush")],
      };
    });
    expect(before.late).toEqual([0, 0]);
    expect(after.cards).toBe(before.cards + 2);
    // What the hero is building comes as often as it did; the new ones share with the other new cards.
    for (const k of [0, 1]) expect(Math.abs(after.held[k] - before.held[k])).toBeLessThan(0.03);
    for (const late of after.late) expect(Math.abs(late - after.fresh)).toBeLessThan(0.03);
  });

  it("raises a weapon a stage opens that the hero has got some other way", () => {
    const l = new Loadout();
    l.reset("brush");
    expect(l.upgradeCandidates()).toContainEqual({ kind: "weapon", id: "brush", level: 2 });
    expect(l.upgradeCandidates().some((o) => o.kind === "weapon" && o.id === "fireworks")).toBe(false);
  });
});
