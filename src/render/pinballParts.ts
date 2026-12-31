import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PINBALL } from "../content/rifts";
import { onArch, RIM } from "../game/rift/pinTable";
import { ball, box, cone, painted, paintedBy, rod, type Parts } from "./camp/solids";
import { OUTLINE } from "./pinballFloor";

const BRONZE = 0xb07a34;
const BRIGHT = 0xf0c060;
const DARK = 0x6a4420;
const LACQUER = 0xa8301e;
const DEEP = 0x5a1a14;
const FRAME = 0x3c1a26;
const FLANK = 0x2a1220;
const STEEL = 0xc4d0de;
const JADE = 0x2f8a6a;

/** How high the rim, a drum and a lion are (m). */
export const RIM_HIGH = 0.42;
export const DRUM_HIGH = 0.62;
export const LION_HIGH = 0.52;
/** The table's body goes on so far beyond the rim, and down to there (m from the middle). */
const BODY = { side: 0.75, bottom: 8.8, high: 0.34 };

const { wide: W, gate } = PINBALL;

/** All of it as one mesh with a colour for every face. */
export const solidOf = (parts: Parts): THREE.BufferGeometry =>
  mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute("uv")))!;

/** A beam from a to b, as high and as thick as that, `off` metres out from the table's middle. */
function beam(
  a: { x: number; z: number },
  b: { x: number; z: number },
  high: number,
  thick: number,
  off: number,
  lift: number,
  color: (y: number) => number,
): THREE.BufferGeometry {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = Math.hypot(dx, dz);
  const [mx, mz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
  // Out is where the table's middle is not.
  const side = -dz * mx + dx * (mz + 0.5) > 0 ? 1 : -1;
  const [nx, nz] = [(-dz / long) * side, (dx / long) * side];
  return paintedBy(
    new THREE.BoxGeometry(long + thick * 0.5, high, thick)
      .rotateY(-Math.atan2(dz, dx))
      .translate(mx + nx * off, lift + high / 2, mz + nz * off),
    ({ y }) => color(y),
  );
}

/** The table's body, its rim of bronze and the rivets in it: the same for both tables. */
export function tableBody(): THREE.BufferGeometry {
  const parts: Parts = [];
  const top = lidOf(BODY.side, BODY.bottom);
  parts.push(painted(top.translate(0, BODY.high, 0), FRAME));
  const rimmed = (y: number) => (y > RIM_HIGH * 0.98 ? BRIGHT : BRONZE);
  let since = 0;
  for (const { ax, az, bx, bz } of RIM) {
    const [a, b] = [
      { x: ax, z: az },
      { x: bx, z: bz },
    ];
    parts.push(beam(a, b, RIM_HIGH, 0.22, 0.11, 0, rimmed));
    const long = Math.hypot(bx - ax, bz - az);
    for (let u = 0.45 - since; u < long; u += 0.9) {
      if (u < 0) continue;
      const [x, z] = [ax + ((bx - ax) * u) / long, az + ((bz - az) * u) / long];
      const d = Math.hypot(x, z + 0.5);
      parts.push(ball(0.085, x + (x / d) * 0.12, RIM_HIGH + 0.02, z + ((z + 0.5) / d) * 0.12, 0xffe8a0, 0));
    }
    since = (since + long) % 0.9;
  }
  // Its flanks, as far as one sees them, with a line of gilt along the edge.
  const side = W + BODY.side;
  parts.push(
    box(2 * side, 0.5, 0.18, 0, 0.1, BODY.bottom, FLANK),
    box(2 * side + 0.1, 0.09, 0.2, 0, BODY.high + 0.02, BODY.bottom, BRONZE),
  );
  for (const s of [-1, 1]) {
    const long = BODY.bottom - PINBALL.round;
    const z = (BODY.bottom + PINBALL.round) / 2;
    parts.push(
      box(0.18, 0.5, long, s * side, 0.1, z, FLANK),
      box(0.2, 0.09, long, s * side, BODY.high + 0.02, z, BRONZE),
    );
    // On the corners beside the pit: a coin with a hole.
    for (const [r, color] of [
      [0.62, BRONZE],
      [0.46, FRAME],
    ])
      parts.push(
        painted(
          new THREE.CylinderGeometry(r, r, 0.08, 14).translate(
            s * 4.6,
            BODY.high + (r > 0.5 ? 0.03 : 0.05),
            7,
          ),
          color,
        ),
      );
    parts.push(box(0.36, 0.06, 0.36, s * 4.6, BODY.high + 0.11, 7, BRIGHT));
  }
  return solidOf(parts);
}

/** What is flat round the board: everything out to the body's edge but the board itself. */
function lidOf(side: number, bottom: number): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-W - side, -bottom);
  outer.lineTo(W + side, -bottom);
  for (let k = 14; k >= 0; k--) {
    const { x, z } = onArch(k / 14, -side);
    outer.lineTo(x, -z);
  }
  outer.closePath();
  const hole = new THREE.Path();
  OUTLINE.forEach(({ x, z }, k) => (k === 0 ? hole.moveTo(x, -z) : hole.lineTo(x, -z)));
  hole.closePath();
  outer.holes.push(hole);
  return new THREE.ShapeGeometry(outer).rotateX(-Math.PI / 2);
}

