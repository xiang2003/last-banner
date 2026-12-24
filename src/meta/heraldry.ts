import { HERO_IDS, type HeroId } from "../content/heroes";
import { blazonCode, readBlazon } from "../content/heraldry";

/** 旗幟工坊 as the save keeps it: the banner everybody carries (null: none sewn yet), and a hero's own. */
export interface Heraldry {
  banner: string | null;
  own: Partial<Record<HeroId, string>>;
}

export const newHeraldry = (): Heraldry => ({ banner: null, own: {} });

/** A code as the workshop writes it, or null for one that stands for no banner. */
const sound = (code: unknown): string | null => {
  const blazon = readBlazon(code);
  return blazon && blazonCode(blazon);
};

/** Reads any stored value into a valid one: a banner that is broken or unknown is left out. */
export function readHeraldry(raw: unknown): Heraldry {
  const heraldry = newHeraldry();
  if (typeof raw !== "object" || raw === null) return heraldry;
  const { banner, own } = raw as Partial<Record<keyof Heraldry, unknown>>;
  heraldry.banner = sound(banner);
  if (typeof own === "object" && own !== null)
    for (const id of HERO_IDS) {
      const code = sound((own as Record<string, unknown>)[id]);
      if (code) heraldry.own[id] = code;
    }
  return heraldry;
}

/** What `hero` carries (null: the plain cloth in the hero's own colour). */
export const bannerFor = ({ banner, own }: Heraldry, hero: HeroId): string | null => own[hero] ?? banner;
