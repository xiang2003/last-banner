import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { ENEMY_INDEX } from "../content/enemies";
import { BOON, SECRETS, secretFor, secretSites, type SecretDef, type Spot } from "../content/secrets";
import { STAGES, STAGE_IDS, type StageId } from "../content/stages";
import { PASSIVES } from "../content/upgrades";
import { Progress, type Store } from "../meta/Progress";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { Banners } from "./Banners";
import { CueLog } from "./cues";
import { Eruptions } from "./Eruptions";
import { Pillars } from "./Pillars";
import { Pools } from "./Pools";
import { Secrets, type SecretEvent } from "./Secrets";
import { Session } from "./Session";

const STILL = { x: 0, z: 0 };
const DT = 1 / 60;

function def(stage: StageId): SecretDef {
  return secretFor(stage)!;
}

function tracked(stage: StageId) {
  const secrets = new Secrets();
  const events: SecretEvent[] = [];
  secrets.onEvent = (e) => events.push(e);
  secrets.use(def(stage));
  const stand = (x: number, z: number, seconds: number) => {
    for (let t = 0; t < seconds; t += DT) secrets.update(DT, x, z);
  };
  return { secrets, events, stand };
}

describe("secret content", () => {
  it("hides at most one secret per stage, far from the start, clear of the stage's hazards", () => {
    for (const id of STAGE_IDS) expect(SECRETS.filter((s) => s.stage === id).length).toBeLessThanOrEqual(1);
    for (const s of SECRETS) {
      const stage = STAGES[s.stage];
      const vents = new Eruptions();
      vents.use(stage.eruptions);
      const pools = new Pools();
      pools.use(stage.pools);
      const pillars = new Pillars();
      pillars.use(stage.pillars);
      const banners = new Banners();
      banners.use(stage.banners);
      for (const [x, z] of secretSites(s)) {
        // A carried banner's home is by the start: only the place it is found at is far.
        const home = s.puzzle.kind === "carry" && x === s.puzzle.home[0] && z === s.puzzle.home[1];
        expect(home || Math.hypot(x, z) >= 20, `${s.id} at ${x}, ${z}`).toBe(true);
        let near = 0;
        vents.forEachVent(x, z, 5, () => near++);
        pools.forEachPool(x, z, 8, (px, pz, r) => {
          if (Math.hypot(px - x, pz - z) - r < 3) near++;
        });
        pillars.forEachPillar(x, z, 4, () => near++);
        banners.forEachBanner(x, z, 4, () => near++);
        expect(near, `${s.id} at ${x}, ${z}`).toBe(0);
      }
    }
  });
});

