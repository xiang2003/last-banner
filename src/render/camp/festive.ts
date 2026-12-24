import * as THREE from "three";
import { NOOKS, SPOTS } from "../../content/campGround";
import type { FestivalId } from "../../content/festivals";
import { seededRng } from "../../util/rng";
import { ball, box, cone, DARK_WOOD, GOLD, painted, PAPER, put, rod, WOOD, type Parts } from "./solids";

/** What is put up for a festival: whatever stands there, and what shines by itself. */
export interface Kit {
  still: Parts;
  glow: Parts;
}

const RED = 0xb83226;
const DEEP_RED = 0x8a2420;
const LEAF = 0x3c6a34;
const PINE = 0x2c5a3c;
const SNOW = 0xe8f0fa;
const ORANGE = 0xffa038;
const CANDLE = 0xffe08a;

const kit = (still: Parts = [], glow: Parts = []): Kit => ({ still, glow });
const join = (kits: readonly Kit[]): Kit =>
  kit(
    kits.flatMap((k) => k.still),
    kits.flatMap((k) => k.glow),
  );
/** A kit moved to its place. */
const placed = ({ still, glow }: Kit, x: number, z: number, yaw = 0): Kit =>
  kit(put(still, x, z, yaw), put(glow, x, z, yaw));
const shifted = ({ still, glow }: Kit, x: number, y: number, z: number): Kit => {
  for (const part of [...still, ...glow]) part.translate(x, y, z);
  return { still, glow };
};
const turned = (part: THREE.BufferGeometry, x: number, y: number, z: number) =>
  part.rotateX(x).rotateY(y).rotateZ(z);

/** A lantern hanging from (0, 0, 0): `r` metres wide each way. */
const lantern = (r: number, color: number): Kit =>
  kit(
    [
      rod(r * 0.34, r * 0.2, 0, -r * 0.3, 0, GOLD),
      rod(r * 0.34, r * 0.2, 0, -r * 1.94, 0, GOLD),
      rod(r * 0.1, r * 0.8, 0, -r * 2.7, 0, GOLD, 4),
    ],
    [painted(new THREE.SphereGeometry(r, 8, 5).scale(1, 0.86, 1).translate(0, -r * 1.05, 0), color)],
  );

/** A lantern on a post, for the corners of the camp. */
const lamp = (color: number): Kit =>
  join([
    kit([rod(0.06, 1.75, 0, 0, 0, DARK_WOOD), box(0.5, 0.07, 0.07, 0.2, 1.68, 0, DARK_WOOD)]),
    shifted(lantern(0.26, color), 0.42, 1.64, 0),
  ]);

const parcel = (size: number, x: number, z: number, color: number, bow: number, yaw = 0): Parts =>
  put(
    [
      box(size, size * 0.8, size, 0, size * 0.4, 0, color),
      box(size * 0.18, size * 0.83, size * 1.03, 0, size * 0.41, 0, bow),
      box(size * 1.03, size * 0.83, size * 0.18, 0, size * 0.41, 0, bow),
      ...[-1, 1].map((side) =>
        painted(
          new THREE.BoxGeometry(size * 0.34, size * 0.1, size * 0.2)
            .rotateZ(side * 0.6)
            .translate(side * size * 0.16, size * 0.9, 0),
          bow,
        ),
      ),
    ],
    x,
    z,
    yaw,
  );

/** Leaves folded round rice, hanging from (0, 0, 0) by a string. */
const zongzi = (size: number): Parts => [
  rod(0.02, size * 0.9, 0, -size * 0.9, 0, PAPER, 4),
  painted(new THREE.ConeGeometry(size * 0.62, size * 1.1, 4).translate(0, -size * 1.4, 0), 0x6a9a44),
  painted(
    new THREE.CylinderGeometry(size * 0.42, size * 0.5, size * 0.12, 4).translate(0, -size * 1.5, 0),
    PAPER,
  ),
];

