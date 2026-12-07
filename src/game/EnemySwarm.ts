import * as THREE from "three";
import {
  VAT_ANIM_ATTRIBUTE,
  VAT_FX_ATTRIBUTE,
  createVatMaterial,
  type VatClip,
  type VatData,
} from "../render/vat";
import { defaultRng, type Rng } from "../util/rng";
import { turnToward, yawToward } from "./angles";
import { SpatialHash } from "./SpatialHash";

export interface SwarmOptions {
  capacity: number;
  radius: number;
  speedMin: number;
  speedMax: number;
  spawnRadiusMin: number;
  spawnRadiusMax: number;
  despawnRadius: number;
  /** Clip speed at which the walk animation's stride matches its movement speed. */
  clipSpeed: number;
  /** Team colour of this swarm's trim (degrees); see render/teamColor.ts. */
  teamHue: number;
  /** Baked clip names. */
  walkClip: string;
  deathClip: string;
  deathClipSpeed: number;
  /** Seconds a corpse stays (the death clip plays, then it sinks away). */
  corpseTime: number;
  /** Speed (m/s) added away from the attacker on every hit. */
  knockback: number;
  flashTime: number;
  rng?: Rng;
}

/**
 * Other bodies the swarm cannot walk through (the hero's soldiers). The swarm pushes enemies out
 * of each circle and counts, per blocker, the living enemies touching it.
 */
export interface Blockers {
  count: number;
  x: Float32Array;
  z: Float32Array;
  radius: Float32Array;
  /** Written by `update`: enemies within contact reach of each blocker. */
  touching: Uint16Array;
}

const STEER_RATE = 6;
const TURN_RATE = 10;
/** Velocity gained per metre of overlap with neighbours. */
const SEPARATION = 5;
/**
 * Share of the remaining overlap removed by moving the enemy directly each frame. Velocity alone
 * loses to a crowd all pushing toward the hero; this relaxation keeps bodies from sinking in.
 */
const RELAX = 0.5;
/** How quickly a corpse's knock-back slide stops (per second). */
const CORPSE_FRICTION = 6;
const SINK_TIME = 0.4;
const SINK_DEPTH = 1.0;
const MAX_NEAREST = 64;

const ALIVE = 0;
const DYING = 1;

/**
 * One enemy type drawn as a single VAT InstancedMesh. Simulation state lives in flat typed arrays
 * (structure of arrays) and nothing is allocated per frame.
 *
 * Indices `0..count-1` are instances in use, alive or dying. Removing one moves the last instance
 * into its slot, so an index is only valid until the next `update`.
 */
export class EnemySwarm {
  readonly mesh: THREE.InstancedMesh;
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly hp: Float32Array;
  private readonly vx: Float32Array;
  private readonly vz: Float32Array;
  private readonly yaw: Float32Array;
  private readonly speed: Float32Array;
  private readonly scale: Float32Array;
  private readonly state: Uint8Array;
  private readonly corpseUntil: Float32Array;
  private readonly anim: THREE.InstancedBufferAttribute;
  private readonly fx: THREE.InstancedBufferAttribute;
  private readonly grid: SpatialHash;
  private readonly walk: VatClip;
  private readonly death: VatClip;
  private readonly rng: Rng;
  // Query scratch: hits collected before callbacks run, and a stamp per instance to skip
  // duplicates when two cells of a query share a hash bucket.
  private readonly hits: Int32Array;
  private readonly stamp: Uint32Array;
  private query = 0;
  private readonly nearestDist = new Float32Array(MAX_NEAREST);
  /** Every per-instance float array, so swap-remove copies them without allocating. */
  private readonly columns: Float32Array[];

  /** Instances in use (alive + dying). */
  count = 0;
  /** Living enemies (can be hit, deal contact damage). */
  alive = 0;
  /** Called once when an enemy dies, at its position. */
  onDeath?: (x: number, z: number) => void;

