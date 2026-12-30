import * as THREE from "three";
import {
  ball,
  box,
  cone,
  crate,
  DARK_WOOD,
  GOLD,
  painted,
  paintedBy,
  PAPER,
  put,
  rod,
  WOOD,
  type Parts,
} from "../camp/solids";
import { firelight } from "../camp/fires";
import { own, shining, standing } from "./kit";

/** The inside of the den's tent (m): how far it goes to either side, and where its back wall hangs. */
export const ROOM = { left: -16.5, right: 27, back: -3.6, front: 4.6, high: 6.2 } as const;

const PLUM = 0x4a2040;
const WINE = 0x7a2438;
const BRASS = 0xc89a40;
const GLASS = [0x58c840, 0x9a56d8, 0x3a8ad0, 0xe07030];
const LANTERN = 0xffa848;

/** Boards from wall to wall, no two quite alike. */
function floor(): Parts {
  const parts: Parts = [];
  const { left, right, back, front } = ROOM;
  const deep = 0.62;
  let row = 0;
  for (let z = back; z < front; z += deep, row++) {
    const long = 3.4;
    for (let x = left - own(row) * long; x < right; x += long) {
      const shade = own(row, Math.round(x * 3));
      parts.push(
        box(
          long - 0.05,
          0.08,
          deep - 0.05,
          x + long / 2,
          -0.04,
          z,
          shade > 0.66 ? 0x5c3c26 : shade > 0.33 ? 0x523420 : 0x4a2e1c,
        ),
      );
    }
  }
  parts.push(
    box(right - left + 4, 0.05, front - back + 1, (left + right) / 2, -0.09, (front + back) / 2, 0x24140e),
  );
  return parts;
}

/** The back wall: cloth in stripes, hanging in folds, with a scalloped hem of gold above. */
function hangings(): Parts {
  const parts: Parts = [];
  const { left, right, back, high } = ROOM;
  const wide = 0.75;
  let k = 0;
  for (let x = left; x < right; x += wide, k++) {
    const color = k % 2 ? PLUM : WINE;
    parts.push(
      painted(
        new THREE.CylinderGeometry(wide * 0.56, wide * 0.56, high, 6, 1, true, -Math.PI / 2, Math.PI)
          .scale(1, 1, 0.45)
          .translate(x + wide / 2, high / 2, back),
        color,
      ),
      painted(
        new THREE.CylinderGeometry(wide * 0.5, wide * 0.5, 0.1, 10, 1, false, -Math.PI / 2, Math.PI)
          .rotateX(Math.PI / 2)
          .translate(x + wide / 2, high - 0.5, back + 0.5),
        k % 2 ? GOLD : BRASS,
      ),
    );
  }
  parts.push(
    box(right - left, 0.6, 0.14, (left + right) / 2, high - 0.2, back + 0.45, BRASS),
    box(right - left, 0.16, 0.2, (left + right) / 2, 0.08, back + 0.3, DARK_WOOD),
  );
  return parts;
}

const barrel = (x: number, z: number, size = 1): Parts => [
  painted(
    new THREE.CylinderGeometry(0.42 * size, 0.42 * size, 1.05 * size, 10).translate(x, 0.52 * size, z),
    WOOD,
  ),
  ...[0.2, 0.52, 0.86].map((y) =>
    painted(
      new THREE.CylinderGeometry(0.45 * size, 0.45 * size, 0.08 * size, 10).translate(x, y * size, z),
      0x565c6a,
    ),
  ),
];

/** A bottle of something that is not to be drunk. */
const bottle = (x: number, y: number, z: number, color: number): Parts => [
  painted(new THREE.CylinderGeometry(0.1, 0.12, 0.24, 7).translate(x, y + 0.12, z), color),
  painted(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 6).translate(x, y + 0.3, z), color),
  painted(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6).translate(x, y + 0.39, z), PAPER),
];

/** Shelves of his bottles, a skull and a book between them. */
function shelf(): Parts {
  const parts: Parts = [
    box(0.12, 2.5, 0.42, -1, 1.25, 0, DARK_WOOD),
    box(0.12, 2.5, 0.42, 1, 1.25, 0, DARK_WOOD),
  ];
  for (const y of [0.55, 1.35, 2.15]) parts.push(box(2.1, 0.09, 0.46, 0, y, 0, WOOD));
  [-0.7, -0.35, 0.05, 0.6].forEach((x, k) => parts.push(...bottle(x, 0.6, 0.05, GLASS[k % 4])));
  [-0.72, 0.3, 0.68].forEach((x, k) => parts.push(...bottle(x, 1.4, 0.05, GLASS[(k + 2) % 4])));
  parts.push(ball(0.19, -0.2, 1.6, 0.05, PAPER), box(0.2, 0.1, 0.16, -0.2, 1.45, 0.12, PAPER));
  parts.push(
    ...[0, 1, 2].map((k) =>
      box(0.12, 0.36, 0.28, -0.5 + k * 0.15, 2.38, 0, [0x8a3a34, 0x3a5a86, 0x4a7244][k]),
    ),
  );
  parts.push(...bottle(0.4, 2.2, 0.05, GLASS[0]));
  return parts;
}

