import * as THREE from "three";
import { AVALANCHE, TOTEM } from "../../content/lands/frost/works";
import type { Slide, Totem } from "../../game/enemies/bosses/frostSnow";
import type { FrostWorks } from "../../game/enemies/bosses/frostWorks";
import { Many } from "./many";
import { laneMaterial } from "./materials";
import type { Shared } from "./PowderView";
import { TOTEM_EYES, boulderGeometry, solidMaterial, totemGeometry } from "./solids";

/** So many lumps roll before a front, in a band so deep (m). */
const LUMPS = 38;
const DEEP = 3.2;
/** Two seers may call at once. */
const LANES = 2;
const HIGH = 1.95;
const { abs, atan2, max, min, sin } = Math;
/** Evenly strewn, and never two alike. */
const strewn = (k: number, by: number) => (k * by) % 1;

/** 獸人先知's avalanche and his totems of bone. Reads the rules only. */
export class SnowView {
  readonly group = new THREE.Group();
  readonly lanes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  readonly lumps = new Many(boulderGeometry(), solidMaterial(), LUMPS * LANES, { casts: true });
  readonly totems = new Many(totemGeometry(), solidMaterial(), TOTEM.count * 4, { casts: true });

  constructor(
    private readonly works: FrostWorks,
    private readonly shared: Shared,
  ) {
    const { reach, half } = AVALANCHE;
    const lane = new THREE.PlaneGeometry(reach * 2, half * 2).rotateX(-Math.PI / 2);
    for (let k = 0; k < LANES; k++) {
      const mesh = new THREE.Mesh(lane, laneMaterial(shared.clock));
      mesh.frustumCulled = false;
      mesh.renderOrder = 1.5;
      mesh.position.y = 0.04;
      this.lanes.push(mesh);
      this.group.add(mesh);
    }
    this.group.add(this.lumps.mesh, this.totems.mesh);
    this.reset();
  }

  reset(): void {
    for (const lane of this.lanes) lane.visible = false;
    this.lumps.close();
    this.totems.close();
  }

  update(now: number): void {
    const { slides, totems } = this.works.snow;
    for (const [k, lane] of this.lanes.entries()) {
      const slide = slides[k];
      lane.visible = slide !== undefined;
      if (slide) this.slide(slide, lane);
    }
    for (const totem of totems) this.totem(totem, now);
    this.lumps.close();
    this.totems.close();
  }

  private slide(slide: Slide, lane: (typeof this.lanes)[number]): void {
    const { x, z, dirX, dirZ, front } = slide;
    const way = atan2(dirZ, dirX);
    const runs = slide.state === "runs";
    lane.position.x = x;
    lane.position.z = z;
    lane.rotation.y = -way;
    const u = lane.material.uniforms;
    u.uRuns.value = runs ? 1 : 0;
    u.uFront.value = front;
    u.uCalls.value = 1 - slide.left / AVALANCHE.warn;
    if (!runs) return;
    const { pose } = this.shared;
    for (let k = 1; k <= LUMPS; k++) {
      const size = 0.3 + 0.5 * strewn(k, 0.3819);
      const across = (strewn(k, 0.618) - 0.5) * 2 * (AVALANCHE.half - size * 0.6);
      // The small ones run ahead, and the middle of the front before its ends.
      const behind = strewn(k, 0.7549) * DEEP * size * 1.6 + abs(across) * 0.25 - 0.5;
      const along = front - behind;
      const hop = abs(sin(front * (0.9 + size * 0.6) + k * 1.7));
      const [lx, lz] = [x + dirX * along - dirZ * across, z + dirZ * along + dirX * across];
      this.lumps.add(pose.roll(lx, size * (0.75 + 0.7 * hop), lz, way, along / size + k, 0, size));
    }
  }

  private totem(totem: Totem, now: number): void {
    const { pose, stands, lights } = this.shared;
    const { x, z, state, left, held } = totem;
    if (state === "rises") {
      // It works its way up out of the snow.
      const t = 1 - max(0, left) / TOTEM.rises;
      this.totems.add(pose.stand(x + 0.03 * sin(now * 60), -HIGH * (1 - t) ** 2, z, 0));
      return;
    }
    if (state === "breaks") {
      const t = 1 - max(0, left) / 0.4;
      this.totems.add(pose.lean(x, -0.4 * t, z, 0, x, 1.35 * t * t, 1 - 0.5 * t));
      return;
    }
    // It sinks away in its last moments.
    const y = -HIGH * (1 - min(1, left / 0.5));
    const push = held / TOTEM.holds;
    this.totems.add(pose.lean(x, y, z, 0, now * 40, push > 0 ? 0.07 : 0));
    const light = 0.7 + 0.3 * sin(now * 5 + x);
    for (const side of [-1, 1]) {
      const at = pose.stand(x + side * TOTEM_EYES.x, y + TOTEM_EYES.y, z + TOTEM_EYES.z, 0, 0.75);
      lights.add(at, 0.3 * light, 0.95 * light, 0.85 * light);
    }
    stands.add(pose.stand(x, 0.045, z, 0, TOTEM.reach), push, push > 0 ? 1 : 0.6);
  }
}
