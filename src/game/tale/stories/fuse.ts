import { FUSE } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { around, each, gap, Tide, toward, type Spot, type Story, type TaleContext } from "../story";

export interface FuseKeg extends Spot {
  /** Where on the fuse it stands (m). */
  at: number;
  blown: boolean;
}

/** The fuse is laid out in steps of so many metres. */
const STEP = 0.5;
/** A dead spark is lit again by standing at it for so long (s). */
const LIGHTS = 1.1;
/** How near the gate the fuse ends (m). */
export const FUSE_GATE = 1.4;

/** 引信: the spark runs along the fuse while the hero is beside it, and they all want to stamp on it. */
export class Fuse implements Story {
  /** The fuse, a point every `STEP` metres, from its beginning to the gate. */
  readonly path: Spot[] = [];
  readonly kegs: FuseKeg[] = [];
  /** How far it has burnt (m), and how strong the spark is (1: whole; 0: it is out). */
  burnt = 0;
  life = 1;
  /** When the gate went up (shared clock; below 0: it stands). */
  blownAt = -1;
  private t = 0;
  private relit = 0;
  private readonly tide = new Tide(FUSE.rate, FUSE.most, [0.28, 0.5, 0.7]);
  private c!: TaleContext;

  get score(): number {
    return Math.ceil(Math.max(0, this.t));
  }

  get out(): boolean {
    return this.life <= 0;
  }

  get bar(): number {
    return 1 - this.burnt / FUSE.length;
  }

  get tally(): string {
    return this.out ? "火星熄了！站過去點燃" : `還有 ${Math.ceil(FUSE.length - this.burnt)} 公尺`;
  }

  get spark(): Spot {
    return this.spot(this.burnt);
  }

  /** Where the fuse is `at` metres from its beginning. */
  spot(at: number): Spot {
    const k = Math.min(this.path.length - 1, Math.max(0, at / STEP));
    const a = this.path[Math.floor(k)];
    const b = this.path[Math.ceil(k)];
    const u = k - Math.floor(k);
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
  }

  start(c: TaleContext): void {
    this.c = c;
    // Up the screen in wide bends, no two alike.
    let [x, z] = [0, -1.5];
    const bend = c.rng() * 6;
    for (let k = 0; k * STEP <= FUSE.length; k++) {
      this.path.push({ x, z });
      const s = k * STEP;
      const a = -Math.PI / 2 + 1.25 * Math.sin(s / 7.5 + bend) + 0.35 * Math.sin(s / 3.1);
      x += Math.cos(a) * STEP;
      z += Math.sin(a) * STEP;
    }
    for (let k = 1; k <= FUSE.kegs; k++) {
      const at = (k * FUSE.length) / (FUSE.kegs + 0.6);
      const { x: kx, z: kz } = this.spot(at);
      this.kegs.push({ x: kx, z: kz, at, blown: false });
    }
  }

  step(c: TaleContext): void {
    if (c.t < 0 || this.blownAt >= 0) return;
    this.t = c.t;
    const { spark } = this;
    this.tide.flow(c, () => around(c.rng, spark.x, spark.z, FUSE.from, -Math.PI / 2, 2.4));
    const near = gap(c.hx, c.hz, spark);
    if (this.out) this.light(c, near);
    else this.burn(c, near);
  }

  private burn(c: TaleContext, near: number): void {
    const { x, z } = this.spark;
    let feet = 0;
    c.swarm.forEachAliveInRadius(x, z, FUSE.foot, () => feet++);
    if (feet > 0) {
      this.life -= (Math.min(3, feet) * FUSE.stamp * c.dt) / FUSE.life;
      c.cues?.emit("sparkStamped", x, z, 0, this.life);
    } else this.life = Math.min(1, this.life + (FUSE.mends * c.dt) / FUSE.life);
    if (this.out) {
      this.life = 0;
      c.cues?.emit("sparkOut", x, z);
      return;
    }
    this.burnt = Math.min(FUSE.length, this.burnt + FUSE.pace * (near < FUSE.near ? 1 : FUSE.alone) * c.dt);
    for (const keg of this.kegs) {
      if (keg.blown || this.burnt < keg.at) continue;
      keg.blown = true;
      c.blast(keg.x, keg.z, FUSE.blast, FUSE.might);
      c.cues?.emit("trailKeg", keg.x, keg.z);
    }
    if (this.burnt < FUSE.length) return;
    const end = this.spot(FUSE.length);
    this.blownAt = c.now;
    c.blast(end.x, end.z, 14, 50);
    c.cues?.emit("fuseEnd", end.x, end.z - FUSE_GATE);
    c.end(true);
  }

  private light(c: TaleContext, near: number): void {
    this.relit = near < 1.6 ? this.relit + c.dt : 0;
    if (this.relit < LIGHTS) return;
    this.relit = 0;
    this.life = 0.7;
    const { x, z } = this.spark;
    c.blast(x, z, 2.6, 1);
    c.cues?.emit("sparkLit", x, z);
  }

  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    // (One in four has eyes for the hero only.)
    if (this.out || swarm.uid[i] % 4 === 0) return;
    toward(swarm, i, this.spark, way, 0.4);
  }

  confine({ swarm, hz }: TaleContext): void {
    each(swarm, (i) => {
      if (swarm.z[i] > hz + 24) swarm.dismiss(i);
    });
  }

  late(c: TaleContext): void {
    c.end(false);
  }

  lure(): Spot | null {
    return this.spark;
  }
}