describe("Secrets", () => {
  it("lights the four altars in any order, each after standing on it", () => {
    const { secrets, events, stand } = tracked("graveyard");
    const sites = secretSites(def("graveyard"));
    stand(sites[2][0], sites[2][1], 0.5);
    expect(secrets.litCount).toBe(0);
    stand(sites[2][0], sites[2][1], 0.6);
    expect(secrets.litCount).toBe(1);
    for (const k of [0, 3]) stand(sites[k][0], sites[k][1], 1.1);
    expect(secrets.solved).toBe(false);
    stand(sites[1][0], sites[1][1], 1.1);
    expect(secrets.solved).toBe(true);
    expect(events.filter((e) => e === "step")).toHaveLength(4);
    expect(events.at(-1)).toBe("solved");
  });

  it("puts the braziers out when they are lit out of order", () => {
    const { secrets, events, stand } = tracked("abyss");
    const [a, b, c] = secretSites(def("abyss"));
    stand(a[0], a[1], 0.1);
    stand(0, 0, 0.1);
    expect(secrets.litCount).toBe(1);
    stand(c[0], c[1], 0.1);
    expect(secrets.litCount).toBe(0);
    expect(events).toContain("fail");
    for (const s of [a, b, c]) {
      stand(s[0], s[1], 0.1);
      stand(0, 0, 0.1);
    }
    expect(secrets.solved).toBe(true);
  });

  it("fills the rune while the hero stands on it and drains it twice as fast off it", () => {
    const { secrets, stand } = tracked("swamp");
    const p = def("swamp").puzzle as { site: readonly [number, number]; seconds: number };
    stand(p.site[0], p.site[1], 3);
    expect(secrets.progress).toBeCloseTo(0.5, 1);
    stand(0, 0, 1);
    expect(secrets.progress).toBeCloseTo(1 / 6, 1);
    stand(p.site[0], p.site[1], 5.1);
    expect(secrets.solved).toBe(true);
  });

  it("opens the reliquary only with the key its keeper dropped", () => {
    const { secrets, events, stand } = tracked("heaven");
    const p = def("heaven").puzzle as { site: readonly [number, number] };
    stand(p.site[0], p.site[1], 0.2);
    expect(events).toEqual(["sealed"]);
    secrets.enemyDied("gateWarden", 5, 5);
    expect(secrets.keyDropped).toBe(false);
    secrets.enemyDied("marbleColossus", 5, 5);
    secrets.enemyDied("marbleColossus", 9, 9);
    expect([secrets.keyX, secrets.keyZ]).toEqual([5, 5]);
    stand(5, 5, 0.1);
    expect(secrets.hasKey).toBe(true);
    stand(p.site[0], p.site[1], 0.1);
    expect(secrets.solved).toBe(true);
  });

  it("the old banner is picked up where it lies and carried home", () => {
    const { secrets, events, stand } = tracked("citadel");
    const p = def("citadel").puzzle as { from: Spot; home: Spot };
    expect(secrets.keyOnGround).toBe(true);
    stand(p.home[0], p.home[1], 0.2);
    expect(events).toEqual(["sealed"]);
    stand(p.from[0], p.from[1], 0.1);
    expect([secrets.keyOnGround, secrets.hasKey]).toEqual([false, true]);
    stand(p.home[0], p.home[1], 0.1);
    expect(events).toEqual(["sealed", "key", "solved"]);
    secrets.use(def("citadel"));
    expect([secrets.keyOnGround, secrets.hasKey, secrets.solved]).toEqual([true, false, false]);
  });
});

function run(stage: StageId) {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const cues = new CueLog();
  const session = new Session({
    hero,
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    cues,
    rng: seededRng(3),
  });
  session.restart(NO_BOOSTS, "commander", stage, false);
  const stand = (x: number, z: number, seconds: number) => {
    hero.position.set(x, 0, z);
    for (let t = 0; t < seconds && session.state === "playing"; t += DT) session.update(DT, STILL);
  };
  /** Take the first card of every draft in the way (a chest opened on the spot). */
  const skipDrafts = () => {
    while (session.state === "levelup") session.choose(0);
  };
  const solve = () => {
    for (const [x, z] of secretSites(def(stage))) {
      stand(x, z, def(stage).puzzle.kind === "channel" ? 6.2 : 1.2);
      stand(0, 0, 0.1);
    }
  };
  return { session, hero, swarm, cues, stand, solve, skipDrafts };
}

