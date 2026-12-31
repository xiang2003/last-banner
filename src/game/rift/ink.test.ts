import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { INK, RIFT, RIFTS } from "../../content/rifts";
import { DT, makeRun, step, STILL, type Run } from "../../test-support/towerRun";
import type { Ink } from "./Ink";
import { CELLS, COLOURED, PAINTED, WHITE } from "./inkSheet";

interface Sheet {
  run: Run;
  world: Ink;
}

/** The hero stands on white paper, whoever would wash it out of the way (`washers`: they come as always). */
function sheet(washers = false, seed = 3): Sheet {
  const run = makeRun("graveyard", false, seed);
  const { session, hero } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  session["seen"].add("skeleton");
  run.swarm.spawnAt(12, 9, 40, ENEMY_INDEX.skeleton);
  session.rift.summon("ink");
  hero.position.x = session.rift.x;
  hero.position.z = session.rift.z;
  step(run, STILL);
  const world = session.rift.world as Ink;
  if (!washers) {
    run.swarm.clear();
    world["nextAt"] = Infinity;
  }
  for (let t = 0; t < RIFT.overture + 0.05; t += DT) step(run, STILL);
  return { run, world };
}

/** The brush goes from corner to corner (m from the paper's middle). */
function walk({ run, world }: Sheet, corners: readonly (readonly [number, number])[]): void {
  const { position } = run.hero;
  for (const [x, z] of corners) {
    const [tx, tz] = [world.x + x, world.z + z];
    // (Ten seconds are enough for the whole sheet; the visit itself has an end.)
    for (let k = 0; k < 10 / DT; k++) {
      const [dx, dz] = [tx - position.x, tz - position.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.1 || !run.session.rift.inside) break;
      step(run, { x: dx / d, z: dz / d });
    }
  }
}

const at = ({ world }: Sheet, x: number, z: number) => world.paper[world.cellAt(world.x + x, world.z + z)];
/** Somebody stands there and does nothing (m from the paper's middle). */
const put = ({ run, world }: Sheet, x: number, z: number) => {
  const i = run.swarm.spawnAt(world.x + x, world.z + z, 1e6, ENEMY_INDEX.skeleton);
  run.swarm.hasten(i, 1e-4);
  return run.swarm.uid[i];
};
const counted = ({ world }: Sheet) => world.paper.reduce((n, cell) => n + (cell === WHITE ? 0 : 1), 0);

/** A visit, and what is left of it. */
function visit(seed: number): number[] {
  const s = sheet(true, seed);
  const { run, world } = s;
  walk(s, [
    [7, 0],
    [7, 7],
    [-3, 7],
    [-3, 0],
    [2, -6],
  ]);
  return [world.painted, run.swarm.count, run.hero.position.x, ...world.paper];
}

