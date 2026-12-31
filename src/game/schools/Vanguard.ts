import { VANGUARD } from "../../content/schools";
import type { MoveVector } from "../Input";
import { turnBy } from "../angles";
import { armed, blow, Lately, type SchoolHost, type SchoolRule } from "./school";

/** 先鋒: whoever keeps going one way has the army before him in a wedge, and it goes through whatever is there. */
export class Vanguard implements SchoolRule {
  /** How far the wedge has formed (0–1), whether it charges, and which way (radians). */
  pace = 0;
  charging = false;
  way = 0;
  private readonly lately = new Lately(VANGUARD.again);

  constructor(private readonly host: SchoolHost) {}

  get hurtMul(): number {
    return this.charging ? VANGUARD.guard : 1;
  }

  clear(): void {
    this.pace = 0;
    this.charging = false;
    this.host.army.wedge = null;
  }

  update(dt: number, move: MoveVector): void {
    const { host } = this;
    const { hero, army, cues } = host;
    host.meter.tick("trait", "commander", dt);
    const moving = move.x !== 0 || move.z !== 0;
    const to = moving ? Math.atan2(move.z, move.x) : this.way;
    if (this.pace === 0) this.way = to;
    const straight = moving && Math.cos(to - this.way) >= VANGUARD.straight;
    this.way = turnBy(this.way, to, VANGUARD.turns * dt);
    const change = straight ? dt / VANGUARD.gathers : -dt / VANGUARD.parts;
    this.pace = Math.min(1, Math.max(0, this.pace + change));
    const [x, z] = [Math.cos(this.way), Math.sin(this.way)];
    army.wedge = this.pace > 0 ? { x, z, share: this.pace } : null;
    if (this.pace >= 1 && !this.charging) {
      this.charging = true;
      cues?.emit("wedgeCharges", hero.position.x, hero.position.z, VANGUARD.tip, this.way);
    }
    if (this.pace < 0.6) this.charging = false;
    if (this.charging) this.ram(x, z);
  }

  /** Whoever comes too near to the wedge, or to its leader, is run down and thrown to the side. */
  private ram(wx: number, wz: number): void {
    const { host, lately } = this;
    const { hero, army, swarm } = host;
    const { x, z } = hero.position;
    const now = host.now();
    const men = army.list.filter((s) => s.alive && !s.apart);
    const each =
      VANGUARD.damage * (1 + VANGUARD.perSoldier * men.length) * armed(VANGUARD.perWeaponLevel, host.arms());
    const far = VANGUARD.tip + 3;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const [ex, ez] = [swarm.x[i], swarm.z[i]];
      const [dx, dz] = [ex - x, ez - z];
      if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
      const near = VANGUARD.touch + swarm.kinds[swarm.kind[i]].radius;
      const met =
        Math.hypot(dx - wx * 1.2, dz - wz * 1.2) < near ||
        men.some(({ position: p }) => Math.hypot(ex - p.x, ez - p.z) < near);
      if (!met || !lately.hit(swarm.uid[i], now)) continue;
      const along = dx * wx + dz * wz - 0.8;
      swarm.shove(i, x + wx * along, z + wz * along, VANGUARD.shove);
      blow(host, "commander", i, each, VANGUARD.big);
      host.cues?.emit("wedgeRams", ex, ez, 1, this.way);
    }
  }
}
