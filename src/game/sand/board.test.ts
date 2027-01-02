import { describe, expect, it } from "vitest";
import { ARMY, SOLDIERS, type SoldierId } from "../../content/army";
import { ARRAYS, SAND } from "../../content/sand";
import { seededRng } from "../../util/rng";
import { layArray, threats } from "./arrays";
import { BENCH, Board, HERO, MIDDLE, spotOf, SQUARES, stepsBetween } from "./Board";

const POOL: readonly SoldierId[] = ["footman", "priest", "halberdier", "archer"];

function board({ gold = 99, level = 1, seed = 1, pool = POOL } = {}): Board {
  const b = new Board();
  b.reset(seededRng(seed), pool);
  b.gold = gold;
  b.level = level;
  return b;
}
/** Buy one of `type`, whoever is at the market. */
function buy(b: Board, type: SoldierId): boolean {
  b.shop[0] = type;
  return b.buy(0);
}
const stars = (b: Board, type: SoldierId) => b.pieces.filter((p) => p.type === type).map((p) => p.star);

/** Where most of formation `id` came from, in forty of them. */
const sides = (id: (typeof ARRAYS)[number]["id"]) =>
  new Set(
    Array.from({ length: 40 }, (_, k) => {
      const all = threats(layArray(id, seededRng(k + 1)));
      const sum = all.reduce((s, t) => ({ x: s.x + t.x, z: s.z + t.z }), { x: 0, z: 0 });
      return Math.abs(sum.z) >= Math.abs(sum.x) ? (sum.z < 0 ? "up" : "down") : "side";
    }),
  );

describe("the squares", () => {
  it("lie round the middle of the table, one row behind the other", () => {
    expect(spotOf(MIDDLE)).toEqual({ x: 0, z: 0 });
    expect(spotOf(0).x).toBeCloseTo(-spotOf(SQUARES - 1).x);
    expect(spotOf(0).z).toBeLessThan(0);
    expect(stepsBetween(MIDDLE, MIDDLE + SAND.cols + 1)).toBe(1);
    expect(stepsBetween(0, SAND.cols - 1)).toBe(SAND.cols - 1);
  });
});

describe("the market", () => {
  it("has five at a time, and other faces for a coin", () => {
    const b = board({ gold: 1 });
    expect(b.shop).toHaveLength(SAND.shop);
    const was = b.shop.join();
    b.free = 1;
    expect(b.look).toBe(0);
    expect(b.again()).toBe(true);
    expect([b.gold, b.free, b.look]).toEqual([1, 0, SAND.again]);
    expect(b.shop.join()).not.toBe(was);
    expect(b.again()).toBe(true);
    expect(b.gold).toBe(0);
    expect(b.again()).toBe(false);
  });

  it("sells for three coins, and each of them once", () => {
    const b = board({ gold: 5 });
    expect(b.buy(0)).toBe(true);
    expect(b.gold).toBe(5 - SAND.price);
    expect(b.buy(0)).toBe(false);
    expect(b.buy(1)).toBe(false);
    expect(b.pieces).toHaveLength(1);
  });

  it("has those more often whom one has already, and nobody who has all the stars", () => {
    const b = board();
    buy(b, "priest");
    const count = (type: SoldierId) => {
      let n = 0;
      for (let k = 0; k < 400; k++) {
        b.deal();
        n += b.shop.filter((id) => id === type).length;
      }
      return n;
    };
    expect(count("priest")).toBeGreaterThan(count("footman") * 1.7);
    for (let k = 0; k < 9; k++) buy(b, "footman");
    expect(stars(b, "footman")).toEqual([3]);
    expect(count("footman")).toBe(0);
  });
});

