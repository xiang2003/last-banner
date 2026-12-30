import * as THREE from "three";
import { numberArt } from "../../content/digits";
import { BONE_ICON, DEN_ICON, SIGN_ICONS } from "../../content/denIcons";
import { HABITS, RACE, type HabitId } from "../../content/racers";
import type { Entry, Race, RaceNews, Runner } from "../../game/den/race";
import { Shades, type Feelings } from "../arena/shades";
import { Flames, firelight, ring, type Fire } from "../camp/fires";
import { ball, box, cone, DARK_WOOD, GOLD, painted, PAPER, rod, WOOD, type Parts } from "../camp/solids";
import { Bits } from "./Bits";
import { Figure, type Load } from "./Figure";
import { clamp01, eased, own, sign, standing, type DenSet, type Shot } from "./kit";
import { Pops } from "./Pops";

/** Far off from the tent, so that nothing of either is seen from the other. */
export const PLACE = { x: 0, z: 70 } as const;
/** How far apart they run in the picture (m); the rules know them only as one beside the other. */
const LANE = 1.6;
const WIDE = LANE * RACE.runners;
const laneAt = (k: number) => (k - (RACE.runners - 1) / 2) * LANE;
/** The colours of the lanes: the cloth of whoever runs there, their ring, their card. */
export const LANE_COLORS = [0xe04a48, 0xf0b83a, 0x5ab85a, 0x4a8ae8, 0xb068e0] as const;
const HUES = [0, 46, 122, 214, 284] as const;

const DUST = [0xb09070, 0x8a6c50, 0xc8aa84];
const CONFETTI = [0xffd23a, 0xe04a5a, 0x5ac8f0, 0x8ae06a, 0xf6f0e0, 0xc07af0];
const BEHIND = { from: -9, to: RACE.length + 14 } as const;
/** How fast one runs whose legs go at their natural pace (m/s). */
const STRIDE = 3.4;

/** What somebody lies like who has been knocked over, sleeps, or has fallen to pieces. */
type Fall = "flat" | "sleeps" | "pieces";

interface Lane {
  figure: Figure;
  ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  at: THREE.Vector3;
  falls: Fall | null;
  /** 0–1: how far they are down, up in the air, or under the ground. */
  down: number;
  up: number;
  under: number;
  /** What their legs were told last. */
  told: string;
  dust: number;
}

/** The ground: grass, the course, the chalk between the lanes. */
function ground(): Parts {
  const parts: Parts = [];
  const { from, to } = BEHIND;
  const long = to - from;
  const mid = (from + to) / 2;
  parts.push(box(long + 30, 0.02, 34, mid, -0.05, 0, 0x35402e));
  // Tufts in another green, so that one sees how fast it goes by.
  for (let k = 0; k < 170; k++) {
    const x = from - 6 + own(k) * (long + 12);
    const z = (own(k, 1) > 0.42 ? -1 : 1) * (WIDE / 2 + 0.9 + own(k, 2) * 5);
    parts.push(
      box(
        0.5 + own(k, 3) * 0.9,
        0.03,
        0.18 + own(k, 4) * 0.2,
        x,
        -0.035,
        z,
        own(k, 5) > 0.5 ? 0x445238 : 0x2b3526,
      ),
    );
  }
  parts.push(box(long, 0.03, WIDE + 0.5, mid, -0.03, 0, 0x7a5a40));
  for (let k = 0; k < 170; k++) {
    const x = from + own(k, 6) * long;
    parts.push(
      box(
        0.35 + own(k, 7) * 1.1,
        0.02,
        0.09,
        x,
        -0.012,
        (own(k, 8) - 0.5) * WIDE,
        own(k, 9) > 0.5 ? 0x8a6a4c : 0x6a4c36,
      ),
    );
  }
  for (let k = 0; k <= RACE.runners; k++) {
    const z = laneAt(k) - LANE / 2;
    for (let x = from; x < to; x += 1.6) parts.push(box(1.1, 0.02, 0.07, x + 0.6, 0, z, 0xc8b898));
  }
  // The start is a line, the finish a chequered carpet.
  parts.push(box(0.16, 0.02, WIDE + 0.4, 0, 0.004, 0, 0xf6efe0));
  const cells = 14;
  const cell = (WIDE + 0.4) / cells;
  for (let r = 0; r < cells; r++)
    for (let c = 0; c < 2; c++)
      parts.push(
        box(
          cell,
          0.02,
          cell,
          RACE.length + (c + 0.5) * cell,
          0.006,
          -WIDE / 2 - 0.2 + (r + 0.5) * cell,
          (r + c) % 2 ? 0x201822 : 0xf6efe0,
        ),
      );
  return parts;
}

