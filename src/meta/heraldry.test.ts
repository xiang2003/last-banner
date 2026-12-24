import { describe, expect, it } from "vitest";
import { blazonCode, FIRST_BLAZON } from "../content/heraldry";
import { readBanners } from "./fallenBanners";
import { newHeraldry, readHeraldry } from "./heraldry";
import { Progress, readSave } from "./Progress";

const PLAIN = blazonCode(FIRST_BLAZON);
const OTHER = blazonCode({ ...FIRST_BLAZON, field: "madder", emblem: "sun" });

describe("旗幟工坊 in the save", () => {
  it("starts without a banner, and so does a save from before there were any", () => {
    const progress = new Progress(undefined);
    expect(progress.data.heraldry).toEqual(newHeraldry());
    expect(progress.bannerOf("thane")).toBeNull();
    const { heraldry: _, ...old } = progress.data;
    expect(readSave(old)?.heraldry).toEqual(newHeraldry());
  });

  it("everybody carries the banner sewn for all, but for whoever has their own", () => {
    const progress = new Progress(undefined);
    progress.sewBanner(PLAIN);
    progress.sewBanner(OTHER, "thane");
    expect(progress.bannerOf("commander")).toBe(PLAIN);
    expect(progress.bannerOf("thane")).toBe(OTHER);
    progress.sewBanner(null, "thane");
    expect(progress.bannerOf("thane")).toBe(PLAIN);
    progress.sewBanner(null);
    expect(progress.bannerOf("thane")).toBeNull();
  });

  it("keeps them, and leaves out whatever is broken", () => {
    const kept = { banner: PLAIN, own: { thane: OTHER } };
    expect(readHeraldry(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    for (const broken of [null, 7, "x", [], { banner: 5 }, { banner: "9.9.9", own: 3 }])
      expect(readHeraldry(broken)).toEqual(newHeraldry());
    expect(readHeraldry({ banner: PLAIN, own: { thane: "x", nobody: OTHER } })).toEqual({
      banner: PLAIN,
      own: {},
    });
  });

  it("the banner of a fallen army stays the one it carried", () => {
    const fallen = { hero: "thane", seconds: 300, generation: 1 };
    const read = (cloth: unknown) => readBanners({ abyss: { ...fallen, cloth } }).abyss;
    expect(read(OTHER)?.cloth).toBe(OTHER);
    expect(read("1.2.3")).not.toHaveProperty("cloth");
    expect(read(undefined)).not.toHaveProperty("cloth");
  });
});
