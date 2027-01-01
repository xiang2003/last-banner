import { HEROES } from "../content/heroes";
import { TALE_ICONS } from "../content/taleIcons";
import { TALES, TALES_NAME } from "../content/tales";
import type { PixelArt } from "../content/icons";
import { LETTER_HEROES, type Letter } from "../meta/letter";
import { letterLink } from "../meta/Letterbox";
import { taleCount } from "../ui/TaleHud";

/** What the bot has made of the stories, in the order of `LETTER_HEROES`. */
const BOT = [11, 87, 7, 4, 25, 85, 204, 84, 96, 5] as const;

/** 英雄外傳 as letters from the bot: whoever follows the link plays the story, whether it is open to them or not. */
export function taleLetters(
  base: string,
): { name: string; text: string; goal: string; icon: PixelArt; href: string }[] {
  return LETTER_HEROES.slice(0, BOT.length).map((hero, k) => {
    const tale = TALES[hero];
    const letter: Letter = {
      hero,
      tale: true,
      stage: tale.land,
      endless: false,
      rank: 0,
      school: null,
      seed: 20270102 + k,
      won: true,
      score: BOT[k],
      kills: 0,
      pace: [],
      banner: null,
    };
    return {
      name: `${tale.name}・${HEROES[hero].name}`,
      text: tale.goal,
      goal: `電腦的成績：${taleCount(tale, BOT[k])}`,
      icon: TALE_ICONS[hero],
      href: letterLink(letter, base),
    };
  });
}

export const LETTERS_NAME = TALES_NAME;
