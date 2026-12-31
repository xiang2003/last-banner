import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { BALANCE } from "../../content/balance";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { chordReach, HARP, HARP_HINT, HARP_NEWS, nearness, VOICES } from "../../content/harpist";
import type { HeroId } from "../../content/heroes";
import type { WeaponId } from "../../content/upgrades";
import { makeArmy, makeGameSwarm, makeGems, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { Bot, BOT_STEP } from "../Bot";
import { CueLog, type CueName } from "../cues";
import { PLAIN_RUN, Session } from "../Session";
import { MOST_STRINGS } from "./harpist";

const DT = 1 / 60;
const STILL = { x: 0, z: 0 };

/** The harpist on an empty field with these weapons; they stay quiet, and go off only when a test says so. */
function field(...arms: WeaponId[]) {
  return playing(arms);
}

/** 安魂曲: how much longer than usual the first chord of these strings makes them sleep. */
function deep(...arms: WeaponId[]): number {
  const run = playing(arms, "requiem");
  wait(run, HARP.rest);
  fire(run, ...arms);
  return run.harp.chords[0].deep;
}

function playing(arms: WeaponId[], school?: "requiem") {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const cues = new CueLog();
  const hero = makeHero();
  const gems = makeGems();
  gems.drop = () => undefined;
  const session = new Session({ hero, army: makeArmy(), swarm, gems, time, cues, rng: seededRng(3) });
  session.restart(NO_BOOSTS, "harpist", "graveyard", false, { ...PLAIN_RUN, school });
  session["director"].update = () => undefined;
  session["weapons"].clear();
  const { weapons } = session.loadout;
  weapons.clear();
  for (const id of arms) weapons.set(id, 1);
  const run = { session, swarm, hero, cues, harp: session.harp, arms };
  wait(run, DT);
  return run;
}
type Field = Omit<ReturnType<typeof field>, never>;

/** Time goes by, with every weapon at work but none going off (unless `quiet`: then none is at work). */
function wait({ session, hero, harp, arms }: Field, seconds: number, quiet = false): void {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    hero.hp = hero.maxHp;
    if (!quiet) for (const id of arms) harp.heard(id, false);
    session.update(DT, STILL);
  }
}

/** These weapons go off, and the step after. */
function fire(run: Field, ...slots: WeaponId[]): void {
  for (const id of slots) run.harp.heard(id, true);
  wait(run, DT);
}

