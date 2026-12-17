import { defaultRng, type Rng } from "../util/rng";

/**
 * Camera shake as "trauma": events add trauma (0–1), it drains over time, and the offset grows
 * with trauma squared, so small bumps barely move the picture while big ones really throw it.
 * Offsets are whole game pixels, so the pixel grid never smears.
 */
export class Shake {
  /** Current offset in game pixels (screen right, screen down). */
  x = 0;
  y = 0;
  enabled = true;
  private trauma = 0;

  constructor(
    // Gentle on purpose (playtest: the old 5 px, 1.8/s was too much): a boss death throws the
    // picture 3 px, an elite's death about 1 px, and both settle sooner.
    private readonly maxPixels = 3,
    private readonly drainPerSecond = 2.4,
    private readonly rng: Rng = defaultRng,
  ) {}

  add(amount: number): void {
    if (amount > 0) this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - this.drainPerSecond * dt);
    const reach = this.enabled ? this.maxPixels * this.trauma * this.trauma : 0;
    // `|| 0` folds -0 into 0.
    this.x = Math.round((this.rng() * 2 - 1) * reach) || 0;
    this.y = Math.round((this.rng() * 2 - 1) * reach) || 0;
  }

  get level(): number {
    return this.trauma;
  }

  clear(): void {
    this.trauma = 0;
    this.x = 0;
    this.y = 0;
  }
}
