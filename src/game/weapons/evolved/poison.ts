import { EVOLUTIONS } from "../../../content/evolutions";
import { Clouds } from "../PoisonFlask";
import type { CombatContext, Weapon } from "../Weapon";

/**
 * 瘟疫: clouds as before, but an enemy that dies in one leaves a smaller cloud where it fell, which
 * can kill and spread again. Thick crowds carry the poison themselves.
 */
export class Plague implements Weapon {
  readonly id = "poison" as const;
  readonly form = "plague" as const;
  level = 5;
  readonly clouds = new Clouds(EVOLUTIONS.poison.plague.stats.maxClouds, {
    color: 0xd8e060,
    burst: "plagueFlask",
    cloud: "plagueLaid",
  });

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.poison.plague.stats;
    this.clouds.update(dt, ctx, s, {
      // A full field keeps its clouds: the plague waits for room rather than cutting one short.
      killed: (x, z, c) => {
        if (this.clouds.cloud(x, z, s.spreadRadius * c.areaMul, s.spreadDuration, c, false))
          c.cues?.emit("plagueSpread", x, z);
      },
    });
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.clouds.clear(ctx);
  }
}

/** 腐蝕: enemies in a cloud take more damage from everything, soldiers' blows included. */
export class Corrosion implements Weapon {
  readonly id = "poison" as const;
  readonly form = "corrosion" as const;
  level = 5;
  readonly clouds = new Clouds(16, { color: 0x4adcc0, burst: "acidFlask", cloud: "acidLaid" });

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.poison.corrosion.stats;
    this.clouds.update(dt, ctx, s, {
      inside: (i, c) => {
        c.swarm.expose(i, c.now + s.exposeFor);
        c.cues?.emit("corrode", c.swarm.x[i], c.swarm.z[i]);
      },
    });
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.clouds.clear(ctx);
  }
}

/** 毒沼: fewer, much larger clouds that last long and slow whatever wades through them. */
export class Miasma implements Weapon {
  readonly id = "poison" as const;
  readonly form = "miasma" as const;
  level = 5;
  readonly clouds = new Clouds(16, { color: 0xa86ad8, burst: "bogBurst", cloud: "bogLaid" });

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.poison.miasma.stats;
    this.clouds.update(dt, ctx, s, { inside: (i, c) => c.swarm.chill(i, c.now + s.chill) });
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.clouds.clear(ctx);
  }
}
