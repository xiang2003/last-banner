import { describe, expect, it } from "vitest";
import { POST_IDS } from "../content/raid";
import { clockInWords, dateInWords, inWords, MOMENTS, scrollTitle, shareInWords } from "../content/chronicle";
import { Chronicle, pickScenes, type Scene } from "./Chronicle";
import { ENEMIES, ENEMY_IDS } from "../content/enemies";
import { RIFT_IDS } from "../content/rifts";
import type { Session } from "./Session";

const scene = (at: number, weight: number): Scene<number> => ({
  id: "omen",
  title: `${at}`,
  at,
  weight,
  picture: at,
});

/** Just as much of a run as the chronicle looks at. */
function run() {
  const session = {
    time: 0,
    elapsed: 0,
    kills: 0,
    heroId: "paladin",
    hero: { hp: 100, maxHp: 100 },
    challenge: { id: "deathKnight" },
    rift: { inside: false },
    throne: { on: false },
    tale: { on: false, def: { name: "斷橋" } },
    sand: { on: false, board: { pieces: [] as { type: string; star: number }[] } },
    raid: { on: false },
  };
  let taken = 0;
  let done = 0;
  const chronicle = new Chronicle(
    session as unknown as Session,
    () => ++taken,
    () => done++,
  );
  const pass = (seconds: number) => {
    for (let k = 0; k < seconds * 60; k++) {
      session.time += 1 / 60;
      session.elapsed += 1 / 60;
      chronicle.update();
    }
  };
  return { session, chronicle, pass, taken: () => taken, done: () => done };
}

describe("words for numbers", () => {
  it("reads them as one would", () => {
    const said = [0, 7, 10, 12, 20, 34, 105, 110, 1204, 1030, 10_000, 10_050, 21_300, 100_000].map(inWords);
    expect(said.join(" ")).toBe(
      "零 七 十 十二 二十 三十四 一百零五 一百一十 一千二百零四 一千零三十 一萬 一萬零五十 二萬一千三百 十萬",
    );
    expect([5, 40, 44, 45, 99, 100].map(shareInWords).join(" ")).toBe("半成 四成 四成 四成五 九成五 十成");
    const times = [200, 241, 45, 60, 0].map(clockInWords);
    expect(times).toEqual(["三分二十秒", "四分零一秒", "四十五秒", "一分", "零秒"]);
    expect(dateInWords(new Date(2026, 11, 24))).toBe("二〇二六年十二月廿四日");
    expect(dateInWords(new Date(2027, 0, 10))).toBe("二〇二七年一月十日");
    expect(["毒沼", "天穹之門"].map(scrollTitle)).toEqual(["毒沼之戰", "決戰天穹之門"]);
  });
});

describe("the scenes of a scroll", () => {
  it("are the first and the last, and between them the best, in order", () => {
    const all = [scene(0, 1), scene(60, 50), scene(120, 90), scene(180, 10), scene(240, 70), scene(300, 2)];
    expect(pickScenes(all, 4).map((s) => s.at)).toEqual([0, 120, 240, 300]);
  });

  it("keep their distance while there is enough to choose from", () => {
    const all = [scene(0, 100), scene(50, 80), scene(52, 90), scene(100, 20), scene(200, 100)];
    expect(pickScenes(all, 4).map((s) => s.at)).toEqual([0, 52, 100, 200]);
    // The same is not shown twice, however good it was.
    const again = [
      scene(0, 100),
      scene(60, 90),
      { ...scene(120, 80), title: "60" },
      scene(180, 5),
      scene(240, 100),
    ];
    expect(pickScenes(again, 4).map((s) => s.at)).toEqual([0, 60, 180, 240]);
    // Never less than there is.
    expect(pickScenes([scene(0, 1)], 8)).toHaveLength(1);
    expect(pickScenes([], 8)).toEqual([]);
  });
});

