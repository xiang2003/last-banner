import { describe, expect, it } from "vitest";
import { comersOf, fell, find, meet, strangers, tooWide } from "../../../test-support/landRun";
import { makeRun, wait } from "../../../test-support/towerRun";
import { STAGES } from "../../stages";

const LAND = "frost";
const { events, finalBoss, bossAt } = STAGES[LAND];

describe("霜嶺雪原", () => {
  it("opens once the forest is won, and keeps the ten minutes' rhythm", () => {
    expect(STAGES[LAND].after).toEqual(["forest"]);
    expect(events.map((ev) => ev.at)).toEqual([120, 180, 240, 300, 360, 420, 480, 540, bossAt]);
    expect(events.at(-1)).toMatchObject({ enemy: finalBoss, clearsField: true });
    const starts = STAGES[LAND].waves.map((w) => w.from);
    expect(starts[0]).toBe(0);
    expect(starts).toEqual(starts.toSorted((a, b) => a - b));
  });

  it("knows everybody who comes, and nobody is too wide for the crowd", () => {
    expect(comersOf(LAND).length).toBeGreaterThan(6);
    expect(strangers(LAND)).toEqual([]);
    expect(tooWide(LAND)).toEqual([]);
  });

  it("can be fought for minutes on end", { timeout: 60_000 }, () => {
    const run = makeRun(LAND, false, 5);
    wait(run, 250);
    expect(run.session.elapsed).toBeGreaterThan(240);
    expect(run.session.kills).toBeGreaterThan(20);
    expect(run.session.state).not.toBe("dead");
  });

  it("the mini-boss comes, strikes, and kneels when beaten", { timeout: 60_000 }, () => {
    const run = meet(LAND, "demolitionMaster", 14);
    expect(find(run, "demolitionMaster")).toBeGreaterThanOrEqual(0);
    expect(run.session.hazards.list.length + run.cues.count("strike")).toBeGreaterThan(0);
    fell(run, "demolitionMaster");
    expect(run.session.generals.offer?.id).toBe("demolitionMaster");
  });

  it("the master names his ultimate, and his fall wins the run", { timeout: 60_000 }, () => {
    const run = meet(LAND, finalBoss, 14);
    expect(run.cues.count("ultimate")).toBe(1);
    fell(run, finalBoss);
    wait(run, 6);
    expect(run.session.state).toBe("won");
  });
});
