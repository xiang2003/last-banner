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
  /** What a stage's mini-boss leaves behind: one soldier gains a star, no copies needed. */
  generalStar: { name: "將星", dropped: "將星墜落！撿起它，讓一名兵種升一星" },
} as const satisfies Record<string, RelicDef>;

export type RelicId = keyof typeof RELICS;

/** Most soldiers to choose from when 將星 is picked up (the highest stars first). */
export const PROMOTION_CARDS = 4;
