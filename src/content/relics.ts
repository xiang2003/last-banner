/**
 * Relics: rare things a run leaves on the ground, each opening a draft of its own once the hero picks
 * it up. (Soul crystals belong to one weapon each and are in evolutions.ts.)
 */
export interface RelicDef {
  name: string;
  /** Announced when it falls. */
  dropped: string;
}

export const RELICS = {
  /** One soldier gains a star, no copies needed. Every mini-boss carries one, and one falls (STAR_FALL). */
  generalStar: { name: "將星", dropped: "將星落下！撿起它，讓一名兵種升一星" },
  /** Falls once a fusion recipe is complete (content/fusions.ts): makes one new skill of it. */
  fusionCore: { name: "融合之核", dropped: "融合之核出現！撿起它，把滿級的技能融合成新技能" },
} as const satisfies Record<string, RelicDef>;

export type RelicId = keyof typeof RELICS;

/**
 * Once in every run 將星 falls from the sky, whatever the hero has beaten so far: `near` to `far`
 * metres away, just off the screen, where the fewest enemies stand (behind a hero on the run there
 * are hundreds). By then nearly every army has a ★2, which makes this the road to a ★3 before the
 * stage's master comes (docs/DECISIONS.md, 70).
 */
export const STAR_FALL = {
  at: 450,
  near: 14,
  far: 18,
  announce: "將星自天而降！循著金色箭頭找到它，讓一名兵種升一星",
} as const;

/** Most soldiers to choose from when 將星 is picked up (the highest stars first). */
export const PROMOTION_CARDS = 4;
