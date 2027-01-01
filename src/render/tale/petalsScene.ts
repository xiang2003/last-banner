import * as THREE from "three";
import { PETALS } from "../../content/tales";
import type { Petals } from "../../game/tale/stories/petals";
import { groundRing } from "../groundLight";
import { ground, Many, type SceneContext, type TaleScene } from "./kit";

const LEAVES = 6;
const LIES = 26;
/** How long a flower opens before its beat (s). */
const OPENS = 1.5;

/** One petal, lying out from the middle. */
function petal(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.1, 0);
  shape.quadraticCurveTo(0.5, 0.42, 1, 0);
  shape.quadraticCurveTo(0.5, -0.42, 0.1, 0);
  return new THREE.ShapeGeometry(shape, 4).rotateX(-Math.PI / 2);
}

const RIPE = [0xff5c9a, 0xff8a5c, 0xffc24a, 0xc87aff].map((c) => new THREE.Color(c));
const WILTED = new THREE.Color(0x3c3a46);
const WHITE = new THREE.Color(0xffffff);

/** 花步: a clearing for a stage, and the flowers of the dance. */
export class PetalsScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly floor;
  private readonly leaves = new Many(
    petal(),
    (PETALS.ahead + LIES + 1) * LEAVES,
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  private readonly hearts = new Many(
    new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8),
    PETALS.ahead + LIES + 1,
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
  );
  /** The ring that closes round the next flowers: when it is on them, it is time. */
  private readonly rings = Array.from({ length: PETALS.ahead }, () => groundRing(0.9, 0.9));
  private readonly reach = groundRing(0.94, 0.8);
  private readonly color = new THREE.Color();

  constructor(
    private readonly story: Petals,
    private readonly c: SceneContext,
  ) {
    this.floor = ground(
      80,
      80,
      0.017,
      /* glsl */ `
      void main() {
        float d = length(vAt) + 0.8 * taleNoise(vAt * 0.8);
        float n = taleNoise(vAt * 1.4);
        // Moonlit grass, mown in rings for the dance; the dark of the wood beyond.
        float ring = step(0.5, fract(d * 0.28));
        vec3 lawn = mix(vec3(0.085, 0.155, 0.125), vec3(0.115, 0.2, 0.155), ring);
        lawn += vec3(0.02, 0.03, 0.02) * step(0.62, n);
        vec3 wood = mix(vec3(0.03, 0.055, 0.05), vec3(0.045, 0.08, 0.065), step(0.5, n));
        float edge = step(${(PETALS.field + 2.6).toFixed(1)}, d);
        vec3 c = mix(lawn, wood, edge);
        // White clover here and there.
        float dot = step(0.985, taleHash(floor(vAt * 9.0)));
        c = mix(c, vec3(0.5, 0.56, 0.52), dot * 0.75 * (1.0 - edge));
        gl_FragColor = vec4(c, 1.0);
      }`,
    );
    this.reach.position.y = 0.07;
    this.group.add(this.floor, this.leaves.mesh, this.hearts.mesh, this.reach, ...this.rings);
  }

  /** A flower, `open` (0–1) and turned a little. */
  private flower(x: number, z: number, open: number, size: number, color: THREE.Color, turn: number): void {
    const { leaves, hearts } = this;
    for (let k = 0; k < LEAVES; k++) {
      leaves.put(
        x,
        0.09 + 0.012 * (k % 2),
        z,
        turn + (k * Math.PI * 2) / LEAVES,
        Math.max(0.01, size * open),
      );
      leaves.tint(color);
    }
    hearts.put(x, 0.11, z, turn, Math.max(0.01, size * (0.5 + 0.5 * open)));
  }

  update(t: number): void {
    const { story, color, leaves, hearts } = this;
    const { x, z } = this.c.hero.position;
    this.floor.position.set(x, 0.017, z);
    leaves.begin();
    hearts.begin();
    const { steps, due, clock } = story;
    for (let k = Math.max(0, due - LIES); k < due; k++) {
      // What has been danced stays lying there, and what was missed is wilted.
      const step = steps[k];
      const old = (due - k) / LIES;
      const since = clock - step.at;
      const pop = step.hit ? 1 + 0.5 * Math.max(0, 1 - since * 3) : 1;
      color.copy(step.hit ? RIPE[(k >> 3) % RIPE.length] : WILTED).multiplyScalar(0.75 - 0.5 * old);
      this.flower(step.x, step.z, 1, (step.hit ? 0.72 : 0.42) * pop * (1 - 0.3 * old), color, k);
    }
    this.rings.forEach((ring, n) => {
      const step = steps[due + n];
      ring.visible = step !== undefined;
      if (!step) return;
      const left = step.at - clock;
      const near = Math.max(0, 1 - left / OPENS);
      color.copy(RIPE[((due + n) >> 3) % RIPE.length]);
      if (n === 0) color.lerp(WHITE, 0.25 + 0.2 * Math.sin(t * 16));
      else color.multiplyScalar(0.62 - 0.13 * n);
      this.flower(
        step.x,
        step.z,
        n === 0 ? 0.6 + 0.4 * near : 0.35 + 0.3 * near,
        n === 0 ? 1.15 : 0.95,
        color,
        due + n + (1 - near) * 1.2,
      );
      // It closes from without, and lies on the flower when the beat comes.
      ring.visible = n < 2 && left < 2.2;
      ring.position.set(step.x, 0.08, step.z);
      ring.scale.setScalar(PETALS.near * (1 + Math.max(0, left) * 1.25));
      ring.material.color.copy(color);
      ring.material.opacity = n === 0 ? 0.95 : 0.4;
    });
    leaves.end();
    hearts.end();
    const since = t - story.ringAt;
    this.reach.visible = since >= 0 && since < 0.45;
    if (this.reach.visible) {
      const k = since / 0.45;
      this.reach.position.set(x, 0.07, z);
      this.reach.scale.setScalar(Math.max(0.01, PETALS.reach * (1 - (1 - k) ** 3)));
      this.reach.material.opacity = 0.85 * (1 - k);
      this.reach.material.color.copy(RIPE[0]);
    }
  }
}
