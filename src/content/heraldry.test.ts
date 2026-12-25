import { describe, expect, it } from "vitest";
import { emptySave, type SaveData } from "../meta/Progress";
import { seededRng } from "../util/rng";
import { BANNER_ICONS } from "./bannerIcons";
import { EMBLEM_ROWS } from "./emblems";
import {
  blazonCode,
  DYE_IDS,
  DYES,
  earned,
  EMBLEM_IDS,
  EMBLEMS,
  FIRST_BLAZON,
  missing,
  PARTS,
  PATTERN_IDS,
  PATTERNS,
  readBlazon,
  rollBlazon,
  SHAPE_IDS,
  SHAPES,
  type Blazon,
} from "./heraldry";

const TABLES = { SHAPES, PATTERNS, DYES, EMBLEMS };

/** Something of everything, so that every part and every number is met. */
const MANY: Blazon[] = Array.from({ length: 40 }, (_, k) => ({
  shape: SHAPE_IDS[k % SHAPE_IDS.length],
  pattern: PATTERN_IDS[k % PATTERN_IDS.length],
  field: DYE_IDS[k % DYE_IDS.length],
  second: DYE_IDS[(k + 3) % DYE_IDS.length],
  mark: DYE_IDS[(k + 7) % DYE_IDS.length],
  emblem: EMBLEM_IDS[k % EMBLEM_IDS.length],
}));

const saveWith = (change: (save: SaveData) => void): SaveData => {
  const save = emptySave();
  change(save);
  return save;
};

/** How far two colours are from each other. */
const apart = (a: number, b: number) =>
  Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));

describe("what a banner is sewn of", () => {
  it("numbers and names every part once in its table", () => {
    for (const table of Object.values(TABLES)) {
      const parts = Object.values(table);
      expect(new Set(parts.map(({ no }) => no)).size).toBe(parts.length);
      expect(new Set(parts.map(({ name }) => name)).size).toBe(parts.length);
      expect(parts.filter(({ no }) => !Number.isInteger(no) || no < 1 || no > 99)).toEqual([]);
    }
  });

  it("draws every emblem on 15 by 15 dots of the three shades, and no two alike", () => {
    const wrong = EMBLEM_IDS.filter((id) => {
      const rows = EMBLEM_ROWS[id];
      return rows.length !== 15 || rows.some((row) => !/^[.mdl]{15}$/.test(row));
    });
    expect(wrong).toEqual([]);
    expect(new Set(EMBLEM_IDS.map((id) => EMBLEM_ROWS[id].join())).size).toBe(EMBLEM_IDS.length);
    expect(EMBLEM_IDS.filter((id) => !EMBLEM_ROWS[id].join("").includes("m"))).toEqual(["none"]);
  });

  it("has well-formed signs for the workshop", () => {
    const flaws = Object.entries(BANNER_ICONS).filter(([, { rows, palette }]) => {
      const colours = new Set([".", ...Object.keys(palette)]);
      return rows.some((row) => row.length !== rows[0].length || [...row].some((dot) => !colours.has(dot)));
    });
    expect(flaws).toEqual([]);
  });

  it("keeps its dyes apart, so that a banner is told by its colours", () => {
    const close = DYE_IDS.flatMap((a, k) =>
      DYE_IDS.slice(k + 1)
        .filter((b) => apart(DYES[a].color, DYES[b].color) < 32)
        .map((b) => `${a}/${b}`),
    );
    expect(close).toEqual([]);
  });
});

describe("the code of a banner", () => {
  it("reads back as the banner it was written from", () => {
    expect(blazonCode(FIRST_BLAZON)).toBe("1.1.03.02.05.02");
    expect(MANY.map((blazon) => readBlazon(blazonCode(blazon)))).toEqual(MANY);
  });

  it("stands for nothing once it is broken, or names a part there is not", () => {
    const good = blazonCode(FIRST_BLAZON);
    const broken = [null, undefined, 7, {}, "", "1.1.03", `${good}.01`, "a.b.c.d.e.f", "-1.1.03.02.05.02"];
    const unknown = ["0.1.03.02.05.02", "1.99.03.02.05.02", "1.1.99.02.05.02", "1.1.03.02.05.99"];
    expect([...broken, ...unknown].filter((code) => readBlazon(code) !== null)).toEqual([]);
    // (Copied by hand there may be a blank before or after it.)
    expect(readBlazon(` ${good} `)).toEqual(FIRST_BLAZON);
  });
});

