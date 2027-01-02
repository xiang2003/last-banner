import { describe, expect, it } from "vitest";
import { guardBooked, POST_IDS, type PostId } from "../content/raid";
import type { RaidRecord } from "../game/raid/Raid";
import { byTheFire, wait } from "../test-support/raidRun";
import { keeperName, raidLine, raidText, raidTitle, starRow } from "./raidUi";
import { endTitle, modeName, runRecord, sourceName, summaryLine } from "./runRecord";

const DEVICE = { version: "2.18.0", width: 1280, height: 800, touch: false };
const night = (over: Partial<RaidRecord> = {}): RaidRecord => ({
  grade: 1,
  lands: ["graveyard", "graveyard", "swamp"],
  guards: 4,
  posts: 8,
  watch: 5,
  won: true,
  stood: POST_IDS.slice(0, 6),
  fire: 0.42,
  carried: 2,
  felled: true,
  seconds: 263,
  ...over,
});

describe("how a night is told of", () => {
  it("says whether the fire burned", () => {
    expect(raidTitle(night(), false)).toBe("天亮了！");
    expect(raidTitle(night({ stood: [...POST_IDS] }), false)).toBe("固守到天明！");
    expect(raidTitle(night({ won: false }), false)).toBe("營火熄滅");
    expect(raidTitle(night({ won: false }), true)).toBe("離開營火");
  });

  it("puts it in a line", () => {
    expect(raidLine(night())).toBe("無月的夜　★★☆　守住 6/8 處");
    expect(raidLine(night({ won: false, watch: 3, seconds: 148 }))).toBe("無月的夜　撐到三更　02:28");
    expect(starRow(0)).toBe("☆☆☆");
  });

  it("writes down who came, and how the fire burned", () => {
    const [first, second] = raidText(night());
    expect(first).toContain("來犯：亡者墓園、毒沼");
    expect(second).toBe("營火剩 42%　被抬回 2 次　守夜的英雄 4 位");
  });

  it("names whoever fought by what they do, and a hero apart from a place of the same name", () => {
    expect(keeperName("banner")).toBe("旗匠・祈福");
    expect(keeperName(guardBooked("banner"))).toMatch(/^守夜・/);
    expect(new Set(POST_IDS.map((id: PostId) => keeperName(id))).size).toBe(POST_IDS.length);
  });

  it("is a run of its own kind in the record that is copied", () => {
    const run = byTheFire({ guards: ["paladin", "banner"] });
    const { session } = run;
    expect(modeName(session)).toBe("夜襲營地");
    wait(run, 8);
    const names = session.meter.list("raid").map((row) => sourceName(session, row));
    expect(names).toContain("旗匠・祈福");
    expect(new Set(names).size).toBe(names.length);
    session.retreat();
    expect(endTitle(session)).toBe("離開營火");
    expect(summaryLine(session)).toContain("撐到一更");
    const text = runRecord(session, null, DEVICE);
    expect(text).toContain("夜襲營地");
    expect(text).toContain("守夜的英雄 2 位");
  });
});
