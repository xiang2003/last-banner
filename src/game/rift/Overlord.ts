import { OVERLORD } from "../../content/rifts";
import { yawToward } from "../angles";
import { ANIM } from "../EnemySwarm";
import { at, between, TAU, type RiftContext, type Spot, type World } from "./world";

/** One of those who have come for the master of the battlefield: the hero, once more. */
export interface Challenger extends Spot {
  /** Another one after every fall. */
  id: number;
  vx: number;
  vz: number;
  /** Which way round him they go. */
  side: number;
  /** How long they take to see where a blow will land (s). */
  slow: number;
  /** When they dare to come up to him again. */
  dares: number;
  /** When they were hit (0: they are on their feet), and which way they fly. */
  hitAt: number;
  dirX: number;
  dirZ: number;
}

/** A blow that has been foretold. */
interface Blow extends Spot {
  wide: number;
  seenAt: number;
  landsAt: number;
}

/** So quickly they turn (1/s). */
const NIMBLE = 9;
const OMEN = 0xb45cff;

/**
 * 換你當王: the hero is the battlefield's master, and those who have come to slay him are the hero, many
 * times over. He strikes where he is going, over and over; they see it coming, as the player always has,
 * and run out of it. Every one he catches leaves a banner behind, and the next one is on the way.
 */
export class Overlord implements World {
  /** The master, among the swarm. */
  uid = 0;
  readonly foes: Challenger[] = [];
  readonly flags: Spot[] = [];
  /** How often he has been struck. */
  stung = 0;
  private readonly blows: Blow[] = [];
  private count = 0;
  /** When the next blow is foretold, and until when he is at the last. */
  private next = 0;
  private busy = 0;
  private walks = false;
  private born = 0;
  private lastX = 0;
  private lastZ = 0;
  private dirX = 0;
  private dirZ = 1;

  start(c: RiftContext): void {
    const { swarm, hx, hz, now, rng } = c;
    this.lastX = hx;
    this.lastZ = hz;
    const i = swarm.spawnAt(hx, hz, 1e9, c.master, hx, hz + 1);
    if (i >= 0) {
      swarm.scale[i] *= OVERLORD.grown;
      swarm.animSpeed[i] = 0;
      this.uid = swarm.uid[i];
    }
    for (let k = 0; k < OVERLORD.foes; k++) {
      const spot = at(c, OVERLORD.from * 0.7, ((k + rng() * 0.6) / OVERLORD.foes) * TAU);
      this.foes.push(this.comer(c, spot, now));
    }
  }

  update(c: RiftContext): void {
    const { swarm, hx, hz, now, t, dt } = c;
    const dx = hx - this.lastX;
    const dz = hz - this.lastZ;
    const step = Math.hypot(dx, dz);
    this.lastX = hx;
    this.lastZ = hz;
    const runs = step > 0.4 * dt;
    if (runs) [this.dirX, this.dirZ] = [dx / step, dz / step];
    const i = swarm.indexOf(this.uid);
    if (i >= 0) {
      // He is wherever the hero is, and nothing pushes him from there.
      swarm.toss(i, hx, hz, 1e-3, 0);
      swarm.yaw[i] = yawToward(this.dirX, this.dirZ);
      if (now >= this.busy && (runs !== this.walks || this.busy > 0)) {
        this.busy = 0;
        this.walks = runs;
        swarm.walk(i);
        swarm.animSpeed[i] *= runs ? OVERLORD.strides : 0;
      }
    }
    this.land(c);
    if (t < 0) this.next = now + OVERLORD.every / 2;
    else if (now >= this.next) this.raise(c, i);
    for (const foe of this.foes) this.go(c, foe);
  }

  /** Whether they are still in the air, and how far along (0–1); past 1 they are gone. */
  flight = (foe: Challenger, now: number): number =>
    foe.hitAt === 0 ? 0 : (now - foe.hitAt) / OVERLORD.flies;

  private comer({ rng }: RiftContext, spot: Spot, now: number): Challenger {
    return {
      ...spot,
      id: ++this.born,
      vx: 0,
      vz: 0,
      side: rng() < 0.5 ? -1 : 1,
      slow: between(rng, ...OVERLORD.slow),
      dares: now + between(rng, ...OVERLORD.dares),
      hitAt: 0,
      dirX: 0,
      dirZ: 0,
    };
  }

  /** He raises his fist; every so often he sweeps all round himself instead. */
  private raise({ swarm, hazards, now, hx, hz }: RiftContext, i: number): void {
    const sweeps = ++this.count % OVERLORD.sweep.every === 0;
    const { wide, warn } = sweeps ? OVERLORD.sweep : OVERLORD.fist;
    const ahead = sweeps ? 0 : OVERLORD.fist.ahead;
    const x = hx + this.dirX * ahead;
    const z = hz + this.dirZ * ahead;
    this.blows.push({ x, z, wide, seenAt: now, landsAt: now + warn });
    hazards.strike(now, warn, 0, { shape: "circle", x, z, radius: wide, color: OMEN });
    this.next = now + OVERLORD.every;
    if (i < 0) return;
    this.busy = now + warn + 0.2;
    swarm.act(i, ANIM.attack, warn + 0.2);
  }

