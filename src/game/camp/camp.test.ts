import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_IDS } from "../../content/achievements";
import { ARMORY_IDS, armoryDef, UNLOCK_IDS } from "../../content/armory";
import { CAMP, CAMP_PAGES, HEROES_SAY, KEEPERS_SAY, SEATS, SPOT_IDS, SPOTS } from "../../content/campGround";
import { HERO_IDS } from "../../content/heroes";
import { MAX_RANK } from "../../content/ranks";
import { STAGE_IDS } from "../../content/stages";
import { emptySave, Progress, type SaveData } from "../../meta/Progress";
import { CampWalk } from "./CampWalk";
import { campOf, FULL_CAMP } from "./growth";
import { Talk, wordsOf } from "./talk";

const DT = 1 / 60;
const PACE = 5;
const STILL = { x: 0, z: 0 };

/** A save in which everything has been bought and won. */
function richSave(): SaveData {
  const save = emptySave();
  for (const id of ARMORY_IDS) save.armory[id] = armoryDef(id).costs.length;
  save.unlocked = [...UNLOCK_IDS];
  save.cleared = [...STAGE_IDS];
  for (const id of STAGE_IDS) save.ranks[id] = MAX_RANK;
  save.achievements = [...ACHIEVEMENT_IDS];
  save.records.runs = 100;
  save.forge.level = 5;
  save.stable.tamed = ["boneGolem", "magmaColossus", "swampBulwark", "marbleColossus", "armoredGiant"];
  return save;
}

function walkIn(save = richSave()): CampWalk {
  const walk = new CampWalk();
  walk.enter(campOf(save), "title");
  return walk;
}

/** A camp with the save that `change` makes of a new one. */
function progressWith(change: (save: SaveData) => void): Progress {
  const progress = new Progress(undefined);
  change(progress.data);
  return progress;
}

const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Any two of them, either way round. */
const pairs = <T>(all: readonly T[]): [T, T][] =>
  all.flatMap((a) => all.filter((b) => b !== a).map((b): [T, T] => [a, b]));

/** Whether the paladin speaks of the graveyard's altars. */
const tellsOfAltars = (progress: Progress) =>
  wordsOf("paladin", progress).some((line) => line.includes("祭壇"));