/** A pumpkin; one of any size has a face, which looks toward +z. */
function pumpkin(r: number): Kit {
  const body = new THREE.SphereGeometry(r, 18, 9);
  const { position } = body.attributes;
  for (let v = 0; v < position.count; v++) {
    const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)];
    const rib = 1 - 0.1 * Math.abs(Math.cos(Math.atan2(x, z) * 4.5));
    position.setXYZ(v, x * rib, y * 0.78 + r * 0.76, z * rib);
  }
  const still = [
    painted(body, r > 0.5 ? 0xd8702a : 0xc8622a),
    painted(
      new THREE.CylinderGeometry(r * 0.08, r * 0.14, r * 0.4, 5).rotateZ(0.3).translate(0, r * 1.62, 0),
      LEAF,
    ),
  ];
  // (One looks down on it: the face sits high, and leans back with the skin.)
  const eye = (side: number) =>
    painted(
      new THREE.CylinderGeometry(r * 0.21, r * 0.21, r * 0.16, 3)
        .rotateX(Math.PI / 2 - 0.45)
        .translate(side * r * 0.38, r * 1.2, r * 0.74),
      0xffd850,
    );
  const teeth = [-2, -1, 0, 1, 2].map((k) =>
    box(
      r * 0.2,
      r * (k % 2 ? 0.3 : 0.17),
      r * 0.14,
      k * r * 0.2,
      r * (0.6 + 0.04 * k * k),
      r * (0.93 - 0.05 * k * k),
      0xffc040,
    ),
  );
  return kit(still, [eye(-1), eye(1), ...teeth]);
}

/** A paper flower on the ground with a candle in it. */
const lotus = (color: number): Kit => {
  const petals = Array.from({ length: 8 }, (_, k) =>
    painted(
      turned(
        new THREE.ConeGeometry(0.1, 0.32, 4).scale(1, 1, 0.4).translate(0, 0.2, 0),
        k % 2 ? 0.95 : 0.55,
        0,
        0,
      )
        .rotateY((k / 8) * Math.PI * 2)
        .translate(0, 0.02, 0),
      color,
    ),
  );
  return kit(petals, [rod(0.05, 0.2, 0, 0.05, 0, CANDLE, 5), cone(0.045, 0.14, 0, 0.26, 0, 0xffa040, 5)]);
};

const flower = (x: number, z: number, h: number, color: number): Parts => [
  rod(0.025, h, x, 0, z, LEAF, 4),
  painted(new THREE.CylinderGeometry(0.12, 0.05, 0.09, 6).translate(x, h + 0.02, z), color),
  ball(0.05, x, h + 0.07, z, GOLD, 0),
];

/** Fruit or buns piled up: three below, one on top. */
const heap = (r: number, x: number, y: number, z: number, color: number): Parts => [
  ...[0, 1, 2].map((k) => ball(r, x + Math.cos(k * 2.09) * r, y + r, z + Math.sin(k * 2.09) * r, color)),
  ball(r, x, y + r * 2.5, z, color),
];

function pine(size = 1, lights = true): Kit {
  const tiers = [
    [1.06, 0.95, 0.36],
    [0.84, 0.85, 0.92],
    [0.62, 0.75, 1.42],
    [0.38, 0.6, 1.9],
  ] as const;
  const colors = [0xff5a48, 0xffd860, 0x6ad0ff, 0x8aff8a];
  const tree = kit([
    rod(0.15, 0.5, 0, 0, 0, DARK_WOOD),
    ...tiers.flatMap(([r, h, y], k) => [
      cone(r, h, 0, y, 0, k % 2 ? 0x346848 : PINE, 9),
      cone(r * 0.6, h * 0.61, 0, y + h * 0.41, 0, SNOW, 9),
    ]),
  ]);
  if (lights) {
    for (const [t, [r, , y]] of tiers.entries()) {
      const n = 9 - t * 2;
      for (let k = 0; k < n; k++) {
        const a = ((k + t * 0.4) / n) * Math.PI * 2;
        tree.glow.push(
          ball(0.075, Math.cos(a) * r * 0.92, y + 0.07, Math.sin(a) * r * 0.92, colors[(k + t) % 4], 0),
        );
      }
    }
    tree.glow.push(
      painted(new THREE.OctahedronGeometry(0.24).scale(1, 1.25, 0.5).translate(0, 2.66, 0), 0xffe070),
      painted(
        new THREE.OctahedronGeometry(0.17).rotateZ(0.8).scale(1.1, 1, 0.5).translate(0, 2.66, 0),
        0xfff0b0,
      ),
    );
  }
  for (const part of [...tree.still, ...tree.glow]) part.scale(size, size, size);
  return tree;
}

