import { GUARDS } from "../../content/schools";
import type { Soldier } from "../army/Soldier";
import type { SchoolHost, SchoolRule } from "./school";

/** 親衛: the nearest of the picked few takes his share of every blow meant for the commander. */
export class Guards implements SchoolRule {
  constructor(private readonly host: SchoolHost) {}

  /** Who would step in now, if anybody is near enough. */
  get next(): Soldier | null {
    const { army, hero } = this.host;
    let best: Soldier | null = null;
    let near: number = GUARDS.near;
    for (const s of army.list) {
      const d = Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z);
      if (!s.alive || d >= near) continue;
      near = d;
      best = s;
    }
    return best;
  }

  get hurtMul(): number {
    return this.next ? 1 - GUARDS.takes : 1;
  }

  hurt(amount: number): void {
    const { next, host } = this;
    if (!next) return;
    const { x, z } = next.position;
    const [dx, dz] = [host.hero.position.x - x, host.hero.position.z - z];
    host.cues?.emit("guardSteps", x, z, Math.hypot(dx, dz), Math.atan2(dz, dx));
    host.army.hurt(next, (amount * GUARDS.takes) / (1 - GUARDS.takes), host.now());
  }

  update(): void {
    // (What else is different about them is the roster's and the army's.)
  }

  clear(): void {
    // (Nothing of it lies about.)
  }
}
