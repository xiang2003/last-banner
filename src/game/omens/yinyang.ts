import { YINYANG } from "../../content/omens";
import { blow, type Omen, type OmenContext } from "./Omen";

/** Where one stands on the great taiji: off it, on its light half, on its dark one, or in one of its eyes. */
export type Side = "off" | "light" | "dark" | "eye";

/**
 * 陰陽: a great taiji turns on the ground. In its light half the hero strikes hard and is struck hard, in its dark
 * half everybody on their side mends and strikes softly, and in the eyes both are for the better. An enemy who gets
 * from one half into the other is torn. An enemy's mark is the half it is in (its sign) and until when it cannot be
 * torn again (one more than the omen's second).
 */
export class Yinyang implements Omen {
  readonly id = "yinyang";
  /** Its middle, and how far it has turned (radians). */
  x = 0;
  z = 0;
  yaw = 0;
  /** Where the hero stands. */
  side: Side = "off";
  /** The omen's second in which the hero went from one into another. */
  since = 0;
  private before: ((foe: number) => number) | null = null;

  start(c: OmenContext): void {
    this.x = c.hx;
    this.z = c.hz;
    this.yaw = c.rng() * 2 * Math.PI;
  }

  hold({ hero }: OmenContext): void {
    const { weigh } = hero;
    this.before = weigh;
    hero.weigh = (foe) => (weigh ? weigh(foe) : 1) * (this.side === "light" ? YINYANG.light.frail : 1);
  }

  lift({ hero }: OmenContext): void {
    hero.weigh = this.before;
  }

  guard({ swarm }: OmenContext, _i: number, amount: number): number {
    if (swarm.sourceKind !== "weapon" || this.side === "off") return amount;
    return amount * (this.side === "dark" ? YINYANG.dark.might : YINYANG.light.might);
  }

  update(c: OmenContext): void {
    this.yaw += YINYANG.turns * c.dt;
    this.follow(c);
    const side = this.at(c.hx, c.hz);
    if (side !== this.side) {
      this.side = side;
      this.since = c.t;
      if (side !== "off")
        c.cues?.emit("omenHalf", c.hx, c.hz, side === "eye" ? 1 : 0, side === "dark" ? 1 : 0);
    }
    if (side === "dark" || side === "eye") {
      c.hero.heal(c.hero.maxHp * YINYANG.dark.heals * c.dt);
      c.army.mend(YINYANG.dark.mends * c.dt);
    }
    this.tear(c);
  }

  /** It comes along when the hero gets near its rim. */
  private follow(c: OmenContext): void {
    const [dx, dz] = [c.hx - this.x, c.hz - this.z];
    const far = Math.hypot(dx, dz);
    if (far <= YINYANG.slack) return;
    const go = Math.min(far - YINYANG.slack, YINYANG.follows * c.dt) / far;
    this.x += dx * go;
    this.z += dz * go;
  }

  /** What is under (x, z). */
  at(x: number, z: number): Side {
    const { wide, eye } = YINYANG;
    const [dx, dz] = [x - this.x, z - this.z];
    const r = Math.hypot(dx, dz);
    if (r > wide) return "off";
    const a = Math.atan2(dz, dx) - this.yaw;
    const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
    const head = Math.hypot(u, v - wide / 2);
    const tail = Math.hypot(u, v + wide / 2);
    if (head < eye || tail < eye) return "eye";
    if (head < wide / 2) return "light";
    return tail < wide / 2 || u < 0 ? "dark" : "light";
  }

  private tear(c: OmenContext): void {
    const { swarm } = c;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const side = this.at(swarm.x[i], swarm.z[i]);
      if (side === "off" || side === "eye") continue;
      const sign = side === "light" ? 1 : -1;
      const mark = swarm.mark[i];
      if (mark * sign > 0) continue;
      const torn = mark !== 0 && Math.abs(mark) - 1 <= c.t;
      swarm.mark[i] = sign * (torn ? 1 + c.t + YINYANG.again : Math.max(1, Math.abs(mark)));
      if (!torn) continue;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      c.cues?.emit("omenTorn", x, z, 1, sign);
      blow(c, this.id, i, YINYANG.tears * c.baseHp, x, z);
    }
  }

  end({ swarm }: OmenContext): void {
    swarm.mark.fill(0, 0, swarm.count);
  }
}
