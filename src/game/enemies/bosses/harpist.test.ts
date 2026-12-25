import { describe, expect, it } from "vitest";
import { STRINGS } from "../../../content/lands/forest/strings";
import { bossBench } from "../../../test-support/bossBench";
import type { WindHarpistBrain } from "./harpist";

const bench = (hp?: number) => bossBench<WindHarpistBrain>("windHarpist", { hp });
/** What a string reaches of the hero, to either side. */
const REACH = STRINGS.width + 0.5;

describe("風琴師", () => {
  it("lays five strings side by side, and they sound one after the other", () => {
    const b = bench();
    expect(b.until(() => b.hazards.list.length > 0)).toBe(true);
    const strings = [...b.hazards.list].toSorted((p, q) => p.at - q.at);
    expect(strings).toHaveLength(STRINGS.count);
    const { born, dirX, dirZ } = strings[0];
    for (const [k, h] of strings.entries()) {
      expect(h.at - born).toBeCloseTo(STRINGS.warn + k * STRINGS.beat);
      expect([h.dirX, h.dirZ]).toEqual([dirX, dirZ]);
    }
    const across = strings.map((h) => h.x * -dirZ + h.z * dirX);
    for (let k = 1; k < across.length; k++)
      expect(Math.abs(across[k] - across[k - 1])).toBeCloseTo(STRINGS.apart);
    // Nobody can simply stand between two of them.
    expect(STRINGS.apart).toBeLessThan(2 * REACH);
    expect(b.until(() => b.cues.count("harpString") === STRINGS.count, 6)).toBe(true);
  });

  it("strikes who stands still, and not who steps over the string that has just sounded", () => {
    const still = bench();
    still.until(() => still.hazards.list.length > 0);
    let struck = 0;
    for (let t = 0; t < 4; t += still.dt) {
      still.step();
      struck += still.lost();
    }
    expect(struck).toBeGreaterThan(0);

    const b = bench();
    b.until(() => b.hazards.list.length > 0);
    const [first] = b.hazards.list.toSorted((p, q) => p.at - q.at);
    const { at, dirX, dirZ } = first;
    // Towards the string that sounds first.
    const side = Math.sign((first.x - b.hero.position.x) * -dirZ + (first.z - b.hero.position.z) * dirX);
    const off = () => (b.hero.position.x * -dirZ + b.hero.position.z * dirX) * side;
    let hurt = 0;
    for (let t = 0; t < 4; t += b.dt) {
      // Up to the edge of the second string, and over it as soon as it has sounded.
      const to = b.time.value > at + STRINGS.beat ? STRINGS.apart : STRINGS.apart - REACH - 0.1;
      const pace = off() < to ? 4.3 * side : 0;
      b.step(-dirZ * pace, dirX * pace);
      hurt += b.lost();
    }
    expect(hurt).toBe(0);
  });

  it("badly hurt she plays from both sides inwards as well", () => {
    const b = bench();
    b.swarm.hp[b.at()] = b.swarm.maxHp[b.at()] * 0.4;
    expect(b.until(() => b.brain.strings.chord, 30)).toBe(true);
    const landings = new Set(b.hazards.list.map((h) => h.at.toFixed(3)));
    expect(b.hazards.list).toHaveLength(STRINGS.count);
    expect(landings.size).toBe(3);
  });

  it("falls silent when struck hard while she plays, and what is left of the figure does not come", () => {
    const b = bench();
    b.until(() => b.hazards.list.length > 0);
    b.swarm.damage(b.at(), 1000 * (STRINGS.snaps + 0.01), 0, 0);
    b.step();
    expect(b.brain.status).toBe("弦斷");
    expect(b.hazards.list).toHaveLength(0);
    expect(b.cues.count("harpSnaps")).toBe(1);
    const from = b.time.value;
    b.until(() => b.hazards.list.length > 0);
    expect(b.time.value - from).toBeGreaterThan(STRINGS.silent);
    expect(b.brain.status).toBe("撥弦");
  });

  it("a few scratches do not stop her", () => {
    const b = bench();
    b.until(() => b.hazards.list.length > 0);
    b.swarm.damage(b.at(), 1000 * (STRINGS.snaps - 0.02), 0, 0);
    b.step();
    expect(b.hazards.list).toHaveLength(STRINGS.count);
  });

  it("the crowd near her hastens to her song, and no longer once she is silent", () => {
    const b = bench();
    const near = b.swarm.uid[b.swarm.spawnAt(8, 1, 1e6)];
    // (Two beats of it: at the first nobody has been counted yet.)
    for (let t = 0; t < STRINGS.song.tick + 0.1; t += b.dt) b.step();
    expect(b.swarm.isRoused(b.swarm.indexOf(near))).toBe(true);
    expect(b.swarm.rouseHaste).toBeGreaterThan(1);
    b.until(() => b.hazards.list.length > 0);
    b.swarm.damage(b.at(), 1000 * (STRINGS.snaps + 0.01), 0, 0);
    for (let t = 0; t < STRINGS.song.lasts + 0.2; t += b.dt) b.step();
    expect(b.swarm.isRoused(b.swarm.indexOf(near))).toBe(false);
  });

  it("only watches while a duel is on", () => {
    const b = bench();
    b.ctx.watching = true;
    expect(b.until(() => b.hazards.list.length > 0, 12)).toBe(false);
    b.ctx.watching = false;
    expect(b.until(() => b.hazards.list.length > 0, 12)).toBe(true);
  });
});