const snowman = (): Kit =>
  kit([
    ball(0.4, 0, 0.34, 0, SNOW, 2),
    ball(0.28, 0, 0.88, 0, SNOW, 2),
    ball(0.2, 0, 1.26, 0, SNOW, 2),
    painted(new THREE.ConeGeometry(0.05, 0.26, 5).rotateX(Math.PI / 2).translate(0, 1.26, 0.28), 0xf07a28),
    ...[-0.07, 0.07].map((x) => ball(0.03, x, 1.33, 0.18, 0x1c1620, 0)),
    ...[0.74, 0.9].map((y) => ball(0.035, 0, y, 0.27, 0x1c1620, 0)),
    painted(new THREE.TorusGeometry(0.2, 0.06, 5, 10).rotateX(Math.PI / 2).translate(0, 1.08, 0), RED),
    box(0.1, 0.34, 0.06, 0.13, 0.94, 0.24, RED),
    rod(0.2, 0.05, 0, 1.4, 0, 0x2c2634, 9),
    rod(0.14, 0.24, 0, 1.42, 0, 0x2c2634, 9),
    ...[-1, 1].map((side) =>
      painted(
        new THREE.CylinderGeometry(0.02, 0.03, 0.55, 4).rotateZ(side * 1.05).translate(side * -0.46, 0.98, 0),
        DARK_WOOD,
      ),
    ),
  ]);

/** A little tree with golden fruit and red envelopes on it. */
function moneyTree(): Kit {
  const rng = seededRng(8);
  const crown: readonly (readonly [number, number, number, number])[] = [
    [0, 1.75, 0, 0.55],
    [-0.42, 1.36, 0.1, 0.44],
    [0.42, 1.38, 0.05, 0.44],
    [0, 1.3, 0.38, 0.42],
    [0, 1.32, -0.36, 0.42],
  ];
  const still = [
    rod(0.5, 0.52, 0, 0, 0, RED, 8),
    painted(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 8).translate(0, 0.52, 0), GOLD),
    rod(0.09, 0.7, 0, 0.5, 0, WOOD),
    ...crown.map(([x, y, z, r], k) => ball(r, x, y, z, k % 2 ? 0x3e7a3a : 0x35692f)),
  ];
  for (let k = 0; k < 7; k++) {
    const a = 0.5 + k * 0.9;
    const [x, z] = [Math.cos(a) * 0.86, Math.sin(a) * 0.86];
    const y = 1.0 + (k % 3) * 0.28;
    still.push(
      painted(new THREE.BoxGeometry(0.2, 0.3, 0.03).rotateY(Math.PI / 2 - a).translate(x, y, z), 0xd83a2a),
      painted(new THREE.BoxGeometry(0.09, 0.09, 0.05).rotateY(Math.PI / 2 - a).translate(x, y, z), GOLD),
    );
  }
  const glow = Array.from({ length: 18 }, () => {
    const [x, y, z, r] = crown[Math.floor(rng() * crown.length)];
    const [a, up] = [rng() * Math.PI * 2, rng() * 1.5 - 0.5];
    return ball(
      0.1,
      x + Math.cos(a) * Math.cos(up) * r,
      y + Math.sin(up) * r,
      z + Math.sin(a) * Math.cos(up) * r,
      ORANGE,
      0,
    );
  });
  return kit(still, glow);
}

