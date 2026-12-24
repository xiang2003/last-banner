import { BALL } from "../../content/omens";
import { BALANCE } from "../../content/balance";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/**
 * 蹴鞠, the old game of kickball: a great ball comes down and rolls between the hero and the edge of a
 * pitch that goes where the hero goes. The hero kicks it by running into it, and it bowls the crowd
 * over; the big ones it bounces off. Let it come to rest, and an enemy kicks it back.
 */
export class Ball implements Omen {
  readonly id = "ball";
  x = 0;
  z = 0;
  /** Its way over the ground (m/s). */
  vx = 0;
  vz = 0;
  /** How high it still is, coming down (1 = the top of the sky, 0 = on the ground). */
  high = 1;
  /** An enemy is about to kick it, or has, and it has not met the edge since: it is no friend of ours. */
  theirs = false;
  private aimed = 0;
  private aimX = 0;
  private aimZ = 0;
  private kickAt = 0;
  private rollAt = 0;
  private lastX = 0;
  private lastZ = 0;
  private hitAt = new Float32Array(0);
  private hitUid = new Uint32Array(0);
  private touched = -1;

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  start(c: OmenContext): void {
    const a = c.rng() * Math.PI * 2;
    this.x = c.hx + Math.cos(a) * BALL.ahead;
    this.z = c.hz + Math.sin(a) * BALL.ahead;
    this.lastX = c.hx;
    this.lastZ = c.hz;
    this.hitAt = new Float32Array(c.swarm.capacity);
    this.hitUid = new Uint32Array(c.swarm.capacity);
    c.hazards.strike(c.now, BALL.fall, BALL.hurt, {
      shape: "circle",
      x: this.x,
      z: this.z,
      radius: BALL.crash,
    });
  }

