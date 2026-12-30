import type { BlizzardDef } from "../../content/lands/frost/terrain";
import { defaultRng, type Rng } from "../../util/rng";

/** Seconds of peace at least after whatever held a blizzard back. */
const RESPITE = 6;
/** How far the wind strays from blowing straight across (radians, from one extreme to the other). */
const SLANT = 0.7;

/** The wind rises; it is here; a gust goes over the field; it is over (or did not come after all). */
export type BlizzardEvent = "coming" | "begin" | "gust" | "end";

/**
 * The blizzards' clock: a while of calm, the wind that gives one away, and the blizzard itself, which comes
 * in gusts. It waits while something else rules the field.
 */
export class Blizzard {
  phase: "calm" | "coming" | "blowing" = "calm";
  /** Seconds until it is announced, begins or ends. */
  left = Infinity;
  /** The way it blows (radians on the ground). */
  wind = 0;
  /** How many have blown in this run. */
  blown = 0;
  private gustIn = 0;
  private rng: Rng = defaultRng;
  private def: BlizzardDef | null = null;
  /** The next one does not wait for its time. */
  private called = false;

  /** Seconds since the last gust went over the field. */
  get sinceGust(): number {
    return this.phase === "blowing" ? this.def!.gust - this.gustIn : Infinity;
  }

  /** A new field: its blizzards (none: it has none), drawn from `rng`. */
  use(def: BlizzardDef | undefined, rng: Rng): void {
    this.def = def ?? null;
    this.rng = rng;
    this.phase = "calm";
    this.left = def ? def.first : Infinity;
    this.blown = 0;
    this.called = false;
  }

  /** One is to come at once, whatever the clock says (a flame has been taken from where it burnt). */
  call(): void {
    if (this.phase === "calm") this.called = true;
  }

  /** `dt` seconds later; `may`: nothing else rules the field. What has happened, if anything. */
  update(dt: number, may: boolean): BlizzardEvent | null {
    const { def } = this;
    if (!def) return null;
    this.left -= dt;
    if (this.phase === "calm") {
      if (!may) this.left = Math.max(this.left, RESPITE);
      if (!may || (this.left > 0 && !this.called)) return null;
      this.called = false;
      this.phase = "coming";
      this.left = def.warns;
      // From one side or the other: the picture is widest that way, and so the wind is seen best.
      this.wind = (this.rng() < 0.5 ? 0 : Math.PI) + (this.rng() - 0.5) * SLANT;
      return "coming";
    }
    if (this.phase === "coming") {
      if (!may) {
        this.phase = "calm";
        this.left = RESPITE;
        return "end";
      }
      if (this.left > 0) return null;
      this.phase = "blowing";
      this.left = def.lasts;
      this.gustIn = 0;
      this.blown++;
      return "begin";
    }
    if (this.left <= 0 || !may) {
      this.phase = "calm";
      this.left = def.every[0] + (def.every[1] - def.every[0]) * this.rng();
      return "end";
    }
    this.gustIn -= dt;
    if (this.gustIn > 0) return null;
    this.gustIn += def.gust;
    return "gust";
  }
}
