import { TUSKS } from "../../../content/soldierWays";
import { densest } from "../../weapons/evolved/targeting";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

/** It scrapes the ground, and throws up earth beside its furrow, this often (s). */
const SCRAPES = 0.2;
const PLOUGHS = 0.07;

/**
 * 野豬騎兵: he fights beside the others until the boar has had enough of it. Then it paws the ground, runs
 * straight through the crowd, turns, and runs back.
 */
export class TuskRider implements Way {
  private act: "stands" | "paws" | "runs" | "skids" = "stands";
  /** Seconds until it has had enough; what is left of what it does; when the earth flies next. */
  private rest: number = TUSKS.every * 0.5;
  private left = 0;
  private earth = 0;
  private back = false;
  private dirX = 1;
  private dirZ = 0;
  /** How far it has come, how far it will go, and where the last fire burns (m). */
  private ran = 0;
  private far = 0;
  private burnt = 0;
  private damage = 0;
  /** Whom it has run over this time. */
  private readonly struck = new Set<number>();

  step(s: Soldier, dt: number, f: Field): boolean {
    switch (this.act) {
      case "stands":
        return this.stands(s, dt, f);
      case "paws":
        this.scrape(s, dt, f);
        break;
      case "runs":
        this.runs(s, dt, f);
        break;
      default:
        this.skids(s, dt, f);
    }
    return true;
  }

  forget(s: Soldier): void {
    this.act = "stands";
    this.rest = TUSKS.every * 0.5;
    this.struck.clear();
    s.rushes = false;
  }

  private stands(s: Soldier, dt: number, f: Field): boolean {
    this.rest -= dt * f.haste(s);
    if (this.rest > 0) return false;
    const { swarm } = f;
    const { x, z } = s.position;
    const i = densest(swarm, x, z, TUSKS.reach);
    if (i < 0) return false;
    this.aim(swarm.x[i] - x, swarm.z[i] - z);
    this.act = "paws";
    this.left = TUSKS.paws;
    this.earth = 0;
    this.back = s.walking = false;
    s.swing(f.now, TUSKS.paws / 0.9, true);
    return true;
  }

  private scrape(s: Soldier, dt: number, f: Field): void {
    s.face(this.dirX, this.dirZ, dt);
    const { x, z } = s.position;
    this.earth -= dt;
    if (this.earth <= 0) {
      this.earth = SCRAPES;
      f.cues?.emit("tuskPaws", x, z, 1, this.way);
    }
    this.left -= dt;
    if (this.left <= 0) this.off(s, TUSKS.far, f);
  }

  private off(s: Soldier, far: number, f: Field): void {
    this.act = "runs";
    this.ran = this.burnt = this.earth = 0;
    this.far = far;
    this.damage = f.blow(s) * TUSKS.blow;
    this.struck.clear();
    s.rushes = s.walking = true;
    f.cues?.emit("tuskRuns", s.position.x, s.position.z, far, this.way);
  }

  private runs(s: Soldier, dt: number, f: Field): void {
    const go = Math.min(TUSKS.speed * dt, this.far - this.ran);
    const { position: p } = s;
    p.x += this.dirX * go;
    p.z += this.dirZ * go;
    this.ran += go;
    s.face(this.dirX, this.dirZ, dt);
    this.tramples(s, f);
    const way = s.fx.way ?? 0;
    this.earth -= dt;
    if (this.earth <= 0) {
      this.earth = PLOUGHS;
      f.cues?.emit("tuskFurrow", p.x, p.z, 1, this.way);
    }
    if (way >= 2 && this.ran - this.burnt >= TUSKS.fires) {
      this.burnt = this.ran;
      f.ground(s, p.x, p.z, TUSKS.fire);
    }
    if (this.ran < this.far) return;
    s.rushes = s.walking = false;
    this.act = "skids";
    this.left = TUSKS.skids;
    f.cues?.emit("tuskSkids", p.x, p.z, 1, this.way);
  }

  /** Whoever stands in its way is hurt and thrown to the side they are on. */
  private tramples(s: Soldier, f: Field): void {
    const { lane, shove, toss, more, most } = TUSKS;
    const { swarm } = f;
    const { x, z } = s.position;
    const { dirX, dirZ, struck } = this;
    const hurls = (s.fx.way ?? 0) >= 1;
    swarm.forEachAliveInRadius(x, z, lane, (i) => {
      const uid = swarm.uid[i];
      if (struck.has(uid)) return;
      struck.add(uid);
      const [ex, ez] = [swarm.x[i], swarm.z[i]];
      const across = (ez - z) * dirX - (ex - x) * dirZ;
      const side = Math.abs(across) > 0.05 ? Math.sign(across) : uid % 2 ? 1 : -1;
      const [nx, nz] = [-dirZ * side, dirX * side];
      f.hit(s, i, this.damage, ex - nx, ez - nz, shove);
      if (hurls && swarm.isAlive(i) && swarm.common(i))
        swarm.toss(
          i,
          ex + nx * toss.aside + dirX * 0.6,
          ez + nz * toss.aside + dirZ * 0.6,
          toss.seconds,
          toss.daze,
        );
      if (!this.back) this.far = Math.min(most, this.far + more);
    });
  }

  private skids(s: Soldier, dt: number, f: Field): void {
    this.left -= dt;
    const { position: p } = s;
    const slow = (TUSKS.speed / 3) * dt * Math.max(0, this.left / TUSKS.skids);
    p.x += this.dirX * slow;
    p.z += this.dirZ * slow;
    if (this.left > 0) return;
    if (this.back) {
      this.act = "stands";
      this.rest = TUSKS.every;
      return;
    }
    // Back to the others the way it came, as near as they are to it now.
    this.back = true;
    const { x, z } = f.hero.position;
    const [dx, dz] = [x - p.x, z - p.z];
    this.aim(dx, dz);
    this.off(s, Math.max(1, Math.hypot(dx, dz) - f.ring), f);
  }

  private aim(dx: number, dz: number): void {
    const d = Math.hypot(dx, dz) || 1;
    this.dirX = dx / d;
    this.dirZ = dz / d;
  }

  private get way(): number {
    return Math.atan2(this.dirZ, this.dirX);
  }
}
