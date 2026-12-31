import * as THREE from "three";
import { CONFIG } from "../../config";
import type { PixelArt } from "../../content/icons";
import { asSign } from "../signLayer";
import { many } from "./scene";

/** One dot of a sign, as large as the marks over elites' heads have theirs (m). */
const DOT = 0.09;

/** A drawing cut out of light, dot by dot, its middle at the origin: it faces the battlefield's camera. */
export function artShape({ rows, palette }: PixelArt, dot = DOT): THREE.BufferGeometry {
  const places: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  const [w, h] = [rows[0].length, rows.length];
  rows.forEach((row, y) => {
    // (Dots of one colour side by side are one piece.)
    for (let x = 0; x < w;) {
      const key = row[x];
      let end = x + 1;
      while (end < w && row[end] === key) end++;
      const hex = palette[key];
      if (hex !== undefined) {
        const [l, r] = [(x - w / 2) * dot, (end - w / 2) * dot];
        const [up, down] = [(h / 2 - y) * dot, (h / 2 - y - 1) * dot];
        places.push(l, down, 0, r, down, 0, r, up, 0, l, down, 0, r, up, 0, l, up, 0);
        color.setHex(hex);
        for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b);
      }
      x = end;
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  shape.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return shape.rotateX(-THREE.MathUtils.degToRad(CONFIG.cameraPitchDeg));
}

/** Up to `most` copies of a drawing, seen over whatever stands there. */
export function signs(art: PixelArt, most: number, dot?: number): THREE.InstancedMesh {
  const mesh = many(
    artShape(art, dot),
    new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
    most,
  );
  mesh.renderOrder = 30;
  return asSign(mesh);
}
