import { LOOK_COLORS } from "../../../content/enemyArts";
import { THORNS } from "../../../content/lands/forest/ways";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazard, Hazards } from "../../Hazards";

/**
 * Patches of thorns where a sapling has fallen: they slow whoever walks through them, the hero and the
 * crowd alike.
 */
export class Thorns {
  /** The zones that slow the hero, as they lie there (their ids: a zone that is over is used again). */
  private readonly zones: Hazard[] = [];
  private readonly ids: number[] = [];
  private catchAt = 0;
  private until = 0;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly hazards: Hazards,
  ) {}

  forget(): void {
    this.zones.length = this.ids.length = 0;
    this.catchAt = this.until = 0;
  }

  /** A patch at (x, z); where there is one already it only lasts longer. */
  grow(now: number, x: number, z: number, radius: number): void {
    const { most, apart, seconds, slow } = THORNS;
    for (const h of this.zones) {
      if (Math.hypot(h.x - x, h.z - z) > apart || h.radius < radius) continue;
      h.at = now + seconds;
      return;
    }
    if (this.zones.length >= most) return;
    const zone = this.hazards.zone(now, seconds, slow, {
      shape: "circle",
      x,
      z,
      radius,
      look: "venom",
      color: LOOK_COLORS.venom,
    });
    this.zones.push(zone);
    this.ids.push(zone.id);
    this.hazards.cues?.emit("thorns", x, z, radius, seconds);
  }

  update(now: number): void {
    for (let k = this.zones.length - 1; k >= 0; k--) {
      const h = this.zones[k];
      if (h.id === this.ids[k] && now < h.at && this.hazards.list.includes(h)) continue;
      this.zones.splice(k, 1);
      this.ids.splice(k, 1);
    }
    if (this.zones.length === 0 || (now < this.catchAt && this.catchAt - now < 1)) return;
    this.catchAt = now + THORNS.every;
    this.until = now + THORNS.every + 0.1;
    for (const h of this.zones) this.swarm.forEachAliveInRadius(h.x, h.z, h.radius, this.hold);
  }

  private readonly hold = (i: number): void => this.swarm.chill(i, this.until);
}
