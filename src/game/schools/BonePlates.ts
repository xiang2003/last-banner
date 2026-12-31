import { BONES } from "../../content/schools";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** 骨甲: the bones of the fallen close round him; one softens a blow and bursts, and too many fly out as spears. */
export class BonePlates implements SchoolRule {
  plates = 0;
  private fallen = 0;
  /** How long until another may close round him (s). */
  private wait = 0;
  private turn = 0;

  constructor(private readonly host: SchoolHost) {}

  get most(): number {
    return this.host.level() >= BONES.from ? BONES.more : BONES.most;
  }

  clear(): void {
    // (What he wears goes with him.)
    this.fallen = 0;
  }

  fell(x: number, z: number): void {
    const { position } = this.host.hero;
    if (Math.hypot(x - position.x, z - position.z) <= BONES.near) this.fallen++;
  }

  get hurtMul(): number {
    return this.plates > 0 ? BONES.guard : 1;
  }

  hurt(): void {
    if (this.plates === 0) return;
    this.plates--;
    const { host } = this;
    const { x, z } = host.hero.position;
    const { radius, damage, shove } = BONES.burst;
    const each = damage * armed(BONES.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => {
      blow(host, "lich", i, each, BONES.big);
      host.swarm.shove(i, x, z, shove);
    });
    host.cues?.emit("plateBurst", x, z, radius, this.plates);
  }

  update(dt: number): void {
    const { host } = this;
    host.meter.tick("trait", "lich", dt);
    this.wait -= dt;
    // Where nobody falls but bosses, the floor itself gives bones.
    if (host.floor()) this.fallen += (BONES.every / BONES.floor) * dt;
    if (this.fallen < BONES.every || this.wait > 0) return;
    this.fallen = 0;
    this.wait = BONES.wait;
    if (this.plates >= this.most) this.loose();
    else {
      this.plates++;
      const { x, z } = host.hero.position;
      host.cues?.emit("boneJoins", x, z, 0, this.plates);
    }
  }

  /** All but a few of them fly out, evenly round him. */
  private loose(): void {
    const { host } = this;
    const { swarm, hero } = host;
    const { x, z } = hero.position;
    const { reach, half, damage } = BONES.spear;
    const each = damage * armed(BONES.perWeaponLevel, host.arms());
    const n = this.plates - BONES.keeps;
    this.plates = BONES.keeps;
    this.turn += 0.7;
    for (let k = 0; k < n; k++) {
      const way = this.turn + (k / n) * Math.PI * 2;
      const [wx, wz] = [Math.cos(way), Math.sin(way)];
      for (let i = 0; i < swarm.count; i++) {
        if (!swarm.isAlive(i)) continue;
        const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
        const along = dx * wx + dz * wz;
        const wide = half + swarm.kinds[swarm.kind[i]].radius;
        if (along > 0 && along < reach && Math.abs(dx * wz - dz * wx) <= wide)
          blow(host, "lich", i, each, BONES.big);
      }
      host.cues?.emit("boneSpear", x, z, reach, way);
    }
  }
}
