import * as THREE from "three";
import type { FrostWorks } from "../game/enemies/bosses/frostWorks";
import type { Effects } from "./Effects";
import type { EnemyModels } from "./EnemyModels";
import { KegsView } from "./frostBoss/KegsView";
import { Many, Pose } from "./frostBoss/many";
import { standMaterial, type Clock } from "./frostBoss/materials";
import { PowderView, SADDLE, type Shared } from "./frostBoss/PowderView";
import { SnowView } from "./frostBoss/SnowView";
import { tileGeometry } from "./frostBoss/solids";
import { StormView } from "./frostBoss/StormView";

/** What it draws with besides, where there is any. */
export interface FrostWorksParts {
  models?: EnemyModels;
  effects?: Effects;
  /** Gets something ready that will be shown later, so that the picture does not halt then. */
  prepare?: (object: THREE.Object3D) => void;
}

/**
 * What the bosses of 霜嶺雪原 set up on the field: 爆破大師's powder (also once he fights for the hero),
 * 雷霆守望者's storm, 獸人先知's snow and bones. Reads the rules (FrostWorks) only; what flashes and flies as they act is frostBossSpectacles.ts.
 */
export class FrostWorksView {
  readonly group = new THREE.Group();
  readonly powder: PowderView;
  readonly storm: StormView;
  readonly snow: SnowView;
  private readonly kegs: KegsView;
  /** "Stand here" round all that the hero can kick, topple or break. */
  readonly stands: Many;
  private readonly lights = new Many(
    new THREE.IcosahedronGeometry(0.085, 1),
    new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    48,
    { order: 7.7 },
  );
  private readonly clock: Clock = { value: 0 };
  private readonly parts: FrostWorksParts;
  private ready = false;
  private shown = false;
  /** Who stands on a barrel. */
  private rider = 0;

  constructor(
    private readonly works: FrostWorks,
    parts: FrostWorksParts = {},
  ) {
    this.parts = parts;
    this.stands = new Many(tileGeometry(), standMaterial(this.clock), 40, { order: 1.8 });
    const { clock, stands, lights } = this;
    const shared: Shared = { pose: new Pose(), stands, lights, clock, effects: parts.effects };
    this.powder = new PowderView(works, shared);
    this.storm = new StormView(works, shared);
    this.snow = new SnowView(works, shared);
    this.kegs = new KegsView(works, shared, this.powder.barrels);
    this.group.add(this.powder.group, this.storm.group, this.snow.group, stands.mesh, lights.mesh);
  }

  /** A new run, or another field. */
  reset(): void {
    this.powder.reset();
    this.storm.reset();
    this.snow.reset();
    this.stands.close();
    this.lights.close();
    this.shown = false;
    this.climb(0);
  }

  /** One of them has come: get everything ready before he has set up the first of it. */
  prepare(): void {
    if (this.ready) return;
    this.ready = true;
    this.parts.prepare?.(this.group);
  }

  /** `dt` 0: the game stands still. */
  update(dt: number, now: number, hx: number, hz: number): void {
    const { works } = this;
    if (!works.busy && !this.shown) return;
    this.prepare();
    this.clock.value = now;
    this.kegs.update(dt, now);
    this.powder.update(dt, now);
    this.storm.update(dt, now, hx, hz);
    this.snow.update(now);
    this.stands.close();
    this.lights.close();
    this.climb(this.powder.rider);
    // (The ash of a fuse is seen for a while after everything else has gone.)
    this.shown = works.busy || this.powder.fuse.visible;
  }

  /** Whoever rides a barrel stands on it. */
  private climb(rider: number): void {
    if (rider === this.rider) return;
    const { models } = this.parts;
    models?.lifted.delete(this.rider);
    if (rider !== 0) models?.lifted.set(rider, SADDLE);
    this.rider = rider;
  }
}
