import { CHAIN } from "../../content/ploys";
import type { EnemySwarm } from "../EnemySwarm";
import { angleFrom } from "../angles";
import { place, standing, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * How fast the line wheels round after the hero (rad/s), how long the fire takes to go through it, and how
 * often it bites (s).
 */
const WHEEL = 0.3;
const BLAZE = 2.4;
const BITE = 0.3;

/**
 * 連環計: a line of armour, all on one chain: a blow on one is borne by all of them. One of them carries a torch.
 * If he falls, the chain that made them strong burns them all.
 */
export class Chain implements Ploy {
  readonly id = "chain";
  /** Everybody on the chain, from one end to the other (uids), and who carries the fire. */
  readonly men: number[] = [];
  bearer = 0;
  /** Seconds since the fire took hold (less than 0: it has not). */
  blaze = -1;
  private x = 0;
  private z = 0;
  /** Where the line is going (rad). */
  heading = 0;
  /** Seconds of fire that have not hurt anybody yet. */
  private owed = 0;
  /** Whose blow lit it. */
  private by: Pick<EnemySwarm, "source" | "sourceKind"> = { source: "", sourceKind: "weapon" };

  start(c: PloyContext): void {
    const a = c.rng() * Math.PI * 2;
    this.x = c.hx + Math.cos(a) * CHAIN.from;
    this.z = c.hz + Math.sin(a) * CHAIN.from;
    this.heading = a + Math.PI;
    // Neither at an end nor in the middle.
    const half = (CHAIN.men - 1) / 2;
    const off = 2 + Math.floor(c.rng() * (half - 3));
    this.bearer = half + (c.rng() < 0.5 ? -off : off);
    for (let k = 0; k < CHAIN.men; k++) {
      const [x, z] = this.spot(k);
      this.men.push(place(c, c.cast.heavy, x, z, k === this.bearer ? CHAIN.bearer : CHAIN.hp));
    }
    c.cues?.emit("ployChain", this.x, this.z, (CHAIN.men * CHAIN.apart) / 2);
  }

  update(c: PloyContext): Outcome | null {
    if (this.blaze >= 0) return this.burn(c);
    const { swarm } = c;
    const to = Math.atan2(c.hz - this.z, c.hx - this.x);
    const turn = angleFrom(this.heading, to);
    this.heading += Math.sign(turn) * Math.min(Math.abs(turn), WHEEL * c.dt);
    this.x += Math.cos(this.heading) * CHAIN.speed * c.dt;
    this.z += Math.sin(this.heading) * CHAIN.speed * c.dt;
    this.men.forEach((uid, k) => {
      const i = uid < 0 ? -1 : swarm.indexOf(uid);
      if (i >= 0 && swarm.isAlive(i)) swarm.moveTo(i, ...this.spot(k));
    });
    const [dx, dz] = [c.hx - this.x, c.hz - this.z];
    const along = dx * Math.cos(this.heading) + dz * Math.sin(this.heading);
    const across = Math.abs(dz * Math.cos(this.heading) - dx * Math.sin(this.heading));
    if (Math.abs(along) > 0.8 || across > (CHAIN.men * CHAIN.apart) / 2) return null;
    trap(c);
    return "fallen";
  }

  guard(c: PloyContext, i: number, amount: number): number {
    const k = this.men.indexOf(c.swarm.uid[i]);
    return k < 0 || k === this.bearer || this.blaze >= 0 ? amount : amount * CHAIN.tough;
  }

  died(c: PloyContext, i: number): void {
    if (this.blaze >= 0 || c.swarm.uid[i] !== this.men[this.bearer]) return;
    this.blaze = 0;
    this.by = { source: c.swarm.source, sourceKind: c.swarm.sourceKind };
    c.cues?.emit("ployBlaze", c.swarm.x[i], c.swarm.z[i], (CHAIN.men * CHAIN.apart) / 2);
  }

  end(c: PloyContext): void {
    for (const i of standing(c, this.men)) c.swarm.hp[i] = Math.min(c.swarm.hp[i], c.baseHp);
  }

  /** How far along the chain the fire has come, from the bearer (men). */
  get lit(): number {
    return this.blaze < 0 ? -1 : (this.blaze / BLAZE) * CHAIN.men * 1.4;
  }

  private burn(c: PloyContext): Outcome | null {
    const { swarm } = c;
    this.blaze += c.dt;
    this.owed += c.dt;
    if (this.owed >= BITE) {
      Object.assign(swarm, this.by);
      this.men.forEach((uid, k) => {
        const i = uid < 0 ? -1 : swarm.indexOf(uid);
        if (i < 0 || !swarm.isAlive(i) || Math.abs(k - this.bearer) > this.lit) return;
        swarm.damage(i, CHAIN.burns * c.baseHp * this.owed, swarm.x[i], swarm.z[i] + 0.1);
        // He is in flames: that is seen without the flash of a blow.
        swarm.flashUntil[i] = 0;
      });
      swarm.sourceKind = "weapon";
      swarm.source = "";
      this.owed = 0;
    }
    return this.blaze >= BLAZE || standing(c, this.men).length === 0 ? "seen" : null;
  }

  private spot(k: number): [number, number] {
    const across = (k - (CHAIN.men - 1) / 2) * CHAIN.apart;
    return [this.x - Math.sin(this.heading) * across, this.z + Math.cos(this.heading) * across];
  }
}