describe("水墨江山", () => {
  it("all that the stroke goes round is painted at once, from the brush outward", () => {
    const s = sheet();
    const { run, world } = s;
    expect(at(s, 4, 4)).toBe(WHITE);
    walk(s, [
      [8, 0],
      [8, 8],
      [0, 8],
    ]);
    expect(at(s, 4, 4)).toBe(WHITE);
    expect(run.cues.count("scrollFill")).toBe(0);
    const before = run.session.rift.score;
    walk(s, [[0, 1]]);
    expect(at(s, 4, 4)).toBe(PAINTED);
    expect(run.cues.count("scrollFill")).toBe(1);
    const [near, far] = [
      [1.5, 2],
      [6.5, 6],
    ].map(([x, z]) => world.shows[world.cellAt(world.x + x, world.z + z)]);
    expect(far).toBeGreaterThan(near);
    expect(world.wet.some((w) => w === 1)).toBe(false);
    expect(run.session.rift.score).toBeGreaterThan(before + 3);
    expect(run.session.rift.score).toBe(Math.floor(world.share));
    expect(world.painted).toBe(counted(s));
  });

  it("a stroke that crosses itself in the open closes, too", () => {
    const s = sheet();
    walk(s, [
      [9, 0],
      [9, 7],
      [5, 7],
      [5, -4],
    ]);
    expect(at(s, 7, 3.5)).toBe(PAINTED);
    expect(at(s, 3, 3.5)).toBe(WHITE);
  });

  it("where somebody has washed a gap into the stroke, nothing holds the ink", () => {
    const s = sheet();
    walk(s, [
      [8, 0],
      [8, 8],
    ]);
    s.world["clean"](s.world.x + 8, s.world.z + 4, 1.4);
    walk(s, [
      [0, 8],
      [0, 1],
    ]);
    expect(at(s, 4, 4)).toBe(WHITE);
    expect(s.run.cues.count("scrollFill")).toBe(0);
    // Mended, it does.
    walk(s, [
      [3, 0],
      [8, 1],
      [8, 7],
    ]);
    expect(at(s, 4, 4)).toBe(PAINTED);
  });

  it("whoever is gone round is a splash of colour, and nobody washes that away", () => {
    const s = sheet();
    const { run, world } = s;
    const uid = put(s, 4, 4);
    walk(s, [
      [8, 0],
      [8, 8],
      [0, 8],
      [0, 1],
    ]);
    expect(run.swarm.indexOf(uid)).toBe(-1);
    expect(run.cues.count("scrollBloom")).toBe(1);
    expect(at(s, 4, 4)).toBe(COLOURED);
    expect(world.hue[world.cellAt(world.x + 4, world.z + 4)]).toBeGreaterThan(0);
    const { painted } = world;
    expect(world["clean"](world.x + 4, world.z + 4, 1)).toBe(0);
    expect(world.painted).toBe(painted);
  });

  it("they wash away what they walk over, and there is only so much that one can wash", () => {
    const s = sheet();
    const { run, world } = s;
    walk(s, [[9, 0]]);
    const { painted } = world;
    const uid = put(s, 5, 0);
    step(run, STILL);
    expect(at(s, 5, 0)).toBe(WHITE);
    expect(world.painted).toBeLessThan(painted);
    expect(world.painted).toBe(counted(s));
    run.swarm.mark[run.swarm.indexOf(uid)] = INK.washers.holds;
    step(run, STILL);
    expect(run.swarm.indexOf(uid)).toBe(-1);
    expect(run.cues.count("scrollGone")).toBe(1);
  });

  it("run into, one spills over the ink, and the brush is of no use for a moment", () => {
    const s = sheet();
    const { run, world } = s;
    walk(s, [[6, 0]]);
    put(s, 6.4, 0);
    step(run, STILL);
    expect(run.cues.count("scrollSpill")).toBe(1);
    expect(at(s, 6, 0)).toBe(WHITE);
    walk(s, [[8, 0]]);
    expect(at(s, 7, 0)).toBe(WHITE);
    for (let t = 0; t < INK.dry; t += DT) step(run, STILL);
    walk(s, [[10, 0]]);
    expect(at(s, 9.5, 0)).toBe(PAINTED);
    expect(world.painted).toBe(counted(s));
  });

  it("nobody steps off the paper", () => {
    const s = sheet();
    const { world, run } = s;
    walk(s, [[-40, -30]]);
    const { position } = run.hero;
    expect(world.cellAt(position.x, position.z)).toBeGreaterThanOrEqual(0);
    expect(world.x - position.x).toBeCloseTo((INK.wide * INK.cell) / 2 - INK.edge, 3);
  });

  it("with every star the picture helps: cranes, a dragon, and the sun that dries all the water", () => {
    const s = sheet();
    const { run, world } = s;
    const share = (percent: number) => {
      let n = Math.ceil((percent / 100) * CELLS) + 1 - world.painted;
      for (let k = 0; k < CELLS && n > 0; k++)
        if (world.paper[k] === WHITE) {
          world.paper[k] = PAINTED;
          world.painted++;
          n--;
        }
      step(run, STILL);
    };
    const [one, two, three] = RIFTS.ink.marks;
    share(one);
    expect(world.cranes).toHaveLength(INK.cranes.many);
    expect(run.session.rift.stars).toBe(1);
    const before = world.painted;
    for (let t = 0; t < 5; t += DT) step(run, STILL);
    expect(world.cranes).toHaveLength(0);
    expect(world.painted).toBeGreaterThan(before + 60);
    expect(world.dragon).toBeNull();
    share(two);
    expect(world.dragon).not.toBeNull();
    for (let t = 0; t < 3; t += DT) step(run, STILL);
    expect(world.painted).toBeGreaterThan((two / 100) * CELLS + 80);
    put(s, 0, 9);
    share(three);
    expect(world.sunAt).toBeGreaterThan(0);
    expect(run.swarm.count).toBe(0);
    expect(run.session.rift.stars).toBe(3);
    expect(world.painted).toBe(counted(s));
  });

  it("at the end the brush is laid down, and the camera draws back to show all of the picture", () => {
    const s = sheet(true);
    const { run, world } = s;
    const { rift } = run.session;
    expect(run.swarm.inked).toBe(true);
    expect(world.eye).toBeUndefined();
    while (rift.left > 0) step(run, STILL);
    step(run, STILL);
    expect(rift.inside).toBe(true);
    expect(world.doneAt).toBeGreaterThan(0);
    expect(run.swarm.count).toBe(0);
    const { painted } = world;
    walk(s, [[4, 4]]);
    expect(world.painted).toBe(painted);
    expect(world.panorama.share).toBeGreaterThan(0.5);
    expect(world.eye).toEqual({ x: world.x, z: world.z });
    for (let t = 0; t < INK.shows; t += DT) step(run, STILL);
    expect(rift.inside).toBe(false);
    expect(run.swarm.inked).toBe(false);
  });

  it("the same seed is the same visit", () => {
    expect(visit(11)).toEqual(visit(11));
    expect(visit(11)).not.toEqual(visit(12));
  });
});
