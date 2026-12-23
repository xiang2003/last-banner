import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { ECHO, MIRROR, MIRROR_ARTS } from "../../content/omens";
import { WEAPONS, type WeaponId } from "../../content/upgrades";
import { place } from "../../test-support/fixtures";
import { DT, makeRun, step, STILL, type Run } from "../../test-support/towerRun";
import type { Echo } from "./echo";
import type { Mirror } from "./mirror";

const UP = { x: 0, z: -1 };
const DOWN = { x: 0, z: 1 };
const RIGHT = { x: 1, z: 0 };

/** A run whose hero does no harm of its own, and nobody else on the field. */
function quiet(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  return run;
}

/** A common enemy with `hp` at (x, z); it stays there unless `free`. */
function enemy(run: Run, x: number, z: number, hp = 1e6, free = false): number {
  const { swarm } = run;
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.skeleton);
  place(swarm, i, x, z);
  if (!free) swarm.root(i, 1e9);
  return swarm.uid[i];
}

/** One blow of the hero's weapon on the one with `uid`. */
function hit(run: Run, uid: number, amount: number): void {
  const { swarm } = run;
  swarm.source = "whirl";
  swarm.damage(swarm.indexOf(uid), amount, 0, 0);
  swarm.source = "";
}

function play(run: Run, seconds: number, move = STILL): void {
  for (let t = 0; t < seconds; t += DT) {
    run.hero.hp = run.hero.maxHp;
    step(run, move);
    if (run.session.state === "levelup") run.session.choose(0);
  }
}

/** 鏡中之我 has begun; the hero's weapons are `arms`. */
function mirrored(arms: WeaponId[] = ["lance"]) {
  const run = quiet();
  const { session, swarm } = run;
  session.loadout.weapons.clear();
  for (const id of arms) session.loadout.weapons.set(id, 1);
  session["syncLoadout"] = () => undefined;
  session.omens.summon("mirror");
  const mirror = session.omens.rule as Mirror;
  const where = () => {
    const i = swarm.indexOf(mirror.uid);
    return { x: swarm.x[i], z: swarm.z[i], hp: swarm.hp[i] };
  };
  return { run, mirror, where };
}

