import { GIANTS } from "../../content/omens";
import type { Heading } from "../EnemySwarm";
import { blow, common, type Omen, type OmenContext } from "./Omen";

interface Giant {
  uid: number;
  /** What it was before. */
  scale: number;
  hp: number;
  /** 0–1. */
  grown: number;
  /** When its foot comes down (the omen's clock), and where; 0 while it is not lifted. */
  footAt: number;
  footX: number;
  footZ: number;
  next: number;
  side: number;
}

/**
 * 巨人之夢: a few of the crowd swell to giants. Only their picture grows, not the body others bump
 * into. Wherever a foot comes down it crushes their own kind, and the hero; they burst into treasure.
 */
export class Giants implements Omen {
  readonly id = "giants";
  readonly list: Giant[] = [];
  private made = 0;
  private next: number = GIANTS.every;
  private c!: OmenContext;

  hold(c: OmenContext): void {
    this.c = c;
  }

  start(c: OmenContext): void {
    for (let k = 0; k < GIANTS.first; k++) this.swell(c);
  }

  /** One of the crowd, not too near and not out of sight, begins to grow. */
  private swell(c: OmenContext): void {
    const { swarm } = c;
    let pick = -1;
    let n = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || !common(c, i) || swarm.mark[i] > 0) continue;
      const d = Math.hypot(swarm.x[i] - c.hx, swarm.z[i] - c.hz);
      // Any of them, with the same chance.
      if (d >= GIANTS.near && d <= GIANTS.far && c.rng() * ++n < 1) pick = i;
    }
    if (pick < 0) return;
    this.made++;
    swarm.mark[pick] = 1;
    this.list.push({
      uid: swarm.uid[pick],
      scale: swarm.scale[pick],
      hp: swarm.maxHp[pick],
      grown: 0,
      footAt: 0,
      footX: 0,
      footZ: 0,
      next: c.t + GIANTS.growFor,
      side: 1,
    });
    swarm.hp[pick] *= GIANTS.hp;
    swarm.maxHp[pick] *= GIANTS.hp;
    c.cues?.emit("omenGiant", swarm.x[pick], swarm.z[pick]);
  }

  update(c: OmenContext): void {
    const { swarm } = c;
    if (c.t >= this.next && this.made < GIANTS.most) {
      this.next = c.t + GIANTS.every;
      this.swell(c);
    }
    for (let k = this.list.length - 1; k >= 0; k--) {
      const g = this.list[k];
      const i = swarm.indexOf(g.uid);
      if (i < 0 || !swarm.isAlive(i)) {
        this.list.splice(k, 1);
        continue;
      }
      g.grown = Math.min(1, g.grown + c.dt / GIANTS.growFor);
      swarm.scale[i] = g.scale * (1 + (GIANTS.size - 1) * g.grown);
      if (g.footAt === 0 && c.t >= g.next) this.raiseFoot(c, g, i);
      else if (g.footAt > 0 && c.t >= g.footAt) this.stamp(c, g);
    }
  }

  /** A foot goes up: the ground shows where it will come down. */
  private raiseFoot(c: OmenContext, g: Giant, i: number): void {
    const { swarm } = c;
    const dx = c.hx - swarm.x[i];
    const dz = c.hz - swarm.z[i];
    const d = Math.hypot(dx, dz) || 1;
    const ahead = Math.min(d, GIANTS.stride + swarm.speedOf(i) * GIANTS.speed * GIANTS.warn);
    g.side = -g.side;
    g.footX = swarm.x[i] + (dx / d) * ahead - (dz / d) * 0.45 * g.side;
    g.footZ = swarm.z[i] + (dz / d) * ahead + (dx / d) * 0.45 * g.side;
    g.footAt = c.t + GIANTS.warn;
    c.hazards.strike(c.now, GIANTS.warn, GIANTS.hurt, {
      shape: "circle",
      x: g.footX,
      z: g.footZ,
      radius: GIANTS.radius,
    });
  }

  private stamp(c: OmenContext, g: Giant): void {
    const { swarm } = c;
    g.footAt = 0;
    g.next = c.t + Math.max(0, GIANTS.step - GIANTS.warn);
    swarm.forEachAliveInRadius(g.footX, g.footZ, GIANTS.radius, (i) => {
      if (swarm.mark[i] > 0) return;
      blow(c, this.id, i, GIANTS.damage * c.baseHp, g.footX, g.footZ);
      swarm.shove(i, g.footX, g.footZ, GIANTS.shove);
    });
    c.cues?.emit("omenStep", g.footX, g.footZ, GIANTS.radius);
  }

  heading(i: number, way: Heading): void {
    if (this.c.swarm.mark[i] === 0) return;
    way.x *= GIANTS.speed;
    way.z *= GIANTS.speed;
  }

  died(c: OmenContext, x: number, z: number, _kind: number, i: number): void {
    if (i < 0 || c.swarm.mark[i] === 0) return;
    const worth = GIANTS.worth + GIANTS.worthPerMinute * c.minutes;
    for (let k = 0; k < GIANTS.gems; k++) {
      const a = (k / GIANTS.gems) * Math.PI * 2;
      const r = k % 2 ? 1.5 : 0.8;
      c.gems.drop(x + Math.cos(a) * r, z + Math.sin(a) * r, worth);
    }
    c.cues?.emit("omenTreasure", x, z, 1.8, GIANTS.gems);
  }

  end({ swarm }: OmenContext): void {
    for (const g of this.list) {
      const i = swarm.indexOf(g.uid);
      if (i < 0) continue;
      swarm.scale[i] = g.scale;
      if (swarm.isAlive(i)) swarm.hp[i] = Math.max(1, (swarm.hp[i] / swarm.maxHp[i]) * g.hp);
      swarm.maxHp[i] = g.hp;
    }
    this.list.length = 0;
    swarm.mark.fill(0, 0, swarm.count);
  }
}