/** An enemy that stays where it is put. */
function enemy({ swarm }: Field, x: number, z: number, kind: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(x, z, 1e6, ENEMY_INDEX[kind]);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

const lost = ({ swarm }: Field, i: number) => 1e6 - swarm.hp[i];
const values = ({ cues }: Field, cue: CueName) =>
  cues.list.flatMap(({ name, value }) => (name === cue ? [value] : []));
const lit = ({ harp }: Field) => harp.strings.filter((s) => s.lit).map((s) => s.slot);
/** What a chord of `arms`, all at `level`, takes from somebody close to her. */
function blow(level: number, ...arms: WeaponId[]): number {
  const run = field(...arms);
  for (const id of arms) run.session.loadout.weapons.set(id, level);
  const i = enemy(run, 1, 0);
  wait(run, HARP.rest);
  fire(run, ...arms);
  wait(run, 0.4);
  return lost(run, i);
}

describe("五音", () => {
  it("安魂曲: the chord sends the crowd to sleep and slows the great, and hurts nobody", () => {
    const run = playing(["chain", "frost"], "requiem");
    const [near, great, far] = [enemy(run, 3, 0), enemy(run, 0, 3, "deathKnight"), enemy(run, 40, 0)];
    wait(run, HARP.rest);
    fire(run, "chain", "frost");
    wait(run, 0.6);
    expect(run.harp.played).toBe(1);
    expect([near, great, far].map((i) => run.swarm.asleep(i))).toEqual([true, false, false]);
    expect(run.swarm.isChilled(great)).toBe(true);
    expect([near, great].map((i) => lost(run, i))).toEqual([0, 0]);
  });

  it("安魂曲: a blade among the strings, which would strike harder, makes them sleep longer", () => {
    expect(deep("chain", "frost")).toBe(1);
    expect(deep("chain", "whirl")).toBeCloseTo(1.25);
  });

  it("has a string for every weapon, in the order they were learned, and gives up the one that is gone", () => {
    const run = field("chain", "frost");
    const { weapons } = run.session.loadout;
    expect(run.harp.strings.map((s) => s.slot)).toEqual(["chain", "frost"]);
    weapons.set("whirl", 3);
    weapons.delete("chain");
    wait(run, DT);
    expect(run.harp.strings.map((s) => [s.slot, s.level])).toEqual([
      ["frost", 1],
      ["whirl", 3],
    ]);
  });

  it("a weapon going off lights its string; only once all have sounded do they make a chord", () => {
    const run = field("chain", "frost", "whirl");
    wait(run, HARP.rest);
    fire(run, "frost");
    fire(run, "frost", "chain");
    expect(lit(run)).toEqual(["chain", "frost"]);
    expect(run.cues.count("harpNote")).toBe(2);
    expect(run.harp.played).toBe(0);
    fire(run, "whirl");
    expect(run.harp.played).toBe(1);
    expect(lit(run)).toEqual([]);
    expect(values(run, "harpChord")).toEqual([3]);
    wait(run, 0.5);
    expect(values(run, "harpRing")).toEqual([0, 1, 2]);
  });

  it("a weapon that never goes off sounds by itself after a while", () => {
    const run = field("shield");
    wait(run, HARP.hum - 0.1);
    expect(run.harp.played).toBe(0);
    wait(run, 0.2);
    expect(run.harp.played).toBe(1);
  });

  it("does not wait for a weapon that is not at work, and is silent when none is", () => {
    const run = field("chain", "frost");
    wait(run, HARP.rest);
    const { harp } = run;
    // (The thief of the tower has taken the frost.)
    for (let t = 0; t < 0.5; t += DT) {
      harp.heard("chain", false);
      run.session.update(DT, STILL);
    }
    harp.heard("chain", true);
    run.session.update(DT, STILL);
    expect(harp.played).toBe(1);
    expect(harp.chords.find((c) => c.at > 0)!.slots).toEqual(["chain"]);
    wait(run, HARP.hum * 2, true);
    expect(harp.played).toBe(1);
  });

  it("rests between two chords, however quick the weapon is", () => {
    const run = field("gale");
    wait(run, HARP.rest);
    for (let t = 0; t < HARP.rest * 3; t += DT) fire(run, "gale");
    expect(run.harp.played).toBeGreaterThanOrEqual(3);
    expect(run.harp.played).toBeLessThanOrEqual(4);
  });

  it("hits whoever is near hardest, the rings as they come to them, and nobody beyond their reach", () => {
    const run = field("chain", "whirl");
    const near = enemy(run, 1, 0);
    const far = enemy(run, 3.6, 0);
    const beyond = enemy(run, chordReach(2) + 2, 0);
    wait(run, HARP.rest);
    fire(run, "chain", "whirl");
    wait(run, 0.1);
    expect(lost(run, near)).toBeGreaterThan(0);
    expect(lost(run, far)).toBe(0);
    wait(run, 0.5);
    expect(lost(run, far)).toBeGreaterThan(0);
    expect(lost(run, near)).toBeGreaterThan(lost(run, far) * 1.2);
    expect(lost(run, beyond)).toBe(0);
    expect(nearness(0, 5)).toBe(HARP.close);
    expect(nearness(5, 5)).toBeCloseTo(HARP.far);
  });

  it("grows with every string, and with the level of its weapons", () => {
    const one = blow(1, "chain");
    expect(blow(1, "chain", "frost") / one).toBeCloseTo(2, 1);
    expect(blow(5, "chain") / one).toBeCloseTo(1 + 4 * HARP.perWeaponLevel, 1);
    // (A blade's string cuts deeper.)
    expect(blow(1, "whirl") / one).toBeCloseTo(VOICES.blade.damage!, 1);
  });

  it("every voice brings its own: slow, dazed, open to blows, thrown back, healed, carried farther", () => {
    const { swarm } = (() => {
      const run = field("frost", "chain", "poison");
      enemy(run, 1.5, 0);
      wait(run, HARP.rest);
      fire(run, "frost", "chain", "poison");
      wait(run, 0.3);
      return run;
    })();
    expect(swarm.isChilled(0)).toBe(true);
    expect(swarm.isRooted(0)).toBe(true);
    expect(swarm.isExposed(0)).toBe(true);

    const rock = field("quake");
    const i = enemy(rock, 1.5, 0);
    rock.swarm.root(i, 0);
    wait(rock, HARP.rest);
    const was = rock.swarm.x[i];
    fire(rock, "quake");
    wait(rock, 0.25);
    expect(rock.swarm.x[i]).toBeGreaterThan(was);

    const holy = field("holy");
    wait(holy, HARP.rest);
    holy.hero.hp = 50;
    holy.harp.heard("holy", true);
    holy.session.update(DT, STILL);
    expect(holy.hero.hp).toBeGreaterThanOrEqual(50 + VOICES.light.heal!);

    const reach = (id: WeaponId) => {
      const run = field(id);
      wait(run, HARP.rest);
      fire(run, id);
      return run.harp.chords.find((c) => c.at > 0)!.reach;
    };
    expect(reach("fireball") - reach("chain")).toBeCloseTo(VOICES.fire.wider!, 5);
  });

  it("the die's string has another voice every time", () => {
    const run = field("dice");
    enemy(run, 1, 0);
    const seen = new Set<string>();
    wait(run, HARP.rest);
    for (let n = 0; n < 24; n++) {
      fire(run, "dice");
      const { chill, daze, expose, shove, reach, damage } = run.harp.chords.reduce((a, b) =>
        a.at > b.at ? a : b,
      );
      seen.add([chill, daze, expose, shove, reach, damage].join(" "));
      wait(run, HARP.rest);
    }
    expect(seen.size).toBeGreaterThan(4);
  });

  it("小和 blows enemy shots away and has the soldiers attack faster for a while", () => {
    const run = field("chain", "frost", "whirl");
    const { session, cues } = run;
    const { hazards, army } = session;
    const shoot = (x: number) => hazards.shoot(x, 0, 1, 0, 0.01, 5, 50);
    wait(run, HARP.rest);
    shoot(2);
    shoot(chordReach(3) + 4);
    const speed = () => army["attackSpeed"](army.list[0], session.time);
    session.loadout.roster.recruit("footman");
    army.sync(session.loadout.roster, 0, 0);
    const before = speed();
    fire(run, "chain", "frost", "whirl");
    expect(speed() / before).toBeCloseTo(HARP.minor.haste, 5);
    wait(run, 0.6);
    expect(cues.count("harpHush")).toBe(1);
    expect(hazards.shotCount).toBe(1);
    wait(run, HARP.minor.seconds, true);
    expect(speed()).toBeCloseTo(before, 5);
  });

  it("大和 comes back from the rim: everybody is hit twice, the second time softer, and the soldiers mend", () => {
    const five: WeaponId[] = ["chain", "frost", "whirl", "arcane", "poison"];
    const run = field(...five);
    const { session } = run;
    session.loadout.roster.recruit("footman");
    session.army.sync(session.loadout.roster, 0, 0);
    const [soldier] = session.army.list;
    const i = enemy(run, chordReach(5) - 0.6, 0);
    wait(run, HARP.rest);
    soldier.hp = 1;
    fire(run, ...five);
    expect(soldier.hp).toBeGreaterThanOrEqual(1 + soldier.maxHp * HARP.major.mend - 1e-6);
    wait(run, (chordReach(5) - 0.3) / HARP.speed);
    const first = lost(run, i);
    expect(first).toBeGreaterThan(0);
    run.swarm["exposeUntil"][i] = 0;
    wait(run, 0.8);
    expect((lost(run, i) - first) / first).toBeCloseTo(HARP.major.back, 1);
    expect(run.cues.count("harpBack")).toBe(1);
    expect(run.harp.grand).toBe(1);
  });

  it("a boss is hurt more, but neither stands still nor flies", () => {
    const run = field("chain", "quake");
    const common = enemy(run, 1, 0);
    const boss = enemy(run, -1, 0, "lichKing");
    run.swarm["rootUntil"][boss] = 0;
    wait(run, HARP.rest);
    fire(run, "chain", "quake");
    wait(run, 0.4);
    expect(lost(run, boss) / lost(run, common)).toBeCloseTo(HARP.big, 1);
    expect(run.swarm.isRooted(boss)).toBe(false);
  });

  it("in the mirror her reflection plays along, and nobody is hit twice for it", () => {
    const run = field("chain");
    const { session, swarm } = run;
    session.harp["host"].mirror = () => ({ line: -4, uid: 0 });
    const beyond = enemy(run, 1, -8);
    const here = enemy(run, 1, 0);
    wait(run, HARP.rest);
    fire(run, "chain");
    wait(run, 0.5);
    expect(lost(run, beyond)).toBeCloseTo(lost(run, here), 3);
    expect(swarm.alive).toBe(2);
  });

  it("says how it goes at the first chord, and what a bigger one brings at the first of its kind", () => {
    const run = field("chain");
    const { session } = run;
    const said: (string | null)[] = [];
    const listen = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        fire(run, ...run.arms);
        if (session.announcement && said.at(-1) !== session.announcement) said.push(session.announcement);
      }
    };
    listen(9);
    expect(said.filter((text) => text === HARP_HINT)).toHaveLength(1);
    for (const id of ["frost", "whirl"] as const) {
      session.loadout.weapons.set(id, 1);
      run.arms.push(id);
    }
    listen(9);
    expect(said.filter((text) => text === HARP_NEWS[3])).toHaveLength(1);
    expect(said).not.toContain(HARP_NEWS[5]);
  });

  it("nothing of it is left once she is elsewhere, and after the end it hurts nobody any more", () => {
    const run = field("chain", "frost");
    const i = enemy(run, 3.5, 0);
    wait(run, HARP.rest);
    fire(run, "chain", "frost");
    run.harp.clear();
    wait(run, 0.6);
    expect(lost(run, i)).toBe(0);
    fire(run, "chain", "frost");
    wait(run, HARP.rest);
    expect(run.harp.played).toBe(2);
    const before = lost(run, i);
    fire(run, "chain", "frost");
    const rings = run.cues.count("harpRing");
    run.hero.hp = 0;
    for (let t = 0; t < 1; t += DT) run.session.update(DT, STILL);
    expect(run.session.state).toBe("dead");
    expect(lost(run, i)).toBe(before);
    expect(run.cues.count("harpRing")).toBe(rings + 1);
  });
});

/** A real run of `seconds` with the bot at the keys; nobody falls in it. */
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
  return { session, print: JSON.stringify([session.hero.position, kills, xp.level, meter.total, crowd]) };
}

describe("五音 in a run", () => {
  it("plays all the time as the bot walks, with a string for each of its weapons", () => {
    const { harp, meter, loadout } = botRun("harpist", 120).session;
    expect(harp.played).toBeGreaterThan(40);
    expect(harp.strings.map((s) => s.slot)).toEqual([...loadout.weapons.keys()]);
    expect(harp.strings.length).toBeLessThanOrEqual(MOST_STRINGS);
    expect(meter.list("trait")[0].damage).toBeGreaterThan(0);
  });

  it("leaves a run of anybody else as it was", () => {
    const without = botRun("blademaster", 30, (session) => {
      session.harp.heard = () => undefined;
      session.harp.update = () => undefined;
    });
    expect(botRun("blademaster", 30).print).toBe(without.print);
    expect(without.session.harp.played).toBe(0);
  });
});
