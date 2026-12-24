import { GHOSTS } from "../../content/omens";
import { yawToward } from "../angles";
import type { Soldier } from "../army/Soldier";
import { Pack } from "../Pack";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/**
 * 亡者倒戈: whoever falls changes sides. The fallen of the crowd rise as ghosts and charge their own;
 * a fallen soldier's ghost goes for the hero until the soldier is back on its feet.
 */
export class Ghosts implements Omen {
  readonly id = "ghosts";
  /** The ghosts of the crowd (the view draws them), by the omen's clock. */
  readonly pack = new Pack(GHOSTS.most, { ...GHOSTS, wake: 0.25 });
  /** The ghosts of fallen soldiers. */
  readonly foes: { soldier: Soldier; x: number; z: number; yaw: number; hit: number }[] = [];

  died(c: OmenContext, x: number, z: number, _kind: number, i: number): void {
    if (i < 0 || !common(c, i) || !this.pack.join(c.swarm, i, x, z, c.t)) return;
    c.cues?.emit("omenGhost", x, z);
  }

  update(c: OmenContext): void {
    const { pack } = this;
    for (let k = pack.count - 1; k >= 0; k--) {
      if (c.t >= pack.until[k]) pack.leave(k);
      else if (pack.hunt(c.swarm, k, c.t, c.dt))
        blow(c, this.id, pack.target(k), GHOSTS.damage * c.baseHp, pack.x[k], pack.z[k]);
    }
    this.haunt(c);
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

  end(): void {
    this.pack.count = 0;
    this.foes.length = 0;
  }
}