/** Rails to either side, posts that tell how far it is, and pennants between them. */
function rails(): Parts {
  const parts: Parts = [];
  const { from, to } = BEHIND;
  for (const [z, high] of [
    [-WIDE / 2 - 0.75, 0.95],
    [WIDE / 2 + 0.75, 0.5],
  ]) {
    for (let x = from; x <= to; x += 2.4) parts.push(rod(0.07, high, x, 0, z, DARK_WOOD, 5));
    for (const y of [high * 0.55, high * 0.92])
      parts.push(box(to - from, 0.08, 0.06, (from + to) / 2, y, z, WOOD));
  }
  for (let x = from + 0.6, k = 0; x < to; x += 0.8, k++)
    parts.push(
      painted(
        new THREE.ConeGeometry(0.17, 0.34, 3)
          .rotateX(Math.PI)
          .scale(1, 1, 0.2)
          .translate(x, 0.72, -WIDE / 2 - 0.68),
        LANE_COLORS[k % LANE_COLORS.length],
      ),
    );
  return parts;
}

/**
 * What stands at the start and at the finish: a tall cloth between two posts behind the course (an arch over it
 * would hide whoever runs under it), and a short post on this side.
 */
function banner(x: number, cloth: (c: number, r: number) => number): Parts {
  const high = 3.5;
  const z = -WIDE / 2 - 0.55;
  const parts: Parts = [];
  const [cols, rows] = [8, 4];
  const cell = 0.3;
  for (const side of [-1, 1]) {
    const px = x + side * (cols * cell * 0.5 + 0.1);
    parts.push(rod(0.1, high, px, 0, z, WOOD, 6), ball(0.15, px, high + 0.08, z, GOLD));
  }
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      parts.push(
        box(cell, cell, 0.05, x + (c - cols / 2 + 0.5) * cell, high - 0.3 - r * cell, z, cloth(c, r)),
      );
  const front = WIDE / 2 + 0.75;
  parts.push(rod(0.1, 1, x, 0, front, WOOD, 6), ball(0.14, x, 1.05, front, GOLD));
  return parts;
}

const seats = (): [number, number, number][] => {
  const out: [number, number, number][] = [];
  for (let row = 0; row < 3; row++)
    for (let x = BEHIND.from + row * 0.5, k = 0; x < BEHIND.to; x += 1.02, k++)
      if ((k * 5 + row * 3) % 8 !== 0)
        out.push([x + (own(k, row) - 0.5) * 0.3, row * 0.5, -WIDE / 2 - 1.7 - row * 1.15]);
  return out;
};

/** 群魔賽跑: a course beside the tent by torchlight, and whoever runs on it today. */
export class RaceTrack implements DenSet {
  readonly group = new THREE.Group();
  readonly shot: Shot = { x: PLACE.x + 2.4, y: 0.9, z: PLACE.z - 1, wide: 9.4, tall: 9.3, pitch: 45 };
  /** The race that is on (null: they stand at the start), and whom the player has bet on. */
  race: Race | null = null;
  mine = 0;
  private field: readonly Entry[] = [];
  private lanes: Lane[] = [];
  private readonly shades: Shades;
  private readonly feel: Feelings = { favour: 0.35, cheer: 0, gasp: 0, boo: 0 };
  private readonly flames: Flames;
  private readonly bits = new Bits();
  private readonly pops = new Pops(18);
  private readonly arrow: THREE.Sprite;
  private readonly numbers: THREE.Sprite[] = [];
  private readonly bone: THREE.Sprite;
  private flies: { from: THREE.Vector3; to: Lane; since: number } | null = null;
  private now = 0;

