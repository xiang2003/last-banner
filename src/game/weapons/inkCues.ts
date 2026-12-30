/** What 潑墨揮毫 and its forms do; see game/cues.ts. */
export type InkCue =
  /** A piece of the stroke is laid, for INK.lasts seconds; size = half its width, value = the way (radians). */
  | "inkLaid"
  /** The edge runs over a piece of it; size = half its width, value = the way. */
  | "inkEdge"
  /** The last flick of a stroke, from its tip; size = how far, value = the way. */
  | "inkFlick"
  /** A loop closes and ink fills it; at its middle, size = the radius of a circle as large. */
  | "inkSplash"
  /** One of the blots it is filled with; size = its radius, value = seconds until it falls. */
  | "inkBlot"
  /** 飛白: a dry hair flies off the stroke; size = how far, value = the way. */
  | "inkHair"
  /** 潑墨: one of the blots of a pond, which stays; size = its radius, value = seconds until it falls. */
  | "inkPond"
  /** 龍蛇 rises out of the stroke; value = the way it sets off. */
  | "dragonRise"
  /** …and goes back into the ground; at its head. */
  | "dragonSinks"
  /** It snaps somebody up. */
  | "dragonBite";
