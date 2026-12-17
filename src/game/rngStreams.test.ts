import { describe, expect, it } from "vitest";
import { xpToNext } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { deriveSeed, seededRng } from "../util/rng";
import type { MoveVector } from "./Input";
import { Session } from "./Session";

const STILL: MoveVector = { x: 0, z: 0 };

function makeSession(seed: number) {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const gems = makeGems();
  const session = new Session({
    hero: makeHero(),
    army: makeArmy(),
    swarm,
    gems,
    time,
    rng: seededRng(seed),
  });
  return { session, swarm, gems };
}

/** The cards of the next `n` level-ups, taking the first card each time. */
function drafts(session: Session, gems: ReturnType<typeof makeGems>, n: number): string[][] {
  const seen: string[][] = [];
  for (let level = 1; level <= n; level++) {
    gems.drop(0.5, 0, xpToNext(level));
    session.update(1 / 60, STILL);
    seen.push(session.offers.map((o) => JSON.stringify(o)));
    session.choose(0);
  }
  return seen;
}

describe("random streams", () => {
  it("derives the same seed for the same base and tag, and different ones otherwise", () => {
    expect(deriveSeed(7, "draft 0")).toBe(deriveSeed(7, "draft 0"));
    expect(deriveSeed(7, "draft 0")).not.toBe(deriveSeed(7, "draft 1"));
    expect(deriveSeed(7, "draft 0")).not.toBe(deriveSeed(8, "draft 0"));
  });

  it("the same seed drafts the same cards, however much else of the run drew at random", () => {
    const plain = makeSession(5);
    const busy = makeSession(5);
    // A busier run: enemies spawn (spots and speeds are random) and die (soul crystals roll).
    for (let k = 0; k < 30; k++) busy.swarm.spawnAt(20 + k, 20, 1, ENEMY_INDEX.skeleton);
    for (let i = 0; i < 30; i++) busy.swarm.damage(i, 10, 0, 0);
    for (let k = 0; k < 40; k++) busy.session.update(1 / 60, STILL);
    expect(drafts(busy.session, busy.gems, 4)).toEqual(drafts(plain.session, plain.gems, 4));
  });

  it("different seeds draft differently, and so does the next run of the same session", () => {
    const a = makeSession(5);
    const b = makeSession(6);
    const first = drafts(a.session, a.gems, 4);
    expect(drafts(b.session, b.gems, 4)).not.toEqual(first);
    a.session.restart();
    expect(drafts(a.session, a.gems, 4)).not.toEqual(first);
  });
});
