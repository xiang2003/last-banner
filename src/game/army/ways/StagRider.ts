import { STAG } from "../../../content/soldierWays";
import { densest } from "../../weapons/evolved/targeting";
import type { Soldier } from "../Soldier";
import { Leap } from "./Leap";
import type { Field, Way } from "./Way";

/** On his round he heads for a place so far ahead of him (radians). */
const AHEAD = 0.6;
/** The turf flies up behind him this often (s). */
const TREADS = 0.16;

/**
 * 牡鹿騎兵: round the army he rides, faster and faster, brushing aside whoever is in his way. At a full gallop
 * he leaps, over all their heads, into the thick of the crowd, and starts afresh.
 */
export class StagRider implements Way {
  private readonly leap = new Leap();
  /** How long he has been gathering speed, and when the turf flies next (s). */
  private run = 0;
  private treads = 0;
  /** When whom he has brushed against may be hurt again, by uid. */
  private readonly brushed = new Map<number, number>();
  private shade: { x: number; z: number; left: number } | null = null;

  step(s: Soldier, dt: number, f: Field): boolean {
    this.follow(s, dt, f);
    if (this.leap.flies) {
      if (this.leap.step(s, dt)) this.lands(s, f);
      return true;
    }
    const { swarm, hero } = f;
    const { x: hx, z: hz } = hero.position;
    if (!swarm.anyAliveInRadius(hx, hz, STAG.minds)) {
      this.run = 0;
      return false;
    }
    this.run += dt * f.haste(s);
    const share = Math.min(1, this.run / STAG.gathers);
    const pace = f.speed * (1 + (STAG.gallop - 1) * share);
    const { x, z } = s.position;
    const round = f.ring + STAG.out + (s.uid % 3) * STAG.apart;
    const a = Math.atan2(z - hz, x - hx) + AHEAD;
    f.walk(s, hx + Math.cos(a) * round, hz + Math.sin(a) * round, pace, dt);
    this.brush(s, dt, f, Math.atan2(s.position.z - z, s.position.x - x));
    if (share < 1) return true;
    const i = densest(swarm, hx, hz, STAG.leap.reach);
    if (i < 0) return true;
    const { air, high } = STAG.leap;
    const [toX, toZ] = [swarm.x[i], swarm.z[i]];
    f.cues?.emit("stagBounds", s.position.x, s.position.z, air, Math.atan2(toZ - z, toX - x));
    this.leap.start(s, toX, toZ, air, high);
    s.swing(f.now, air / 0.9, true);
    return true;
  }

  forget(): void {
    this.leap.flies = false;
    this.run = 0;
    this.shade = null;
    this.brushed.clear();
  }

  /** Whoever he rides past takes a small blow, once in a while. */
  private brush(s: Soldier, dt: number, f: Field, way: number): void {
    const { brush } = STAG;
    const { brushed } = this;
    const { swarm, now } = f;
    const { x, z } = s.position;
    this.treads -= dt;
    if (this.treads <= 0) {
      this.treads = TREADS;
      f.cues?.emit("stagGallops", x, z, Math.min(1, this.run / STAG.gathers), way);
      for (const [uid, until] of brushed) if (now >= until) brushed.delete(uid);
    }
    let damage = 0;
    swarm.forEachAliveInRadius(x, z, brush.wide, (i) => {
      if (brushed.has(swarm.uid[i])) return;
      brushed.set(swarm.uid[i], now + brush.again);
      damage ||= f.worth(s) * brush.share;
      f.hit(s, i, damage, x, z, brush.shove);
    });
  }

  private lands(s: Soldier, f: Field): void {
    const { blow, radius, shove } = STAG.leap;
    const { x, z } = s.position;
    const damage = f.blow(s) * blow;
    const way = s.fx.way ?? 0;
    f.splash(s, x, z, radius, damage, shove);
    f.cues?.emit("stagLands", x, z, radius);
    if (way >= 1) f.ground(s, x, z, STAG.brambles);
    if (way >= 2) this.shade = { x, z, left: STAG.shade.after };
    this.run = 0;
  }

  /** ★3: his shade comes down where he did. */
  private follow(s: Soldier, dt: number, f: Field): void {
    const { shade } = this;
    if (!shade || (shade.left -= dt) > 0) return;
    this.shade = null;
    const { blow, radius, shove } = STAG.leap;
    f.splash(s, shade.x, shade.z, radius, f.worth(s) * blow * STAG.shade.share, shove);
    f.cues?.emit("stagShade", shade.x, shade.z, radius);
  }
}
