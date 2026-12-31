import * as THREE from "three";
import type { Someone } from "../assets/GameAssets";
import type { SceneId } from "../content/fates";
import type { Fire } from "./camp/fires";
import {
  ball,
  box,
  cone,
  crate,
  DARK_WOOD,
  GOLD,
  painted,
  PAPER,
  put,
  rod,
  WOOD,
  type Parts,
} from "./camp/solids";

/**
 * How whom one meets on a march looks (render/FateView draws it): things built of plain solids, people of
 * the game's own models, fire, smoke and water. The middle of it is at the origin, the hero stands to the
 * lower left of it and looks at it; an upright phone sees about 2.6 m to either side.
 */
export interface Figure {
  /** "hero": the hero's own likeness; "giant": the one this land sends. */
  who: Someone | "hero" | "giant";
  x: number;
  z: number;
  y?: number;
  /** What they look at when the hero is not near. */
  toward?: { x: number; z: number };
  size?: number;
  /** What they do now and then, or (`busy`) all the time. */
  act?: string;
  busy?: boolean;
  /** They do not move: this clip, so much of it gone. */
  pose?: readonly [clip: string, share: number];
  /** Hewn of stone of this colour, or their own colours in this light. */
  stone?: number;
  tint?: number;
}

export interface Glow {
  x: number;
  z: number;
  reach: number;
  color: number;
  strength: number;
}

export interface Water {
  x: number;
  z: number;
  wide: number;
  deep: number;
  color: number;
  foam: number;
  /** Still, with rings on it, and not a river. */
  pond?: true;
}

export interface Smoke {
  x: number;
  y: number;
  z: number;
  size: number;
  high: number;
  colors: readonly number[];
}

export interface SceneLook {
  things: () => Parts;
  /** What shines by itself. */
  shining?: () => Parts;
  figures?: readonly Figure[];
  fires?: readonly Fire[];
  glows?: readonly Glow[];
  smoke?: readonly Smoke[];
  water?: Water;
  /** A cloth in the wind: where its pole's top is, its size and colour, and which way it blows (1: right). */
  cloth?: { x: number; y: number; z: number; wide: number; tall: number; color: number; way: 1 | -1 };
}

const STEEL = 0xb4bccb;
const IRON = 0x5b6170;
const STONE = 0x8d8796;
const DARK_STONE = 0x5f5a6a;
const EARTH = 0x5c4632;
const SOIL = 0x3c2c22;
const THATCH = 0xb0904c;
const PLASTER = 0xb9a888;
const CLAY = 0x9a5a3a;
const LEAF = 0x5d7c3a;
const DARK_LEAF = 0x3e5a30;
const RED = 0xa8362c;
const CLOTH = 0x5c3f78;
const SOOT = 0x2c2630;
const BONE = 0xe6dcc0;
const WARM = 0xff9a40;

const RIVER: Water = { x: 0, z: -2.5, wide: 26, deep: 2.9, color: 0x23465e, foam: 0x86b4c8 };

/** A board from one place to another, `y` above the ground. */
function board(x0: number, z0: number, x1: number, z1: number, wide: number, y: number, color: number) {
  const long = Math.hypot(x1 - x0, z1 - z0);
  return painted(
    new THREE.BoxGeometry(long, 0.09, wide)
      .rotateY(-Math.atan2(z1 - z0, x1 - x0))
      .translate((x0 + x1) / 2, y, (z0 + z1) / 2),
    color,
  );
}

/** A thin thing from here to there: a rope, a shaft, a pole. */
function line(from: readonly number[], to: readonly number[], r: number, color: number) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const way = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  return painted(
    new THREE.CylinderGeometry(r, r, way.length(), 5)
      .applyQuaternion(turn)
      .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
    color,
  );
}

/** Something flat and round on the ground. */
const disc = (r: number, x: number, z: number, y: number, color: number, sides = 18, flat = 1) =>
  painted(new THREE.CylinderGeometry(r, r, 0.03, sides).scale(1, 1, flat).translate(x, y, z), color);

/** A heap: half a ball, pressed flat. */
const heap = (wide: number, tall: number, deep: number, x: number, z: number, color: number) =>
  painted(
    new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(wide, tall, deep)
      .translate(x, 0, z),
    color,
  );

const barrel = (x: number, z: number, h = 0.8, r = 0.32): Parts => [
  rod(r, h, x, 0, z, WOOD, 9),
  rod(r * 1.08, 0.07, x, h * 0.2, z, IRON, 9),
  rod(r * 1.04, 0.07, x, h * 0.72, z, IRON, 9),
  disc(r * 0.8, x, z, h, DARK_WOOD, 9),
];

const tuft = (x: number, z: number, color = LEAF, tall = 0.42): Parts => [
  cone(0.09, tall, x, 0, z, color, 4),
  cone(0.08, tall * 0.8, x + 0.12, 0, z + 0.05, color, 4),
  cone(0.08, tall * 0.7, x - 0.11, 0, z + 0.04, color, 4),
];

const bush = (x: number, z: number, r: number, color = DARK_LEAF): Parts => [
  ball(r, x, r * 0.7, z, color, 0),
  ball(r * 0.7, x + r * 0.8, r * 0.5, z + r * 0.2, LEAF, 0),
  ball(r * 0.6, x - r * 0.75, r * 0.45, z + r * 0.25, color, 0),
];

