/**
 * A blow played by one of a model's own clips: from the share `from` of the clip on, down at `lands`
 * when the blow lands, and let go of at `until`. (The clips take two to five times as long as a blow
 * does: only the part that matters is shown, and it is hurried.)
 */
export interface Swing {
  clip: string;
  from: number;
  lands: number;
  until: number;
  /** When it lands (seconds into the act), if not at the end of the usual windup. */
  at?: number;
}

export const swing = (clip: string, from: number, lands: number, until: number, at?: number): Swing => ({
  clip,
  from,
  lands,
  until,
  at,
});

/**
 * The share of the clip `s` is at `t` seconds into an act of so many `seconds`, `windup` of them before
 * it lands: slow back, quick down.
 */
export function shareAt(s: Swing, t: number, seconds: number, windup: number): number {
  const at = s.at ?? windup;
  if (t < at) return s.from + (s.lands - s.from) * Math.max(0, t / at) ** 1.4;
  return s.lands + (s.until - s.lands) * Math.min(1, (t - at) / (seconds - at));
}