/** Lanterns of all colours, three storeys of them. */
function lanternTower(): Kit {
  const colors = [0xff5a3a, 0xffc84a, 0xff8ab0, 0x7ad8ff, 0xffa040, 0xa0f08a, 0xff6a4a, 0xffe07a, 0xc89aff];
  const frame = kit([
    ...[-0.8, 0.8].flatMap((x) => [-0.3, 0.3].map((z) => rod(0.06, 2.6, x, 0, z, DEEP_RED))),
    ...[0.86, 1.7, 2.5].map((y) => box(1.8, 0.08, 0.1, 0, y, 0.12, DEEP_RED)),
    painted(
      new THREE.ConeGeometry(1.25, 0.5, 4)
        .rotateY(Math.PI / 4)
        .scale(1, 1, 0.6)
        .translate(0, 2.8, 0),
      0x7c2a24,
    ),
  ]);
  const rows = [0.84, 1.68, 2.48].flatMap((y, row) =>
    [-0.52, 0, 0.52].map((x, k) => shifted(lantern(0.23, colors[row * 3 + k]), x, y, 0.12)),
  );
  return join([frame, ...rows]);
}

/** A piece of a tree: `tilt` to the side, its middle at (x, y, z). */
const limb = (r: number, h: number, tilt: number, x: number, y: number, z: number) =>
  painted(new THREE.CylinderGeometry(r * 0.7, r, h, 6).rotateZ(tilt).translate(x, y, z), 0x5a3a34);

function cherry(size = 1): Kit {
  const crown: readonly (readonly [number, number, number, number])[] = [
    [0.05, 2.35, 0, 0.62],
    [-0.62, 2, 0.12, 0.52],
    [0.68, 1.95, 0.05, 0.54],
    [0.1, 1.9, 0.5, 0.5],
    [-0.1, 2.05, -0.5, 0.52],
    [-1, 1.55, 0.2, 0.34],
    [1.05, 1.52, -0.1, 0.36],
  ];
  const pinks = [0xf4b4cc, 0xe898b8, 0xfad0e0, 0xf0a4c0];
  const still = [
    limb(0.19, 1.3, 0.1, 0, 0.62, 0),
    limb(0.1, 1, 0.75, -0.42, 1.45, 0.05),
    limb(0.1, 1, -0.7, 0.36, 1.45, 0),
    limb(0.09, 0.8, 0, -0.03, 1.6, 0),
    ...crown.map(([x, y, z, r], k) => ball(r, x, y, z, pinks[k % pinks.length])),
  ];
  for (const part of still) part.scale(size, size, size);
  return kit(still);
}

/** A boat with a dragon's head and tail on trestles, its drum in the middle. */
function dragonBoat(): Kit {
  const hull = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  return kit(
    [
      painted(hull.scale(0.34, 0.44, 1.35).translate(0, 0.95, 0), RED),
      painted(
        new THREE.TorusGeometry(1, 0.06, 4, 14)
          .rotateX(Math.PI / 2)
          .scale(0.34, 1, 1.35)
          .translate(0, 0.96, 0),
        GOLD,
      ),
      // The neck, the head with its jaw, the horns, the mane.
      painted(new THREE.CylinderGeometry(0.13, 0.17, 0.7, 6).rotateX(0.4).translate(0, 1.22, 1.35), 0x3e8a4c),
      box(0.3, 0.24, 0.42, 0, 1.62, 1.6, 0x3e8a4c),
      box(0.24, 0.08, 0.36, 0, 1.44, 1.66, RED),
      box(0.32, 0.06, 0.1, 0, 1.58, 1.82, GOLD),
      ...[-1, 1].map((side) =>
        painted(new THREE.ConeGeometry(0.05, 0.4, 5).rotateX(-0.9).translate(side * 0.11, 1.86, 1.42), GOLD),
      ),
      ...[0, 1, 2].map((k) => ball(0.13 - k * 0.02, 0, 1.6 - k * 0.2, 1.28 - k * 0.04, ORANGE, 0)),
      painted(new THREE.ConeGeometry(0.13, 0.8, 6).rotateX(-0.7).translate(0, 1.3, -1.45), 0x3e8a4c),
      ball(0.12, 0, 1.6, -1.72, ORANGE, 0),
      rod(0.2, 0.3, 0, 0.86, 0, RED, 8),
      rod(0.2, 0.04, 0, 1.16, 0, PAPER, 8),
      ...[-0.75, 0.75].flatMap((z) =>
        [-1, 1].map((side) =>
          painted(
            new THREE.BoxGeometry(0.08, 0.95, 0.1).rotateZ(side * 0.5).translate(side * 0.2, 0.42, z),
            DARK_WOOD,
          ),
        ),
      ),
      ...[-0.8, -0.35, 0.35, 0.8].flatMap((z) =>
        [-1, 1].map((side) =>
          painted(
            new THREE.BoxGeometry(0.05, 0.8, 0.09).rotateZ(side * -0.9).translate(side * 0.5, 0.92, z),
            PAPER,
          ),
        ),
      ),
    ],
    [-1, 1].map((side) => ball(0.055, side * 0.15, 1.7, 1.72, 0xffe070, 0)),
  );
}