  constructor(
    private readonly load: Load,
    private readonly fresh: (object: THREE.Object3D) => void,
  ) {
    const { group } = this;
    group.position.set(PLACE.x, 0, PLACE.z);
    group.add(
      standing([
        ...ground(),
        ...rails(),
        // (Wine with a hem of gold at the start, chequered cloth at the finish.)
        ...banner(0, (c, r) => (r === 0 || r === 3 ? (c % 2 ? GOLD : 0xc8862c) : 0x8a2438)),
        ...banner(RACE.length, (c, r) => ((c + r) % 2 ? 0x201822 : PAPER)),
        // Where those who watch stand: three steps of boards.
        ...[0, 1, 2].map((row) =>
          box(
            BEHIND.to - BEHIND.from + 8,
            0.5,
            1.2,
            (BEHIND.from + BEHIND.to) / 2,
            row * 0.5 - 0.27,
            -WIDE / 2 - 1.75 - row * 1.15,
            row % 2 ? 0x3a2c2a : 0x33262a,
          ),
        ),
        // Every ten metres a post says how far it is.
        ...[10, 20, 30].flatMap((x) => [
          rod(0.08, 1.5, x, 0, -WIDE / 2 - 0.62, WOOD),
          box(0.62, 0.42, 0.06, x, 1.6, -WIDE / 2 - 0.6, 0x2a2030),
        ]),
      ]),
    );
    for (const x of [10, 20, 30]) {
      const far = sign(numberArt(String(RACE.length - x)), 0.3);
      far.position.set(x, 1.6, -WIDE / 2 - 0.5);
      far.renderOrder = 1;
      group.add(far);
    }
    const badge = sign(DEN_ICON, 0.8);
    badge.position.set(0, 2.76, -WIDE / 2 - 0.45);
    badge.renderOrder = 1;
    group.add(badge);
    this.shades = new Shades(seats());
    const fires: Fire[] = [];
    const bowls: Parts = [];
    for (let x = -4.4; x < BEHIND.to; x += 5.7) {
      const z = -WIDE / 2 - 1.05;
      bowls.push(rod(0.1, 1.5, x, 0, z, 0x4a4454), cone(0.32, 0.3, x, 1.42, z, 0x6a6274, 7));
      fires.push({ x, y: 1.6, z, size: 0.42 });
      const glow = firelight(x, z + 2, 4.4, 0xff9a48, 0.4);
      group.add(glow);
    }
    this.flames = new Flames(fires);
    group.add(standing(bowls), this.flames.mesh, this.shades.mesh, this.bits.mesh, this.pops.group);
    this.arrow = sign(SIGN_ICONS.mine, 0.42);
    this.bone = sign(BONE_ICON, 0.5);
    this.bone.visible = false;
    group.add(this.arrow, this.bone);
    for (let k = 0; k < RACE.runners; k++) {
      const number = sign(numberArt(String(k + 1), LANE_COLORS[k]), 0.34);
      number.renderOrder = 1;
      number.position.set(-1.15, 0.25, laneAt(k) + 0.2);
      this.numbers.push(number);
      group.add(number);
    }
  }

  /** Whether whoever watches had better stand at the finish. */
  get ends(): boolean {
    return this.race !== null && this.race.t > 3;
  }

