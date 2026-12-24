import type { MoveVector } from "./Input";

/** The buttons of the standard layout, by the names on an Xbox pad. */
export const PAD = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  back: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;
export type PadButton = keyof typeof PAD;
export type Way = "up" | "down" | "left" | "right";

/** What a browser says of a gamepad (the part of `Gamepad` read here). */
export interface PadState {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

/** The stick means nothing up to here, and all it can from here on (shares of its way). */
const DEAD = 0.18;
const FULL = 0.92;
/** A stick let go of may stand this far from its middle. */
const RESTS = 0.3;
/** In a menu the stick is pushed from here on; a push held on goes on after a while, then so often (s). */
const PUSHED = 0.55;
const FIRST = 0.38;
const AGAIN = 0.13;

/** A gamepad: where it steers, which buttons went down just now, which way it is pushed in a menu. */
export class Pad {
  /** As the keys would steer (length ≤ 1). */
  readonly stick: MoveVector = { x: 0, z: 0 };
  /** The other stick, up (−1) and down (1): what is longer than the screen moves with it. */
  look = 0;
  private held = new Set<number>();
  private fresh = new Set<number>();
  private way: Way | null = null;
  private wayAt = 0;
  private turned = false;
  /** Whatever is held down now means nothing until it was let go of. */
  private waits = false;
  /** The axes that have been seen at rest: one that never was is broken, or no stick at all. */
  private readonly sound = new Set<number>();

  /** Read it, once a frame (null: none is plugged in). Whether anybody touches it. */
  poll(state: PadState | null, now: number): boolean {
    const held = new Set<number>();
    state?.buttons.forEach(({ pressed }, k) => pressed && held.add(k));
    this.fresh = new Set([...held].filter((k) => !this.held.has(k)));
    this.held = held;
    let x = this.axis(state, 0);
    let z = this.axis(state, 1);
    this.look = this.axis(state, 3);
    const push = Math.hypot(x, z);
    const share = push < DEAD ? 0 : Math.min(1, (push - DEAD) / (FULL - DEAD)) / push;
    x = x * share + this.cross(PAD.right) - this.cross(PAD.left);
    z = z * share + this.cross(PAD.down) - this.cross(PAD.up);
    const length = Math.max(1, Math.hypot(x, z));
    this.stick.x = x / length;
    this.stick.z = z / length;
    this.turn(now);
    return held.size > 0 || share > 0 || this.look !== 0;
  }

  private axis(state: PadState | null, k: number): number {
    const value = state?.axes[k] ?? 0;
    if (Math.abs(value) < RESTS) this.sound.add(k);
    return this.sound.has(k) && Math.abs(value) >= DEAD ? value : 0;
  }

  /** Something else is on the screen: a push held on from before is none of its business. */
  rest(): void {
    this.waits = true;
    this.fresh.clear();
  }

  hit(button: PadButton): boolean {
    return this.fresh.has(PAD[button]);
  }

  /** The way it is pushed, told once, and again and again while it is held. */
  get pushed(): Way | null {
    return this.turned ? this.way : null;
  }

  private cross(button: number): number {
    return this.held.has(button) ? 1 : 0;
  }

  private turn(now: number): void {
    const { x, z } = this.stick;
    const along = Math.abs(x) > Math.abs(z);
    const way =
      Math.max(Math.abs(x), Math.abs(z)) < PUSHED
        ? null
        : along
          ? x > 0
            ? "right"
            : "left"
          : z > 0
            ? "down"
            : "up";
    if (way === null) this.waits = false;
    this.turned = false;
    if (way !== this.way) {
      this.way = way;
      this.wayAt = now + FIRST;
      this.turned = way !== null && !this.waits;
    } else if (way && !this.waits && now >= this.wayAt) {
      this.wayAt = now + AGAIN;
      this.turned = true;
    }
  }
}
