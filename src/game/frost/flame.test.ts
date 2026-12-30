import { describe, expect, it } from "vitest";
import { FROST_SECRET } from "../../content/lands/frost/land";
import { FROST_FIELD } from "../../content/lands/frost/terrain";
import { BOON } from "../../content/secrets";
import { snow } from "../../test-support/frostRun";
import { DT } from "../../test-support/towerRun";
import { toFire } from "../Bot";
import type { Puzzle, Spot } from "../../content/secrets";

const { from, home, flame } = FROST_SECRET.puzzle as Extract<Puzzle, { kind: "carry" }>;
const { warm, kindle, burns } = FROST_FIELD.fires;
type Snow = ReturnType<typeof snow>;

/** The nearest brazier to (x, z), and how far it is. */
function brazier({ frost }: Snow, [x, z]: Spot) {
  const all: { x: number; z: number; d: number }[] = [];
  frost.fires.forEachFire(x, z, 40, (fx, fz) => all.push({ x: fx, z: fz, d: Math.hypot(fx - x, fz - z) }));
  return all.toSorted((a, b) => a.d - b.d)[0];
}

/** A run whose hero has just taken up the flame. */
function carrying() {
  const run = snow();
  run.stand(...from, 0.1);
  return run;
}

describe("千年不滅火", () => {
  it("burns far out, beside no brazier and on no ice, and its altar stands by the start", () => {
    const run = snow();
    expect(Math.hypot(...from)).toBeGreaterThan(30);
    expect(Math.hypot(...home)).toBeLessThan(10);
    for (const spot of [from, home]) {
      expect(brazier(run, spot).d).toBeGreaterThan(4);
      const banks: number[] = [];
      run.frost.ice.forEachLake(...spot, 20, (x, z, r) =>
        banks.push(Math.hypot(x - spot[0], z - spot[1]) - r),
      );
      expect(Math.min(...banks)).toBeGreaterThan(1.5);
    }
  });

  it("calls a blizzard when it is taken, and lights every brazier on the way at once", () => {
    const run = carrying();
    const { secrets, frost, stand, cues } = run;
    expect(secrets.torch).toBe(true);
    expect(cues.count("secretKey")).toBe(1);
    expect(frost.blizzard.phase).toBe("coming");
    const { x, z } = brazier(run, from);
    stand(x + 1, z, DT * 2);
    expect(frost.fires.warms(x, z)).toBe(true);
  });

  it("goes out after too long in the cold, and burns again where it was", () => {
    const { secrets, blow, stand, cues, session } = carrying();
    blow();
    // (Away from every brazier: the start is.)
    stand(0, 0, flame! * 0.8);
    expect(secrets.hasKey).toBe(true);
    expect(secrets.glow).toBeLessThan(0.3);
    stand(0, 0, flame! * 0.3);
    expect(secrets.hasKey).toBe(false);
    expect(cues.count("secretFail")).toBe(1);
    expect([secrets.keyOnGround, secrets.keyX, secrets.keyZ]).toEqual([true, ...from]);
    stand(...home, 0.2);
    expect(session.boons).toEqual([]);
  });

  it("grows strong again by a fire", () => {
    const run = carrying();
    const { secrets, blow, stand } = run;
    const { x, z } = brazier(run, from);
    blow();
    stand(0, 0, flame! * 0.6);
    const weak = secrets.glow;
    stand(x + 1, z, 1.5);
    expect(secrets.glow).toBeGreaterThan(weak + 0.4);
    stand(x + 1, z, 2);
    expect(secrets.glow).toBe(1);
  });

  it("makes the hero a fire once it is on its altar, and only once", () => {
    const { session, secrets, frost, hero, blow, stand, enemy, swarm, cues } = carrying();
    stand(...home, 0.1);
    expect(secrets.solved).toBe(true);
    expect(session.boons).toEqual(["undyingEmber"]);
    stand(...from, 0.2);
    stand(...home, 0.2);
    expect(session.boons).toEqual(["undyingEmber"]);
    expect(cues.count("secretSolve")).toBe(1);
    // No blizzard bites them any more…
    blow();
    hero.hp = hero.maxHp;
    session.loadout.weapons.clear();
    stand(0, 0, 0.1);
    expect([frost.cold, frost.slow, frost.refuge]).toEqual([false, 1, null]);
    // …and whoever comes near burns.
    const near = enemy(1.5, 0);
    const far = enemy(-BOON.undyingEmber.radius - 3, 0);
    const hpOf = (uid: number) => swarm.hp[swarm.indexOf(uid)];
    stand(0, 0, BOON.undyingEmber.every + 0.1);
    expect(hpOf(near)).toBeLessThan(1000 - BOON.undyingEmber.damage * 0.9);
    expect(hpOf(far)).toBeGreaterThan(1000 - BOON.undyingEmber.damage);
    expect(cues.count("emberBurn")).toBeGreaterThan(0);
  });
});

describe("the way out of a blizzard", () => {
  it("is pointed out while the wind rises, until the hero stands by a fire", () => {
    const run = snow();
    const { frost, stand } = run;
    stand(0, 0, 0.1);
    expect(frost.refuge).toBeNull();
    frost.blizzard.call();
    stand(0, 0, 0.1);
    const { x, z } = brazier(run, [0, 0]);
    expect(frost.refuge).toMatchObject({ x, z, burns: false });
    stand(x + 1, z, kindle + 0.1);
    expect(frost.refuge).toBeNull();
  });

  it("leads to a fire that burns rather than to a nearer one to be lit, but not to one about to go out", () => {
    const { frost, stand } = snow();
    const { fires } = frost;
    const all: Spot[] = [];
    fires.forEachFire(0, 0, 30, (x, z) => all.push([x, z]));
    const [lit] = all;
    stand(lit[0] + 1, lit[1], kindle + 0.1);
    // A little nearer to another one, which is cold.
    const [other] = all
      .slice(1)
      .toSorted(
        (a, b) => Math.hypot(a[0] - lit[0], a[1] - lit[1]) - Math.hypot(b[0] - lit[0], b[1] - lit[1]),
      );
    const at: Spot = [
      (lit[0] + other[0]) / 2 + (other[0] - lit[0]) * 0.05,
      (lit[1] + other[1]) / 2 + (other[1] - lit[1]) * 0.05,
    ];
    expect(fires.haven(...at, 40, 3)).toMatchObject({ x: lit[0], z: lit[1], burns: true });
    // (Only the fires' clock: nobody has to live through that.)
    fires.update(burns - 2, 900, 900, false);
    expect(fires.haven(...lit, 40, 3)).not.toMatchObject({ x: lit[0], z: lit[1] });
  });

  it("is the way the bot takes, and it stays by the fire while the storm lasts", () => {
    const run = snow();
    const { frost, stand, blow, session } = run;
    stand(0, 0, 0.1);
    expect(toFire(session)).toBeNull();
    const { x, z } = brazier(run, [0, 0]);
    frost.blizzard.call();
    stand(0, 0, 0.1);
    expect(toFire(session)).toEqual([x, z]);
    stand(x + 1, z, kindle + 0.1);
    blow();
    stand(x + 1, z, 0.1);
    expect(toFire(session)).toEqual([0, 0]);
    stand(x + warm - 0.5, z, 0.1);
    expect(toFire(session)![0]).toBeLessThan(0);
  });
});
