/**
 * 推金山 (賭坊): coins are poured on a shelf that slides to and fro; what it shoves over the front edge of the
 * table below is won, what goes over the sides is the house's. The rules are in game/den/pusher.ts.
 */
export const PUSHER = {
  /** Half as wide as the table (m), and where its back wall and its front edge are (z). */
  wide: 1.7,
  back: -1.5,
  front: 1.15,
  /** From here to the front edge its sides are open. */
  open: 0.16,
  /** The shelf: how high its top is, between where and where its face goes, and how long it takes to and fro (s). */
  shelf: { high: 0.3, from: -0.62, to: -0.1, seconds: 2.6 },
  /**
   * How many coins one gets for a stake, and how many of them are worth as much as it was (the difference is
   * what the dealer keeps); how far apart they come (s), and how high they fall from.
   */
  coins: 18,
  worth: 20,
  every: 0.24,
  from: 1.5,
  /** Where they come down (z), give or take. */
  pours: -1.22,
  spread: 0.1,
  /** How fast the spout runs (m/s). */
  runs: 2.1,
  /** Nobody pours: it pours by itself after so long (s). */
  waits: 12,
  /** How many strokes it goes on for after the last coin. */
  strokes: 2,
  gravity: 9,
  /** Coins that a bell brings. */
  rain: 20,
  /**
   * What lies there to begin with: so many coins below and on the shelf, and so many tokens. Before anybody
   * plays, the shelf goes to and fro a few times while so many more are poured: a loose heap gives nothing.
   */
  begins: { below: 196, above: 100, tokens: 4, strokes: 3, poured: 24 },
} as const;

export type TokenId = "coin" | "wood" | "iron" | "gold" | "doll" | "bell" | "crown";

export interface TokenDef {
  name: string;
  /** How far it reaches, and how high it is (m). */
  r: number;
  h: number;
  /** How hard it is to shove, beside a coin. */
  heavy: number;
  /** Times the stake it pays when it falls over the front. */
  pays: number;
  /** How often one of them is thrown in with a round, beside the others. */
  often: number;
}

export const TOKENS: Readonly<Record<TokenId, TokenDef>> = {
  coin: { name: "金幣", r: 0.115, h: 0.036, heavy: 1, pays: 1 / PUSHER.worth, often: 0 },
  wood: { name: "木箱", r: 0.17, h: 0.24, heavy: 2, pays: 0.4, often: 10 },
  iron: { name: "鐵箱", r: 0.18, h: 0.26, heavy: 2.5, pays: 0.7, often: 5 },
  gold: { name: "金箱", r: 0.19, h: 0.28, heavy: 3, pays: 2, often: 1.5 },
  doll: { name: "娃娃", r: 0.17, h: 0.5, heavy: 2, pays: 0.6, often: 5 },
  bell: { name: "金鈴", r: 0.15, h: 0.28, heavy: 2, pays: 0, often: 3 },
  crown: { name: "王冠", r: 0.19, h: 0.2, heavy: 3, pays: 10, often: 0.2 },
};
export const TOKEN_IDS = Object.keys(TOKENS) as TokenId[];
/** How many tokens are thrown in with a round, on average. */
export const THROWN = 0.35;
