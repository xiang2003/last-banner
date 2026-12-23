import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { dailyFor } from "../content/daily";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyDef } from "../content/enemies";
import type { HeroId } from "../content/heroes";
import { LEGACY, type FallenBanner } from "../content/legacy";
import { STAGES, STAGE_IDS, type StageId } from "../content/stages";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { DT, STILL, goIn, makeRun, rise, step, type Run } from "../test-support/towerRun";
import { deriveSeed } from "../util/rng";
import type { InheritOffer } from "./inheritance";
import { clearanceAt } from "./Legacy";
import { PLAIN_RUN, type RunMode, type RunReport } from "./Session";

const BANNER: FallenBanner = {
  hero: "paladin",
  seconds: 522,
  weapon: { id: "fireball", level: 4 },
  soldier: { id: "footman", star: 2 },
  passive: { id: "area", level: 3 },
  generation: 1,
};

interface Setup {
  stage?: StageId;
  hero?: HeroId;
  endless?: boolean;
  mode?: RunMode;
  seed?: number;
}

/** A run on a field where `banner` stands, without level-ups, and every report it makes. */
function start(banner: FallenBanner | null, setup: Setup = {}) {
  const { stage = "graveyard", hero = "commander", endless = false, mode = PLAIN_RUN, seed = 3 } = setup;
  const run = makeRun(stage, endless, seed);
  const reports: RunReport[] = [];
  run.session.onEnd = (r) => reports.push(r);
  run.session.xp.add = () => 0;
  run.session.restart(NO_BOOSTS, hero, stage, endless, mode, banner);
  return { ...run, legacy: run.session.legacy, reports };
}

/** Stand `off` metres beside the banner for `seconds`, or until a draft opens. */
function stand(run: Run, seconds: number, off = 0): void {
  const { session, hero } = run;
  for (let t = 0; t < seconds - 1e-9 && session.state === "playing"; t += DT) {
    hero.position.set(session.legacy.x + off, 0, session.legacy.z);
    step(run);
  }
}

/** Raise the banner and wait for its cards; what else opens on the way is answered. */
function raise(run: Run): void {
  const { session } = run;
  const { legacy } = session;
  while (!legacy.raised) {
    if (session.state === "levelup") session.choose(0);
    stand(run, DT);
  }
  stand(run, LEGACY.cardsAfter + 1);
}

/** The hero falls when the clock shows `seconds`. */
function fall(run: Run, seconds: number): RunReport {
  while (run.session.state === "levelup") run.session.choose(0);
  run.session.elapsed = seconds;
  run.hero.hp = 0;
  run.session.update(DT, STILL);
  expect(run.session.state).toBe("dead");
  return run.session.report();
}

/** Where the banner stands in the run of this seed. */
function place(seed: number): [number, number] {
  const { legacy } = start(BANNER, { seed });
  return [legacy.x, legacy.z];
}

/** What a run has of the banner's three things after the card of `what` was taken. */
function taking(what: InheritOffer["what"]) {
  // (The commander brings a footman of their own.)
  const run = start({ ...BANNER, soldier: { id: "archer", star: 2 } });
  raise(run);
  run.session.choose(cards(run).findIndex((o) => o.what === what));
  const { session, army } = run;
  return {
    open: session.state === "levelup",
    weapon: session.weaponLevels().get("fireball"),
    soldier: army.list.find((s) => s.type === "archer")?.star,
    passive: session.loadout.passives.get("area"),
  };
}

const shades = ({ swarm }: Run) =>
  Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.shade[i] === 1);
const cards = ({ session }: Run) => session.offers as InheritOffer[];
const told = (run: Run) => run.cues.list.map((c) => c.name as string);

