/**
 * Freezes the world for a few hundredths of a second when something big lands, so the eye catches
 * the moment. After a stop comes a cooldown that only a longer stop breaks: blows that keep landing
 * give one stop, not a stutter.
 */
export class HitStop {
  private left = 0;
  private cooldown = 0;
  /** The stop in progress or cooling down (seconds). */
  private last = 0;

  constructor(private readonly cooldownAfter = 1.5) {}

  /** Ask for a stop of `seconds`; one no longer than the last is ignored during the cooldown. */
  trigger(seconds: number): void {
    if (seconds <= this.last) return;
    this.left = this.last = seconds;
    this.cooldown = 0;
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
    if (this.cooldown === 0) this.last = 0;
    return dt;
  }

  get frozen(): boolean {
    return this.left > 0;
  }

  clear(): void {
    this.left = 0;
    this.cooldown = 0;
    this.last = 0;
  }
}
