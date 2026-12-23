import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { ECLIPSE, GHOSTS, GIANTS, GOLD, METEORS, MOUNTAIN, OMEN, OMEN_IDS, TWINS } from "../../content/omens";
import { place } from "../../test-support/fixtures";
import {
  DT,
  goIn,
  makeRun,
  rise,
  step,
  STILL,
  toPanel,
  wait,
  win,
  type Run,
} from "../../test-support/towerRun";
import { Bot } from "../Bot";
import type { Ghosts } from "./ghosts";
import type { Giants } from "./giants";
import type { Gold } from "./gold";
import type { Mountain } from "./mountain";
import type { OmenSchedule } from "./OmenSchedule";
import type { Twins } from "./twins";

const RIGHT = { x: 1, z: 0 };

/** A run on the graveyard whose hero does no harm of its own, and nobody else on the field. */
function quiet(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  return run;
}

const scheduleOf = (run: Run) => run.session.omens["schedule"] as OmenSchedule;

/** A common enemy with `hp` at (x, z) that stays where it is, unless `free`. */
function enemy(run: Run, x: number, z: number, hp = 1e6, free = false): number {
  const { swarm } = run;
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.skeleton);
  place(swarm, i, x, z);
  if (!free) swarm.root(i, 1e9);
  return i;
}

/** One blow on `i` from the hero. */
const hit = (run: Run, i: number, amount: number) => {
  run.swarm.source = "whirl";
  run.swarm.damage(i, amount, run.hero.position.x, run.hero.position.z);
  run.swarm.source = "";
};

const near = (run: Run, i: number) =>
  Math.hypot(run.swarm.x[i] - run.hero.position.x, run.swarm.z[i] - run.hero.position.z);

/** Everything an omen may have changed that is not its own. */
function switches({ session, swarm, army }: Run) {
  const { omens, hazards } = session;
  return {
    phase: omens.phase,
    pace: omens.pace,
    silent: omens.silent,
    guard: swarm.guard,
    heading: swarm.heading,
    blind: swarm.blind,
    crossfire: hazards.crossfire,
    haste: swarm.rouseHaste,
    might: swarm.rouseDamage,
    fury: army.fury,
  };
}

/** No enemy bears a trace of an omen: neither mark, nor frenzy, nor another size. */
function untouched({ swarm }: Run): void {
  for (let i = 0; i < swarm.count; i++) {
    const size = swarm.scale[i] / swarm.kinds[swarm.kind[i]].scale;
    expect({ mark: swarm.mark[i], roused: swarm.isRoused(i), size: size > 0.9 && size < 1.1 }).toEqual({
      mark: 0,
      roused: false,
      size: true,
    });
  }
}

/** The first omen of a run with this seed. */
const plan = (seed: number) => {
  const s = scheduleOf(makeRun("graveyard", false, seed));
  return [s.id, s.at];
};

/** Where the next enemy comes from, after omen `id` has begun (and drawn at random). */
const spots = (id: "gold" | null) => {
  const run = makeRun("graveyard", false, 8);
  if (id) run.session.omens.summon(id);
  run.session.omens["rule"]?.end?.(run.session.omens["c"]);
  return [run.swarm.spawn(0, 0, 1), run.swarm.x[0], run.swarm.z[0]];
};

/** How far an enemy walks toward the hero in a second. */
const walked = (move: typeof STILL, id: "mountain" | null) => {
  const run = quiet();
  if (id) run.session.omens.summon(id);
  wait(run, 1, move);
  const i = enemy(run, run.hero.position.x, 9, 1e6, true);
  const from = near(run, i);
  const z = run.swarm.z[i];
  wait(run, 1, move);
  return move === STILL ? from - near(run, i) : z - run.swarm.z[i];
};

