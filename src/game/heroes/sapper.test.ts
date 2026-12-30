import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { HeroId } from "../../content/heroes";
import { KEG, kegDamage, kegEvery, linkMul } from "../../content/sapper";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { goIn, makeRun, rise } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { Bot } from "../Bot";
import { Chronicle } from "../Chronicle";
import { CueLog } from "../cues";
import { Session } from "../Session";
import { ThunderShell } from "../weapons/fused/ThunderShell";
import { KEG_STATE } from "./sapper";

const DT = 1 / 60;
const STILL = { x: 0, z: 0 };
const EAST = { x: 1, z: 0 };

/** A run on an empty field: nobody comes, and the hero's own weapons stay quiet. */
function field(hero: HeroId = "sapper", shown = true) {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const cues = new CueLog();
  const leader = makeHero();
  const gems = makeGems();
  // Nobody levels up in the middle of it.
  gems.drop = () => undefined;
  const army = makeArmy();
  const session = new Session({
    hero: leader,
    army,
    swarm,
    gems,
    time,
    ...(shown && { cues }),
    rng: seededRng(3),
  });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  session["director"].update = () => undefined;
  session["weapons"].clear();
  return { session, swarm, army, gems, hero: leader, cues, kegs: session.kegs };
}
type Field = ReturnType<typeof field>;

function step({ session, hero }: Field, seconds = DT, move = STILL): void {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    hero.hp = hero.maxHp;
    session.update(DT, move);
  }
}

/** An enemy that stays where it is put. */
function enemy({ swarm }: Field, x: number, z: number, hp = 1e6, id: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[id]);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

/** `n` of the crowd fall at (x, z), one after another. */
function fall(run: Field, n: number, x = 3, z = 0): void {
  for (let k = 0; k < n; k++) run.swarm.damage(enemy(run, x, z, 1), 10, 0, 0);
}

/** Kegs that have been lying at these places for a while. */
function lay(run: Field, ...places: readonly (readonly [number, number])[]): void {
  for (const [x, z] of places) run.kegs.lay(x, z, false);
  step(run, KEG.settle + 0.05);
}

/** What the hero's weapons tell when they burst at (x, z). */
function bursts({ session }: Field, x: number, z: number, size = 1.6): void {
  session["ctx"].cues!.emit("fireballBlast", x, z, size);
}