describe("a chronicle", () => {
  it("takes each picture when the moment looks best, and names who it is about", () => {
    const { chronicle, pass, session } = run();
    chronicle.begin();
    pass(10);
    chronicle.hear("mountUp");
    pass(MOMENTS.ride.after - 0.1);
    expect(chronicle.story).toHaveLength(1);
    pass(20);
    session.elapsed = 100;
    chronicle.hear("heroDeath");
    pass(2);
    expect(chronicle.story.map(({ title }) => title)).toEqual([
      "聖騎士出陣",
      expect.stringMatching(/^騎上./),
      "旗倒於此",
    ]);
    expect(chronicle.ending).toBe("lost");
  });

  it("tells once that the hero is on the brink, until they are well again", () => {
    const { chronicle, pass, session, taken } = run();
    chronicle.begin();
    pass(3);
    expect(taken()).toBe(1);
    session.hero.hp = 8;
    pass(20);
    session.hero.hp = 20;
    pass(20);
    session.hero.hp = 8;
    pass(20);
    expect(taken()).toBe(2);
    session.hero.hp = 90;
    pass(20);
    session.hero.hp = 5;
    pass(20);
    expect(taken()).toBe(3);
    // (The scroll shows it once, however often it was close.)
    expect(chronicle.story.filter(({ id }) => id === "brink")).toHaveLength(1);
  });

  it("has the finished painting of 水墨江山 as it is, while the hero is still in there", () => {
    const { chronicle, pass, session } = run();
    chronicle.begin();
    pass(20);
    session.rift.inside = true;
    chronicle.hear("riftEnter", 0, 0, RIFT_IDS.indexOf("ink"));
    pass(22);
    chronicle.hear("scrollSeal", 0, 0, 77);
    pass(2.7);
    session.rift.inside = false;
    pass(10);
    // (Whoever hardly painted anything has nothing to show.)
    session.rift.inside = true;
    chronicle.hear("scrollSeal", 0, 0, 3);
    pass(3);
    expect(chronicle.story.map(({ title }) => title)).toEqual([
      "聖騎士出陣",
      "走進水墨江山",
      "畫成江山七成五",
    ]);
    expect(chronicle.story.map(({ drawn }) => drawn)).toEqual([undefined, undefined, true]);
  });

  it("takes no picture of what is long past, and keeps no more than it can hold", () => {
    const { chronicle, pass, session, taken } = run();
    chronicle.begin();
    pass(3);
    chronicle.hear("omenBegin");
    // (A run played on without being drawn.)
    session.time += 100;
    chronicle.update();
    expect(taken()).toBe(1);
    for (let k = 0; k < 40; k++) {
      chronicle.hear("omenBegin", 0, 0, k % 10);
      pass(15);
    }
    chronicle.finish();
    pass(1);
    const { story } = chronicle;
    expect(story).toHaveLength(8);
    expect([story[0].id, story.at(-1)?.id]).toEqual(["start", "home"]);
  });

  it("names the bosses, the last of them at the victory, and says once when all is told", () => {
    const { chronicle, pass, done } = run();
    chronicle.begin();
    pass(12);
    const first = ENEMY_IDS.indexOf("lichKing");
    chronicle.hear("bossArrive", 3, 4, first);
    pass(12);
    chronicle.hear("bossDeath", 3, 4, first);
    chronicle.hear("victory");
    expect(done()).toBe(0);
    pass(5);
    const { name } = ENEMIES[ENEMY_IDS[first]];
    expect(chronicle.story.map(({ title }) => title)).toEqual(["聖騎士出陣", `${name}現身`, `大敗${name}`]);
    expect(done()).toBe(1);
    // The next run has a tale of its own.
    chronicle.begin();
    pass(5);
    chronicle.finish();
    pass(1);
    expect(done()).toBe(2);
  });

  it("tells in the ring of a full house, and of who steps out of the mirror in the last round", () => {
    const { chronicle, pass } = run();
    chronicle.begin();
    pass(12);
    chronicle.hear("arenaCall", 0, 0, 9);
    pass(12);
    chronicle.hear("arenaCheer");
    pass(12);
    chronicle.hear("arenaCall", 0, 0, 10);
    pass(12);
    chronicle.hear("victory");
    pass(5);
    expect(chronicle.story.map(({ title }) => title)).toEqual([
      "聖騎士出陣",
      "滿堂喝采",
      "鏡中之我走出鏡面",
      "大敗鏡中之我",
    ]);
  });

  it("tells of a night at the camp by what was lost and who fell, to daybreak", () => {
    const { chronicle, pass, session } = run();
    session.raid.on = true;
    chronicle.begin();
    pass(12);
    chronicle.hear("raidFalls", 0, 0, POST_IDS.indexOf("den"));
    pass(12);
    chronicle.hear("raidCarried");
    pass(12);
    chronicle.hear("raidBroken");
    pass(12);
    chronicle.hear("raidDawn");
    chronicle.hear("victory");
    pass(5);
    expect(chronicle.story.map(({ title }) => title)).toEqual([
      "聖騎士守夜",
      "賭坊失守",
      "營火續命",
      "擒王退敵",
      "天亮火明",
    ]);
    expect(chronicle.ending).toBe("won");
  });

  it("…or until the fire is out", () => {
    const { chronicle, pass, session } = run();
    session.raid.on = true;
    chronicle.begin();
    pass(12);
    chronicle.hear("raidOut");
    pass(5);
    expect(chronicle.story.map(({ title }) => title)).toEqual(["聖騎士守夜", "營火熄滅"]);
    expect(chronicle.ending).toBe("lost");
  });

  it("tells of the sand table by the formations that were broken, and whoever has three stars", () => {
    const { chronicle, pass, session } = run();
    session.sand.on = true;
    chronicle.begin();
    pass(12);
    chronicle.hear("sandMerge", 0, 0, 2);
    pass(12);
    session.sand.board.pieces.push({ type: "footman", star: 3 }, { type: "priest", star: 1 });
    chronicle.hear("sandMerge", 0, 0, 3);
    pass(12);
    chronicle.hear("sandBroken", 0, 0, 7);
    pass(12);
    chronicle.hear("victory");
    pass(5);
    expect(chronicle.story.map(({ title }) => title)).toEqual([
      "聖騎士擺陣",
      "步兵三星成軍",
      "破七星北斗陣",
      "十陣盡破",
    ]);
  });

  it("does not mistake another world for the field", () => {
    const { chronicle, pass, session } = run();
    chronicle.begin();
    pass(12);
    chronicle.hear("fuse");
    chronicle.hear("riftEnter");
    session.rift.inside = true;
    pass(12);
    session.rift.inside = false;
    pass(12);
    // (Out again before there was anything to see.)
    chronicle.hear("riftEnter", 0, 0, 1);
    pass(12);
    expect(chronicle.story.map(({ id }) => id)).toEqual(["start", "rift"]);
  });

  it("remembers the greatest blow of a run, and only that one", () => {
    const { chronicle, pass, session } = run();
    const strike = (many: number) => {
      session.kills += many;
      pass(10);
    };
    chronicle.begin();
    pass(5);
    for (const many of [10, 30, 33, 41, 28]) strike(many);
    // (As many again, but one by one.)
    for (let k = 0; k < 60; k++) {
      session.kills++;
      pass(0.1);
    }
    expect(chronicle.story.map(({ title }) => title)).toEqual(["聖騎士出陣", "一瞬斬敵四十一"]);
  });
});
