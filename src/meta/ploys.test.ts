import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../content/achievements";
import { bountyOf, isMet } from "../content/bounties";
import { PLOY_IDS, type PloyId } from "../content/ploys";
import type { RunReport } from "../game/Session";
import { emptySave, Progress, readSave } from "./Progress";

const report = (over: Partial<RunReport>): RunReport => ({
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 300,
  kills: 500,
  level: 10,
  elites: 1,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
  ...over,
});

const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};

const seen = (id: PloyId) => ({ id, outcome: "seen" as const });

describe("三十六計 in the save", () => {
  it("counts how often each was played and seen through, and which bags opened", () => {
    const kept = store();
    const p = new Progress(kept);
    p.recordRun(
      report({
        ploys: [
          { id: "fort", outcome: "seen" },
          { id: "chain", outcome: "fallen" },
        ],
        bags: ["king"],
      }),
    );
    p.recordRun(report({ ploys: [{ id: "fort", outcome: "ignored" }], bags: ["king", "flee"] }));
    p.recordRun(report({}));
    expect(new Progress(kept).data.ploys).toEqual({
      played: { fort: { times: 2, seen: 1 }, chain: { times: 1, seen: 0 } },
      bags: ["flee", "king"],
    });
  });

  it("is empty in a save from before the strategist, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.ploys;
    expect(readSave(old)!.ploys).toEqual({ played: {}, bags: [] });
    const played = {
      fort: { times: 2, seen: 9 },
      gate: null,
      chain: { seen: 1 },
      nope: { times: 1, seen: 1 },
    };
    expect(readSave({ ...emptySave(), ploys: { played, bags: ["king", 3, "king", "nope"] } })!.ploys).toEqual(
      {
        played: { fort: { times: 2, seen: 2 } },
        bags: ["king"],
      },
    );
    expect(readSave({ ...emptySave(), ploys: 7 })!.ploys).toEqual({ played: {}, bags: [] });
  });

  it("rewards who sees through one, through each of them, and through three in a run won", () => {
    const p = new Progress(store());
    const [last, ...others] = PLOY_IDS;
    expect(p.recordRun(report({ ploys: [{ id: last, outcome: "fallen" }] })).achievements).not.toContain(
      "洞若觀火",
    );
    const most = p.recordRun(report({ ploys: others.map(seen) })).achievements;
    expect(most).toContain("洞若觀火");
    expect(most).not.toContain("將計就計");
    expect(most).not.toContain("算無遺策");
    const all = p.recordRun(report({ won: true, ploys: [last, others[0], others[1]].map(seen) }));
    expect(all.achievements).toEqual(expect.arrayContaining(["將計就計", "算無遺策"]));
    expect(ACHIEVEMENTS.filter(({ name }) => name === "將計就計")).toHaveLength(1);
  });

  it("counts for the poster that asks for it", () => {
    const poster = bountyOf("schemes");
    const [a, b] = PLOY_IDS;
    const once = report({
      ploys: [
        { id: a, outcome: "seen" },
        { id: b, outcome: "fallen" },
      ],
    });
    expect(isMet(poster, once)).toBe(false);
    expect(isMet(poster, report({ ploys: [a, b].map((id) => ({ id, outcome: "seen" })) }))).toBe(true);
  });
});
