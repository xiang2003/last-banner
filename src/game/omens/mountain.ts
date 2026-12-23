import { MOUNTAIN } from "../../content/omens";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/**
 * 不動如山: while the hero stands, time all but stops for the enemies, and the mountain's might
 * gathers underfoot; the step that ends it lets the might loose as a quake, and they rush.
 */
export class Mountain implements Omen {
  readonly id = "mountain";
  pace = 1;
  /** 山勢, 0–1. */
  might = 0;

  update(c: OmenContext): void {
    const { swarm, dt, moving } = c;
    const want = moving ? MOUNTAIN.rush : MOUNTAIN.still;
    this.pace += (want - this.pace) * Math.min(1, dt * MOUNTAIN.turn);
    if (moving) {
      if (this.might >= MOUNTAIN.least) this.quake(c);
      this.might = 0;
    } else this.might = Math.min(1, this.might + dt / MOUNTAIN.full);
    // Their steps keep the time they walk in (the elites' models are slowed by the view).
    const lag = dt * (1 - this.pace);
    for (let i = 0; i < swarm.count; i++) if (common(c, i) && swarm.isAlive(i)) swarm.animT0[i] += lag;
  }

  private quake(c: OmenContext): void {
    const { swarm, hx, hz } = c;
    const { might } = this;
    const radius = MOUNTAIN.radius * (0.4 + 0.6 * might);
    swarm.forEachAliveInRadius(hx, hz, radius, (i) => {
      blow(c, this.id, i, MOUNTAIN.damage * might * c.baseHp, hx, hz);
      swarm.shove(i, hx, hz, MOUNTAIN.shove * might);
    });
    c.cues?.emit("omenQuake", hx, hz, radius, might);
  }
}
