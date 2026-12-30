import * as THREE from "three";
import { BARREL, MINE } from "../../content/lands/frost/works";
import type { Barrel, Fuse, Mine } from "../../game/enemies/bosses/frostPowder";
import type { FrostWorks } from "../../game/enemies/bosses/frostWorks";
import type { Effects } from "../Effects";
import { barrelGeometry, BARREL_SIZE } from "../frostBarrel";
import { HOSTILE_FX, HOSTILE_ORDER } from "../teamColor";
import { MARK } from "../vfx/Marks";
import { TONES } from "../vfx/palette";
import { SPARK, sparkLook } from "../vfx/Sparks";
import { Many, type Pose } from "./many";
import { fuseMaterial, type Clock } from "./materials";
import { chevronGeometry, mineGeometry, solidMaterial } from "./solids";

/** The one he rides is so much larger than the others, and he stands so high on it (m). */
export const RIDDEN = 1.75;
export const SADDLE = BARREL_SIZE.radius * 2 * RIDDEN - 0.06;
const MOST = 40;
const CORNERS = 9;
/** Half the width of the ground the fuse lights (m), and how long its ash is seen (s). */
const FUSE_HALF = 0.45;
const ASH = 1.4;
const { atan2, cos, hypot, max, min, PI, sin } = Math;

const SPIT = sparkLook({
  shape: SPARK.streak,
  color: 0xfff0b0,
  endColor: 0xff8a2a,
  life: 0.34,
  size: 0.16,
  endSize: 0.04,
  gravity: 9,
  drag: 1,
});

/** What all three parts of the view share. */
export interface Shared {
  pose: Pose;
  /** "Stand here" (materials.ts), and small lights. */
  stands: Many;
  lights: Many;
  clock: Clock;
  effects?: Effects;
}