const star = (r: number, x: number, y: number, color: number) => [
  painted(new THREE.OctahedronGeometry(r).scale(1, 1.3, 0.5).translate(x, y, 0), color),
  painted(new THREE.OctahedronGeometry(r * 0.7).rotateZ(0.8).scale(1.1, 1, 0.5).translate(x, y, 0), 0xffffff),
];
const magpie = (x: number, y: number, z: number): Parts => [
  ball(0.11, x, y + 0.1, z, 0x2a3050, 0),
  ball(0.07, x, y + 0.07, z + 0.07, 0xf0f4ff, 0),
  ball(0.07, x + 0.1, y + 0.2, z, 0x2a3050, 0),
  painted(new THREE.BoxGeometry(0.28, 0.03, 0.07).rotateZ(0.3).translate(x - 0.2, y + 0.06, z), 0x3a5a9a),
];

/** A bridge of light with a star at each end, and two magpies on it. */
function starBridge(): Kit {
  const n = 11;
  const steps = Array.from({ length: n }, (_, k) => {
    const a = (k / (n - 1)) * Math.PI;
    return { x: -Math.cos(a) * 1.15, y: 0.12 + Math.sin(a) * 0.95, tilt: Math.cos(a) * 0.72 };
  });
  return kit(
    [
      ...steps.map(({ x, y, tilt }) =>
        painted(new THREE.BoxGeometry(0.3, 0.07, 0.8).rotateZ(tilt).translate(x, y, 0), 0x6a80c8),
      ),
      ...magpie(-0.35, 1.02, 0.3),
      ...magpie(0.4, 1.0, -0.2),
    ],
    [
      ...steps.flatMap(({ x, y }) => [-0.4, 0.4].map((z) => ball(0.055, x, y + 0.12, z, 0xb8d4ff, 0))),
      ...star(0.24, -1.2, 0.95, 0xffd860),
      ...star(0.24, 1.2, 0.95, 0xd8e8ff),
    ],
  );
}

/** A table with a cloth, and on it incense between two candles, fruit, buns and a duck. */
function offerings(): Kit {
  const top = 0.86;
  return kit(
    [
      box(1.7, 0.07, 0.8, 0, top - 0.03, 0, DARK_WOOD),
      box(1.7, 0.62, 0.05, 0, top - 0.36, 0.4, 0xd0a030),
      box(1.7, 0.1, 0.06, 0, top - 0.12, 0.41, RED),
      box(0.34, 0.34, 0.06, 0, top - 0.4, 0.42, RED),
      ...[-0.78, 0.78].map((x) => box(0.08, 0.8, 0.7, x, 0.4, 0, DARK_WOOD)),
      rod(0.16, 0.16, 0, top, 0.05, 0xa8803a, 8),
      ...[-0.05, 0, 0.05].map((x) => rod(0.015, 0.42, x, top + 0.12, 0.05, 0x9a5a3a, 4)),
      ...heap(0.09, -0.42, top, 0.12, 0xf09030),
      ...heap(0.09, 0.42, top, 0.12, 0xf4ece0),
      ball(0.15, 0.36, top + 0.12, -0.2, 0xa8562a),
      ball(0.08, 0.52, top + 0.28, -0.18, 0xa8562a, 0),
      ...[-0.68, 0.68].map((x) => rod(0.045, 0.3, x, top, 0.05, RED)),
      // Paper money, bundle on bundle.
      ...[0, 1, 2, 3].map((k) =>
        box(0.42, 0.1, 0.3, -1.12 + (k % 2) * 0.05, 0.05 + k * 0.11, 0.35, k % 2 ? 0xe0c050 : 0xd4b040),
      ),
      ...[0, 1].map((k) => box(0.4, 0.1, 0.3, 1.14, 0.05 + k * 0.11, 0.3, 0xe0c050)),
    ],
    [
      ...[-0.05, 0, 0.05].map((x) => ball(0.028, x, top + 0.55, 0.05, 0xff6a30, 0)),
      ...[-0.68, 0.68].map((x) => cone(0.05, 0.17, x, top + 0.3, 0.05, CANDLE, 5)),
    ],
  );
}

