import * as THREE from "three";
import { STITCHED } from "../../content/schools";
import { SEWN, Stitched } from "../../game/schools/Stitched";
import type { GhostCrowd } from "../GhostCrowd";
import { RING, Rings } from "./rings";
import type { SchoolScene } from "./scene";

/** The light it is seen in: deep shadows, for it is flesh and no ghost. */
export const PATCHED = [0.1, 2.1] as const;
const SKIN = new THREE.Color(0xa8e07a);
const PATCHES = [0xc89ae8, 0xe8c890, 0x8cd0c0].map((hex) => new THREE.Color(hex));
const BLAZE = new THREE.Color(0xf8ffd0);
/** Where on its body the parts are sewn on: x, y, z (its left, up, behind it; of its size), pitch, roll, size. */
const SEAMS: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.4, 1.15, 0.05, 0.2, 1.15, 0.58],
  [0.4, 1.2, 0.05, 0.2, -1.15, 0.58],
  [0, 0.95, 0.32, -1, 0.2, 0.62],
  [0.34, 0.55, 0.08, 0, -1.7, 0.5],
  [-0.34, 0.5, 0.08, 0, 1.7, 0.5],
  [0.12, 1.5, 0.02, -0.2, -0.3, 0.5],
  [-0.24, 1.3, 0.28, -0.8, 0.7, 0.54],
  [0.24, 1.35, 0.28, -0.8, -0.7, 0.54],
  [0, 0.85, -0.3, 0.9, 0, 0.44],
];
/** It climbs out of the ground in so long, and lunges for so long when it strikes (s). */
const CLIMBS = 0.7;
const LUNGE = 0.3;
/** Seconds before its end that it begins to swell. */
const SWELLS = 1.6;

/** 縫屍: one of the fallen, grown large, with others sewn on to it wherever there was room. */
export class StitchedScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(1);
  private readonly body = new THREE.Matrix4();
  private readonly part = new THREE.Matrix4();
  private readonly turn = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly q = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(
    private readonly rule: Stitched,
    private readonly crowd: GhostCrowd,
  ) {
    this.group.add(crowd.group, this.rings.mesh);
  }

  update(now: number): void {
    const { rule, crowd, rings, body, part, turn, q, at, scale, color } = this;
    const { monster } = rule;
    rings.begin(now);
    crowd.begin();
    if (monster) {
      const { x, z, yaw, kind, sewn, age, grown, struck, holds, parts } = monster;
      const up = Math.min(1, age / CLIMBS);
      const end = Math.max(0, 1 - holds / SWELLS);
      const swells = 0.16 * Math.sin(Math.min(1, grown / 0.35) * Math.PI) + 0.22 * end;
      const size = Stitched.size(monster) * (1 + swells);
      const lunge = struck < LUNGE ? Math.sin((struck / LUNGE) * Math.PI) : 0;
      const blaze = end > 0 ? end * (0.5 + 0.5 * Math.sin(now * 30)) : 0;
      turn.set(-0.55 * lunge, yaw, 0.05 * Math.sin(now * 5));
      at.set(x, -1.7 * size * (1 - up) ** 2, z);
      body.compose(at, q.setFromEuler(turn), scale.setScalar(size));
      this.paint(crowd.place(kind, body, 0.3), color.copy(SKIN).lerp(BLAZE, blaze));
      for (let k = 0; k < sewn.length; k++) {
        const [px, py, pz, pitch, roll, s] = SEAMS[k % SEAMS.length];
        turn.set(pitch, 0.4 * Math.sin(now * 3 + k), roll);
        part.compose(at.set(px, py, pz), q.setFromEuler(turn), scale.setScalar(s));
        part.premultiply(body);
        this.paint(
          crowd.place(sewn[k], part, k * 0.37),
          color.copy(PATCHES[k % PATCHES.length]).lerp(BLAZE, blaze),
        );
      }
      const most = STITCHED.holds + STITCHED.longer * Math.min(parts, SEWN);
      if (up === 1) rings.add(x, z, 0.72 * size, RING.holds, Math.min(1, holds / most));
    }
    crowd.commit();
  }

  private paint(where: ReturnType<GhostCrowd["place"]>, { r, g, b }: THREE.Color): void {
    where?.setXYZW(this.crowd.placed, r, g, b, 1);
  }
}
