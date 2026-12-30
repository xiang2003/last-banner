import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_IDS } from "../../content/achievements";
import { ARMORY_IDS, armoryDef, UNLOCK_IDS } from "../../content/armory";
import { CAMP, CAMP_PAGES, HEROES_SAY, KEEPERS_SAY, SEATS, SPOT_IDS, SPOTS } from "../../content/campGround";
import { FESTIVAL_IDS, FESTIVALS, GIFT, type FestivalId } from "../../content/festivals";
import { HERO_IDS } from "../../content/heroes";
import { MAX_RANK } from "../../content/ranks";
import { STAGE_IDS } from "../../content/stages";
import { emptySave, Progress, readSave, type SaveData } from "../../meta/Progress";
import { dayAfter, daysUntil, festivalOn, festivalsOn, festivalSoon, firstDay } from "./calendar";
import { CampWalk } from "./CampWalk";
import { campOf, FULL_CAMP, type Feast } from "./growth";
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

function walkIn(save = richSave(), today: Feast | null = null): CampWalk {
  const walk = new CampWalk();
  walk.enter(campOf(save, today), "title");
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
    // (Besides them: 懸賞榜, 賭坊, a festival's gift, and the way out.)
    expect(new Set(CAMP_PAGES).size).toBe(SPOT_IDS.length - 4);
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
      den: 0,
      festival: null,
      gift: false,
      banner: null,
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
    const silent = new Set(["achievements", "board", "gift"]);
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
        // (On a festival: then there is the most of everything in the way.)
        const walk = walkIn(richSave(), { id: "snow", since: "2026-12-20" });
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

  it("has no 賭坊 before the first battlefield is won", () => {
    expect(walkIn(emptySave()).spots).not.toContain("den");
    expect(walkIn().spots).toContain("den");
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

const on = (day: string) => new Date(`${day}T12:00:00`);
const feast = (id: FestivalId, since = "2026-12-20"): Feast => ({ id, since });

describe("時節", () => {
  it("knows this year's days and the next one's", () => {
    const days: [string, FestivalId | null][] = [
      ["2026-12-24", "snow"],
      ["2027-01-02", "snow"],
      ["2027-01-03", null],
      ["2027-02-06", "spring"],
      ["2027-02-20", "lanterns"],
      ["2027-04-01", "blossom"],
      ["2027-06-09", "boats"],
      ["2027-08-08", "bridge"],
      ["2027-08-16", "ghosts"],
      ["2027-09-15", "moon"],
      ["2027-10-31", "pumpkins"],
      ["2027-11-20", null],
    ];
    expect(days.map(([day]) => [day, festivalOn(on(day))])).toEqual(days);
  });

  it("keeps each of them once a year, and never two at a time", () => {
    const starts = new Map<FestivalId, number[]>();
    let most = 0;
    let before: FestivalId | null = null;
    for (let n = 0; n < 365 * 8 + 2; n++) {
      const date = dayAfter(on("2026-02-10"), n);
      const now = festivalsOn(date);
      most = Math.max(most, now.length);
      const id = now[0] ?? null;
      if (id && id !== before) starts.set(id, [...(starts.get(id) ?? []), n]);
      before = id;
    }
    expect(most).toBe(1);
    expect([...starts.keys()].toSorted()).toEqual(FESTIVAL_IDS.toSorted());
    const gaps = [...starts.values()].flatMap((days) => days.slice(1).map((day, k) => day - days[k]));
    // (By the moon a year has 354 days or 384.)
    expect(Math.min(...gaps)).toBeGreaterThan(350);
    expect(Math.max(...gaps)).toBeLessThan(388);
  });

  it("tells one year's festival from the next one's, however late in it one asks", () => {
    expect(["2026-12-20", "2026-12-31", "2027-01-02"].map((day) => firstDay("snow", on(day)))).toEqual(
      Array.from({ length: 3 }, () => "2026-12-20"),
    );
    expect(firstDay("snow", on("2027-12-25"))).toBe("2027-12-20");
  });

  it("counts the days", () => {
    expect(daysUntil("snow", on("2026-12-24"))).toBe(0);
    expect(daysUntil("snow", on("2026-12-10"))).toBe(10);
    expect(festivalSoon(on("2026-12-15"), 7)).toEqual({ id: "snow", days: 5 });
    expect(festivalSoon(on("2026-12-01"), 7)).toBeNull();
    // On the day itself nobody waits for it any more.
    expect(festivalSoon(on("2026-12-24"), 7)).toBeNull();
  });

  it("has a gift waiting once, and again when the festival comes round", () => {
    const progress = progressWith(() => {});
    const { merit, forge } = progress.data;
    const iron = forge.iron;
    expect(campOf(progress.data, feast("snow")).gift).toBe(true);
    expect(progress.takeGift(feast("snow"))).toBe(true);
    expect(progress.takeGift(feast("snow"))).toBe(false);
    expect(campOf(progress.data, feast("snow")).gift).toBe(false);
    expect([progress.data.merit, progress.data.forge.iron]).toEqual([merit + GIFT.merit, iron + GIFT.iron]);
    expect(progress.takeGift(feast("snow", "2027-12-20"))).toBe(true);
    expect(progress.takeGift(null)).toBe(false);
  });

  it("wears today's dress, else the one chosen, and only one that has been seen", () => {
    const progress = progressWith(() => {});
    expect(campOf(progress.data).festival).toBeNull();
    expect(progress.dressCamp("moon")).toBe(false);
    progress.keepFestival("moon");
    expect(progress.dressCamp("moon")).toBe(true);
    expect(campOf(progress.data).festival).toBe("moon");
    expect(campOf(progress.data).gift).toBe(false);
    expect(campOf(progress.data, feast("snow")).festival).toBe("snow");
    expect(progress.dressCamp(null)).toBe(true);
    expect(campOf(progress.data).festival).toBeNull();
  });

  it("comes back from a stored save, without what is not known", () => {
    const progress = progressWith((save) => {
      save.festivals = { seen: ["moon", "snow"], gifts: { snow: "2026-12-20" }, dress: "moon" };
    });
    const again = readSave(JSON.parse(JSON.stringify(progress.data)));
    expect(again?.festivals).toEqual(progress.data.festivals);
    const odd = readSave({
      festivals: { seen: ["snow", "x"], gifts: { snow: 3, x: "2026-01-01" }, dress: "moon" },
    });
    expect(odd?.festivals).toEqual({ seen: ["snow"], gifts: {}, dress: null });
  });

  it("puts nothing in the way: every place can still be reached, the gift first of all", () => {
    const reached = SPOT_IDS.filter((spot) => {
      const walk = walkIn(richSave(), feast("snow"));
      const there: string[] = [];
      walk.onArrive = (at) => there.push(at);
      walk.send(SPOTS[spot].x, SPOTS[spot].z);
      for (let k = 0; k < 60 * 8; k++) walk.update(DT, STILL, PACE);
      return there[0] === spot;
    });
    expect(reached).toEqual(SPOT_IDS);
  });

  it("leaves what was put up where it is when the gift is gone", () => {
    const save = richSave();
    save.festivals.gifts.snow = "2026-12-20";
    const walk = walkIn(save, feast("snow"));
    expect(walk.spots).not.toContain("gift");
    const { x, z, body } = SPOTS.gift;
    walk.x = x + body + 1;
    walk.z = z;
    for (let k = 0; k < 60; k++) walk.update(DT, { x: -1, z: 0 }, PACE);
    expect(Math.hypot(walk.x - x, walk.z - z)).toBeGreaterThan(body);
  });

  it("is spoken of: first of all on the day, and by the drummer in the days before", () => {
    const progress = progressWith(() => {});
    const silent = FESTIVAL_IDS.filter((id) => {
      const { says } = FESTIVALS[id];
      const who = Object.keys(says) as (keyof typeof says)[];
      return who.length < 3 || who.some((w) => wordsOf(w, progress, feast(id))[0] !== says[w]);
    });
    expect(silent).toEqual([]);
    expect(wordsOf("unlocks", progress, null, on("2026-12-15")).at(-1)).toBe("再過 5 天就是歲末雪夜了。");
    expect(wordsOf("unlocks", progress, null, on("2026-12-01")).join("")).not.toContain("天就是");
  });

  it("keeps its words short enough for a bubble", () => {
    const long = FESTIVAL_IDS.flatMap((id) => Object.values(FESTIVALS[id].says)).filter(
      (line) => line.length > 26,
    );
    expect(long).toEqual([]);
  });
});