describe("Omens", () => {
  it("announces an omen, lets it rule for half a minute, and tells when it is over", () => {
    const run = quiet();
    const { session, cues } = run;
    const { at, id } = scheduleOf(run);
    session.elapsed = at - OMEN.lead - 0.5;
    wait(run, 0.4);
    expect(session.omens.phase).toBe("idle");
    wait(run, 0.3);
    expect([session.omens.phase, session.omens.id]).toEqual(["coming", id]);
    expect(session.omens.left).toBeGreaterThan(OMEN.lead - 0.4);
    expect(session.omens.ruling).toBeNull();
    wait(run, OMEN.lead);
    expect(session.omens.ruling).toBe(id);
    wait(run, OMEN.seconds - 1);
    expect(session.omens.ruling).toBe(id);
    wait(run, 1.2);
    expect([session.omens.phase, session.omens.id]).toEqual(["idle", null]);
    expect([cues.count("omenComing"), cues.count("omenBegin"), cues.count("omenEnd")]).toEqual([1, 1, 1]);
    expect(session.report().omens).toEqual([id]);
    expect(scheduleOf(run).at).toBeGreaterThan(OMEN.at[1] - OMEN.jitter - 1);
  });

  it("is the same for everybody who plays the same seed, and spends none of the run's other luck", () => {
    expect(plan(8)).toEqual(plan(8));
    expect(plan(8)).not.toEqual(plan(9));
    // An omen that draws at random leaves the spawns where they were.
    expect(spots("gold")).toEqual(spots(null));
  });

  it("does not come in a calm run", () => {
    const run = quiet();
    run.session.restart(undefined, undefined, undefined, false, { rank: 0, daily: null, calm: true });
    for (const at of OMEN.at) {
      run.session.elapsed = at - 1;
      wait(run, 12);
      expect(run.session.omens.phase).toBe("idle");
    }
  });

  it("skips one the clock has jumped past, and ends at once when a boss is due", () => {
    const run = quiet();
    const { session } = run;
    session.elapsed = 200;
    wait(run, 0.1);
    expect(session.omens.phase).toBe("idle");
    expect(scheduleOf(run).at).toBeGreaterThan(300);
    session.omens.summon("silence");
    expect(session.omens.silent).toBe(true);
    session.elapsed = 600 - OMEN.clear + 0.1;
    step(run);
    expect(session.omens.phase).toBe("idle");
    expect(session.omens.silent).toBe(false);
  });

  it("whatever it changed is as before once it ends: by itself, by death, retreat or a new run", () => {
    for (const id of OMEN_IDS) {
      const ways: Record<string, (run: Run) => void> = {
        time: (run) => (run.session.omens.left = 0.01),
        boss: (run) => (run.session.elapsed = 480 - OMEN.clear + 0.5),
        death: (run) => {
          run.hero.takeDamage(1e9, run.time.value + 99);
          expect(run.hero.alive).toBe(false);
        },
        retreat: (run) => run.session.retreat(),
        restart: (run) => run.session.restart(),
      };
      for (const [way, end] of Object.entries(ways)) {
        const run = quiet();
        const before = switches(run);
        for (let k = 0; k < 24; k++)
          enemy(run, Math.cos(k) * (2 + k / 3), Math.sin(k) * (2 + k / 3), 60, true);
        run.session.omens.summon(id);
        for (let t = 0; t < 6; t += DT) {
          // (Not the reflection: once it is broken the omen is over.)
          if (run.swarm.kinds[run.swarm.kind[0]].raisable) run.swarm.damage(0, 3, 0, 0);
          step(run, t % 2 < 1 ? RIGHT : STILL);
          if (run.session.state === "levelup") run.session.choose(0);
        }
        expect({ id, ruling: run.session.omens.ruling }).toEqual({ id, ruling: id });
        end(run);
        run.session.update(DT, STILL);
        run.session.update(DT, STILL);
        expect({ id, way, ...switches(run) }).toEqual({ id, way, ...before });
        untouched(run);
      }
    }
  });

  it("waits outside 通天塔: nothing of it holds in there, and it goes on with the time it had left", () => {
    const run = makeRun("citadel", true, 3);
    const { session, swarm } = run;
    rise(run);
    session.elapsed = 760;
    swarm.clear();
    for (const id of OMEN_IDS) {
      session.elapsed = 760;
      session.omens.summon(id);
      wait(run, 1);
      const held = switches(run);
      const { left } = session.omens;
      goIn(run);
      wait(run, 2);
      expect(session.tower.inside).toBe(true);
      expect({ id, showing: session.omens.showing, ruling: session.omens.ruling }).toEqual({
        id,
        showing: false,
        ruling: null,
      });
      expect(session.omens.pace).toBe(1);
      expect([session.omens.silent, swarm.heading, swarm.blind, run.army.fury]).toEqual([
        false,
        undefined,
        0,
        1,
      ]);
      expect(session.omens.left).toBeCloseTo(left, 0);
      const wasLeft = session.omens.left;
      win(run);
      toPanel(run);
      session.choose(1);
      expect(session.tower.inside).toBe(false);
      expect(session.omens.left).toBe(wasLeft);
      step(run);
      expect(session.omens.ruling).toBe(id);
      const { pace: _now, ...after } = switches(run);
      const { pace: _then, ...then } = held;
      expect({ id, ...after }).toEqual({ id, ...then });
      session.omens.stop();
      // Away from the gate, so that it can be entered again.
      run.hero.position.x += 6;
      wait(run, 0.1);
    }
  });

  it("does not come while the hero is in 通天塔", () => {
    const run = makeRun("citadel", true, 3);
    rise(run);
    const { session } = run;
    session.elapsed = scheduleOf(run).at - OMEN.lead - 0.2;
    while (session.elapsed < 700) {
      session.elapsed = scheduleOf(run).at - OMEN.lead - 0.2;
      if (session.elapsed < 700) wait(run, OMEN.lead + 0.4);
      session.omens.stop();
    }
    session.elapsed = scheduleOf(run).at - OMEN.lead - 0.2;
    goIn(run);
    wait(run, 5);
    expect(session.omens.phase).toBe("idle");
  });

  it("announces nothing while the panel of 通天塔 is open, at its gate or between two floors", () => {
    const run = makeRun("citadel", true, 3);
    rise(run);
    const { session, cues } = run;
    session.tower.ask();
    toPanel(run);
    // Due the moment the panel opens.
    session.elapsed = scheduleOf(run).at - OMEN.lead + 0.1;
    const linger = () => {
      for (let k = 0; k < 60; k++) step(run);
      return [session.draft, session.omens.phase, cues.count("omenComing")];
    };
    expect(linger()).toEqual(["tower", "idle", 0]);
    session.choose(0);
    win(run);
    toPanel(run);
    expect(linger()).toEqual(["tower", "idle", 0]);
    // Outside again it comes, with all the warning it should give.
    session.choose(1);
    step(run);
    expect(session.omens.phase).toBe("coming");
    expect(session.omens.left).toBeGreaterThan(OMEN.lead - 0.3);
  });
});