/** The moon, hung up in a frame; the rabbit in it; cakes and pomelos before it. */
function moonGate(): Kit {
  const rabbit = 0xd8b064;
  return kit(
    [
      ...[-1.02, 1.02].map((x) => rod(0.08, 2.75, x, 0, -0.2, DARK_WOOD)),
      box(2.4, 0.12, 0.14, 0, 2.7, -0.2, DARK_WOOD),
      rod(0.02, 0.35, 0, 2.35, -0.2, PAPER, 4),
      box(1.15, 0.07, 0.5, 0, 0.42, 0.5, WOOD),
      ...[-0.5, 0.5].flatMap((x) => [0.32, 0.68].map((z) => box(0.07, 0.4, 0.07, x, 0.2, z, DARK_WOOD))),
      ...[-0.34, -0.1, -0.22].map((x, k) =>
        rod(0.11, 0.09, x, 0.46 + (k === 2 ? 0.09 : 0), 0.5, 0xa8682c, 8),
      ),
      ball(0.16, 0.22, 0.6, 0.45, 0xc0c050),
      ball(0.13, 0.44, 0.58, 0.56, 0xb0b848),
    ],
    [
      painted(new THREE.SphereGeometry(0.82, 14, 9).scale(1, 1, 0.35).translate(0, 1.6, -0.2), 0xfff0b8),
      painted(new THREE.SphereGeometry(0.24, 8, 6).scale(1.15, 0.9, 0.3).translate(0.06, 1.42, 0.05), rabbit),
      painted(new THREE.SphereGeometry(0.15, 8, 6).scale(1, 1, 0.3).translate(-0.17, 1.66, 0.06), rabbit),
      ...[-0.24, -0.1].map((x) => box(0.07, 0.3, 0.05, x, 1.9, 0.06, rabbit)),
    ],
  );
}

/** What stands beside the fire. */
const CENTRES: Readonly<Record<FestivalId, () => Kit>> = {
  spring: moneyTree,
  lanterns: lanternTower,
  blossom: () => cherry(),
  boats: dragonBoat,
  bridge: starBridge,
  ghosts: offerings,
  moon: moonGate,
  pumpkins: () =>
    join([pumpkin(0.92), placed(pumpkin(0.3), -0.9, 0.62, -0.4), placed(pumpkin(0.22), 0.78, 0.72, 0.3)]),
  snow: () =>
    join([
      pine(0.92),
      kit([
        ...parcel(0.4, -0.72, 0.72, RED, GOLD, 0.3),
        ...parcel(0.3, -0.28, 0.98, 0x3a6ab0, SNOW, -0.2),
        ...parcel(0.34, 0.66, 0.78, 0x3c8a4c, GOLD, -0.5),
      ]),
    ]),
};
/** …and which way it looks (0: toward the viewer). */
const FACES: Partial<Record<FestivalId, number>> = {
  boats: 0.95,
  lanterns: 0.25,
  bridge: 0.2,
  ghosts: 0.3,
  moon: 0.3,
  pumpkins: 0.35,
};