/** A lantern on a post; its flame stands at (x + 0.42, h − 0.42, z). */
const lamp = (x: number, z: number, h: number): Parts => [
  rod(0.06, h, x, 0, z, DARK_WOOD),
  box(0.5, 0.06, 0.06, x + 0.22, h - 0.04, z, DARK_WOOD),
  box(0.26, 0.04, 0.26, x + 0.42, h - 0.46, z, IRON),
  cone(0.2, 0.14, x + 0.42, h - 0.12, z, IRON, 4),
];

/** A sword on its point (`y` above the ground), its grip up. */
const sword = (x: number, z: number, lean: number, grip: number, y = 0, size = 1): Parts =>
  [
    box(0.15, 1.15, 0.05, 0, 0.62, 0, STEEL),
    box(0.05, 1.1, 0.07, 0, 0.62, 0, 0xe4ebf4),
    box(0.52, 0.09, 0.12, 0, 1.22, 0, GOLD),
    box(0.1, 0.36, 0.1, 0, 1.44, 0, grip),
    ball(0.1, 0, 1.68, 0, GOLD, 0),
  ].map((part) => part.scale(size, size, size).rotateZ(lean).translate(x, y, z));

/** A small house: its walls, its door and a roof of straw. */
function hut(x: number, z: number, yaw: number, roof: number): Parts {
  return put(
    [
      box(1.9, 1.15, 1.5, 0, 0.57, 0, PLASTER),
      box(0.1, 1.15, 0.1, -0.92, 0.57, 0.74, DARK_WOOD),
      box(0.1, 1.15, 0.1, 0.92, 0.57, 0.74, DARK_WOOD),
      box(1.9, 0.1, 0.06, 0, 1.08, 0.76, DARK_WOOD),
      box(0.5, 0.86, 0.08, 0.1, 0.43, 0.76, SOOT),
      painted(
        new THREE.ConeGeometry(1.62, 1.1, 4)
          .rotateY(Math.PI / 4)
          .scale(1.05, 1, 0.85)
          .translate(0, 1.68, 0),
        roof,
      ),
    ],
    x,
    z,
    yaw,
  );
}

const SOLDIER = (id: "footman" | "shieldbearer" | "grunt" | "archer" | "engineer" | "priest"): Someone => ({
  kind: "soldier",
  id,
});
const PEASANT: Someone = { kind: "enemy", id: "peasant" };
const TABLE = { x: 0.5, z: -0.8 };

