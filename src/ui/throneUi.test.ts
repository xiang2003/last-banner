import { describe, expect, it } from "vitest";
import { STAGE_IDS } from "../content/stages";
import { CARD_IDS, HOSTS } from "../content/throne";
import type { Culprit, ThroneRecord } from "../game/throne/Throne";
import { inNight, play, step, wait } from "../test-support/throneRun";
import { endTitle, modeName, runRecord, summaryLine } from "./runRecord";
import { cardWords } from "./throne/cardFace";
import { culpritName, nightLine, nightText, nightTitle } from "./throneUi";

const DEVICE = { version: "2.0.0", width: 1280, height: 900, touch: false };

const night = (over: Partial<ThroneRecord> = {}): ThroneRecord => ({
  grade: 1,
  land: "swamp",
  hero: "banner",
  felled: true,
  dawn: false,
  seconds: 201,
  watch: 3,
  left: 0,
  level: 14,
  cards: 41,
  sent: 312,
  called: false,
  inPerson: false,
  harm: [
    { by: "mob", hp: 300 },
    { by: "art", hp: 100 },
  ],
  ...over,
});

describe("how a night is told of", () => {
  it("says who has won it", () => {
    expect(nightTitle(night())).toBe("英雄殞落！");
    expect(nightTitle(night({ felled: false, dawn: true }))).toBe("天亮了");
    // (Later than the sun usually rises, but 長夜 was decreed.)
    expect(nightTitle(night({ felled: false, seconds: 310 }))).toBe("離座");
  });

  it("puts it in a line, and says how much he had left", () => {
    expect(nightLine(night())).toBe("四更　用時 03:21　出牌 41 張");
    expect(nightLine(night({ felled: false, left: 0.401 }))).toBe(
      "四更　用時 03:21　出牌 41 張　他還剩 41% 生命",
    );
  });

  it("writes down who has hurt him, by the names they have in that land", () => {
    const lines = nightText(night());
    expect(lines[0]).toBe("獵物：身經百戰的掌旗官（等級 14）　戰場：毒沼");
    expect(lines.at(-2)).toMatch(/300（75%）$/);
    expect(lines.at(-1)).toMatch(/100（25%）$/);
    expect(nightText(night({ harm: [] })).join("")).not.toContain("誰傷了他");
  });

  it("has a name for whatever can hurt him, everywhere", () => {
    const all: Culprit[] = [...CARD_IDS, "master", "burst"];
    for (const land of STAGE_IDS)
      expect(all.filter((by) => !/^[一-鿿・]{2,6}$/.test(culpritName(by, land)))).toEqual([]);
  });
});

describe("a card in words", () => {
  it("names those it sends in that land, and what they do there", () => {
    const { throne } = inNight();
    expect(cardWords(throne, "caster")).toEqual(["死靈法師", "祭司。一名精英，倒下的人會再站起來"]);
    expect(cardWords(throne, "mob")[0]).toBe("掘墓人 ×12");
    throne.realm = HOSTS.forest;
    expect(cardWords(throne, "caster")).toEqual(["風琴師", `祭司。${HOSTS.forest.words!.caster}`]);
    expect(cardWords(throne, "art")[0]).toBe("荊棘籠");
    expect(cardWords(throne, "line")[1]).toBe("陣線。橫著排開，擋住去路");
  });
});

describe("the end of a night on the throne", () => {
  it("is told the same on the screen and in the copied record", () => {
    const run = inNight({ grade: 1 }, "abyss", "paladin");
    play(run, "line", 5);
    wait(run, 2, undefined, true);
    run.hero.takeDamage(1e6, run.time.value + 10);
    step(run);
    step(run);
    expect(modeName(run.session)).toBe("換你當魔王");
    expect(endTitle(run.session)).toBe("英雄殞落！");
    expect(summaryLine(run.session)).toContain("一更　用時 00:02　出牌 1 張");
    const lines = runRecord(run.session, null, DEVICE).split("\n");
    expect(lines[0]).toBe("《殘旗》2.0.0　換你當魔王　英雄殞落！");
    expect(lines[1]).toMatch(/^獵物：身經百戰的聖騎士/);
    // (Nothing of his own damage and army: he was the prey.)
    expect(lines.some((l) => l.startsWith("武器："))).toBe(false);
  });
});
