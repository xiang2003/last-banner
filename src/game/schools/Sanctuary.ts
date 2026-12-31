import { OATH } from "../../content/schools";
import type { MoveVector } from "../Input";
import { blow, type SchoolHost, type SchoolRule } from "./school";

/** One holy ground: where, how big it is, and how long it stays without him. */
export interface Ground {
  x: number;
  z: number;
  r: number;
  left: number;
}

/** 守誓: where he stands, the ground is holy. Simulation only. */
export class Sanctuary implements SchoolRule {
  /** Oldest first. */
  readonly grounds: Ground[] = [];
  private stood = 0;
  private due: number = OATH.tick;

  constructor(private readonly host: SchoolHost) {}

  /** The ground he is in, if any. */
  get here(): Ground | undefined {
    const { x, z } = this.host.hero.position;
    return this.grounds.findLast((g) => Math.hypot(x - g.x, z - g.z) <= g.r);
  }

  get hurtMul(): number {
    return this.here ? OATH.guard : 1;
  }

  clear(): void {
    this.grounds.length = 0;
    this.stood = 0;
  }

  update(dt: number, move: MoveVector): void {
    const { grounds, host } = this;
    host.meter.tick("trait", "paladin", dt);
    this.stood = move.x === 0 && move.z === 0 && host.hero.alive ? this.stood + dt : 0;
    for (const g of grounds) g.left -= dt;
    while (grounds.length > 0 && grounds[0].left <= 0) grounds.shift();
    if (this.stood >= OATH.stands) this.tend(dt);
    this.due -= dt;
    if (this.due > 0) return;
    this.due += OATH.tick;
    this.shine();
  }

  /** He stands: the ground under him grows, or a new one opens. */
  private tend(dt: number): void {
    const { grounds, host } = this;
    const { x, z } = host.hero.position;
    let own = this.here;
    if (!own) {
      own = { x, z, r: OATH.from, left: OATH.stays };
      grounds.push(own);
      if (grounds.length > OATH.most) grounds.shift();
      host.cues?.emit("oathGround", x, z, OATH.from);
    }
    own.left = OATH.stays;
    own.r = Math.min(OATH.to, own.r + ((OATH.to - OATH.from) / OATH.grows) * dt);
  }

  private shine(): void {
    const { grounds, host } = this;
    if (grounds.length === 0) return;
    const { swarm, hero, army } = host;
    const until = host.now() + OATH.tick + 0.15;
    // (Whoever stands in two of them is burnt once.)
    const lit = new Set<number>();
    for (const { x, z, r } of grounds) swarm.forEachAliveInRadius(x, z, r, (i) => lit.add(i));
    for (const i of lit) {
      swarm.chill(i, until);
      blow(host, "paladin", i, OATH.burn, OATH.big);
    }
    if (this.here) hero.heal(hero.maxHp * OATH.heals * OATH.tick);
    army.mend(OATH.mends * OATH.tick, (x, z) => grounds.some((g) => Math.hypot(x - g.x, z - g.z) <= g.r));
  }
}