  constructor(
    vat: VatData,
    private readonly time: THREE.IUniform<number>,
    private readonly opts: SwarmOptions,
  ) {
    const cap = opts.capacity;
    const walk = vat.clips.get(opts.walkClip);
    const death = vat.clips.get(opts.deathClip);
    if (!walk || !death) throw new Error(`EnemySwarm: ${opts.walkClip} / ${opts.deathClip} were not baked`);
    this.walk = walk;
    this.death = death;
    this.rng = opts.rng ?? defaultRng;
    this.x = new Float32Array(cap);
    this.z = new Float32Array(cap);
    this.hp = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vz = new Float32Array(cap);
    this.yaw = new Float32Array(cap);
    this.speed = new Float32Array(cap);
    this.scale = new Float32Array(cap);
    this.state = new Uint8Array(cap);
    this.corpseUntil = new Float32Array(cap);
    this.hits = new Int32Array(cap);
    this.stamp = new Uint32Array(cap);
    this.grid = new SpatialHash(opts.radius * 2.5, cap);
    this.columns = [
      this.x,
      this.z,
      this.hp,
      this.vx,
      this.vz,
      this.yaw,
      this.speed,
      this.scale,
      this.corpseUntil,
    ];

    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    this.fx.setUsage(THREE.DynamicDrawUsage);
    vat.geometry.setAttribute(VAT_ANIM_ATTRIBUTE, this.anim);
    vat.geometry.setAttribute(VAT_FX_ATTRIBUTE, this.fx);

    this.mesh = new THREE.InstancedMesh(
      vat.geometry,
      createVatMaterial(vat, time, { teamHue: opts.teamHue }),
      cap,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances spread over the whole arena; bounds would be stale every frame.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  get capacity(): number {
    return this.opts.capacity;
  }

  isAlive(i: number): boolean {
    return i < this.count && this.state[i] === ALIVE;
  }

  /** Add one enemy on the spawn ring around (cx, cz). Returns its index, or -1 when full. */
  spawn(cx: number, cz: number, hp: number): number {
    if (this.count >= this.opts.capacity) return -1;
    const i = this.count++;
    const { spawnRadiusMin: r0, spawnRadiusMax: r1, speedMin, speedMax } = this.opts;
    this.placeOnRing(i, cx, cz, r0 + this.rng() * (r1 - r0));
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.speed[i] = speedMin + this.rng() * (speedMax - speedMin);
    this.scale[i] = 0.94 + this.rng() * 0.12;
    this.hp[i] = hp;
    this.state[i] = ALIVE;
    // Start the walk cycle at a random point so the crowd does not march in lockstep.
    this.setAnim(i, this.walk, this.time.value - this.rng() * this.walk.duration, this.walkSpeed(i));
    this.setFx(i, 1, 0);
    this.alive++;
    this.mesh.count = this.count;
    return i;
  }

  /** Remove every enemy at once (new run). */
  clear(): void {
    this.count = 0;
    this.alive = 0;
    this.mesh.count = 0;
  }

  /**
   * Hit enemy `i` for `amount`, knocking it away from (fromX, fromZ).
   * Returns true when this hit killed it.
   */
  damage(i: number, amount: number, fromX: number, fromZ: number): boolean {
    if (!this.isAlive(i)) return false;
    const now = this.time.value;
    this.hp[i] -= amount;

    const dx = this.x[i] - fromX;
    const dz = this.z[i] - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.vx[i] += (dx / d) * this.opts.knockback;
    this.vz[i] += (dz / d) * this.opts.knockback;

    if (this.hp[i] > 0) {
      this.setFx(i, 1, now + this.opts.flashTime);
      return false;
    }
    this.state[i] = DYING;
    this.corpseUntil[i] = now + this.opts.corpseTime;
    this.alive--;
    this.setAnim(i, this.death, now, this.opts.deathClipSpeed);
    this.setFx(i, 0, now + this.opts.flashTime);
    this.onDeath?.(this.x[i], this.z[i]);
    return true;
  }

  /** Call `fn(i)` for every living enemy within `r` of (x, z). Damaging inside `fn` is safe. */
  forEachAliveInRadius(x: number, z: number, r: number, fn: (i: number) => void): void {
    const { grid, stamp, hits } = this;
    const id = ++this.query;
    const r2 = r * r;
    let n = 0;
    for (let cx = grid.cell(x - r), cx1 = grid.cell(x + r); cx <= cx1; cx++) {
      for (let cz = grid.cell(z - r), cz1 = grid.cell(z + r); cz <= cz1; cz++) {
        for (let j = grid.head[grid.bucket(cx, cz)]; j !== -1; j = grid.next[j]) {
          if (stamp[j] === id || j >= this.count || this.state[j] !== ALIVE) continue;
          stamp[j] = id;
          const dx = this.x[j] - x;
          const dz = this.z[j] - z;
          if (dx * dx + dz * dz <= r2) hits[n++] = j;
        }
      }
    }
    // Callbacks run after the walk, so a kill inside `fn` cannot disturb it.
    for (let k = 0; k < n; k++) fn(hits[k]);
  }

  /** True if any living enemy is within `r` of (x, z). Allocation-free, for per-frame hit tests. */
  anyAliveInRadius(x: number, z: number, r: number): boolean {
    const grid = this.grid;
    const r2 = r * r;
    for (let cx = grid.cell(x - r), cx1 = grid.cell(x + r); cx <= cx1; cx++) {
      for (let cz = grid.cell(z - r), cz1 = grid.cell(z + r); cz <= cz1; cz++) {
        for (let j = grid.head[grid.bucket(cx, cz)]; j !== -1; j = grid.next[j]) {
          if (j >= this.count || this.state[j] !== ALIVE) continue;
          const dx = this.x[j] - x;
          const dz = this.z[j] - z;
          if (dx * dx + dz * dz <= r2) return true;
        }
      }
    }
    return false;
  }

  /**
   * Fill `out` with up to `k` (≤ 64) living enemies nearest to (x, z) within `maxRange`,
   * nearest first. Returns how many were found.
   */
  nearestAlive(x: number, z: number, k: number, maxRange: number, out: Int32Array): number {
    k = Math.min(k, MAX_NEAREST, out.length);
    const dist = this.nearestDist;
    const max2 = maxRange * maxRange;
    let found = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== ALIVE) continue;
      const dx = this.x[i] - x;
      const dz = this.z[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > max2) continue;
      let p: number;
      if (found < k) p = found++;
      else if (d2 < dist[k - 1]) p = k - 1;
      else continue;
      // Insertion into the short sorted list.
      while (p > 0 && dist[p - 1] > d2) {
        dist[p] = dist[p - 1];
        out[p] = out[p - 1];
        p--;
      }
      dist[p] = d2;
      out[p] = i;
    }
    return found;
  }

