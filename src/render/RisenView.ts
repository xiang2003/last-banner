import * as THREE from "three";
import { RISEN } from "../content/risen";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Risen } from "../game/Risen";
import { GhostCrowd } from "./GhostCrowd";

/** The light of the dead on our side (that of 亡者倒戈's ghosts too). */
const SOULFIRE = new THREE.Color(0x7dffe0);
const WHITE = new THREE.Color(0xf4fffb);
/** Seconds before its end that one begins to swell and glow. */
const SWELLS = 0.9;

/** 亡者大軍: those of the crowd who got up again, as figures of cold light. Reads `Risen` only. */
export class RisenView {
  readonly group: THREE.Group;
  private readonly crowd: GhostCrowd;
  private readonly color = new THREE.Color();
  /** The kinds it has shapes for already. */
  private readonly ready = new Set<number>();
  private looked = -Infinity;

  constructor(
    private readonly risen: Risen,
    private readonly swarm: EnemySwarm,
  ) {
    // Deep shadows: several side by side are still so many figures, not one cloud.
    this.crowd = new GhostCrowd(swarm, RISEN.room, false, [0.06, 2.5]);
    this.group = this.crowd.group;
  }

  /** Have the shapes of everyone on the field who could rise ready; true when there are new ones. */
  prepare(now: number): boolean {
    if (!this.risen.raises || Math.abs(now - this.looked) < 0.5) return false;
    this.looked = now;
    const { swarm, ready } = this;
    const { last } = this.risen;
    let more = last >= 0 && this.shape(last);
    for (let i = 0; i < swarm.count; i++) {
      const kind = swarm.kind[i];
      if (!ready.has(kind) && swarm.common(i) && this.shape(kind)) more = true;
    }
    return more;
  }

  /** Have the shape of `kind` ready; true when it is a new one. */
  private shape(kind: number): boolean {
    if (this.ready.has(kind) || !this.crowd.prepare(kind)) return false;
    this.ready.add(kind);
    return true;
  }

  update(now: number, hidden: boolean): void {
    const { pack, t } = this.risen;
    const { group, crowd, color } = this;
    group.visible = !hidden && this.risen.raises;
    if (!group.visible) return;
    crowd.begin();
    for (let k = 0; k < pack.count; k++) {
      const left = pack.until[k] - t;
      const up = Math.min(1, pack.age(k, t) / RISEN.climb);
      const end = Math.max(0, 1 - left / SWELLS);
      const seed = pack.seed(k);
      const beat = end > 0 ? 0.5 + 0.5 * Math.sin(now * 28) : 0;
      color.copy(SOULFIRE).lerp(WHITE, end * beat);
      // Out of the ground it climbs, head first.
      const height = pack.scale[k] * 1.7;
      crowd.add(
        pack.kind[k],
        pack.x[k],
        -height * (1 - up) ** 2 + 0.04,
        pack.z[k],
        pack.yaw[k],
        pack.scale[k] * (1.04 + 0.2 * end),
        color,
        0.6 + 0.36 * up,
        seed,
      );
    }
    crowd.commit();
  }
}
