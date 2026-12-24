import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { DRUMS, RIFT, RIFTS } from "../../content/rifts";
import { DT, makeRun, step, STILL, type Run } from "../../test-support/towerRun";
import { chartOf, DRUM_SPOTS, wayTime } from "./drumChart";
import type { Drums } from "./Drums";

const SEEDS = Array.from({ length: 200 }, (_, k) => 1 + k * 7919);

/** The hero stands in the middle of the camp, alone with the crowd. */
function camp(seed = 3): { run: Run; world: Drums } {
  const run = makeRun("graveyard", false, seed);
  const { session, hero } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["director"].update = () => undefined;
  session["seen"].add("skeleton");
  run.swarm.spawnAt(12, 9, 40, ENEMY_INDEX.skeleton);
  session.rift.summon("drums");
  hero.position.x = session.rift.x;
  hero.position.z = session.rift.z;
  step(run, STILL);
  return { run, world: session.rift.world as Drums };
}

/** The hero is on the drum of every stroke, but for the notes that `skip` names. */
function follow(run: Run, world: Drums, seconds: number, skip: (k: number) => boolean = () => false): void {
  const { hero, session } = run;
  for (let t = 0; t < seconds && session.rift.inside; t += DT) {
    const k = world.next;
    const note = world.chart.notes[k];
    if (note) {
      const { x, z } = world.drums[note.drum];
      const away = skip(k) ? 50 : 0;
      hero.position.x = x + away;
      hero.position.z = z;
    }
    step(run, STILL);
  }
}

