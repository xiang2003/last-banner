import { describe, expect, it } from "vitest";
import { NO_BOOSTS, type RunBoosts } from "./armory";
import { inWords } from "./chronicle";
import { ENEMIES, type EnemyDef, type EnemyId } from "./enemies";
import { ENEMY_ARTS } from "./enemyArts";
import { HERO_IDS } from "./heroes";
import type { PixelArt } from "./icons";
import { stageEnemies } from "./stageEnemies";
import { STAGE_IDS, STAGES } from "./stages";
import {
  CARD_IDS,
  CARDS,
  EDICT,
  EDICT_IDS,
  EDICTS,
  GRADES,
  HOSTS,
  LAND_ARTS,
  PREY,
  preyBoosts,
  STRATAGEMS_A_NIGHT,
  THRONE,
  TRICKS,
  WATCH_NAMES,
  type RoleId,
} from "./throne";
import {
  ART_ICONS,
  CARD_ICONS,
  EDICT_ICONS,
  FANGS,
  MASTER_ARROW,
  POWER_ICON,
  PREY_ARROW,
  SUN_ICON,
  THRONE_ICON,
} from "./throneIcons";
import { THRONE_COACH, THRONE_COACH_PAD, THRONE_LINES } from "./throneLines";

const DEFS = ENEMIES as Readonly<Record<EnemyId, EnemyDef>>;
const GREAT: ReadonlySet<string> = new Set<RoleId>(["caster", "giant", "captain"]);
/** 1.2 as "20%". */
const more = (v: number) => `${Math.round((v - 1) * 100)}%`;
const numbers = (boosts: RunBoosts) => Object.entries(boosts).filter(([, v]) => typeof v === "number");

describe("the lands' own people", () => {
  it("are known on their battlefield, and none has two parts to play", () => {
    for (const land of STAGE_IDS) {
      const { roles, master } = HOSTS[land];
      const all = Object.values(roles);
      expect(new Set(all).size).toBe(all.length);
      const known = new Set(stageEnemies(land, true, STAGE_IDS));
      expect({ land, strangers: all.filter((id) => !known.has(id)) }).toEqual({ land, strangers: [] });
      expect(master).toBe(STAGES[land].finalBoss);
    }
  });

  it("are elites where one of them is a band by himself, and nowhere else", () => {
    for (const { roles } of Object.values(HOSTS))
      for (const [role, id] of Object.entries(roles)) {
        const great = GREAT.has(role);
        expect({ id, great: DEFS[id].elite === true }).toEqual({ id, great });
        expect(CARDS[role as RoleId].band === 1).toBe(great);
      }
  });

  it("do what their card says of them, or it says something else in that land", () => {
    for (const [land, { roles, words }] of Object.entries(HOSTS)) {
      const { behavior, raiseCount = 0 } = DEFS[roles.caster];
      const raises = behavior === "summoner" && raiseCount > 0;
      expect({ land, raises }).toEqual({ land, raises: words?.caster === undefined });
      const leaps = ENEMY_ARTS[roles.riders]?.kind === "leap";
      expect({ land, leaps }).toEqual({ land, leaps: words?.riders !== undefined });
      expect(DEFS[roles.riders].behavior).toBe("charger");
      expect(DEFS[roles.archers].behavior).toBe("shooter");
    }
  });

  it("have an art each, no two the same", () => {
    const arts = STAGE_IDS.map((land) => HOSTS[land].art);
    expect(new Set(arts).size).toBe(STAGE_IDS.length);
    expect(Object.keys(LAND_ARTS).toSorted()).toEqual(arts.toSorted());
  });
});

