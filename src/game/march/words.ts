import { ENEMIES } from "../../content/enemies";
import { generalName } from "../../content/generals";
import { STOPS } from "../../content/march";
import { OMENS } from "../../content/omens";
import { RIFTS } from "../../content/rifts";
import { STAGES } from "../../content/stages";
import type { Stop } from "./Route";

/** What can be told of a stop before anybody is there. */
export interface StopWords {
  /** Who or what waits, or what kind of stop it is. */
  who: string;
  text: string;
  gain: string;
}

/** What waits at `stop`, in words. */
export function wordsFor({ kind, omen, rift, duel, stage }: Stop): StopWords {
  const { name, text, gain } = STOPS[kind];
  if (omen) return { who: OMENS[omen].name, text: OMENS[omen].text, gain };
  if (rift) return { who: RIFTS[rift].name, text: RIFTS[rift].goal, gain };
  if (duel) return { who: generalName(duel), text, gain };
  return { who: kind === "boss" ? ENEMIES[STAGES[stage].finalBoss].name : name, text, gain };
}