describe("whoever is bought", () => {
  it("stands on the table while there is room, and then waits", () => {
    const b = board();
    for (const type of ["footman", "priest", "archer", "halberdier"] as const) buy(b, type);
    expect(b.fielded).toHaveLength(SAND.places[0]);
    expect(b.waiting.map(({ type, at }) => [type, at])).toEqual([["halberdier", BENCH]]);
    expect(new Set(b.pieces.map((p) => p.at)).size).toBe(4);
    expect(b.pieces.every((p) => p.at !== b.heroAt)).toBe(true);
  });

  it("finds no place once every seat is taken, unless they make three", () => {
    const many = (Object.keys(SOLDIERS) as SoldierId[]).slice(0, SAND.places[0] + SAND.bench);
    const b = board({ gold: 999 });
    for (const type of many) expect(buy(b, type)).toBe(true);
    b.shop[0] = many[0];
    expect(b.preview(0)).toBe(0);
    expect(b.buy(0)).toBe(false);
    // Two alike on the seats: the third one makes them one.
    b.sell(b.pieces.at(-1)!.uid);
    buy(b, many[0]);
    b.shop[0] = many[0];
    expect(b.preview(0)).toBe(2);
    expect(b.buy(0)).toBe(true);
    expect(stars(b, many[0])).toEqual([2]);
  });

  it("makes one of the next star with two like them, where the foremost of them stood", () => {
    const b = board();
    buy(b, "footman");
    const [{ at }] = b.pieces;
    buy(b, "priest");
    buy(b, "footman");
    b.shop[0] = "footman";
    expect(b.preview(0)).toBe(2);
    b.buy(0);
    const merged = b.merged!;
    expect(merged).toMatchObject({ type: "footman", star: 2, at });
    expect(b.merges).toBe(1);
    expect(b.pieces).toHaveLength(2);
    // Nine of them are one of three stars, and the last one bought does both steps.
    for (let k = 0; k < 5; k++) buy(b, "footman");
    b.shop[0] = "footman";
    expect(b.preview(0)).toBe(3);
    b.buy(0);
    expect(stars(b, "footman")).toEqual([3]);
  });

  it("is a veteran now and then, and never lost for want of a seat", () => {
    const b = board({ gold: 999 });
    b.veterans = 1;
    for (const type of (Object.keys(SOLDIERS) as SoldierId[]).slice(0, 10)) buy(b, type);
    expect(b.pieces.every((p) => p.star === 2)).toBe(true);
    const { gold } = b;
    b.pieces.push({ uid: 900, type: b.pieces[0].type, star: 1, at: BENCH + 90 });
    b.pieces.push({ uid: 901, type: b.pieces[0].type, star: 1, at: BENCH + 91 });
    buy(b, b.pieces[0].type);
    // (He came with two stars, and there was neither a seat nor a third one like him: his price is back.)
    expect(b.pieces.every((p) => p.at >= 0)).toBe(true);
    expect(b.gold).toBe(gold - SAND.price + SAND.worth * ARMY.mergeCount);
  });
});

