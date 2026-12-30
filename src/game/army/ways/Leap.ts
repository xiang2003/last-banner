import type { Soldier } from "../Soldier";

/** A soldier's jump: over everybody's heads, and out of everybody's reach. */
export class Leap {
  flies = false;
  private fromX = 0;
  private fromZ = 0;
  private toX = 0;
  private toZ = 0;
  private air = 1;
  private high = 0;
  private been = 0;

  /** Off to (x, z), there after `air` seconds, `high` metres up half way. */
  start(s: Soldier, x: number, z: number, air: number, high: number): void {
    this.flies = true;
    this.fromX = s.position.x;
    this.fromZ = s.position.z;
    this.toX = x;
    this.toZ = z;
    this.air = air;
    this.high = high;
    this.been = 0;
    s.aloof = s.walking = true;
  }

  /** On through the air. True as it comes down. */
  step(s: Soldier, dt: number): boolean {
    this.been += dt;
    const t = Math.min(1, this.been / this.air);
    const { position: p } = s;
    p.x = this.fromX + (this.toX - this.fromX) * t;
    p.z = this.fromZ + (this.toZ - this.fromZ) * t;
    p.y = this.high * 4 * t * (1 - t);
    s.face(this.toX - this.fromX, this.toZ - this.fromZ, dt);
    if (t < 1) return false;
    p.y = 0;
    this.flies = false;
    s.aloof = false;
    return true;
  }
}