describe("secrets in a run", () => {
  it("graveyard: 冥燈 pulses around the hero and counts as the secret's damage", () => {
    const { session, swarm, cues, stand, solve } = run("graveyard");
    solve();
    expect(session.boons).toEqual(["soulLantern"]);
    expect(session.report().secrets).toEqual(["graveAltars"]);
    expect(cues.count("secretSolve")).toBe(1);
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, 1, 0);
    const before = swarm.hp[i];
    stand(0, 0, BOON.soulLantern.every + 0.1);
    expect(swarm.hp[i]).toBeLessThan(before);
    expect(session.meter.list("secret")[0].id).toBe("soulLantern");
  });

  it("abyss: 熔岩之心 halves burning and sharpens the weapons per stack", () => {
    const { session, hero, solve } = run("abyss");
    solve();
    expect(session.boons).toEqual(["magmaHeart"]);
    expect(hero.burnMul).toBe(BOON.magmaHeart.burnMul);
  });

  it("swamp: 符文共鳴 raises a held passive to its max level, awakened", () => {
    const { session, solve } = run("swamp");
    session.loadout.passives.set("swift", 1);
    solve();
    expect(session.state).toBe("levelup");
    expect(session.draft).toBe("rune");
    expect(session.canReroll).toBe(false);
    expect(session.offers).toEqual([{ kind: "passive", id: "swift", level: PASSIVES.swift.levels.length }]);
    session.choose(0);
    expect(session.loadout.isAwakened("swift")).toBe(true);
  });

  it("swamp: with no passive to raise, 符文共鳴 gives chest drafts instead", () => {
    const { session, solve } = run("swamp");
    solve();
    expect(session.state).toBe("levelup");
    expect(session.draft).toBe("chest");
    session.choose(0);
    expect(session.draft).toBe("chest");
  });

  it("heaven: the colossus's key opens the reliquary, and 天使之翼 lifts the hero once", () => {
    const { session, hero, swarm, stand, skipDrafts } = run("heaven");
    const i = swarm.spawn(0, 0, 1, ENEMY_INDEX.marbleColossus);
    place(swarm, i, 20, 0);
    swarm.damage(i, 99, 0, 0);
    stand(0, 0, 0.1);
    expect(session.secrets.keyOnGround).toBe(true);
    stand(session.secrets.keyX, session.secrets.keyZ, 0.1);
    expect(session.secrets.hasKey).toBe(true);
    skipDrafts();
    const [x, z] = secretSites(def("heaven"))[0];
    stand(x, z, 0.1);
    expect(session.boons).toEqual(["angelWings"]);
    hero.takeDamage(1e6, 1000);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBe(Math.round(hero.maxHp * BOON.angelWings.hpShare));
    hero.takeDamage(1e6, 2000);
    expect(hero.alive).toBe(false);
  });

  it("a new run starts the secret over, with no boons", () => {
    const { session, hero, solve } = run("abyss");
    solve();
    session.restart();
    expect(session.boons).toEqual([]);
    expect(session.secrets.solved).toBe(false);
    expect(hero.burnMul).toBe(1);
  });
});

function store(): Store {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

describe("secrets in the save", () => {
  const report = {
    hero: "commander",
    stage: "graveyard",
    endless: false,
    won: false,
    retreated: false,
    seconds: 300,
    kills: 0,
    level: 5,
    elites: 0,
    bosses: 0,
    curses: 0,
    rank: 0,
    daily: null,
    enemies: [],
    soldiers: [],
    forms: [],
    secrets: ["graveAltars"],
  } as const;

  it("books a secret the first time, with merit, and only once", () => {
    const s = store();
    const progress = new Progress(s);
    const first = progress.recordRun({
      ...report,
      enemies: [],
      soldiers: [],
      forms: [],
      secrets: ["graveAltars"],
    });
    expect(first.secrets).toEqual(["四方祭壇"]);
    expect(first.lines.find((l) => l.label === "首次發現秘密")?.amount).toBe(50);
    expect(new Progress(s).data.secrets).toEqual(["graveAltars"]);
    const again = progress.recordRun({
      ...report,
      enemies: [],
      soldiers: [],
      forms: [],
      secrets: ["graveAltars"],
    });
    expect(again.secrets).toEqual([]);
    expect(again.lines.some((l) => l.label === "首次發現秘密")).toBe(false);
  });

  it("drops unknown secret ids from a stored save", () => {
    const s = store();
    s.setItem("lastBanner.save", JSON.stringify({ version: 1, secrets: ["graveAltars", "nope", 3] }));
    expect(new Progress(s).data.secrets).toEqual(["graveAltars"]);
  });
});