/** Small things for the camp's corners, `k` of them told apart. */
const CORNERS: Readonly<Record<FestivalId, (k: number) => Kit>> = {
  spring: () => lamp(0xff4a30),
  lanterns: (k) => lamp([0xffc84a, 0xff8ab0, 0x7ad8ff, 0xa0f08a, 0xff6a4a, 0xc89aff][k % 6]),
  blossom: (k) =>
    k % 3 === 2
      ? cherry(0.62)
      : kit(
          [0, 1, 2, 3, 4].flatMap((n) =>
            flower(
              Math.cos(n * 1.26) * 0.26,
              Math.sin(n * 1.26) * 0.26,
              0.24 + (n % 3) * 0.1,
              [0xf0a0c0, 0xffffff, 0xf4d060][(n + k) % 3],
            ),
          ),
        ),
  boats: (k) =>
    k % 2
      ? kit(
          [0, 1, 2, 3]
            .flatMap((n) => [
              rod(0.03, 0.9 + (n % 2) * 0.25, -0.15 + n * 0.1, 0, 0, n % 2 ? 0x7aa05c : 0x5a8a40, 4),
            ])
            .concat(rod(0.2, 0.34, 0, 0, 0, WOOD, 8)),
        )
      : kit([
          rod(0.36, 0.26, 0, 0, 0, 0xb08a4c, 9),
          ...[0, 1, 2, 3].flatMap((n) =>
            zongzi(0.24)
              .slice(1)
              .map((p) =>
                p.translate(Math.cos(n * 1.57) * 0.17, 0.66 + (n % 2) * 0.05, Math.sin(n * 1.57) * 0.17),
              ),
          ),
        ]),
  bridge: (k) => lamp(k % 2 ? 0xffd870 : 0xb8d4ff),
  ghosts: (k) => join([lotus(0xf09ac0), placed(lotus(0xf8d8e8), 0.42, 0.3 - (k % 2) * 0.5)]),
  moon: () => lamp(0xffeeb0),
  pumpkins: (k) => join([pumpkin(0.34 + (k % 3) * 0.05), placed(pumpkin(0.2), 0.45, 0.24, 0.5)]),
  snow: (k) =>
    k % 3 === 1
      ? snowman()
      : k % 3 === 2
        ? kit([...parcel(0.42, 0, 0, 0x7a4ab0, GOLD, 0.4), ...parcel(0.28, 0.4, 0.24, RED, SNOW, 1)])
        : pine(0.52),
};

/** What hangs on the ropes along the wall and from the beam of the gate, one after the other. */
const HANGS: Readonly<Record<FestivalId, { each: number; one: (k: number) => Kit }>> = {
  spring: { each: 5, one: () => lantern(0.24, 0xff4a30) },
  lanterns: { each: 5, one: (k) => lantern(0.24, [0xffc84a, 0xff8ab0, 0x7ad8ff, 0xa0f08a, 0xff6a4a][k % 5]) },
  blossom: { each: 9, one: (k) => kit([ball(0.15, 0, -0.08, 0, [0xf4b4cc, 0xfad0e0, 0xe898b8][k % 3], 0)]) },
  boats: { each: 6, one: () => kit(zongzi(0.27)) },
  bridge: {
    each: 8,
    one: (k) =>
      kit(
        [],
        [
          painted(
            new THREE.OctahedronGeometry(0.12).scale(1, 1.4, 0.5).translate(0, -0.14, 0),
            k % 2 ? 0xffe08a : 0xc8dcff,
          ),
        ],
      ),
  },
  ghosts: { each: 5, one: () => lantern(0.22, 0xe8fff4) },
  moon: { each: 6, one: () => lantern(0.19, 0xffe8a0) },
  pumpkins: {
    each: 6,
    one: (k) =>
      k % 2
        ? kit([], [painted(new THREE.SphereGeometry(0.17, 7, 5).translate(0, -0.2, 0), 0xff9030)])
        : kit([
            painted(new THREE.BoxGeometry(0.5, 0.05, 0.02).translate(0, -0.12, 0), 0x3a2848),
            box(0.1, 0.16, 0.05, 0, -0.14, 0, 0x3a2848),
          ]),
  },
  snow: {
    each: 11,
    one: (k) => kit([], [ball(0.085, 0, -0.08, 0, [0xff5a48, 0xffd860, 0x6ad0ff, 0x8aff8a][k % 4], 0)]),
  },
};

/** The ropes: from the posts of the gate along the wall, post after post (x, y, z). */
const POSTS: readonly (readonly [number, number, number])[] = [
  [1.75, 3, -11.05],
  [6.7, 2.6, -10.1],
  [11.3, 2.5, -6.2],
];
const SAG = 0.55;

