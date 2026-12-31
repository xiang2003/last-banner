import { PENANCE } from "../../content/schools";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** 苦行: what he suffers comes back as light, and that light is all that heals him. */
export class Penance implements SchoolRule {
  readonly mercy = 0;
  /** What he has suffered since the last light, in shares of his full HP. */
  pain = 0;
  private since = Infinity;

  constructor(private readonly host: SchoolHost) {}

  /** How near the next light is (0–1). */
  get full(): number {
    return Math.min(1, this.pain / PENANCE.every);
  }

  clear(): void {
    // (What he has suffered he takes with him.)
  }

  hurt(amount: number): void {
    // (However hard a blow is, it is worth three lights at most.)
    this.pain = Math.min(PENANCE.every * 3, this.pain + amount / this.host.hero.maxHp);
  }

  update(dt: number): void {
    this.host.meter.tick("trait", "paladin", dt);
    this.since += dt;
    if (this.pain >= PENANCE.every && this.since >= PENANCE.wait && this.host.hero.alive) this.shine();
  }

  private shine(): void {
    const { host } = this;
    const { hero, army, swarm } = host;
    const { x, z } = hero.position;
    const { radius } = PENANCE;
    this.pain -= PENANCE.every;
    this.since = 0;
    const each = PENANCE.damage * armed(PENANCE.perWeaponLevel, host.arms());
    let hit = 0;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      hit += swarm.common(i) ? 1 : PENANCE.great;
      swarm.shove(i, x, z, PENANCE.shove);
      blow(host, "paladin", i, each, PENANCE.big);
    });
    hero.heal(hero.maxHp * Math.min(PENANCE.most, PENANCE.heals * hit), true);
    army.mend(PENANCE.mends, (sx, sz) => Math.hypot(sx - x, sz - z) <= radius);
    host.cues?.emit("painShines", x, z, radius, hit);
  }
}