  /** Whoever runs next comes to the start. */
  lineUp(field: readonly Entry[]): void {
    this.race = null;
    this.field = field;
    for (const { figure, ring: mark } of this.lanes) {
      figure.dispose();
      mark.removeFromParent();
      mark.geometry.dispose();
      mark.material.dispose();
    }
    this.pops.clear();
    this.lanes = field.map(({ racer }, k) => {
      const figure = new Figure(
        this.load,
        { kind: "enemy", id: racer.id },
        racer.size ?? 1,
        HUES[k],
        this.fresh,
      );
      const mark = ring(0.62, LANE_COLORS[k], 0.9) as Lane["ring"];
      this.group.add(figure.object, mark);
      figure.yaw = Math.PI / 2 - 0.35;
      return {
        figure,
        ring: mark,
        at: new THREE.Vector3(-0.2, 0, laneAt(k)),
        falls: null,
        down: 0,
        up: 0,
        under: 0,
        told: "",
        dust: 0,
      };
    });
  }

  /** They are off. */
  begin(race: Race): void {
    this.race = race;
    for (const { figure } of this.lanes) figure.yaw = Math.PI / 2;
    this.feel.cheer = 1;
  }

  /** Something that happened in the race. */
  hear(news: RaceNews): void {
    const lane = this.lanes[news.who];
    const { bits, pops, feel } = this;
    const { x, z } = lane.at;
    if (news.kind === "trip") {
      lane.falls = "flat";
      pops.show(SIGN_ICONS.stars, lane.at, 1.5, 0.5, 1);
      bits.burst(10, x, 0.2, z, DUST, PUFF);
      feel.gasp = 1;
    } else if (news.kind === "bone") {
      pops.show(BONE_ICON, lane.at, 1.9, 0.55, RACE.bone.seconds, 0);
      bits.burst(6, x, 1.2, z, [0xf6efe0, 0xffe27a], PUFF);
      feel.cheer = 0.8;
    } else if (news.kind === "home") {
      if (news.place === 1) {
        feel.cheer = 1;
        for (const side of [-1, 1]) bits.burst(46, RACE.length, 3, side * (WIDE / 2), CONFETTI, PAPERS);
      }
      pops.show(
        numberArt(String(news.place), news.place === 1 ? 0xffe27a : 0xe8e2cf),
        lane.at,
        2.1,
        0.6,
        2.4,
        0.1,
      );
    } else this.habit(news.who, lane);
  }

  /** The player throws the bone to runner `k`. */
  throwTo(k: number): void {
    const to = this.lanes[k];
    this.flies = { from: new THREE.Vector3(to.at.x - 1.5, 0.5, WIDE / 2 + 3), to, since: 0 };
  }

  update(dt: number, now: number): void {
    this.now = now;
    const { race, feel } = this;
    this.lanes.forEach((lane, k) => this.run(lane, race?.runners[k] ?? null, race ? race.at(k) : 0, dt, k));
    this.follow(dt);
    this.flames.update(now);
    this.bits.update(dt);
    this.pops.update(dt);
    for (const key of ["cheer", "gasp", "boo"] as const)
      feel[key] = Math.max(0, feel[key] - dt * (key === "gasp" ? 1.4 : 0.35));
    this.shades.update(now, feel);
    this.point(dt);
  }

  /** Which runner is at this place in the world, if anybody is. */
  nearest(
    x: number,
    y: number,
    onScreen: (x: number, y: number, z: number) => { x: number; y: number },
  ): number | null {
    let best: number | null = null;
    let least = 0.085;
    this.lanes.forEach(({ at }, k) => {
      const p = onScreen(PLACE.x + at.x, 0.8, PLACE.z + at.z);
      const d = Math.hypot((p.x - x) * 0.7, p.y - y);
      if (d < least) {
        least = d;
        best = k;
      }
    });
    return best;
  }

