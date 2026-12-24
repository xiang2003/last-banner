import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAMP, CLUTTER, SPOTS } from "../../content/campGround";
import type { CampGrowth } from "../../game/camp/growth";

/** Something built of simple solids, each in one colour; drawn as one mesh with all the others. */
type Parts = THREE.BufferGeometry[];

const WOOD = 0x7a5432;
const DARK_WOOD = 0x553820;
const ROPE = 0xb89a62;
const STEEL = 0xaab6c8;
const IRON = 0x565c6a;
const STONE = 0x7c7684;
const SOOT = 0x322c34;
const EMBER = 0xff8a30;
const BRASS = 0xc89a40;
const GOLD = 0xffce50;
const PAPER = 0xe8d8b0;
const LEATHER = 0x8a4a34;

/** Each tent has its own cloth: two colours in turn round its roof. */
const TENTS: readonly { x: number; z: number; cloth: readonly [number, number] }[] = [
  { x: -10.3, z: -4.9, cloth: [0xa89468, 0x8a7850] },
  { x: -10.9, z: -0.9, cloth: [0x9c4a3c, 0xb8a888] },
  { x: 7.4, z: 8.4, cloth: [0x4a6a90, 0xaeb6c0] },
  { x: -8.4, z: 8, cloth: [0x6e8244, 0xb0a880] },
  { x: -7.6, z: -8.4, cloth: [0x7c5a92, 0xb4a8b8] },
  { x: 8.2, z: -8.2, cloth: [0xb07c34, 0xc8b890] },
];

/** Where the wall of logs runs (half its width and depth, m), and how wide the gate in it is. */
export const WALL = { x: 13.6, z: 11.9, gate: 1.9 } as const;
export const GATE = { x: 0, z: -11.2, wide: 1.75, tall: 3.3 } as const;

/** `geometry` in one colour. */
function painted(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  return paintedBy(geometry, () => color);
}