describe("連環引信", () => {
  it("leaves a keg for every so many who fall near the sapper, instead of a corpse", () => {
    const run = field();
    fall(run, kegEvery(1) - 1);
    expect(run.kegs.count).toBe(0);
    fall(run, 1);
    expect([run.kegs.count, run.cues.count("kegDrop")]).toEqual([1, 1]);
    expect([run.kegs.x[0], run.kegs.z[0]]).toEqual([3, 0]);
    // The others lie there for a while yet; the last one has left nothing but the keg.
    step(run, 0.05);
    expect(run.swarm.count).toBe(kegEvery(1) - 1);
    // Those who fall far from him leave nothing.
    fall(run, kegEvery(1) * 2, KEG.reach + 1);
    expect(run.kegs.count).toBe(1);
  });

  it("leaves them sooner from a level on", () => {
    expect([1, 11, 12, 40].map(kegEvery)).toEqual([8, 8, 6, 6]);
    const run = field();
    run.session.xp.level = 12;
    fall(run, 6);
    expect(run.kegs.count).toBe(1);
  });

  it("does nothing for the other heroes", () => {
    const run = field("commander");
    fall(run, KEG.most * 8);
    step(run, 0.5);
    expect(run.kegs.count).toBe(0);
    expect(run.session.meter.list("trait")).toEqual([]);
    expect(run.cues.list.filter(({ name }) => name.startsWith("keg"))).toEqual([]);
  });

  it("lies there by itself, whoever stands beside it", () => {
    const run = field();
    const foe = enemy(run, 5, 0);
    lay(run, [5, 0.5]);
    step(run, 20);
    expect([run.kegs.count, run.swarm.hp[foe]]).toEqual([1, 1e6]);
  });

  it("goes off a moment after a blow of his has burst beside it, and hurts whoever is near", () => {
    const run = field();
    const near = enemy(run, 6, 1);
    const far = enemy(run, 6, KEG.blast + 1.5);
    lay(run, [6, 0]);
    bursts(run, 6, 1.8);
    expect(run.kegs.state[0]).toBe(KEG_STATE.lit);
    expect(run.cues.count("kegLit")).toBe(1);
    step(run, KEG.spark.wait + 0.05);
    expect([run.kegs.count, run.cues.count("kegBlast")]).toEqual([0, 1]);
    const { hp } = run.swarm;
    expect(1e6 - hp[near]).toBeCloseTo(kegDamage(1) * run.session["commonHp"], 0);
    expect(hp[far]).toBe(1e6);
    // It is his trait's on the meter.
    const [row] = run.session.meter.list("trait");
    expect([row.id, Math.round(row.damage)]).toEqual(["sapper", Math.round(1e6 - hp[near])]);
  });

  it("is lit by what bursts and not by a blade, nor from too far off", () => {
    const run = field();
    lay(run, [6, 0]);
    run.session["ctx"].cues!.emit("whirl", 5, 0, 3);
    bursts(run, 6, 3);
    expect(run.kegs.state[0]).toBe(KEG_STATE.lies);
    // 烈焰噴射 burns before him only.
    run.session["ctx"].cues!.emit("flamethrower", 1, 0, 6, Math.PI);
    expect(run.kegs.state[0]).toBe(KEG_STATE.lies);
    run.session["ctx"].cues!.emit("flamethrower", 1, 0, 6, 0.1);
    expect(run.kegs.state[0]).toBe(KEG_STATE.lit);
  });

  it("is lit by 震天雷, the one skill 火球投擲 fuses into by itself", () => {
    const run = field();
    const { session, swarm, kegs } = run;
    lay(run, [6, 0]);
    enemy(run, 5, 0, 1e6);
    session["weapons"].set("fireball", new ThunderShell());
    for (let t = 0; t < 3 && kegs.count > 0; t += 1 / 60) step(run, 1 / 60);
    expect(kegs.bursts).toBe(1);
    expect(swarm.alive).toBe(1);
  });

  it("hears his blows in a run that nobody watches", () => {
    const run = field("sapper", false);
    lay(run, [6, 0]);
    bursts(run, 6, 0);
    step(run, KEG.spark.wait + 0.05);
    expect(run.kegs.count).toBe(0);
  });

  it("is not lit by the very blow that has left it", () => {
    const run = field();
    fall(run, 8);
    bursts(run, 3, 0);
    expect(run.kegs.state[0]).toBe(KEG_STATE.lies);
  });

  it("hurts neither the hero nor his soldiers", () => {
    const run = field();
    run.session.loadout.roster.recruit("footman");
    run.session["syncLoadout"]();
    const [soldier] = run.army.list;
    lay(run, [0, 0.6]);
    soldier.position.set(0, 0, 0.8);
    const { hp } = soldier;
    run.kegs["light"](0, 0, 2, false);
    run.hero.hp = 77;
    for (let k = 0; k < 10; k++) run.session.update(DT, STILL);
    expect(run.cues.count("kegBlast")).toBe(1);
    expect(run.hero.hp).toBeGreaterThanOrEqual(77);
    expect(soldier.hp).toBe(hp);
  });

  it("is kicked by walking into it, rolls some metres that way and goes off where it stops", () => {
    const run = field();
    lay(run, [1.2, 0]);
    const foe = enemy(run, 7, 1);
    step(run, 0.12, EAST);
    expect([run.kegs.state[0], run.cues.count("kegKick")]).toEqual([KEG_STATE.rolls, 1]);
    step(run, 0.5);
    expect(run.kegs.x[0]).toBeGreaterThan(4);
    expect(Math.abs(run.kegs.z[0])).toBeLessThan(0.1);
    step(run, 0.7);
    expect(run.kegs.count).toBe(0);
    const { x, z } = run.cues.list.find(({ name }) => name === "kegBlast")!;
    expect(x).toBeGreaterThan(6);
    expect(x).toBeLessThan(8);
    expect(Math.abs(z)).toBeLessThan(0.1);
    expect(run.swarm.hp[foe]).toBeLessThan(1e6);
  });

  it("stays where it is while he stands beside it or walks away from it", () => {
    const run = field();
    lay(run, [0.7, 0]);
    step(run, 1);
    step(run, 0.5, { x: -1, z: 0 });
    expect([run.kegs.count, run.kegs.state[0], run.cues.count("kegKick")]).toEqual([1, KEG_STATE.lies, 0]);
  });

  it("goes for somebody big who is about where he kicks, and goes off at him", () => {
    const run = field();
    const big = enemy(run, 4.5, 1.3, 1e6, "boneGolem");
    lay(run, [1.2, 0]);
    step(run, 0.12, EAST);
    step(run, 0.6);
    expect(run.kegs.count).toBe(0);
    const lost = 1e6 - run.swarm.hp[big];
    expect(lost).toBeCloseTo(kegDamage(1) * run.session["commonHp"] * KEG.big, 0);
  });

  it("pushes another one along that it is kicked into", () => {
    const run = field();
    lay(run, [1.2, 0], [3, 0]);
    step(run, 0.12, EAST);
    step(run, 0.3);
    expect(run.cues.count("kegKnock")).toBe(1);
    expect(run.kegs.count).toBe(2);
    expect(Math.max(run.kegs.x[0], run.kegs.x[1])).toBeGreaterThan(3.8);
    step(run, 2);
    expect([run.kegs.count, run.cues.count("kegBlast")]).toEqual([0, 2]);
  });

  it("sets off the next one within reach, and each is harder than the one before", () => {
    const run = field();
    const places = [5, 9, 13, 17, 21, 25].map((x): [number, number] => [x, 0]);
    // (They have to stand on their own: 4 m apart nobody feels two of them.)
    const foes = places.map(([x]) => enemy(run, x, 1));
    lay(run, ...places);
    bursts(run, 5, 0);
    step(run, KEG.spark.wait + 0.03);
    expect([run.kegs.count, run.cues.count("kegSpark")]).toEqual([5, 1]);
    step(run, 4);
    expect(run.kegs.count).toBe(0);
    const one = kegDamage(1) * run.session["commonHp"];
    const lost = foes.map((i) => (1e6 - run.swarm.hp[i]) / one);
    lost.forEach((share, n) => expect(share).toBeCloseTo(1.2 ** n, 1));
    // The chain is told of once it is over.
    const [end, ...more] = run.cues.list.filter(({ name }) => name === "kegChain");
    expect([end.value, more.length]).toEqual([6, 0]);
  });

  it("stops growing after five links", () => {
    expect([1, 2, 6, 7, 30].map(linkMul)).toEqual([1, 1.2, 1.2 ** 5, 1.2 ** 5, 1.2 ** 5]);
  });

  it("leaves alone what is out of the spark's reach", () => {
    const run = field();
    lay(run, [5, 0], [5 + KEG.spark.reach + 1, 0]);
    bursts(run, 5, 0);
    step(run, 2);
    expect([run.kegs.count, run.kegs.state[0]]).toEqual([1, KEG_STATE.lies]);
  });

  it("begins a new chain after a breath", () => {
    const run = field();
    lay(run, [5, 0], [15, 0]);
    bursts(run, 5, 0);
    step(run, KEG.link.rest + 0.3);
    bursts(run, 15, 0);
    step(run, KEG.link.rest + 0.3);
    const told = run.cues.list.filter(({ name }) => name === "kegBlast").map(({ value }) => value);
    expect(told).toEqual([1, 1]);
  });

  it("does not live off its own kills", () => {
    const run = field();
    lay(run, [5, 0]);
    for (let k = 0; k < 9; k++) enemy(run, 4 + (k % 3), Math.floor(k / 3) - 1, 1);
    step(run);
    bursts(run, 5, 0);
    step(run, 0.2);
    expect(run.session.kills).toBe(9);
    expect(run.kegs.count).toBe(0);
  });

  it("holds ten at most: for one more the oldest goes out", () => {
    const run = field();
    for (let k = 0; k < KEG.most; k++) lay(run, [k * 0.1, 4]);
    fall(run, 8, 0, -4);
    expect([run.kegs.count, run.cues.count("kegFizzle")]).toEqual([KEG.most, 1]);
    expect([...run.kegs.x].some((x) => x === 0 && run.kegs.count > 0)).toBe(true);
    expect([...run.kegs.z].filter((z) => z === 4)).toHaveLength(KEG.most - 1);
  });

  it("leaves none behind that he will not come back to", () => {
    const run = field();
    lay(run, [3, 0]);
    run.hero.position.x = -KEG.leash;
    step(run);
    expect([run.kegs.count, run.cues.count("kegBlast")]).toEqual([0, 0]);
  });

  it("somebody big drops a big one beside him, which reaches farther and does more", () => {
    const run = field();
    const named = enemy(run, 5, 0, 1);
    run.swarm.named[named] = 1;
    run.swarm.damage(named, 10, 0, 0);
    const { kegs } = run;
    expect([kegs.count, kegs.large[0]]).toEqual([1, 1]);
    const [x, z] = [kegs.x[0], kegs.z[0]];
    expect(Math.hypot(x - 5, z)).toBeGreaterThan(KEG.drops.near);
    const foe = enemy(run, x, z + KEG.blast + 0.6);
    step(run, KEG.settle + 0.05);
    bursts(run, x, z);
    step(run, 0.3);
    const lost = 1e6 - run.swarm.hp[foe];
    expect(lost).toBeCloseTo(kegDamage(1) * run.session["commonHp"] * KEG.large.damage, 0);
  });

  it("whoever goes down on his knee drops one as well", () => {
    const run = field();
    run.swarm.damage(enemy(run, 5, 0, 1, "boneGolem"), 10, 0, 0);
    expect(run.session.mounts.kneeling).not.toBeNull();
    expect([run.kegs.count, run.kegs.large[0]]).toEqual([1, 1]);
  });

  it("a boss drops one at every quarter of its life, and no quarter twice", () => {
    const run = field();
    const boss = enemy(run, 5, 0, 1000, "lichKing");
    const hit = (amount: number) => run.swarm.damage(boss, amount, 0, 0);
    hit(240);
    expect(run.kegs.count).toBe(0);
    hit(20);
    expect([run.kegs.count, run.kegs.large[0]]).toEqual([1, 1]);
    // Between him and the hero, a few steps from him.
    expect(Math.hypot(run.kegs.x[0] - 5, run.kegs.z[0])).toBeGreaterThan(KEG.drops.near);
    run.swarm.hp[boss] = 900;
    hit(200);
    expect(run.kegs.count).toBe(1);
    // One blow through two quarters: two of them.
    hit(600);
    expect(run.kegs.count).toBe(3);
  });

  it("scatters small ones from a level on, which set off others too", () => {
    const run = field();
    run.session.xp.level = KEG.bomblets.from;
    lay(run, [5, 0]);
    bursts(run, 5, 0);
    step(run, 0.2);
    expect(run.kegs.scraps).toBe(3);
    const [x, z] = [run.kegs.sx[0], run.kegs.sz[0]];
    expect(Math.hypot(x - 5, z)).toBeCloseTo(KEG.bomblets.reach, 5);
    const foe = enemy(run, x, z);
    step(run, KEG.bomblets.seconds);
    expect([run.kegs.scraps, run.cues.count("kegBomblet")]).toEqual([0, 3]);
    expect(run.swarm.hp[foe]).toBeLessThan(1e6);
    // None before that level.
    run.session.xp.level = KEG.bomblets.from - 1;
    lay(run, [5, 0]);
    bursts(run, 5, 0);
    step(run, 0.2);
    expect(run.kegs.scraps).toBe(0);
  });

  it("the dwarves among his soldiers throw one now and then", () => {
    const run = field();
    const help = (id: "footman" | "musketeer") => {
      run.session.loadout.roster.recruit(id);
      run.session["syncLoadout"]();
      step(run, KEG.brothers.every + 1);
      return run.cues.count("kegThrow");
    };
    enemy(run, 7, 0);
    expect(help("footman")).toBe(0);
    expect(help("musketeer")).toBe(1);
  });

  it("starts every run without them, and leaves them behind on a march", () => {
    const run = field();
    fall(run, 8);
    run.session.restart(NO_BOOSTS, "sapper", "graveyard", false);
    expect([run.kegs.count, run.kegs.on]).toEqual([0, true]);
    run.session.restart(NO_BOOSTS, "thane", "graveyard", false);
    expect(run.kegs.on).toBe(false);
  });
});

