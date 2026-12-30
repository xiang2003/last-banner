import { SHAFT } from "../../../content/soldierWays";
import { densest } from "../../weapons/evolved/targeting";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

/** The ground heaves over him this often (s). */
const HEAVES = 0.09;

/**
 * 矮人礦工: he fights in the ranks like the others. Every so often he is gone, a heap of earth runs under the
 * crowd, and he comes up in the middle of it.
 */
export class ShaftDigger implements Way {
  private act: "stands" | "digs" | "goes" | "heaves" = "stands";
  private left: number = SHAFT.above * 0.6;
  private earth = 0;
  private toX = 0;
  private toZ = 0;
  /** How often he has come up. */
  private times = 0;

  step(s: Soldier, dt: number, f: Field): boolean {
    const { swarm, hero } = f;
    const { x: hx, z: hz } = hero.position;
    const { position: p } = s;
    this.left -= this.act === "stands" ? dt * f.haste(s) : dt;
    if (this.act === "stands") {
      if (this.left > 0) return false;
      const i = densest(swarm, hx, hz, SHAFT.reach);
      if (i < 0) return false;
      this.toX = swarm.x[i];
      this.toZ = swarm.z[i];
      this.act = "digs";
      this.left = SHAFT.digs;
      s.walking = false;
      s.swing(f.now, SHAFT.digs / 0.9, true);
      f.cues?.emit("shaftDown", p.x, p.z);
      return true;
    }
    if (this.act === "digs") {
      if (this.left > 0) return true;
      s.under = true;
      this.act = "goes";
      this.left = SHAFT.longest;
      this.earth = 0;
    }
    const [dx, dz] = [this.toX - p.x, this.toZ - p.z];
    const d = Math.hypot(dx, dz);
    if (this.act === "goes") {
      const go = Math.min(d, SHAFT.speed * dt);
      if (d > 1e-3) {
        p.x += (dx / d) * go;
        p.z += (dz / d) * go;
        s.face(dx, dz, dt);
      }
      this.heave(s, dt, f, Math.atan2(dz, dx));
      if (d > go && this.left > 0) return true;
      this.act = "heaves";
      this.left = SHAFT.heaves;
      return true;
    }
    this.heave(s, dt, f, Math.atan2(dz, dx));
    if (this.left <= 0) this.up(s, f);
    return true;
  }

  forget(): void {
    this.act = "stands";
    this.left = SHAFT.above;
  }

  private heave(s: Soldier, dt: number, f: Field, way: number): void {
    this.earth -= dt;
    if (this.earth > 0) return;
    this.earth = HEAVES;
    f.cues?.emit("shaftGoes", s.position.x, s.position.z, 1, way);
  }

  /** Up he comes, and whoever stood there goes up with him. */
  private up(s: Soldier, f: Field): void {
    const { swarm } = f;
    const { blow, toss, vein, gemEvery } = SHAFT;
    const { x, z } = s.position;
    this.act = "stands";
    this.left = SHAFT.above;
    this.times++;
    const rich = (s.fx.way ?? 0) >= 2 && this.times % vein.every === 0;
    const radius = SHAFT.radius * (rich ? vein.wider : 1);
    s.under = false;
    s.swing(f.now, 0.5, true);
    f.splash(s, x, z, radius, f.blow(s) * blow);
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (!swarm.common(i)) return;
      const a = Math.atan2(swarm.z[i] - z, swarm.x[i] - x);
      const [toX, toZ] = [swarm.x[i] + Math.cos(a) * toss.out, swarm.z[i] + Math.sin(a) * toss.out];
      swarm.toss(i, toX, toZ, toss.seconds, toss.daze);
    });
    f.cues?.emit(rich ? "shaftVein" : "shaftUp", x, z, radius);
    const gems = rich ? vein.gems : this.times % gemEvery === 0 ? 1 : 0;
    for (let k = 0; k < gems; k++) {
      const a = (k / Math.max(1, gems)) * Math.PI * 2 + this.times;
      f.treasure(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9);
    }
  }
}
