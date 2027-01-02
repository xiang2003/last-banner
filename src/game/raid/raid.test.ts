import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { HERO_IDS } from "../../content/heroes";
import { guardBooked, POST_IDS, POSTS, RAID, RAID_GRADES, WATCHES, WAYS_IN } from "../../content/raid";
import { HOSTS } from "../../content/throne";
import { NO_BOOSTS } from "../../content/armory";
import { byTheFire, EVERYWHERE, placeOf, sweepTheCamp, wait, type RaidRun } from "../../test-support/raidRun";
import { DT, STILL } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { PLAIN_RUN } from "../Session";
import { FIRE, layNight, nearestTo } from "./night";

/** So many seconds into the night, with nobody there yet. */
function at(seconds: number, card: Parameters<typeof byTheFire>[0] = {}): RaidRun {
  const run = byTheFire(card);
  wait(run, 0.1);
  const { raid } = run;
  raid.t = seconds;
  // (Whoever should have come before that has not.)
  Object.assign(raid, { next: 0, told: 0 });
  const bands = (raid as unknown as { bands: { at: number }[] }).bands;
  bands.splice(0, bands.filter((b) => b.at < seconds + 5).length);
  return run;
}
/** A crowd of `n` round (x, z), who stand still and have all the life in the world. */
function crowd({ swarm }: RaidRun, n: number, x: number, z: number): number[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return swarm.spawnAt(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, 1e6, ENEMY_INDEX.skeleton, x, z);
  });
}
const lost = ({ swarm }: RaidRun, who: readonly number[]) =>
  who.map((i) => swarm.maxHp[i] - swarm.hp[i]).filter((d) => d > 0);
/** Place `id` does what it does within the next moment, beside a crowd. */
function helped(id: (typeof POST_IDS)[number], level = 1) {
  const run = at(20, { posts: { ...EVERYWHERE, [id]: level } });
  for (const p of run.raid.posts) if (p.id !== id) p.ready = -100;
  const place = placeOf(run, id);
  const who = crowd(run, 8, place.x * 0.6, place.z * 0.6);
  run.hero.position.set(0, 0, 9);
  place.ready = 0;
  // (The swarm knows who is where once it has moved.)
  wait(run, DT);
  place.ready = 1;
  return { ...run, place, who };
}

describe("who comes in a night", () => {
  it("is laid down beforehand: the gate first, nobody the same way twice running, and their master last", () => {
    const card = { grade: 0, lands: ["graveyard", "abyss", "citadel"], guards: [], posts: {} } as const;
    const bands = layNight(card, seededRng(4));
    expect(bands[0].way).toBe("gate");
    expect(bands.map((b) => b.at)).toEqual(bands.map((b) => b.at).toSorted((a, b) => a - b));
    expect(bands.every((b) => b.at < RAID.watches * RAID.watch)).toBe(true);
    expect(bands.filter((b) => b.who[0] === "master")).toHaveLength(1);
    const first = bands.filter((b) => b.at < RAID.watch).map((b) => b.way);
    expect(first.every((way, k) => way !== first[k - 1])).toBe(true);
    const many = (grade: number) =>
      layNight({ ...card, grade }, seededRng(4)).reduce((n, b) => n + b.who.length, 0);
    expect(many(2)).toBeGreaterThan(many(1));
    expect(many(1)).toBeGreaterThan(many(0));
  });

  it("goes mostly for what is nearest to where they come in", () => {
    for (const way of ["gate", "west", "south"] as const) {
      const { x, z } = WAYS_IN[way].to;
      const far = POST_IDS.map((id) => Math.hypot(EVERYWHERE[id] * 0 + place(id).x - x, place(id).z - z));
      expect(far[nearestTo(way)]).toBe(Math.min(...far));
    }
  });

  it("is seen a moment before, and comes over the wall where the sign was", () => {
    const run = byTheFire();
    const { raid, cues, swarm } = run;
    wait(run, RAID.hush - RAID.warns - 0.2);
    expect(cues.count("raidSign")).toBe(0);
    wait(run, 0.5);
    expect(raid.signs).toEqual(["gate"]);
    expect(swarm.alive).toBe(0);
    wait(run, RAID.warns);
    expect(raid.signs).toEqual([]);
    expect(cues.count("raidBand")).toBe(1);
    expect(swarm.alive).toBe(Math.round(WATCHES[0].size * RAID_GRADES[0].crowd));
  });

  it("is of three lands: two watches each, and the last one's master", () => {
    const run = byTheFire();
    const { raid } = run;
    const lands = [0, 1, 2, 3, 4].map((watch) => {
      raid.t = (watch + 0.5) * RAID.watch;
      return raid.land;
    });
    expect(lands).toEqual(["graveyard", "graveyard", "abyss", "abyss", "citadel"]);
    expect(raid.hour).toBeCloseTo(0.9);
  });

  it("is called out at every watch, and nobody of the battlefield's own comes", () => {
    const run = byTheFire();
    const { raid, cues, session } = run;
    for (let k = 0; k < 2; k++) {
      raid.t = Math.max(raid.t, k * RAID.watch - 0.05);
      wait(run, 1, () => sweepTheCamp(run));
    }
    expect(cues.list.filter(({ name }) => name === "raidWatch").map(({ value }) => value)).toEqual([1, 2]);
    expect(session.chests.count).toBe(0);
  });
});

