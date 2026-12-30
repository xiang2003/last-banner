import { HORNS } from "../../../content/soldierWays";
import { toughest } from "../../weapons/evolved/targeting";
import type { Soldier } from "../Soldier";
import { Leap } from "./Leap";
import type { Field, Way } from "./Way";

/** Between two hops on the way to somebody (s). */
const BOUNCES = 0.1;

/**
 * 山羊騎兵: from one hop to the next he is on his way to whoever has the most HP near the hero. He comes down
 * beside them, butts them, and is off to their other side.
 */
export class HornRider implements Way {
  private readonly leap = new Leap();
  /** Seconds until the next hop, and whom he is after (0: nobody). */
  private rest = 0;
  private after = 0;
  /** This hop brings him within reach of them. */
  private there = false;

  step(s: Soldier, dt: number, f: Field): boolean {
    if (this.leap.flies) {
      if (this.leap.step(s, dt)) this.lands(s, f);
      return true;
    }
    this.rest -= dt * f.haste(s);
    const { swarm, hero } = f;
    if (this.rest <= 0) {
      const i = toughest(swarm, hero.position.x, hero.position.z, HORNS.reach);
      if (i < 0) return false;
      this.hop(s, i, f);
      return true;
    }
    const j = swarm.indexOf(this.after);
    if (j < 0 || !swarm.isAlive(j)) return false;
    s.walking = false;
    s.face(swarm.x[j] - s.position.x, swarm.z[j] - s.position.z, dt);
    return true;
  }

  forget(): void {
    this.leap.flies = false;
    this.rest = this.after = 0;
  }

  /** Off toward enemy `i`: beside them, if it is not too far. */
  private hop(s: Soldier, i: number, f: Field): void {
    const { swarm } = f;
    const { far, air, high } = HORNS.hop;
    const { x, z } = s.position;
    const again = this.after === swarm.uid[i];
    this.after = swarm.uid[i];
    const off = this.bulk(swarm, i) + HORNS.beside;
    const a = Math.atan2(z - swarm.z[i], x - swarm.x[i]) + (again ? HORNS.round : 0);
    let [toX, toZ] = [swarm.x[i] + Math.cos(a) * off, swarm.z[i] + Math.sin(a) * off];
    const d = Math.hypot(toX - x, toZ - z);
    this.there = d <= far;
    if (!this.there) [toX, toZ] = [x + ((toX - x) / d) * far, z + ((toZ - z) / d) * far];
    f.cues?.emit("hornHop", x, z, air, Math.atan2(toZ - z, toX - x));
    this.leap.start(s, toX, toZ, air, high);
  }

  private lands(s: Soldier, f: Field): void {
    this.rest = BOUNCES;
    const { swarm, now } = f;
    const i = swarm.indexOf(this.after);
    if (!this.there || i < 0 || !swarm.isAlive(i)) return;
    this.rest = s.def.cooldown - HORNS.hop.air;
    const { x, z } = s.position;
    const big = this.bulk(swarm, i);
    // They may have walked on while he was in the air.
    if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) > big + HORNS.beside * 2.5) {
      this.rest = BOUNCES;
      return;
    }
    const way = Math.atan2(swarm.z[i] - z, swarm.x[i] - x);
    const [ex, ez] = [swarm.x[i], swarm.z[i]];
    const common = swarm.common(i);
    s.swing(now, 0.45, true);
    f.hit(s, i, f.blow(s), x, z, HORNS.shove, common ? HORNS.daze : 0);
    if (!common) swarm.chill(i, now + HORNS.slow);
    f.cues?.emit("hornButt", ex, ez, big, way);
  }

  /** How far enemy `i`'s edge is from its middle (m). */
  private bulk(swarm: Field["swarm"], i: number): number {
    const kind = swarm.kinds[swarm.kind[i]];
    return (kind.radius * swarm.scale[i]) / kind.scale;
  }
}
