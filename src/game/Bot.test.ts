import { expect, it } from "vitest";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { Bot } from "./Bot";
import { Session } from "./Session";

it("stands still in the very middle of an ultimate's safe circle when nowhere else is safer", () => {
  const { swarm, time } = makeGameSwarm(seededRng(1));
  const hero = makeHero();
  const gems = makeGems(10);
  const session = new Session({ hero, army: makeArmy(1), swarm, gems, time, rng: seededRng(2) });
  const { x, z } = hero.position;
  const safe = { safe: [x, z], safeRadius: 1.5 };
  session.hazards.strike(0, 1, 0, { shape: "storm", x, z, radius: 30, ...safe, ultimate: true });
  // Another strike comes down on the safe circle as well.
  session.hazards.strike(0, 1, 0, { shape: "circle", x, z, radius: 30 });
  const move = { x: 1, z: 0 };
  new Bot(1).steer(session, swarm, gems, move);
  // The way to where it stands is no way at all (it used to be 0 / 0).
  expect(move).toEqual({ x: 0, z: 0 });
});
