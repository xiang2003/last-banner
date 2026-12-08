import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

const COLOR = 0xdfe8ff;
/** First swing comes quickly so a new run feels responsive. */
const FIRST_SWING = 0.4;

/** 旋風劍斬: on a cooldown, hits every enemy within a radius of the hero. */
export class WhirlSlash implements Weapon {
  readonly id = "whirl" as const;
  level = 1;
  private timer = FIRST_SWING;

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.whirl.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, stats.cooldown);
    const { heroX, heroZ, swarm } = ctx;
    const radius = stats.radius * ctx.areaMul;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.damage(i, stats.damage, heroX, heroZ);
    });
    ctx.effects?.ring(heroX, heroZ, radius, COLOR, 0.22);
    ctx.cues?.emit("whirl", heroX, heroZ, radius);
  }

  clear(): void {
    this.timer = FIRST_SWING;
  }
}
