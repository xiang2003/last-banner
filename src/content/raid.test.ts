import { describe, expect, it } from "vitest";
import { SPOTS } from "./campGround";
import { ENEMIES, type EnemyDef, type EnemyId } from "./enemies";
import { HERO_IDS } from "./heroes";
import type { PixelArt } from "./icons";
import {
  comersOf,
  guardBooked,
  POST_IDS,
  POSTS,
  RAID,
  RAID_GRADES,
  WATCH_CALLS,
  WATCH_NAMES,
  WATCHES,
  WAY_IDS,
  WAYS_IN,
} from "./raid";
import { FIRE_ICON, RAID_ICON } from "./raidIcons";
import { HOSTS } from "./throne";

const DEFS = ENEMIES as Readonly<Record<EnemyId, EnemyDef>>;
/** What is wrong with a drawing: rows of another width than the first, cells without a colour. */
const flaws = ({ rows, palette }: PixelArt): string[] => [
  ...rows.filter((row) => row.length !== rows[0].length),
  ...[...new Set(rows.join("").replaceAll(".", ""))].filter((cell) => palette[cell] === undefined),
];

describe("the numbers of a night", () => {
  it("say something for every watch", () => {
    for (const list of [WATCHES, WATCH_NAMES, WATCH_CALLS, RAID.life])
      expect(list).toHaveLength(RAID.watches);
    expect([...RAID.life]).toEqual([...RAID.life].toSorted((a, b) => a - b));
    for (const { size, ways, great } of WATCHES) {
      expect(size * ways).toBeGreaterThan(0);
      expect(great.every(({ at }) => at > 0 && at < 1)).toBe(true);
    }
    expect(WATCHES.at(-1)!.great.map(({ who }) => who)).toContain("master");
  });

  it("get harder from grade to grade, and pay more", () => {
    for (const k of [1, 2]) {
      const [was, is] = [RAID_GRADES[k - 1], RAID_GRADES[k]];
      for (const key of ["hp", "hurt", "crowd", "merit"] as const) expect(is[key]).toBeGreaterThan(was[key]);
    }
  });

  it("give every place a keeper, a thing to do, and somewhere to stand in the camp", () => {
    expect(new Set(POST_IDS.map((id) => POSTS[id].help)).size).toBe(POST_IDS.length);
    expect(new Set(POST_IDS.map((id) => POSTS[id].place)).size).toBe(POST_IDS.length);
    for (const id of POST_IDS) {
      const { x, z } = SPOTS[id];
      expect(Math.hypot(x, z)).toBeGreaterThan(RAID.fire.warm);
      expect(POSTS[id].every).toBeGreaterThan(5);
      expect(POSTS[id].text.length).toBeLessThanOrEqual(20);
    }
  });

  it("let them in from outside the wall, near nobody's place", () => {
    for (const id of WAY_IDS) {
      const { from, to } = WAYS_IN[id];
      expect(Math.hypot(from.x, from.z)).toBeGreaterThan(Math.hypot(to.x, to.z));
      expect(Math.hypot(to.x, to.z)).toBeGreaterThan(8);
    }
  });

  it("know everybody who may come, each once", () => {
    const all = comersOf({ grade: 0, lands: ["graveyard", "abyss", "graveyard"], guards: [], posts: {} });
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain(HOSTS.graveyard.master);
    expect(all).toContain(HOSTS.abyss.roles.mob);
    expect(all.every((id) => DEFS[id] !== undefined)).toBe(true);
  });

  it("call a place and a hero of the same name by two names", () => {
    expect(HERO_IDS.map(guardBooked).filter((id) => (POST_IDS as string[]).includes(id))).toEqual([]);
  });

  it("have a sign for the night, and one for the fire", () => {
    expect(flaws(RAID_ICON)).toEqual([]);
    expect(flaws(FIRE_ICON)).toEqual([]);
  });
});
