/** 劍舞者's dance: figures laid on the ground, and how fast she goes along them. */
export const DANCE = {
  /** Seconds until her first figure, and between a bow and the next one. */
  first: 1.6,
  rest: 1.2,
  /** She begins one when the hero is this near (m). */
  reach: 12,
  /** The steps lie there so long (s) before she sets out; then she makes `pace` m/s. */
  lead: 1.1,
  pace: 18,
  /** A figure is struck piece by piece (m), each of this half width. */
  piece: 3.2,
  width: 0.5,
  damage: 18,
  /** She bows, open to every blow, this long (s). */
  bow: 1.5,
  /** From this HP share on an after-image follows in the mirrored figure, so much later (s). */
  doublesAt: 0.5,
  echo: 0.9,
  figures: {
    star: { size: 5, text: "五芒星步" },
    spiral: { size: 6, text: "迴旋步" },
    cross: { size: 5, text: "十字步" },
  },
} as const;
