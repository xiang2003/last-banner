import { SILENCE } from "../../content/omens";
import { BALANCE } from "../../content/balance";
import { blow, type Omen, type OmenContext } from "./Omen";

/**
 * 靜默: none of the hero's weapons strike, the soldiers fight with twice the fury, and whoever the hero
 * runs into is thrown aside. An enemy's mark is the omen's second from which it can be hit again.
 */
export class Silence implements Omen {
  readonly id = "silence";
  readonly silent = true;

  hold(c: OmenContext): void {
    c.stillWeapons();
    c.army.fury = SILENCE.fury;
  }

  lift(c: OmenContext): void {
    c.army.fury = 1;
  }

  update(c: OmenContext): void {
    if (!c.moving) return;
    const { swarm, hx, hz } = c;
    let hit = 0;
    const reach = BALANCE.hero.radius + SILENCE.reach;
    for (let i = 0; i < swarm.count; i++) {
      const near = reach + swarm.kinds[swarm.kind[i]].radius;
      const dx = swarm.x[i] - hx;
      const dz = swarm.z[i] - hz;
      if (dx * dx + dz * dz > near * near || !swarm.isAlive(i) || swarm.mark[i] > c.t) continue;
      swarm.mark[i] = c.t + SILENCE.again;
      blow(c, this.id, i, SILENCE.damage * c.baseHp, hx, hz);
      swarm.shove(i, hx, hz, SILENCE.shove);
      swarm.root(i, c.now + SILENCE.daze);
      hit++;
    }
    if (hit > 0) c.cues?.emit("omenRam", hx, hz, reach, hit);
  }

  end({ swarm }: OmenContext): void {
    swarm.mark.fill(0, 0, swarm.count);
  }
}
