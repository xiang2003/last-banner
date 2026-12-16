import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { xpToNext } from "../content/balance";
import { HEROES, type HeroId } from "../content/heroes";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { draftKindAt } from "./progression";
import { Session } from "./Session";

const STILL = { x: 0, z: 0 };
const BANNER = HEROES.banner.banner;

function makeSession(hero: HeroId) {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const gems = makeGems();
  const session = new Session({ hero: makeHero(), army: makeArmy(), swarm, gems, time, rng: seededRng(3) });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  return { session, swarm, gems };
}

function play(session: Session, seconds: number): void {
  for (let t = 0; t < seconds && session.state === "playing"; t += 1 / 60) session.update(1 / 60, STILL);
}

/** The kinds of card the level-up to Lv 2 offers `hero`. */
function levelTwoCards(hero: HeroId): string[] {
  const { session, gems } = makeSession(hero);
  gems.drop(0, 0, xpToNext(1));
  play(session, 1);
  expect(session.state).toBe("levelup");
  return [...new Set(session.offers.map((o) => o.kind))];
}

/** Damage 冰霜新星 (level 1) deals a rooted dummy in 3 s, led by `hero`. */
function frostDamage(hero: HeroId): number {
  const { session, swarm } = makeSession(hero);
  if (hero !== "banner") {
    session.state = "levelup";
    session.offers = [{ kind: "weapon", id: "frost", level: 1 }];
    session.choose(0);
  }
  const i = swarm.spawn(0, 0, 1e6);
  place(swarm, i, 3, 0);
  swarm.root(i, 1e9);
  play(session, 3);
  return session.meter.list("weapon").find((r) => r.id === "frost")!.damage;
}

describe("recruit rhythm", () => {
  it("drafts soldiers every third level by default, or every `every` levels", () => {
    const levels = [1, 2, 3, 4, 5, 6];
    expect(levels.map((l) => draftKindAt(l))).toEqual([
      "upgrade",
      "upgrade",
      "recruit",
      "upgrade",
      "upgrade",
      "recruit",
    ]);
    expect(levels.map((l) => draftKindAt(l, 2))).toEqual([
      "upgrade",
      "recruit",
      "upgrade",
      "recruit",
      "upgrade",
      "recruit",
    ]);
  });
});

describe("掌旗官", () => {
  it("starts the run with one ★1 footman; a hero without one starts alone", () => {
    const banner = makeSession("banner").session;
    expect(banner.loadout.roster.list().map((e) => [e.type, e.star])).toEqual([["footman", 1]]);
    expect(makeSession("paladin").session.loadout.roster.size).toBe(0);
  });

  it("recruits at Lv 2, where the commander gets weapons and passives", () => {
    expect(levelTwoCards("banner")).toEqual(["recruit"]);
    expect(levelTwoCards("commander")).not.toContain("recruit");
  });

  it("gives its soldiers more damage", () => {
    const banner = makeSession("banner").session;
    const commander = makeSession("commander").session;
    commander.state = "levelup";
    commander.offers = [{ kind: "recruit", id: "footman", star: 1, isNew: true }];
    commander.choose(0);
    expect(banner.army.list[0].damage / commander.army.list[0].damage).toBeCloseTo(BANNER.soldierDamageMul);
  });

  it("hits softer with its own weapons", () => {
    expect(frostDamage("banner") / frostDamage("commander")).toBeCloseTo(BANNER.weaponDamageMul, 2);
  });

  it("a new run with another hero drops the banner's soldiers and aura", () => {
    const { session } = makeSession("banner");
    session.restart(NO_BOOSTS, "paladin", "graveyard", false);
    expect(session.loadout.roster.size).toBe(0);
    expect(session.army.heroBanner).toBeNull();
  });
});
