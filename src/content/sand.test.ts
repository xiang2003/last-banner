import { describe, expect, it } from "vitest";
import { ARMY } from "./army";
import { ENEMIES, type EnemyDef, type EnemyId } from "./enemies";
import { HERO_IDS, HEROES } from "./heroes";
import type { PixelArt } from "./icons";
import {
  ARRAYS,
  foesAt,
  landOf,
  SAND,
  SAND_GRADES,
  SAND_LANDS,
  SEAT_DEFS,
  SEATS,
  tableBoosts,
  TACTIC,
  TACTIC_IDS,
  TACTICS,
} from "./sand";
import { COIN_ICON, DRUM_ICON, LINEUP_ICON, SAND_ICON, TACTIC_ICONS } from "./sandIcons";
import { STAGE_IDS } from "./stages";
import { HOSTS } from "./throne";
import { PASSIVES, WEAPONS } from "./upgrades";

const DEFS = ENEMIES as Readonly<Record<EnemyId, EnemyDef>>;
const LANDS = ["graveyard", "abyss", "citadel"] as const;

/** What is wrong with a drawing: rows of another width than the first, cells without a colour. */
const flaws = (name: string, { rows, palette }: PixelArt): string[] => [
  ...rows.filter((row) => row.length !== rows[0].length).map((row) => `${name}: ${row}`),
  ...[...new Set(rows.join("").replaceAll(".", ""))]
    .filter((cell) => palette[cell] === undefined)
    .map((cell) => `${name}: no colour ${cell}`),
];

describe("the sand table's numbers", () => {
  it("say something for every formation, and for every level of the tent", () => {
    expect(ARRAYS).toHaveLength(SAND.waves);
    expect(SAND.life).toHaveLength(SAND.waves);
    expect(SAND.arms).toHaveLength(SAND.places.length);
    expect(SAND.grows).toHaveLength(SAND.places.length - 1);
    expect(SAND.places.every((n, k) => k === 0 || n === SAND.places[k - 1] + 1)).toBe(true);
    expect(SAND.grows.every((n, k) => k === 0 || n > SAND.grows[k - 1])).toBe(true);
    // (A full table and every place beside it: the army can be no bigger than that.)
    const most = SAND.places.at(-1)! + TACTIC.tent + Math.max(...HERO_IDS.map((id) => SEATS[id].places ?? 0));
    expect(most).toBeLessThanOrEqual(ARMY.maxSoldiers);
    expect(most + 1).toBeLessThan(SAND.cols * SAND.rows);
  });

  it("have a weapon's last level for the biggest tent, and not before", () => {
    const top = Math.max(...Object.values(WEAPONS).map(({ levels }) => levels.length));
    expect(SAND.arms.at(-1)).toBe(top);
    expect(SAND.arms[SAND.shaped - 1]).toBe(top);
    expect(SAND.arms[SAND.shaped - 2]).toBeLessThan(top);
  });

  it("make each grade harder than the one before, and worth more", () => {
    for (let k = 1; k < SAND_GRADES.length; k++) {
      const [was, is] = [SAND_GRADES[k - 1], SAND_GRADES[k]];
      expect(is.hp).toBeGreaterThan(was.hp);
      expect(is.hurt).toBeGreaterThan(was.hurt);
      expect(is.retries).toBeLessThan(was.retries);
      expect(is.merit).toBeGreaterThan(was.merit);
    }
    // (As much as on the throne: 戰功 had been running over.)
    expect(Math.max(...SAND_GRADES.map(({ merit }) => merit))).toBeLessThanOrEqual(60);
  });

  it("leave a stratagem for every draft, with others to choose from", () => {
    expect(TACTIC_IDS.length).toBeGreaterThanOrEqual(SAND.drafts.length + SAND.choices - 1);
    expect(Math.max(...SAND.drafts)).toBeLessThan(SAND.waves);
  });
});

