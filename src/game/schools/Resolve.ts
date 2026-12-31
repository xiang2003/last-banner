import { RESOLVE } from "../../content/schools";
import type { Soldier } from "../army/Soldier";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** A sword of light that has come down: where, how wide, how long ago (s). */
export interface FallenSword {
  x: number;
  z: number;
  radius: number;
  since: number;
}

/** So many of the enemies are looked at when it seeks the thick of them. */
const LOOKS = 24;
/** Whoever stands this near to one of them counts for the place (m), a great one as so many. */
const THICK = 2.2;
const GREAT = 4;

/** 眾志: every few seconds the soldiers lend him their strength, and it falls on the enemy as one great sword. */
export class Resolve implements SchoolRule {
  /** How far the light has gathered (0–1; 0: it does not), and who lends it. */
  gathered = 0;
  readonly lenders: Soldier[] = [];
  sword: FallenSword | null = null;
  private due: number = RESOLVE.every * 0.5;

  constructor(private readonly host: SchoolHost) {}

  clear(): void {
    this.gathered = 0;
    this.lenders.length = 0;
    this.sword = null;
  }

  update(dt: number): void {
    const { host, sword } = this;
    host.meter.tick("trait", "banner", dt);
    if (sword && (sword.since += dt) > RESOLVE.stays) this.sword = null;
    this.due -= dt;
    if (this.due > 0) return;
    if (this.gathered === 0 && !this.thickest()) return;
    this.call();
    this.gathered = Math.min(1, this.gathered + dt / RESOLVE.gathers);
    if (this.gathered >= 1) this.fall();
  }

  /** Whoever is near enough now. */
  private call(): void {
    const { hero, army } = this.host;
    const { x, z } = hero.position;
    this.lenders.length = 0;
    for (const s of army.list)
      if (s.alive && Math.hypot(s.position.x - x, s.position.z - z) <= RESOLVE.near) this.lenders.push(s);
  }

  /** Where the enemies stand thickest within reach; null: there is nobody. */
  private thickest(): { x: number; z: number } | null {
    const { swarm, hero } = this.host;
    const { x, z } = hero.position;
    const near: number[] = [];
    swarm.forEachAliveInRadius(x, z, RESOLVE.reach, (i) => {
      near.push(i);
    });
    let best = -1;
    let most = 0;
    const step = Math.ceil(near.length / LOOKS);
    for (let k = 0; k < near.length; k += step) {
      const [cx, cz] = [swarm.x[near[k]], swarm.z[near[k]]];
      let worth = 0;
      for (const i of near)
        if (Math.hypot(swarm.x[i] - cx, swarm.z[i] - cz) <= THICK) worth += swarm.common(i) ? 1 : GREAT;
      if (worth <= most) continue;
      most = worth;
      best = near[k];
    }
    return best < 0 ? null : { x: swarm.x[best], z: swarm.z[best] };
  }

  private fall(): void {
    const { host, lenders } = this;
    const { swarm, cues } = host;
    this.gathered = 0;
    this.due = RESOLVE.every - RESOLVE.gathers;
    const at = this.thickest();
    if (!at) return;
    const { x, z } = at;
    const n = lenders.length;
    const radius = Math.min(RESOLVE.most, RESOLVE.radius + RESOLVE.wider * n);
    const each = (RESOLVE.damage + RESOLVE.each * n) * armed(RESOLVE.perWeaponLevel, host.arms());
    this.sword = { x, z, radius, since: 0 };
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      swarm.shove(i, x, z, RESOLVE.shove);
      blow(host, "banner", i, each, RESOLVE.big);
    });
    cues?.emit("swordFalls", x, z, radius, n);
  }
}