  update(c: OmenContext): void {
    const { dt, t, hx, hz } = c;
    // How the hero runs: the kick takes that with it.
    const runX = dt > 0 ? (hx - this.lastX) / dt : 0;
    const runZ = dt > 0 ? (hz - this.lastZ) / dt : 0;
    this.lastX = hx;
    this.lastZ = hz;
    if (this.high > 0) {
      this.high = Math.max(0, 1 - t / BALL.fall);
      if (this.high === 0) this.crash(c);
      return;
    }
    if (this.aimed > 0) {
      this.aimed -= dt;
      if (this.aimed > 0) return;
      this.vx = this.aimX * BALL.theirs;
      this.vz = this.aimZ * BALL.theirs;
      c.cues?.emit("omenKick", this.x, this.z, 1, Math.atan2(this.vx, this.vz));
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const slower = this.theirs ? 1 : BALL.keeps ** dt;
    this.vx *= slower;
    this.vz *= slower;
    this.edge(c);
    if (!this.theirs) this.kicked(c, runX, runZ);
    if (this.theirs) return;
    if (this.speed >= BALL.fast) this.bowl(c);
    else this.rest(c);
  }

  private crash(c: OmenContext): void {
    c.cues?.emit("omenBall", this.x, this.z, BALL.crash);
    c.swarm.forEachAliveInRadius(this.x, this.z, BALL.crash, (i) => {
      blow(c, this.id, i, BALL.damage * c.baseHp, this.x, this.z);
      c.swarm.shove(i, this.x, this.z, BALL.shove);
    });
  }

  /** The edge of the pitch, which goes with the hero. */
  private edge(c: OmenContext): void {
    const dx = this.x - c.hx;
    const dz = this.z - c.hz;
    const d = Math.hypot(dx, dz);
    if (d <= BALL.pitch) return;
    const [nx, nz] = [dx / d, dz / d];
    this.x = c.hx + nx * BALL.pitch;
    this.z = c.hz + nz * BALL.pitch;
    const out = this.vx * nx + this.vz * nz;
    if (out <= 0) return;
    this.vx = (this.vx - 2 * out * nx) * BALL.bounce;
    this.vz = (this.vz - 2 * out * nz) * BALL.bounce;
    this.theirs = false;
    if (out > 1) c.cues?.emit("omenBounce", this.x, this.z, 0, Math.atan2(nx, nz));
  }

  /** The hero runs into it: off it goes, the way the hero ran. */
  private kicked(c: OmenContext, runX: number, runZ: number): void {
    const dx = this.x - c.hx;
    const dz = this.z - c.hz;
    const d = Math.hypot(dx, dz) || 1e-3;
    if (c.t < this.kickAt || d > BALL.radius + BALANCE.hero.radius + 0.08) return;
    const run = Math.hypot(runX, runZ);
    let wx = dx / d;
    let wz = dz / d;
    if (run > 0.5) {
      wx = wx * 0.6 + (runX / run) * 0.8;
      wz = wz * 0.6 + (runZ / run) * 0.8;
    }
    const w = Math.hypot(wx, wz) || 1;
    this.vx = (wx / w) * BALL.kick;
    this.vz = (wz / w) * BALL.kick;
    this.kickAt = c.t + BALL.rekick;
    this.hitAt.fill(0);
    c.cues?.emit("omenKick", this.x, this.z, 0, Math.atan2(this.vx, this.vz));
  }

  /** It goes over whoever is in its way. */
  private bowl(c: OmenContext): void {
    const { swarm } = c;
    const heading = Math.atan2(this.vx, this.vz);
    if (c.t >= this.rollAt) {
      this.rollAt = c.t + 0.045;
      c.cues?.emit("omenRoll", this.x, this.z, this.speed / BALL.kick, heading);
    }
    swarm.forEachAliveInRadius(this.x, this.z, BALL.radius + 0.15, (i) => {
      if (this.hitUid[i] === swarm.uid[i] && c.t < this.hitAt[i]) return;
      this.hitUid[i] = swarm.uid[i];
      this.hitAt[i] = c.t + BALL.again;
      const force = this.speed / BALL.kick;
      const big = !common(c, i);
      const [ex, ez] = [swarm.x[i], swarm.z[i]];
      blow(c, this.id, i, BALL.damage * (big ? BALL.bumper : 1) * force * c.baseHp, this.x, this.z);
      swarm.shove(i, this.x, this.z, BALL.shove * force);
      c.cues?.emit("omenBowl", ex, ez, force);
      if (big) this.comeOff(ex, ez);
      else {
        this.vx *= BALL.spent;
        this.vz *= BALL.spent;
      }
    });
  }

  /** Off a body too big to bowl over. */
  private comeOff(ex: number, ez: number): void {
    const d = Math.hypot(this.x - ex, this.z - ez) || 1;
    const [nx, nz] = [(this.x - ex) / d, (this.z - ez) / d];
    const into = this.vx * nx + this.vz * nz;
    if (into >= 0) return;
    this.vx = (this.vx - 2 * into * nx) * BALL.bounce;
    this.vz = (this.vz - 2 * into * nz) * BALL.bounce;
  }

  private readonly touch = (i: number) => void (this.touched = i);

  /** It has all but stopped: whoever gets to it first kicks it at the hero. */
  private rest(c: OmenContext): void {
    if (c.t < this.kickAt + 0.5) return;
    this.touched = -1;
    c.swarm.forEachAliveInRadius(this.x, this.z, BALL.radius + 0.2, this.touch);
    if (this.touched < 0 || c.swarm.isRooted(this.touched)) return;
    const dx = c.hx - this.x;
    const dz = c.hz - this.z;
    const d = Math.hypot(dx, dz);
    if (d < BALL.radius + BALANCE.hero.radius) return;
    this.theirs = true;
    this.aimed = BALL.aim;
    this.aimX = dx / d;
    this.aimZ = dz / d;
    this.vx = this.vz = 0;
    c.hazards.strike(c.now, BALL.aim, BALL.hurt, {
      shape: "line",
      x: this.x,
      z: this.z,
      dirX: this.aimX,
      dirZ: this.aimZ,
      width: BALL.width,
      length: d + BALL.pitch,
    });
  }
}
