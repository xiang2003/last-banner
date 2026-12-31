import { describe, expect, it } from "vitest";
import { PINBALL, RIFT } from "../../content/rifts";
import { DT, makeRun, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import type { MoveVector } from "../Input";
import type { Pinball } from "./Pinball";
import { flipper, onTable, pinsOf, RIM, TABLES } from "./pinTable";
import { gap, off, offRail } from "./roll";

const { arrow, bow, cage: R, drum, flipper: FLIP, gate, pin, shield } = PINBALL;

interface Hall {
  run: Run;
  world: Pinball;
}

/** The hero lies in the crossbow, and the visit begins to count with the next step. */
function hall(seed = 3, table?: number): Hall {
  const run = makeRun("graveyard", false, seed);
  const { session, hero } = run;
  session["weapons"].clear();
  session["director"].update = () => undefined;
  session["seen"].add("skeleton");
  session.rift.summon("pinball");
  hero.position.x = session.rift.x;
  hero.position.z = session.rift.z;
  step(run, STILL);
  const world = session.rift.world as Pinball;
  // (Which of the two tables it is the seed says: another seed, another table.)
  if (table !== undefined && world.table !== TABLES[table]) return hall(seed + 1, table);
  while (session.rift.clock < RIFT.overture - DT * 1.5) step(run, STILL);
  return { run, world };
}

/** The cage is there, and rolls that way. */
function put({ run, world }: Hall, x: number, z: number, vx = 0, vz = 0): void {
  world.lies = false;
  Object.assign(world.cage, { x, z, vx, vz, rises: false });
  run.hero.position.x = world.x + x;
  run.hero.position.z = world.z + z;
}

const rolls = ({ run }: Hall, seconds: number, move: MoveVector = STILL): void => {
  for (let t = 0; t < seconds - 1e-6; t += DT) step(run, move);
};
const said = ({ run }: Hall, cue: Parameters<Run["cues"]["count"]>[0]) => run.cues.count(cue);
/** Nobody stands on the table any more, and nobody comes. */
const swept = (h: Hall): Hall => {
  h.run.swarm.clear();
  h.world["pins"].clear();
  for (const stand of h.world["stands"]) Object.assign(stand, { left: 0, again: Infinity });
  return h;
};
const speed = ({ world: { cage } }: Hall) => Math.hypot(cage.vx, cage.vz);

describe("what rolls", () => {
  it("comes off a wall with a part of its speed, and never through it", () => {
    const wall = { ax: -4, az: 0, bx: 4, bz: 0 };
    const b = { x: 0, z: -0.5, vx: 3, vz: 8 };
    expect(offRail(b, wall, 0.78, 0.5)).toBeCloseTo(8);
    expect(b).toEqual({ x: 0, z: -0.78, vx: 3, vz: -4 });
    // On its way out it is only held off.
    b.z = -0.7;
    expect(offRail(b, wall, 0.78, 0.5)).toBe(0);
    expect(b.vz).toBe(-4);
    b.z = -3;
    expect(offRail(b, wall, 0.78, 0.5)).toBe(-1);
  });

  it("is thrown off a drum at least so fast, however slowly it came", () => {
    const b = { x: 1, z: 0, vx: -0.1, vz: 2 };
    expect(off(b, 0, 0, 1.5, 0.5, 10)).toBeCloseTo(0.1);
    expect(b.vx).toBeCloseTo(10);
    expect(b.vz).toBeCloseTo(2);
  });
});

describe("the tables", () => {
  it("have room for the cage between any two things on them", () => {
    for (const { drums, lions, gate: door } of TABLES) {
      const posts = [-1, 1].map((s) => ({ x: door.x + s * gate.half, z: door.z, r: gate.post }));
      const rounds = [...drums, ...lions, ...posts];
      for (const [k, a] of rounds.entries()) {
        for (const b of rounds.slice(k + 1))
          expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r).toBeGreaterThan(2 * R);
        for (const rail of RIM) expect(gap(rail, a.x, a.z) - a.r).toBeGreaterThan(2 * R);
      }
    }
  });

  it("have everything on them, and their pins clear of what stands there", () => {
    for (const { drums, lions, stands, arrows, shields } of TABLES) {
      const pins = stands.flatMap((stand) => [...pinsOf(stand)]);
      for (const { x, z } of [...pins, ...arrows]) expect(onTable(x, z, -0.5)).toBe(true);
      for (const { ax, az, bx, bz } of shields) {
        expect(onTable(ax, az)).toBe(true);
        expect(onTable(bx, bz)).toBe(true);
      }
      for (const { x, z } of pins)
        for (const round of [...drums, ...lions])
          expect(Math.hypot(x - round.x, z - round.z)).toBeGreaterThan(round.r + 0.4);
    }
  });

  it("have a gap between the flippers that is wider than the cage, but not much", () => {
    const [left, right] = [flipper(-1, FLIP.rests), flipper(1, FLIP.rests)];
    expect(right.bx - left.bx).toBeGreaterThan(2 * R + 1);
    expect(right.bx - left.bx).toBeLessThan(2 * R + 1.8);
  });
});