describe("where the fallen banner stands", () => {
  it("is 30-40 m from the start, clear of everything fixed, on every battlefield", () => {
    for (const stage of STAGE_IDS) {
      const { session, legacy } = start(BANNER, { stage });
      for (let seed = 0; seed < 60; seed++) {
        legacy.reset(BANNER, stage, deriveSeed(seed, "legacy"));
        const { x, z } = legacy;
        const far = Math.hypot(x, z);
        expect(far).toBeGreaterThanOrEqual(LEGACY.near);
        expect(far).toBeLessThanOrEqual(LEGACY.far);
        const { eruptions, pools, pillars, banners } = session;
        const clear = clearanceAt({ eruptions, pools, pillars, banners }, stage, x, z, LEGACY.clearance);
        expect(clear, `${stage}, seed ${seed}`).toBeGreaterThan(LEGACY.radius + 1.5);
      }
    }
  });

  it("comes from the run's seed", () => {
    expect(place(5)).toEqual(place(5));
    expect(place(5)).not.toEqual(place(6));
  });

  it("changes nothing in the run until the raising begins", () => {
    const [plain, haunted] = [null, BANNER].map((banner) => start(banner, { seed: 8 }));
    for (const run of [plain, haunted]) for (let t = 0; t < 40; t += DT) step(run);
    expect(haunted.swarm.count).toBeGreaterThan(5);
    expect(haunted.swarm.x.slice(0, 40)).toEqual(plain.swarm.x.slice(0, 40));
    expect(haunted.session.kills).toBe(plain.session.kills);
  });

  it("is told of once at 1:30, and an arrow leads to it until it is up", () => {
    const run = start(BANNER);
    const { session, legacy } = run;
    const heard: string[] = [];
    const watch = (until: number) => {
      while (session.elapsed < until) {
        step(run);
        if (heard.at(-1) !== session.announcement) heard.push(session.announcement);
      }
    };
    session.elapsed = LEGACY.knownAt - 1;
    watch(LEGACY.knownAt - 0.2);
    expect(legacy.pointed).toBe(false);
    watch(LEGACY.knownAt + 5);
    expect(legacy.pointed).toBe(true);
    expect(heard.filter((text) => text.includes("聖騎士的殘旗"))).toHaveLength(1);
    raise(run);
    expect(legacy.pointed).toBe(false);
  });
});

describe("raising it", () => {
  it("takes seven seconds of standing at it", () => {
    const run = start(BANNER);
    stand(run, LEGACY.seconds - 0.2);
    expect(run.legacy.raised).toBe(false);
    expect(run.legacy.progress).toBeCloseTo(1 - 0.2 / LEGACY.seconds, 1);
    stand(run, 0.3);
    expect(run.legacy.raised).toBe(true);
    expect(told(run)).toContain("legacyRaised");
    // A moment to see it, then the cards.
    expect(run.session.state).toBe("playing");
    stand(run, LEGACY.cardsAfter + 0.1);
    expect(run.session.draft).toBe("inherit");
    expect(cards(run).map((o) => o.what)).toEqual(["weapon", "soldier", "passive"]);
  });

  it("does not begin from outside the ring", () => {
    const run = start(BANNER);
    stand(run, 3, LEGACY.radius + 0.2);
    expect(run.legacy.progress).toBe(0);
    expect(run.legacy.woken).toBe(false);
    stand(run, 1, LEGACY.radius - 0.2);
    expect(run.legacy.progress).toBeGreaterThan(0);
  });

  it("sinks back slowly while the hero is away, and goes on from there", () => {
    const run = start(BANNER);
    stand(run, 4);
    const before = run.legacy.progress;
    stand(run, 5, 8);
    expect(run.legacy.progress).toBeCloseTo(before - (5 * LEGACY.sink) / LEGACY.seconds, 2);
    stand(run, 20, 8);
    expect(run.legacy.progress).toBe(0);
    raise(run);
    expect(run.legacy.raised).toBe(true);
    expect(told(run).filter((name) => name === "legacyWake")).toHaveLength(1);
  });

  it("wakes shades once: some of the crowd and one elite, weaker than the living", () => {
    for (const stage of STAGE_IDS) {
      const run = start(BANNER, { stage });
      run.session.elapsed = 125;
      stand(run, DT);
      const risen = shades(run);
      expect(risen).toHaveLength(LEGACY.shades.count + 1);
      const ids = risen.map((i) => ENEMY_IDS[run.swarm.kind[i]]);
      const crowd = ids.filter((id) => !(ENEMIES[id] as EnemyDef).elite);
      expect(crowd).toHaveLength(LEGACY.shades.count);
      const wave = STAGES[stage].waves.findLast((w) => w.from <= 125)!;
      expect(Object.keys(wave.weights)).toEqual(expect.arrayContaining(crowd));
      for (const i of risen) {
        const far = Math.hypot(run.swarm.x[i] - run.legacy.x, run.swarm.z[i] - run.legacy.z);
        expect(far).toBeGreaterThan(LEGACY.radius);
        expect(far).toBeLessThan(9);
      }
      stand(run, 1);
      stand(run, 1, 8);
      stand(run, 1);
      expect(shades(run).length).toBeLessThanOrEqual(LEGACY.shades.count + 1);
      expect(told(run).filter((name) => name === "shadeRise")).toHaveLength(LEGACY.shades.count + 1);
    }
  });

  it("stands still while a level-up is chosen", () => {
    const run = start(BANNER);
    stand(run, 3);
    // A gem that brings a level.
    run.session.xp.add = () => 1;
    run.gems.drop(run.legacy.x, run.legacy.z, 1);
    for (let t = 0; t < 1 && run.session.state === "playing"; t += DT) stand(run, DT);
    expect(run.session.state).toBe("levelup");
    run.session.xp.add = () => 0;
    const held = run.legacy.progress;
    expect(held).toBeGreaterThan(0.4);
    for (let t = 0; t < 5; t += DT) step(run);
    expect(run.legacy.progress).toBe(held);
    run.session.choose(0);
    stand(run, 1);
    expect(run.legacy.progress).toBeCloseTo(held + 1 / LEGACY.seconds, 2);
  });

  it("ends with the hero: a banner half up stays down", () => {
    const run = start(BANNER);
    stand(run, 4);
    const { legacy } = fall(run, 200);
    expect(legacy).toMatchObject({
      found: BANNER,
      raised: false,
      left: { hero: "commander", generation: 1 },
    });
    for (let t = 0; t < 10; t += DT) run.session.update(DT, STILL);
    expect(run.legacy.raised).toBe(false);
  });

  it("throws the crowd back when it is up", () => {
    const run = start(BANNER);
    const { swarm, legacy } = run;
    stand(run, LEGACY.seconds - 0.1);
    const i = swarm.spawnAt(legacy.x + 3, legacy.z, 1e6, ENEMY_INDEX.skeleton, legacy.x, legacy.z);
    const uid = swarm.uid[i];
    let farthest = 0;
    for (let t = 0; t < 0.8; t += DT) {
      stand(run, DT);
      const k = swarm.uid.subarray(0, swarm.count).indexOf(uid);
      farthest = Math.max(farthest, Math.hypot(swarm.x[k] - legacy.x, swarm.z[k] - legacy.z));
    }
    expect(farthest).toBeGreaterThan(4);
  });
});

