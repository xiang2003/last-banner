import { describe, expect, it } from "vitest";
import { BOUNTY_PAY, SWAP_MERIT, bountyOf, postersFor, type Tier } from "../content/bounties";
import type { RunReport } from "../game/Session";
import { readBoard } from "./board";
import { Progress, readSave } from "./Progress";

const REPORT: RunReport = {
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 200,
  kills: 300,
  level: 9,
  elites: 1,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
};

const kindOf = (id: string) => id.split(":")[0];

describe("懸賞榜", () => {
  it("starts with three that a new player can fulfil", () => {
    const { bounties, data } = new Progress(undefined);
    expect(bounties.map((b) => b.tier)).toEqual([0, 1, 2]);
    expect(data.board).toEqual({ posters: ["mount", "evolve:whirl", "all"], done: 0 });
  });

  it("pays for what a run fulfilled, once, and puts another poster up", () => {
    const p = new Progress(undefined);
    const plain = p.recordRun(REPORT);
    expect(plain.bounties).toEqual([]);
    const { iron } = p.data.forge;
    const outcome = p.recordRun({ ...REPORT, mounts: ["boneGolem"] });
    expect(outcome.bounties.map((b) => b.id)).toEqual(["mount"]);
    expect(outcome.lines).toContainEqual({ label: "懸賞", amount: BOUNTY_PAY[0].merit });
    expect(p.data.forge.iron).toBe(iron + BOUNTY_PAY[0].iron);
    expect(p.data.board.done).toBe(1);
    // The other two stay where they are.
    const [easy, ...rest] = p.data.board.posters;
    expect(kindOf(easy)).not.toBe("mount");
    expect(rest).toEqual(["evolve:whirl", "all"]);
  });

  it("pays for several at once, and the first iron comes with a word on its use", () => {
    const p = new Progress(undefined);
    const run = { ...REPORT, mounts: ["boneGolem" as const], colossi: ["dwarf" as const] };
    const outcome = p.recordRun({
      ...run,
      rifts: [{ id: "snow" as never, score: 1, stars: 0 }],
      generals: ["deathKnight"],
    });
    expect(outcome.bounties.map((b) => b.id)).toEqual(["mount", "all"]);
    expect(p.data.forge).toMatchObject({
      iron: BOUNTY_PAY[0].iron + BOUNTY_PAY[2].iron,
      core: BOUNTY_PAY[2].core,
    });
    expect(outcome).toMatchObject({ firstIron: true, loot: { iron: 0, core: 0 } });
  });

  it("does not count the daily challenge, where everything is borrowed", () => {
    const p = new Progress(undefined);
    const outcome = p.recordRun({ ...REPORT, daily: "2026-12-24", mounts: ["boneGolem"] });
    expect(outcome.bounties).toEqual([]);
    expect(p.data.board.posters[0]).toBe("mount");
  });

  it("replaces a poster that nobody wants for a little merit", () => {
    const p = new Progress(undefined);
    expect(p.swapBounty(1)).toBe(false);
    p.data.merit = SWAP_MERIT + 5;
    expect(p.swapBounty(1)).toBe(true);
    expect(p.data.merit).toBe(5);
    expect(kindOf(p.data.board.posters[1])).not.toBe("evolve");
    expect(p.data.board.posters[0]).toBe("mount");
  });

  it("is kept in the save, and takes down what cannot be fulfilled", () => {
    const store = new Map<string, string>();
    const box = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const p = new Progress(box);
    p.data.board = { posters: ["level", "win:graveyard", "swift:graveyard"], done: 7 };
    p.recordRun(REPORT);
    expect(new Progress(box).data.board).toEqual(p.data.board);
    expect(p.data.board.done).toBe(7);
    // A hero who is not there yet, a banner that is gone, something no version ever knew.
    const [key] = store.keys();
    const board = { posters: ["dance", "hero:paladin", "banner:swamp"], done: 7 };
    store.set(key, JSON.stringify({ ...p.data, board }));
    const again = new Progress(box);
    again.data.board.posters.forEach((id, tier) => {
      expect(postersFor(tier as Tier, again["bountyCamp"])).toContain(id);
      expect(bountyOf(id).tier).toBe(tier);
    });
  });

  it("reads anything", () => {
    expect(readBoard(undefined).posters).toHaveLength(3);
    expect(readBoard("x").done).toBe(0);
    expect(readBoard({ posters: [1, null, {}, "a", "b"], done: -4 }).posters).toHaveLength(3);
    expect(readBoard({ done: 2.7 })).toEqual({ posters: readBoard(null).posters, done: 2 });
    expect(readSave({ version: 1, board: { posters: "no", done: "many" } })?.board.done).toBe(0);
  });
});
