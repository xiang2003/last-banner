import { STRINGS } from "../../../content/lands/forest/strings";
import { ANIM, MODE } from "../../EnemySwarm";
import type { BossBrain, BossContext } from "../bosses";
import { keepOff, pursue } from "./kit";

const STRING = 0xc0ffe0;
const TURN = Math.PI * 2;

/**
 * 風琴師 (an aide): she lays five strings over the field and plucks them one after the other; the way out is
 * over the one that has just sounded. Between two figures her song hastens the crowd round her. Struck hard
 * while she plays, a string snaps and she falls silent for a while.
 */
export class WindHarpistBrain implements BossBrain {
  readonly enemy = "windHarpist" as const;
  status = "";
  /** Until when she plays, and until when she has no string to play on. */
  playsUntil = 0;
  silentUntil = 0;
  /** Of the figure being played: where the first string to sound begins, its heading, and the step to the next. */
  readonly strings = { x: 0, z: 0, way: 0, stepX: 0, stepZ: 0, length: STRINGS.length, chord: false };
  /** When the figure's first string sounds, and how many beats have sounded. */
  soundsAt = 0;
  beats = 0;
  private timer: number = STRINGS.first;
  private figures = 0;
  private songIn = 0;
  private hpBefore = 0;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, now, dt, hx, hz } = ctx;
    if (now < this.playsUntil) {
      s.mode[i] = MODE.hold;
      this.sound(ctx);
      if (this.hpBefore - s.hp[i] >= s.maxHp[i] * STRINGS.snaps) this.snap(ctx, i);
      return;
    }
    if (now < this.silentUntil) {
      keepOff(ctx, i, STRINGS.keepDistance);
      return;
    }
    this.status = "";
    if (ctx.watching) {
      pursue(ctx, i);
      return;
    }
    keepOff(ctx, i, STRINGS.keepDistance);
    this.sing(ctx, i);
    this.timer -= dt;
    if (this.timer <= 0 && Math.hypot(hx - s.x[i], hz - s.z[i]) <= STRINGS.reach) this.play(ctx, i);
  }

  fell({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
  }

  /** The common crowd that hears her runs faster; it slows down again soon after she stops. */
  private sing({ swarm: s, now, dt }: BossContext, i: number): void {
    this.songIn -= dt;
    if (this.songIn > 0) return;
    const { radius, haste, tick, lasts } = STRINGS.song;
    this.songIn = tick;
    s.rouseHaste = Math.max(s.rouseHaste, haste);
    s.forEachAliveInRadius(s.x[i], s.z[i], radius, (j) => {
      if (s.common(j)) s.rouse(j, now + lasts);
    });
  }

  /** The strings run along her way to the hero; which side sounds first changes from figure to figure. */
  private play(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    const { count, apart, length, width, damage, warn, beat } = STRINGS;
    const way = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const [dirX, dirZ] = [Math.cos(way), Math.sin(way)];
    const side = this.figures % 2 === 0 ? 1 : -1;
    const chord = s.hp[i] <= s.maxHp[i] * STRINGS.chordsAt && this.figures % 3 === 2;
    this.figures++;
    const middle = (count - 1) / 2;
    const first = this.strings;
    first.stepX = -dirZ * apart * side;
    first.stepZ = dirX * apart * side;
    first.x = hx - dirX * (length / 2) - first.stepX * middle;
    first.z = hz - dirZ * (length / 2) - first.stepZ * middle;
    first.way = way;
    first.chord = chord;
    for (let k = 0; k < count; k++) {
      // From both sides inwards the middle one sounds last.
      const nth = chord ? middle - Math.abs(k - middle) : k;
      hazards.strike(now, warn + nth * beat, damage, {
        shape: "line",
        x: first.x + first.stepX * k,
        z: first.z + first.stepZ * k,
        dirX,
        dirZ,
        length,
        width,
        color: STRING,
      });
    }
    this.status = "撥弦";
    this.beats = 0;
    this.soundsAt = now + warn;
    this.playsUntil = this.soundsAt + (chord ? middle : count - 1) * beat + 0.25;
    this.hpBefore = s.hp[i];
    this.timer = STRINGS.every;
    s.mode[i] = MODE.hold;
    s.act(i, ANIM.cast, this.playsUntil - now);
    hazards.cues?.emit("harpBegins", s.x[i], s.z[i], length, chord ? 1 : 0);
  }

  /** Each string is heard as it comes down; the way it runs and its pitch are in the value (see the cue). */
  private sound({ hazards, now }: BossContext): void {
    const { count, beat, length } = STRINGS;
    const { x, z, way, stepX, stepZ, chord } = this.strings;
    while (now >= this.soundsAt + this.beats * beat && this.beats < (chord ? (count + 1) / 2 : count)) {
      const k = this.beats++;
      const angle = ((way % TURN) + TURN) % TURN;
      hazards.cues?.emit("harpString", x + stepX * k, z + stepZ * k, length, angle + TURN * k);
      const other = count - 1 - k;
      if (chord && other !== k)
        hazards.cues?.emit("harpString", x + stepX * other, z + stepZ * other, length, angle + TURN * other);
    }
  }

  /** What she has not played yet is not heard any more. */
  private snap({ swarm: s, hazards, now }: BossContext, i: number): void {
    hazards.withdraw(this.uid);
    this.playsUntil = 0;
    this.silentUntil = now + STRINGS.silent;
    this.timer = STRINGS.silent + STRINGS.first;
    this.status = "弦斷";
    s.walk(i);
    hazards.cues?.emit("harpSnaps", s.x[i], s.z[i]);
  }
}
