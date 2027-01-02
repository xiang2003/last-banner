/**
 * When a run is written down: once it has been booked and the chronicle is through with it. Which of the two comes
 * first is different from run to run: a fallen hero is booked at once, a night at the camp only after daybreak has
 * been looked at for a while.
 */
export class Scribe {
  private booked: number | null = null;
  private told = false;

  /** `write` is called once a run, with the moment it was booked (which is what it goes by everywhere). */
  constructor(private readonly write: (at: number) => void) {}

  /** Another run begins: nothing of the last one counts for it. */
  begin(): void {
    this.booked = null;
    this.told = false;
  }

  book(at: number): void {
    this.booked = at;
    this.both();
  }

  /** The chronicle has its last picture. */
  hear(): void {
    this.told = true;
    this.both();
  }

  private both(): void {
    if (this.booked === null || !this.told) return;
    this.told = false;
    this.write(this.booked);
  }
}
