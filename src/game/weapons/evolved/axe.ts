import { EVOLUTIONS } from "../../../content/evolutions";
import { Axes } from "../ReturningAxe";
import type { CombatContext, Weapon } from "../Weapon";

/** 雙刃迴旋: four axes a throw, one each way round the hero, turning 45° every throw. */
export class TwinAxes implements Weapon {
  readonly id = "axe" as const;
  readonly form = "twinAxes" as const;
  level = 5;
  readonly axes = new Axes({ throw: "twinThrow", hit: "axeHit" });

  update(dt: number, ctx: CombatContext): void {
    this.axes.update(dt, ctx, EVOLUTIONS.axe.twinAxes.stats, 0xffc040);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.axes.clear(ctx);
  }
}

/** 巨斧: one huge, slow axe that hits very hard and shoves a whole line of the crowd aside. */
export class GreatAxe implements Weapon {
  readonly id = "axe" as const;
  readonly form = "greatAxe" as const;
  level = 5;
  readonly axes = new Axes({ throw: "axeThrow", hit: "greatAxeHit" });

  update(dt: number, ctx: CombatContext): void {
    this.axes.update(dt, ctx, EVOLUTIONS.axe.greatAxe.stats, 0x7ea8f4);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.axes.clear(ctx);
  }
}

/** 斧刃風暴: the axes come back but do not land: they circle the hero for a while, cutting. */
export class AxeStorm implements Weapon {
  readonly id = "axe" as const;
  readonly form = "axeStorm" as const;
  level = 5;
  readonly axes = new Axes({ throw: "axeThrow", hit: "axeHit", circle: "axeCircle" });

  update(dt: number, ctx: CombatContext): void {
    this.axes.update(dt, ctx, EVOLUTIONS.axe.axeStorm.stats, 0x4ed4f4);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.axes.clear(ctx);
  }
}
