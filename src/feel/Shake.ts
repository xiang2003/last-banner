/** Swings per second while the picture settles. */
const SWINGS = 8;

/**
 * Camera shake, rare and short on purpose: a blow throws the picture once, by a few whole game pixels,
 * and it swings back and settles. Blows do not add up (they did, and a fight full of skills kept the
 * picture trembling until it read as a blur): while it settles, and for a rest after that, only a
 * stronger blow moves it again. Offsets are whole game pixels, so the pixel grid never smears.
 */
export class Shake {
  /** Current offset in game pixels (screen right, screen down). */
  x = 0;
  y = 0;
  enabled = true;
  /** The last blow (0–1), until the picture has rested from it. */
  private strength = 0;
  /** Seconds since it landed. */
  private since = 0;
  private side: 1 | -1 = 1;

  constructor(
    /** How far the strongest blow throws the picture (game pixels). */
    private readonly maxPixels = 3,
    /** Seconds until the picture has settled, and that it rests after that. */
    private readonly settles = 0.3,
    private readonly rests = 1.5,
  ) {}

  add(amount: number): void {
    if (amount <= this.strength) return;
    this.strength = Math.min(1, amount);
    this.since = 0;
    this.side = this.side === 1 ? -1 : 1;
  }

  update(dt: number): void {
    // `|| 0` folds -0 into 0.
    const left = Math.max(0, 1 - this.since / this.settles);
    const reach = this.enabled ? this.maxPixels * this.strength * left * left : 0;
    const swing = Math.cos(this.since * SWINGS * Math.PI * 2) * reach;
    this.x = Math.round(swing * 0.5 * this.side) || 0;
    this.y = Math.round(swing) || 0;
    this.since += dt;
    if (this.since >= this.settles + this.rests) this.strength = 0;
  }

  get level(): number {
    return this.since < this.settles ? this.strength : 0;
  }

  /** The picture stands still at once (a new run, a pause, the results). */
  clear(): void {
    this.strength = 0;
    this.since = 0;
    this.x = 0;
    this.y = 0;
  }
}