  /**
   * Step the simulation. Returns how many living enemies touch the hero (within `contactReach`
   * beyond the keep-out ring); per-blocker contacts go to `blockers.touching`.
   */
  update(
    dt: number,
    hx: number,
    hz: number,
    heroRadius: number,
    contactReach: number,
    blockers?: Blockers,
  ): number {
    const now = this.time.value;
    this.removeExpiredCorpses(now);

    const { x, z, vx, vz, yaw, speed, grid, state } = this;
    const n = this.count;
    const r = this.opts.radius;
    const minD = r * 2;
    const minD2 = minD * minD;
    const keepOut = heroRadius + r;
    const touch2 = (keepOut + contactReach) ** 2;
    const despawn2 = this.opts.despawnRadius ** 2;
    const steer = 1 - Math.exp(-dt * STEER_RATE);
    const turn = 1 - Math.exp(-dt * TURN_RATE);
    const friction = Math.exp(-dt * CORPSE_FRICTION);
    let touching = 0;
    const nb = blockers?.count ?? 0;
    if (blockers) blockers.touching.fill(0, 0, nb);

    grid.clear();
    for (let i = 0; i < n; i++) if (state[i] === ALIVE) grid.insert(i, x[i], z[i]);

    for (let i = 0; i < n; i++) {
      if (state[i] !== ALIVE) {
        // Corpses slide out their knock-back and stop.
        vx[i] *= friction;
        vz[i] *= friction;
        x[i] += vx[i] * dt;
        z[i] += vz[i] * dt;
        continue;
      }
      let dx = hx - x[i];
      let dz = hz - z[i];
      const d2 = dx * dx + dz * dz;
      if (d2 > despawn2) {
        // Left far behind: bring it back on the ring instead of letting it walk forever.
        const { spawnRadiusMin: r0, spawnRadiusMax: r1 } = this.opts;
        this.placeOnRing(i, hx, hz, r0 + this.rng() * (r1 - r0));
        continue;
      }
      const dist = Math.sqrt(d2) || 1e-4;
      dx /= dist;
      dz /= dist;
      let wantX = dx * speed[i];
      let wantZ = dz * speed[i];

      // Separation from neighbours in the 3×3 cells around this enemy.
      let px = 0;
      let pz = 0;
      const cx = grid.cell(x[i]);
      const cz = grid.cell(z[i]);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          for (let j = grid.head[grid.bucket(cx + ox, cz + oz)]; j !== -1; j = grid.next[j]) {
            if (j === i) continue;
            const ax = x[i] - x[j];
            const az = z[i] - z[j];
            const e2 = ax * ax + az * az;
            if (e2 >= minD2 || e2 < 1e-8) continue;
            const e = Math.sqrt(e2);
            const push = (minD - e) / e;
            px += ax * push;
            pz += az * push;
          }
        }
      }
      wantX += px * SEPARATION;
      wantZ += pz * SEPARATION;

      vx[i] += (wantX - vx[i]) * steer;
      vz[i] += (wantZ - vz[i]) * steer;
      x[i] += vx[i] * dt + px * RELAX;
      z[i] += vz[i] * dt + pz * RELAX;

