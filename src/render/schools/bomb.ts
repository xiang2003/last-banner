import * as THREE from "three";
import { BOMB } from "../../content/schools";
import type { DraggedBomb } from "../../game/schools/DraggedBomb";
import { paintedBy } from "../camp/solids";
import { RING, Rings } from "./rings";
import { many, plain, popped, show, type SchoolScene, type Spot } from "./scene";

const [IRON, IRON_LIT, BAND, RUST] = [0x3c4450, 0x59636f, 0xe08a2c, 0x7a3c22];
const LINKS = 9;
/** The rope is held this high, and hangs through by so much (m). */
const HAND = 0.85;
const SAG = 0.4;

/** 滾雷: an iron ball with a glowing band rolls after her on its rope; lit, it blinks, and a ring tells how far it will reach. */
export class BombScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly ball = many(ballShape(), plain(), 1);
  private readonly links = many(
    new THREE.BoxGeometry(0.2, 0.08, 0.08),
    new THREE.MeshLambertMaterial({ color: 0xc89a5c }),
    LINKS,
  );
  private readonly spark = many(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe27a }),
    2,
  );
  private readonly rings = new Rings(1);
  private readonly dummy = new THREE.Object3D();
  /** How it has rolled so far. */
  private readonly rolled = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private last = 0;

  constructor(private readonly rule: DraggedBomb) {
    this.group.add(this.ball, this.links, this.spark, this.rings.mesh);
  }

  update(now: number, { x, z }: Spot): void {
    const { rings, links, spark, dummy } = this;
    const { ball } = this.rule;
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    rings.begin(now);
    show(this.ball, ball ? 1 : 0);
    show(links, ball ? LINKS : 0);
    const lit = ball !== null && ball.fuse !== Infinity;
    show(spark, lit ? 2 : 0);
    const { emissive } = this.ball.material as THREE.MeshLambertMaterial;
    if (!ball) return;
    const near = lit ? 1 - Math.max(0, ball.fuse) / BOMB.fuse : 0;
    // It blinks ever faster.
    const hot = lit && (near * near * 9 + near * 3) % 1 < 0.5 ? 0.85 : 0;
    emissive.setRGB(hot, hot * 0.22, 0.02 * hot);
    this.roll(ball.vx, ball.vz, ball.r, dt);
    const r = ball.r * popped(ball.age) * (1 + 0.12 * near * near);
    dummy.position.set(ball.x, r * 0.96, ball.z);
    dummy.quaternion.copy(this.rolled);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    this.ball.setMatrixAt(0, dummy.matrix);
    const way = Math.atan2(ball.z - z, ball.x - x);
    const far = Math.hypot(ball.x - x, ball.z - z);
    dummy.scale.setScalar(1);
    for (let k = 0; k < LINKS; k++) {
      const share = (k + 0.5) / LINKS;
      const out = share * Math.max(0, far - r * 0.8);
      const high = HAND + (r - HAND) * share - SAG * 4 * share * (1 - share) * Math.max(0, 1 - far / 4);
      dummy.position.set(x + Math.cos(way) * out, Math.max(0.06, high), z + Math.sin(way) * out);
      dummy.rotation.set(k % 2 ? 0.8 : 0, -way, 0);
      dummy.updateMatrix();
      links.setMatrixAt(k, dummy.matrix);
    }
    if (!lit) return;
    rings.add(ball.x, ball.z, BOMB.blast.radius, RING.fuse, near);
    for (const k of [0, 1]) {
      dummy.position.set(ball.x, 2 * r + 0.12 + 0.1 * k, ball.z);
      dummy.rotation.set(now * (11 + k * 7), now * 13, k);
      dummy.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(now * 23 + k * 2)));
      dummy.updateMatrix();
      spark.setMatrixAt(k, dummy.matrix);
    }
  }

  private roll(vx: number, vz: number, r: number, dt: number): void {
    const speed = Math.hypot(vx, vz);
    if (speed < 0.05) return;
    this.axis.set(vz / speed, 0, -vx / speed);
    this.rolled.premultiply(this.turn.setFromAxisAngle(this.axis, (speed * dt) / r)).normalize();
  }
}

/** Iron with a hot band round it and a cap at each end, so that one sees it roll. */
function ballShape(): THREE.BufferGeometry {
  return paintedBy(new THREE.SphereGeometry(1, 12, 9), ({ x, y, z }) => {
    const side = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6);
    if (Math.abs(y) < 0.13) return side % 3 === 0 ? RUST : BAND;
    if (Math.abs(y) > 0.86) return BAND;
    return side % 4 === 0 ? IRON_LIT : IRON;
  });
}