  private land({ now, cues, score }: RiftContext): void {
    for (let k = this.blows.length - 1; k >= 0; k--) {
      const blow = this.blows[k];
      if (now < blow.landsAt) continue;
      this.blows.splice(k, 1);
      cues?.emit("riftCrash", blow.x, blow.z, blow.wide);
      for (const foe of this.foes) {
        if (foe.hitAt > 0) continue;
        const dx = foe.x - blow.x;
        const dz = foe.z - blow.z;
        const d = Math.hypot(dx, dz);
        if (d > blow.wide) continue;
        foe.hitAt = now;
        foe.dirX = d > 1e-3 ? dx / d : this.dirX;
        foe.dirZ = d > 1e-3 ? dz / d : this.dirZ;
        cues?.emit("riftFelled", foe.x, foe.z);
        score(1);
      }
    }
  }

  private go(c: RiftContext, foe: Challenger): void {
    const { now, dt, hx, hz, rng, cues } = c;
    if (foe.hitAt > 0) {
      const u = this.flight(foe, now);
      const flew = Math.min(dt, Math.max(0, foe.hitAt + OVERLORD.flies - (now - dt)));
      foe.x += (foe.dirX * OVERLORD.far * flew) / OVERLORD.flies;
      foe.z += (foe.dirZ * OVERLORD.far * flew) / OVERLORD.flies;
      if (u < 1) return;
      if (foe.vx !== Infinity) {
        // Down: there is only the banner now.
        foe.vx = Infinity;
        this.flags.push({ x: foe.x, z: foe.z });
        if (this.flags.length > OVERLORD.flags) this.flags.shift();
      }
      if (now < foe.hitAt + OVERLORD.flies + OVERLORD.again) return;
      Object.assign(foe, this.comer(c, at(c, OVERLORD.from, rng() * TAU), now));
      return;
    }
    const dx = foe.x - hx;
    const dz = foe.z - hz;
    const d = Math.hypot(dx, dz) || 1e-3;
    let wantX = 0;
    let wantZ = 0;
    const blow = this.blows.find(
      (b) => now >= b.seenAt + foe.slow && Math.hypot(foe.x - b.x, foe.z - b.z) < b.wide + 0.5,
    );
    if (blow) {
      const bx = foe.x - blow.x;
      const bz = foe.z - blow.z;
      const b = Math.hypot(bx, bz);
      wantX = (b > 1e-3 ? bx / b : dx / d) * OVERLORD.flees;
      wantZ = (b > 1e-3 ? bz / b : dz / d) * OVERLORD.flees;
    } else if (now >= foe.dares && dx * this.dirX + dz * this.dirZ < OVERLORD.shy * d) {
      wantX = (-dx / d) * OVERLORD.flees;
      wantZ = (-dz / d) * OVERLORD.flees;
      if (d < OVERLORD.stings) {
        this.stung++;
        this.next = Math.max(this.next, now) + OVERLORD.shaken;
        foe.dares = now + between(rng, ...OVERLORD.dares);
        cues?.emit("riftSting", hx + dx * 0.4, hz + dz * 0.4);
      }
    } else {
      // Out of his reach, and round him.
      const out = Math.max(-1, Math.min(1, OVERLORD.keeps - d));
      wantX = ((dx / d) * out - (dz / d) * foe.side * 0.7) * OVERLORD.pace;
      wantZ = ((dz / d) * out + (dx / d) * foe.side * 0.7) * OVERLORD.pace;
    }
    for (const other of this.foes) {
      const ox = foe.x - other.x;
      const oz = foe.z - other.z;
      const o = Math.hypot(ox, oz);
      if (other === foe || other.hitAt > 0 || o >= OVERLORD.room || o < 1e-3) continue;
      wantX += (ox / o) * OVERLORD.pace;
      wantZ += (oz / o) * OVERLORD.pace;
    }
    const k = 1 - Math.exp(-NIMBLE * dt);
    foe.vx += (wantX - foe.vx) * k;
    foe.vz += (wantZ - foe.vz) * k;
    foe.x += foe.vx * dt;
    foe.z += foe.vz * dt;
  }

  /** After the nearest of them. */
  lure({ hx, hz }: RiftContext): Spot | null {
    let best: Spot | null = null;
    let least = Infinity;
    for (const foe of this.foes) {
      const d = Math.hypot(foe.x - hx, foe.z - hz);
      if (foe.hitAt > 0 || d >= least) continue;
      least = d;
      best = foe;
    }
    return best;
  }
}