/** Where twelve seconds with the stick held one way lead to. */
const visit = (seed: number) => {
  const h = hall(seed);
  rolls(h, 12, { x: 0.6, z: -0.8 });
  const { cage, table } = h.world;
  return [cage.x, cage.z, cage.vx, cage.vz, h.run.session.rift.score, TABLES.indexOf(table)];
};

/** What twelve visits come to on an average: with the bot at the stick, or nobody. */
const play = (bot: boolean) => {
  let sum = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { run } = hall(seed);
    const { rift } = run.session;
    while (rift.inside) {
      const spot = rift.lure()!;
      const [dx, dz] = [spot.x - run.hero.position.x, spot.z - run.hero.position.z];
      const d = Math.hypot(dx, dz) || 1;
      step(run, bot ? { x: dx / d, z: dz / d } : STILL);
    }
    sum += rift.past.at(-1)!.score;
  }
  return sum / 12;
};

describe("彈珠台", () => {
  it("lies in the crossbow until it begins to count, which then lets go where the stick points", () => {
    for (const side of [-1, 1]) {
      const h = hall();
      const { world, run } = h;
      expect(world.lies).toBe(true);
      expect(said(h, "pinShoot")).toBe(0);
      expect(Math.hypot(world.cage.x, world.cage.z - bow.z)).toBeLessThan(0.05);
      world.laidAt = world.t;
      rolls(h, bow.draws + 2 * DT, { x: side, z: 0 });
      expect(world.lies).toBe(false);
      expect(said(h, "pinShoot")).toBe(1);
      expect(world.aim).toBeCloseTo(side * bow.turns, 1);
      expect(Math.sign(world.cage.vx)).toBe(side);
      expect(world.cage.vz).toBeLessThan(-10);
      // (The hero is where the cage is.)
      expect(run.hero.position.x).toBeCloseTo(world.x + world.cage.x);
      expect(run.hero.position.z).toBeCloseTo(world.z + world.cage.z);
    }
  });

  it("points past what stands right above it with nobody at the stick, to the other side every time", () => {
    for (const table of [0, 1]) {
      const h = hall(3, table);
      const { world } = h;
      const aims: number[] = [];
      for (let k = 0; k < 4; k++) {
        Object.assign(world, { lies: true, laidAt: world.t });
        rolls(h, bow.draws + 2 * DT);
        expect(world.lies).toBe(false);
        aims.push(world.aim);
      }
      const { past } = TABLES[table];
      expect(aims.map((aim) => Math.abs(aim))).toEqual(aims.map(() => expect.closeTo(past, 5)));
      expect(aims.map((aim) => aim * aims[0] > 0)).toEqual([true, false, true, false]);
    }
  });

  it("does not send the cage up and straight down again for ever, with nobody at the stick", () => {
    let falls = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { run, world } = hall(seed);
      while (run.session.rift.inside) step(run, STILL);
      expect(world.falls).toBeLessThanOrEqual(7);
      falls += world.falls;
    }
    expect(falls / 20).toBeLessThan(4);
  });

  it("keeps the cage on the table, and its speed in bounds, whatever the stick does", () => {
    const spots: number[] = [];
    let played = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const h = hall(seed);
      const { world, run } = h;
      const rng = seededRng(seed * 31);
      let a = 0;
      while (run.session.rift.inside) {
        if (rng() < 0.08) a = rng() * 2 * Math.PI;
        step(run, seed % 4 === 0 ? STILL : { x: Math.cos(a), z: Math.sin(a) });
        const { x, z } = world.cage;
        spots.push(onTable(x, z, 0.02) && speed(h) <= PINBALL.most + 1e-6 ? 0 : 1);
      }
      played += world.flips + world.falls;
    }
    expect(played).toBeGreaterThan(40 * 5);
    expect(spots.length).toBeGreaterThan(20_000);
    expect(spots.reduce((n, k) => n + k, 0)).toBe(0);
  });

  it("goes the same way twice from the same seed, and has two tables", () => {
    expect(visit(5)).toEqual(visit(5));
    const tables = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => TABLES.indexOf(hall(seed).world.table)));
    expect(tables).toEqual(new Set([0, 1]));
  });

  it("throws the cage up off a flipper, and lets it fall through between the two", () => {
    for (const side of [-1, 1]) {
      const h = swept(hall());
      put(h, side * 2.3, 4.8, 0, 2);
      rolls(h, 0.2);
      expect(h.world.flips).toBe(1);
      expect(h.world.cage.vz).toBeLessThan(-8);
      // Toward the table's middle, not into its side.
      expect(Math.sign(h.world.cage.vx)).toBe(-side);
    }
    const h = swept(hall());
    put(h, 0, 4.8, 0, 3);
    rolls(h, 0.6);
    expect(h.world.flips).toBe(0);
    expect(h.world.falls).toBe(1);
    expect(h.world.lies).toBe(true);
    expect(said(h, "pinDrain")).toBe(1);
    rolls(h, bow.draws + 0.1);
    expect(h.world.lies).toBe(false);
    expect(h.world.cage.vz).toBeLessThan(-8);
  });

  it("is woken by drums and lions: then the gate is worth something, once, and a ball of gold comes", () => {
    const h = swept(hall(3, 0));
    const { world, run } = h;
    const { score } = run.session.rift;
    const { x, z, r } = world.table.drums[2];
    const through = () => {
      put(h, world.table.gate.x, world.table.gate.z + 0.5, 0, -6);
      rolls(h, 0.2);
    };
    through();
    expect(world.jackpots).toBe(0);
    for (let k = 0; k < gate.bumps; k++) {
      expect(world.lit).toBe(false);
      put(h, x, z + r + R + 0.05, 0, -3);
      rolls(h, DT * 2);
      expect(speed(h)).toBeGreaterThan(drum.kick - 1);
    }
    expect(world.lit).toBe(true);
    expect(run.session.rift.score - score).toBe(gate.bumps * drum.worth);
    expect(world.gold).toBe(null);
    through();
    expect(world.jackpots).toBe(1);
    expect(world.lit).toBe(false);
    expect(run.session.rift.score - score).toBe(gate.bumps * drum.worth + gate.worth);
    expect(world.gold).not.toBe(null);
    through();
    expect(world.jackpots).toBe(1);
    // (It rolls for a while, or until it falls through.)
    for (let t = 0; t < PINBALL.gold.lasts + 1; t += 1) {
      put(h, -4.8, -2, 0, 0);
      rolls(h, 1);
    }
    expect(world.gold).toBe(null);
  });

  it("needs its drums close together", () => {
    const h = swept(hall(3, 0));
    const { x, z, r } = h.world.table.drums[2];
    for (let k = 0; k < gate.bumps + 2; k++) {
      put(h, x, z + r + R + 0.05, 0, -3);
      rolls(h, DT * 2);
      h.world["bumps"].forEach((at, i, all) => (all[i] = at - gate.within / (gate.bumps - 1)));
    }
    expect(h.world.lit).toBe(false);
  });

  it("sweeps the table once all shields are down, and sets them up again", () => {
    for (const table of [0, 1]) {
      const h = hall(3, table);
      const { world, run } = h;
      for (const stand of world["stands"]) stand.again = Infinity;
      const hit = (k: number) => {
        const { ax, az, bx, bz } = world.table.shields[k];
        const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
        const d = Math.hypot(mx, mz + 3.4);
        put(h, mx - (mx / d) * (R + 0.05), mz - ((mz + 3.4) / d) * (R + 0.05), mx / d, (mz + 3.4) / d);
        rolls(h, DT);
      };
      const all = world.table.shields.length;
      const { score } = run.session.rift;
      hit(0);
      hit(0);
      expect(world.fell.filter((at) => at >= 0)).toHaveLength(1);
      expect(run.session.rift.score - score).toBe(shield.worth);
      for (let k = 1; k < all; k++) hit(k);
      expect(said(h, "pinShield")).toBe(all);
      expect(said(h, "pinWave")).toBe(1);
      expect(run.session.rift.score - score).toBeGreaterThanOrEqual(all * shield.worth + shield.all);
      const standing = world["pins"].size;
      expect(standing).toBeGreaterThan(6);
      put(h, 0, bow.z);
      world.lies = true;
      world.laidAt = Infinity;
      rolls(h, shield.sweeps + 0.1);
      expect(world["pins"].size).toBe(0);
      expect(said(h, "pinRise")).toBe(0);
      rolls(h, shield.again);
      expect(world.fell.every((at) => at < 0)).toBe(true);
      expect(said(h, "pinRise")).toBe(1);
    }
  });

  it("knocks over whom it hits fast enough, who take along whom they meet; and others come", () => {
    const h = hall(3, 0);
    const { world, run } = h;
    const [stand] = world.table.stands;
    const tip = [...pinsOf(stand)][0];
    const left = () => [...world["pins"].values()].filter((one) => one.stand === 0).length;
    expect(left()).toBe(6);
    // (Too slow for it.)
    put(h, tip.x, tip.z + R + 0.2, 0, -pin.from / 3);
    rolls(h, DT);
    expect(left()).toBe(6);
    put(h, tip.x, tip.z + R + 0.2, 0, -12);
    rolls(h, DT);
    expect(left()).toBeLessThan(6);
    // It is out of the way; those in the air do the rest.
    put(h, 0, bow.z);
    world.lies = true;
    world.laidAt = Infinity;
    const before = left();
    const { alive } = run.swarm;
    rolls(h, PINBALL.flies.seconds + 0.1);
    expect(left()).toBeLessThan(before);
    expect(run.swarm.alive).toBeLessThan(alive);
    world["stands"][0].again = world.t;
    for (const [uid, one] of world["pins"]) if (one.stand === 0) world["pins"].delete(uid);
    world["stands"][0].left = 0;
    rolls(h, 2 * DT);
    expect(left()).toBe(6);
  });

  it("is sped up by an arrow, but only the way it points", () => {
    const h = swept(hall());
    const [{ x, z }] = h.world.table.arrows;
    put(h, x, z + arrow.near + 0.1, 0, -4);
    rolls(h, 0.2);
    expect(said(h, "pinArrow")).toBe(1);
    expect(h.world.cage.vz).toBeLessThan(-9);
    rolls(h, 0.7);
    put(h, x, z - arrow.near - 0.1, 0, 4);
    rolls(h, 0.3);
    expect(said(h, "pinArrow")).toBe(1);
    // (Whoever pushes up there gets its help as well.)
    put(h, x, z, 0, 1);
    rolls(h, DT, { x: 0, z: -1 });
    expect(said(h, "pinArrow")).toBe(2);
  });

  it("gives the hero back at the rift's foot, on its own feet", () => {
    const h = hall();
    const { run } = h;
    const { rift, army } = run.session;
    const pace = run.hero.speed;
    while (rift.inside) step(run, { x: 1, z: 0 });
    expect(Math.hypot(run.hero.position.x - rift.x, run.hero.position.z - rift.z - 1)).toBeLessThan(0.3);
    expect(run.hero.speed).toBe(pace);
    expect(army.list.length).toBeGreaterThan(0);
    expect(rift.past.at(-1)).toMatchObject({ id: "pinball" });
    const from = run.hero.position.x;
    wait(run, 0.5, { x: 1, z: 0 });
    expect(run.hero.position.x - from).toBeGreaterThan(1);
  });

  it("is worth more to who looks where to push than to who does not", () => {
    expect(play(true)).toBeGreaterThan(1.6 * play(false));
  });
});
