/** A display refresh this close (ms) before the next frame is due still draws it (timing jitter). */
const SLACK_MS = 2;

/**
 * Caps how often frames are drawn on a fast display. `due(timestamp)` says whether this display
 * refresh should draw. Due times step evenly, so a 120 Hz screen draws every other refresh and a
 * 90 Hz one draws, skips, draws, draws… for 60 a second; after a long gap they catch up to now
 * rather than drawing a burst.
 */
export class FramePacer {
  /** The shortest time (ms) between drawn frames; 0 draws every refresh. */
  minFrameMs = 0;
  private next = 0;

  due(timestamp: number): boolean {
    if (this.minFrameMs <= 0) return true;
    if (timestamp < this.next - SLACK_MS) return false;
    this.next = Math.max(this.next + this.minFrameMs, timestamp);
    return true;
  }
}