describe("the inheritance", () => {
  it("is one card, taken at once", () => {
    expect(taking("weapon")).toEqual({ open: false, weapon: 3 });
    expect(taking("soldier")).toEqual({ open: false, soldier: 2 });
    expect(taking("passive")).toEqual({ open: false, passive: 2 });
  });

  it("is a chest's upgrades when nothing of it is of use", () => {
    const run = start({ ...BANNER, soldier: null });
    const { loadout } = run.session;
    loadout.weapons.set("fireball", WEAPONS.fireball.levels.length);
    loadout.passives.set("area", PASSIVES.area.levels.length);
    raise(run);
    expect(run.session.state).toBe("levelup");
    expect(run.session.draft).toBe("chest");
    expect(run.session.offers.length).toBeGreaterThan(0);
    expect(run.session.offers.some((o) => o.kind === "inherit")).toBe(false);
  });

  it("leaves out what has no free slot", () => {
    const run = start(BANNER);
    const { weapons, passives } = run.session.loadout;
    for (const id of Object.keys(WEAPONS) as WeaponId[])
      if (id !== "fireball" && weapons.size < 6) weapons.set(id, 1);
    for (const id of Object.keys(PASSIVES) as PassiveId[])
      if (id !== "area" && passives.size < 6) passives.set(id, 1);
    raise(run);
    expect(cards(run).map((o) => o.what)).toEqual(["soldier"]);
  });

  it("is two cards from the third generation on, not twice the same", () => {
    const run = start({ ...BANNER, generation: 3 });
    raise(run);
    expect(run.legacy.picksLeft).toBe(2);
    expect(cards(run).map((o) => o.after)).toEqual([4, 3, 3]);
    run.session.choose(1);
    expect(run.session.draft).toBe("inherit");
    expect(run.session.state).toBe("levelup");
    expect(cards(run).map((o) => o.what)).toEqual(["weapon", "passive"]);
    run.session.choose(0);
    expect(run.legacy.picksLeft).toBe(0);
    expect(run.session.draft === "inherit" && run.session.state === "levelup").toBe(false);
    expect(run.session.loadout.weapons.get("fireball")).toBe(4);
  });

  it("may be a weapon only another hero starts with", () => {
    for (const id of ["gale", "quake"] as const) {
      const run = start({ ...BANNER, weapon: { id, level: 5 } });
      raise(run);
      run.session.choose(0);
      for (let t = 0; t < 5; t += DT) step(run);
      expect(run.session.weaponLevels().get(id)).toBe(3);
    }
  });

  it("cannot be drawn again", () => {
    const run = start(BANNER);
    run.session.rerolls = 3;
    raise(run);
    expect(run.session.canReroll).toBe(false);
    expect(run.session.offers.some((_, k) => run.session.canBanish(k))).toBe(false);
  });
});

