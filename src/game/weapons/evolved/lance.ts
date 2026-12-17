import { EVOLUTIONS } from "../../../content/evolutions";
import { Lances } from "../Lance";
import type { CombatContext, Weapon } from "../Weapon";

/** 龍槍: a single thrust, very long and wide, four times as hard on elites and bosses. */
export class DragonLance implements Weapon {
  readonly id = "lance" as const;
  readonly form = "dragonLance" as const;
  level = 5;
  readonly lances = new Lances({ thrust: "dragonThrust", tip: "dragonTip" });

  update(dt: number, ctx: CombatContext): void {
    this.lances.update(dt, ctx, EVOLUTIONS.lance.dragonLance.stats, 0xffb040);
  }

  clear(): void {
    this.lances.clear();
  }
}

/** 連環槍: four thrusts in a quick row, each aimed anew. */
export class LanceFlurry implements Weapon {
  readonly id = "lance" as const;
  readonly form = "lanceFlurry" as const;
  level = 5;
  readonly lances = new Lances({ thrust: "flurryThrust" });

  update(dt: number, ctx: CombatContext): void {
    this.lances.update(dt, ctx, EVOLUTIONS.lance.lanceFlurry.stats, 0xc8f0ff);
  }

  clear(): void {
    this.lances.clear();
  }
}

/** 十字槍陣: four lances at once, one each way round the hero, turning 45° every thrust. */
export class CrossLances implements Weapon {
  readonly id = "lance" as const;
  readonly form = "crossLances" as const;
  level = 5;
  readonly lances = new Lances({ volley: "crossLances" });

  update(dt: number, ctx: CombatContext): void {
    this.lances.update(dt, ctx, EVOLUTIONS.lance.crossLances.stats, 0xffe08a);
  }

  clear(): void {
    this.lances.clear();
  }
}