describe("the board", () => {
  it("pays two coins for everybody a soldier was made of", () => {
    const b = board();
    buy(b, "footman");
    const one = b.pieces[0];
    for (let k = 0; k < 2; k++) buy(b, "priest");
    buy(b, "priest");
    const two = b.pieces.find((p) => p.star === 2)!;
    expect([b.worthOf(one), b.worthOf(two)]).toEqual([2, 6]);
    b.gold = 0;
    b.sell(one.uid);
    b.sell(two.uid);
    expect(b.gold).toBe(8);
    expect(b.sell(two.uid)).toBe(false);
    expect(b.pieces).toHaveLength(0);
  });

  it("lets two change places, whoever they are", () => {
    const b = board();
    buy(b, "footman");
    buy(b, "priest");
    const [foot, priest] = b.pieces;
    const was = [foot.at, priest.at];
    expect(b.move(foot.uid, priest.at)).toBe(true);
    expect([foot.at, priest.at]).toEqual(was.toReversed());
    expect(b.move(foot.uid, foot.at)).toBe(false);
    // The hero as well, but never to a seat.
    const { at } = foot;
    expect(b.move(HERO, at)).toBe(true);
    expect([b.heroAt, foot.at]).toEqual([at, MIDDLE]);
    expect(b.move(HERO, BENCH)).toBe(false);
    expect(b.move(foot.uid, b.heroAt)).toBe(true);
    expect([b.heroAt, foot.at]).toEqual([MIDDLE, at]);
    expect(b.move(foot.uid, SQUARES)).toBe(false);
    expect(b.move(999, 3)).toBe(false);
  });

  it("holds no more than the tent has places for", () => {
    const b = board();
    for (const type of ["footman", "priest", "archer", "halberdier"] as const) buy(b, type);
    const [late] = b.waiting;
    const free = Array.from({ length: SQUARES }, (_, k) => k).find((k) => !b.at(k) && k !== b.heroAt)!;
    expect(b.move(late.uid, free)).toBe(false);
    // (To change with somebody who stands there is another matter.)
    const other = b.fielded[0];
    const { at } = other;
    expect(b.move(late.uid, at)).toBe(true);
    expect([late.at, other.at]).toEqual([at, BENCH]);
    expect(b.move(late.uid, b.heroAt)).toBe(true);
    b.extra = 1;
    expect(b.move(other.uid, free)).toBe(true);
    // Somebody who waits cannot take the hero's place.
    b.move(other.uid, BENCH + 2);
    expect(b.move(other.uid, b.heroAt)).toBe(false);
  });

  it("grows with the tent as long as there is a bigger one", () => {
    const b = board({ gold: 0 });
    expect(b.grow()).toBe(false);
    b.gold = 999;
    for (const [k, price] of SAND.grows.entries()) {
      expect(b.growth).toBe(price);
      expect(b.grow()).toBe(true);
      expect(b.places).toBe(SAND.places[k + 1]);
    }
    expect(b.growth).toBeNull();
    expect(b.grow()).toBe(false);
  });

  it("sets everybody up against whoever comes: shields before the hero, bows behind", () => {
    const b = board({ gold: 999, level: 6 });
    for (const type of ["footman", "halberdier", "priest", "archer", "mage", "warden"] as const) buy(b, type);
    for (const [x, z] of [
      [0, -1],
      [1, 0],
      [0, 1],
    ]) {
      b.facing = [{ x: x * 20, z: z * 20 }];
      b.heroAt = 3;
      b.arrange();
      expect(b.heroAt).toBe(MIDDLE);
      const along = (at: number) => spotOf(at).x * x + spotOf(at).z * z;
      const front = b.fielded.filter((p) => SOLDIERS[p.type].role === "melee");
      const back = b.fielded.filter((p) => !front.includes(p));
      expect(Math.min(...front.map((p) => along(p.at)))).toBeGreaterThan(0);
      expect(Math.max(...back.map((p) => along(p.at)))).toBeLessThan(0.1);
      // (And once more changes nothing.)
      expect(b.arrange()).toBe(false);
    }
  });

  it("calls those who wait onto the table when there is room, the best of them first", () => {
    const b = board({ gold: 999 });
    for (const type of ["footman", "priest", "archer", "halberdier"] as const) buy(b, type);
    for (let k = 0; k < 2; k++) buy(b, "halberdier");
    expect(stars(b, "halberdier")).toEqual([2]);
    b.sell(b.fielded[0].uid);
    b.arrange();
    expect(b.waiting).toHaveLength(0);
    expect(b.fielded.some((p) => p.star === 2)).toBe(true);
  });
});

describe("十陣", () => {
  const ROLLS = 24;
  const half = { x: (SAND.cols * SAND.cell) / 2, z: (SAND.rows * SAND.cell) / 2 };

  it.each(ARRAYS)("$name stands on the table, and on nobody's square", ({ id }) => {
    for (let seed = 1; seed <= ROLLS; seed++) {
      const bands = layArray(id, seededRng(seed));
      const spots = bands.flatMap((b) => b.spots);
      expect(spots.length).toBeGreaterThanOrEqual(20);
      expect(spots.length).toBeLessThanOrEqual(100);
      for (const { x, z } of spots) {
        expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(SAND.half);
        expect(Math.abs(x) < half.x - 0.3 && Math.abs(z) < half.z - 0.3).toBe(false);
      }
      for (const { after, each, hp } of bands) {
        expect(after).toBeGreaterThanOrEqual(0);
        expect(each).toBeGreaterThanOrEqual(0);
        expect(hp).toBeGreaterThan(0);
      }
    }
  });

  it("come from up the picture at first, and then from anywhere", () => {
    expect([...sides("snake")]).toEqual(["up"]);
    expect([...sides("three")]).toEqual(["up"]);
    expect(sides("twelve").size).toBe(3);
  });

  it("are told by where there is most to fear", () => {
    const [only] = threats([{ part: "master", spots: [{ x: 0, z: -7 }], after: 0, each: 0, hp: 1 }]);
    expect(only.x).toBeCloseTo(0);
    expect(only.z).toBeLessThan(-10);
    expect(threats([])).toEqual([]);
  });
});
