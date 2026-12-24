import { describe, expect, it } from "vitest";
import { HERO_IDS, HEROES } from "../content/heroes";
import { GAMBLE, PASSIVES, WEAPONS } from "../content/upgrades";
import { makeRun, STILL } from "../test-support/towerRun";
import { seededRng } from "../util/rng";
import { NO_BOOSTS } from "../content/armory";
import { describeOffer, gambleResult, Loadout, type Offer } from "./progression";

type Gamble = Extract<Offer, { kind: "gamble" }>;

function gambler(): Loadout {
  const loadout = new Loadout();
  loadout.reset("dice");
  loadout.gambles = true;
  return loadout;
}

const under = (offers: Offer[]) => offers.find((o): o is Gamble => o.kind === "gamble")!;

describe("蓋牌", () => {
  it("is one card more for the gambler, and changes nobody else's draft", () => {
    const plain = new Loadout();
    plain.reset("dice");
    const open = plain.rollOffers(seededRng(3), "upgrade");
    const offers = gambler().rollOffers(seededRng(3), "upgrade");
    expect(offers.slice(0, -1)).toEqual(open);
    expect(offers.at(-1)!.kind).toBe("gamble");
    expect(HERO_IDS.filter((id) => (HEROES[id] as { gambles?: true }).gambles)).toEqual(["gambler"]);
  });

  it("raises a skill that does not show by what the die says, never past its last level", () => {
    const rng = seededRng(11);
    const seen = new Set<number>();
    for (let k = 0; k < 600; k++) {
      const loadout = gambler();
      loadout.weapons.set("fireball", 1 + (k % 5));
      loadout.passives.set("swift", 1 + (k % 5));
      const offers = loadout.rollOffers(rng, "upgrade");
      const { pips, prize } = under(offers);
      seen.add(pips);
      const levels = GAMBLE.levels[pips - 1];
      expect(prize === null).toBe(levels === 0);
      if (!prize) continue;
      const had =
        (prize.kind === "weapon" ? loadout.weapons.get(prize.id) : loadout.passives.get(prize.id)) ?? 0;
      const top = (prize.kind === "weapon" ? WEAPONS[prize.id] : PASSIVES[prize.id]).levels.length;
      expect(prize.level).toBe(Math.min(top, had + levels));
      expect(offers.some((o) => o.kind === prize.kind && o.id === prize.id)).toBe(false);
    }
    expect(seen.size).toBe(6);
  });

  it("makes up for an empty card with the next one", () => {
    const loadout = gambler();
    const rng = seededRng(5);
    loadout.apply({ kind: "gamble", pips: 1, prize: null });
    const next = Array.from({ length: 80 }, () => under(loadout.rollOffers(rng, "upgrade")).pips);
    expect(Math.min(...next)).toBe(GAMBLE.consolation);
    loadout.apply({ kind: "gamble", pips: 4, prize: { kind: "weapon", id: "dice", level: 3 } });
    expect(loadout.weapons.get("dice")).toBe(3);
    const later = Array.from({ length: 80 }, () => under(loadout.rollOffers(rng, "upgrade")).pips);
    expect(Math.min(...later)).toBe(1);
  });

  it("keeps quiet about what is under it until it is taken", () => {
    const card: Gamble = { kind: "gamble", pips: 6, prize: { kind: "weapon", id: "fireball", level: 3 } };
    const { title, text } = describeOffer(card);
    expect(title + text).not.toContain(WEAPONS.fireball.name);
    expect(gambleResult(card)).toContain(WEAPONS.fireball.name);
    expect(gambleResult({ kind: "gamble", pips: 1, prize: null })).toContain("落空");
  });

  it("is taken like any other card", () => {
    const { session, cues } = makeRun("graveyard", false);
    session.restart(NO_BOOSTS, "gambler", "graveyard", false);
    const given: [number | undefined, number][] = [];
    let taken = 0;
    for (let k = 0; k < 40000 && taken < 4; k++) {
      session.update(1 / 30, STILL);
      session.hero.hp = session.hero.maxHp;
      while (session.state === "levelup") {
        const at = session.offers.findIndex((o) => o.kind === "gamble");
        const card = session.offers[Math.max(at, 0)];
        session.choose(Math.max(at, 0));
        if (card.kind !== "gamble") continue;
        taken++;
        const { prize } = card;
        if (!prize) continue;
        const { weapons, passives } = session.loadout;
        given.push([prize.kind === "weapon" ? weapons.get(prize.id) : passives.get(prize.id), prize.level]);
      }
    }
    expect(taken).toBe(4);
    expect(given.length).toBeGreaterThan(0);
    expect(given.filter(([has, promised]) => has !== promised)).toEqual([]);
    expect(cues.count("gamble")).toBe(4);
  });
});