describe("whose people stand there", () => {
  it("are one land's for three formations, the next one's for three, and the last one's to the end", () => {
    const card = { grade: 0, lands: LANDS };
    expect(Array.from({ length: SAND.waves }, (_, k) => landOf(card, k + 1))).toEqual([
      ...Array<string>(3).fill("graveyard"),
      ...Array<string>(3).fill("abyss"),
      ...Array<string>(4).fill("citadel"),
    ]);
  });

  it("are all of them loaded before one sits down", () => {
    const foes = foesAt({ grade: 0, lands: ["forest", "forest", "frost"] });
    expect(new Set(foes).size).toBe(foes.length);
    for (const land of ["forest", "frost"] as const) {
      const { roles, master } = HOSTS[land];
      expect(foes).toEqual(expect.arrayContaining([...Object.values(roles), master]));
    }
  });

  it("have a weight for every land", () => {
    expect(Object.keys(SAND_LANDS).toSorted()).toEqual([...STAGE_IDS].toSorted());
    for (const { hp, hurt, master, wrath } of Object.values(SAND_LANDS))
      for (const v of [hp, hurt, master, wrath]) {
        expect(v).toBeGreaterThan(0.5);
        expect(v).toBeLessThan(2.1);
      }
    for (const land of STAGE_IDS) expect(DEFS[HOSTS[land].master].boss).toBe(true);
  });

  it("bring nothing from the camp, but whoever the lands have sent", () => {
    const boosts = tableBoosts(STAGE_IDS);
    expect(boosts.heroHpMul).toBe(1);
    expect(boosts.rerolls).toBe(0);
    expect(boosts.factions.length).toBeGreaterThan(tableBoosts([]).factions.length);
  });
});

describe("the heroes at the table", () => {
  it("are told of by what they are worth there", () => {
    const long = HERO_IDS.filter((id) => SEATS[id].text.length <= 10 || SEATS[id].text.length > 60);
    expect(long).toEqual([]);
    expect(SEATS.commander.text).toContain(`多站 ${SEATS.commander.places} 名兵`);
    expect(SEATS.lich.text).toContain(`最多 ${SEATS.lich.risen} 名`);
    const { frenzy } = SEAT_DEFS.blademaster;
    expect(SEATS.blademaster.text).toContain(`每打倒 ${frenzy!.every} 名敵人狂暴 ${frenzy!.seconds} 秒`);
    expect(SEATS.blademaster.text).toContain(`−${Math.round((1 - frenzy!.cooldownMul) * 100)}%`);
    expect(SEATS.paladin.text).toContain(
      `−${Math.round((1 - SEAT_DEFS.paladin.guard!.damageTakenMul) * 100)}%`,
    );
    expect(SEATS.thane.text).toContain(`−${HEROES.thane.steadfast.armor}`);
  });

  it("are themselves in everything that is not said", () => {
    for (const id of HERO_IDS) expect(SEAT_DEFS[id]).toEqual({ ...HEROES[id], ...SEATS[id].def });
    // The guard reaches from one corner of the table to the other squares.
    const wide = Math.hypot(SAND.cols - 1, SAND.rows - 1) * SAND.cell;
    expect(SEAT_DEFS.paladin.guard!.radius).toBeGreaterThanOrEqual(wide);
  });
});

describe("the words and the drawings of the table", () => {
  it("are well-formed, and no two alike", () => {
    const all = Object.entries({ SAND_ICON, COIN_ICON, DRUM_ICON, LINEUP_ICON, ...TACTIC_ICONS });
    expect(all.flatMap(([id, art]) => flaws(id, art))).toEqual([]);
    expect(Object.keys(TACTIC_ICONS).toSorted()).toEqual([...TACTIC_IDS].toSorted());
    const drawings = TACTIC_IDS.map((id) => TACTIC_ICONS[id].rows.join("\n"));
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it("are short, and of one name each", () => {
    const names = [...ARRAYS, ...Object.values(TACTICS)].map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    expect(ARRAYS.filter(({ name, hint }) => !name.endsWith("陣") || hint.length > 20)).toEqual([]);
    expect(Object.values(TACTICS).filter(({ text }) => text.length > 30)).toEqual([]);
  });

  it("teach only what there is to be learnt", () => {
    const taught = Object.values(TACTICS).flatMap(({ teaches }) => teaches ?? []);
    expect(taught.filter((id) => !(id in PASSIVES))).toEqual([]);
    expect(taught).toHaveLength(3);
  });
});
