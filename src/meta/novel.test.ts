import { describe, expect, it } from "vitest";
import { MOMENTS, type Ending, type MomentId } from "../content/chronicle";
import { HERO_IDS, HEROES, type HeroId } from "../content/heroes";
import {
  BARE_HALVES,
  chapterName,
  COUPLETS,
  ENTRANCES,
  FIRST_HALVES,
  OPENINGS,
  PLAIN_HALVES,
  SECOND_HALVES,
  TELLINGS,
  VERSES,
  VOLUME,
  volumeName,
  type Deed,
  type NovelWay,
} from "../content/novel";
import { TALE_WORDS } from "../content/novelTales";
import { WAY_WORDS } from "../content/novelWays";
import { STAGE_IDS, STAGES } from "../content/stages";
import { chapterText, NovelShelf, tellRun, titleOf, toldOf } from "./novel";
import type { Chapter, NovelRun } from "./novel";
import type { Chest } from "./Shelf";

const ENDINGS: readonly Ending[] = ["won", "lost", "home"];
const WAYS = Object.keys(WAY_WORDS) as NovelWay[];
/** Moments that only say how it began and ended: the chapter says so itself. (A hero's story has words of its own.) */
const FRAME = new Set<MomentId>([
  ...(["start", "lost", "won", "home", "felled", "seated", "swept", "keeps"] as const),
  ...(["daybreak", "firedead", "dawn", "risen", "told", "untold", "page"] as const),
]);

const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const deed = (id: MomentId, who: string, at = 0): Deed => ({ id, who, at });
const DEEDS: readonly Deed[] = [
  deed("start", "聖騎士"),
  deed("feat", "二十六", 40),
  deed("boss", "掘墓人", 90),
  deed("slain", "掘墓人", 110),
  deed("feat", "三十一", 130),
  deed("omen", "流星雨", 150),
  deed("joined", "白馬義從", 170),
  deed("legacy", "聖騎士", 180),
  deed("evolve", "", 190),
  deed("brink", "", 200),
  deed("ploy", "調虎離山", 220),
  deed("rift", "水墨江山", 240),
  deed("boss", "死亡騎士", 280),
  deed("slain", "死亡騎士", 300),
  deed("won", "死亡騎士", 300),
];
const RUN: NovelRun = {
  hero: "paladin",
  stage: "graveyard",
  way: null,
  ending: "won",
  endless: false,
  seconds: 303,
  kills: 1204,
  level: 23,
  school: "",
  weapon: "飛斧",
  soldiers: ["弓手", "步兵"],
  best: { name: "弓手", share: 34 },
  deeds: DEEDS,
};
const whole = ({ text, last }: Pick<Chapter, "text" | "last">) => text.flat().join("") + last;

