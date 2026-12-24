import { expect, it } from "vitest";
import { MAX_RANK, PLAIN_RANKS } from "../content/ranks";
import { modeText } from "./StageSelect";

it("says what banner ranks and endless mode mean, apart and together", () => {
  expect(modeText({ endless: false, rank: 0 })).toEqual([expect.stringContaining("可以同時開")]);
  expect(modeText({ endless: true, rank: 0 })).toEqual([expect.stringContaining("沒有終點")]);
  expect(modeText({ endless: false, rank: 2 })).toEqual(["英雄受到的傷害 +25%；敵人生命 +15%。戰功 +40%"]);
  const both = modeText({ endless: true, rank: PLAIN_RANKS });
  expect(both).toHaveLength(2);
  expect(both[0]).toContain("戰功 +100%");
  expect(both[1]).toContain("通過這一階");
});

it("says of a black banner only what it adds", () => {
  const [line] = modeText({ endless: false, rank: MAX_RANK });
  expect(line).toContain("十階：");
  expect(line).toContain("含前九階");
  expect(line).toContain("戰功 +200%");
  expect(line.length).toBeLessThan(46);
});
