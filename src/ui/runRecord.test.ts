import { expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { Session } from "../game/Session";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { modeName, riftText, runRecord } from "./runRecord";

const DEVICE = { version: "0.16.0", width: 375, height: 812, touch: true };

it("tells how a visit to another world went", () => {
  expect(riftText({ id: "lilliput", score: 168, stars: 2 })).toBe("異界・小人國 ★★☆　踩扁 168");
});

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  return new Session({
    hero: makeHero(),
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    rng: seededRng(3),
  });
}

it("names a run by all that set it apart: endless mode, a banner rank, or both", () => {
  const session = makeSession();
  const named = (endless: boolean, rank: number) => {
    session.restart(NO_BOOSTS, "commander", "graveyard", endless, { rank, daily: null });
    return modeName(session);
  };
  expect(named(false, 0)).toBe("");
  expect(named(true, 0)).toBe("無盡");
  expect(named(false, 3)).toBe("戰旗三階");
  expect(named(true, 3)).toBe("無盡・戰旗三階");
});

it("writes a run down with its result, build, damage shares and screen", () => {
  const session = makeSession();
  session.update(1 / 60, { x: 0, z: 0 });
  session.meter.clear();
  session.meter.hit("weapon", "whirl", 750);
  session.meter.hit("soldier", "footman", 250);
  session.retreat();
  const lines = runRecord(session, null, DEVICE).split("\n");
  expect(lines[0]).toBe("《殘旗》0.16.0　撤退");
  expect(lines[1]).toBe("領主指揮官・亡者墓園");
  expect(lines.some((l) => l.startsWith("武器："))).toBe(true);
  expect(lines.some((l) => l.startsWith("軍隊：步兵★"))).toBe(true);
  // Most damage first.
  const table = lines.slice(lines.indexOf("傷害：") + 1);
  expect(table[0]).toContain("750（75%）");
  expect(table[1]).toContain("步兵　250（25%）");
  expect(lines.at(-1)).toBe("觸控 375×812");
});
