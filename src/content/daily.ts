import { deriveSeed, seededRng } from "../util/rng";
import { ARMORY_IDS, UNLOCK_IDS, armoryDef, boostsFor, type RunBoosts } from "./armory";
import { CURSES, type CurseId } from "./endless";
import { HERO_IDS, type HeroId } from "./heroes";
import { LAST_STAGE, STAGE_IDS, type StageId } from "./stages";

/** The curses that change a normal run (the others only touch endless mode's elites and bosses). */
export const DAILY_CURSES = ["frenzy", "horde", "tough", "wither", "brutal"] as const satisfies CurseId[];

/** The last battlefield stays out: a borrowed run should not give the ending away. */
export const DAILY_STAGES: readonly StageId[] = STAGE_IDS.filter((id) => id !== LAST_STAGE);

/** Merit for the day's first finished attempt, and for its first win. */
export const DAILY_MERIT = { played: 30, won: 60 } as const;

/** One day's challenge: the same for everyone who plays that date. */
export interface Daily {
  /** The local date, YYYY-MM-DD. */
  date: string;
  hero: HeroId;
  stage: StageId;
  curse: CurseId;
  /** Seeds the run's random streams, so drafts and waves are the same for everyone too. */
  seed: number;
}

const two = (n: number) => String(n).padStart(2, "0");

/** The player's local date, YYYY-MM-DD. */
export function dayKey(now: Date): string {
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function dailyFor(date: string): Daily {
  const seed = deriveSeed(0x1a57ba2e, date);
  const rng = seededRng(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)];
  return { date, hero: pick(HERO_IDS), stage: pick(DAILY_STAGES), curse: pick(DAILY_CURSES), seed };
}

/** The camp every daily run starts from, whatever the player's own: full armory, every faction. */
export function dailyBoosts(): RunBoosts {
  const armory = Object.fromEntries(ARMORY_IDS.map((id) => [id, armoryDef(id).costs.length]));
  return boostsFor(armory, new Set(UNLOCK_IDS), STAGE_IDS);
}

export function dailyCurseText(d: Daily): string {
  const { name, text } = CURSES[d.curse];
  return `${name}：${text}`;
}