describe("殘旗演義: the words", () => {
  it("has a way to tell of everything that happens between the first and the last of a run", () => {
    const silent = (Object.keys(MOMENTS) as MomentId[]).filter((id) => !TELLINGS[id] && !FRAME.has(id));
    expect(silent).toEqual([]);
  });

  it("writes verses of four lines of seven, and couplets of two that are as long as each other", () => {
    const lines = Object.values(VERSES).flat();
    expect(lines.filter((line) => line.length !== 7)).toEqual([]);
    expect(Object.keys(VERSES).toSorted()).toEqual([...STAGE_IDS, ...WAYS].toSorted());
    expect(Object.keys(OPENINGS).toSorted()).toEqual([...STAGE_IDS, ...WAYS].toSorted());
    expect(Object.keys(ENTRANCES).toSorted()).toEqual([...HERO_IDS].toSorted());
    const couplets = [
      ...Object.values(COUPLETS).flat(),
      ...Object.values(WAY_WORDS).flatMap(({ couplets: own }) => Object.values(own ?? {})),
    ];
    expect(couplets.filter(([a, b]) => a.length !== 7 || b.length !== 7)).toEqual([]);
  });

  it("finds two halves of one length for every hero, place and ending, whatever was done", () => {
    const wrong: string[] = [];
    const second = (Object.keys(SECOND_HALVES) as MomentId[]).map((id) => deed(id, "死亡騎士"));
    for (const hero of HERO_IDS)
      for (const way of [null, ...WAYS])
        for (const stage of way ? (["graveyard"] as const) : STAGE_IDS)
          for (const ending of ENDINGS)
            for (const deeds of [[], ...second.map((d) => [d])]) {
              const run = { ...RUN, hero, way, stage, ending, deeds };
              const title = titleOf(run, new Set(), dice(7));
              if (title?.[0].length !== title?.[1].length || !title)
                wrong.push(`${hero} ${way ?? stage} ${ending}`);
            }
    expect(wrong).toEqual([]);
  });

  it("names the place in the title wherever the best that was done allows it", () => {
    const named = HERO_IDS.flatMap((hero) =>
      STAGE_IDS.map((stage) =>
        titleOf({ ...RUN, hero, stage }, new Set(), dice(3))[0].includes(STAGES[stage].name),
      ),
    );
    expect(named.filter(Boolean).length / named.length).toBeGreaterThan(0.9);
  });

  it("has a plain second half of every length a first one can have", () => {
    const firsts = HERO_IDS.flatMap((id) => {
      const { name } = HEROES[id];
      return [
        ...FIRST_HALVES.flatMap((half) => STAGE_IDS.map((stage) => half(name, STAGES[stage].name))),
        ...BARE_HALVES.map((half) => half(name)),
        ...WAYS.flatMap((way) => WAY_WORDS[way].firsts.map((half) => half(name))),
      ];
    });
    const shortest = Math.min(...firsts.map((f) => f.length));
    for (const ending of ENDINGS) {
      const lengths = PLAIN_HALVES[ending].map((half) => half.length);
      expect(new Set(lengths).size).toBe(lengths.length);
      expect(Math.min(...lengths)).toBeLessThanOrEqual(shortest);
      expect(Math.max(...lengths)).toBeGreaterThanOrEqual(13);
    }
  });
});

