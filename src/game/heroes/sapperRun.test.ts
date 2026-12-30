import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { BALANCE } from "../../content/balance";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { HeroId } from "../../content/heroes";
import { MARCH } from "../../content/march";
import { MOUNT } from "../../content/mounts";
import { KEG, KEG_HINT, KEG_NEWS } from "../../content/sapper";
import { STAGE_IDS } from "../../content/stages";
import { makeArmy, makeGameSwarm, makeGems, makeHero, place } from "../../test-support/fixtures";
import { DT, makeRun, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { Bot, BOT_STEP } from "../Bot";
import type { Mirror } from "../omens/mirror";
import { PLAIN_RUN, Session } from "../Session";
import type { Stop } from "../march/Route";
import { KEG_STATE } from "./sapper";

/** 連環引信 among everything else that may come up in a run. */

const EAST = { x: 1, z: 0 };

/** The sapper on an empty field: nobody comes, he has no soldiers, and his fire is out. */
function field(): Run {
  const run = makeRun("graveyard", false);
  const { session, swarm, cues } = run;
  session.restart(NO_BOOSTS, "sapper", "graveyard", false);
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  run.gems.drop = () => undefined;
  step(run);
  swarm.clear();
  cues.clear();
  return run;
}

/** An enemy (x, z) away from the hero that stays there. */
function enemy({ swarm, hero }: Run, x: number, z: number, hp = 1e6, id: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(0, 0, hp, ENEMY_INDEX[id]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  swarm.root(i, 1e9);
  return i;
}

/** Kegs that have been lying (x, z) away from the hero for a while. */
function lay(run: Run, ...places: readonly (readonly [number, number])[]): void {
  const { x, z } = run.hero.position;
  for (const [dx, dz] of places) run.session.kegs.lay(x + dx, z + dz, false);
  wait(run, KEG.settle + 0.1);
}

const burst = (run: Run, x: number, z: number) => {
  const { position } = run.hero;
  run.session["ctx"].cues!.emit("fireballBlast", position.x + x, position.z + z, 1.6);
};

describe("連環引信, whatever else goes on", () => {
  it("tells how to kick one as the first comes to lie, and what a level brings, once each", () => {
    const run = field();
    const { session } = run;
    const said: string[] = [];
    const listen = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        step(run);
        const { announcement } = session;
        if (announcement && announcement !== said.at(-1)) said.push(announcement);
      }
    };
    listen(5);
    expect(said).not.toContain(KEG_HINT);
    lay(run, [6, 0], [6, 3]);
    listen(8);
    expect(said.filter((text) => text === KEG_HINT)).toHaveLength(1);
    for (const { from, text } of KEG_NEWS) {
      session.xp.level = from - 1;
      listen(1);
      expect(said).not.toContain(text);
      session.xp.level = from;
      listen(8);
      expect(said.filter((s) => s === text)).toHaveLength(1);
    }
  });

  it("a chain under way goes up over the end of the run, and hurts nobody any more", () => {
    const run = field();
    const { session, hero, swarm, cues } = run;
    lay(run, [5, 0], [8, 0], [11, 0]);
    burst(run, 5, 0);
    const i = enemy(run, 8, 0.5);
    hero.hp = 0;
    for (let t = 0; t < 2; t += DT) session.update(DT, STILL);
    expect(session.state).toBe("dead");
    expect(cues.count("kegBlast")).toBe(3);
    expect(swarm.hp[i]).toBe(1e6);
  });

  it("leaves none behind once the run is put away", () => {
    const run = field();
    lay(run, [5, 0]);
    run.session.retreat();
    run.session.disband();
    expect(run.session.kegs.count).toBe(0);
  });

  it("in 靜默 his fire is out, but he kicks them all the same", () => {
    const run = field();
    const { session, swarm, cues } = run;
    session["syncLoadout"]();
    session.omens.summon("silence");
    lay(run, [2.4, 0]);
    const i = enemy(run, 7, 0);
    wait(run, 2, EAST);
    expect(session.omens.silent).toBe(true);
    expect(cues.count("fireballBlast")).toBe(0);
    expect([cues.count("kegKick"), cues.count("kegBlast")]).toEqual([1, 1]);
    expect(swarm.hp[i]).toBeLessThan(1e6);
  });

  it("in 鏡中之我 a kicked one goes for the reflection, and breaks the mirror", () => {
    const run = field();
    const { session, swarm, cues, hero } = run;
    session.omens.summon("mirror");
    step(run);
    const mirror = session.omens["rule"] as Mirror;
    swarm.hp[swarm.indexOf(mirror.uid)] = 1;
    lay(run, [0, mirror.z - hero.position.z + 3]);
    // (He runs up to the mirror, and the reflection comes to meet him.)
    wait(run, 1.5, { x: 0, z: -1 });
    expect(cues.count("kegKick")).toBe(1);
    expect(mirror.brokenAt).toBeGreaterThan(0);
  });

  it("goes off on the other side of the mirror too, but hurts nobody twice, nor the reflection by that", () => {
    const run = field();
    const { session, swarm, cues, hero } = run;
    session.omens.summon("mirror");
    step(run);
    const mirror = session.omens["rule"] as Mirror;
    const reflection = swarm.indexOf(mirror.uid);
    lay(run, [9, 0]);
    // One stands where only the other side is hit, one between the two, where both reach.
    const far = enemy(run, 9, 2 * (mirror.line - hero.position.z) - 1.5);
    const between = enemy(run, 9, mirror.line - hero.position.z);
    const alone = enemy(run, 9, 1.8);
    burst(run, 9, 0);
    wait(run, 0.4);
    const lost = (i: number) => swarm.maxHp[i] - swarm.hp[i];
    expect(cues.count("kegBlast")).toBe(2);
    expect(session.kegs.bursts).toBe(1);
    expect(lost(alone)).toBeGreaterThan(0);
    expect(lost(far)).toBeCloseTo(lost(alone), 3);
    expect(lost(between)).toBeCloseTo(lost(alone), 3);
    expect(lost(reflection)).toBe(0);
  });

  it("is kicked from the saddle as well, a little sooner", () => {
    const run = field();
    const { session, swarm, hero, cues } = run;
    swarm.damage(enemy(run, 1, 0, 5, "boneGolem"), 10, 0, 0);
    wait(run, MOUNT.kneels + 2 * DT);
    expect(session.mounts.riding).toBe("boneGolem");
    session.kegs.clear();
    session.chests.clear();
    swarm.clear();
    cues.clear();
    lay(run, [5, 0]);
    const { x } = hero.position;
    for (let t = 0; t < 3 && cues.count("kegKick") === 0; t += DT) step(run, EAST);
    const gone = hero.position.x - x;
    expect(cues.count("kegKick")).toBe(1);
    expect(5 - gone).toBeGreaterThan(BALANCE.hero.radius + KEG.radius + KEG.kick.toe);
    expect(5 - gone).toBeLessThanOrEqual(MOUNT.radius + KEG.radius + KEG.kick.toe + 0.01);
  });

  it("waits on the field while the hero is behind a rift", () => {
    const run = field();
    const { session, hero, cues } = run;
    lay(run, [5, 0]);
    const { t } = session.kegs;
    session.rift.summon("maze");
    hero.position.x = session.rift.x;
    hero.position.z = session.rift.z;
    step(run);
    expect(session.rift.inside).toBe(true);
    wait(run, 3, EAST);
    expect(session.kegs.t - t).toBeLessThan(0.1);
    session.rift.quit();
    expect(session.kegs.count).toBe(1);
    expect(session.kegs.state[0]).toBe(KEG_STATE.lies);
    expect(cues.count("kegBlast")).toBe(0);
  });

  it("stays behind on a march", () => {
    const run = makeRun("graveyard", false);
    const { session } = run;
    session.restart(NO_BOOSTS, "sapper", "graveyard", false, { ...PLAIN_RUN, march: STAGE_IDS });
    session.choose(0);
    session.kegs.lay(4, 0, false);
    const stop: Stop = session.march.route!.stops.find((s) => s.kind !== "camp" && s.layer > 0)!;
    session.elapsed = MARCH.seconds;
    session["setOut"](stop);
    expect([session.kegs.on, session.kegs.count]).toEqual([true, 0]);
  });
});

