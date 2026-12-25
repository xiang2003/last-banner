import { DANCE } from "../../../content/lands/forest/dance";
import { ANIM, MODE } from "../../EnemySwarm";
import type { BossBrain, BossContext } from "../bosses";
import { FIGURES, type Figure } from "./figures";
import { pursue } from "./kit";

const BLADE = 0xa8f0d8;
const ORDER: readonly Figure[] = ["star", "spiral", "cross"];

/** One dancer's way: the corners of the figure, and when she sets out and arrives (0: she does not dance). */
export class Way {
  readonly corners: number[] = [];
  /** How far along the path each corner lies (m). */
  private readonly far: number[] = [];
  setsOutAt = 0;
  length = 0;

  /** Measure `corners` anew; whoever dances sets out at `at`. */
  lay(at: number): void {
    const { corners, far } = this;
    far.length = 0;
    let sum = 0;
    for (let k = 0; k < corners.length; k += 2) {
      if (k > 0) sum += Math.hypot(corners[k] - corners[k - 2], corners[k + 1] - corners[k - 1]);
      far.push(sum);
    }
    this.length = sum;
    this.setsOutAt = at;
  }

  get endsAt(): number {
    return this.setsOutAt + this.length / DANCE.pace;
  }

  /** Where one is on it at `now`: the place, and the direction of the step. */
  at(now: number, out: { x: number; z: number; dx: number; dz: number }): void {
    const { corners, far } = this;
    const d = Math.max(0, Math.min(this.length, (now - this.setsOutAt) * DANCE.pace));
    let k = 1;
    while (k < far.length - 1 && far[k] < d) k++;
    const long = far[k] - far[k - 1] || 1;
    out.dx = (corners[k * 2] - corners[k * 2 - 2]) / long;
    out.dz = (corners[k * 2 + 1] - corners[k * 2 - 1]) / long;
    out.x = corners[k * 2 - 2] + out.dx * (d - far[k - 1]);
    out.z = corners[k * 2 - 1] + out.dz * (d - far[k - 1]);
  }

  /** Announce every piece of it: it comes down as the dancer goes by. */
  announce({ hazards, now }: BossContext): void {
    const { corners, far } = this;
    for (let k = 1; k < far.length; k++) {
      const long = far[k] - far[k - 1];
      const [x, z] = [corners[k * 2 - 2], corners[k * 2 - 1]];
      const [dirX, dirZ] = [(corners[k * 2] - x) / long, (corners[k * 2 + 1] - z) / long];
      const parts = Math.max(1, Math.ceil(long / DANCE.piece));
      for (let p = 0; p < parts; p++) {
        const from = (long * p) / parts;
        const passes = this.setsOutAt + (far[k - 1] + (long * (p + 0.5)) / parts) / DANCE.pace;
        hazards.strike(now, passes - now, DANCE.damage, {
          shape: "line",
          x: x + dirX * from,
          z: z + dirZ * from,
          dirX,
          dirZ,
          length: long / parts,
          width: DANCE.width,
          color: BLADE,
        });
      }
    }
  }
}

/**
 * 劍舞者: every attack is a figure whose steps lie on the ground first (a star, a spiral, a cross); then she
 * dances along it. Beside the line one is safe, and after the last step she bows and stands open. Past half
 * her HP an after-image dances the mirrored figure behind her.
 */
export class BladeDancerBrain implements BossBrain {
  readonly enemy = "bladeDancer" as const;
  status = "";
  figure: Figure = "star";
  readonly way = new Way();
  readonly echo = new Way();
  /** Whether she dances, and whether her after-image does. */
  dancing = false;
  doubled = false;
  bowsUntil = 0;
  private timer: number = DANCE.first;
  private dances = 0;
  private readonly place = { x: 0, z: 0, dx: 1, dz: 0 };

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, now, dt, hx, hz } = ctx;
    if (this.dancing) {
      this.step(ctx, i);
      return;
    }
    if (now < this.bowsUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    this.status = "";
    pursue(ctx, i);
    if (ctx.watching) return;
    this.timer -= dt;
    if (this.timer > 0 || Math.hypot(hx - s.x[i], hz - s.z[i]) > DANCE.reach) return;
    this.begin(ctx, i);
  }

  /** The steps she has not danced are not danced any more. */
  fell({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
  }

  private begin(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    const figure = (this.figure = ORDER[this.dances++ % ORDER.length]);
    const { size, text } = DANCE.figures[figure];
    const side = this.dances % 2 === 0 ? 1 : -1;
    const to = Math.atan2(hz - s.z[i], hx - s.x[i]);
    if (!this.doubled && s.hp[i] <= s.maxHp[i] * DANCE.doublesAt) {
      this.doubled = true;
      ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
    }
    this.status = text;
    FIGURES[figure](hx, hz, to, side, size, this.way.corners);
    this.way.lay(now + DANCE.lead);
    this.way.announce(ctx);
    if (this.doubled) {
      FIGURES[figure](
        hx,
        hz,
        to + (figure === "cross" ? Math.PI / 4 : Math.PI),
        -side,
        size,
        this.echo.corners,
      );
      this.echo.lay(now + DANCE.lead + DANCE.echo);
      this.echo.announce(ctx);
    }
    this.dancing = true;
  }

  /** To the first footprint, and then along them all; the last step is a bow. */
  private step({ swarm: s, now }: BossContext, i: number): void {
    const { way, place } = this;
    if (now < way.setsOutAt) {
      s.mode[i] = MODE.goal;
      [s.goalX[i], s.goalZ[i]] = way.corners;
      s.goalSpeed[i] = Math.max(
        s.speedOf(i),
        Math.hypot(s.goalX[i] - s.x[i], s.goalZ[i] - s.z[i]) / Math.max(0.1, way.setsOutAt - now),
      );
      return;
    }
    if (s.anim[i] !== ANIM.cast) s.act(i, ANIM.cast, way.endsAt - way.setsOutAt);
    way.at(now, place);
    s.mode[i] = MODE.dash;
    s.goalX[i] = place.dx;
    s.goalZ[i] = place.dz;
    s.goalSpeed[i] = 0;
    s.moveTo(i, place.x, place.z);
    if (now < way.endsAt) return;
    this.dancing = false;
    this.timer = DANCE.rest;
    this.bowsUntil = now + DANCE.bow;
    this.status = "謝幕";
    s.walk(i);
    s.mode[i] = MODE.hold;
    s.expose(i, this.bowsUntil);
  }
}
