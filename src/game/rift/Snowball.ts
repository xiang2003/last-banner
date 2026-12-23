import * as THREE from "three";
import { SNOW } from "../../content/rifts";
import type { Heading } from "../EnemySwarm";
import { at, between, each, follow, TAU, type RiftContext, type Spot, type World } from "./world";

/** A fire with its guests sitting round it. */
export interface Camp extends Spot {
  lit: boolean;
  /** Guests still there. */
  left: number;
}

/** One who sticks to the ball: whose likeness, and where on it (a direction in the ball's own frame). */
export interface Stuck extends Spot {
  kind: number;
  y: number;
  seed: number;
}

const AXIS = new THREE.Vector3();
const STEP = new THREE.Quaternion();
const SPOT = new THREE.Vector3();

/**
 * 滾雪球: the hero runs on top of a ball of snow. Whoever it rolls over sticks to it, and it grows; but
 * they sit round their fires, and a fire takes a good part of it away again.
 */
export class Snowball implements World {
  x = 0;
  z = 0;
  /** How it has rolled. */
  readonly turn = new THREE.Quaternion();
  readonly stuck: Stuck[] = [];
  readonly camps: Camp[] = [];
  /** What it has picked up, in bodies. */
  private snow = 0;
  private rolled = 0;
  private readonly homes = new Map<number, Camp>();
  private c!: RiftContext;

  /** How big it is (m, its radius). */
  get r(): number {
    return Math.min(SNOW.most, Math.sqrt(SNOW.start ** 2 + SNOW.grows * this.snow));
  }

  start(c: RiftContext): void {
    this.c = c;
    this.x = c.hx;
    this.z = c.hz;
    for (let k = 0; k < SNOW.camps; k++) this.pitch(c, ((k + c.rng() * 0.5) / SNOW.camps) * TAU);
  }

  update(c: RiftContext): void {
    const { swarm, hx, hz, cues, t } = c;
    this.roll(hx - this.x, hz - this.z);
    follow(c, SNOW.lost);
    if (t < 0) return;
    if (this.rolled >= SNOW.trail) {
      this.rolled %= SNOW.trail;
      this.snow++;
      cues?.emit("riftRoll", hx, hz, this.r);
    }
    const { camps } = this;
    for (let k = camps.length - 1; k >= 0; k--) {
      const camp = camps[k];
      const d = Math.hypot(camp.x - hx, camp.z - hz);
      if (camp.lit && d < this.r * SNOW.sinks + SNOW.fire) this.melt(c, camp);
      if (d > SNOW.lost || (camp.left <= SNOW.few && d > SNOW.far)) camps.splice(k, 1);
    }
    while (camps.length < SNOW.camps) this.pitch(c, c.rng() * TAU);
    each(swarm, (i) => {
      if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) < this.r + SNOW.sticks) this.take(c, i);
    });
  }

  private roll(dx: number, dz: number): void {
    this.x += dx;
    this.z += dz;
    const d = Math.hypot(dx, dz);
    if (d < 1e-5) return;
    this.rolled += d;
    this.turn.premultiply(STEP.setFromAxisAngle(AXIS.set(dz / d, 0, -dx / d), d / this.r)).normalize();
  }

  /** It takes hold low on the ball, on the side it was met. */
  private take({ swarm, cues, score }: RiftContext, i: number): void {
    const dx = swarm.x[i] - this.x;
    const dz = swarm.z[i] - this.z;
    const d = Math.hypot(dx, dz) || 1;
    SPOT.set(dx / d, -0.3, dz / d).normalize();
    SPOT.applyQuaternion(STEP.copy(this.turn).invert());
    this.stuck.push({ kind: swarm.kind[i], seed: swarm.uid[i], x: SPOT.x, y: SPOT.y, z: SPOT.z });
    // (Those who came first are deep in the snow by now.)
    if (this.stuck.length > SNOW.shown) this.stuck.shift();
    const home = this.homes.get(swarm.uid[i]);
    if (home) home.left--;
    this.homes.delete(swarm.uid[i]);
    cues?.emit("riftStick", swarm.x[i], swarm.z[i], this.r);
    swarm.dismiss(i);
    this.snow++;
    score(1);
  }

  private melt({ cues }: RiftContext, camp: Camp): void {
    camp.lit = false;
    this.snow *= 1 - SNOW.melts;
    this.stuck.splice(0, Math.floor(this.stuck.length * SNOW.melts));
    cues?.emit("riftMelt", camp.x, camp.z, this.r);
  }

  /** Another fire, and those who warm themselves at it. */
  private pitch(c: RiftContext, a: number): void {
    const { swarm, rng, crowd } = c;
    let spot = at(c, SNOW.far, a);
    for (let k = 0; k < 8; k++) {
      spot = at(c, between(rng, SNOW.near, SNOW.far), a + (k * TAU) / 8);
      if (this.camps.every((o) => Math.hypot(o.x - spot.x, o.z - spot.z) > SNOW.apart)) break;
    }
    const camp: Camp = { ...spot, lit: true, left: 0 };
    this.camps.push(camp);
    for (let k = 0; k < SNOW.guests; k++) {
      const b = ((k + rng() * 0.6) / SNOW.guests) * TAU;
      const d = between(rng, ...SNOW.ring);
      const kind = crowd[Math.floor(rng() * crowd.length)];
      const i = swarm.spawnAt(camp.x + Math.cos(b) * d, camp.z + Math.sin(b) * d, 1e6, kind, camp.x, camp.z);
      if (i < 0) return;
      swarm.hasten(i, SNOW.runs / swarm.speedOf(i));
      this.homes.set(swarm.uid[i], camp);
      camp.left++;
    }
  }

  /** They sit there until they see it coming. */
  heading(i: number, way: Heading): void {
    const { swarm, hx, hz } = this.c;
    if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) < this.r + SNOW.sees) {
      way.x = -way.x;
      way.z = -way.z;
      return;
    }
    const home = this.homes.get(swarm.uid[i]);
    way.x = home ? (home.x - swarm.x[i]) * 0.01 : 0;
    way.z = home ? (home.z - swarm.z[i]) * 0.01 : 0;
  }

  /** The nearest who does not sit behind a fire. */
  lure({ swarm, hx, hz }: RiftContext): Spot | null {
    let best: Spot | null = null;
    let least = Infinity;
    each(swarm, (i) => {
      const x = swarm.x[i];
      const z = swarm.z[i];
      const d = Math.hypot(x - hx, z - hz);
      let cost = d;
      for (const camp of this.camps) {
        if (!camp.lit) continue;
        // How near the way there passes the fire.
        const along = Math.max(
          0,
          Math.min(1, ((camp.x - hx) * (x - hx) + (camp.z - hz) * (z - hz)) / (d * d || 1)),
        );
        const off = Math.hypot(hx + (x - hx) * along - camp.x, hz + (z - hz) * along - camp.z);
        if (off < this.r * SNOW.sinks + SNOW.fire + 0.3) cost += 6;
      }
      if (cost < least) {
        least = cost;
        best = { x, z };
      }
    });
    return best;
  }
}