/** A rope from `a` to `b` with things hanging from it. */
function rope(
  a: THREE.Vector3,
  b: THREE.Vector3,
  { each, one }: { each: number; one: (k: number) => Kit },
): Kit {
  const at = (t: number) =>
    new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -4 * SAG * t * (1 - t), 0));
  const kits: Kit[] = [];
  const pieces = 8;
  for (let k = 0; k < pieces; k++) {
    const [p, q] = [at(k / pieces), at((k + 1) / pieces)];
    const long = new THREE.BoxGeometry(0.035, 0.035, p.distanceTo(q));
    long.applyMatrix4(new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0)));
    const { x, y, z } = p.add(q).multiplyScalar(0.5);
    kits.push(kit([painted(long.translate(x, y, z), DARK_WOOD)]));
  }
  for (let k = 0; k < each; k++) {
    const { x, y, z } = at((k + 0.5) / each);
    kits.push(shifted(one(k), x, y, z));
  }
  return join(kits);
}

function ropes(id: FestivalId): Kit {
  const kits: Kit[] = [];
  for (const side of [-1, 1]) {
    const points = POSTS.map(([x, y, z]) => new THREE.Vector3(x * side, y, z));
    for (let k = 1; k < points.length; k++) {
      kits.push(
        rope(points[k - 1], points[k], HANGS[id]),
        kit([rod(0.08, points[k].y + 0.12, points[k].x, 0, points[k].z, DARK_WOOD)]),
      );
    }
  }
  return join(kits);
}

/** On the gate itself: x along its beam, 0 its middle; its posts are 1.75 off. */
function onGate(id: FestivalId): Kit {
  const front = 0.3;
  if (id === "spring")
    return kit([
      ...[-1.75, 1.75].flatMap((x) => [
        box(0.46, 1.9, 0.05, x, 1.55, front, 0xc83428),
        ...[0, 1, 2, 3, 4].map((k) =>
          box(0.2, 0.2, 0.03, x, 2.28 - k * 0.36, front + 0.03, k % 2 ? 0x2a1814 : GOLD),
        ),
      ]),
      box(1.5, 0.36, 0.05, 0, 3.28, 0.1, 0xc83428),
      ...[-0.5, -0.17, 0.17, 0.5].map((x) => box(0.2, 0.2, 0.03, x, 3.28, 0.14, GOLD)),
    ]);
  if (id === "boats")
    return kit(
      [-1.75, 1.75].flatMap((x) =>
        [-0.16, -0.05, 0.06, 0.17].map((d, k) =>
          painted(
            new THREE.BoxGeometry(0.08, 1.3, 0.05).rotateZ(d * 1.2).translate(x + d, 1.75, front),
            k % 2 ? 0x8ab06c : 0x4c8040,
          ),
        ),
      ),
    );
  if (id === "snow")
    return join([
      kit(
        Array.from({ length: 12 }, (_, k) =>
          ball(0.17, -1.65 + k * 0.3, 2.98, 0.1, k % 2 ? 0x346848 : PINE, 0),
        ),
      ),
      kit(
        [],
        Array.from({ length: 6 }, (_, k) =>
          ball(0.08, -1.5 + k * 0.6, 2.93, 0.24, k % 2 ? 0xff5a48 : 0xffd860, 0),
        ),
      ),
    ]);
  if (id === "pumpkins")
    return join([placed(pumpkin(0.42), -1.3, 0.75, 0.25), placed(pumpkin(0.36), 1.32, 0.8, -0.25)]);
  const { one } = HANGS[id];
  return join([-1.05, 1.05].map((x, k) => shifted(one(k), x, 2.72, 0.12)));
}

/** Everything that is put up in the camp for a festival, and the gift, while it waits. */
export function festiveKit(id: FestivalId, gift: boolean): Kit {
  const { x, z } = SPOTS.gift;
  return join([
    placed(CENTRES[id](), x, z, FACES[id] ?? 0),
    ...NOOKS.map((nook, k) => placed(CORNERS[id](k), nook.x, nook.z, ((k % 3) - 1) * 0.5)),
    ropes(id),
    shifted(onGate(id), 0, 0, -11.2),
    ...(gift ? [kit([...parcel(0.66, x + 0.9, z + 0.95, 0xd04438, GOLD, -0.35)])] : []),
  ]);
}