      // Hard keep-out circle around the hero so the swarm surrounds instead of overlapping.
      const hdx = x[i] - hx;
      const hdz = z[i] - hz;
      const hd2 = hdx * hdx + hdz * hdz;
      if (hd2 < keepOut * keepOut) {
        const hd = Math.sqrt(hd2) || 1e-4;
        x[i] = hx + (hdx / hd) * keepOut;
        z[i] = hz + (hdz / hd) * keepOut;
      }
      if (hd2 <= touch2) touching++;
      if (nb > 0) this.collideBlockers(i, blockers!, r, contactReach);

      // Face the hero rather than the jittery velocity, so a jammed crowd still reads as "coming at you".
      yaw[i] = turnToward(yaw[i], yawToward(dx, dz), turn);
    }

    this.writeMatrices(now);
    return touching;
  }

  /** Push enemy `i` out of every blocker and count contacts. */
  private collideBlockers(i: number, b: Blockers, r: number, reach: number): void {
    const { x, z } = this;
    for (let k = 0; k < b.count; k++) {
      const keep = b.radius[k] + r;
      const dx = x[i] - b.x[k];
      const dz = z[i] - b.z[k];
      const d2 = dx * dx + dz * dz;
      const reach2 = (keep + reach) * (keep + reach);
      if (d2 > reach2) continue;
      b.touching[k]++;
      if (d2 < keep * keep) {
        const d = Math.sqrt(d2) || 1e-4;
        x[i] = b.x[k] + (dx / d) * keep;
        z[i] = b.z[k] + (dz / d) * keep;
      }
    }
  }

  private walkSpeed(i: number): number {
    return this.speed[i] / this.opts.clipSpeed;
  }

  private placeOnRing(i: number, cx: number, cz: number, radius: number): void {
    const a = this.rng() * Math.PI * 2;
    this.x[i] = cx + Math.cos(a) * radius;
    this.z[i] = cz + Math.sin(a) * radius;
    this.yaw[i] = yawToward(cx - this.x[i], cz - this.z[i]);
  }

  private removeExpiredCorpses(now: number): void {
    // Walk backwards: the instance swapped into slot i has already been checked.
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.state[i] === DYING && now >= this.corpseUntil[i]) this.removeInstance(i);
    }
    this.mesh.count = this.count;
  }

  /** Swap-remove instance `i`: the last instance moves into its slot. */
  private removeInstance(i: number): void {
    const last = --this.count;
    if (i === last) return;
    for (const column of this.columns) column[i] = column[last];
    this.state[i] = this.state[last];
    (this.anim.array as Float32Array).copyWithin(i * 4, last * 4, last * 4 + 4);
    (this.fx.array as Float32Array).copyWithin(i * 2, last * 2, last * 2 + 2);
    this.anim.needsUpdate = true;
    this.fx.needsUpdate = true;
  }

  private setAnim(i: number, clip: VatClip, t0: number, speed: number): void {
    const a = this.anim.array as Float32Array;
    const o = i * 4;
    a[o] = clip.start;
    a[o + 1] = clip.frames;
    a[o + 2] = t0;
    a[o + 3] = speed;
    this.anim.needsUpdate = true;
  }

  private setFx(i: number, loop: number, flashUntil: number): void {
    const f = this.fx.array as Float32Array;
    f[i * 2] = loop;
    f[i * 2 + 1] = flashUntil;
    this.fx.needsUpdate = true;
  }

  private writeMatrices(now: number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      const s = this.scale[i];
      const c = Math.cos(this.yaw[i]) * s;
      const sn = Math.sin(this.yaw[i]) * s;
      // Corpses sink into the ground in their last moments instead of popping out.
      const sink = this.state[i] === DYING ? (now - (this.corpseUntil[i] - SINK_TIME)) / SINK_TIME : 0;
      const y = sink > 0 ? -Math.min(1, sink) * SINK_DEPTH : 0;
      const o = i * 16;
      // Column-major Y rotation × uniform scale, translated to (x, y, z).
      m[o] = c;
      m[o + 1] = 0;
      m[o + 2] = -sn;
      m[o + 3] = 0;
      m[o + 4] = 0;
      m[o + 5] = s;
      m[o + 6] = 0;
      m[o + 7] = 0;
      m[o + 8] = sn;
      m[o + 9] = 0;
      m[o + 10] = c;
      m[o + 11] = 0;
      m[o + 12] = this.x[i];
      m[o + 13] = y;
      m[o + 14] = this.z[i];
      m[o + 15] = 1;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
