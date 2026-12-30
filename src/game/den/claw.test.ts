import { describe, expect, it } from "vitest";
import { CLAW, DOLL_IDS, dollDef, STOCK, TIERS } from "../../content/claw";
import { Claw, stockOf, type ClawNews } from "./claw";
import { plain, playClaw } from "./clawBot";

const full = (seed: number) => new Claw(seed, stockOf(seed, DOLL_IDS));

/** Lets the claw down over a spot, and hears all that comes of it. */
function grabAt(claw: Claw, x: number, z: number): ClawNews[] {
  const news: ClawNews[] = [];
  claw.start();
  for (let t = 0; claw.busy && t < 40; t += 0.02) {
    if (claw.phase === "aim") {
      const [dx, dz] = [x - claw.x, z - claw.z];
      claw.steer(dx * 4, dz * 4);
      if (Math.hypot(dx, dz) < 0.02 && Math.abs(claw.tiltX) + Math.abs(claw.tiltZ) < 0.02) claw.drop();
    }
    claw.update(0.02);
    news.push(...claw.news.splice(0));
  }
  return news;
}

describe("夾娃娃機", () => {
  it("holds a heap of dolls that lies still, all of it inside the case", () => {
    for (const seed of [1, 2, 3]) {
      const claw = full(seed);
      expect(claw.dolls).toHaveLength(CLAW.holds);
      const before = claw.dolls.map(({ x, y, z }) => [x, y, z]);
      claw.update(0.5);
      claw.dolls.forEach(({ x, y, z }, k) => {
        expect(Math.abs(x)).toBeLessThan(CLAW.wide);
        expect(Math.abs(z)).toBeLessThan(CLAW.deep);
        expect(y).toBeGreaterThan(0);
        expect(Math.hypot(x - before[k][0], y - before[k][1], z - before[k][2])).toBeLessThan(0.05);
      });
    }
  });

  it("goes the same way with the same seed, whatever the frames are", () => {
    const [a, b] = [full(5), full(5)];
    for (const [claw, dt] of [
      [a, 1 / 144],
      [b, 0.05],
    ] as const) {
      claw.start();
      claw.drop();
      for (let t = 0; t < 20; t += dt) claw.update(dt);
    }
    expect(a.dolls.map(({ x }) => x)).toEqual(b.dolls.map(({ x }) => x));
    expect(a.won.map(({ id }) => id)).toEqual(b.won.map(({ id }) => id));
  });

  it("comes down by itself when the time is up", () => {
    const claw = full(4);
    claw.start();
    for (let t = 0; t < CLAW.aims - 0.2; t += 0.02) claw.update(0.02);
    expect(claw.phase).toBe("aim");
    for (let t = 0; t < 0.5; t += 0.02) claw.update(0.02);
    expect(claw.phase).toBe("down");
    expect(claw.news.some(({ kind }) => kind === "down")).toBe(true);
  });

  it("brings nothing home from where nobody lies", () => {
    const claw = full(6);
    claw.dolls.length = 0;
    const news = grabAt(claw, 0.8, 0.4).map(({ kind }) => kind);
    expect(news).toContain("empty");
    expect(news).not.toContain("grab");
    expect(claw.won).toHaveLength(0);
  });

  it("gives whoever aims well something every other time or so, and tells of all of it", () => {
    let [won, told] = [0, 0];
    for (const seed of [11, 12, 13]) {
      const claw = full(seed);
      for (let k = 0; k < 7; k++) {
        const { x, z } = plain(claw);
        told += grabAt(claw, x, z).filter(({ kind }) => kind === "won").length;
        won += claw.won.length;
        // (Whoever is won is no longer in the case.)
        expect(claw.won.some((doll) => claw.dolls.includes(doll))).toBe(false);
      }
    }
    expect(told).toBe(won);
    expect(won).toBeGreaterThan(5);
    expect(won).toBeLessThan(21);
  });

  it("fills itself up again before there is nobody left to go for", () => {
    const claw = full(8);
    claw.dolls.splice(CLAW.least - 1);
    const news = grabAt(claw, 1.2, -0.6);
    expect(news.some(({ kind }) => kind === "rain")).toBe(true);
    expect(claw.dolls.length).toBeGreaterThanOrEqual(CLAW.least);
  });

  it("plays a round out at once when one leaves", () => {
    const claw = full(9);
    claw.start();
    claw.finish();
    expect(claw.busy).toBe(false);
  });

  it("has a few kinds of every tier each day, others the next, and only of those one may have", () => {
    const [today, tomorrow] = [stockOf(1, DOLL_IDS), stockOf(2, DOLL_IDS)];
    expect(stockOf(1, DOLL_IDS)).toEqual(today);
    expect(tomorrow).not.toEqual(today);
    for (const tier of [0, 1, 2, 3] as const)
      expect(today.filter((id) => dollDef(id).tier === tier)).toHaveLength(STOCK[tier].kinds);
    const heroes = DOLL_IDS.filter((id) => dollDef(id).tier === 2);
    expect(stockOf(1, heroes).every((id) => heroes.includes(id))).toBe(true);
    // (With heroes alone it is a full case all the same.)
    expect(new Claw(3, stockOf(1, heroes)).dolls).toHaveLength(CLAW.holds);
  });

  it("counts a bot's rounds as they were", () => {
    const { tries, won, paid, got } = playClaw(full(10), 3, 0.05, 4);
    expect(tries).toBe(4);
    expect(got.reduce((a, b) => a + b)).toBe(won);
    expect(got.reduce((sum, n, tier) => sum + n * TIERS[tier as 0].pays, 0)).toBeCloseTo(paid);
  });
});
