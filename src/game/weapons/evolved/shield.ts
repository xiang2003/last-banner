import { EVOLUTIONS } from "../../../content/evolutions";
import { ShieldRing } from "../GuardShield";
import type { CombatContext, Weapon } from "../Weapon";

/** 聖盾環: twice the shields on a wider ring: a wall all round the hero. */
export class HolyRing implements Weapon {
  readonly id = "shield" as const;
  readonly form = "holyRing" as const;
  level = 5;
  readonly ring = new ShieldRing("holyShieldHit");

  update(dt: number, ctx: CombatContext): void {
    this.ring.update(dt, ctx, EVOLUTIONS.shield.holyRing.stats, 0xffe08a);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.ring.clear(ctx);
  }
}

/** 尖刺盾: spiked shields that spin fast and cut deep: a weapon more than a wall. */
export class SpikedShield implements Weapon {
  readonly id = "shield" as const;
  readonly form = "spikedShield" as const;
  level = 5;
  readonly ring = new ShieldRing("spikeHit", "spikedShield");

  update(dt: number, ctx: CombatContext): void {
    this.ring.update(dt, ctx, EVOLUTIONS.shield.spikedShield.stats, 0xff7a5a);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.ring.clear(ctx);
  }
}

/** 衝擊盾: every few seconds the shields fly out together and back, hitting hard and far. */
export class ShieldBurst implements Weapon {
  readonly id = "shield" as const;
  readonly form = "shieldBurst" as const;
  level = 5;
  readonly ring = new ShieldRing();

  update(dt: number, ctx: CombatContext): void {
    this.ring.update(dt, ctx, EVOLUTIONS.shield.shieldBurst.stats, 0x7af0ff);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.ring.clear(ctx);
  }
}
