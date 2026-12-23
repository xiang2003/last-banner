import { GHOSTS } from "../../content/omens";
import { yawToward } from "../angles";
import type { Soldier } from "../army/Soldier";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/** Seconds between a ghost's looks for somebody to run at. */
const LOOK = 0.35;

/**
 * 亡者倒戈: whoever falls changes sides. The fallen of the crowd rise as ghosts and charge their own;
 * a fallen soldier's ghost goes for the hero until the soldier is back on its feet.
 */
export class Ghosts implements Omen {
  readonly id = "ghosts";
  /** The ghosts of the crowd (the view draws them): where, what they were, and until when (the omen's clock). */
  readonly x = new Float32Array(GHOSTS.most);
  readonly z = new Float32Array(GHOSTS.most);
  readonly yaw = new Float32Array(GHOSTS.most);
  readonly scale = new Float32Array(GHOSTS.most);
  readonly kind = new Uint8Array(GHOSTS.most);
  readonly until = new Float32Array(GHOSTS.most);
  count = 0;
  private readonly prey = new Uint32Array(GHOSTS.most);
  private readonly preyAt = new Int32Array(GHOSTS.most);
  private readonly look = new Float32Array(GHOSTS.most);
  private readonly hit = new Float32Array(GHOSTS.most);
  private readonly found = new Int32Array(1);
  private readonly columns = [
    this.x,
    this.z,
    this.yaw,
    this.scale,
    this.kind,
    this.until,
    this.prey,
    this.preyAt,
    this.look,
    this.hit,
  ];
  /** The ghosts of fallen soldiers. */
  readonly foes: { soldier: Soldier; x: number; z: number; yaw: number; hit: number }[] = [];

  died(c: OmenContext, x: number, z: number, _kind: number, i: number): void {
    if (this.count >= GHOSTS.most || i < 0 || !common(c, i)) return;
    const k = this.count++;
    this.x[k] = x;
    this.z[k] = z;
    this.yaw[k] = c.swarm.yaw[i] + Math.PI;
    this.scale[k] = c.swarm.kinds[c.swarm.kind[i]].scale;
    this.kind[k] = c.swarm.kind[i];
    this.until[k] = c.t + GHOSTS.seconds;
    this.prey[k] = 0;
    this.look[k] = c.t + 0.25;
    this.hit[k] = 0;
    c.cues?.emit("omenGhost", x, z);
  }

  update(c: OmenContext): void {
    for (let k = this.count - 1; k >= 0; k--) {
      if (c.t >= this.until[k]) this.fade(k);
      else this.charge(c, k);
    }
    this.haunt(c);
  }

  /** Ghost `k` runs at whoever is nearest, and strikes. */
  private charge(c: OmenContext, k: number): void {
    const { swarm } = c;
    if (c.t < this.look[k] && this.prey[k] === 0) return;
    let i = this.preyAt[k];
    if (this.prey[k] !== 0 && (i >= swarm.count || swarm.uid[i] !== this.prey[k]))
      i = swarm.indexOf(this.prey[k]);
    if (c.t >= this.look[k] || i < 0 || !swarm.isAlive(i)) {
      this.look[k] = c.t + LOOK;
      const n = swarm.nearestAlive(this.x[k], this.z[k], 1, GHOSTS.sight, this.found);
      if (n === 0) {
        this.prey[k] = 0;
        return;
      }
      i = this.found[0];
      this.prey[k] = swarm.uid[i];
    }
    this.preyAt[k] = i;
    const dx = swarm.x[i] - this.x[k];
    const dz = swarm.z[i] - this.z[k];
    const d = Math.hypot(dx, dz) || 1;
    this.yaw[k] = yawToward(dx, dz);
    const near = GHOSTS.reach + swarm.kinds[swarm.kind[i]].radius;
    if (d > near) {
      const step = Math.min(d - near * 0.8, GHOSTS.speed * c.dt) / d;
      this.x[k] += dx * step;
      this.z[k] += dz * step;
    } else if (c.t >= this.hit[k]) {
      this.hit[k] = c.t + GHOSTS.every;
      blow(c, this.id, i, GHOSTS.damage * c.baseHp, this.x[k], this.z[k]);
    }
  }

  /** The fallen soldiers' ghosts: one for each that lies on the field. */
  private haunt(c: OmenContext): void {
    const { foes } = this;
    for (const s of c.army.list) {
      if (!s.fallen || foes.some((f) => f.soldier === s)) continue;
      foes.push({ soldier: s, x: s.position.x, z: s.position.z, yaw: 0, hit: c.t + 0.6 });
      c.cues?.emit("omenGhost", s.position.x, s.position.z, 0, 1);
    }
    for (let k = foes.length - 1; k >= 0; k--) {
      const f = foes[k];
      if (!f.soldier.fallen || !c.army.list.includes(f.soldier)) {
        foes.splice(k, 1);
        continue;
      }
      const dx = c.hx - f.x;
      const dz = c.hz - f.z;
      const d = Math.hypot(dx, dz) || 1;
      f.yaw = yawToward(dx, dz);
      if (d > 0.9) {
        f.x += (dx / d) * GHOSTS.foeSpeed * c.dt;
        f.z += (dz / d) * GHOSTS.foeSpeed * c.dt;
      } else if (c.t >= f.hit) {
        f.hit = c.t + GHOSTS.foeEvery;
        c.hero.takeDamage(GHOSTS.foeDamage, c.now);
      }
    }
  }

  private fade(k: number): void {
    const last = --this.count;
    for (const column of this.columns) column[k] = column[last];
  }

  end(): void {
    this.count = 0;
    this.foes.length = 0;
  }
}