/** A rug in rings of colour, with tassels all round. */
const rug = (x: number, z: number, r: number): Parts =>
  [
    [r, BRASS],
    [r * 0.94, WINE],
    [r * 0.72, GOLD],
    [r * 0.68, PLUM],
  ].map(([size, color], k) =>
    painted(new THREE.CylinderGeometry(size, size, 0.02, 24).translate(x, 0.012 + k * 0.006, z), color),
  );

/** The lanterns that hang in the tent: where, and how low. */
export const LANTERNS: readonly { x: number; y: number; z: number }[] = [
  { x: -3.1, y: 3.5, z: -1.5 },
  { x: 3.1, y: 3.8, z: -1.7 },
  { x: 7.1, y: 4.3, z: -0.6 },
  { x: -6.4, y: 3.9, z: -1.2 },
  { x: -14.4, y: 4.1, z: -1.3 },
  { x: 16.9, y: 4.2, z: -1 },
  { x: 24.4, y: 4, z: -1.2 },
];

const lantern = ({ x, y, z }: { x: number; y: number; z: number }): Parts => [
  box(0.05, ROOM.high - y, 0.05, x, (ROOM.high + y) / 2, z, DARK_WOOD),
  cone(0.34, 0.24, x, y + 0.24, z, BRASS, 6),
  painted(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 6).translate(x, y - 0.27, z), BRASS),
];

/**
 * The tent all of the den but the races is in: boards, hangings, what he has standing about, and the light of
 * his lanterns.
 */
export class Room {
  readonly group = new THREE.Group();
  private readonly glows: THREE.Mesh[] = [];

  constructor() {
    const still = standing([
      ...floor(),
      ...hangings(),
      ...rug(0, 0.1, 3.3),
      ...rug(10, 0.9, 2.6),
      ...rug(-11, 0.9, 3.1),
      ...rug(20.6, 0.7, 3.4),
      ...put(shelf(), -5.6, -2.7, 0.12),
      ...barrel(-4.1, -2.5),
      ...barrel(4.3, -2.4),
      ...barrel(5.2, -2.7, 0.9),
      ...crate(0.9, 4.75, -1.4),
      ...crate(0.6, 4.7, -1.45, 0.78),
      ...crate(0.8, 13.6, -1.6),
      ...barrel(12.9, -2.6),
      ...barrel(-14.9, -2.5),
      ...barrel(25, -2.5),
      ...barrel(16.4, -2.6, 0.9),
      ...crate(0.8, -14.2, -2.2),
      ...bottle(4.35, 1.3, -1.35, GLASS[1]),
      ...bottle(-4.1, 1.05, -2.4, GLASS[0]),
      ...LANTERNS.flatMap(lantern),
      // What holds the tent up.
      ...[-15.6, -7.6, 5.9, 15.4, 25.8].flatMap((x) => [
        rod(0.16, ROOM.high, x, 0, -2.9, WOOD),
        painted(
          new THREE.TorusGeometry(0.2, 0.05, 5, 10).rotateX(Math.PI / 2).translate(x, 1.7, -2.9),
          BRASS,
        ),
      ]),
    ]);
    const lights = shining(
      LANTERNS.map(({ x, y, z }) =>
        paintedBy(new THREE.CylinderGeometry(0.27, 0.22, 0.46, 6).translate(x, y, z), (m) =>
          m.y > y ? 0xffd890 : LANTERN,
        ),
      ),
    );
    this.group.add(still, lights);
    for (const { x, z } of LANTERNS) {
      const glow = firelight(x, z + 0.9, 3.4, LANTERN, 0.34);
      this.glows.push(glow);
      this.group.add(glow);
    }
  }

  update(now: number): void {
    this.glows.forEach((glow, k) => {
      (glow.material as THREE.MeshBasicMaterial).opacity =
        0.32 + 0.04 * Math.sin(now * (2.1 + k * 0.4) + k * 2);
    });
  }
}