/** …or each of its faces in the colour `pick` gives for the face's middle. */
function paintedBy(
  geometry: THREE.BufferGeometry,
  pick: (middle: THREE.Vector3) => number,
): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = g.attributes;
  const colors = new Float32Array(position.count * 3);
  const middle = new THREE.Vector3();
  const color = new THREE.Color();
  for (let v = 0; v < position.count; v += 3) {
    middle.set(0, 0, 0);
    for (let k = v; k < v + 3; k++) {
      middle.x += position.getX(k) / 3;
      middle.y += position.getY(k) / 3;
      middle.z += position.getZ(k) / 3;
    }
    color.setHex(pick(middle));
    for (let k = v; k < v + 3; k++) color.toArray(colors, k * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
  painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** An upright rod with its foot at (x, y, z). */
const rod = (r: number, h: number, x: number, y: number, z: number, color: number, sides = 6) =>
  painted(new THREE.CylinderGeometry(r * 0.85, r, h, sides).translate(x, y + h / 2, z), color);

/** Turn a thing and put it in its place. */
function put(parts: Parts, x: number, z: number, yaw = 0): Parts {
  for (const part of parts) part.rotateY(yaw).translate(x, 0, z);
  return parts;
}

function tent([a, b]: readonly [number, number]): Parts {
  const sides = 10;
  const inTurn = ({ x, z }: THREE.Vector3) =>
    Math.floor(((Math.atan2(x, z) / Math.PI + 1) / 2) * sides) % 2 === 0 ? a : b;
  return [
    paintedBy(new THREE.CylinderGeometry(1.5, 1.6, 0.8, sides, 1, true).translate(0, 0.4, 0), inTurn),
    paintedBy(new THREE.ConeGeometry(1.8, 1.5, sides, 1, true).translate(0, 1.55, 0), inTurn),
    // The way in, and the flap turned back.
    box(0.72, 1.02, 0.1, 0, 0.5, 1.52, 0x1a141c),
    painted(new THREE.BoxGeometry(0.36, 0.98, 0.07).rotateY(-0.7).translate(0.52, 0.49, 1.62), a),
    rod(0.05, 0.75, 0, 2.2, 0, WOOD),
    painted(new THREE.SphereGeometry(0.1, 6, 4).translate(0, 2.98, 0), BRASS),
  ];
}

/** A sword on its point, a spear, an axe, a shield: what hangs on the rack, in the order it fills. */
function arm(k: number): Parts {
  if (k % 3 === 2)
    return [
      painted(
        new THREE.CylinderGeometry(0.34, 0.34, 0.08, 10).rotateX(Math.PI / 2),
        k < 3 ? 0x3e64b0 : LEATHER,
      ),
      painted(new THREE.TorusGeometry(0.34, 0.04, 4, 10), STEEL),
      painted(new THREE.SphereGeometry(0.1, 6, 4).translate(0, 0, 0.06), BRASS),
    ].map((part) => part.translate(0, 0.95, 0.1));
  if (k % 3 === 1)
    return [
      rod(0.04, 1.9, 0, 0, 0, WOOD),
      painted(new THREE.ConeGeometry(0.09, 0.36, 5).translate(0, 2.05, 0), STEEL),
      ...(k > 3 ? [box(0.34, 0.3, 0.05, 0.16, 1.68, 0, STEEL)] : []),
    ];
  return [
    box(0.11, 1.05, 0.04, 0, 0.62, 0, STEEL),
    box(0.38, 0.08, 0.09, 0, 1.18, 0, BRASS),
    box(0.07, 0.26, 0.07, 0, 1.34, 0, LEATHER),
  ];
}

/** The armory's rack with `filled` arms on it, and crates that come with them. */
function rack(filled: number): Parts {
  const parts = [
    rod(0.08, 1.75, -1.35, 0, 0, DARK_WOOD),
    rod(0.08, 1.75, 1.35, 0, 0, DARK_WOOD),
    box(2.9, 0.1, 0.1, 0, 1.5, 0, WOOD),
    box(2.9, 0.1, 0.1, 0, 0.55, 0, WOOD),
  ];
  for (let k = 0; k < filled; k++)
    parts.push(...arm(k).map((part) => part.rotateX(-0.12).translate(-1.12 + k * 0.45, 0, 0.16)));
  if (filled > 2) parts.push(...crate(0.62, -2, 0.2));
  if (filled > 4) parts.push(...crate(0.5, -1.95, 0.1, 0.62), ...crate(0.55, 1.95, 0.1));
  return parts;
}

function crate(size: number, x: number, z: number, y = 0): Parts {
  const h = size * 0.86;
  return [
    box(size, h, size, x, y + h / 2, z, WOOD),
    box(size * 1.04, h * 0.14, size * 1.04, x, y + h * 0.12, z, DARK_WOOD),
    box(size * 1.04, h * 0.14, size * 1.04, x, y + h * 0.88, z, DARK_WOOD),
  ];
}

function anvil(): Parts {
  return [
    painted(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 8).translate(0, 0.25, 0), DARK_WOOD),
    box(0.3, 0.12, 0.24, 0, 0.55, 0, IRON),
    box(0.7, 0.18, 0.3, 0, 0.7, 0, IRON),
    painted(new THREE.ConeGeometry(0.13, 0.34, 6).rotateZ(Math.PI / 2).translate(-0.5, 0.71, 0), IRON),
    // The piece he is working on.
    box(0.34, 0.05, 0.1, 0.06, 0.81, 0.02, EMBER),
  ];
}

/** The craftsman's workshop: a hearth first, then a chimney, a trough, swords on the wall, and a roof. */
function forge(level: number): Parts {
  const parts = [
    box(1.7, 0.85, 1.1, 0, 0.42, 0, STONE),
    box(1.9, 0.14, 1.3, 0, 0.9, 0, SOOT),
    box(0.8, 0.44, 0.08, 0.1, 0.5, 0.54, SOOT),
    box(0.62, 0.26, 0.06, 0.1, 0.44, 0.58, EMBER),
    box(1.1, 0.08, 0.6, 0, 0.98, 0, EMBER),
  ];
  if (level >= 2)
    parts.push(
      box(1.5, 0.6, 0.9, 0, 1.75, -0.1, STONE),
      box(0.14, 0.6, 0.14, -0.66, 1.2, 0.26, STONE),
      box(0.14, 0.6, 0.14, 0.66, 1.2, 0.26, STONE),
      box(0.7, 1.5, 0.6, 0, 2.7, -0.15, STONE),
      box(0.86, 0.16, 0.76, 0, 3.4, -0.15, SOOT),
    );
  if (level >= 3)
    parts.push(
      box(1.1, 0.42, 0.55, 1.6, 0.21, 0.5, DARK_WOOD),
      box(0.94, 0.06, 0.4, 1.6, 0.41, 0.5, 0x3a6a94),
      ...crate(0.6, -1.55, 0.15),
    );
  if (level >= 4)
    parts.push(
      rod(0.07, 2, 1.25, 0, -0.55, DARK_WOOD),
      rod(0.07, 2, 2.65, 0, -0.55, DARK_WOOD),
      box(1.6, 0.1, 0.1, 1.95, 1.75, -0.55, WOOD),
      ...[0, 1, 2].flatMap((k) =>
        arm(0).map((p) => p.scale(1, 0.95, 1).translate(1.5 + k * 0.45, 0.3, -0.45)),
      ),
    );
  if (level >= 5)
    parts.push(
      rod(0.09, 2.7, -1.35, 0, 0.85, WOOD),
      rod(0.09, 2.7, 1.35, 0, 0.85, WOOD),
      ...[-1, 1].map((side) =>
        painted(
          new THREE.BoxGeometry(3.1, 0.1, 1.5).rotateX(side * 0.42).translate(0, 2.85, -0.05 + side * 0.68),
          LEATHER,
        ),
      ),
      painted(new THREE.SphereGeometry(0.16, 6, 4).translate(-1.35, 2.8, 0.85), GOLD),
      painted(new THREE.SphereGeometry(0.16, 6, 4).translate(1.35, 2.8, 0.85), GOLD),
    );
  return parts;
}

/** Steps with a cup for every sixth of the achievements. */
function trophies(cups: number): Parts {
  const parts = [
    box(2.3, 0.3, 1, 0, 0.15, 0.15, STONE),
    box(1.7, 0.32, 0.7, 0, 0.46, 0, STONE),
    box(0.8, 0.34, 0.5, 0, 0.78, -0.05, STONE),
  ];
  const places: readonly (readonly [number, number, number, number])[] = [
    [0, 0.95, -0.05, 1.5],
    [-0.62, 0.62, 0, 1.1],
    [0.62, 0.62, 0, 1.1],
    [-0.95, 0.3, 0.3, 0.9],
    [0.95, 0.3, 0.3, 0.9],
    [0, 0.3, 0.52, 0.9],
  ];
  for (const [x, y, z, size] of places.slice(0, cups)) {
    const cup = [
      painted(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 8).translate(0, 0.035, 0), 0x8a6420),
      painted(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6).translate(0, 0.14, 0), GOLD),
      painted(new THREE.CylinderGeometry(0.16, 0.07, 0.24, 8).translate(0, 0.32, 0), GOLD),
      painted(new THREE.TorusGeometry(0.17, 0.025, 4, 8).translate(0, 0.34, 0), BRASS),
    ];
    parts.push(...cup.map((part) => part.scale(size, size, size).translate(x, y, z)));
  }
  return parts;
}

