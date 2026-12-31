import { BLOOD } from "../../content/schools";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** 血戰: the less blood he has left, the faster his blades; and they drink. */
export class BloodFrenzy implements SchoolRule {
  readonly mercy = BLOOD.others;
  readonly alarm = BLOOD.alarm;
  /** How deep he is in (1–3). */
  depth = 1;
  private wait = 0;
  private readonly found = new Int32Array(1);

  constructor(private readonly host: SchoolHost) {}

  get cooldownMul(): number {
    return BLOOD.cooldown[this.depth - 1];
  }

  get speedMul(): number {
    return BLOOD.speed[this.depth - 1];
  }

  clear(): void {
    this.wait = 0;
  }

  update(dt: number): void {
    const { host } = this;
    const { hero } = host;
    host.meter.tick("trait", "blademaster", dt);
    if (!hero.alive) return;
    hero.hp = Math.min(hero.hp, hero.maxHp * BLOOD.cap);
    const share = hero.hp / hero.maxHp;
    const depth = BLOOD.below.filter((below) => share < below).length;
    if (depth > this.depth) host.cues?.emit("bloodBoils", hero.position.x, hero.position.z, 0, depth);
    this.depth = depth;
    this.wait -= dt;
    if (this.wait <= 0 && this.cut()) this.wait = BLOOD.every[depth - 1];
  }

  /** One sweep toward whoever is nearest; false: nobody is near enough. */
  private cut(): boolean {
    const { host, found } = this;
    const { hero, swarm } = host;
    const { x, z } = hero.position;
    if (swarm.nearestAlive(x, z, 1, BLOOD.reach, found) === 0) return false;
    const [tx, tz] = [swarm.x[found[0]] - x, swarm.z[found[0]] - z];
    const far = Math.hypot(tx, tz) || 1;
    const each = BLOOD.damage * armed(BLOOD.perWeaponLevel, host.arms());
    let hit = 0;
    swarm.forEachAliveInRadius(x, z, BLOOD.reach, (i) => {
      const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
      const d = Math.hypot(dx, dz) || 1;
      if ((dx * tx + dz * tz) / (d * far) < BLOOD.wide) return;
      hit++;
      blow(host, "blademaster", i, each, BLOOD.big);
    });
    hero.heal(hero.maxHp * Math.min(BLOOD.most, BLOOD.heals * hit), true);
    host.cues?.emit("bloodCuts", x, z, BLOOD.reach, Math.atan2(tz, tx));
    return true;
  }
}
