import { expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { Session } from "../game/Session";
import { Progress, type RunOutcome } from "../meta/Progress";
import { enter, inRing, toRound, win } from "../test-support/arenaRun";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { endTitle, modeName, riftText, runRecord, summaryLine } from "./runRecord";

const DEVICE = { version: "0.16.0", width: 375, height: 812, touch: true };

it("tells how a visit to another world went", () => {
  expect(riftText({ id: "lilliput", score: 168, stars: 2 })).toBe("異界・小人國 ★★☆　踩扁 168");
});

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  return new Session({
    hero: makeHero(),
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    rng: seededRng(3),
  });
}

it("names a run by all that set it apart: endless mode, a banner rank, or both", () => {
  const session = makeSession();
  const named = (endless: boolean, rank: number) => {
    session.restart(NO_BOOSTS, "commander", "graveyard", endless, { rank, daily: null });
    return modeName(session);
  };
  expect(named(false, 0)).toBe("");
  expect(named(true, 0)).toBe("無盡");
  expect(named(false, 3)).toBe("戰旗三階");
  expect(named(true, 3)).toBe("無盡・戰旗三階");
});

it("writes a run down with its result, build, damage shares and screen", () => {
  const session = makeSession();
  session.update(1 / 60, { x: 0, z: 0 });
  session.meter.clear();
  session.meter.hit("weapon", "whirl", 750);
  session.meter.hit("soldier", "footman", 250);
  session.retreat();
  const lines = runRecord(session, null, DEVICE).split("\n");
  expect(lines[0]).toBe("《殘旗》0.16.0　撤退");
  expect(lines[1]).toBe("領主指揮官・亡者墓園");
  expect(lines.some((l) => l.startsWith("武器："))).toBe(true);
  expect(lines.some((l) => l.startsWith("軍隊：步兵★"))).toBe(true);
  // Most damage first.
  const table = lines.slice(lines.indexOf("傷害：") + 1);
  expect(table[0]).toContain("750（75%）");
  expect(table[1]).toContain("步兵　250（25%）");
  expect(lines.at(-1)).toBe("觸控 375×812");
});

it("names the school of the run, and books what its rule does under that name", () => {
  const session = makeSession();
  session.restart(NO_BOOSTS, "thane", "graveyard", false, { rank: 0, daily: null, school: "feast" });
  session.update(1 / 60, { x: 0, z: 0 });
  session.meter.hit("trait", "thane", 90);
  session.retreat();
  expect(summaryLine(session)).toMatch(/^流派・酒宴　存活/);
  const lines = runRecord(session, null, DEVICE).split("\n");
  expect(lines[1]).toBe("雷霆領主「酒宴」・亡者墓園");
  expect(lines.some((l) => l.includes("流派・酒宴　90"))).toBe(true);
});

it("names the equipment worn and what was brought back for the craftsman", () => {
  const session = makeSession();
  const written = (outcome: RunOutcome | null) => runRecord(session, outcome, DEVICE).split("\n");
  expect(written(null).some((l) => l.startsWith("裝備") || l.startsWith("帶回"))).toBe(false);
  session.restart({ ...NO_BOOSTS, gear: [{ id: "unyielding", quality: 2 }] }, "commander", "graveyard");
  const progress = new Progress(undefined);
  const outcome = progress.recordRun(
    { ...session.report(), won: true, tower: { cleared: 5, fell: 0 } },
    () => 0,
  );
  expect(written(outcome)).toContain("裝備：史詩不屈旗");
  expect(written(outcome)).toContain("帶回：天鐵 27、塔心 1、精良不屈旗");
});

it("names the 懸賞 that the run fulfilled", () => {
  const session = makeSession();
  const progress = new Progress(undefined);
  const plain = progress.recordRun(session.report());
  expect(runRecord(session, plain, DEVICE)).not.toContain("懸賞");
  const outcome = progress.recordRun({ ...session.report(), mounts: ["boneGolem"] });
  expect(runRecord(session, outcome, DEVICE).split("\n")).toContain("懸賞：馴獸");
});

it("tells of the ring by its rounds: who came, whom the hero fell to, and what they had vowed", () => {
  const run = inRing({ vows: ["dry", "dark"] });
  const { session, hero, time } = run;
  enter(run);
  win(run);
  enter(run);
  hero.takeDamage(1e6, time.value + 10);
  session.update(1 / 60, { x: 0, z: 0 });
  expect(session.state).toBe("dead");
  expect(endTitle(session)).toBe("敗下陣來");
  expect(modeName(session)).toBe("鏡中擂台");
  expect(summaryLine(session)).toMatch(/^鏡中擂台　贏得 1 回合　用時 \d\d:\d\d　等級 \d+$/);
  const lines = runRecord(session, null, DEVICE).split("\n");
  // (There is no battlefield to name.)
  expect(lines[1]).toBe("領主指揮官・鏡中擂台");
  expect(lines).toContainEqual(expect.stringMatching(/^贏得 1 回合　喝采 \d+ 次　自縛：斷藥、熄燈$/));
  expect(lines).toContainEqual(expect.stringMatching(/^對手：[^→（]+→[^→（]+（落敗）$/));
});

it("hails whoever won all ten rounds, the last of them against themselves", () => {
  const run = inRing();
  const { session } = run;
  toRound(run, 10);
  enter(run);
  win(run);
  expect(session.state).toBe("won");
  expect(endTitle(session)).toBe("擂台稱王！");
  expect(runRecord(session, null, DEVICE)).toMatch(/對手：([^→]+→){9}鏡中之我\n/);
});
