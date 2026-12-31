import { PETALS } from "../../content/schools";
import type { MoveVector } from "../Input";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** 飛花: petals gather round her while she moves, and cut whoever comes near. */
export class Petals implements SchoolRule {
  count = 0;
  private walked = 0;
  private stood = 0;
  private due: number = PETALS.tick;

  constructor(private readonly host: SchoolHost) {}

  get most(): number {
    return this.host.level() >= PETALS.from ? PETALS.more : PETALS.most;
  }

  /** Full bloom. */
  get full(): boolean {
    return this.count >= this.most;
  }

  get speedMul(): number {
    return this.full ? PETALS.speed : 1;
  }

  get cooldownMul(): number {
    return this.full ? PETALS.cooldown : 1;
  }

  clear(): void {
    this.walked = this.stood = 0;
  }

  /** A blow scatters some of them, and they cut whoever they fly through. */
  hurt(): void {
    const { host } = this;
    const lost = Math.min(this.count, PETALS.lost);
    if (lost === 0) return;
    this.count -= lost;
    const { x, z } = host.hero.position;
    const { radius, damage } = PETALS.scatter;
    const each = lost * damage * armed(PETALS.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => blow(host, "dancer", i, each, PETALS.big));
    host.cues?.emit("petalsScatter", x, z, radius, lost);
  }

  update(dt: number, move: MoveVector): void {
    const { host } = this;
    host.meter.tick("trait", "dancer", dt);
    const { x, z } = host.hero.position;
    if (move.x !== 0 || move.z !== 0) {
      this.stood = 0;
      this.walked += dt;
      if (this.walked >= PETALS.every) {
        this.walked -= PETALS.every;
        if (!this.full) {
          this.count++;
          host.cues?.emit(this.full ? "petalsFull" : "petalJoins", x, z, PETALS.ring, this.count);
        }
      }
    } else {
      this.stood += dt;
      if (this.stood > PETALS.rests + PETALS.withers && this.count > 0) {
        this.stood -= PETALS.withers;
        this.count--;
      }
    }
    this.due -= dt;
    if (this.due > 0) return;
    this.due += PETALS.tick;
    if (this.count === 0) return;
    const each = (PETALS.damage * this.count * PETALS.tick) / PETALS.most;
    const damage = each * armed(PETALS.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, PETALS.ring + PETALS.reach, (i) =>
      blow(host, "dancer", i, damage, PETALS.big),
    );
  }
}
