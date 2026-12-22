import type { Heat } from "../../content/music";

/** What the music needs to know of a run in progress. */
export interface FightView {
  elapsed: number;
  /** When the final boss arrives. */
  bossAt: number;
  /** Enemies alive. */
  alive: number;
  /** The worst thing on the field (Session.foe). */
  foe: Foe;
}

export type Foe = "none" | "elite" | "final";

/** What is playing: the camp's song, the battlefield's, or one of the two endings. */
export type Track = "camp" | "battle" | "victory" | "defeat";

export function trackFor(inRun: boolean, state: "playing" | "levelup" | "dead" | "won"): Track {
  if (!inRun) return "camp";
  return state === "won" ? "victory" : state === "dead" ? "defeat" : "battle";
}

/** How much of the tension comes from the clock; the rest from the crowd. */
const TIME_SHARE = 0.6;
/** A crowd this large counts in full. */
const CROWD = 250;
/** Seconds the crowd is averaged over. */
const SMOOTH = 5;
/** Tension at which heat 1, 2 and 3 start, and how far below it must fall to leave them again. */
const LEVELS = [0.18, 0.4, 0.7] as const;
const SLACK = 0.07;
/** Seconds the fight music holds after the last elite falls (another is often right behind). */
const FOE_HOLD = 3;

/** Turns a run into a heat, steadily: no flicker when the crowd or the elites come and go. */
export class Mood {
  private crowd = 0;
  private level = 0;
  private hold = 0;

  reset(): void {
    this.crowd = this.level = this.hold = 0;
  }

  /** `dt`: seconds of play since the last call. */
  update(dt: number, view: FightView): Heat {
    this.crowd += (Math.min(1, view.alive / CROWD) - this.crowd) * (1 - Math.exp(-dt / SMOOTH));
    const clock = Math.min(1, view.elapsed / view.bossAt);
    const tension = TIME_SHARE * clock + (1 - TIME_SHARE) * this.crowd;
    while (this.level < 3 && tension >= LEVELS[this.level]) this.level++;
    while (this.level > 0 && tension < LEVELS[this.level - 1] - SLACK) this.level--;
    if (view.foe === "final") return 5;
    this.hold = view.foe === "elite" ? FOE_HOLD : Math.max(0, this.hold - dt);
    return this.hold > 0 ? 4 : (this.level as Heat);
  }
}
