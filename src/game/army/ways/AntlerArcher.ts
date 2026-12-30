import { ANTLER } from "../../../content/soldierWays";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

/** Of so many of those nearest, the one behind whom the most others stand is shot at. */
const near = new Int32Array(8);
/** The arrow brushes whoever is so near to its way (m). */
const WIDE = 0.6;

/**
 * 鹿角弓手: a heavy arrow goes through the whole line. It carries the first who lives through it along to the
 * next, and there the two are held fast.
 */
export class AntlerArcher implements Way {
  /** Whom the arrow in flight carries along (uid; 0: nobody yet), and whether it holds two already. */
  private carried = 0;
  private full = false;

  aims(s: Soldier, t: number, reach: number, { swarm }: Field): number {
    const { x, z } = s.position;
    const found = swarm.nearestAlive(x, z, near.length, reach, near);
    let best = t;
    let most = 0;
    for (let k = 0; k < found; k++) {
      const [dx, dz] = [swarm.x[near[k]] - x, swarm.z[near[k]] - z];
      const d = Math.hypot(dx, dz) || 1;
      let n = 0;
      swarm.forEachAliveInRadius(x + (dx / d) * reach * 0.5, z + (dz / d) * reach * 0.5, reach * 0.5, (i) => {
        const across = ((swarm.z[i] - z) * dx - (swarm.x[i] - x) * dz) / d;
        if (Math.abs(across) <= WIDE) n++;
      });
      if (n <= most) continue;
      most = n;
      best = near[k];
    }
    return best;
  }

  pierces(s: Soldier, i: number, nth: number, way: number, f: Field): void {
    if (nth === 0) {
      this.carried = 0;
      this.full = false;
    }
    const { swarm, now } = f;
    const { carry, pins, bare } = ANTLER;
    if (this.full || !swarm.isAlive(i)) return;
    swarm.root(i, now + pins);
    if (s.fx.way) swarm.expose(i, now + bare);
    const j = swarm.indexOf(this.carried);
    if (j < 0 || !swarm.isAlive(j)) {
      // (The big ones stay where they are.)
      if (swarm.common(i)) this.carried = swarm.uid[i];
      return;
    }
    this.full = true;
    const [toX, toZ] = [swarm.x[i] - Math.cos(way) * carry.near, swarm.z[i] - Math.sin(way) * carry.near];
    const far = Math.hypot(toX - swarm.x[j], toZ - swarm.z[j]);
    swarm.toss(j, toX, toZ, carry.seconds, pins);
    f.cues?.emit("antlerPins", swarm.x[i], swarm.z[i], far, way);
  }

  spent(s: Soldier, x: number, z: number, way: number, f: Field): void {
    if ((s.fx.way ?? 0) < 2) return;
    const { tines, half, far, share } = ANTLER.fan;
    f.cues?.emit("antlerBranches", x, z, far, way);
    const damage = f.worth(s) * share;
    for (let k = 0; k < tines; k++) {
      const a = way + half * ((2 * k) / (tines - 1) - 1);
      f.shoot(s, x, z, x + Math.cos(a) * far, z + Math.sin(a) * far, damage);
    }
  }
}