/** A real run of `seconds` with the bot at the keys, in which the hero cannot fall; and where everybody is at its end. */
function botRun(hero: HeroId, seconds: number, prepare?: (session: Session) => void) {
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({
    hero: makeHero(),
    army: makeArmy(5),
    swarm,
    gems,
    time,
    rng: seededRng(105),
  });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  prepare?.(session);
  const bot = new Bot(5);
  const move = { x: 0, z: 0 };
  for (let t = 0; t < seconds; t += BOT_STEP) {
    if (session.state === "levelup") session.choose(bot.pick(session));
    bot.steer(session, swarm, gems, move, BOT_STEP);
    session.update(BOT_STEP, move);
    session.hero.hp = session.hero.maxHp;
  }
  const { kills, xp, meter } = session;
  const crowd = swarm.x.slice(0, swarm.count).join(" ");
  return {
    session,
    print: JSON.stringify([session.hero.position, kills, xp.level, meter.total, crowd]),
  };
}

describe("連環引信 in a run", () => {
  it("goes off all the time, in chains now and then, and the same from the same seed", () => {
    const { session, print } = botRun("sapper", 90);
    expect(session.kegs.bursts).toBeGreaterThan(10);
    expect(session.kegs.longest).toBeGreaterThan(1);
    expect(session.meter.list("trait")[0].damage).toBeGreaterThan(0);
    expect(botRun("sapper", 90).print).toBe(print);
  });

  it("leaves a run of anybody else as it was", () => {
    const without = botRun("blademaster", 30, ({ kegs }) => {
      kegs.update = () => undefined;
      kegs.heard = () => undefined;
      kegs.struck = () => undefined;
      kegs.fell = () => false;
    });
    expect(botRun("blademaster", 30).print).toBe(without.print);
  });
});