describe("鏡中之我", () => {
  it("the reflection is where a mirror would show the hero, whatever way it goes", () => {
    const { run, mirror, where } = mirrored();
    const { position } = run.hero;
    for (const move of [RIGHT, UP, STILL, DOWN, RIGHT]) {
      play(run, 0.7, move);
      const { x, z } = where();
      // (The hero has taken its step before the omen looks where it is.)
      expect(x).toBeCloseTo(position.x, 1);
      expect(z + position.z).toBeCloseTo(2 * mirror.line, 1);
    }
  });

  it("comes nearer as the hero runs at the mirror, and never gets out of sight behind it", () => {
    const { run, mirror } = mirrored();
    const { position } = run.hero;
    const apart = () => Math.abs(position.z - mirror.z);
    play(run, 0.2);
    expect(apart()).toBeCloseTo(2 * MIRROR.gap, 1);
    play(run, 0.5, UP);
    expect(apart()).toBeLessThan(MIRROR.gap);
    play(run, 4, DOWN);
    expect(apart()).toBeGreaterThan(2 * MIRROR.gap);
    expect(apart()).toBeLessThan(2 * MIRROR.far + 0.3);
  });

  it("the hero can run through the mirror: nothing holds it up, and the mirror is behind it", () => {
    const { run, mirror } = mirrored();
    const { position } = run.hero;
    const from = position.z;
    play(run, 2, UP);
    expect(from - position.z).toBeGreaterThan(run.hero.speed * 2 * 0.95);
    expect(mirror.side).toBe(-1);
    expect(mirror.z).toBeGreaterThan(position.z);
  });

  it("knows every weapon the hero can have, and raises the ones it has in turn", () => {
    expect(Object.keys(MIRROR_ARTS).toSorted()).toEqual(Object.keys(WEAPONS).toSorted());
    const { run, mirror } = mirrored(["lance", "holy", "axe"]);
    const raised: (WeaponId | null)[] = [];
    for (let t = 0; t < 9; t += DT) {
      play(run, DT);
      if (mirror.arm && mirror.arm !== raised.at(-1)) raised.push(mirror.arm);
    }
    expect(raised.slice(0, 4)).toEqual(["lance", "holy", "axe", "lance"]);
  });

  it.each(Object.keys(MIRROR_ARTS) as WeaponId[])("its %s is announced, and strikes the hero", (arm) => {
    const { run } = mirrored([arm]);
    const { hero, session } = run;
    let warned = 0;
    let hurt = 0;
    // (Close by, so that the short ones reach.)
    play(run, 0.35, UP);
    for (let t = 0; t < 7 && hurt === 0; t += DT) {
      hero.hp = hero.maxHp;
      step(run, STILL);
      if (session.hazards.list.length > 0) warned += DT;
      hurt = hero.maxHp - hero.hp;
    }
    expect(warned).toBeGreaterThan(0.45);
    // 守護飛盾 spares whoever stands still.
    expect(hurt > 0).toBe(arm !== "shield");
  });

  it("strikes the crowd that is in the way as well", () => {
    for (const arm of ["lance", "frost", "axe"] as const) {
      const { run, mirror } = mirrored([arm]);
      const { position } = run.hero;
      const uids = [-0.6, 0, 0.6].map((x) => enemy(run, position.x + x, position.z - MIRROR.gap));
      play(run, 5);
      const { swarm } = run;
      const lost = uids.filter((uid) => swarm.hp[swarm.indexOf(uid)] < 1e6 - 1);
      expect({ arm, struck: lost.length > 0 }).toEqual({ arm, struck: true });
      expect(swarm.hp[swarm.indexOf(mirror.uid)]).toBe(swarm.maxHp[swarm.indexOf(mirror.uid)]);
    }
  });

  it("breaks: the shards cut the crowd, a chest is left, what it announced is off and the omen soon over", () => {
    const { run, mirror } = mirrored(["lance"]);
    const { session, swarm } = run;
    const bystander = enemy(run, 3, mirror.z);
    while (!mirror.arm) play(run, DT);
    expect(session.hazards.list.length).toBeGreaterThan(0);
    const chests = session.chests.count;
    hit(run, mirror.uid, 1e9);
    expect(mirror.uid).toBe(0);
    expect(session.hazards.list).toEqual([]);
    play(run, 0.1);
    expect(swarm.hp[swarm.indexOf(bystander)]).toBeLessThan(1e6);
    expect(session.chests.count).toBe(chests + 1);
    expect(session.omens.ruling).toBe("mirror");
    play(run, MIRROR.after);
    expect(session.omens.ruling).toBeNull();
  });

  it("goes back into the mirror when its time is up, and leaves nothing", () => {
    const { run, mirror } = mirrored(["holy"]);
    const { session, swarm } = run;
    const { kills } = session;
    play(run, 2.5);
    session.omens.left = 0.01;
    play(run, 0.1);
    expect(session.omens.ruling).toBeNull();
    expect(mirror.uid).toBe(0);
    expect([swarm.alive, session.kills - kills, session.chests.count]).toEqual([0, 0, 0]);
    expect(session.hazards.crossfire).toBeNull();
    expect(session.bossBars()).toEqual([]);
  });

  it("has a bar of its own on top, and a pointer to it", () => {
    const { run } = mirrored();
    play(run, 0.1);
    expect(run.session.bossBars().map((b) => b.name)).toEqual(["鏡中之我"]);
    expect(run.session.threats()).toHaveLength(1);
    expect(run.session.report().enemies).toEqual([]);
  });
});

/** 時光殘影 has begun. */
function echoed() {
  const run = quiet();
  run.session.omens.summon("echo");
  return { run, echo: run.session.omens.rule as Echo };
}

