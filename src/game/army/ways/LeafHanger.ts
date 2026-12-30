import { LEAVES } from "../../../content/soldierWays";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

/**
 * 葉語者: she hangs leaves round the companion who is worst off and has none. Each takes so much of what is meant
 * for its bearer, and then flies at an enemy (the army sees to that: Army.leafTakes).
 */
export class LeafHanger implements Way {
  tends(s: Soldier, f: Field): boolean {
    let hung = 0;
    const most = s.fx.way ? LEAVES.bearers : 1;
    while (hung < most) {
      const o = this.neediest(s, f.army);
      if (!o) break;
      o.leaves = LEAVES.count;
      o.leafLeft = o.maxHp * LEAVES.each;
      o.leafUntil = f.now + LEAVES.seconds;
      o.leafBy = s;
      hung++;
      f.cues?.emit("leavesHung", o.position.x, o.position.z, 0, LEAVES.count);
    }
    return hung > 0;
  }

  mourns(s: Soldier, mate: Soldier, f: Field): void {
    if ((s.fx.way ?? 0) < 2) return;
    const { radius, share } = LEAVES.sprout;
    const { x, z } = mate.position;
    if (mate.sprouted || Math.hypot(x - s.position.x, z - s.position.z) > radius) return;
    mate.sprouted = true;
    mate.respawnAt = f.now + (mate.respawnAt - f.now) * share;
    f.cues?.emit("leafSprout", x, z);
  }

  /** Of those near her without a leaf, whoever has lost the largest share of their HP; before all the fighters in front. */
  private neediest(s: Soldier, army: readonly Soldier[]): Soldier | null {
    let best: Soldier | null = null;
    let worst = Infinity;
    for (const o of army) {
      if (!o.alive || o.leaves > 0) continue;
      const far = Math.hypot(o.position.x - s.position.x, o.position.z - s.position.z);
      if (far > s.def.range) continue;
      const share = o.hp / o.maxHp + (o.def.role === "melee" ? 0 : 0.05);
      if (share < worst) {
        worst = share;
        best = o;
      }
    }
    return best;
  }
}
