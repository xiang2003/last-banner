import * as THREE from "three";
import { BALL } from "../../content/lands/frost/ways";
import type { EnemySwarm } from "../../game/EnemySwarm";
import type { Ball } from "../../game/enemies/frost/Snowballs";
import { GhostCrowd } from "../GhostCrowd";
import { ballMesh } from "../SnowballView";

/** Balls drawn at most (one giant rolls one at a time). */
const MOST = 3;
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
/** How deep it lies in the snow, and how deep they are in the ball (shares of its radius). */
const SUNK = 0.08;
const DEEP = 0.2;

/** 雪山蠻王's snowballs, and whoever has been rolled up in them, head first. Reads the rules only. */
export class BallView {
  readonly group = new THREE.Group();
  /** Their shadows (size 0: none). */
  readonly shadows = Array.from({ length: MOST }, () => ({ x: 0, z: 0, size: 0 }));
  private readonly balls = Array.from({ length: MOST }, ballMesh);
  private readonly crowd: GhostCrowd;
  private readonly axis = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();

  constructor(
    swarm: EnemySwarm,
    private readonly source: { readonly balls: readonly Ball[] },
  ) {
    this.crowd = new GhostCrowd(swarm, MOST * BALL.swallows, true);
    this.group.add(...this.balls, this.crowd.group);
    this.group.visible = false;
  }

  update(): void {
    const { balls } = this.source;
    if (balls.length === 0 && !this.group.visible) return;
    this.group.visible = balls.length > 0;
    this.crowd.begin();
    this.balls.forEach((mesh, k) => {
      const ball = k < balls.length ? balls[k] : null;
      mesh.visible = ball !== null && ball.r > 0.02;
      this.shadows[k].size = ball ? ball.r * 2.2 : 0;
      if (ball) this.draw(mesh, ball, k);
    });
    this.crowd.commit();
  }

  private draw(mesh: THREE.Mesh, ball: Ball, k: number): void {
    const { axis, dir, turn, q, m } = this;
    const { x, z, r, dirX, dirZ } = ball;
    const y = r * (1 - SUNK);
    this.shadows[k].x = x;
    this.shadows[k].z = z;
    // How often a ball has turned that has grown so much for every metre it has rolled.
    const grows = (BALL.to - BALL.from) / ball.lane;
    axis.set(dirZ, 0, -dirX);
    turn.setFromAxisAngle(axis, Math.log(1 + (grows * ball.gone) / BALL.from) / grows);
    mesh.position.set(x, y, z);
    mesh.quaternion.copy(turn);
    mesh.scale.setScalar(Math.max(0.01, r));
    ball.inside.forEach(({ kind, uid }, n) => {
      // One after the other round the ball, a little to this side and to that: each comes over the top.
      const a = (n * TAU) / BALL.swallows;
      const side = n % 2 === 0 ? 0.45 : -0.45;
      dir
        .set(dirX * Math.sin(a) + dirZ * side, Math.cos(a), dirZ * Math.sin(a) - dirX * side)
        .normalize()
        .applyQuaternion(turn);
      if (y + dir.y * r < -0.3) return;
      m.makeRotationFromQuaternion(q.setFromUnitVectors(UP, dir));
      dir.multiplyScalar(r * (1 - DEEP));
      this.crowd.place(kind, m.setPosition(x + dir.x, y + dir.y, z + dir.z), uid * 0.37);
    });
  }
}
