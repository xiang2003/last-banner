import * as THREE from "three";
import { VAT_ANIM_ATTRIBUTE, createVatMaterial, type VatClip, type VatData } from "../render/vat";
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

/**
 * One enemy type drawn as a single VAT InstancedMesh. Simulation state lives in flat typed arrays
 * (structure of arrays) and nothing is allocated per frame.
 */
export class EnemySwarm {
  readonly mesh: THREE.InstancedMesh;
  readonly x: Float32Array;
  readonly z: Float32Array;
  private readonly vx: Float32Array;
  private readonly vz: Float32Array;
  private readonly yaw: Float32Array;
  private readonly speed: Float32Array;
  private readonly scale: Float32Array;
  private readonly anim: THREE.InstancedBufferAttribute;
  private readonly grid: SpatialHash;
  private readonly walk: VatClip;
  count = 0;

  constructor(
    vat: VatData,
    walkClipName: string,
    time: THREE.IUniform<number>,
    private readonly opts: SwarmOptions,
  ) {
    const cap = opts.capacity;
    const walk = vat.clips.get(walkClipName);
    if (!walk) throw new Error(`EnemySwarm: clip ${walkClipName} was not baked`);
    this.walk = walk;
    this.x = new Float32Array(cap);
    this.z = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vz = new Float32Array(cap);
    this.yaw = new Float32Array(cap);
    this.speed = new Float32Array(cap);
    this.scale = new Float32Array(cap);
    this.grid = new SpatialHash(opts.radius * 2.5, cap);

    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    vat.geometry.setAttribute(VAT_ANIM_ATTRIBUTE, this.anim);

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

  /** Grow or shrink the live population; new enemies appear on a ring around (cx, cz). */
  setCount(n: number, cx: number, cz: number): void {
    n = Math.max(0, Math.min(this.opts.capacity, Math.floor(n)));
    for (let i = this.count; i < n; i++) this.spawn(i, cx, cz);
    this.count = n;
    this.mesh.count = n;
    this.anim.needsUpdate = true;
  }

  private spawn(i: number, cx: number, cz: number): void {
    const { spawnRadiusMin: r0, spawnRadiusMax: r1, speedMin, speedMax, clipSpeed } = this.opts;
    const a = Math.random() * Math.PI * 2;
    const r = r0 + Math.random() * (r1 - r0);
    this.x[i] = cx + Math.cos(a) * r;
    this.z[i] = cz + Math.sin(a) * r;
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.yaw[i] = yawToward(cx - this.x[i], cz - this.z[i]);
    this.speed[i] = speedMin + Math.random() * (speedMax - speedMin);
    this.scale[i] = 0.94 + Math.random() * 0.12;
    const o = i * 4;
    const arr = this.anim.array as Float32Array;
    arr[o] = this.walk.start;
    arr[o + 1] = this.walk.frames;
    arr[o + 2] = Math.random() * this.walk.duration;
    arr[o + 3] = this.speed[i] / clipSpeed;
    this.anim.needsUpdate = true;
  }

  update(dt: number, hx: number, hz: number, heroRadius: number): void {
    const { x, z, vx, vz, yaw, speed, grid } = this;
    const n = this.count;
    const r = this.opts.radius;
    const minD = r * 2;
    const minD2 = minD * minD;
    const keepOut = heroRadius + r;
    const despawn2 = this.opts.despawnRadius ** 2;
    const steer = 1 - Math.exp(-dt * STEER_RATE);
    const turn = 1 - Math.exp(-dt * TURN_RATE);

    grid.clear();
    for (let i = 0; i < n; i++) grid.insert(i, x[i], z[i]);

    for (let i = 0; i < n; i++) {
      let dx = hx - x[i];
      let dz = hz - z[i];
      const d2 = dx * dx + dz * dz;
      if (d2 > despawn2) {
        this.spawn(i, hx, hz);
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

      // Face the hero rather than the jittery velocity, so a jammed crowd still reads as "coming at you".
      yaw[i] = turnToward(yaw[i], yawToward(dx, dz), turn);
    }

    this.writeMatrices();
  }

  private writeMatrices(): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      const s = this.scale[i];
      const c = Math.cos(this.yaw[i]) * s;
      const sn = Math.sin(this.yaw[i]) * s;
      const o = i * 16;
      // Column-major Y rotation × uniform scale, translated to (x, 0, z).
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
      m[o + 13] = 0;
      m[o + 14] = this.z[i];
      m[o + 15] = 1;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
