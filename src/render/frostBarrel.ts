import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { painted, paintedBy } from "./camp/solids";

/** How wide its belly is and how high it stands (m); its foot is at the origin. */
export const BARREL_SIZE = { radius: 0.45, height: 0.98 } as const;

const STAVES = [0xa8683a, 0x8c542c, 0xb47444, 0x7e4a26] as const;
const LID = 0xd0a068;
const LID_DARK = 0xb08450;
const IRON = 0x464c5a;
const FLAME = 0xff7a1e;
const HEART = 0xffd860;
const SIDES = 12;

/** A drop of fire lying on the lid, its tip away from the camera. */
function flame(size: number, y: number, color: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1);
  shape.quadraticCurveTo(0.75, 0.05, 0.5, -0.45);
  shape.quadraticCurveTo(0, -1, -0.5, -0.45);
  shape.quadraticCurveTo(-0.75, 0.05, 0, 1);
  const g = new THREE.ShapeGeometry(shape, 3).scale(size, size, 1).rotateX(-Math.PI / 2);
  return painted(g.translate(0, y, 0), color);
}

/**
 * A powder barrel on its end: staves by turns lighter and darker, two iron hoops, and a flame painted on the
 * lid, which is the side one sees from above. Vertex colours, for a material that uses them; every other
 * barrel of the game may be a copy of it at another size.
 */
export function barrelGeometry(): THREE.BufferGeometry {
  const { radius: r, height: h } = BARREL_SIZE;
  const side = [0.8, 0.94, 1, 0.94, 0.8].map((wide, k) => new THREE.Vector2(r * wide, (h * k) / 4));
  const staves = paintedBy(new THREE.LatheGeometry(side, SIDES), ({ x, z }) => {
    const nth = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * SIDES);
    return STAVES[nth % STAVES.length];
  });
  const hoop = (y: number, wide: number) =>
    painted(new THREE.CylinderGeometry(r * wide, r * wide, h * 0.1, SIDES, 1, true).translate(0, y, 0), IRON);
  const lid = (y: number) =>
    paintedBy(new THREE.CircleGeometry(r * 0.8, SIDES).rotateX(-Math.PI / 2).translate(0, y, 0), ({ x }) =>
      Math.floor((x / r + 1) * 3) % 2 === 0 ? LID : LID_DARK,
    );
  const rim = painted(
    new THREE.TorusGeometry(r * 0.8, r * 0.07, 4, SIDES).rotateX(Math.PI / 2).translate(0, h, 0),
    IRON,
  );
  // (Seen once it lies on its side.)
  const foot = lid(0).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1));
  const parts = [staves, hoop(h * 0.24, 0.97), hoop(h * 0.76, 0.97), lid(h - 0.02), rim, foot];
  parts.push(flame(r * 0.5, h + 0.005, FLAME), flame(r * 0.24, h + 0.012, HEART));
  for (const part of parts) for (const name of ["uv", "normal"]) part.deleteAttribute(name);
  const barrel = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
  barrel.computeVertexNormals();
  return barrel;
}