/** The scholar's desk with an open book on it, and those he has written. */
function desk(): Parts {
  return [
    box(0.9, 0.1, 0.6, 0, 0.86, 0, WOOD),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.09, 0.84, 0.09, x * 0.36, 0.42, z * 0.2, DARK_WOOD))),
    painted(new THREE.BoxGeometry(0.3, 0.05, 0.4).rotateZ(0.14).translate(-0.15, 0.95, 0.02), PAPER),
    painted(new THREE.BoxGeometry(0.3, 0.05, 0.4).rotateZ(-0.14).translate(0.15, 0.95, 0.02), PAPER),
  ];
}

const BINDINGS = [0x8a3a34, 0x3a5a86, 0x4a7244, 0x7a4a86, 0xa07830, 0x3e7a7a];
const pile = (books: number): Parts =>
  BINDINGS.slice(0, books).flatMap((color, k) => [
    box(0.56 - (k % 2) * 0.08, 0.14, 0.42, (k % 3) * 0.05, 0.08 + k * 0.16, 0, color),
    box(0.5 - (k % 2) * 0.08, 0.1, 0.04, (k % 3) * 0.05, 0.08 + k * 0.16, 0.21, PAPER),
  ]);

/** 懸賞榜: three papers under a little roof. */
function board(): Parts {
  return [
    rod(0.09, 2, -1.05, 0, 0, DARK_WOOD),
    rod(0.09, 2, 1.05, 0, 0, DARK_WOOD),
    box(2, 1.15, 0.1, 0, 1.25, 0, WOOD),
    ...[-1, 1].map((side) =>
      painted(
        new THREE.BoxGeometry(2.6, 0.08, 0.42).rotateX(side * 0.5).translate(0, 2.06, side * 0.17),
        LEATHER,
      ),
    ),
    ...[-0.62, 0, 0.62].flatMap((x, k) => [
      box(0.48, 0.66, 0.03, x, 1.22 + (k % 2) * 0.06, 0.07, PAPER),
      box(0.26, 0.24, 0.02, x, 1.32 + (k % 2) * 0.06, 0.09, 0x6a4a34),
      box(0.3, 0.05, 0.02, x, 1.04 + (k % 2) * 0.06, 0.09, 0xb0532e),
    ]),
  ];
}

