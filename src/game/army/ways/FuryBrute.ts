import { FURY } from "../../../content/soldierWays";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

/**
 * 獸人蠻兵: every blow he takes or deals makes him angrier. The angrier he is the harder he hits, and one can
 * see it; at the height of it both fists come down on the ground.
 */
export class FuryBrute implements Way {
  private rage = 0;
  /** The blows he had dealt a step ago. */
  private dealt = 0;
  /** Those he has thrown, on their way down: where, and in how long. */
  private readonly thrown: { x: number; z: number; left: number; damage: number }[] = [];

  step(s: Soldier, dt: number, f: Field): boolean {
    this.landings(s, dt, f);
    if (s.attacks > this.dealt) this.rage = Math.min(1, this.rage + FURY.each);
    this.dealt = s.attacks;
    s.glow = this.rage;
    const { x, z } = s.position;
    if (this.rage < 1 || !f.swarm.anyAliveInRadius(x, z, FURY.slam.radius)) return false;
    this.slam(s, f);
    return false;
  }

  power(): number {
    return 1 + FURY.power * this.rage;
  }

  haste(s: Soldier): number {
    return s.fx.way ? 1 + FURY.haste * this.rage : 1;
  }

  suffers(s: Soldier, amount: number): void {
    this.rage = Math.min(1, this.rage + amount / (s.maxHp * FURY.full));
  }

  forget(s: Soldier): void {
    this.rage = s.glow = 0;
    this.dealt = s.attacks;
    this.thrown.length = 0;
  }

  private slam(s: Soldier, f: Field): void {
    const { radius, blow, shove } = FURY.slam;
    const { throws } = FURY;
    const { swarm } = f;
    const { x, z } = s.position;
    const damage = f.blow(s);
    this.dealt = s.attacks;
    this.rage = 0;
    s.swing(f.now, 0.5, true);
    s.cooldown = Math.max(s.cooldown, 0.5);
    f.splash(s, x, z, radius, damage * blow, shove);
    f.cues?.emit("furySlam", x, z, radius);
    if ((s.fx.way ?? 0) < 2) return;
    let n = 0;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (n >= throws.most || !swarm.common(i)) return;
      n++;
      const a = Math.atan2(swarm.z[i] - z, swarm.x[i] - x);
      const [toX, toZ] = [swarm.x[i] + Math.cos(a) * throws.out, swarm.z[i] + Math.sin(a) * throws.out];
      swarm.toss(i, toX, toZ, throws.seconds, throws.daze);
      this.thrown.push({ x: toX, z: toZ, left: throws.seconds, damage: damage * throws.share });
    });
  }

  /** Whoever was thrown falls on somebody. */
  private landings(s: Soldier, dt: number, f: Field): void {
    const { thrown } = this;
    for (let k = thrown.length - 1; k >= 0; k--) {
      const t = thrown[k];
      t.left -= dt;
      if (t.left > 0) continue;
      thrown.splice(k, 1);
      f.splash(s, t.x, t.z, FURY.throws.radius, t.damage);
      f.cues?.emit("furyThrown", t.x, t.z, FURY.throws.radius);
    }
  }
}
