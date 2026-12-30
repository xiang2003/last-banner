import { DOLL_IDS, dollDef, type DollId } from "../../content/claw";
import type { EnemyId } from "../../content/enemies";

/** Whose dolls there may be: the heroes' are everybody's, the rest are of whom one has met. */
export const dollsMet = (codex: { enemies: readonly EnemyId[] }): DollId[] =>
  DOLL_IDS.filter((id) => {
    const { who } = dollDef(id);
    return who.kind === "hero" || codex.enemies.includes(who.id);
  });

/** A number for a few words: the same day and stake lay out the same heap. */
export function hash(text: string): number {
  let h = 7;
  for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193);
  return h >>> 0;
}