describe("不動如山", () => {
  it("all but stops the enemies while the hero stands, and lets them rush when it moves", () => {
    const plain = walked(STILL, null);
    expect(walked(STILL, "mountain")).toBeLessThan(plain * 0.2);
    expect(walked(RIGHT, "mountain")).toBeGreaterThan(walked(RIGHT, null) * 1.25);
  });

  it("gathers might underfoot and lets it loose with a step", () => {
    const run = quiet();
    run.session.omens.summon("mountain");
    const i = enemy(run, 2, 0);
    wait(run, MOUNTAIN.full + 0.2);
    const rule = run.session.omens.rule as Mountain;
    expect(rule.might).toBe(1);
    const hp = run.swarm.hp[i];
    step(run, RIGHT);
    expect(run.swarm.hp[i]).toBeLessThan(hp);
    expect(rule.might).toBe(0);
    expect(run.session.meter.list("omen").map((r) => r.id)).toEqual(["mountain"]);
    expect(run.session.meter.list("weapon").every((r) => r.damage === 0)).toBe(true);
  });
});

describe("the bot in 不動如山", () => {
  it("stands until the might is full, then takes the step that frees it", () => {
    const run = quiet();
    const bot = new Bot(1);
    run.session.omens.summon("mountain");
    for (let k = 0; k < 6; k++) enemy(run, 3 + k * 0.3, 1);
    const move = { x: 0, z: 0 };
    let stood = 0;
    for (let t = 0; t < MOUNTAIN.full + 0.5 && run.cues.count("omenQuake") === 0; t += DT) {
      bot.steer(run.session, run.swarm, run.gems, move, DT);
      if (move.x === 0 && move.z === 0) stood += DT;
      step(run, move);
    }
    expect(stood).toBeGreaterThan(MOUNTAIN.full - 0.1);
    expect(run.cues.count("omenQuake")).toBe(1);
  });
});