describe("the camp's plan", () => {
  it("has a keeper's place for every page", () => {
    expect(CAMP_PAGES.every((page) => SPOT_IDS.includes(page))).toBe(true);
    expect(new Set(CAMP_PAGES).size).toBe(SPOT_IDS.length - 2);
  });

  it("keeps the places apart: at one of them one is at no other", () => {
    const close = pairs(SPOT_IDS).filter(
      ([a, b]) => distance(SPOTS[a], SPOTS[b]) <= SPOTS[a].reach + SPOTS[b].body + 0.6,
    );
    expect(close).toEqual([]);
  });

  it("has a seat by the fire for every other hero, none on another's lap", () => {
    expect(SEATS.length).toBeGreaterThanOrEqual(HERO_IDS.length - 1);
    const { seats } = walkIn();
    expect(seats).toHaveLength(HERO_IDS.length - 1);
    expect(pairs(seats).filter(([a, b]) => distance(a, b) <= 2)).toEqual([]);
    // The front stays open: that is where one comes in.
    expect(seats.filter((seat) => distance(seat, CAMP.start) <= 1.8)).toEqual([]);
  });

  it("gives everyone something to say, short enough for a bubble", () => {
    const lines = [...HERO_IDS.flatMap((id) => HEROES_SAY[id]), ...Object.values(KEEPERS_SAY).flat()];
    expect(HERO_IDS.every((id) => HEROES_SAY[id].length >= 3)).toBe(true);
    expect(lines.filter((line) => line.length > 24)).toEqual([]);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe("campOf", () => {
  it("starts with a tent, a rack, a workshop and nobody by the fire", () => {
    const camp = campOf(emptySave());
    expect(camp).toEqual({
      tents: 1,
      rack: 1,
      forge: 1,
      giants: [],
      heroes: [],
      flags: [],
      black: [],
      cups: 0,
      books: 1,
      board: false,
    });
  });

  it("is full once everything is bought and won", () => {
    const camp = campOf(richSave());
    expect(camp).toMatchObject({
      tents: FULL_CAMP.tents,
      rack: FULL_CAMP.rack,
      cups: FULL_CAMP.cups,
      forge: 5,
    });
    expect(camp.flags).toEqual(STAGE_IDS);
    expect(camp.black).toEqual(STAGE_IDS);
    expect(camp.giants).toHaveLength(5);
    expect(camp.board).toBe(true);
  });

  it("never shrinks as the armory grows", () => {
    const save = emptySave();
    let last = campOf(save);
    for (const id of ARMORY_IDS)
      for (let level = 1; level <= armoryDef(id).costs.length; level++) {
        save.armory[id] = level;
        const now = campOf(save);
        expect(now.tents).toBeGreaterThanOrEqual(last.tents);
        expect(now.rack).toBeGreaterThanOrEqual(last.rack);
        last = now;
      }
    expect(last.tents).toBe(FULL_CAMP.tents);
  });

  it("leaves the hero who walks about off the bench", () => {
    const save = richSave();
    save.hero = "paladin";
    expect(campOf(save).heroes).toEqual(HERO_IDS.filter((id) => id !== "paladin"));
  });

  it("flies the black flag only for a battlefield won under one", () => {
    const save = richSave();
    save.ranks = { graveyard: 5, abyss: 6 };
    expect(campOf(save).black).toEqual(["abyss"]);
  });
});

describe("what the people in the camp say", () => {
  it("always has something, and nothing too long for a bubble, however far the save has come", () => {
    const everyone = [...SPOT_IDS, ...HERO_IDS];
    const silent = new Set(["achievements", "board"]);
    const rich = progressWith((save) => Object.assign(save, richSave(), { merit: 99999 }));
    rich.data.records.totalKills = 1234567;
    for (const progress of [progressWith(() => {}), rich])
      for (const who of everyone) {
        const lines = wordsOf(who, progress);
        expect(lines.length > 0 || silent.has(who)).toBe(true);
        expect(lines.filter((line) => line.length > 26)).toEqual([]);
      }
  });

  it("tells the news first: what can be bought, who waits outside, who is still out there", () => {
    const poor = progressWith(() => {});
    expect(wordsOf("armory", poor)[0]).not.toContain("戰功夠");
    const rich = progressWith((save) => {
      save.merit = 1000;
      save.mounts = ["boneGolem"];
      Object.assign(save.forge, { iron: 500, core: 9 });
      save.legacies.abyss = {
        hero: "thane",
        seconds: 300,
        weapon: null,
        soldier: null,
        passive: null,
        generation: 1,
      };
    });
    expect(wordsOf("armory", rich)[0]).toContain("戰功夠");
    expect(wordsOf("smithy", rich)[0]).toContain("材料齊了");
    expect(wordsOf("stable", rich)[0]).toContain("骨魔像");
    expect(wordsOf("unlocks", rich)[0]).toContain("聖騎士");
    expect(wordsOf("gate", rich)[0]).toContain("熔岩深淵");
  });

  it("tells of a secret only once its battlefield is won, and until it is found", () => {
    expect(tellsOfAltars(progressWith(() => {}))).toBe(false);
    expect(tellsOfAltars(progressWith((save) => (save.cleared = ["graveyard"])))).toBe(true);
    const found = progressWith((save) => {
      save.cleared = ["graveyard"];
      save.secrets = ["graveAltars"];
    });
    expect(tellsOfAltars(found)).toBe(false);
  });

  it("stops telling what is no longer so", () => {
    const progress = progressWith((save) => (save.merit = 1000));
    const talk = new Talk(progress);
    talk.turnTo("unlocks");
    expect(talk.text).toContain("聖騎士");
    talk.renew();
    expect(talk.text).toContain("聖騎士");
    progress.data.unlocked = [...UNLOCK_IDS];
    talk.renew();
    expect(talk.text).not.toContain("門外");
    expect(talk.text).not.toBe("");
  });

  it("goes on to the next line each time the hero comes back", () => {
    const progress = progressWith(() => {});
    const talk = new Talk(progress);
    const heard: string[] = [];
    for (let k = 0; k < 4; k++) {
      talk.turnTo("paladin");
      heard.push(talk.text);
      talk.turnTo(null);
      expect(talk.text).toBe("");
    }
    expect(new Set(heard.slice(0, 3)).size).toBe(3);
    expect(heard[3]).toBe(heard[0]);
  });
});

describe("CampWalk", () => {
  it("goes where the keys say and stops with them", () => {
    const walk = walkIn();
    const { x, z } = walk;
    for (let k = 0; k < 30; k++) walk.update(DT, { x: 1, z: 0 }, PACE);
    expect(walk.x - x).toBeCloseTo(2.5, 1);
    expect(walk.z).toBeCloseTo(z);
    walk.update(DT, STILL, PACE);
    expect(walk.way).toEqual(STILL);
  });

  it("keeps out of the fire, off everybody's feet and inside the fence, whatever the keys say", () => {
    const walk = walkIn();
    let worst = Infinity;
    let widest = 0;
    for (let k = 0; k < 6000; k++) {
      const a = Math.sin(k * 0.013) * 9 + k * 0.004;
      walk.update(DT, { x: Math.cos(a), z: Math.sin(a) }, PACE);
      worst = Math.min(worst, Math.hypot(walk.x, walk.z) - CAMP.fire);
      for (const seat of walk.seats) worst = Math.min(worst, distance(walk, seat) - CAMP.hero);
      widest = Math.max(widest, Math.hypot(walk.x / CAMP.bounds.x, walk.z / CAMP.bounds.z));
    }
    expect(worst).toBeGreaterThan(CAMP.hero - 0.12);
    expect(widest).toBeLessThan(1.001);
  });

  it("finds its way from every place to every other, and says so once", () => {
    const lost: string[] = [];
    for (const from of SPOT_IDS)
      for (const to of SPOT_IDS) {
        if (from === to) continue;
        const walk = walkIn();
        const arrived: string[] = [];
        walk.onArrive = (spot) => arrived.push(spot);
        walk.send(SPOTS[from].x, SPOTS[from].z);
        for (let k = 0; k < 600; k++) walk.update(DT, STILL, PACE);
        walk.send(SPOTS[to].x + 0.4, SPOTS[to].z - 0.4);
        for (let k = 0; k < 600; k++) walk.update(DT, STILL, PACE);
        if (arrived.join() !== `${from},${to}` || walk.near !== to)
          lost.push(`${from}→${to}: ${arrived.join()}`);
      }
    expect(lost).toEqual([]);
  });

  it("forgets the tap as soon as somebody takes the stick", () => {
    const walk = walkIn();
    walk.send(SPOTS.armory.x, SPOTS.armory.z);
    for (let k = 0; k < 20; k++) walk.update(DT, STILL, PACE);
    expect(walk.way.x).toBeLessThan(0);
    walk.update(DT, { x: 1, z: 0 }, PACE);
    walk.update(DT, STILL, PACE);
    expect(walk.way).toEqual(STILL);
  });

  it("gives up on a spot nobody can stand on", () => {
    const walk = walkIn();
    walk.send(0, 0);
    for (let k = 0; k < 600; k++) walk.update(DT, STILL, PACE);
    expect(walk.way).toEqual(STILL);
    expect(Math.hypot(walk.x, walk.z)).toBeGreaterThan(CAMP.fire);
  });

  it("stops a step before whoever by the fire was tapped, and hears them", () => {
    const { seats } = walkIn();
    const met = seats.map((seat) => {
      const walk = walkIn();
      walk.send(seat.x + 0.4, seat.z - 0.5);
      for (let k = 0; k < 300; k++) walk.update(DT, STILL, PACE);
      const d = distance(walk, seat);
      return walk.hears === seat.hero && walk.aim === null && d > 0.95 && d < 1.4;
    });
    expect(met).toEqual(seats.map(() => true));
  });

  it("steps beside a keeper to talk, on the side of the fire", () => {
    const walk = walkIn();
    const { x, z } = SPOTS.smithy;
    walk.x = x + 0.1;
    walk.z = z - 1.1;
    walk.update(DT, STILL, PACE);
    walk.beside();
    for (let k = 0; k < 120; k++) walk.update(DT, STILL, PACE);
    expect(walk.x - x).toBeCloseTo(0.95, 0);
    expect(walk.z).toBeGreaterThan(z);
    expect(walk.aim).toBeNull();
    expect(walk.near).toBe("smithy");
  });

  it("hears whoever sits by the fire only close by", () => {
    const walk = walkIn();
    expect(walk.hears).toBeNull();
    const [seat] = walk.seats;
    walk.x = seat.x - 0.9;
    walk.z = seat.z + 0.3;
    walk.update(DT, STILL, PACE);
    expect(walk.hears).toBe(seat.hero);
  });

  it("has no 懸賞榜 before the first run is over", () => {
    const walk = walkIn(emptySave());
    expect(walk.spots).not.toContain("board");
    walk.x = SPOTS.board.x;
    walk.z = SPOTS.board.z + 0.2;
    walk.update(DT, STILL, PACE);
    expect(walk.near).toBeNull();
  });

  it("comes back from the field through the gate", () => {
    const walk = new CampWalk();
    walk.enter(campOf(emptySave()), "field");
    expect(walk.z).toBeLessThan(-6);
    expect(walk.near).not.toBe("gate");
  });

  it("lets one walk out through the gate, once, and in again", () => {
    const walk = walkIn();
    let left = 0;
    walk.onArrive = (spot) => (left += spot === "gate" ? 1 : 0);
    walk.x = 0.3;
    walk.z = -8;
    for (let k = 0; k < 90; k++) walk.update(DT, { x: 0, z: -1 }, PACE);
    expect(left).toBe(1);
    walk.enter(campOf(richSave()), "menu");
    expect(walk.z).toBeCloseTo(CAMP.back.z);
    // Whoever was elsewhere when they left finds themselves there again.
    walk.x = 4;
    walk.enter(campOf(richSave()), "menu");
    expect(walk.x).toBe(4);
  });
});
