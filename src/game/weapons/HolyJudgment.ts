import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

const MAX_MARKS = 8;
const RANGE = 10;
const COLOR = 0xffe08a;

/**
 * 聖光審判: marks the ground under nearby enemies; a moment later a pillar of light lands on each
 * mark and hits everything around it hard.
 */
export class HolyJudgment implements Weapon {
  readonly id = "holy" as const;
  level = 1;
  private timer = 1.2;
  private readonly targets = new Int32Array(MAX_MARKS);
  private marks = 0;
  private readonly x = new Float32Array(MAX_MARKS);
  private readonly z = new Float32Array(MAX_MARKS);
  private readonly landAt = new Float32Array(MAX_MARKS);

  /** Pillars announced but not landed yet. */
  get pending(): number {
    return this.marks;
  }

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.holy.levels[this.level - 1];
    const radius = stats.radius * ctx.areaMul;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, stats.cooldown);
      const { swarm, heroX, heroZ } = ctx;
      const found = swarm.nearestAlive(heroX, heroZ, shots(ctx, stats.count), RANGE, this.targets);
      for (let k = 0; k < found && this.marks < MAX_MARKS; k++) {
        const m = this.marks++;
        this.x[m] = swarm.x[this.targets[k]];
        this.z[m] = swarm.z[this.targets[k]];
        this.landAt[m] = ctx.now + stats.delay;
        ctx.effects?.ring(this.x[m], this.z[m], radius, COLOR, stats.delay);
      }
    }
    for (let m = this.marks - 1; m >= 0; m--) {
      if (ctx.now < this.landAt[m]) continue;
      const x = this.x[m];
      const z = this.z[m];
      ctx.swarm.forEachAliveInRadius(x, z, radius, (i) => ctx.swarm.damage(i, stats.damage, x, z));
      ctx.effects?.blast(x, z, radius, COLOR, 0.35);
      ctx.cues?.emit("holyStrike", x, z, radius);
      const last = --this.marks;
      this.x[m] = this.x[last];
      this.z[m] = this.z[last];
      this.landAt[m] = this.landAt[last];
    }
  }

  clear(): void {
    this.marks = 0;
    this.timer = 1.2;
  }
}
