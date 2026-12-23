import type { FactionId } from "../content/army";
import { BLOWS, COLOSSUS } from "../content/colossi";

/**
 * One of its blows, played by one of the model's own clips: from the share `from` of the clip on, down
 * at `lands` when the blow lands, and let go of at `until`. (The clips take two to five times as long as
 * a blow does: only the part that matters is shown, and it is hurried.)
 */
export interface Swing {
  clip: string;
  from: number;
  lands: number;
  until: number;
  /** When it lands (seconds into the act), if not at the end of the usual windup. */
  at?: number;
}

export interface ColossusLook {
  /** The light it is made of: its edges, the ring at its feet, and all that flies about it. */
  light: number;
  /** The sweep to the one side and to the other. */
  sweeps: readonly [Swing, Swing];
  great: Swing;
  /** It does not touch the ground (m). */
  hovers?: number;
}

const swing = (clip: string, from: number, lands: number, until: number, at?: number): Swing => ({
  clip,
  from,
  lands,
  until,
  at,
});

/** How each faction's giant looks and moves; its model is in content/colossi. */
export const COLOSSUS_LOOKS: Readonly<Record<FactionId, ColossusLook>> = {
  kingdom: {
    light: 0xffe49a,
    sweeps: [swing("Attack2", 0.08, 0.44, 0.95), swing("Attack1", 0.05, 0.34, 0.9)],
    great: swing("Attack3", 0.12, 0.47, 0.95),
  },
  horde: {
    light: 0xffa050,
    sweeps: [swing("Attack2", 0.2, 0.52, 0.95), swing("Attack3", 0.15, 0.44, 0.9)],
    // Both axes out while it whirls.
    great: swing("Attack2", 0.2, 0.52, 0.7),
  },
  dwarf: {
    light: 0xffb050,
    sweeps: [swing("Attack1", 0.15, 0.46, 0.92), swing("Attack2", 0.1, 0.4, 0.92)],
    great: swing("Slam", 0.18, 0.47, 0.92),
  },
  sylvan: {
    light: 0x9affdc,
    sweeps: [swing("Attack1", 0.2, 0.49, 0.95), swing("Attack2", 0.15, 0.46, 0.92)],
    great: swing("Slam", 0.14, 0.42, 0.92),
  },
  demon: {
    light: 0xff8a3a,
    sweeps: [swing("Attack1", 0.2, 0.48, 0.92), swing("Attack3", 0.12, 0.42, 0.9)],
    great: swing("Attack2", 0.2, 0.55, 0.92),
  },
  lizard: {
    light: 0xffe070,
    sweeps: [swing("Attack2", 0.15, 0.48, 0.92), swing("Attack3", 0.12, 0.44, 0.9)],
    // Down with the club as it lands from its leap.
    great: swing("Attack1", 0.12, 0.51, 0.9, COLOSSUS.windup + BLOWS.lizard.air),
  },
  heaven: {
    light: 0xc8ecff,
    sweeps: [swing("Attack1", 0.2, 0.48, 0.92), swing("Attack2", 0.2, 0.55, 0.92)],
    // The sword goes up, and stays there while the pillars fall.
    great: swing("Command", 0.04, 0.2, 0.42),
    hovers: 0.45,
  },
};

/** The share of the clip `s` is at `t` seconds into an act of so many `seconds`: slow back, quick down. */
export function shareAt(s: Swing, t: number, seconds: number): number {
  const at = s.at ?? COLOSSUS.windup;
  if (t < at) return s.from + (s.lands - s.from) * Math.max(0, t / at) ** 1.4;
  return s.lands + (s.until - s.lands) * Math.min(1, (t - at) / (seconds - at));
}
