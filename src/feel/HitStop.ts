/**
 * Freezes the world for a few hundredths of a second when something big lands, so the eye catches
 * the moment. After a stop ends there is a short cooldown: a crowd of elites dying together gives
 * one stop, not a stutter.
 */
export class HitStop {
  private left = 0;
  private cooldown = 0;

  constructor(private readonly cooldownAfter = 0.25) {}

  /** Ask for a stop of `seconds`; ignored during the cooldown, merged into a stop in progress. */
  trigger(seconds: number): void {
    if (seconds <= 0 || this.cooldown > 0) return;
    this.left = Math.max(this.left, seconds);
  }

  /** Advance real time by `dt`; returns the simulation step to use (0 while frozen). */
  step(dt: number): number {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= 0) {
        this.left = 0;
        this.cooldown = this.cooldownAfter;
      }
      return 0;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    return dt;
  }

  get frozen(): boolean {
    return this.left > 0;
  }

  clear(): void {
    this.left = 0;
    this.cooldown = 0;
  }
}
