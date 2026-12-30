import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, cone, painted, paintedBy, rod } from "../camp/solids";

/** What the bosses of 霜嶺雪原 set up, built of simple solids; the powder barrel is in frostBarrel.ts. */
const TURN = Math.PI * 2;

const one = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  for (const part of parts) part.deleteAttribute("uv");
  return mergeGeometries(parts);
};
const hoop = (r: number, thick: number, y: number, color: number) =>
  painted(new THREE.TorusGeometry(r, thick, 5, 12).rotateX(Math.PI / 2).translate(0, y, 0), color);

/** The material all of them share. */
export const solidMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** How high the point of a lightning rod is (m): its lightning leaves from there. */
export const ROD_TIP = 2.75;
const DARK_IRON = 0x3a4252;
const STEEL = 0x8290aa;
const COPPER = 0xd8904a;
const BRASS = 0xf0c060;

/** 雷霆守望者's rod: a forged foot with three claws, an iron pole with copper coils, a ball and a point. */
export function rodGeometry(): THREE.BufferGeometry {
  const claws = [0, 1, 2].map((k) =>
    painted(
      new THREE.ConeGeometry(0.1, 0.5, 5)
        .rotateZ(-Math.PI / 2.2)
        .translate(0.36, 0.08, 0)
        .rotateY((k / 3) * TURN + Math.PI / 2),
      DARK_IRON,
    ),
  );
  return one([
    ...claws,
    rod(0.26, 0.26, 0, 0, 0, DARK_IRON, 8),
    rod(0.09, 2, 0, 0.24, 0, STEEL),
    hoop(0.17, 0.05, 1.15, COPPER),
    hoop(0.21, 0.05, 1.4, COPPER),
    hoop(0.17, 0.05, 1.65, COPPER),
    ball(0.17, 0, 2.27, 0, BRASS),
    cone(0.07, 0.42, 0, ROD_TIP - 0.42, 0, STEEL, 5),
  ]);
}

const head = (r: number, long: number, z: number, color: number) =>
  painted(
    new THREE.CylinderGeometry(r, r, long, 8)
      .rotateY(TURN / 16)
      .rotateX(Math.PI / 2)
      .translate(0, 0, z),
    color,
  );

/** His hammer as it flies, flat: the head at the middle, the handle along -x. */
export function hammerGeometry(): THREE.BufferGeometry {
  return one([
    head(0.3, 0.86, 0, 0x6f86b4),
    head(0.33, 0.12, 0.3, BRASS),
    head(0.33, 0.12, -0.3, BRASS),
    head(0.24, 0.06, 0.44, 0xb8d8ff),
    head(0.24, 0.06, -0.44, 0xb8d8ff),
    painted(
      new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6).rotateZ(Math.PI / 2).translate(-0.6, 0, 0),
      0x6a4428,
    ),
    ball(0.1, -1.18, 0, 0, BRASS, 0),
  ]);
}

const BONE = 0xe8dec2;
const OLD_BONE = 0xc4b490;
const HOLLOW = 0x241c2c;
const CLOTH = 0x3aa8a0;

const rag = (side: number) =>
  painted(new THREE.PlaneGeometry(0.16, 0.5).translate(side * 0.36, 0.5, 0.1), side > 0 ? CLOTH : 0x2c7c88);

/** A totem of bone: a pillar of vertebrae in a heap of snow, a horned skull on it, two rags. Faces +z. */
export function totemGeometry(): THREE.BufferGeometry {
  const horn = (side: number) =>
    painted(
      new THREE.ConeGeometry(0.1, 0.62, 5)
        .translate(0, 0.31, 0)
        .rotateZ(-side * 1.05)
        .translate(side * 0.2, 1.62, 0),
      OLD_BONE,
    );
  const spine = [0.18, 0.42, 0.66, 0.9].map((y, k) =>
    painted(
      new THREE.IcosahedronGeometry(0.17 - k * 0.012, 0).scale(1.15, 0.72, 1).translate(0, y, 0),
      k % 2 ? BONE : OLD_BONE,
    ),
  );
  return one([
    painted(new THREE.IcosahedronGeometry(0.42, 1).scale(1, 0.34, 1).translate(0, 0.05, 0), 0xeaf4fc),
    ...spine,
    painted(
      new THREE.CylinderGeometry(0.045, 0.045, 0.95, 5).rotateZ(Math.PI / 2).translate(0, 0.76, 0.02),
      OLD_BONE,
    ),
    painted(new THREE.IcosahedronGeometry(0.31, 1).scale(1, 0.92, 1.02).translate(0, 1.46, 0), BONE),
    painted(new THREE.IcosahedronGeometry(0.18, 0).scale(1, 0.75, 1.1).translate(0, 1.24, 0.16), BONE),
    ball(0.105, 0.13, 1.56, 0.24, HOLLOW, 0),
    ball(0.105, -0.13, 1.56, 0.24, HOLLOW, 0),
    horn(1),
    horn(-1),
    rag(1),
    rag(-1),
  ]);
}

/** Where its eyes are, for the light in them. */
export const TOTEM_EYES = { x: 0.13, y: 1.57, z: 0.31 } as const;

/** One of the lumps an avalanche rolls before it: white where it looks up, blue in its hollows. */
export function boulderGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const { position } = g.attributes;
  for (let v = 0; v < position.count; v++) {
    const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)];
    // (By the place, so that faces which share a corner still do.)
    const speck = Math.sin(x * 12.9898 + y * 37.719 + z * 78.233) * 43758.5453;
    const k = 0.86 + 0.24 * (speck - Math.floor(speck));
    position.setXYZ(v, x * k, y * k, z * k);
  }
  // (Colder than snow is: the low sun of this land is warm, and white turns to sand in it.)
  const tints = [0xe4f1ff, 0xd0e4fa, 0xb8d2f0, 0x9cbfe6];
  return paintedBy(
    g,
    ({ x, y, z }) => tints[Math.floor(Math.abs(x * 5.3 + y * 7.1 + z * 3.7)) % tints.length],
  );
}

/** A mine: a studded iron cake, half sunk into the snow. */
export function mineGeometry(): THREE.BufferGeometry {
  const studs = [0, 1, 2, 3, 4, 5].map((k) => {
    const a = (k / 6) * TURN;
    return cone(0.055, 0.12, Math.cos(a) * 0.25, 0.09, Math.sin(a) * 0.25, STEEL, 5);
  });
  return one([
    rod(0.34, 0.1, 0, 0, 0, DARK_IRON, 10),
    hoop(0.3, 0.03, 0.1, COPPER),
    rod(0.17, 0.08, 0, 0.1, 0, 0x586072, 8),
    ...studs,
  ]);
}

/** A flat chevron pointing along +x, one metre long. */
export function chevronGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.5, 0);
  shape.lineTo(-0.1, 0.6);
  shape.lineTo(-0.5, 0.6);
  shape.lineTo(0.08, 0);
  shape.lineTo(-0.5, -0.6);
  shape.lineTo(-0.1, -0.6);
  shape.closePath();
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** A flat square on the ground from -1 to 1, for the shaders of materials.ts. */
export const tileGeometry = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** A flat strip from 0 to 1 along +x, one metre wide. */
export const stripGeometry = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
