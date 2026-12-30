import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RACE, RACERS } from "../../content/racers";
import type { Dice } from "../../content/den";
import { Pachinko } from "../../game/den/pachinko";
import { Race, type Entry } from "../../game/den/race";
import { DiceTable } from "./DiceTable";
import { PachinkoBoard } from "./PachinkoBoard";
import { PLACE, RaceTrack } from "./RaceTrack";

/** The models never come: what is looked at here is where everything stands. */
const never = () => new Promise<never>(() => {});
const track = () => new RaceTrack(never, () => {});

const createImageData = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });

// (Signs, reels and dice are painted on canvases, which there are none of here.)
beforeEach(() => {
  const context = new Proxy({} as Record<string, unknown>, {
    get: (_, what) => (what === "createImageData" ? createImageData : () => ({ addColorStop: () => {} })),
    set: () => true,
  });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
});
afterEach(() => vi.unstubAllGlobals());

/** How many pips the side of a die has that its box calls so (right, left, top, bottom, front, back). */
const PIPS = [3, 4, 1, 6, 2, 5];
const SIDES = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

/** What a die shows: the pips on the side that looks up, if one does. */
function shown(die: THREE.Object3D): number | null {
  const up = SIDES.findIndex((side) => side.clone().applyQuaternion(die.quaternion).y > 0.999);
  return PIPS[up] ?? null;
}

const cubes = (table: DiceTable) =>
  table.group.children.filter((child) => child instanceof THREE.Mesh && Array.isArray(child.material));

describe("骰盅's table", () => {
  it("ends with the very dice that were thrown, whoever hopes for what", () => {
    const table = new DiceTable();
    expect(cubes(table).map(shown)).toEqual([1, 3, 6]);
    for (const dice of [
      [1, 2, 3],
      [4, 5, 6],
      [6, 6, 6],
      [2, 2, 5],
    ] satisfies Dice[]) {
      table.throw(dice, "triple");
      let seconds = 0;
      for (; table.busy; seconds += 0.05) table.update(0.05);
      expect(cubes(table).map(shown)).toEqual(dice);
      expect(seconds).toBeLessThan(5);
      expect(table.news.splice(0).at(-1)).toBe("still");
    }
  });
});

describe("小鋼珠's machine", () => {
  it("shows a whole round with a jackpot in it, and nothing gets lost on the way", () => {
    const board = new PachinkoBoard(never, () => {});
    const game = new Pachinko(8);
    board.begin(game);
    game.waiting.unshift({ faces: [5, 5, 5], t: 0, seconds: 3.4, stopped: 0 });
    const drawn: THREE.InstancedMesh[] = [];
    board.group.traverse((o) => o instanceof THREE.InstancedMesh && drawn.push(o));
    expect(drawn.length).toBeGreaterThan(2);
    let lost = 0;
    let t = 0;
    for (; !game.over; t += 0.05) {
      game.update(0.05, 0.4);
      for (const news of game.news.splice(0)) board.hear(news);
      board.power = 0.4;
      board.update(0.05, t);
      for (const mesh of drawn)
        if (mesh.instanceMatrix.array.slice(0, mesh.count * 16).some((n) => !Number.isFinite(n))) lost++;
    }
    expect(game.jackpots).toBeGreaterThan(0);
    expect(lost).toBe(0);
    expect(t).toBeLessThan(180);
  });
});

const FIELDS: Entry[][] = Array.from({ length: RACERS.length / RACE.runners }, (_, k) =>
  RACERS.slice(k * RACE.runners, (k + 1) * RACE.runners).map((racer) => ({ racer, form: 0 })),
);

/** Shows a whole race, and calls `look` after every frame. */
function show(course: RaceTrack, field: Entry[], seed: number, look: (race: Race) => void): Race {
  course.lineUp(field);
  const race = new Race(field, seed);
  course.begin(race);
  for (let t = 0; !race.over; t += 0.05) {
    race.update(0.05);
    for (const news of race.news.splice(0)) course.hear(news);
    course.update(0.05, t);
    look(race);
  }
  return race;
}

/** Where a runner's own group is, in the world's metres along the course. */
const runners = (course: RaceTrack) =>
  course.group.children
    .filter((child): child is THREE.Group => child instanceof THREE.Group)
    .slice(-RACE.runners);

/** The picture as a map: a metre is a twentieth of it. */
const map = (x: number, _y: number, z: number) => ({
  x: (x - PLACE.x) / 20 + 0.5,
  y: (z - PLACE.z) / 20 + 0.5,
});

describe("群魔賽跑's course", () => {
  it("shows everybody where they are, whatever they do, and never looks past the finish", () => {
    const course = track();
    expect(FIELDS.flat()).toHaveLength(RACERS.length);
    for (const [k, field] of FIELDS.entries()) {
      let astray = 0;
      show(course, field, 11 + k, (race) => {
        const { x, wide, must = wide } = course.shot;
        if (!(x >= PLACE.x && x <= PLACE.x + RACE.length && wide >= 8 && wide <= 12 && must <= wide))
          astray++;
        for (const figure of runners(course)) {
          const { position, rotation } = figure;
          if (![position.x, position.y, position.z, rotation.z].every(Number.isFinite)) astray++;
        }
        const leader = runners(course)[race.leader].position.x;
        if (Math.abs(leader - race.at(race.leader)) > 1) astray++;
      });
      expect(astray).toBe(0);
    }
  });

  it("clears the course for the next five", () => {
    const course = track();
    course.lineUp(FIELDS[0]);
    const before = course.group.children.length;
    for (const field of FIELDS) show(course, field, 5, () => {});
    course.lineUp(FIELDS[0]);
    expect(course.group.children).toHaveLength(before);
    expect(course.race).toBeNull();
    expect(course.ends).toBe(false);
  });

  it("finds the runner a finger is on, and nobody where there is none", () => {
    const course = track();
    course.lineUp(FIELDS[0]);
    course.update(0.05, 0);
    const spots = runners(course).map(({ position }) => map(PLACE.x + position.x, 0, PLACE.z + position.z));
    expect(spots.map(({ x, y }) => course.nearest(x, y, map))).toEqual([0, 1, 2, 3, 4]);
    expect(course.nearest(0.95, 0.5, map)).toBeNull();
  });
});