describe("鼓陣", () => {
  it("the same seed plays the same tune, another one another", () => {
    expect(chartOf(5)).toEqual(chartOf(5));
    expect(chartOf(5).notes).not.toEqual(chartOf(6).notes);
  });

  it("there is time to walk from every drum to the next, whatever the seed", () => {
    const late: string[] = [];
    for (const seed of SEEDS) {
      const { notes } = chartOf(seed);
      let from = 0;
      let left: number = DRUMS.first;
      for (const { drum, at, until } of notes) {
        if (at - left < wayTime(from, drum) - 1e-9) late.push(`${seed}: ${from} to ${drum} at ${at}`);
        from = drum;
        left = until;
      }
    }
    expect(late).toEqual([]);
  });

  it("every tune ends with all five drums in turn, before the time is up", () => {
    const wrong = SEEDS.filter((seed) => {
      const { notes } = chartOf(seed);
      const roll = notes.filter((note) => note.roll);
      const last = notes.at(-1)!;
      return (
        new Set(roll.map(({ drum }) => drum)).size !== DRUM_SPOTS.length ||
        last.drum !== 0 ||
        last.until > RIFT.seconds - RIFT.overture - 0.3 ||
        notes[0].at < 1
      );
    });
    expect(wrong).toEqual([]);
  });

  it("in about every other tune the drums play a figure of four, and the hero answers it", () => {
    const asked = SEEDS.map((seed) => chartOf(seed)).filter(({ calls }) => calls.length > 0);
    expect(asked.length).toBeGreaterThan(SEEDS.length * 0.3);
    expect(asked.length).toBeLessThan(SEEDS.length * 0.7);
    for (const { calls, notes } of asked) {
      const answer = notes.filter((note) => note.blind);
      expect(answer.map(({ drum }) => drum)).toEqual(calls.map(({ drum }) => drum));
      expect(answer[0].at).toBeGreaterThan(calls[3].at + 0.8);
      expect(new Set(calls.map(({ drum }) => drum)).size).toBeGreaterThan(1);
    }
  });

  it("whoever stands right on every beat has them all in a row, and the whole of it", () => {
    const { run, world } = camp();
    const { rift } = run.session;
    follow(run, world, RIFT.seconds + 1);
    expect(world.row).toBe(world.chart.strokes);
    expect(world.fates.every((fate) => fate === "struck")).toBe(true);
    expect(rift.past).toEqual([{ id: "drums", score: 100, stars: 3 }]);
  });

  it("a missed stroke ends the row, and the crowd takes two steps", () => {
    const { run, world } = camp();
    const { cues } = run;
    follow(run, world, 24, (k) => k === 4);
    expect(world.fates[4]).toBe("missed");
    expect(world.fates.filter((fate) => fate === "missed")).toHaveLength(1);
    expect(cues.count("drumMiss")).toBe(1);
    const heard = cues.list.filter(({ name }) => name === "drumHit").map(({ value }) => value);
    expect(heard.filter((row) => row === 1)).toHaveLength(2);
    expect(world.best).toBeLessThan(world.chart.strokes);
  });

  it("the crowd stands still between the beats, and all of it hops at once", () => {
    const { run, world } = camp();
    const { swarm } = run;
    const seen: number[] = [];
    let before = new Map<number, number>();
    for (let t = 0; t < 4; t += DT) {
      step(run, STILL);
      let moved = 0;
      const places = new Map<number, number>();
      for (let i = 0; i < swarm.count; i++) {
        if (!swarm.isAlive(i)) continue;
        const { x, z } = world;
        const off = Math.hypot(swarm.x[i] - x, swarm.z[i] - z);
        places.set(swarm.uid[i], swarm.x[i] + swarm.z[i]);
        const was = before.get(swarm.uid[i]);
        if (was !== undefined && off < DRUMS.far && Math.abs(swarm.x[i] + swarm.z[i] - was) > 0.03) moved++;
      }
      before = places;
      seen.push(moved / Math.max(1, swarm.alive));
    }
    // Most of the time next to nobody moves; now and then nearly everybody does.
    expect(seen.filter((share) => share < 0.1).length).toBeGreaterThan(seen.length * 0.3);
    expect(Math.max(...seen)).toBeGreaterThan(0.6);
  });

  it("the crowd steps on every beat, up to the quickest and the last of them", () => {
    const { run, world } = camp();
    const { swarm } = run;
    const steps: number[] = [];
    let before = new Map<number, [number, number]>();
    while (world.beat < world.chart.beats.length) {
      const { beat } = world;
      follow(run, world, DT / 2);
      if (world.beat === beat) continue;
      const places = new Map<number, [number, number]>();
      const gone: number[] = [];
      for (let i = 0; i < swarm.count; i++) {
        if (!swarm.isAlive(i)) continue;
        places.set(swarm.uid[i], [swarm.x[i], swarm.z[i]]);
        const was = before.get(swarm.uid[i]);
        if (was) gone.push(Math.hypot(swarm.x[i] - was[0], swarm.z[i] - was[1]));
      }
      before = places;
      // (After the last boom nobody is left.)
      steps.push(gone.length > 0 ? gone.filter((far) => far > 0.3).length / gone.length : 1);
    }
    expect(steps).toHaveLength(world.chart.beats.length);
    // (There is nothing to compare the first beat with; on every eighth they shake their weapons instead.)
    const stood = steps.flatMap((share, beat) => (share < 0.5 && beat > 0 && beat % 8 !== 7 ? [beat] : []));
    expect(stood).toEqual([]);
  });

  it("a boom throws down whoever it reaches, and more in a row carry farther", () => {
    const { run, world } = camp();
    const { cues } = run;
    follow(run, world, 9);
    const sizes = cues.list.filter(({ name }) => name === "drumHit").map(({ size }) => size);
    expect(sizes.length).toBeGreaterThan(3);
    expect(sizes.slice(0, 4)).toEqual([...DRUMS.booms]);
    const { x, z } = world.drums[world.chart.notes[world.next].drum];
    const { swarm } = run;
    swarm.clear();
    const near = swarm.uid[swarm.spawnAt(x + 2, z, 5, ENEMY_INDEX.skeleton)];
    const before = world.struck;
    for (let t = 0; t < 3 && world.struck === before; t += DT) follow(run, world, DT);
    follow(run, world, 0.4);
    expect(swarm.indexOf(near) < 0 || !swarm.isAlive(swarm.indexOf(near))).toBe(true);
  });

  it("the picture rests a little north of the camp, wherever the hero goes, and no stone stands in there", () => {
    const { run, world } = camp();
    const { rift } = run.session;
    const at = { x: world.x, z: world.z - DRUMS.north };
    expect(rift.sight).toEqual(at);
    follow(run, world, 6);
    expect(rift.sight).toEqual(at);
    expect(RIFTS.drums.look.stones).toBeNull();
    // Out again it goes along with the hero, as it does in the other worlds.
    follow(run, world, RIFT.seconds);
    expect(rift.sight).toBeNull();
  });

  it("leaves nothing behind", () => {
    const { run, world } = camp();
    follow(run, world, RIFT.seconds + 1);
    const { session, swarm } = run;
    expect(session.rift.inside).toBe(false);
    expect(swarm.heading).toBeUndefined();
    expect(swarm.alive).toBe(1);
    expect(RIFTS.drums.marks).toEqual([45, 65, 85]);
  });

  it("the bot earns a star nearly always, and the third now and then", () => {
    const stars = Array.from({ length: 24 }, (_, k) => {
      const { run } = camp(k + 1);
      const { rift } = run.session;
      while (rift.inside) {
        const spot = rift.lure();
        const dx = (spot?.x ?? 0) - run.hero.position.x;
        const dz = (spot?.z ?? 0) - run.hero.position.z;
        const d = Math.hypot(dx, dz);
        step(run, spot && d > 0.1 ? { x: dx / d, z: dz / d } : STILL);
      }
      return rift.past[0].stars;
    });
    const share = (n: number) => stars.filter((s) => s >= n).length / stars.length;
    console.info(`drums: ${[1, 2, 3].map((n) => Math.round(100 * share(n))).join(" / ")} %`);
    expect(share(1)).toBeGreaterThan(0.8);
    expect(share(3)).toBeGreaterThan(0.05);
    expect(share(3)).toBeLessThan(0.7);
  });
});
