import { ARMORY_IDS, unlockDef } from "../../content/armory";
import { HEROES_SAY, KEEPERS_SAY, RUMOURS, type SpotId } from "../../content/campGround";
import { chestQuality, DEN } from "../../content/den";
import { ENEMIES } from "../../content/enemies";
import { FESTIVALS, SOON } from "../../content/festivals";
import { heroDef, HEROES, HERO_IDS, type HeroId } from "../../content/heroes";
import { OMEN_IDS } from "../../content/omens";
import { rivalName } from "../../content/rivals";
import { SECRETS } from "../../content/secrets";
import { STABLE } from "../../content/stable";
import { STAGE_IDS, STAGES } from "../../content/stages";
import type { Progress } from "../../meta/Progress";
import { festivalSoon } from "./calendar";
import type { Feast } from "./growth";

const isHero = (who: SpotId | HeroId): who is HeroId => who in HEROES;

/** What there is to tell about the save as it is now. */
const NEWS: Partial<Record<SpotId, (progress: Progress) => (string | false | undefined)[]>> = {
  armory: (p) => [
    ARMORY_IDS.some((id) => (p.armoryCost(id) ?? Infinity) <= p.data.merit) && "你的戰功夠添一件了，挑吧。",
  ],
  smithy: (p) => [p.forgeCost !== null && p.affords(p.forgeCost) && "材料齊了，爐子可以再升一級。"],
  stable: (p) => {
    const { mounts, stable } = p.data;
    const wild = mounts.find((id) => !stable.tamed.includes(id));
    return [wild && p.affords(STABLE.tame) && `你騎過的${ENEMIES[wild].name}，我馴得服。`];
  },
  unlocks: (p) => {
    const waits = HERO_IDS.find((hero) => {
      const { unlock: id } = heroDef(hero);
      return id && !p.unlocked.has(id) && p.unlockOpen(id) && unlockDef(id).cost <= p.data.merit;
    });
    return [waits && `${HEROES[waits].name}在門外等著，要請進來嗎？`];
  },
  codex: ({ data }) => [
    data.omens.length > 0 &&
      data.omens.length < OMEN_IDS.length &&
      `天降異象有 ${OMEN_IDS.length} 種，你見過 ${data.omens.length} 種。`,
  ],
  records: ({ data }) => [
    data.records.totalKills >= 1000 &&
      `你打倒過 ${data.records.totalKills.toLocaleString("en-US")} 個敵人，我數的。`,
  ],
  den: (p) => [
    p.denTreats(DEN.treat) && "今天第一把算我的。輸了也不收你錢。",
    chestQuality(p.data.den.chest) !== null && "你的寶箱夠重了，不打開看看？",
  ],
  banner: ({ data }) => [data.heraldry.banner === null && "你的旗上還什麼都沒有。坐，我們縫一面。"],
  gate: ({ data }) => [
    ...STAGE_IDS.map((id) => {
      const rival = data.rivals.on[id];
      return rival && `${rivalName(rival)}還在${STAGES[id].name}等你。`;
    }),
    ...STAGE_IDS.map((id) => {
      const banner = data.legacies[id];
      return banner && `${HEROES[banner.hero].name}的殘旗還插在${STAGES[id].name}。`;
    }),
  ],
};

/** Who counts the days to the next festival. */
const COUNTS_DAYS: SpotId = "unlocks";

/** All that somebody in the camp has to say now: what day it is, the news, and what they always say. */
export function wordsOf(
  who: SpotId | HeroId,
  progress: Progress,
  feast: Feast | null = null,
  date: Date | null = null,
): string[] {
  const greeting = feast && FESTIVALS[feast.id].says[who];
  const words = everyday(who, progress);
  if (greeting) words.unshift(greeting);
  const next = who === COUNTS_DAYS && date ? festivalSoon(date, SOON) : null;
  if (next) words.push(`再過 ${next.days} 天就是${FESTIVALS[next.id].name}了。`);
  return words;
}

function everyday(who: SpotId | HeroId, progress: Progress): string[] {
  if (!isHero(who)) {
    const news = NEWS[who]?.(progress).filter((line) => typeof line === "string") ?? [];
    return [...news, ...(KEEPERS_SAY[who] ?? [])];
  }
  const { cleared, secrets } = progress.data;
  const rumours = SECRETS.filter(({ id, stage }) => {
    const { hero } = RUMOURS[id];
    // Whoever is away on the field themselves leaves it to the first who sits here.
    const teller = hero === progress.data.hero ? HERO_IDS.find((other) => other !== hero) : hero;
    return teller === who && cleared.includes(stage) && !secrets.includes(id);
  });
  return [...rumours.map(({ id }) => RUMOURS[id].text), ...HEROES_SAY[who]];
}

/** Who says what: each time the hero comes up to somebody, the next of their lines. */
export class Talk {
  text = "";
  who: SpotId | HeroId | null = null;
  /** The festival kept today, and the day itself. */
  feast: Feast | null = null;
  date: Date | null = null;
  private readonly said = new Map<string, number>();

  constructor(private readonly progress: Progress) {}

  /** The save has changed: whoever speaks of something that is no longer so goes on to their next line. */
  renew(): void {
    if (!this.who || !this.text) return;
    const lines = this.lines(this.who);
    if (!lines.includes(this.text)) this.text = lines[0] ?? "";
  }

  /** The hero is with `who` now (null: with nobody). */
  turnTo(who: SpotId | HeroId | null): void {
    if (who === this.who) return;
    this.who = who;
    this.text = "";
    if (!who) return;
    const lines = this.lines(who);
    if (lines.length === 0) return;
    const turn = this.said.get(who) ?? 0;
    this.said.set(who, turn + 1);
    this.text = lines[turn % lines.length];
  }

  private lines(who: SpotId | HeroId): string[] {
    return wordsOf(who, this.progress, this.feast, this.date);
  }
}