describe("the parts that are earned", () => {
  it("has enough to sew with from the start, and tells in one line how to get each of the others", () => {
    const save = emptySave();
    for (const table of Object.values(TABLES))
      expect(Object.values(table).filter((part) => earned(part, save)).length).toBeGreaterThanOrEqual(4);
    expect(missing(FIRST_BLAZON, save)).toEqual([]);
    const lines = PARTS.flatMap(({ deed }) => (deed ? [deed.text] : []));
    expect(lines.length).toBeGreaterThan(25);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.filter((line) => line.length > 18)).toEqual([]);
  });

  it("follows the deeds the save knows", () => {
    const deeds: [name: string, change: (save: SaveData) => void][] = [
      [SHAPES.tattered.name, (s) => s.achievements.push("legacyRaise")],
      [SHAPES.forked.name, (s) => (s.ranks.abyss = 1)],
      [SHAPES.gonfalon.name, (s) => (s.tower.best.thane = 5)],
      [SHAPES.toothed.name, (s) => (s.march.wins = 1)],
      [PATTERNS.cross.name, (s) => s.heroWins.push("paladin")],
      [PATTERNS.rays.name, (s) => (s.daily.wins = 1)],
      [PATTERNS.checks.name, (s) => (s.board.done = 10)],
      [PATTERNS.scales.name, (s) => s.stable.tamed.push("boneGolem")],
      [DYES.rouge.name, (s) => (s.rivals.beaten = 1)],
      [DYES.teal.name, (s) => (s.records.totalKills = 10_000)],
      [DYES.apricot.name, (s) => (s.endlessBest["thane/abyss"] = { seconds: 1200, kills: 5 })],
      [EMBLEMS.crown.name, (s) => s.cleared.push("citadel")],
      [EMBLEMS.stag.name, (s) => s.cleared.push("forest")],
      [EMBLEMS.hammer.name, (s) => (s.forge.level = 3)],
      [EMBLEMS.dice.name, (s) => s.heroWins.push("gambler")],
      [EMBLEMS.horseshoe.name, (s) => s.mounts.push("magmaColossus")],
    ];
    const won = deeds.map(([, change]) => {
      const save = saveWith(change);
      return PARTS.filter((part) => part.deed && earned(part, save)).map(({ name }) => name);
    });
    expect(won).toEqual(deeds.map(([name]) => [name]));
  });

  it("names what a banner needs that is not there yet, each once", () => {
    const wanted: Blazon = { ...FIRST_BLAZON, shape: "forked", field: "gilt", mark: "gilt", emblem: "crown" };
    const names = (save: SaveData) => missing(wanted, save).map(({ name }) => name);
    expect(names(emptySave())).toEqual([SHAPES.forked.name, DYES.gilt.name, EMBLEMS.crown.name]);
    expect(names(saveWith((s) => (s.ranks.citadel = 5)))).toEqual([EMBLEMS.crown.name]);
  });
});

describe("the dice", () => {
  it("sews with what there is, always with an emblem that stands out, and seldom the same twice", () => {
    const save = emptySave();
    const rolled = Array.from({ length: 400 }, (_, k) => rollBlazon(save, seededRng(k)));
    expect(rolled.filter((blazon) => missing(blazon, save).length > 0)).toEqual([]);
    expect(rolled.filter(({ emblem }) => emblem === "none")).toEqual([]);
    const dull = rolled.filter(
      ({ field, second, mark }) =>
        mark === field || second === field || apart(DYES[mark].color, DYES[field].color) < 60,
    );
    expect(dull).toEqual([]);
    expect(new Set(rolled.map(blazonCode)).size).toBeGreaterThan(380);
  });
});
