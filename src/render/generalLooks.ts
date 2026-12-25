import { GENERAL, MOVES, type GeneralId } from "../content/generals";
import { BLADE_DANCER_LOOK } from "../content/lands/forest/bosses";
import { DEMOLITION_MASTER_LOOK } from "../content/lands/frost/bosses";
import { shareAt, swing, type Swing } from "./swings";

export interface GeneralLook {
  /** His light: the ring at his feet, and all that flies about him. */
  light: number;
  /** How far into KNEEL_CLIP (a share of it) he is down on his knee. */
  knee: number;
  /** The sweep to the one side and to the other. */
  sweeps: readonly [Swing, Swing];
  great: Swing;
}

/** The fall of which the first part is going down on one knee (the stand-ins have only the usual one). */
export const KNEEL_CLIP = "Death2";

/** How each of 降將 looks and moves; the models are the mini-bosses' own. */
export const GENERAL_LOOKS: Readonly<Record<GeneralId, GeneralLook>> = {
  deathKnight: {
    light: 0x6cd6ff,
    knee: 0.36,
    sweeps: [swing("Attack2", 0.2, 0.47, 0.9), swing("Attack1", 0.2, 0.5, 0.92)],
    great: swing("Attack3", 0.18, 0.42, 0.9),
  },
  abyssExecutioner: {
    light: 0xff9a4a,
    knee: 0.3,
    sweeps: [swing("Attack2", 0.2, 0.46, 0.9), swing("Attack3", 0.15, 0.46, 0.9)],
    // Down with the axe as he lands.
    great: swing("Execute", 0.2, 0.58, 0.92, GENERAL.windup + MOVES.abyssExecutioner.air),
  },
  featheredChief: {
    light: 0x7cf0b4,
    knee: 0.25,
    sweeps: [swing("Attack1", 0.2, 0.5, 0.92), swing("Attack2", 0.2, 0.48, 0.92)],
    great: swing("Command", 0.12, 0.4, 0.85),
  },
  avenger: {
    light: 0xffe28a,
    knee: 0.3,
    sweeps: [swing("Attack1", 0.2, 0.46, 0.9), swing("Attack3", 0.04, 0.24, 0.75)],
    great: swing("Attack2", 0.1, 0.4, 0.9),
  },
  ogreMercenary: {
    light: 0xffb852,
    knee: 0.3,
    sweeps: [swing("Attack1", 0.2, 0.42, 0.9), swing("Attack3", 0.2, 0.45, 0.92)],
    great: swing("Attack2", 0.2, 0.42, 0.85),
  },
  bladeDancer: BLADE_DANCER_LOOK,
  demolitionMaster: DEMOLITION_MASTER_LOOK,
};

/** How far back the club goes between two of the three stamps, and how high he hops (m). */
const RAISED = 0.27;
const HOP = 0.55;

/**
 * Where he is `t` seconds into his great move of so many `seconds`: the share of its clip, and how high
 * above the ground. 三連踏 brings the club down three times.
 */
export function greatAt(id: GeneralId, t: number, seconds: number): { share: number; hop: number } {
  const { great } = GENERAL_LOOKS[id];
  const { windup } = GENERAL;
  const share = shareAt(great, t, seconds, windup);
  if (id !== "ogreMercenary" || t < windup) return { share, hop: 0 };
  const { at } = MOVES.ogreMercenary;
  const since = t - windup;
  for (let k = 0; k + 1 < at.length; k++) {
    if (since >= at[k + 1]) continue;
    const up = Math.sin((Math.PI * (since - at[k])) / (at[k + 1] - at[k]));
    return { share: great.lands + (RAISED - great.lands) * up, hop: HOP * up };
  }
  const last = windup + at[at.length - 1];
  return { share: shareAt({ ...great, at: last }, t, seconds, windup), hop: 0 };
}