  /** What only this one does, as it is seen. */
  private habit(who: number, lane: Lane): void {
    const { bits, pops, race } = this;
    const { habit } = this.field[who].racer;
    const { x, z } = lane.at;
    const show = (art: (typeof SIGN_ICONS)[keyof typeof SIGN_ICONS], seconds = 0.9) =>
      pops.show(art, lane.at, 1.8, 0.5, seconds, 0.12);
    const acts: Partial<Record<HabitId, () => void>> = {
      dash: () => show(SIGN_ICONS.dash),
      dig: () => bits.burst(16, x, 0.1, z, DUST, CLODS),
      blink: () => {
        bits.burst(16, x, 0.9, z, [0xc07af0, 0x7a4ad0, 0xf0c8ff], PUFF);
      },
      soar: () => show(SIGN_ICONS.wing, 1.4),
      boom: () => {
        bits.burst(26, x, 0.4, z, [0xffb03a, 0xff6a2a, 0xffe27a, 0x4a3a34], BLAST);
      },
      shove: () => {
        lane.figure.act("Attack1", 1.6);
        show(SIGN_ICONS.fist, 0.6);
      },
      wail: () => {
        lane.figure.act("Cast1", 1.4);
        bits.burst(18, x + 0.8, 1.2, z, [0x7ab8f0, 0xb8dcff, 0x4a7ac8], WAVE);
        show(SIGN_ICONS.tear);
      },
      hex: () => {
        lane.figure.act("Cast1", 1.4);
        const to = this.lanes[race?.leader ?? who].at;
        for (let k = 0; k <= 8; k++)
          bits.burst(
            2,
            x + ((to.x - x) * k) / 8,
            1.1,
            z + ((to.z - z) * k) / 8,
            [0x8ae06a, 0x4ab84a, 0xc8ff9a],
            TRAIL,
          );
        pops.show(SIGN_ICONS.skull, to, 1.8, 0.5, 1);
      },
      crumble: () => {
        lane.falls = "pieces";
        lane.figure.act("Death1", 2.2);
        bits.burst(12, x, 0.7, z, [0xe8d8b0, 0xc8b890], PUFF);
      },
      nap: () => {
        lane.falls = "sleeps";
        show(SIGN_ICONS.sleep, HABITS.nap.stops);
      },
    };
    acts[habit]?.();
  }

  /** One runner, as they are just now. */
  private run(lane: Lane, runner: Runner | null, x: number, dt: number, k: number): void {
    const { figure, at } = lane;
    const habit = runner?.racer.habit;
    at.x = runner ? x : -0.2;
    const lies = runner?.doing === "down";
    if (!lies && lane.falls && lane.down < 0.05) lane.falls = null;
    const ease = (from: number, to: number, pace: number) => from + (to - from) * (1 - Math.exp(-dt * pace));
    const flies = habit === "soar" && runner !== null && runner.speed > runner.racer.pace * 1.35;
    const digs = habit === "dig" && runner?.doing === "habit";
    const hops = habit === "boom" && runner?.doing === "habit";
    lane.down = ease(lane.down, lies ? 1 : 0, lies ? 12 : 9);
    lane.up = ease(lane.up, flies ? 1 : hops ? 0.8 : 0, 8);
    lane.under = ease(lane.under, digs ? 1 : 0, 13);
    const { body } = figure;
    const flat = lane.falls === "pieces" ? 0 : lane.down;
    body.position.y = lane.up * 1.15 - lane.under * 1.9 + flat * 0.16;
    // Knocked over they lie on their face, asleep on their side.
    body.rotation.x = 0;
    figure.object.rotation.set(0, 0, 0);
    if (lane.falls === "sleeps") figure.object.rotation.z = -flat * 1.45;
    else if (lane.falls === "flat") figure.object.rotation.z = -flat * 1.35;
    figure.object.visible = !(habit === "blink" && runner?.doing === "habit") && lane.under < 0.93;
    // (Whoever lies there lies over the place they fell on.)
    figure.at(at.x - (lane.falls === "pieces" ? 0 : flat * 0.75), at.z);
    const speed = runner?.speed ?? 0;
    const rests = !runner || speed < 0.2 || lies;
    const clip = rests ? "Idle1" : "Run";
    if (!(runner && runner.place === 1 && this.race?.over))
      figure.keep(clip, rests ? 1 : Math.max(0.55, speed / STRIDE));
    figure.update(dt * (lies && lane.falls !== "pieces" ? 0.25 : 1));
    lane.ring.position.set(at.x, 0.045, at.z);
    lane.ring.material.opacity = k === this.mine ? 1 : 0.55;
    lane.ring.scale.setScalar(k === this.mine ? 1.12 + 0.06 * Math.sin(this.now * 6) : 0.9);
    // Dust from under their feet, and earth over whoever digs.
    lane.dust -= dt * speed;
    if (lane.dust < 0 && !rests && lane.up < 0.3) {
      lane.dust = 0.75 + own(k, Math.floor(at.x)) * 0.4;
      if (digs) this.bits.burst(5, at.x, 0.05, at.z, DUST, CLODS);
      else this.bits.burst(speed > 4 ? 4 : 1, at.x - 0.35, 0.08, at.z, DUST, KICK);
    }
  }

