import * as THREE from "three";
import { CLOUD, HAMMER, ROD } from "../../content/lands/frost/works";
import type { Rod } from "../../game/enemies/bosses/frostStorm";
import type { FrostWorks } from "../../game/enemies/bosses/frostWorks";
import { castMaterial } from "../castShadow";
import { MARK } from "../vfx/Marks";
import { TONES } from "../vfx/palette";
import { SPARK, sparkLook } from "../vfx/Sparks";
import { Many } from "./many";
import { cloudMaterial, threadMaterial } from "./materials";
import type { Shared } from "./PowderView";
import { ROD_TIP, hammerGeometry, rodGeometry, solidMaterial, stripGeometry, tileGeometry } from "./solids";

/** A rod comes out of the sky from so high (m), in its last so many seconds. */
const SKY = 13;
const DROPS = 0.2;
/** How far it leans at the most while the hero pushes it (radians), and how wide the thread's strip is (m). */
const LEANS = 0.3;
const THREAD = 1.5;
/** The hammer flies so high, turning so fast (radians a second); between out and back it hangs a little higher. */
const HIGH = 0.95;
const SPINS = 21;
const { atan2, cos, hypot, max, min, PI, sin } = Math;

/** The disc a whirling hammer seems to be. */
const WHIRL = sparkLook({
  shape: SPARK.whirl,
  color: 0xcfe8ff,
  endColor: 0x4e86e0,
  life: 0.14,
  size: 1.7,
  endSize: 1.8,
  vary: 0.05,
});

/** 雷霆守望者's rods, the lightning between them, his clouds' shadows and his hammer. Reads the rules only. */
export class StormView {
  readonly group = new THREE.Group();
  readonly rods = new Many(rodGeometry(), solidMaterial(), 20, { casts: true });
  readonly threads: Many;
  readonly clouds: Many;
  readonly hammer = new THREE.Mesh(hammerGeometry(), solidMaterial());
  private trails = 0;

  constructor(
    private readonly works: FrostWorks,
    private readonly shared: Shared,
  ) {
    this.threads = new Many(stripGeometry(), threadMaterial(shared.clock), 48, { order: 7.6 });
    this.clouds = new Many(tileGeometry(), cloudMaterial(shared.clock), 8, { order: 0.5 });
    const shadow = new THREE.Mesh(this.hammer.geometry, castMaterial);
    shadow.renderOrder = -1;
    this.hammer.add(shadow);
    this.group.add(this.rods.mesh, this.threads.mesh, this.clouds.mesh, this.hammer);
    this.reset();
  }

  reset(): void {
    this.hammer.visible = false;
    for (const each of [this.rods, this.threads, this.clouds]) each.close();
  }

  update(dt: number, now: number, hx: number, hz: number): void {
    const { storm } = this.works;
    const { pose } = this.shared;
    // How near the next lightning is: the rods it will run through glow with it.
    let near = 0;
    for (const { a, b, left } of storm.lines) {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const [way, long] = [atan2(dz, dx), hypot(dx, dz)];
      const t = min(1, 1 - left / ROD.lineWarn);
      near = max(near, t);
      const seed = (a.id * 7 + b.id) * 0.13;
      this.threads.add(pose.stand(a.x, 0.07, a.z, way, long, 1, THREAD), t, long / 20, seed);
      this.threads.add(pose.stand(a.x, ROD_TIP, a.z, way, long, 1, THREAD), t * 0.8, long / 20, seed + 0.4);
    }
    for (const rod of storm.rods) this.rod(rod, now, near, hypot(hx - rod.x, hz - rod.z));
    for (const cloud of storm.clouds) {
      const dark = cloud.gathers ? 1 - cloud.left / CLOUD.warn : 0;
      const size = CLOUD.radius * 1.12 * (1 + 0.04 * sin(now * 1.7 + cloud.x));
      this.clouds.add(pose.stand(cloud.x, 0.026, cloud.z, 0, size), dark, min(1, cloud.age / 0.9));
    }
    this.fly(dt, now);
    this.rods.close();
    this.threads.close();
    this.clouds.close();
  }

  private rod(rod: Rod, now: number, near: number, away: number): void {
    const { pose, stands, lights } = this.shared;
    const { x, z, state, left, held, way } = rod;
    const glow = 1 + 0.35 * near;
    if (state === "falls") {
      if (left < DROPS) this.rods.add(pose.stand(x, SKY * (max(0, left) / DROPS) ** 1.5, z, rod.id));
      return;
    }
    if (state === "topples") {
      const t = 1 - min(1, max(0, left) / ROD.falls);
      // (On from where the hero had pushed it to.)
      const from = (LEANS * held) / ROD.holds;
      this.rods.add(pose.lean(x, -0.35 * t ** 4, z, rod.id, way, from + (PI / 2 - 0.06 - from) * t * t));
      return;
    }
    if (state === "sinks") {
      const t = 1 - min(1, max(0, left) / 0.45);
      this.rods.add(pose.stand(x, -(ROD_TIP + 0.2) * t, z, rod.id));
      return;
    }
    const push = held / ROD.holds;
    const shiver = push > 0 ? 0.03 * sin(now * 47) : 0;
    this.rods.add(pose.lean(x, 0, z, rod.id, way, LEANS * push + shiver), glow, glow, 1 + 0.7 * near);
    // The light at its point is small until the lightning is due.
    const light = 0.3 + 0.9 * near + 0.1 * sin(now * 9 + rod.id);
    const lean = LEANS * push;
    const [tx, tz] = [x + cos(way) * sin(lean) * ROD_TIP, z + sin(way) * sin(lean) * ROD_TIP];
    const size = 1.2 + 2.4 * near;
    lights.add(pose.stand(tx, ROD_TIP * cos(lean), tz, 0, size), 0.45 * light, 0.72 * light, light);
    if (rod.kept) return;
    // Whoever is near sees that it can be pushed over.
    const strong = max(push > 0 ? 1 : 0, min(0.8, max(0.28, 1.3 - away * 0.22)));
    stands.add(pose.stand(x, 0.045, z, 0, ROD.reach), push, strong);
  }

  private fly(dt: number, now: number): void {
    const { hammer } = this.works.storm;
    const { mesh, effects } = { mesh: this.hammer, effects: this.shared.effects };
    mesh.visible = hammer !== null;
    this.trails -= dt;
    if (!hammer) return;
    const hangs = hammer.state === "hangs" ? sin((1 - max(0, hammer.left) / HAMMER.hangs) * PI) : 0;
    const y = HIGH + 0.7 * hangs;
    mesh.position.set(hammer.x, y, hammer.z);
    mesh.rotation.y = -now * SPINS;
    if (this.trails > 0 || dt === 0) return;
    this.trails = 0.05;
    effects?.spark(WHIRL, hammer.x, y, hammer.z, 0, 0, 0);
    effects?.mark(MARK.glow, hammer.x, hammer.z, 1.3, 0.24, TONES.storm, { alpha: 0.5 });
  }
}
