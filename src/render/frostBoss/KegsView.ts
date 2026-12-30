import type { Flare, Keg } from "../../game/enemies/bosses/frostKegs";
import type { FrostWorks } from "../../game/enemies/bosses/frostWorks";
import { BARREL_SIZE } from "../frostBarrel";
import { MARK } from "../vfx/Marks";
import { toneOf } from "../vfx/palette";
import { SPARK, sparkLook } from "../vfx/Sparks";
import type { Many } from "./many";
import type { Shared } from "./PowderView";

/** A keg is seen to fall in its last so many seconds, from so high (m). */
const DROPS = 0.22;
const SKY = 5;
/** How often the flare spits, and its ring on the ground is drawn anew (s). */
const SPITS = 0.09;
const RINGS = 0.22;
const GOLD = toneOf(0xffd860);
const { max, min, sin } = Math;

const DRIP = sparkLook({
  shape: SPARK.streak,
  color: 0xfff4c0,
  endColor: 0xff9a3a,
  life: 0.5,
  size: 0.13,
  endSize: 0.03,
  gravity: 6,
  drag: 1.4,
});

/** 爆破大師's barrels and his flare once he fights for the hero. Reads the rules only. */
export class KegsView {
  private spits = 0;
  private rings = 0;

  constructor(
    private readonly works: FrostWorks,
    private readonly shared: Shared,
    /** Drawn with those he had as a foe: whoever owns them closes them after this. */
    private readonly barrels: Many,
  ) {}

  update(dt: number, now: number): void {
    const { list, flare } = this.works.kegs;
    for (const keg of list) this.keg(keg, now);
    if (flare) this.hang(flare, dt, now);
  }

  private keg(keg: Keg, now: number): void {
    const { pose } = this.shared;
    const { id, x, z, falls, left, of } = keg;
    if (falls > DROPS) return;
    if (falls > 0) {
      this.barrels.add(pose.stand(x, SKY * (falls / DROPS), z, id * 1.7));
      return;
    }
    // Down, it squats a little, then glows more and more until it goes off.
    const t = 1 - max(0, left) / of;
    const beat = 0.5 + 0.5 * sin(now * 40 + id);
    const squat = 0.14 * max(0, 1 + falls / 0.12);
    const warm = 1 + (0.4 + beat) * t;
    this.barrels.add(
      pose.stand(x, 0, z, id * 1.7, 1 + 0.08 * beat * t, 1 - squat, 1 + squat),
      warm,
      1 + 0.5 * beat * t,
      1,
    );
    const light = 0.4 + 0.6 * beat;
    this.shared.lights.add(pose.stand(x, BARREL_SIZE.height, z, 0, 1.6), light, 0.62 * light, 0.16 * light);
  }

  /** It hangs over his head and drips; round his feet runs a thin ring. */
  private hang({ left, of }: Flare, dt: number, now: number): void {
    const { kegs } = this.works;
    const { pose, lights, effects } = this.shared;
    const i = kegs.marked();
    if (i < 0) return;
    const { swarm } = kegs;
    const [x, z, size] = [swarm!.x[i], swarm!.z[i], swarm!.scale[i]];
    const there = min(1, left / 0.6);
    // It shoots up, then hangs there.
    const up = min(1, (of - left) / 0.35);
    const y = (2.05 * size + 0.75 + 0.08 * sin(now * 3)) * (1 - (1 - up) ** 2);
    const light = there * (0.85 + 0.15 * sin(now * 31));
    lights.add(pose.stand(x, y, z, 0, 2.9), light, 0.78 * light, 0.3 * light);
    lights.add(pose.stand(x, y, z, 0, 1.3), light, light, 0.85 * light);
    if (dt === 0 || !effects) return;
    this.spits -= dt;
    this.rings -= dt;
    if (this.spits <= 0) {
      this.spits = SPITS;
      effects.burst(DRIP, 2, x, y, z, 1.1, 0.6);
    }
    if (this.rings > 0) return;
    this.rings = RINGS;
    effects.mark(MARK.target, x, z, 0.75 + 0.55 * size, RINGS * 1.8, GOLD, { alpha: 0.6 * there });
  }
}