  /** The eye goes along with whoever leads and with the player's own. */
  private follow(dt: number): void {
    const { race, shot, lanes } = this;
    if (!race || lanes.length === 0) {
      Object.assign(shot, { x: PLACE.x + 1.9, wide: 8.6, must: 7.4 });
      return;
    }
    const first = lanes[race.leader].at.x;
    const mine = lanes[this.mine].at.x;
    const middle = Math.max(first - 4.5, (first + mine) / 2) + 0.9;
    const to = Math.min(RACE.length - 0.6, Math.max(1.9, middle));
    // (The view behind this one glides after it; here only what would jump is smoothed.)
    shot.x += (PLACE.x + to - shot.x) * (1 - Math.exp(-dt * 7));
    const apart = Math.abs(first - mine);
    shot.wide = Math.min(11.5, Math.max(8.6, apart + 4.4));
    shot.must = Math.min(10.5, Math.max(6.8, apart + 3));
  }

  /** The arrow over the player's own, and the bone on its way. */
  private point(dt: number): void {
    const { arrow, bone, lanes, now } = this;
    const own1 = lanes[this.mine];
    arrow.visible = own1 !== undefined;
    if (own1) arrow.position.set(own1.at.x, 2.35 + 0.1 * Math.abs(Math.sin(now * 4)), own1.at.z);
    if (!this.flies) return;
    const { from, to } = this.flies;
    this.flies.since += dt;
    const u = clamp01(this.flies.since / 0.32);
    bone.visible = u < 1;
    bone.position.lerpVectors(from, new THREE.Vector3(to.at.x, 1.4, to.at.z), u);
    bone.position.y += 4 * u * (1 - u) * 1.1;
    bone.material.rotation = eased(u) * 9;
    if (u >= 1) this.flies = null;
  }

  /** The winner is beside themselves. */
  crown(k: number): void {
    const lane = this.lanes[k];
    lane.figure.keep("Victory", 1.1);
    lane.figure.yaw = 0.3;
  }
}

const PUFF = { speed: 1.5, up: 1.2, size: 0.13, life: 0.6, gravity: 3 } as const;
const CLODS = { speed: 1.6, up: 2.6, size: 0.15, life: 0.6, gravity: 9 } as const;
const BLAST = { speed: 4.2, up: 2.4, size: 0.2, life: 0.55, gravity: 4 } as const;
const WAVE = { speed: 3.4, up: 0.2, size: 0.12, life: 0.6, gravity: 0 } as const;
const TRAIL = { speed: 0.4, up: 0.4, size: 0.13, life: 0.5, gravity: 0 } as const;
const KICK = { speed: 0.5, up: 0.9, size: 0.13, life: 0.42, gravity: 2.4 } as const;
const PAPERS = { speed: 2.6, up: 3.2, size: 0.13, life: 2.2, gravity: 3.6, spread: 0.6 } as const;
