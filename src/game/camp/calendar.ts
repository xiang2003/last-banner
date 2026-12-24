import { CONFIG } from "../../config";
import { dayKey } from "../../content/daily";
import { FESTIVAL_IDS, FESTIVALS, type Day, type FestivalId } from "../../content/festivals";

/** The moon's calendar, if the browser knows it (without it, only the sun's festivals are kept). */
const MOON = (() => {
  const format = new Intl.DateTimeFormat("en-u-ca-chinese", { month: "numeric", day: "numeric" });
  return format.resolvedOptions().calendar === "chinese" ? format : null;
})();

function moonDay(date: Date): Day | null {
  const parts = MOON?.formatToParts(date) ?? [];
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const month = read("month");
  const day = read("day");
  // (A leap month is written "7bis": nobody keeps the festivals twice.)
  return month && day ? [month, day] : null;
}

const order = ([month, day]: Day) => month * 100 + day;

/** Between the two, both of them included; `from` may lie in the year before. */
function within(day: Day, from: Day, to: Day): boolean {
  const [a, b, c] = [order(from), order(day), order(to)];
  return a <= c ? a <= b && b <= c : a <= b || b <= c;
}

/** Noon, `n` days after `date`. */
export function dayAfter(date: Date, n: number): Date {
  const day = new Date(date);
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() + n);
  return day;
}

/** Every festival kept on this day (there is never more than one: see the test). */
export function festivalsOn(date: Date): FestivalId[] {
  const sun: Day = [date.getMonth() + 1, date.getDate()];
  const moon = moonDay(date);
  return FESTIVAL_IDS.filter((id) => {
    const { by, from, to } = FESTIVALS[id].when;
    const day = by === "sun" ? sun : moon;
    return day !== null && within(day, from, to);
  });
}

export const festivalOn = (date: Date): FestivalId | null => festivalsOn(date)[0] ?? null;

/** The first day of the festival that is kept on `date`: what tells this year's from the last. */
export function firstDay(id: FestivalId, date: Date): string {
  let n = 0;
  while (n > -40 && festivalOn(dayAfter(date, n - 1)) === id) n--;
  return dayKey(dayAfter(date, n));
}

/** Days until it is kept (0: it is now); null where nobody knows the moon's calendar. */
export function daysUntil(id: FestivalId, date: Date): number | null {
  for (let n = 0; n <= 400; n++) if (festivalOn(dayAfter(date, n)) === id) return n;
  return null;
}

/** The next festival that begins within `days` days, and in how many. */
export function festivalSoon(date: Date, days: number): { id: FestivalId; days: number } | null {
  const now = festivalOn(date);
  for (let n = 1; n <= days; n++) {
    const id = festivalOn(dayAfter(date, n));
    if (id && id !== now) return { id, days: n };
  }
  return null;
}

/** The day the camp goes by. */
export function today(): Date {
  const set = CONFIG.day ? new Date(`${CONFIG.day}T12:00:00`) : null;
  return set && !Number.isNaN(set.getTime()) ? set : new Date();
}