describe("顛倒重力", () => {
  it("flings whoever is struck, and it comes down on the others", () => {
    const run = quiet();
    run.session.omens.summon("gravity");
    step(run);
    const i = enemy(run, 4, 0);
    const uid = run.swarm.uid[i];
    const others = Array.from({ length: 14 }, (_, k) => enemy(run, 5 + (k % 5) * 0.8, (k % 3) * 0.9 - 0.9));
    step(run);
    hit(run, i, 1);
    step(run);
    expect(run.swarm.tossUntil[run.swarm.indexOf(uid)]).toBeGreaterThan(run.time.value);
    wait(run, 1);
    expect(others.some((j) => run.swarm.hp[j] < 1e6)).toBe(true);
    expect(run.session.meter.list("omen")[0].damage).toBeGreaterThan(0);
    // Not again at once.
    hit(run, run.swarm.indexOf(uid), 1);
    step(run);
    expect(run.swarm.tossUntil[run.swarm.indexOf(uid)]).toBeLessThan(run.time.value);
  });

  it("lets the hero slide", () => {
    const run = quiet();
    run.session.omens.summon("gravity");
    wait(run, 2, RIGHT);
    const { x } = run.hero.position;
    wait(run, 0.3, STILL);
    expect(run.hero.position.x).toBeGreaterThan(x + 0.4);
    wait(run, 2, STILL);
    const rest = run.hero.position.x;
    wait(run, 0.5, STILL);
    expect(run.hero.position.x).toBe(rest);
  });
});

describe("亡者倒戈", () => {
  it("the fallen rise and strike their own, then fade", () => {
    const run = quiet();
    run.session.omens.summon("ghosts");
    const alive = enemy(run, 6, 0);
    const uid = run.swarm.uid[alive];
    const dead = enemy(run, 4, 0, 1);
    step(run);
    hit(run, dead, 5);
    const rule = run.session.omens.rule as Ghosts;
    expect(rule.count).toBe(1);
    wait(run, 2);
    expect(run.swarm.hp[run.swarm.indexOf(uid)]).toBeLessThan(1e6);
    expect(run.session.meter.list("omen").map((r) => r.id)).toEqual(["ghosts"]);
    wait(run, GHOSTS.seconds);
    expect(rule.count).toBe(0);
  });

  it("a fallen soldier's ghost goes for the hero until it stands again", () => {
    const run = makeRun("graveyard", false, 3);
    run.session["director"].update = () => undefined;
    const [soldier] = run.army.list;
    run.session.omens.summon("ghosts");
    run.army.hurt(soldier, 1e9, run.time.value);
    expect(soldier.fallen).toBe(true);
    step(run);
    const rule = run.session.omens.rule as Ghosts;
    expect(rule.foes).toHaveLength(1);
    let lost = false;
    for (let t = 0; t < 4; t += DT) {
      run.hero.hp = run.hero.maxHp;
      run.session.update(DT, STILL);
      if (run.hero.hp < run.hero.maxHp - 1) lost = true;
      if (soldier.fallen) soldier.respawnAt = 1e9;
    }
    expect(lost).toBe(true);
    run.army.raiseFallen(1);
    step(run);
    expect(rule.foes).toHaveLength(0);
  });
});

describe("日蝕", () => {
  it("doubles blows in the dark, and nobody out there comes for the hero", () => {
    const run = quiet();
    run.session.omens.summon("eclipse");
    const dark = enemy(run, 9, 0, 1e6, true);
    const lit = enemy(run, 2, 0);
    step(run);
    const before = [run.swarm.hp[dark], run.swarm.hp[lit]];
    hit(run, dark, 100);
    hit(run, lit, 100);
    expect(before[0] - run.swarm.hp[dark]).toBeCloseTo(100 * ECLIPSE.blow, 0);
    expect(before[1] - run.swarm.hp[lit]).toBeCloseTo(100, 0);
    const uid = run.swarm.uid[dark];
    wait(run, 1.5);
    // Left alone it would have walked 3 m closer.
    expect(near(run, run.swarm.indexOf(uid))).toBeGreaterThan(7);
  });

  it("whoever comes into the light goes wild", () => {
    const run = quiet();
    run.session.omens.summon("eclipse");
    const i = enemy(run, 9, 0, 1e6, true);
    step(run);
    expect(run.swarm.isRoused(i)).toBe(false);
    place(run.swarm, i, 4, 0);
    step(run);
    expect(run.swarm.isRoused(i)).toBe(true);
    expect(run.swarm.rouseHaste).toBeGreaterThan(1.5);
  });
});

