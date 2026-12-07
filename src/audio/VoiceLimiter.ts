/**
 * Decides whether a sound may start now. Hundreds of skeletons can die in one second; playing a
 * crunch for each would be a wall of noise (and would clip), so each sound has a minimum gap
 * between starts and a cap on copies playing at once.
 */
export class VoiceLimiter {
  /** End times of the copies still playing, per sound. */
  private readonly playing = new Map<string, number[]>();
  private readonly lastStart = new Map<string, number>();

  /** Reserve a voice for `id` lasting `duration` seconds from `now`; false if it may not start. */
  tryStart(id: string, now: number, duration: number, maxVoices: number, minGap: number): boolean {
    const last = this.lastStart.get(id);
    if (last !== undefined && now - last < minGap) return false;
    let ends = this.playing.get(id);
    if (!ends) this.playing.set(id, (ends = []));
    for (let k = ends.length - 1; k >= 0; k--) if (ends[k] <= now) ends.splice(k, 1);
    if (ends.length >= maxVoices) return false;
    ends.push(now + duration);
    this.lastStart.set(id, now);
    return true;
  }

  clear(): void {
    this.playing.clear();
    this.lastStart.clear();
  }
}
