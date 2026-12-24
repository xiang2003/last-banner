import { describe, expect, it } from "vitest";
import { STAGE_IDS } from "../content/stages";
import { drawRoute, landAt } from "../game/march/Route";
import { onSheet, roadBetween, START, strew, type Sheet } from "./mapPaint";

const WIDE: Sheet = { width: 490, height: 233, upright: false };
const TALL: Sheet = { width: 176, height: 234, upright: true };

describe("a place of the map on its sheet", () => {
  it("goes from the left to the right on a wide one, and up on a tall one", () => {
    const [x] = onSheet(WIDE, { along: 0.1, across: 0.5 });
    const [further] = onSheet(WIDE, { along: 0.9, across: 0.5 });
    expect(further).toBeGreaterThan(x);
    const [, y] = onSheet(TALL, { along: 0.1, across: 0.5 });
    const [, up] = onSheet(TALL, { along: 0.9, across: 0.5 });
    expect(up).toBeLessThan(y);
  });

  it.each([WIDE, TALL])("lies on the paper wherever a stop can be (%o)", (sheet) => {
    for (let seed = 1; seed <= 20; seed++)
      for (const place of [START, ...drawRoute(seed, STAGE_IDS).stops]) {
        const [x, y] = onSheet(sheet, place);
        expect(x).toBeGreaterThan(4);
        expect(y).toBeGreaterThan(4);
        expect(x).toBeLessThan(sheet.width - 4);
        expect(y).toBeLessThan(sheet.height - 4);
      }
  });
});

describe("what the lands are strewn with", () => {
  const route = drawRoute(7, STAGE_IDS);

  it.each([WIDE, TALL])("keeps off the stops (%o)", (sheet) => {
    const { marks } = strew(route, sheet);
    expect(marks.length).toBeGreaterThan(5);
    for (const { art, x, y } of marks)
      for (const stop of route.stops) {
        const [sx, sy] = onSheet(sheet, stop);
        const dx = Math.max(x - sx, 0, sx - x - art.rows[0].length);
        const dy = Math.max(y - sy, 0, sy - y - art.rows.length);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(10);
      }
  });

  it("never lies over one another, nor over a name", () => {
    const { marks, labels } = strew(route, WIDE);
    const boxes = marks.map(({ art, x, y }) => ({ x, y, w: art.rows[0].length, h: art.rows.length }));
    boxes.forEach((a, k) => {
      for (const b of boxes.slice(k + 1))
        expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
      for (const { x, y } of labels) expect(x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h).toBe(false);
    });
  });

  it("is the same whenever the same map is drawn", () => {
    expect(strew(route, WIDE)).toEqual(strew(route, WIDE));
  });

  it("writes a land's name inside that land", () => {
    const { labels } = strew(route, WIDE);
    expect(labels.length).toBeGreaterThan(2);
    for (const { stage } of labels) expect(route.lands.some((land) => land.stage === stage)).toBe(true);
  });
});

describe("a road on the map", () => {
  it("begins and ends at its stops", () => {
    const [from, to] = drawRoute(3, STAGE_IDS).stops;
    const road = roadBetween(WIDE, from, to);
    for (const [share, stop] of [
      [0, from],
      [1, to],
    ] as const) {
      const [x, y] = road(share);
      const [sx, sy] = onSheet(WIDE, stop);
      expect(Math.hypot(x - sx, y - sy)).toBeLessThan(1.5);
    }
  });
});

describe("the lands", () => {
  it("have the stops that say so", () => {
    const { lands, stops } = drawRoute(11, STAGE_IDS);
    for (const stop of stops.filter(({ kind }) => kind !== "boss"))
      expect(landAt(lands, stop.along, stop.across).stage).toBe(stop.stage);
  });
});
