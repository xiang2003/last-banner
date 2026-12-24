import type * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { MOUNT, type MountId } from "../content/mounts";
import type { Army } from "../game/army/Army";
import { Colossus } from "../game/colossus/Colossus";
import type { Cues } from "../game/cues";
import { DamageMeter } from "../game/DamageMeter";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import type { MoveVector } from "../game/Input";
import { Mounts } from "../game/mounts/Mounts";
import type { BlobShadows } from "../render/BlobShadows";
import { ColossusView } from "../render/ColossusView";
import { MountView } from "../render/MountView";

/** What the giants need of a gallery's battlefield. */
export interface GiantParts {
  hero: Hero;
  swarm: EnemySwarm;
  army: Army;
  cues: Cues;
  /** HP of a common enemy there. */
  baseHp(): number;
}

/** A giant on a gallery's battlefield, again and again: its rules, what they need of a run, its looks. */
export interface GiantShow {
  readonly group: THREE.Group;
  /** What becomes of the hero's `move`. */
  steer(move: MoveVector): MoveVector;
  /** A step, before the army's. */
  update(dt: number, now: number): void;
  /** Its shadow, as number `k`; returns the next free number. */
  shade(shadows: BlobShadows, k: number): number;
  /** The soldiers are in it: they throw no shadows of their own. */
  readonly holdsArmy: boolean;
}

/** Seconds between two giants, and that one is ridden here (in a run it is up to its strength). */
const QUIET = 1.4;
const RIDE = 6.5;
/** How far ahead of the hero it goes down (m). */
const AHEAD = 3.4;
const STILL: MoveVector = { x: 0, z: 0 };

/** 坐騎: it kneels, the hero walks up to it, rides it for a while, and it falls apart. */
export class MountShow implements GiantShow {
  readonly holdsArmy = false;
  private readonly mounts: Mounts;
  private readonly view: MountView;
  private quiet = QUIET / 2;

  /** (`own`: it is the hero's, and comes running instead of kneeling.) */
  constructor(
    private readonly id: MountId,
    source: UnitSource,
    private readonly parts: GiantParts,
    private readonly own = false,
  ) {
    this.mounts = new Mounts({
      ...parts,
      meter: new DamageMeter(),
      tower: { inside: false },
      announce: () => undefined,
      tell: () => true,
      open: () => true,
    });
    this.view = new MountView(this.mounts, parts.hero);
    this.view.add(id, source);
  }

  get group(): THREE.Group {
    return this.view.group;
  }

  steer(move: MoveVector): MoveVector {
    const { kneeling, riding } = this.mounts;
    if (riding) return move;
    if (!kneeling || kneeling.left > MOUNT.waits) return STILL;
    const { x, z } = this.parts.hero.position;
    const far = Math.hypot(kneeling.x - x, kneeling.z - z) || 1;
    return { x: (kneeling.x - x) / far, z: (kneeling.z - z) / far };
  }

  update(dt: number, now: number): void {
    const { mounts, parts } = this;
    const { hero } = parts;
    if (!mounts.kneeling && !mounts.coming && !mounts.riding && (this.quiet += dt) >= QUIET) {
      this.quiet = 0;
      mounts.reset();
      if (this.own) {
        const steed = { id: this.id, level: 1 };
        mounts.bring(steed);
        mounts.call(steed);
        return;
      }
      const yaw = hero.object.rotation.y;
      // (Models face −Z.) It has fallen on its way to the hero.
      const [x, z] = [hero.position.x - Math.sin(yaw) * AHEAD, hero.position.z - Math.cos(yaw) * AHEAD];
      mounts.fell(this.id, x, z, yaw + Math.PI);
    }
    if (mounts.riding && mounts.rode >= RIDE) mounts.strength = 0;
    mounts.update(dt, now);
    hero.speedMul = mounts.pace;
    this.view.update(now);
  }

  shade(shadows: BlobShadows, k: number): number {
    const { x, z, size } = this.view.shadow;
    if (size > 0) shadows.set(k++, x, z, size);
    return k;
  }
}

/** 萬軍化身: the soldiers melt into their faction's giant, and step out of it when its time is up. */
export class ColossusShow implements GiantShow {
  private readonly colossus: Colossus;
  private readonly view: ColossusView;
  private quiet = QUIET / 2;

  constructor(source: UnitSource, parts: GiantParts) {
    this.colossus = new Colossus({
      ...parts,
      meter: new DamageMeter(),
      tower: { inside: false, x: 0, z: 0, radius: 0 },
      commanding: () => true,
      tell: () => true,
    });
    this.view = new ColossusView(this.colossus, parts.hero, () => source);
  }

  get group(): THREE.Group {
    return this.view.group;
  }

  get holdsArmy(): boolean {
    return this.colossus.stands;
  }

  steer(move: MoveVector): MoveVector {
    return move;
  }

  update(dt: number, now: number): void {
    const { colossus } = this;
    if (!colossus.stands && (this.quiet += dt) >= QUIET) {
      this.quiet = 0;
      colossus.gauge = 1;
      colossus.call();
    }
    colossus.update(dt, now);
    this.view.update(now);
  }

  shade(shadows: BlobShadows, k: number): number {
    const { stands, x, z, radius } = this.colossus;
    if (stands) shadows.set(k++, x, z, radius * 3);
    return k;
  }
}