describe("殘旗演義: a chapter", () => {
  it("tells of the best that was done, in its order, and of one great blow only", () => {
    const told = toldOf(DEEDS);
    expect(told).toHaveLength(8);
    expect(told.filter(({ id }) => id === "feat")).toEqual([DEEDS[4]]);
    expect(told).toEqual(DEEDS.filter((d) => told.includes(d)));
    expect(told).toContain(DEEDS[13]);
    expect(told).not.toContain(DEEDS[0]);
  });

  it("says who, where, how long and how many, and what they fought with", () => {
    const chapter = tellRun(RUN, 12, new Set(), dice(5));
    const text = whole(chapter);
    for (const word of [
      "聖騎士",
      "亡者墓園",
      "五分三秒".replace("分", "分零"),
      "一千二百零四",
      "飛斧",
      "弓手",
      "三成",
    ])
      expect(text).toContain(word);
    expect(text).toContain("二十三級");
    expect(text.endsWith("，且聽下回分解。")).toBe(true);
    expect(chapter.text.flat()).toContain(chapter.best);
    expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it("calls a boss of the hero's own name a false one, and the hero's old banner their own", () => {
    const deeds = [deed("slain", "巫妖王"), deed("legacy", "巫妖王")];
    const text = whole(tellRun({ ...RUN, hero: "lich", deeds }, 1, new Set(), dice(9)));
    expect(text).toContain("假巫妖王");
    expect(text).toContain("自己");
  });

  it("is never the same twice running, and no title stands in the book twice while there is another", () => {
    const rng = dice(11);
    const used = new Set<string>();
    const titles = Array.from({ length: 20 }, () => {
      const { title } = tellRun(RUN, 1, used, rng);
      used.add(title.join(""));
      return title.join("");
    });
    expect(new Set(titles).size).toBe(20);
  });

  it("is told of every way a run can go, at a length one can read", () => {
    const lengths: number[] = [];
    const tales: number[] = [];
    for (const hero of HERO_IDS)
      for (const way of [null, ...WAYS])
        for (const ending of ENDINGS) {
          const text = whole(tellRun({ ...RUN, hero, way, ending, endless: !way }, 3, new Set(), dice(21)));
          expect(text).not.toMatch(/undefined|null|NaN|。。|，，|，。/);
          (way === "tale" ? tales : lengths).push(text.length);
        }
    // (A story broken off at once is soon told.)
    expect(Math.min(...tales)).toBeGreaterThan(120);
    expect(Math.min(...lengths)).toBeGreaterThan(250);
    expect(Math.max(...lengths)).toBeLessThan(800);
  });

  it("says nothing twice in the same words, however often it was done", () => {
    const names = [..."甲乙丙丁戊己庚辛壬癸"];
    for (const id of Object.keys(TELLINGS) as MomentId[])
      for (const way of [null, "arena", "throne", "sand", "raid"] as const) {
        const deeds = names.map((who, at) => deed(id, who, at * 20));
        const { text } = tellRun({ ...RUN, way, deeds }, 1, new Set(), dice(names.length));
        // (Without the names, and without what joins them to the sentence before.)
        const ends = text
          .slice(1, -1)
          .flat()
          .map((line) => line.replaceAll(/[甲乙丙丁戊己庚辛壬癸]/g, "").slice(-12));
        expect(ends.length).toBeGreaterThan(0);
        expect(new Set(ends).size).toBe(ends.length);
      }
  });

  it("is told even when nothing was done, and with nothing in hand", () => {
    const bare = { ...RUN, deeds: [], weapon: "", soldiers: [], best: null, ending: "home" as const };
    const chapter = tellRun(bare, 1, new Set(), dice(2));
    expect(chapter.best).toBe("");
    expect(chapter.text).toHaveLength(2);
    expect(whole(chapter)).not.toContain("慣使");
  });

  it("can be handed on as plain text", () => {
    const text = chapterText("殘旗演義", tellRun(RUN, 12, new Set(), dice(5)));
    expect(text.startsWith("《殘旗演義》第十二回\n聖騎士")).toBe(true);
    expect(text).toContain("正是：");
  });
});

/** A shelf that forgets everything when the test is over. */
const chest = (): Chest<Chapter> => {
  const kept = new Map<number, Chapter>();
  return {
    all: () => Promise.resolve([...kept.values()]),
    put: (one) => Promise.resolve(kept.set(one.id, one)),
    remove: (id) => Promise.resolve(kept.delete(id)),
  };
};

const tale = (hero: HeroId, ending: Ending, times: number) =>
  tellRun(
    {
      ...RUN,
      hero,
      way: "tale",
      ending,
      deeds: Array.from({ length: times }, (_, k) => deed("page", "重燃一燈", k)),
    },
    3,
    new Set(),
    dice(5),
  );

describe("殘旗演義: a hero's story", () => {
  it("says once what was done many times, and how many", () => {
    for (const hero of HERO_IDS) {
      const { text, best } = tale(hero, "won", 8);
      const lines = text.flat();
      expect(new Set(lines).size).toBe(lines.length);
      expect(lines).toContain(best);
      expect(text).toHaveLength(4);
    }
    expect(tale("paladin", "won", 8).text.flat().join("")).toContain("前後重燃八回");
    expect(tale("banner", "won", 2).text.flat().join("")).toContain("前後收攏了兩處弟兄");
  });

  it("does not tell of an end it did not come to", () => {
    for (const hero of HERO_IDS) {
      const name = HEROES[hero].name;
      const { won, scene, deed: done } = TALE_WORDS[hero];
      const lost = tale(hero, "lost", 0).text.flat();
      expect(lost).toContain(scene(name));
      expect(lost).not.toContain(won(name));
      expect(lost).not.toContain(done(name, "零"));
    }
  });
});

describe("殘旗演義: the book", () => {
  it("numbers them on, one volume after another, and keeps the last volume", async () => {
    const shelf = new NovelShelf(chest());
    const write = (id: number) =>
      shelf.add((n, used) => ({
        ...tellRun({ ...RUN, deeds: [] }, n, used, dice(id + 1)),
        id,
        seal: "大捷",
      }));
    const ids = Array.from({ length: VOLUME + 2 }, (_, k) => k + 1);
    // (One after the other: each is numbered after the last one on the shelf.)
    await ids.reduce(async (before, id) => {
      await before;
      await write(id);
    }, Promise.resolve());
    const list = await shelf.list();
    expect(list).toHaveLength(VOLUME);
    expect([list[0].n, list.at(-1)!.n]).toEqual([VOLUME + 2, 3]);
    expect([chapterName(12), volumeName(1), volumeName(VOLUME), volumeName(VOLUME + 1)]).toEqual([
      "第十二回",
      "卷一",
      "卷一",
      "卷二",
    ]);
  });
});