/** 爆破大師's barrels, his fuse, his mines, and the barrel he rides on. Reads the rules only. */
export class PowderView {
  readonly group = new THREE.Group();
  /** Who stands on a barrel (0: nobody). */
  rider = 0;
  readonly barrels = new Many(barrelGeometry(), solidMaterial(), MOST, { casts: true });
  readonly mines = new Many(mineGeometry(), solidMaterial(), MINE.most * 2, { casts: true });
  /** Where the ridden barrel goes, and where a kicked one would. */
  readonly ways = new Many(
    chevronGeometry(),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }),
    16,
    { order: HOSTILE_ORDER },
  );
  readonly fuse: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly places = new Float32Array((CORNERS - 1) * 4 * 3);
  private readonly spot = { x: 0, z: 0 };
  private burning: Fuse | null = null;
  /** How many seconds it is until there is a spark, seen from when the fuse was laid. */
  private waits = 1;
  private spits = 0;
  private readonly hostile = new THREE.Color(HOSTILE_FX);

  constructor(
    private readonly works: FrostWorks,
    private readonly shared: Shared,
  ) {
    // The strip lies along the x axis of its own (that is what the shader reads); the corners put it in place.
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.places, 3));
    geometry.setAttribute("at", new THREE.BufferAttribute(new Float32Array((CORNERS - 1) * 4 * 2), 2));
    const index: number[] = [];
    for (let k = 0; k < CORNERS - 1; k++) index.push(...[0, 1, 2, 2, 1, 3].map((v) => k * 4 + v));
    geometry.setIndex(index);
    this.fuse = new THREE.Mesh(geometry, fuseMaterial(shared.clock));
    this.fuse.frustumCulled = false;
    this.fuse.renderOrder = 0.8;
    this.group.add(this.barrels.mesh, this.mines.mesh, this.ways.mesh, this.fuse);
    this.reset();
  }

  reset(): void {
    this.burning = null;
    this.rider = 0;
    this.fuse.visible = false;
    for (const each of [this.barrels, this.mines, this.ways]) each.close();
  }

  update(dt: number, now: number): void {
    const { powder } = this.works;
    this.spits -= dt;
    const spits = this.spits <= 0 && dt > 0;
    if (spits) this.spits = 0.06;
    for (const b of powder.barrels) this.barrel(b, now, spits);
    for (const m of powder.mines) this.mine(m, now);
    this.ride(now);
    this.burn(powder.fuse, dt, spits);
    this.barrels.close();
    this.mines.close();
    this.ways.close();
  }

  private barrel(b: Barrel, now: number, spits: boolean): void {
    const { barrels, shared } = this;
    const { pose, effects } = shared;
    const { radius, height } = BARREL_SIZE;
    if (b.state === "falls") {
      const t = 1 - b.left / BARREL.falls;
      if (t <= 0) return;
      const [dx, dz] = [b.x - b.fromX, b.z - b.fromZ];
      const y = 1.3 * (1 - t) + (1.3 + hypot(dx, dz) * 0.3) * 4 * t * (1 - t);
      const way = atan2(dz, dx);
      // Once over on its way, and down on its foot.
      barrels.add(pose.lean(b.fromX + dx * t, y, b.fromZ + dz * t, b.id, way, t * PI * 2));
    } else if (b.state === "stands") barrels.add(pose.stand(b.x, 0, b.z, b.id * 1.7));
    else if (b.state === "lit") {
      // It shakes, swells and glows until it goes up.
      const t = 1 - b.left / b.of;
      const beat = 0.5 + 0.5 * sin(now * (22 + 26 * t));
      const x = b.x + 0.04 * sin(now * 71 + b.id);
      barrels.add(
        pose.stand(x, 0, b.z, b.id * 1.7, 1 + 0.12 * t + 0.05 * beat),
        1 + (0.5 + beat) * t * 1.3,
        1 + beat * t * 0.5,
        1 - 0.35 * t,
      );
      if (spits) effects?.burst(SPIT, 1, b.x, height, b.z, 1, 2.4);
    } else if (b.state === "rolls")
      barrels.add(pose.roll(b.x, radius, b.z, b.way, b.rolled / radius, height / 2));
    else this.dud(b, now);
  }

  /** One that did not go up lies on its side, and the arrow beside it says at whom it can be kicked. */
  private dud(b: Barrel, now: number): void {
    const { barrels, ways, works, shared } = this;
    const { radius, height } = BARREL_SIZE;
    const i = works.placeOf(b.by);
    const { swarm } = works;
    const way = i >= 0 && swarm ? atan2(swarm.z[i] - b.z, swarm.x[i] - b.x) : b.id;
    // (It is seen to go in its last second.)
    const there = min(1, b.left);
    const tips = min(1, (b.of - b.left) / BARREL.tips);
    if (tips < 1) barrels.add(shared.pose.lean(b.x, radius * tips, b.z, b.id, way + PI / 2, (tips * PI) / 2));
    else barrels.add(shared.pose.roll(b.x, radius * there, b.z, way, 0, height / 2, max(0.05, there)));
    shared.stands.add(shared.pose.stand(b.x, 0.045, b.z, 0, 0.95), b.left / b.of, there);
    if (i < 0) return;
    const far = 1.25 + 0.14 * sin(now * 7);
    const size = 0.42 * there;
    ways.add(shared.pose.stand(b.x + cos(way) * far, 0.06, b.z + sin(way) * far, way, size), 1, 0.78, 0.22);
  }

  private mine(m: Mine, now: number): void {
    const { pose, lights } = this.shared;
    const pops = m.state === "arms" ? min(1, (MINE.arms - m.left) / 0.25) : 1;
    const goes = m.state === "lies" ? min(1, m.left / 0.6) : 1;
    const size = max(0.05, pops * (1 + 0.35 * sin(pops * PI)) * goes);
    this.mines.add(pose.stand(m.x, 0, m.z, m.id, size));
    // Its lamp: a wink now and then, and wild once it hisses.
    const wild = m.state === "hisses" ? sin(now * 55) > 0 : (now * 1.4 + m.id * 0.37) % 1 < 0.22;
    if (m.state === "arms" || !wild) return;
    lights.add(pose.stand(m.x, 0.24 * size, m.z, 0, 1.3), 1, 0.42, 0.08);
  }

  /** The great barrel under him, and before it the way it will go. */
  private ride(now: number): void {
    const { works, shared, ways, hostile } = this;
    const { ride } = works.powder;
    const { swarm } = works;
    const i = ride ? works.placeOf(ride.by) : -1;
    this.rider = 0;
    if (!ride || i < 0 || !swarm) return;
    this.rider = ride.by.uid;
    const r = BARREL_SIZE.radius * RIDDEN;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    this.barrels.add(shared.pose.roll(x, r, z, ride.way, ride.rolled / r, BARREL_SIZE.height / 2, RIDDEN));
    for (let k = 0; k < 4; k++) {
      const run = (now * 2.2 + k) % 4;
      const far = 1.3 + run * 0.95;
      const size = 0.85 * min(1, run * 2, (4 - run) * 0.8);
      const [ax, az] = [x + cos(ride.way) * far, z + sin(ride.way) * far];
      ways.add(shared.pose.stand(ax, 0.06, az, ride.way, max(0.01, size)), hostile.r, hostile.g, hostile.b);
    }
  }

  // ---- The fuse ----

  private burn(fuse: Fuse | null, dt: number, spits: boolean): void {
    const u = this.fuse.material.uniforms;
    if (fuse && fuse !== this.burning) this.lay(fuse);
    if (!fuse) {
      // Burnt down, or stamped out: what is left of it is seen a little longer.
      this.burning = null;
      u.uBurns.value = 0;
      u.uThere.value = max(0, u.uThere.value - dt / ASH);
      this.fuse.visible = u.uThere.value > 0;
      return;
    }
    const { points, along } = fuse;
    const end = along[along.length - 1];
    u.uSpark.value = fuse.spark;
    u.uLaid.value = fuse.waits > 0 ? end * (1 - fuse.waits / this.waits) : end;
    u.uBurns.value = fuse.waits > 0 ? 0 : 1;
    if (fuse.waits > 0 || !spits || points.length < 4) return;
    const { effects } = this.shared;
    this.works.powder.pointAt(fuse, fuse.spark, this.spot);
    const { x, z } = this.spot;
    effects?.burst(SPIT, 3, x, 0.12, z, 1.5, 2.8);
    effects?.mark(MARK.glow, x, z, 0.9, 0.16, TONES.fire, { alpha: 0.75 });
  }

  /** The strip along a new fuse: one piece from corner to corner. */
  private lay(fuse: Fuse): void {
    this.burning = fuse;
    this.waits = max(0.1, fuse.waits);
    const { points, along } = fuse;
    const { position, at } = this.fuse.geometry.attributes;
    const pieces = min(CORNERS, along.length) - 1;
    for (let k = 0; k < pieces; k++) {
      const [x, z, toX, toZ] = points.slice(k * 2, k * 2 + 4);
      const long = hypot(toX - x, toZ - z) || 1;
      const [sideX, sideZ] = [(-(toZ - z) / long) * FUSE_HALF, ((toX - x) / long) * FUSE_HALF];
      for (let v = 0; v < 4; v++) {
        const side = v % 2 === 0 ? -1 : 1;
        const [px, pz] = v < 2 ? [x, z] : [toX, toZ];
        position.setXYZ(k * 4 + v, px + sideX * side, 0.05, pz + sideZ * side);
        at.setXY(k * 4 + v, along[k + (v < 2 ? 0 : 1)], FUSE_HALF * side);
      }
    }
    position.needsUpdate = at.needsUpdate = true;
    this.fuse.geometry.setDrawRange(0, pieces * 6);
    this.fuse.material.uniforms.uThere.value = 1;
    this.fuse.visible = true;
  }
}
