import { describe, expect, it } from "vitest";
import { SCENE_ICONS, WAY_ICONS } from "./fateIcons";
import { FATE_WAYS, SCENE_IDS } from "./fates";

describe("the pictures of 奇遇", () => {
  it("there is one for everybody one meets, and one for everything one can do about it", () => {
    expect(Object.keys(SCENE_ICONS).toSorted()).toEqual(SCENE_IDS.toSorted());
    expect(Object.keys(WAY_ICONS).toSorted()).toEqual(FATE_WAYS.toSorted());
  });

  it("every row is as long as the others, and every dot has a colour", () => {
    for (const { rows, palette } of [...Object.values(SCENE_ICONS), ...Object.values(WAY_ICONS)]) {
      expect(new Set(rows.map((row) => row.length)).size).toBe(1);
      const dots = new Set(rows.join("").replaceAll(/[ .]/g, ""));
      expect([...dots].filter((dot) => !(dot in palette))).toEqual([]);
    }
  });
});
