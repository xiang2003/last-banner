import { DOMINOES } from "../../content/omens";
import type { Heading } from "../EnemySwarm";
import { blow, common, type Omen, type OmenContext } from "./Omen";

const ROW = (2 * Math.PI) / DOMINOES.rows;

/**
 * 骨牌: the crowd turns to stone and comes in curved rows, and whoever falls topples onto the next one behind.
 * The further a row has fallen, the harder it falls.
 */
export class Dominoes implements Omen {
  readonly id = "dominoes";
  /** Those that have toppled, the oldest overwritten first: where, which way (radians), when (the omen's clock),
   * and the how manieth of their row. */
  readonly x = new Float32Array(DOMINOES.room);
  readonly z = new Float32Array(DOMINOES.room);
  readonly yaw = new Float32Array(DOMINOES.room);
  readonly at = new Float32Array(DOMINOES.room).fill(-9);
  readonly place = new Uint16Array(DOMINOES.room);
  /** So many have, and so many of them are down by now. */
  fallen = 0;
  private landed = 0;
  /** The longest row so far. */
  longest = 0;
  /** The one that is coming down on somebody now. */
  private falling = -1;
  private c!: OmenContext;
  private victim = -1;
  private near = 0;
  /** Where the rows stand now (radians). */
  private turn = 0;

  start(c: OmenContext): void {
    this.c = c;
    this.turn = c.rng() * ROW;
  }

  hold({ swarm }: OmenContext): void {
    swarm.stony = true;
  }

  lift({ swarm }: OmenContext): void {
    swarm.stony = false;
  }

  /** Stone: a blow does less, unless it is one of their own that falls on them. */
  guard(c: OmenContext, i: number, amount: number): number {
    return this.falling >= 0 || !common(c, i) ? amount : amount * DOMINOES.stone;
  }

  died(c: OmenContext, x: number, z: number): void {
    const k = this.fallen++ % DOMINOES.room;
    const { falling } = this;
    this.x[k] = x;
    this.z[k] = z;
    this.at[k] = c.t;
    this.yaw[k] =
      falling < 0 ? Math.atan2(z - c.hz, x - c.hx) : Math.atan2(z - this.z[falling], x - this.x[falling]);
    this.place[k] = falling < 0 ? 1 : this.place[falling] + 1;
    this.longest = Math.max(this.longest, this.place[k]);
    c.cues?.emit("omenTile", x, z, 0, this.place[k]);
    if (this.place[k] % DOMINOES.great === 0) this.reward(c, x, z);
  }

  update(c: OmenContext): void {
    this.turn += DOMINOES.turns * c.dt;
    // (They fall in the order they were struck.)
    this.landed = Math.max(this.landed, this.fallen - DOMINOES.room);
    for (; this.landed < this.fallen; this.landed++) {
      const k = this.landed % DOMINOES.room;
      if (c.t < this.at[k] + DOMINOES.falls) return;
      this.topple(c, k);
    }
  }

  /** Tile `k` comes down on the next one behind it. */
  private topple(c: OmenContext, k: number): void {
    const { reach } = DOMINOES;
    const [x, z, yaw] = [this.x[k], this.z[k], this.yaw[k]];
    this.victim = -1;
    this.near = Infinity;
    this.falling = k;
    c.swarm.forEachAliveInRadius(
      x + Math.cos(yaw) * reach * 0.5,
      z + Math.sin(yaw) * reach * 0.5,
      reach * 0.8,
      this.measure,
    );
    if (this.victim >= 0) {
      const harm = Math.min(DOMINOES.most, DOMINOES.damage + DOMINOES.more * (this.place[k] - 1));
      blow(c, this.id, this.victim, harm * c.baseHp, x, z);
    }
    this.falling = -1;
  }

  /** Whether enemy `i` is the next one before the tile that falls. */
  private readonly measure = (i: number) => {
    const { swarm } = this.c;
    const k = this.falling;
    const [dx, dz] = [swarm.x[i] - this.x[k], swarm.z[i] - this.z[k]];
    const [ux, uz] = [Math.cos(this.yaw[k]), Math.sin(this.yaw[k])];
    const along = dx * ux + dz * uz;
    const aside = Math.abs(dx * uz - dz * ux);
    if (along < -0.2 || along > DOMINOES.reach || aside > DOMINOES.wide + along * DOMINOES.opens) return;
    const far = along + aside;
    if (far >= this.near) return;
    this.near = far;
    this.victim = i;
  };

  private reward(c: OmenContext, x: number, z: number): void {
    const { gems, worth } = DOMINOES;
    for (let g = 0; g < gems; g++) {
      const a = (g / gems) * 2 * Math.PI;
      c.gems.drop(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9, worth);
    }
    c.cues?.emit("omenTreasure", x, z, 1.8, gems);
  }

  /** Into the nearest row, and in along it. */
  heading(i: number, way: Heading): void {
    const { c } = this;
    if (!common(c, i)) return;
    const [dx, dz] = [c.swarm.x[i] - c.hx, c.swarm.z[i] - c.hz];
    const r = Math.hypot(dx, dz);
    if (r < DOMINOES.near) return;
    const a = Math.atan2(dz, dx) - this.turn - r * DOMINOES.winds;
    const off = a - Math.round(a / ROW) * ROW;
    const aside = -Math.max(-1, Math.min(1, off * r)) * DOMINOES.aside;
    const [x, z] = [way.x - (dz / r) * aside, way.z + (dx / r) * aside];
    const long = Math.hypot(x, z) || 1;
    way.x = x / long;
    way.z = z / long;
  }
}