const lathe = (profile: readonly (readonly [number, number])[], sides: number) =>
  new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    sides,
  );

/** A war drum's body, `r` wide where the cage meets it. */
export function drumBody(r: number): THREE.BufferGeometry {
  const H = DRUM_HIGH;
  const parts: Parts = [
    paintedBy(
      lathe(
        [
          [0, 0],
          [r * 0.86, 0],
          [r, H * 0.4],
          [r, H * 0.65],
          [r * 0.92, H],
        ],
        20,
      ),
      ({ y }) => (y > H * 0.8 ? BRIGHT : y < H * 0.2 ? DEEP : LACQUER),
    ),
  ];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    parts.push(ball(0.055, Math.cos(a) * r * 0.96, H * 0.86, Math.sin(a) * r * 0.96, 0xfff0b0, 0));
  }
  return solidOf(parts);
}

/** The boss a lion's face is on. */
export const lionBody = (r: number): THREE.BufferGeometry =>
  solidOf([
    paintedBy(
      lathe(
        [
          [0, 0],
          [r * 1.02, 0],
          [r, LION_HIGH * 0.5],
          [r * 0.86, LION_HIGH],
        ],
        18,
      ),
      ({ y }) => (y > LION_HIGH * 0.5 ? BRONZE : DARK),
    ),
  ]);

/** 牌樓: the gate of honour, with a roof of green tiles. */
export function gateBody(): THREE.BufferGeometry {
  const { half } = gate;
  const parts: Parts = [
    box(2 * half + 0.7, 0.2, 0.22, 0, 2.16, 0, LACQUER),
    box(2 * half + 0.2, 0.13, 0.18, 0, 1.94, 0, BRIGHT),
    box(1.1, 0.42, 0.12, 0, 2.38, 0.12, 0x1c3a70),
    box(0.9, 0.24, 0.06, 0, 2.38, 0.2, BRIGHT),
    box(2 * half + 1.2, 0.1, 0.84, 0, 2.66, 0, JADE),
    box(2 * half + 0.8, 0.12, 0.5, 0, 2.77, 0, 0x3aa880),
    box(2 * half + 0.5, 0.11, 0.16, 0, 2.88, 0, BRIGHT),
  ];
  for (const s of [-1, 1]) {
    parts.push(
      rod(0.15, 2.3, s * half, 0, 0, LACQUER, 8),
      box(0.46, 0.26, 0.46, s * half, 0.13, 0, 0x8a8ea0),
      // The eaves turn up.
      painted(
        new THREE.BoxGeometry(0.42, 0.1, 0.8).rotateZ(s * 0.6).translate(s * (half + 0.74), 2.76, 0),
        JADE,
      ),
    );
  }
  return solidOf(parts);
}

/** A row of three shields, `long` metres from end to end, on edge along x with their faces toward +z. */
export function shieldRow(long: number): THREE.BufferGeometry {
  const parts: Parts = [];
  const w = long / 3;
  for (const k of [-1, 0, 1]) {
    const x = k * w;
    parts.push(
      box(w - 0.06, 0.5, 0.1, x, 0.27, 0, 0x2f6a9c),
      box(w - 0.18, 0.62, 0.1, x, 0.31, 0, 0x2f6a9c),
      box(w - 0.06, 0.07, 0.13, x, 0.06, 0, BRIGHT),
      box(w - 0.2, 0.07, 0.13, x, 0.6, 0, BRIGHT),
      ball(0.1, x, 0.33, 0.07, 0xffe8a0, 0),
    );
  }
  return solidOf(parts);
}

const flat = (r: number, h: number, color: number, sides: number) =>
  painted(new THREE.CylinderGeometry(r, r, h, sides), color);