const place = (id: (typeof POST_IDS)[number]) => placeOf(byTheFire(), id);

describe("the places of the camp", () => {
  it("fall when they are torn at long enough, and the craftsman puts one up again at the next watch", () => {
    const run = at(RAID.watch * 2 - 4);
    const { raid, cues } = run;
    const den = placeOf(run, "den");
    wait(run, 1, () => den.hurt(RAID.post.life * 0.1));
    expect([den.stands, cues.count("raidFalls")]).toEqual([false, 1]);
    expect(raid.awake()).not.toContain("den");
    wait(run, 4);
    expect([den.stands, cues.count("raidRises")]).toEqual([true, 1]);
    expect(den.hp).toBeGreaterThanOrEqual(RAID.post.rises);
  });

  it("stay down when the craftsman's own is lost", () => {
    const run = at(RAID.watch * 2 - 4);
    for (const id of ["den", "smithy"] as const) placeOf(run, id).hurt(1e9);
    wait(run, 5);
    expect(["den", "smithy"].map((id) => placeOf(run, id as "den").stands)).toEqual([false, false]);
  });

  it("are not all there from the beginning", () => {
    const run = at(20, { posts: { records: 1 } });
    expect(run.raid.posts.filter((p) => p.there).map((p) => p.id)).toEqual(["records"]);
    expect(run.raid.record(1)!.posts).toBe(1);
  });

  it("do what they do three times as soon with the hero beside them", () => {
    const run = at(20);
    const den = placeOf(run, "den");
    const gain = (x: number, z: number) => {
      const was = (den.ready = 0);
      run.hero.position.set(x, 0, z);
      wait(run, 1);
      return den.ready - was;
    };
    const far = gain(0, 3);
    const towards = 1 - (den.radius + 1) / Math.hypot(den.x, den.z);
    expect(gain(den.x * towards, den.z * towards) / far).toBeCloseTo(RAID.post.haste, 1);
    expect(den.beside).toBe(true);
  });

  it.each(["records", "stable", "codex", "den"] as const)("strike them: %s", (id) => {
    const { place: p, who, cues, session, ...run } = helped(id);
    wait({ ...run, cues, session } as RaidRun, 2);
    expect(p.ready).toBeLessThan(0.5);
    const hurt = lost({ ...run, cues, session } as RaidRun, who);
    expect(hurt.length).toBeGreaterThan(3);
    expect(session.meter.list("raid").find((r) => r.id === id)!.damage).toBeGreaterThan(0);
  });

  it("strike harder the further they have come", () => {
    const [most, least] = [3, 1].map((level) => {
      const run = helped("codex", level);
      wait(run, 0.5);
      return Math.max(...lost(run, run.who));
    });
    expect(most / least).toBeCloseTo(RAID.post.grown[2]);
  });

  it("slow them, sharpen the blades, mend what is worn and bring life back", () => {
    const drum = helped("unlocks");
    wait(drum, 0.2);
    expect(drum.who.map((i) => drum.swarm.isChilled(i))).toEqual(drum.who.map(() => true));

    const blades = helped("armory");
    expect(blades.raid.might).toBe(1);
    wait(blades, 0.2);
    expect(blades.raid.might).toBeCloseTo(1 + POSTS.armory.worth);

    const craft = helped("smithy");
    placeOf(craft, "den").hp = craft.raid.fire.hp = 0.3;
    wait(craft, 0.2);
    expect(placeOf(craft, "den").hp).toBeCloseTo(0.3 + POSTS.smithy.worth, 1);
    expect(craft.raid.fire.hp).toBeGreaterThan(0.3);

    const bless = helped("banner");
    bless.hero.hp = 1;
    wait(bless, 0.2);
    expect(bless.hero.hp).toBeGreaterThan(bless.hero.maxHp * 0.2);
  });
});

