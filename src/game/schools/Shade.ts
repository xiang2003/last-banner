import { SHADE } from "../../content/schools";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

interface Step {
  x: number;
  z: number;
  at: number;
}

/** 影舞: her shadow goes the way she went, and dances what she danced; where they meet, both do. */
export class Shade implements SchoolRule {
  /** Where the shadow is; null: it has not come up yet. */
  shadow: Readonly<{ x: number; z: number }> | null = null;
  /** How long she is quick yet (s), and since when they last met. */
  quick = 0;
  since = Infinity;
  /** How long ago the shadow struck last (s). */
  struck = Infinity;
  private readonly way: Step[] = [];
  private t = 0;
  private wait = 0;
  private due = false;
  /** They have been far enough from one another since they last met. */
  private parted = false;

  constructor(private readonly host: SchoolHost) {}

  get cooldownMul(): number {
    return this.quick > 0 ? SHADE.haste.cooldown : 1;
  }

  /** Whether they would turn together if they met now. */
  get longs(): boolean {
    return this.parted && this.since >= SHADE.again;
  }

  clear(): void {
    this.way.length = 0;
    this.shadow = null;
    this.due = this.parted = false;
  }

  /** One of her weapons has gone off. */
  cast(): void {
    this.due = true;
  }

  update(dt: number): void {
    const { host, way } = this;
    const { x, z } = host.hero.position;
    host.meter.tick("trait", "dancer", dt);
    this.t += dt;
    this.since += dt;
    this.struck += dt;
    this.wait -= dt;
    this.quick = Math.max(0, this.quick - dt);
    way.push({ x, z, at: this.t });
    if (this.t - way[0].at < SHADE.lag) {
      this.due = false;
      return;
    }
    while (this.t - way[1].at >= SHADE.lag) way.shift();
    const shadow = way[0];
    this.shadow = shadow;
    const apart = Math.hypot(shadow.x - x, shadow.z - z);
    if (apart >= SHADE.away) this.parted = true;
    if (this.longs && apart <= SHADE.meets) return this.turnTogether(x, z);
    if (!this.due || this.wait > 0) return;
    this.due = false;
    this.wait = SHADE.wait;
    this.struck = 0;
    this.strike(shadow.x, shadow.z, SHADE.radius, SHADE.damage);
    host.cues?.emit("shadeCuts", shadow.x, shadow.z, SHADE.radius);
  }

  private turnTogether(x: number, z: number): void {
    const { radius, damage, shove } = SHADE.both;
    this.since = 0;
    this.parted = this.due = false;
    this.quick = SHADE.haste.seconds;
    this.strike(x, z, radius, damage, shove);
    this.host.cues?.emit("shadeMeets", x, z, radius);
  }

  private strike(x: number, z: number, radius: number, damage: number, shove = 0): void {
    const { host } = this;
    const each = damage * armed(SHADE.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (shove > 0) host.swarm.shove(i, x, z, shove);
      blow(host, "dancer", i, each, SHADE.big);
    });
  }
}