describe("時光殘影", () => {
  it("the echo stands where the omen began, then walks the hero's way after it", () => {
    const { run, echo } = echoed();
    const { position } = run.hero;
    const from = { x: position.x, z: position.z };
    const near = (to: { x: number; z: number }) => Math.hypot(echo.x - to.x, echo.z - to.z);
    play(run, ECHO.lag / 2, RIGHT);
    const corner = { x: position.x, z: position.z };
    play(run, ECHO.lag / 2 - 0.1, DOWN);
    expect(near(from)).toBeLessThan(0.25);
    play(run, ECHO.lag / 2 + 0.1);
    expect(near(corner)).toBeLessThan(0.3);
    play(run, ECHO.lag);
    expect(near(position)).toBeLessThan(0.3);
  });

  it("a blow of the hero's falls again where it fell, on whoever is there, and only once", () => {
    const { run } = echoed();
    const { swarm } = run;
    const uid = enemy(run, 3, 0);
    const lost = () => 1e6 - swarm.hp[swarm.indexOf(uid)];
    hit(run, uid, 1000);
    expect(lost()).toBeCloseTo(1000, 0);
    play(run, ECHO.lag - 0.2);
    expect(lost()).toBeCloseTo(1000, 0);
    play(run, 0.4);
    expect(lost()).toBeCloseTo(1000 * (1 + ECHO.share), -1);
    play(run, ECHO.lag + 0.5);
    expect(lost()).toBeCloseTo(1000 * (1 + ECHO.share), -1);
  });

  it("what the hero's weapons showed is shown again, at the same place", () => {
    const { run } = echoed();
    const { session, cues } = run;
    session["ctx"].cues!.emit("whirl", 2, 1, 3);
    expect(cues.count("whirl")).toBe(1);
    play(run, ECHO.lag - 0.2);
    expect(cues.count("whirl")).toBe(1);
    play(run, 0.4);
    expect(cues.list.filter((c) => c.name === "whirl")[1]).toMatchObject({ x: 2, z: 1, size: 3 });
    play(run, ECHO.lag + 0.5);
    expect(cues.count("whirl")).toBe(2);
  });

  it("whoever falls stands up again where it fell, weaker, and then for good", () => {
    const { run } = echoed();
    const { swarm } = run;
    run.hero.position.set(0, 0, 0);
    hit(run, enemy(run, 5, 2, 100), 1e6);
    expect(swarm.alive).toBe(0);
    play(run, ECHO.lag - 0.2);
    expect(swarm.alive).toBe(0);
    play(run, 0.3);
    expect(swarm.alive).toBe(1);
    const i = [...Array(swarm.count).keys()].find((k) => swarm.isAlive(k))!;
    expect(Math.hypot(swarm.x[i] - 5, swarm.z[i] - 2)).toBeLessThan(0.6);
    expect(swarm.maxHp[i]).toBeCloseTo(100 * ECHO.hp);
    hit(run, swarm.uid[i], 1e6);
    play(run, ECHO.lag + 0.5);
    expect(swarm.alive).toBe(0);
  });

  it("the enemies nearer to the echo go for it, the others for the hero", () => {
    const { run, echo } = echoed();
    const { swarm, hero } = run;
    play(run, ECHO.lag * 0.6, RIGHT);
    const fooled = enemy(run, echo.x - 3, echo.z, 1e6, true);
    const seeing = enemy(run, hero.position.x + 3, echo.z, 1e6, true);
    play(run, ECHO.lag * 0.4 - 0.1);
    const near = (uid: number, x: number, z: number) => {
      const i = swarm.indexOf(uid);
      return Math.hypot(swarm.x[i] - x, swarm.z[i] - z);
    };
    expect(near(fooled, echo.x, echo.z)).toBeLessThan(2.4);
    expect(near(seeing, hero.position.x, hero.position.z)).toBeLessThan(2.4);
  });
});