/** A great halberd lying along +x, its joint at the origin. */
export function halberd(): THREE.BufferGeometry {
  const { long } = PINBALL.flipper;
  const y = 0.36;
  const parts: Parts = [
    painted(
      new THREE.CylinderGeometry(0.1, 0.1, long - 0.1, 7)
        .rotateZ(Math.PI / 2)
        .translate(long / 2 - 0.05, y, 0),
      0x8a3020,
    ),
    flat(0.3, 0.34, BRONZE, 12).translate(0, y - 0.05, 0),
    flat(0.17, 0.4, BRIGHT, 10).translate(0, y - 0.02, 0),
    cone(0.13, 0.42, 0, 0, 0, STEEL, 4)
      .rotateZ(-Math.PI / 2)
      .translate(long - 0.16, y, 0),
    // Its moon, on the side that strikes.
    painted(
      new THREE.TorusGeometry(0.3, 0.075, 4, 9, Math.PI)
        .rotateX(-Math.PI / 2)
        .translate(long - 0.5, y, -0.12),
      STEEL,
    ),
  ];
  for (const x of [0.5, 0.95]) parts.push(box(0.09, 0.24, 0.24, x, y, 0, BRIGHT));
  return solidOf(parts);
}

/** Where the crossbow's arms end, from the middle of its stock (m). */
export const BOW_TIP = { x: 1.42, z: -0.2 };
/** 床弩: the stock along z, shooting toward −z, and its arms. */
export function crossbow(): THREE.BufferGeometry {
  const parts: Parts = [
    box(0.36, 0.2, 2.4, 0, 0.12, 0.1, 0x7a5432),
    box(0.12, 0.06, 2.3, 0, 0.24, 0.1, 0x3a2418),
  ];
  for (const z of [-0.95, -0.3, 0.9]) parts.push(box(0.42, 0.22, 0.12, 0, 0.14, z, BRIGHT));
  for (const s of [-1, 1]) {
    const joints = [
      [0, -1.02],
      [0.62, -0.92],
      [1.12, -0.62],
      [BOW_TIP.x, BOW_TIP.z],
    ];
    for (let k = 0; k < 3; k++) {
      const [[ax, az], [bx, bz]] = [joints[k], joints[k + 1]];
      const long = Math.hypot(bx - ax, bz - az) + 0.08;
      parts.push(
        painted(
          new THREE.BoxGeometry(long, 0.15, 0.19 - k * 0.035)
            .rotateY(-Math.atan2(bz - az, s * (bx - ax)))
            .translate((s * (ax + bx)) / 2, 0.2, (az + bz) / 2),
          k === 1 ? LACQUER : 0x8a3020,
        ),
      );
    }
    parts.push(ball(0.09, s * BOW_TIP.x, 0.2, BOW_TIP.z, BRIGHT, 0));
  }
  return solidOf(parts);
}

const hoop = (r: number, tube: number, y: number) =>
  new THREE.TorusGeometry(r, tube, 5, 22).rotateX(Math.PI / 2).translate(0, y, 0);

/** The cage, one metre in radius: three great hoops, two small ones, and a knob where they cross. */
export function cageHoops(): THREE.BufferGeometry {
  const parts: Parts = [
    painted(hoop(1, 0.055, 0), 0xf0b850),
    painted(hoop(1, 0.055, 0).rotateX(Math.PI / 2), 0xd8963a),
    painted(hoop(1, 0.055, 0).rotateZ(Math.PI / 2), 0xd8963a),
    painted(hoop(0.8, 0.04, 0.6), 0xa86c2a),
    painted(hoop(0.8, 0.04, -0.6), 0xa86c2a),
  ];
  for (const [x, y, z] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ])
    parts.push(ball(0.12, x, y, z, 0xffe49a, 0));
  return solidOf(parts);
}

/** The ball of gold, with a belt each way and studs, so that one sees it roll. */
export function goldBall(r: number): THREE.BufferGeometry {
  const belt = () => new THREE.TorusGeometry(r * 0.985, 0.05, 4, 18);
  const parts: Parts = [
    ball(r, 0, 0, 0, 0xffc433, 2),
    painted(belt(), 0xb06e14),
    painted(belt().rotateY(Math.PI / 2), 0xb06e14),
  ];
  for (const [x, y, z] of [
    [1, 1, 1],
    [1, 1, -1],
    [1, -1, 1],
    [1, -1, -1],
  ])
    for (const s of [-1, 1]) {
      const d = (s * r * 0.97) / Math.sqrt(3);
      parts.push(ball(0.1, x * d, y * d, z * d, 0xfff4c0, 0));
    }
  return solidOf(parts);
}

/** A chevron flat on the ground, pointing toward −z. */
export function chevron(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const corners = [
    [0, 0.34],
    [0.46, -0.08],
    [0.46, -0.32],
    [0, 0.08],
    [-0.46, -0.32],
    [-0.46, -0.08],
  ];
  corners.forEach(([x, y], k) => (k === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}