/** A sapper on the tower's first floor. */
function climb() {
  const run = makeRun("citadel", true);
  run.session.restart(NO_BOOSTS, "sapper", "citadel", true);
  rise(run);
  run.session.kegs.lay(run.hero.position.x + 1, run.hero.position.z, false);
  goIn(run);
  run.session.update(DT, STILL);
  return run;
}

/** The bot plays for so long, and says how often it has kicked one. */
function plays(run: Field, seconds: number): number {
  const bot = new Bot(5);
  const move = { x: 0, z: 0 };
  for (let t = 0; t < seconds; t += DT) {
    bot.steer(run.session, run.swarm, run.gems, move, DT);
    step(run, DT, move);
  }
  return run.cues.count("kegKick");
}

describe("whoever plays the sapper", () => {
  it("kicks one toward others that lie among a crowd", () => {
    const run = field();
    for (const [x, z] of [
      [-4, 0],
      [-10, 1],
      [-10, -1.5],
    ])
      lay(run, [x, z]);
    for (let k = 0; k < 8; k++) enemy(run, -11 + (k % 4), 2.5 - Math.floor(k / 4) * 5);
    expect(plays(run, 3)).toBeGreaterThan(0);
    expect(run.cues.count("kegBlast")).toBe(3);
  });

  it("kicks one at somebody big, but leaves alone what would hit nobody", () => {
    const quiet = field();
    lay(quiet, [-4, 0]);
    expect(plays(quiet, 2)).toBe(0);
    const run = field();
    lay(run, [-4, 0]);
    const named = enemy(run, -9, 0);
    run.swarm.named[named] = 1;
    expect(plays(run, 2)).toBe(1);
    expect(run.swarm.hp[named]).toBeLessThan(1e6);
  });

  it("is told of a chain of eight in the chronicle, and of no shorter one", () => {
    const run = field();
    const chronicle = new Chronicle(run.session, () => 0);
    chronicle.begin();
    chronicle.hear("kegChain", 1, 2, KEG.feat - 1);
    chronicle.hear("kegChain", 1, 2, KEG.feat);
    for (let t = 0; t < 2; t += DT) {
      step(run);
      chronicle.update();
    }
    expect(chronicle.story.map(({ title }) => title)).toEqual(["連環八響", "爆破師出陣"]);
  });
});

describe("連環引信 in 通天塔", () => {
  it("goes in without the kegs of the field, and finds others there", () => {
    const { session, hero } = climb();
    const { kegs, tower } = session;
    expect([tower.inside, kegs.count]).toEqual([true, 0]);
    // (Without his fire, which would set them off.)
    session["weapons"].clear();
    for (let t = 0; t < KEG.tower + 2; t += DT) {
      hero.hp = hero.maxHp;
      session.update(DT, STILL);
    }
    expect(kegs.count).toBeGreaterThan(0);
  });

  it("goes off at the edge of the floor and not beyond it", () => {
    const { session, cues } = climb();
    const { kegs, tower } = session;
    kegs.lay(tower.x + tower.radius - 1.5, tower.z, false);
    const k = kegs.count - 1;
    kegs.state[k] = KEG_STATE.rolls;
    kegs.vx[k] = KEG.kick.speed;
    for (let t = 0; t < 0.4; t += DT) session.update(DT, STILL);
    const { x, z } = cues.list.find(({ name }) => name === "kegBlast")!;
    expect(Math.hypot(x - tower.x, z - tower.z)).toBeLessThanOrEqual(tower.radius);
  });
});
