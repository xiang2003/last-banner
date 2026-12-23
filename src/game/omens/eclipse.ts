import { ECLIPSE } from "../../content/omens";
import type { Heading } from "../EnemySwarm";
import { common, type Omen, type OmenContext } from "./Omen";

const FORGET = (ECLIPSE.light + ECLIPSE.forget) ** 2;

/**
 * 日蝕: out in the dark the enemies cannot see the hero. They wander, and a blow there strikes twice as
 * hard; whoever stumbles into the light throws itself at the hero. An enemy's mark says it has seen.
 */
export class Eclipse implements Omen {
  readonly id = "eclipse";
  private c!: OmenContext;
  private before = { haste: 1, might: 1 };

  start(c: OmenContext): void {
    // Those already beside the hero are no surprise to anyone.
    for (let i = 0; i < c.swarm.count; i++) c.swarm.mark[i] = this.far2(c, i) < FORGET ? 1 : 0;
  }

  hold(c: OmenContext): void {
    this.c = c;
    const { swarm } = c;
    swarm.blind = ECLIPSE.light;
    this.before = { haste: swarm.rouseHaste, might: swarm.rouseDamage };
    swarm.rouseHaste = Math.max(swarm.rouseHaste, ECLIPSE.haste);
    swarm.rouseDamage = Math.max(swarm.rouseDamage, ECLIPSE.might);
  }

  lift({ swarm }: OmenContext): void {
    swarm.blind = 0;
    swarm.rouseHaste = this.before.haste;
    swarm.rouseDamage = this.before.might;
  }

  guard(c: OmenContext, i: number, amount: number): number {
    return c.swarm.isBlind(i) ? amount * ECLIPSE.blow : amount;
  }

  heading(i: number, way: Heading): void {
    const { swarm, t } = this.c;
    if (!swarm.isBlind(i)) return;
    // Everyone has a way of its own, slowly turning.
    const uid = swarm.uid[i];
    const a = uid * 2.399 + t * (uid % 2 ? 0.5 : -0.4);
    way.x = way.x * ECLIPSE.drawn + Math.cos(a) * ECLIPSE.wander;
    way.z = way.z * ECLIPSE.drawn + Math.sin(a) * ECLIPSE.wander;
  }

  update(c: OmenContext): void {
    const { swarm } = c;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const d2 = this.far2(c, i);
      if (swarm.mark[i] === 0 && d2 < ECLIPSE.light ** 2) {
        swarm.mark[i] = 1;
        if (!common(c, i)) continue;
        swarm.rouse(i, c.now + ECLIPSE.frenzy);
        c.cues?.emit("omenSeen", swarm.x[i], swarm.z[i]);
      } else if (swarm.mark[i] === 1 && d2 > FORGET) swarm.mark[i] = 0;
    }
  }

  private far2(c: OmenContext, i: number): number {
    return (c.swarm.x[i] - c.hx) ** 2 + (c.swarm.z[i] - c.hz) ** 2;
  }

  end({ swarm }: OmenContext): void {
    swarm.mark.fill(0, 0, swarm.count);
    // Nobody is left in a frenzy that is over (on the citadel the banners rouse them again at once).
    swarm.rousedUntil.fill(0, 0, swarm.count);
  }
}
