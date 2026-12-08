import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

const COLOR = 0x8ae0ff;

/** 冰霜新星: a burst of cold around the hero that damages and slows everything it touches. */
export class FrostNova implements Weapon {
  readonly id = "frost" as const;
  level = 1;
  private timer = 1;

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.frost.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, stats.cooldown);
    const { swarm, heroX, heroZ } = ctx;
    const radius = stats.radius * ctx.areaMul;
    const until = ctx.now + stats.chill;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.chill(i, until);
      swarm.damage(i, stats.damage, heroX, heroZ);
    });
    ctx.effects?.blast(heroX, heroZ, radius, COLOR, 0.4);
    ctx.cues?.emit("frostNova", heroX, heroZ, radius);
  }

  clear(): void {
    this.timer = 1;
  }
}