describe("the fire", () => {
  it("takes in a hero who falls, for a part of what is left of it", () => {
    const run = at(20);
    const { hero, raid, time, session, cues } = run;
    hero.position.set(5, 0, 2);
    crowd(run, 6, 0, 1);
    hero.takeDamage(hero.maxHp * 50, time.value + 5);
    expect([raid.carried, cues.count("raidCarried"), session.state]).toEqual([1, 1, "playing"]);
    expect(raid.fire.hp).toBeCloseTo(1 - RAID.fire.carries);
    expect(hero.hp / hero.maxHp).toBeCloseTo(RAID.fire.back, 1);
    expect(Math.hypot(hero.position.x, hero.position.z)).toBeLessThan(RAID.fire.warm);
    // (For a moment nothing can happen to them there.)
    hero.takeDamage(1e6, time.value + 0.1);
    expect(raid.carried).toBe(1);
  });

  it("makes well whoever stands beside it", () => {
    const run = at(20, { posts: {} });
    run.hero.position.set(0, 0, 2);
    run.hero.hp = 10;
    wait(run, 3);
    expect(run.hero.hp).toBeGreaterThan(10 + run.hero.maxHp * RAID.fire.mends * 2);
  });

  it("is the end of the night when it goes out", () => {
    const run = at(70);
    const { raid, session, cues } = run;
    raid.fire.hurt(1e9);
    expect([raid.phase, cues.count("raidOut"), session.state]).toEqual(["out", 1, "playing"]);
    wait(run, 3);
    expect([raid.phase, session.state]).toEqual(["lost", "dead"]);
    expect(session.report()).toMatchObject({ won: false, raid: { won: false, watch: 2, fire: 0 } });
  });

  it("is the end as well when it has nothing left to carry a hero with", () => {
    const run = at(20);
    run.raid.fire.hp = RAID.fire.carries / 2;
    run.hero.takeDamage(1e9, run.time.value + 5);
    expect(run.raid.phase).toBe("out");
  });

  it("has won the night if it still burns at daybreak", () => {
    const run = at(RAID.watches * RAID.watch - 0.5);
    const { raid, session, cues, swarm } = run;
    crowd(run, 5, 5, 5);
    placeOf(run, "den").hurt(1e9);
    wait(run, 1);
    expect([raid.phase, raid.morning, cues.count("raidDawn")]).toEqual(["dawn", true, 1]);
    wait(run, 4);
    expect([raid.phase, session.state, swarm.alive]).toEqual(["won", "won", 0]);
    const { raid: night, won } = session.report();
    expect(won).toBe(true);
    expect(night).toMatchObject({ won: true, watch: 5, fire: 1, carried: 0, felled: false, posts: 8 });
    expect(night!.stood).toHaveLength(7);
    // (No battlefield has been won, and so nobody's helmet or banner.)
    expect(session.report().stage).toBe("graveyard");
  });
});