describe("the cards", () => {
  it("of the first watch are enough for a hand", () => {
    const first = CARD_IDS.filter((id) => CARDS[id].from === 0);
    const lie = first.reduce((sum, id) => sum + Math.min(2, CARDS[id].copies), 0);
    expect(lie).toBeGreaterThan(THRONE.hand * 2);
  });

  it("can all be paid out of the vessel, and the first of them at once", () => {
    for (const id of CARD_IDS) {
      const { price, from } = CARDS[id];
      expect(price).toBeLessThanOrEqual(from === 0 ? THRONE.power : THRONE.vessel - 1);
      expect(from).toBeLessThan(THRONE.watches);
    }
    expect(THRONE.master.price).toBeLessThan(THRONE.vessel);
  });

  it("say what they do in few words, with the numbers there are", () => {
    for (const { name, text } of [
      ...Object.values(CARDS),
      ...Object.values(EDICTS),
      ...Object.values(LAND_ARTS),
    ]) {
      expect(name.length).toBeLessThanOrEqual(4);
      expect(text.length).toBeLessThanOrEqual(24);
    }
    for (const { words = {} } of Object.values(HOSTS))
      for (const text of Object.values(words)) expect(text.length).toBeLessThanOrEqual(24);
    const { seal, drum, fissure, judgement, siege } = TRICKS;
    expect(CARDS.seal.text).toContain(`${inWords(seal.seconds)}秒`);
    expect(CARDS.drum.text).toContain(`${inWords(drum.seconds)}秒`);
    expect(CARDS.adept.text).toContain(`${inWords(CARDS.adept.band!)}名`);
    expect(LAND_ARTS.fissure.text).toContain(`${inWords(fissure.burns)}秒`);
    expect(LAND_ARTS.judgement.text).toContain(`${inWords(judgement.pillars)}道`);
    expect(LAND_ARTS.siege.text).toContain(`${inWords(siege.rocks)}塊`);
    expect(EDICTS.march.text).toContain(more(EDICT.march));
    expect(EDICTS.blades.text).toContain(more(EDICT.blades));
    expect(EDICTS.hides.text).toContain(more(EDICT.hides));
    expect(EDICTS.spring.text).toContain(more(EDICT.spring));
    expect(EDICTS.vessel.text).toContain(`${EDICT.vessel} 點`);
    expect(EDICTS.thrift.text).toContain(`${inWords(EDICT.thrift.from)}點以上`);
    expect(EDICTS.thrift.text).toContain(`${EDICT.thrift.off} 點`);
    expect(EDICTS.quiver.text).toContain(`${inWords(EDICT.quiver)}名`);
    expect(EDICTS.longNight.text).toContain(`${inWords(EDICT.longNight)}秒`);
    expect(STRATAGEMS_A_NIGHT).toBe(2);
  });

  it("are more edicts than any night can bring", () => {
    expect(EDICT_IDS.length).toBeGreaterThanOrEqual(EDICT.choices + (THRONE.watches - 1) - 1);
    expect(WATCH_NAMES).toHaveLength(THRONE.watches);
  });
});

describe("the prey", () => {
  it("comes the farther the better, and is worth more then", () => {
    for (const key of ["level", "life", "power", "merit"] as const) {
      const steps = GRADES.map((grade) => grade[key]);
      expect(steps).toEqual(steps.toSorted((a, b) => a - b));
      expect(new Set(steps).size).toBe(steps.length);
    }
  });

  it("is evened out a little, never made another", () => {
    for (const id of HERO_IDS) expect(Math.abs((PREY[id] ?? 1) - 1)).toBeLessThanOrEqual(0.2);
    for (const { hp, hurt } of Object.values(HOSTS))
      for (const v of [hp, hurt]) expect(Math.abs(v - 1)).toBeLessThanOrEqual(0.2);
  });

  it("brings what the lands won have opened, and nothing of the camp's", () => {
    expect(numbers(preyBoosts(STAGE_IDS))).toEqual(numbers(NO_BOOSTS));
    expect(preyBoosts(["graveyard"])).not.toEqual(preyBoosts(STAGE_IDS));
  });

  it("has a word of his own for everything, no longer than a glance", () => {
    const moments = Object.keys(THRONE_LINES.commander).toSorted();
    const all: string[] = [];
    for (const id of HERO_IDS) {
      const lines = THRONE_LINES[id];
      expect(Object.keys(lines).toSorted()).toEqual(moments);
      for (const said of Object.values(lines)) {
        expect(said.length).toBeGreaterThan(0);
        all.push(...said);
      }
    }
    expect(all.filter((line) => line.length > 14 || line.length < 2)).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("is explained in lines that fit on a phone", () => {
    for (const tip of [...THRONE_COACH, THRONE_COACH_PAD]) expect(tip.length).toBeLessThanOrEqual(26);
  });
});

describe("the drawings", () => {
  const all: Readonly<Record<string, PixelArt>> = {
    ...ART_ICONS,
    ...CARD_ICONS,
    ...EDICT_ICONS,
    FANGS,
    MASTER_ARROW,
    POWER_ICON,
    PREY_ARROW,
    SUN_ICON,
    THRONE_ICON,
  };

  it("are well-formed", () => {
    const wrong = Object.entries(all).flatMap(([id, { rows, palette }]) => {
      const cells = new Set(rows.join("").replaceAll(".", ""));
      const uneven = rows.some((row) => row.length !== rows[0].length);
      const bare = [...cells].some((cell) => palette[cell] === undefined);
      return uneven || bare ? [id] : [];
    });
    expect(wrong).toEqual([]);
  });

  it("tell the cards, the arts and the edicts apart", () => {
    for (const icons of [ART_ICONS, CARD_ICONS, EDICT_ICONS]) {
      const drawn = Object.values(icons as Readonly<Record<string, PixelArt>>).map((art) =>
        JSON.stringify([art.rows, art.palette]),
      );
      expect(new Set(drawn).size).toBe(drawn.length);
    }
  });
});
