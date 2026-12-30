/** What 沖天煙火 and its forms do; see game/cues.ts. A burst's value says its colour (a place in SKY_COLORS). */
export type SkyCue =
  /** A rocket sets off from the hero's hand; value = its colour. */
  | "rocketUp"
  /** 牡丹: a plain round one; size = its radius. */
  | "skyPeony"
  /** 星芒: five streams of fire; size = how far they go, value = starValue(colour, turn). */
  | "skyStar"
  /** 垂柳: its embers go on burning (WILLOW); size = the radius they burn in. */
  | "skyWillow"
  /** 秋菊: its second ring goes off a little later (MUM); size = the first one's radius. */
  | "skyMum"
  /** 滿天星: one of the small ones; size = its radius. */
  | "skySmall"
  /** 火樹銀花: a rocket takes root; size = how far it sprays. */
  | "treeGrows"
  /** …and sends a spark after somebody; size = how far, value = the way (radians). */
  | "treeSpark"
  /** 萬壽無疆 writes; size = the width of one cell (m), value = which character (GLYPHS). */
  | "skyGlyph";

/** A star says two things at once: its colour, and how far it is turned (radians, less than 2π / 5). */
export const starValue = (hue: number, turn: number): number => hue + turn / 10;
export const starTurn = (value: number): number => (value - Math.floor(value)) * 10;