/** The drummer's chest: whoever is hired is paid out of it. */
function chest(): Parts {
  return [
    box(0.9, 0.42, 0.56, 0, 0.21, 0, WOOD),
    painted(
      new THREE.CylinderGeometry(0.28, 0.28, 0.9, 8, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(-0.9)
        .translate(0, 0.46, -0.16),
      DARK_WOOD,
    ),
    box(0.76, 0.08, 0.4, 0, 0.42, 0.02, GOLD),
    box(0.16, 0.2, 0.05, 0, 0.3, 0.29, BRASS),
  ];
}

/** The rails of the pen, open toward the woods. */
function pen(): Parts {
  const parts: Parts = [];
  const posts = [-3.4, -1.7, 0, 1.7, 3.4].map((z) => ({ x: 8.7 - Math.abs(z) * 0.14, z: z + 0.2 }));
  for (const { x, z } of posts) parts.push(rod(0.1, 1.15, x, 0, z, DARK_WOOD));
  for (let k = 1; k < posts.length; k++) {
    const [a, b] = [posts[k - 1], posts[k]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    for (const y of [0.5, 0.92])
      parts.push(
        painted(
          new THREE.BoxGeometry(0.08, 0.12, long)
            .rotateY(Math.atan2(b.x - a.x, b.z - a.z))
            .translate((a.x + b.x) / 2, y, (a.z + b.z) / 2),
          WOOD,
        ),
      );
  }
  // Hay, and what they drink from.
  parts.push(
    painted(
      new THREE.CylinderGeometry(0.5, 0.5, 0.8, 9).rotateX(Math.PI / 2).translate(9.5, 0.5, 4.6),
      0xc8a448,
    ),
    painted(
      new THREE.CylinderGeometry(0.5, 0.5, 0.8, 9).rotateX(Math.PI / 2).translate(10.6, 0.5, 4.5),
      0xb8943c,
    ),
    box(0.6, 0.45, 1.7, 9.5, 0.22, -3.6, DARK_WOOD),
    box(0.44, 0.06, 1.5, 9.5, 0.44, -3.6, 0x3a6a94),
  );
  return parts;
}

/** Two great posts and a beam with a skull on it. */
function gate(): Parts {
  const { wide, tall } = GATE;
  return [
    rod(0.24, tall, -wide, 0, 0, WOOD, 7),
    rod(0.24, tall, wide, 0, 0, WOOD, 7),
    painted(new THREE.ConeGeometry(0.22, 0.5, 7).translate(-wide, tall + 0.2, 0), DARK_WOOD),
    painted(new THREE.ConeGeometry(0.22, 0.5, 7).translate(wide, tall + 0.2, 0), DARK_WOOD),
    box(wide * 2 + 0.9, 0.24, 0.24, 0, tall - 0.42, 0, DARK_WOOD),
    box(0.1, 0.42, 0.3, -wide, tall - 0.42, 0, ROPE),
    box(0.1, 0.42, 0.3, wide, tall - 0.42, 0, ROPE),
    painted(new THREE.SphereGeometry(0.26, 7, 5).translate(0, tall - 0.4, 0.14), PAPER),
    box(0.24, 0.16, 0.2, 0, tall - 0.64, 0.2, PAPER),
    box(0.09, 0.09, 0.04, -0.1, tall - 0.4, 0.38, SOOT),
    box(0.09, 0.09, 0.04, 0.1, tall - 0.4, 0.38, SOOT),
    // What the torches stand in.
    rod(0.07, 1.5, -wide - 0.75, 0, 0.7, IRON),
    rod(0.07, 1.5, wide + 0.75, 0, 0.7, IRON),
    painted(new THREE.CylinderGeometry(0.2, 0.1, 0.24, 7).translate(-wide - 0.75, 1.58, 0.7), IRON),
    painted(new THREE.CylinderGeometry(0.2, 0.1, 0.24, 7).translate(wide + 0.75, 1.58, 0.7), IRON),
  ];
}

/** The wall round the camp: pointed logs, none quite like the next, with the gate left open. */
function wall(): Parts {
  const parts: Parts = [];
  const logs = 118;
  for (let k = 0; k < logs; k++) {
    const a = (k / logs) * Math.PI * 2;
    const x = Math.cos(a) * WALL.x;
    const z = Math.sin(a) * WALL.z;
    if (z < 0 && Math.abs(x) < WALL.gate + 0.3) continue;
    // Behind the pen it gives way to the woods the giants came from.
    const rough = Math.sin(k * 12.9898) * 0.5 + 0.5;
    const tall = 1.25 + rough * 0.4;
    const color = rough > 0.55 ? WOOD : rough > 0.25 ? 0x6a4829 : DARK_WOOD;
    parts.push(
      rod(0.3, tall, x, 0, z, color, 5),
      painted(new THREE.ConeGeometry(0.25, 0.42, 5).translate(x, tall + 0.2, z), color),
    );
  }
  return parts;
}

/** The ring of stones and the logs the fire burns on. */
function hearth(): Parts {
  const parts: Parts = [];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    const size = 0.2 + (k % 3) * 0.035;
    parts.push(
      painted(
        new THREE.DodecahedronGeometry(size).translate(Math.cos(a) * 0.86, 0.1, Math.sin(a) * 0.86),
        k % 2 ? STONE : 0x66606c,
      ),
    );
  }
  for (let k = 0; k < 4; k++)
    parts.push(
      painted(
        new THREE.CylinderGeometry(0.09, 0.11, 1.25, 6)
          .rotateZ(Math.PI / 2 - 0.3)
          .rotateY(k * 0.8 + 0.3)
          .translate(0, 0.2, 0),
        k % 2 ? DARK_WOOD : SOOT,
      ),
    );
  return parts;
}

/** Everything in the camp that stands still, for a camp grown so far: one geometry, coloured by its vertices. */
export function campGeometry(camp: CampGrowth): THREE.BufferGeometry {
  const { armory, achievements, board: notices } = SPOTS;
  const { anvil: block, desk: table, chest: savings } = CLUTTER;
  const parts: Parts = [
    ...hearth(),
    ...wall(),
    ...put(gate(), GATE.x, GATE.z),
    ...TENTS.slice(0, camp.tents).flatMap(({ x, z, cloth }) => put(tent(cloth), x, z, Math.atan2(-x, 3 - z))),
    ...put(rack(camp.rack), armory.x - 0.9, armory.z - 1.5, 0.42),
    ...put(anvil(), block.x, block.z, 0.3),
    ...put(forge(camp.forge), -8.9, 1.2, 0.35),
    ...put(trophies(camp.cups), achievements.x, achievements.z),
    ...put(desk(), table.x, table.z, 0.2),
    ...put(pile(camp.books), table.x - 0.95, table.z + 0.35, 0.3),
    ...(camp.board ? put(board(), notices.x, notices.z, -0.3) : []),
    ...put(chest(), savings.x, savings.z, -0.3),
    ...pen(),
  ];
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** How far in the light of the fire reaches (0–1) at `d` metres from it. */
export const warmth = (d: number): number => Math.max(0, 1 - Math.max(0, d - CAMP.fire) / 10) ** 1.6;