describe("黃金雨", () => {
  it("is the hero's to pick up, or feeds the enemies, who give it back with interest", () => {
    const run = quiet();
    run.session.omens.summon("gold");
    const rule = run.session.omens.rule as Gold;
    wait(run, 3);
    expect(rule.count + run.gems.count).toBeGreaterThan(1);
    // A nugget beside the hero is taken like a gem.
    rule.x[0] = run.hero.position.x + 1;
    rule.z[0] = run.hero.position.z;
    rule.at[0] = 0;
    const { xp } = run.session;
    const had = xp.xp + xp.level * 1000;
    wait(run, 0.6);
    expect(run.session.xp.xp + run.session.xp.level * 1000).toBeGreaterThan(had);

    const i = enemy(run, 7, 7, 40);
    const uid = run.swarm.uid[i];
    const size = run.swarm.scale[i];
    step(run);
    rule.count = 1;
    [rule.x[0], rule.z[0], rule.at[0]] = [7, 7, 0];
    step(run);
    const eater = run.swarm.indexOf(uid);
    expect(run.swarm.mark[eater]).toBe(1);
    expect(run.swarm.scale[eater]).toBeGreaterThan(size);
    expect(run.swarm.hp[eater]).toBeGreaterThan(40);
    rule.count = 0;
    const gems = run.gems.count;
    hit(run, eater, 1e4);
    // Its own gem, and what it had eaten.
    expect(run.gems.count).toBeGreaterThanOrEqual(gems + 2);
    expect(GOLD.interest).toBeGreaterThan(1);
  });
});

describe("巨人之夢", () => {
  it("swells a few of the crowd: tougher and bigger to see, no wider to bump into", () => {
    const run = quiet();
    for (let k = 0; k < 20; k++) enemy(run, 7 + (k % 3), k * 0.4 - 4, 50);
    run.session.omens.summon("giants");
    const rule = run.session.omens.rule as Giants;
    expect(rule.list).toHaveLength(GIANTS.first);
    wait(run, GIANTS.growFor + 0.1);
    const { swarm } = run;
    for (const g of rule.list) {
      const i = swarm.indexOf(g.uid);
      expect(swarm.scale[i] / g.scale).toBeCloseTo(GIANTS.size, 1);
      expect(swarm.maxHp[i]).toBeCloseTo(50 * GIANTS.hp, 0);
      expect(swarm.kinds[swarm.kind[i]].radius).toBeLessThanOrEqual(0.95);
    }
  });

  it("crushes its own kind underfoot, warns the hero, and bursts into treasure", () => {
    const run = quiet();
    const { swarm } = run;
    enemy(run, 8, 0, 50);
    run.session.omens.summon("giants");
    const rule = run.session.omens.rule as Giants;
    expect(rule.list).toHaveLength(1);
    const around = Array.from({ length: 6 }, (_, k) => enemy(run, 6.4 + (k % 3) * 0.7, k < 3 ? 0.7 : -0.7));
    let warned = false;
    for (let t = 0; t < GIANTS.growFor + GIANTS.warn + 0.3; t += DT) {
      step(run);
      warned ||= run.session.hazards.list.some((h) => h.role === "strike" && h.radius === GIANTS.radius);
    }
    expect(warned).toBe(true);
    expect(around.some((i) => swarm.hp[i] < 1e6)).toBe(true);
    const gems = run.gems.count;
    hit(run, swarm.indexOf(rule.list[0].uid), 1e7);
    expect(run.gems.count).toBeGreaterThanOrEqual(gems + GIANTS.gems);
  });
});