describe("their master", () => {
  it("comes in the last watch, and once he has fallen they are at a loss, and fewer", () => {
    const run = byTheFire();
    const { raid, swarm, cues } = run;
    wait(run, 0.1);
    raid.t = RAID.watch * 4 + 1;
    const guard = (raid as unknown as { bands: { at: number; who: string[] }[] }).bands;
    guard.splice(
      0,
      guard.findIndex((b) => b.who[0] === "master"),
    );
    const master = ENEMY_INDEX[HOSTS.citadel.master];
    const there = () =>
      Array.from({ length: swarm.count }, (_, i) => i).find(
        (i) => swarm.isAlive(i) && swarm.kind[i] === master,
      );
    wait(run, RAID.watch * 0.16);
    const boss = there()!;
    expect(boss).toBeDefined();
    const others = crowd(run, 6, 6, 6);
    run.hero.position.set(0, 0, 5);
    swarm.invulnerable[boss] = swarm.undying[boss] = 0;
    swarm.damage(boss, 1e9, 0, 0);
    wait(run, 0.2);
    expect([raid.broken, cues.count("raidBroken")]).toEqual([true, 1]);
    expect(others.every((i) => swarm.isRooted(i))).toBe(true);
    raid.fire.hurt(1e9);
    expect(raid.record(1)!.felled).toBe(true);
  });
});

describe("the heroes round the fire", () => {
  it("go where they are needed, strike, fall, and get up again", () => {
    const run = at(20, { guards: HERO_IDS.slice(1), posts: EVERYWHERE });
    const { raid, cues, session } = run;
    const den = placeOf(run, "den");
    const who = crowd(run, 12, den.x, den.z);
    wait(run, 6);
    const near = raid.guards.list.filter((g) => Math.hypot(g.x - den.x, g.z - den.z) < RAID.guard.strays + 1);
    expect(near.length).toBeGreaterThan(0);
    expect(lost(run, who).length).toBeGreaterThan(0);
    const [first] = near;
    expect(session.meter.list("raid").map((r) => r.id)).toContain(guardBooked(first.id));
    first.hurt(1e9);
    wait(run, 0.1);
    expect([first.up, cues.count("raidDown") > 0]).toEqual([false, true]);
    expect(raid.awake()).not.toContain(guardBooked(first.id));
    sweepTheCamp(run);
    wait(run, RAID.guard.down + 0.5, () => sweepTheCamp(run));
    expect(first.up).toBe(true);
  });

  it("are worth less each the more of them there are, and more together", () => {
    const { worth } = RAID.guard;
    for (const n of [2, 5, 9]) {
      expect(worth(n)).toBeLessThan(worth(n - 1));
      expect(worth(n) * n).toBeGreaterThan(worth(n - 1) * (n - 1));
    }
  });
});

describe("the camp as a field", () => {
  it("keeps the hero inside, and out of what stands there", () => {
    const run = at(20);
    const { hero, session } = run;
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
    ]) {
      hero.position.set(x * 7, 0, z * 8);
      for (let k = 0; k < 60; k++) session.update(DT, { x, z });
      expect(Math.abs(hero.position.x)).toBeLessThanOrEqual(RAID.bounds.x + 0.01);
      expect(hero.position.z).toBeLessThanOrEqual(RAID.bounds.z + 0.01);
    }
    hero.position.set(0, 0, 0.1);
    session.update(DT, STILL);
    expect(Math.hypot(hero.position.x, hero.position.z)).toBeGreaterThan(RAID.fire.body);
  });

  it("is left behind: nothing of the night is there in the next run", () => {
    const run = at(20, { guards: ["paladin", "lich"] });
    const { session, hero, raid, time, swarm } = run;
    wait(run, 1);
    session.restart(NO_BOOSTS, "commander", "graveyard", false, PLAIN_RUN);
    expect([raid.on, raid.might, swarm.heading]).toEqual([false, 1, undefined]);
    expect(session.report().raid).toBeUndefined();
    hero.takeDamage(1e9, time.value + 20);
    session.update(DT, STILL);
    expect(session.state).toBe("dead");
  });

  it("counts a run one leaves as none that was won", () => {
    const run = at(70);
    run.session.retreat();
    expect(run.session.report()).toMatchObject({
      won: false,
      retreated: true,
      raid: { won: false, watch: 2 },
    });
  });

  it("sends nobody to a place that is lost", () => {
    const run = at(20);
    for (const p of run.raid.posts) p.hurt(1e9);
    const [i] = crowd(run, 1, 6, 6);
    wait(run, 0.5);
    expect(FIRE).toBe(POST_IDS.length);
    const { swarm } = run;
    const was = Math.hypot(swarm.x[i], swarm.z[i]);
    run.hero.position.set(0, 0, -6);
    wait(run, 1.5);
    expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(was);
  });
});
