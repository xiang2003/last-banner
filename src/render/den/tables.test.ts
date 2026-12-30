import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DOLL_IDS } from "../../content/claw";
import { RACE, RACERS } from "../../content/racers";
import type { Dice } from "../../content/den";
import { Claw, stockOf } from "../../game/den/claw";
import { Pachinko } from "../../game/den/pachinko";
import { Pusher } from "../../game/den/pusher";
import { Race, type Entry } from "../../game/den/race";
import { ClawMachine } from "./ClawMachine";
import { DiceTable } from "./DiceTable";
import { PachinkoBoard } from "./PachinkoBoard";
import { PlushShop } from "./Plush";
import { PusherTable } from "./PusherTable";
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

const shop = () => new PlushShop(never, () => {});
/** Every doll there is to be seen, by where it hangs in the machine. */
function dollsIn(group: THREE.Object3D): THREE.Object3D[] {
  const all: THREE.Object3D[] = [];
  group.traverse((o) => {
    if (o.userData.doll) all.push(o);
  });
  return all;
}

describe("夾娃娃機's case", () => {
  it("shows every doll where it lies, and whoever is won before the machine", () => {
    const machine = new ClawMachine(shop());
    const game = new Claw(3, stockOf(3, DOLL_IDS));
    machine.game = game;
    machine.update(0.02, 0);
    const seen = dollsIn(machine.group);
    expect(seen).toHaveLength(game.dolls.length);
    game.dolls.forEach(({ x, y, z }, k) => expect(seen[k].position.toArray()).toEqual([x, y, z]));

    const [doll] = game.dolls.splice(4, 1);
    machine.hear({ kind: "won", doll });
    machine.update(0.02, 1);
    expect(dollsIn(machine.group)).toHaveLength(game.dolls.length + 1);
    // (It is held up for a while, and then it goes to the shelf.)
    for (let t = 0; t < 3; t += 0.05) machine.update(0.05, 1 + t);
    expect(dollsIn(machine.group)).toHaveLength(game.dolls.length);
  });

  it("follows the claw with cable, hub and fingers, and marks the spot only while one aims", () => {
    const machine = new ClawMachine(shop());
    const game = new Claw(4, stockOf(3, DOLL_IDS));
    machine.game = game;
    const marks = () =>
      machine.group.children.filter((o) => o.visible && o.renderOrder === 8 && o instanceof THREE.Mesh);
    machine.update(0.02, 0);
    expect(marks()).toHaveLength(0);
    game.start();
    game.steer(1, -0.4);
    for (let t = 0; t < 1; t += 0.02) game.update(0.02);
    machine.aiming = true;
    machine.update(0.02, 1);
    expect(marks()).toHaveLength(2);
    const { x, z } = game.hub;
    for (const mark of marks()) {
      expect(mark.position.x).toBeCloseTo(x);
      expect(mark.position.z).toBeCloseTo(z);
    }
  });
});

describe("推金山's table", () => {
  it("shows every coin and token, counts nothing twice, and clears the tray at the end", () => {
    const table = new PusherTable(never, shop(), () => {});
    const game = new Pusher(5, DOLL_IDS);
    for (let t = 0; t < 1; t += 0.05) game.update(0.05);
    table.game = game;
    const coins = table.group.children.find(
      (o): o is THREE.InstancedMesh =>
        o instanceof THREE.InstancedMesh && o.geometry.attributes.color !== undefined,
    )!;
    const lying = () => game.pieces.filter(({ id }) => id === "coin").length;
    table.update(0.02, 0);
    expect(coins.count).toBe(lying());
    game.start();
    let most = 0;
    for (let t = 0; game.busy; t += 0.02) {
      game.update(0.02);
      for (const news of game.news.splice(0)) table.hear(news);
      table.update(0.02, t);
      most = Math.max(most, coins.count - lying());
      expect(coins.count).toBeLessThanOrEqual(460);
    }
    const won = game.won.filter(({ id }) => id === "coin").length;
    expect(won).toBeGreaterThan(0);
    expect(most).toBe(won);
    for (let t = 0; t < 1.5; t += 0.05) table.update(0.05, 20 + t);
    expect(coins.count).toBe(lying());
  });
});