describe("雙生命運", () => {
  it("what one suffers both suffer, and whoever is left alone goes wild", () => {
    const run = quiet();
    const { swarm } = run;
    enemy(run, 6, 0, 100);
    enemy(run, 6, 2, 500);
    const [a, b] = [swarm.uid[0], swarm.uid[1]];
    run.session.omens.summon("twins");
    step(run);
    expect((run.session.omens.rule as Twins).count).toBe(1);
    hit(run, swarm.indexOf(a), 30);
    step(run);
    expect(swarm.hp[swarm.indexOf(a)]).toBeCloseTo(70, 3);
    expect(swarm.hp[swarm.indexOf(b)]).toBeCloseTo(470, 3);
    // Overkill is not shared: only what it really lost.
    hit(run, swarm.indexOf(a), 9999);
    step(run);
    expect(swarm.hp[swarm.indexOf(b)]).toBeCloseTo(400, 3);
    expect(swarm.isRoused(swarm.indexOf(b))).toBe(true);
    expect(run.session.meter.list("omen")[0]).toMatchObject({ id: "twins", damage: 100 });
    expect(TWINS.haste).toBeGreaterThan(1);
  });

  it("lets go of two pulled far apart, and nobody goes wild over it", () => {
    const run = quiet();
    const { swarm } = run;
    enemy(run, 6, 0);
    enemy(run, 6, 2);
    run.session.omens.summon("twins");
    step(run);
    const rule = run.session.omens.rule as Twins;
    expect(rule.count).toBe(1);
    place(swarm, 1, 6, 2 + TWINS.slack);
    step(run);
    expect(rule.count).toBe(0);
    expect([swarm.isRoused(0), swarm.isRoused(1), swarm.mark[0], swarm.mark[1]]).toEqual([
      false,
      false,
      0,
      0,
    ]);
  });

  it("ties newcomers too, an elite only to one of the crowd", () => {
    const run = quiet();
    const { swarm } = run;
    run.session.omens.summon("twins");
    const golems = [0, 1].map((k) => swarm.uid[swarm.spawnAt(6, k * 2, 4000, ENEMY_INDEX.boneGolem)]);
    step(run);
    expect((run.session.omens.rule as Twins).count).toBe(0);
    const i = enemy(run, 7, 1, 20);
    step(run);
    step(run);
    expect((run.session.omens.rule as Twins).count).toBe(1);
    hit(run, i, 20);
    step(run);
    const lost = golems.map((uid) => 4000 - swarm.hp[swarm.indexOf(uid)]);
    expect(lost.toSorted((p, q) => p - q)).toEqual([0, 20]);
  });
});

describe("靜默", () => {
  it("stills every weapon, doubles the soldiers' pace and throws aside whoever the hero runs into", () => {
    const run = makeRun("graveyard", false, 3);
    run.session["director"].update = () => undefined;
    const { session, swarm, army } = run;
    session.omens.summon("silence");
    expect(army.fury).toBe(2);
    const i = enemy(run, 1.6, 0);
    const uid = swarm.uid[i];
    army.clear();
    wait(run, 1.5);
    expect(swarm.hp[swarm.indexOf(uid)]).toBe(1e6);
    wait(run, 0.4, RIGHT);
    expect(swarm.hp[swarm.indexOf(uid)]).toBeLessThan(1e6);
    expect(session.meter.list("weapon").every((r) => r.damage === 0)).toBe(true);
    expect(session.meter.list("omen")[0].damage).toBeGreaterThan(0);
  });
});

describe("流星祭", () => {
  it("falls on the thickest of the crowd, long announced, and leaves experience", () => {
    const run = quiet();
    const { swarm } = run;
    for (let k = 0; k < 9; k++) enemy(run, 6 + (k % 3) * 0.8, Math.floor(k / 3) * 0.8, 1e6);
    enemy(run, -8, 0);
    run.session.omens.summon("meteors");
    const gems = run.gems.count;
    let t = 0;
    for (; t < 1; t += DT) step(run, t % 0.4 < 0.2 ? RIGHT : { x: -1, z: 0 });
    const strike = run.session.hazards.list.find((h) => h.role === "strike")!;
    expect(strike.x).toBeGreaterThan(5);
    expect(strike.at - strike.born).toBeCloseTo(METEORS.warn, 5);
    for (; t < 2.5; t += DT) step(run, t % 0.4 < 0.2 ? RIGHT : { x: -1, z: 0 });
    expect(swarm.hp[4]).toBeLessThan(1e6);
    expect(run.gems.count).toBeGreaterThan(gems);
  });

  it("comes for a hero who stands still", () => {
    const run = quiet();
    run.session.omens.summon("meteors");
    wait(run, METEORS.still + 0.2);
    const { x, z } = run.hero.position;
    expect(run.session.hazards.list.some((h) => Math.hypot(h.x - x, h.z - z) < 0.1)).toBe(true);
  });
});