export const SCENE_LOOKS: Readonly<Record<SceneId, SceneLook>> = {
  bridge: {
    water: RIVER,
    things: () => [
      ...[0, 1, 2, 3].map((k) =>
        board(-0.4, -0.7 - k * 0.38, 1.4, -0.7 - k * 0.38, 0.32, 0.3, k % 2 ? WOOD : 0x8a6238),
      ),
      // The last of them hangs by one end.
      painted(
        new THREE.BoxGeometry(1.3, 0.09, 0.3).rotateZ(-0.5).rotateY(0.25).translate(0.95, 0.06, -2.3),
        WOOD,
      ),
      ...[-0.45, 1.45].flatMap((x) => [
        rod(0.1, 1.15, x, 0, -0.6, DARK_WOOD),
        rod(0.1, 1.05, x, 0, -1.9, DARK_WOOD),
        line([x, 1.02, -0.6], [x, 0.82, -1.25], 0.035, PAPER),
        line([x, 0.82, -1.25], [x, 0.95, -1.9], 0.035, PAPER),
        line([x, 0.95, -1.9], [x + 0.1, 0.05, -2.5], 0.035, PAPER),
        rod(0.1, 1.1, x, 0, -4.1, DARK_WOOD),
      ]),
      board(-0.4, -4.05, 1.4, -4.05, 0.34, 0.3, WOOD),
      board(-0.3, -4.4, 1.4, -4.4, 0.34, 0.3, 0x8a6238),
      board(2.1, -2.2, 3.1, -2.5, 0.24, 0.05, WOOD),
      board(-2.6, -3, -1.8, -2.8, 0.22, 0.05, DARK_WOOD),
      ...[-3.4, -2.2, 2.4, 3.6, 4.8].map((x, k) =>
        ball(0.24 + (k % 3) * 0.08, x, 0.1, -1 + (k % 2) * 0.2, STONE, 0),
      ),
      line([2.2, 0.06, -4.6], [2.9, 0.12, -4.5], 0.07, DARK_WOOD),
      line([2.3, 0.1, -4.4], [2.8, 0.08, -4.7], 0.07, WOOD),
    ],
    fires: [{ x: 2.5, y: 0.06, z: -4.5, size: 0.55 }],
    glows: [{ x: 2.5, z: -4.3, reach: 2.4, color: WARM, strength: 0.5 }],
  },
  grave: {
    things: () => [
      heap(1.5, 0.45, 0.95, 0.4, -0.9, EARTH),
      ...sword(0.4, -0.9, 0.09, 0xd8623a, 0.32, 1.15),
      ...[-1.2, -0.7, 0, 0.75, 1.3].map((x, k) =>
        ball(0.17 + (k % 2) * 0.06, 0.4 + x * 1.15, 0.08, -0.9 + Math.sqrt(1.9 - x * x) * 0.75, STONE, 0),
      ),
      box(0.6, 1.1, 0.18, -1.7, 0.5, -2.5, DARK_STONE),
      painted(new THREE.BoxGeometry(0.55, 0.95, 0.18).rotateZ(0.22).translate(2.6, 0.42, -2.2), DARK_STONE),
      rod(0.18, 0.12, 1.35, 0, 0.35, CLAY, 8),
      ...tuft(-0.9, -1.8, 0x8a7a4a),
      ...tuft(1.9, -1.1, 0x8a7a4a),
      ...tuft(0.9, -2.5, 0x8a7a4a),
    ],
    glows: [{ x: 0.4, z: -0.7, reach: 2.1, color: 0xffa860, strength: 0.42 }],
    smoke: [{ x: 0.3, y: 2.1, z: -0.9, size: 0.1, high: 0.8, colors: [0xffc880, 0xff9a50] }],
  },
  deserter: {
    things: () => [
      ...bush(0.9, -1.9, 0.62),
      ...bush(-0.9, -2.2, 0.5),
      ...bush(2.1, -1.2, 0.46),
      painted(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 10).rotateX(0.12).translate(1.15, 0.1, 0.35), RED),
      painted(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8).translate(1.15, 0.13, 0.35), STEEL),
      line([-0.5, 0.07, 0.75], [1.1, 0.07, 1.05], 0.035, WOOD),
      cone(0.08, 0.02, 1.2, 0.05, 1.07, STEEL),
      ...tuft(0.1, -1.3),
      ...tuft(1.6, -0.5),
      ...tuft(-1.5, -1.2),
    ],
    figures: [{ who: { kind: "enemy", id: "halberdier" }, x: 0.45, z: -0.75, act: "Victory" }],
  },
  gamblers: {
    things: () => [
      ...barrel(0.35, -0.9, 0.72, 0.52),
      disc(0.62, 0.35, -0.9, 0.74, 0x8a6238, 12),
      rod(0.24, 0.1, 0.35, 0.75, -0.9, CLAY, 9),
      box(0.13, 0.13, 0.13, 0.28, 0.86, -0.86, BONE),
      box(0.13, 0.13, 0.13, 0.44, 0.86, -0.95, BONE),
      ...crate(0.62, -1.3, -2.4),
      ...crate(0.5, -0.75, -2.7),
      ...barrel(2.4, -2.2, 0.85),
      ...lamp(1.55, -2.5, 2.1),
      rod(0.09, 0.26, 1.05, 0, 0.15, 0x3f6a4a, 7),
      rod(0.09, 0.26, 1.3, 0, 0.3, 0x3f6a4a, 7),
    ],
    figures: [
      { who: SOLDIER("footman"), x: -0.75, z: -1.35, toward: { x: 0.35, z: -0.9 } },
      { who: SOLDIER("shieldbearer"), x: 0.45, z: -2.05, toward: { x: 0.35, z: -0.9 }, act: "Victory" },
      { who: SOLDIER("grunt"), x: 1.6, z: -1.1, toward: { x: 0.35, z: -0.9 } },
    ],
    fires: [{ x: 1.97, y: 1.66, z: -2.5, size: 0.2 }],
    glows: [{ x: 1.2, z: -1.5, reach: 3.2, color: WARM, strength: 0.5 }],
  },
  beast: {
    things: () => [
      disc(2.05, 0.5, -1.3, 0.02, 0x14101a, 22, 0.78),
      ...Array.from({ length: 15 }, (_, k) => {
        const a = (k / 15) * Math.PI * 2;
        return ball(
          0.27 + (k % 3) * 0.07,
          0.5 + Math.cos(a) * 2.15,
          0.06,
          -1.3 + Math.sin(a) * 1.68,
          EARTH,
          0,
        );
      }),
      ...[-0.6, 0.2, 1, 2.2, 2.9, 3.7].map((a) => {
        const [x, z] = [0.5 + Math.cos(a) * 1.75, -1.3 + Math.sin(a) * 1.35];
        return line([x, 0, z], [0.5 + (x - 0.5) * 0.72, 0.62, -1.3 + (z + 1.3) * 0.72], 0.07, BONE);
      }),
      line([-1.5, 0.2, -0.6], [2.1, 1.9, -1.7], 0.045, PAPER),
      line([-1.2, 1.5, -2.1], [2.3, 0.3, -0.5], 0.045, PAPER),
      line([-0.4, 0.2, -0.05], [0.9, 2.1, -1.9], 0.045, PAPER),
      rod(0.09, 0.8, -1.6, 0, -0.5, DARK_WOOD),
      rod(0.09, 0.8, 2.6, 0, -0.35, DARK_WOOD),
    ],
    figures: [{ who: "giant", x: 0.5, z: -1.3, y: -0.75 }],
  },
  village: {
    things: () => [
      ...hut(0.2, -2.7, 0.1, 0x6a4a2a),
      ...hut(-2.7, -2.5, 0.35, 0x5a3e26),
      ...hut(3.2, -2.3, -0.3, THATCH),
      painted(new THREE.CylinderGeometry(0.55, 0.6, 0.55, 10, 1, true).translate(1.5, 0.27, -0.35), STONE),
      disc(0.5, 1.5, -0.35, 0.36, 0x1c3444, 10),
      rod(0.05, 1.35, 1, 0, -0.35, DARK_WOOD),
      rod(0.05, 1.35, 2, 0, -0.35, DARK_WOOD),
      line([0.95, 1.32, -0.35], [2.05, 1.32, -0.35], 0.05, WOOD),
      line([1.5, 1.32, -0.35], [1.5, 0.8, -0.35], 0.02, PAPER),
      rod(0.15, 0.24, 0.55, 0, 0.55, WOOD, 8),
      disc(0.4, 0.72, 0.68, 0.015, 0x2a4a5a, 9),
    ],
    figures: [
      { who: PEASANT, x: 0.35, z: -0.55, toward: { x: 0.2, z: -2.7 }, act: "Carry", busy: true },
      { who: PEASANT, x: 2.5, z: 0.1, toward: { x: 1.5, z: -0.35 }, act: "Work1", busy: true },
    ],
    fires: [
      { x: 0.3, y: 1.7, z: -2.1, size: 1.35 },
      { x: -0.6, y: 1.35, z: -1.95, size: 0.85 },
      { x: -2.6, y: 1.6, z: -1.95, size: 1.2 },
      { x: 3.1, y: 1.8, z: -1.9, size: 0.75 },
    ],
    glows: [
      { x: 0.1, z: -1.4, reach: 4.2, color: WARM, strength: 0.6 },
      { x: -2.4, z: -1.3, reach: 2.6, color: WARM, strength: 0.4 },
    ],
    smoke: [
      { x: 0.3, y: 2.8, z: -2.7, size: 0.55, high: 3, colors: [0x3c3640, 0x2c2832] },
      { x: -2.6, y: 2.6, z: -2.5, size: 0.5, high: 3, colors: [0x3c3640, 0x2c2832] },
    ],
  },
  seer: {
    things: () => [
      box(1.5, 0.5, 0.78, TABLE.x, 0.27, TABLE.z, CLOTH),
      box(1.62, 0.07, 0.9, TABLE.x, 0.55, TABLE.z, 0x7a5a9a),
      rod(0.14, 0.34, TABLE.x - 0.35, 0.58, TABLE.z, 0x8a5a2a, 8),
      ...[-0.09, -0.03, 0.04, 0.1].map((k, n) =>
        line(
          [TABLE.x - 0.35 + k * 0.4, 0.8, TABLE.z],
          [TABLE.x - 0.35 + k * 1.6, 1.24 + (n % 2) * 0.08, TABLE.z],
          0.022,
          BONE,
        ),
      ),
      box(0.3, 0.02, 0.2, TABLE.x + 0.2, 0.6, TABLE.z + 0.1, PAPER),
      rod(0.05, 2.7, 2, 0, -1.5, DARK_WOOD),
      box(0.86, 0.06, 0.06, 2, 2.55, -1.5, DARK_WOOD),
      box(0.74, 1.5, 0.04, 2, 1.78, -1.48, PAPER),
      painted(
        new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12).rotateX(Math.PI / 2).translate(2, 2.05, -1.44),
        RED,
      ),
      painted(
        new THREE.CylinderGeometry(0.1, 0.1, 0.03, 9).rotateX(Math.PI / 2).translate(2, 2.05, -1.42),
        SOOT,
      ),
      box(0.44, 0.07, 0.03, 2, 1.56, -1.45, SOOT),
      box(0.3, 0.07, 0.03, 2, 1.38, -1.45, SOOT),
      rod(0.06, 0.16, TABLE.x + 0.62, 0.58, TABLE.z - 0.1, BONE, 6),
      heap(1.6, 0.05, 1.1, TABLE.x, TABLE.z - 0.2, 0x4a3440),
    ],
    figures: [{ who: { kind: "enemy", id: "orcSeer" }, x: TABLE.x, z: TABLE.z - 0.95, act: "Cast2" }],
    fires: [{ x: TABLE.x + 0.62, y: 0.74, z: TABLE.z - 0.1, size: 0.14 }],
    glows: [{ x: TABLE.x + 0.4, z: TABLE.z + 0.5, reach: 2.2, color: WARM, strength: 0.42 }],
  },
  twin: {
    water: { x: 0.6, z: -1.3, wide: 4.6, deep: 3.2, color: 0x1f4660, foam: 0x9ad0e0, pond: true },
    things: () => [
      ...Array.from({ length: 13 }, (_, k) => {
        const a = (k / 13) * Math.PI * 2 + 0.3;
        return ball(
          0.16 + (k % 4) * 0.06,
          0.6 + Math.cos(a) * 2.4,
          0.04,
          -1.3 + Math.sin(a) * 1.7,
          DARK_STONE,
          0,
        );
      }),
      ...[
        [2.4, -2.3],
        [2.75, -1.9],
        [2.1, -2.7],
        [-1.5, -2.2],
        [-1.75, -1.8],
      ].flatMap(([x, z], k) => [
        line([x, 0, z], [x + 0.1, 1.1 + (k % 3) * 0.2, z], 0.03, LEAF),
        rod(0.06, 0.24, x + 0.1, 1.05 + (k % 3) * 0.2, z, 0x6a3a20),
        line([x + 0.12, 0, z + 0.1], [x + 0.36, 0.8, z + 0.1], 0.025, DARK_LEAF),
      ]),
      disc(0.34, 1.9, -0.6, 0.05, LEAF, 9),
      disc(0.26, 2.3, -1.1, 0.05, DARK_LEAF, 9),
    ],
    figures: [{ who: "hero", x: 0.45, z: -1, y: -0.32, tint: 0x9fd8ec }],
    glows: [{ x: 0.45, z: -0.9, reach: 1.9, color: 0x7ac8e8, strength: 0.42 }],
  },
  seed: {
    things: () => [
      disc(1.95, 0.9, -1.8, 0.02, 0x4a3626, 14, 0.72),
      ...[0, 1, 2, 3].map((k) =>
        painted(
          new THREE.CylinderGeometry(0.24, 0.24, 2.9 - Math.abs(k - 1.4) * 0.45, 7)
            .rotateZ(Math.PI / 2)
            .scale(1, 0.72, 1)
            .translate(0.9, 0.03, -0.95 - k * 0.56),
          k % 2 ? 0x6a4c34 : 0x5e432e,
        ),
      ),
      ...[-0.1, 0.8, 1.5, 2, 0.3, 1.2].flatMap((x, k) =>
        tuft(x, -1.45 - (k % 3) * 0.56, 0x7fae48, 0.3).map((leaf) => leaf.translate(0, 0.14, 0)),
      ),
      rod(0.07, 1.9, 2.3, 0, -2.9, WOOD),
      line([1.6, 1.35, -2.9], [3, 1.35, -2.9], 0.05, WOOD),
      box(0.6, 0.8, 0.2, 2.3, 1.15, -2.88, 0x7a5a8a),
      ball(0.24, 2.3, 1.82, -2.9, 0xd8b070, 1),
      cone(0.36, 0.4, 2.3, 1.95, -2.9, THATCH, 8),
      line([-1.1, 0, -1.6], [-0.9, 1.35, -1.8], 0.035, WOOD),
      box(0.3, 0.06, 0.16, -0.88, 1.35, -1.76, STEEL),
      heap(0.34, 0.42, 0.3, 1.3, 0.35, 0xb0905c),
      rod(0.1, 0.1, 1.3, 0.36, 0.35, 0x8a6a40, 7),
    ],
    shining: () => [ball(0.09, 0.35, 0.95, -0.2, 0xd8f080, 0)],
    figures: [{ who: PEASANT, x: 0.3, z: -0.55, act: "Work2" }],
    glows: [{ x: 0.3, z: -0.1, reach: 1.6, color: 0xb8e870, strength: 0.42 }],
  },
  flag: {
    things: () => [
      heap(2.7, 0.7, 1.6, 0.6, -1.4, 0x4c463e),
      heap(1.85, 1.15, 1.15, 0.65, -1.6, 0x645c4e),
      heap(1, 1.5, 0.72, 0.6, -1.7, 0x7a705e),
      ...[-0.42, 0.42, 0, -0.22, 0.26].map((x, k) =>
        ball(0.24 - k * 0.02, 0.6 + x, 1.5 + (k > 2 ? 0.18 : 0), -1.5 + (k % 2) * 0.12, 0xa39cac, 0),
      ),
      ball(0.34, -1.1, 0.5, -0.6, DARK_STONE, 0),
      ball(0.26, 2.2, 0.55, -0.7, DARK_STONE, 0),
      rod(0.07, 2.9, 0.6, 1.4, -1.7, DARK_WOOD),
      cone(0.1, 0.24, 0.6, 4.3, -1.7, GOLD),
      ...tuft(-1.2, -0.7, 0x8a8452),
      ...tuft(2.3, -0.6, 0x8a8452),
      ...tuft(1.6, -0.2, 0x8a8452),
      ...tuft(-0.4, -0.2, 0x8a8452),
      line([2.6, 0.05, -0.9], [3.2, 0.1, -1.1], 0.05, BONE),
    ],
    cloth: { x: 0.6, y: 4.15, z: -1.7, wide: 1.9, tall: 1.2, color: 0xb03a30, way: -1 },
  },
  ferry: {
    water: { ...RIVER, z: -2.9, deep: 3.9, color: 0x1e3a4c, foam: 0x7aa0b0 },
    things: () => [
      ...[0, 1, 2, 3, 4, 5].map((k) =>
        board(-0.75, 0.25 - k * 0.34, 0.35, 0.25 - k * 0.34, 0.28, 0.24, k % 2 ? WOOD : 0x8a6238),
      ),
      rod(0.09, 0.8, -0.8, 0, -1.5, DARK_WOOD),
      rod(0.09, 0.8, 0.4, 0, -1.5, DARK_WOOD),
      // The boat: its bottom, its sides and its two ends.
      box(2.7, 0.14, 0.85, 1.9, 0.12, -2.2, DARK_WOOD),
      box(2.9, 0.4, 0.09, 1.9, 0.3, -1.76, WOOD),
      box(2.9, 0.4, 0.09, 1.9, 0.3, -2.64, WOOD),
      painted(new THREE.BoxGeometry(0.75, 0.1, 0.9).rotateZ(0.6).translate(3.55, 0.45, -2.2), WOOD),
      painted(new THREE.BoxGeometry(0.75, 0.1, 0.9).rotateZ(-0.6).translate(0.25, 0.45, -2.2), WOOD),
      line([2.7, 0, -2.9], [2.2, 2.9, -2.1], 0.045, 0x9a7a4a),
      line([0.05, 0.6, -2.2], [0.05, 1.5, -2.2], 0.04, DARK_WOOD),
      cone(0.17, 0.12, 0.05, 1.5, -2.2, IRON, 4),
      ...[-2.4, 3.6, 4.6].map((x, k) => ball(0.25 + k * 0.06, x, 0.08, -0.8, STONE, 0)),
    ],
    figures: [{ who: { kind: "enemy", id: "mourner" }, x: 1.7, z: -2.2, y: 0.18 }],
    fires: [{ x: 0.05, y: 1.16, z: -2.2, size: 0.2 }],
    glows: [{ x: 0.2, z: -1.4, reach: 2.6, color: 0x8ae0c0, strength: 0.42 }],
  },
  inn: {
    things: () => [
      box(4.6, 1.75, 1.7, 0.7, 0.87, -2.9, PLASTER),
      ...[-1.55, -0.4, 1.15, 2.95].map((x) => box(0.13, 1.75, 0.1, x, 0.87, -2.03, DARK_WOOD)),
      box(4.6, 0.13, 0.1, 0.7, 1.7, -2.02, DARK_WOOD),
      painted(new THREE.BoxGeometry(5.2, 0.14, 1.55).rotateX(0.62).translate(0.7, 2.18, -2.25), 0x7a4030),
      painted(new THREE.BoxGeometry(5.2, 0.14, 1.55).rotateX(-0.62).translate(0.7, 2.18, -3.45), 0x683426),
      box(0.4, 1, 0.4, 2.3, 2.9, -3, DARK_STONE),
      box(0.8, 0.14, 0.5, 0.38, 0.05, -1.8, STONE),
      box(0.06, 0.06, 0.7, 1.3, 1.62, -1.75, DARK_WOOD),
      box(0.05, 0.5, 0.5, 1.3, 1.28, -1.65, WOOD),
      ...barrel(-1.1, -1.55, 0.85),
      ...barrel(-1.65, -1.3, 0.7, 0.27),
      ...crate(0.5, 2.3, -1.55),
      box(1.1, 0.08, 0.32, 1.95, 0.42, -0.75, WOOD),
      box(0.08, 0.4, 0.28, 1.5, 0.2, -0.75, DARK_WOOD),
      box(0.08, 0.4, 0.28, 2.4, 0.2, -0.75, DARK_WOOD),
    ],
    shining: () => [
      box(0.66, 1.25, 0.05, 0.38, 0.64, -2.02, 0xffb85a),
      box(0.62, 0.52, 0.05, -0.98, 1.06, -2.02, 0xffd070),
      box(0.62, 0.52, 0.05, 2.05, 1.06, -2.02, 0xffd070),
    ],
    figures: [{ who: PEASANT, x: 0.4, z: -1.2, act: "Victory" }],
    glows: [{ x: 0.4, z: -0.9, reach: 3.4, color: 0xffb050, strength: 0.62 }],
    smoke: [{ x: 2.3, y: 3.4, z: -3, size: 0.4, high: 2, colors: [0x5a5668, 0x4a465a] }],
  },
  star: {
    things: () => [
      disc(1.55, 0.5, -1.2, 0.02, 0x1a1420, 18, 0.8),
      ...Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * Math.PI * 2;
        const r = 1.7 + (k % 3) * 0.12;
        return ball(
          0.24 + (k % 4) * 0.08,
          0.5 + Math.cos(a) * r,
          0.08,
          -1.2 + Math.sin(a) * r * 0.8,
          SOIL,
          0,
        );
      }),
      painted(
        new THREE.IcosahedronGeometry(0.78, 0).scale(1.1, 0.9, 1).rotateY(0.5).translate(0.5, 0.42, -1.2),
        0x3a3350,
      ),
      ...[
        [2.5, 0.2],
        [-1.5, -2.2],
        [2.2, -2.6],
        [-0.9, 0.5],
      ].map(([x, z], k) => ball(0.12 + (k % 2) * 0.06, x, 0.08, z, 0x3a3350, 0)),
    ],
    shining: () => [
      painted(new THREE.BoxGeometry(0.5, 0.06, 0.05).rotateZ(0.5).translate(0.4, 0.68, -0.58), 0x8af0ff),
      painted(new THREE.BoxGeometry(0.42, 0.06, 0.05).rotateZ(-0.7).translate(0.78, 0.52, -0.55), 0x8af0ff),
      painted(new THREE.BoxGeometry(0.3, 0.06, 0.05).rotateZ(1.2).translate(0.2, 0.42, -0.56), 0x5ac8f0),
      painted(new THREE.BoxGeometry(0.5, 0.05, 0.07).rotateY(0.6).translate(0.5, 1.02, -1), 0xc8fbff),
    ],
    glows: [{ x: 0.5, z: -0.9, reach: 2.7, color: 0x5ac8f0, strength: 0.62 }],
    smoke: [{ x: 0.5, y: 0.8, z: -1.3, size: 0.2, high: 2.4, colors: [0x8a88a8, 0x6a6886, 0x9adcf0] }],
  },
  lantern: {
    things: () => [
      rod(0.09, 2, 1.7, 0, -1.6, DARK_WOOD),
      painted(new THREE.BoxGeometry(1.15, 0.32, 0.08).rotateY(0.2).translate(2.1, 1.68, -1.52), WOOD),
      painted(new THREE.BoxGeometry(1, 0.3, 0.08).rotateY(-0.3).translate(1.3, 1.26, -1.5), 0x8a6238),
      line([0.72, 0, -0.42], [0.72, 1.35, -0.5], 0.035, WOOD),
      line([0.72, 1.33, -0.5], [0.98, 1.3, -0.45], 0.03, WOOD),
      box(0.24, 0.04, 0.24, 0.98, 0.86, -0.45, IRON),
      cone(0.19, 0.13, 0.98, 1.14, -0.45, IRON, 4),
      ...[-2.1, -1.2, 2.9].map((x, k) => ball(0.2 + k * 0.05, x, 0.08, -1.9 + k * 0.5, STONE, 0)),
      ...tuft(2.3, -0.7),
      ...tuft(-0.9, -1.4),
    ],
    figures: [{ who: { kind: "enemy", id: "lightbearer" }, x: 0.3, z: -0.6, size: 0.62 }],
    shining: () => [
      box(0.2, 0.22, 0.2, 0.98, 1, -0.45, 0xffd870),
      box(0.1, 0.12, 0.22, 0.98, 1, -0.45, 0xfff6d0),
    ],
    glows: [{ x: 0.8, z: -0.3, reach: 3, color: 0xffc060, strength: 0.66 }],
  },
  forge: {
    things: () => [
      box(1.9, 1.35, 1.2, 1.3, 0.67, -2.5, STONE),
      box(1.5, 0.5, 1, 1.3, 1.6, -2.5, DARK_STONE),
      box(0.6, 1.3, 0.6, 1.3, 2.4, -2.6, DARK_STONE),
      box(1, 0.75, 0.1, 1.3, 0.5, -1.88, SOOT),
      box(1.9, 0.12, 0.3, 1.3, 0.92, -1.82, DARK_STONE),
      rod(0.34, 0.45, 0.25, 0, -0.75, WOOD, 8),
      box(0.3, 0.2, 0.26, 0.25, 0.55, -0.75, IRON),
      box(0.8, 0.18, 0.34, 0.25, 0.72, -0.75, STEEL),
      cone(0.13, 0.34, 0.25, 0.62, -0.75, STEEL, 5).translate(0.42, 0, 0),
      box(1.5, 0.08, 0.12, -1.4, 1.1, -2.6, WOOD),
      rod(0.06, 1.15, -2.1, 0, -2.6, DARK_WOOD),
      rod(0.06, 1.15, -0.7, 0, -2.6, DARK_WOOD),
      ...sword(-1.8, -2.45, 0.05, SOOT),
      ...sword(-1.15, -2.45, -0.05, SOOT),
      ...[
        [2.4, -0.6, 0.2],
        [2.75, -0.35, 0.9],
        [2.2, -0.2, 1.6],
        [2.6, -0.8, 2.2],
      ].map(([x, z, yaw], k) =>
        painted(
          new THREE.BoxGeometry(0.62, 0.09, 0.16)
            .rotateZ(0.2)
            .rotateY(yaw)
            .translate(x, 0.1 + k * 0.05, z),
          k % 2 ? IRON : STEEL,
        ),
      ),
      rod(0.2, 0.34, -0.55, 0, -0.35, WOOD, 8),
      disc(0.17, -0.55, -0.35, 0.33, 0x2a5a70, 8),
    ],
    shining: () => [box(0.5, 0.07, 0.1, 0.25, 0.84, -0.75, 0xffa040)],
    figures: [
      {
        who: SOLDIER("engineer"),
        x: 0.45,
        z: -1.35,
        toward: { x: 0.25, z: -0.75 },
        act: "Repair",
        busy: true,
      },
    ],
    fires: [{ x: 1.3, y: 0.16, z: -1.78, size: 0.75 }],
    glows: [{ x: 1.1, z: -1.2, reach: 3, color: 0xff7a2a, strength: 0.6 }],
    smoke: [{ x: 1.3, y: 3.1, z: -2.6, size: 0.4, high: 2, colors: [0x5a5668, 0x4a465a] }],
  },
  statues: {
    things: () => [
      ...[-1.9, 0.1, 2.1].flatMap((x, k) => {
        const z = k === 1 ? -2.1 : -1.7;
        return [box(1.1, 0.36, 1, x, 0.18, z, STONE), box(1.26, 0.14, 1.14, x, 0.07, z, DARK_STONE)];
      }),
      rod(0.3, 1.5, 3.6, 0, -2.7, DARK_STONE, 8),
      rod(0.3, 0.8, -3.5, 0, -2.6, DARK_STONE, 8),
      painted(
        new THREE.CylinderGeometry(0.28, 0.28, 1.3, 8).rotateZ(Math.PI / 2).translate(3.3, 0.26, -0.6),
        STONE,
      ),
      ...tuft(1.1, -1.2),
      ...tuft(-0.9, -1.5),
      ...tuft(3, -1.7),
    ],
    figures: [
      {
        who: { kind: "enemy", id: "gateWarden" },
        x: -1.9,
        z: -1.7,
        y: 0.36,
        stone: 0x9a96a6,
        pose: ["Idle1", 0.2],
      },
      {
        who: { kind: "enemy", id: "sunPriestess" },
        x: 0.1,
        z: -2.1,
        y: 0.36,
        stone: 0xa8a296,
        pose: ["Cast1", 0.45],
      },
      {
        who: { kind: "enemy", id: "deathKnight" },
        x: 2.1,
        z: -1.7,
        y: 0.36,
        stone: 0x8a90a0,
        pose: ["DefendLoop", 0.5],
      },
    ],
    glows: [{ x: 0.1, z: -1.2, reach: 3.4, color: 0x8a9ae0, strength: 0.36 }],
  },
  courier: {
    things: () => [
      box(0.62, 0.04, 0.42, 1.05, 0.12, 0.05, PAPER),
      painted(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 9).translate(1.05, 0.16, 0.08), RED),
      box(0.4, 0.03, 0.28, 1.75, 0.04, -0.6, PAPER),
      painted(new THREE.BoxGeometry(0.4, 0.03, 0.28).rotateY(0.7).translate(1.95, 0.05, -0.15), PAPER),
      painted(new THREE.BoxGeometry(0.5, 0.3, 0.3).rotateY(0.3).translate(1.35, 0.15, -0.85), 0x7a4a2c),
      ...[
        [-0.7, -1.3, 0.2],
        [1.9, -1.6, -0.15],
        [0.9, -1.9, 0.1],
      ].flatMap(([x, z, lean]) => [
        line([x, 0, z], [x + lean, 0.8, z - 0.1], 0.03, WOOD),
        box(0.14, 0.2, 0.03, x + lean, 0.78, z - 0.1, BONE),
      ]),
      box(7, 0.03, 0.16, 0.4, 0.012, -1.15, SOIL),
      box(7, 0.03, 0.16, 0.4, 0.012, 0.65, SOIL),
      ...bush(-1.6, -2.3, 0.5),
      ...bush(2.6, -2.4, 0.6),
    ],
    figures: [{ who: SOLDIER("archer"), x: 0.2, z: -0.5, toward: { x: -1, z: 0.4 }, pose: ["Death1", 0.99] }],
    glows: [{ x: 1.05, z: 0.1, reach: 1.3, color: 0xffe0a0, strength: 0.4 }],
  },
  shrine: {
    things: () => [
      box(3.6, 0.22, 2.2, 0.5, 0.11, -2.4, STONE),
      box(3.9, 0.1, 2.5, 0.5, 0.05, -2.4, DARK_STONE),
      ...[-0.95, 1.95].flatMap((x) => [
        rod(0.14, 2.3, x, 0.2, -1.65, RED, 8),
        rod(0.14, 2.3, x, 0.2, -3.2, 0x7a2820, 8),
      ]),
      // (Of its roof only the back is left, and some of the rafters.)
      painted(new THREE.BoxGeometry(4.3, 0.14, 1.1).rotateX(-0.5).translate(0.5, 2.62, -3.35), 0x2f5a4c),
      ...[-0.95, 1.95].map((x) => line([x, 2.45, -1.65], [x, 2.9, -2.9], 0.07, DARK_WOOD)),
      line([-0.95, 2.45, -1.65], [0.3, 2.42, -1.65], 0.08, DARK_WOOD),
      box(4.4, 0.14, 0.2, 0.5, 2.9, -2.86, GOLD),
      // (One corner of it has come down.)
      painted(
        new THREE.BoxGeometry(0.9, 0.12, 0.5).rotateZ(0.4).rotateY(0.6).translate(2.7, 0.2, -0.9),
        0x2f5a4c,
      ),
      // The hand it lacks, in the grass.
      ...put(
        [
          box(0.3, 0.13, 0.32, 0, 0.1, 0, 0xb8a878),
          ...[-0.11, -0.04, 0.04, 0.11].map((x) => box(0.06, 0.1, 0.24, x, 0.1, 0.26, 0xb8a878)),
        ],
        -1.75,
        -1.35,
        0.9,
      ),
      box(0.95, 0.42, 0.85, 0.5, 0.42, -2.5, DARK_STONE),
      box(1.5, 0.09, 0.62, 0.5, 0.62, -0.95, WOOD),
      box(0.1, 0.6, 0.5, -0.12, 0.3, -0.95, DARK_WOOD),
      box(0.1, 0.6, 0.5, 1.12, 0.3, -0.95, DARK_WOOD),
      rod(0.19, 0.15, 0.5, 0.66, -0.9, 0xc8d8e8, 9),
      ball(0.15, 0.5, 0.82, -0.9, 0xfff8e8, 1),
      rod(0.05, 0.24, -0.02, 0.66, -0.95, RED, 6),
      rod(0.05, 0.24, 1.02, 0.66, -0.95, RED, 6),
      ...tuft(-1.4, -1.2),
      ...tuft(2.2, -0.3),
    ],
    figures: [
      {
        who: { kind: "enemy", id: "archangel" },
        x: 0.5,
        z: -2.5,
        y: 0.62,
        size: 0.92,
        stone: 0xb8a878,
        pose: ["Idle1", 0.3],
      },
    ],
    fires: [
      { x: -0.02, y: 0.88, z: -0.95, size: 0.12 },
      { x: 1.02, y: 0.88, z: -0.95, size: 0.12 },
    ],
    glows: [{ x: 0.5, z: -0.6, reach: 2.6, color: 0xffb050, strength: 0.5 }],
    smoke: [{ x: 0.5, y: 0.95, z: -0.9, size: 0.13, high: 0.9, colors: [0xf0f0f8, 0xd8d8e8] }],
  },
};