describe("what stays behind", () => {
  it("is a banner with the best of a run lost after three minutes", () => {
    const run = start(null, { hero: "blademaster", stage: "swamp" });
    run.session.loadout.passives.set("keen", 2);
    run.session.loadout.roster.welcome("archer", 2);
    const { legacy } = fall(run, 200.6);
    const [weapon] = run.session.loadout.weapons.keys();
    expect(legacy).toEqual({
      found: null,
      raised: false,
      left: {
        hero: "blademaster",
        seconds: 200,
        weapon: { id: weapon, level: 1 },
        soldier: { id: "archer", star: 2 },
        passive: { id: "keen", level: 2 },
        generation: 1,
      },
    });
  });

  it("is nothing after a shorter run, a retreat, a victory or the day's challenge", () => {
    expect(fall(start(null), 170).legacy!.left).toBeNull();
    expect(fall(start(null), 181).legacy!.left).not.toBeNull();

    const quit = start(null);
    quit.session.elapsed = 400;
    quit.session.retreat();
    expect(quit.reports[0].legacy!.left).toBeNull();

    const won = start(BANNER);
    won.session.elapsed = 590;
    won.swarm.onDeath?.(0, 0, ENEMY_INDEX[STAGES.graveyard.finalBoss], -1);
    step(won);
    step(won);
    expect(won.session.state).toBe("won");
    expect(won.reports[0].legacy).toEqual({ found: BANNER, raised: false, left: null });

    const daily = dailyFor("2026-06-01");
    const today = start(BANNER, { mode: { rank: 0, daily } });
    expect(today.legacy.banner).toBeNull();
    expect(fall(today, 400).legacy).toEqual({ found: null, raised: false, left: null });
  });

  it("is nothing in endless mode once the stage's master has fallen", () => {
    const before = start(null, { endless: true });
    expect(fall(before, 400).legacy!.left).not.toBeNull();
    const after = start(null, { endless: true });
    after.session.elapsed = 620;
    after.swarm.onDeath?.(0, 0, ENEMY_INDEX[STAGES.graveyard.finalBoss], -1);
    step(after);
    expect(after.session.state).not.toBe("won");
    expect(fall(after, 700).legacy!.left).toBeNull();
  });

  it("is one generation older when the last one was raised in the same run", () => {
    for (const generation of [1, 2, 5]) {
      const raised = start({ ...BANNER, generation });
      raise(raised);
      expect(fall(raised, 300).legacy).toMatchObject({ raised: true, left: { generation: generation + 1 } });
      const ignored = start({ ...BANNER, generation });
      expect(fall(ignored, 300).legacy).toMatchObject({ raised: false, left: { generation: 1 } });
    }
  });
});

describe("a new run", () => {
  it("knows nothing of the banner before it", () => {
    const run = start({ ...BANNER, generation: 4 });
    raise(run);
    run.session.choose(0);
    run.session.restart(NO_BOOSTS, "commander", "graveyard", false);
    const { legacy, session } = run;
    expect(legacy).toMatchObject({
      banner: null,
      progress: 0,
      known: false,
      raised: false,
      raising: false,
      woken: false,
      fieldTaken: false,
      picksLeft: 0,
      pointed: false,
    });
    expect([shades(run).length, session.state]).toEqual([0, "playing"]);
    for (let t = 0; t < 3; t += DT) step(run);
    expect(session.report().legacy).toEqual({ found: null, raised: false, left: null });
    // The same banner again: all of it is still to be had.
    session.restart(NO_BOOSTS, "commander", "graveyard", false, PLAIN_RUN, { ...BANNER, generation: 4 });
    raise(run);
    expect(cards(run)).toHaveLength(3);
  });

  it("puts none of its shades into the places of the last one's", () => {
    const run = start(BANNER);
    stand(run, 1);
    expect(shades(run).length).toBeGreaterThan(0);
    run.session.restart(NO_BOOSTS, "commander", "graveyard", false);
    for (let t = 0; t < 20; t += DT) step(run);
    expect(run.swarm.count).toBeGreaterThan(0);
    expect(shades(run)).toEqual([]);
  });
});

describe("通天塔", () => {
  it("puts the banner away while the hero is inside", () => {
    const run = start(BANNER, { stage: "citadel", endless: true });
    rise(run);
    stand(run, 3);
    expect(run.legacy.progress).toBeGreaterThan(0);
    goIn(run);
    expect(run.session.tower.inside).toBe(true);
    const inside = run.legacy.progress;
    for (let t = 0; t < 8; t += DT) {
      run.hero.position.set(run.legacy.x, 0, run.legacy.z);
      step(run);
    }
    expect(run.legacy.progress).toBe(inside);
    expect(run.legacy.raised).toBe(false);
  });
});
