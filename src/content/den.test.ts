import { describe, expect, it } from "vitest";
import {
  chestQuality,
  DEN,
  DEN_TOP,
  DICE_BET_IDS,
  DICE_BETS,
  fits,
  inMaterials,
  stakesAt,
  TABLES,
  type Dice,
} from "./den";
import { ENEMIES } from "./enemies";
import { GEAR_IDS, salvageOf, type Quality } from "./gear";
import { PACHINKO, PINS, POCKETS, REELS, WHEELS } from "./pachinko";
import { HABITS, RACE, RACERS } from "./racers";

const at = (p: { x: number; y: number }) => `${p.x.toFixed(2)}/${p.y.toFixed(2)}`;
const FACES = [1, 2, 3, 4, 5, 6];
const ALL: Dice[] = FACES.flatMap((a) => FACES.flatMap((b) => FACES.map((c): Dice => [a, b, c])));

describe("賭坊", () => {
  it("puts up one table per level, and every level raises the stakes", () => {
    expect(TABLES).toHaveLength(DEN_TOP);
    expect(DEN.tops).toHaveLength(DEN_TOP);
    const most = TABLES.map((_, k) => Math.max(...stakesAt(k + 1)));
    expect(most).toEqual([...DEN.tops]);
  });

  it.each(DICE_BET_IDS)("骰盅 keeps between three and seven in a hundred of 「%s」", (id) => {
    const { pays, wins } = DICE_BETS[id];
    const back = (pays * ALL.filter(wins).length) / ALL.length;
    expect(back).toBeGreaterThan(0.93);
    expect(back).toBeLessThan(0.98);
  });

  it("calls every throw exactly one of small, big and 豹子", () => {
    const { small, big, triple } = DICE_BETS;
    for (const dice of ALL) expect([small, big, triple].filter(({ wins }) => wins(dice))).toHaveLength(1);
  });

  it("never lets a bet win more than the house can pay", () => {
    expect(fits(1000, DICE_BETS.triple.pays)).toBe(true);
    expect(fits(5000, DICE_BETS.triple.pays)).toBe(false);
    expect(fits(5000, DICE_BETS.big.pays)).toBe(true);
  });

  it("pays in whole 塔心 and 天鐵, and forgets nothing", () => {
    for (const worth of [0, 39, 100, 1999, 2000, 4321, 50_000]) {
      const { iron, core, left } = inMaterials(worth);
      expect(iron * DEN.iron + core * DEN.core + left).toBe(worth);
      expect(left).toBeLessThan(DEN.iron);
      expect(core * DEN.core).toBeLessThanOrEqual(worth / 2);
    }
    expect(inMaterials(4321).core).toBe(2);
  });

  it("opens the chest once it holds enough, and better the more it does", () => {
    expect(chestQuality(DEN.chest[0] - 1)).toBeNull();
    expect(DEN.chest.map((holds) => chestQuality(holds))).toEqual([0, 1, 2, 3]);
  });

  it("asks more for a piece than there is in it once it is taken apart", () => {
    for (const quality of [0, 1, 2, 3] as Quality[]) {
      const worth = GEAR_IDS.map((id) => {
        const { iron, core } = salvageOf({ id, quality });
        return iron * DEN.iron + core * DEN.core;
      });
      const mean = worth.reduce((a, b) => a + b, 0) / worth.length;
      expect(mean).toBeLessThan(DEN.chest[quality]);
    }
  });
});

describe("小鋼珠's board", () => {
  it("lets a ball through between any two pins", () => {
    const gap = 2 * (PACHINKO.ball + PACHINKO.pin);
    const tight = PINS.flatMap((a, k) =>
      PINS.slice(k + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < gap * 1.05),
    );
    expect(tight).toEqual([]);
    for (const { x, y } of PINS) {
      expect(Math.abs(x)).toBeLessThan(PACHINKO.wide - PACHINKO.pin);
      expect(y).toBeGreaterThan(0.3);
      expect(y).toBeLessThan(PACHINKO.high - 0.3);
      for (const w of WHEELS) expect(Math.hypot(x - w.x, y - w.y)).toBeGreaterThan(w.r + gap / 2);
    }
  });

  it("is the same on both sides, and every pocket takes a ball", () => {
    const cups = POCKETS.map(at);
    for (const p of POCKETS) {
      expect(cups).toContain(at({ x: p.x === 0 ? 0 : -p.x, y: p.y }));
      expect(p.half).toBeGreaterThan(PACHINKO.ball * 1.5);
    }
  });

  it("has a face for every place on the reels", () => {
    expect(new Set(REELS.map(({ name }) => name)).size).toBe(REELS.length);
  });
});

describe("群魔賽跑's runners", () => {
  it("are enemies there are, each once, with a habit there is", () => {
    expect(new Set(RACERS.map(({ id }) => id)).size).toBe(RACERS.length);
    for (const { id, habit, pace } of RACERS) {
      expect(ENEMIES[id]).toBeDefined();
      expect(HABITS[habit]).toBeDefined();
      expect(pace).toBeGreaterThan(2);
      expect(pace).toBeLessThan(4);
    }
  });

  it("show a good or a bad day only when it is one", () => {
    expect(RACE.shows).toBeLessThan(RACE.form);
    expect(RACE.bone.mul).toBeLessThan(1);
  });

  it("use every habit there is", () => {
    const used = new Set(RACERS.map(({ habit }) => habit));
    expect(Object.keys(HABITS).filter((id) => !used.has(id as keyof typeof HABITS))).toEqual([]);
  });
});
