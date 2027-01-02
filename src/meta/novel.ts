import {
  clockInWords,
  inWords,
  MOMENTS,
  shareInWords,
  type Ending,
  type MomentId,
} from "../content/chronicle";
import { HEROES, type HeroId } from "../content/heroes";
import {
  BARE_HALVES,
  chapterName,
  CLOSINGS,
  COUPLETS,
  ENTRANCES,
  FIRST_HALVES,
  NAMED_LINKS,
  NEXT_TIME,
  OPENINGS,
  PLAIN_HALVES,
  REMARKS,
  ROAD_LINKS,
  ROOM_LINKS,
  SECOND_HALVES,
  TELLINGS,
  UNJOINED,
  VERSES,
  VOLUME,
  WONDERS,
  type Deed,
  type NovelWay,
} from "../content/novel";
import { TALE_WORDS } from "../content/novelTales";
import {
  armsLine,
  ENDLESS_LINE,
  falseName,
  levelLine,
  meritLine,
  tableLine,
  WAY_WORDS,
} from "../content/novelWays";
import { STAGES, type StageId } from "../content/stages";
import { database, Shelf, type Chest } from "./Shelf";

/** All the storyteller hears of a run. */
export interface NovelRun {
  hero: HeroId;
  stage: StageId;
  /** What it was, if it was not simply a battlefield fought over. */
  way: NovelWay | null;
  ending: Ending;
  endless: boolean;
  seconds: number;
  kills: number;
  level: number;
  /** 流派, if the hero went another way than their own, and their best weapon ("": none). */
  school: string;
  weapon: string;
  soldiers: readonly string[];
  /** Who or what did most of the harm, and its share of it (%). */
  best: { name: string; share: number } | null;
  deeds: readonly Deed[];
}

/** One 回. */
export interface Chapter {
  /** When it was written. */
  id: number;
  n: number;
  title: readonly [string, string];
  verse: readonly string[];
  /** Its paragraphs, each sentence by itself. */
  text: readonly (readonly string[])[];
  /** The best sentence, and what was written beside it in red. */
  best: string;
  remark: string;
  couplet: readonly [string, string];
  last: string;
  /** The seal under it. */
  seal: string;
  /** 繡像: the run's best moment as a woodcut, and what it shows. */
  plate?: { picture: Blob; title: string };
}

/** What ends something: it is told in one breath with what it ends. */
const ENDS: ReadonlySet<MomentId> = new Set(["slain", "beaten", "joined", "avenged", "bitten"]);

/** So many deeds are told of, and of one kind the later ones are the greater. */
const TOLD = 8;
const AGAIN = 14;

const weightOf = ({ id }: Deed): number => MOMENTS[id].weight;

/** What is told of a run, in its order. */
export function toldOf(deeds: readonly Deed[], most = TOLD): Deed[] {
  const after = new Map<MomentId, number>();
  const weight = new Map<Deed, number>();
  for (const deed of deeds.toReversed()) {
    if (!TELLINGS[deed.id]) continue;
    const later = after.get(deed.id) ?? 0;
    after.set(deed.id, later + 1);
    // (Nothing is told twice in the same words.)
    if (later >= TELLINGS[deed.id]!.length) continue;
    // (Of the great blows only the last, which was the greatest.)
    if (deed.id === "feat" && later > 0) continue;
    weight.set(deed, MOMENTS[deed.id].weight - AGAIN * later);
  }
  const best = new Set(
    [...weight]
      .toSorted(([, a], [, b]) => b - a)
      .slice(0, most)
      .map(([deed]) => deed),
  );
  return deeds.filter((deed) => best.has(deed));
}

/** Whom a deed was done to: a boss of the hero's own name is not him, and his own old banner is his own. */
function nameOf({ id, who }: Deed, hero: string): string {
  if (who !== hero) return who;
  return id === "legacy" ? "自己" : falseName(hero);
}

function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  return list
    .map((one) => ({ one, at: rng() }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ one }) => one);
}

/** 回目: two halves of one length, the second by the best that was done; none of `used` if it can be helped. */
export function titleOf(
  run: NovelRun,
  used: ReadonlySet<string>,
  rng: () => number,
): readonly [string, string] {
  const hero = HEROES[run.hero].name;
  const place = STAGES[run.stage].name;
  const firsts = run.way ? WAY_WORDS[run.way].firsts : FIRST_HALVES;
  const own = shuffled(firsts, rng).map((half) => half(hero, place));
  const bare = shuffled(BARE_HALVES, rng).map((half) => half(hero));
  const seconds = run.deeds
    .filter(({ id }) => SECOND_HALVES[id])
    .toReversed()
    .toSorted((a, b) => weightOf(b) - weightOf(a))
    .flatMap((deed) => shuffled(SECOND_HALVES[deed.id]!, rng).map((half) => half(nameOf(deed, hero), hero)));
  const plain = PLAIN_HALVES[run.ending];
  const pairs = [own, bare]
    .flatMap((halves) => seconds.flatMap((second) => halves.map((first) => [first, second] as const)))
    .concat([...own, ...bare].flatMap((first) => plain.map((second) => [first, second] as const)))
    .filter(([first, second]) => first.length === second.length);
  return pairs.find((pair) => !used.has(pair.join(""))) ?? pairs[0];
}

interface Told {
  text: string;
  weight: number;
}

/** What was done, a sentence for each deed, and how much each of them weighs. */
function tellDeeds(deeds: readonly Deed[], hero: string, walks: boolean, rng: () => number): Told[] {
  const one = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length];
  // 卻說: no two sentences of one kind are made alike (see `toldOf`).
  const links = shuffled(walks ? ROAD_LINKS : ROOM_LINKS, rng);
  const turns = new Map<MomentId, number>();
  return deeds.map((deed, k) => {
    const says = TELLINGS[deed.id]!;
    const turn = turns.get(deed.id) ?? Math.floor(rng() * says.length);
    turns.set(deed.id, turn + 1);
    const who = nameOf(deed, hero);
    const text = says[turn % says.length](who, hero);
    const weight = MOMENTS[deed.id].weight;
    if (k % 2 === 0 || UNJOINED.test(text)) return { text, weight };
    const named = [hero, who].some((name) => name && text.startsWith(name));
    return { text: (named ? one(NAMED_LINKS) : (links.pop() ?? "")) + text, weight };
  });
}

/** A hero's story: the same thing is done many times in it, and told of once. */
function tellTale({ hero: id, deeds, ending }: NovelRun, hero: string): Told[] {
  const { scene, deed, won } = TALE_WORDS[id];
  const times = deeds.filter((one) => one.id === "page").length;
  const told = [{ text: scene(hero), weight: 0 }];
  if (times > 0) told.push({ text: deed(hero, times === 2 ? "兩" : inWords(times)), weight: 1 });
  if (ending === "won") told.push({ text: won(hero), weight: 2 });
  return told;
}

/** The storyteller writes a run down as the `n`th 回. */
export function tellRun(
  run: NovelRun,
  n: number,
  used: ReadonlySet<string>,
  rng: () => number,
): Omit<Chapter, "id" | "plate" | "seal"> {
  const one = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length];
  const { way, ending, stage } = run;
  const hero = HEROES[run.hero].name;
  const words = way && WAY_WORDS[way];
  const walks = !way || way === "march";

  const tale = way === "tale";
  const deeds = tale ? [] : toldOf(run.deeds);
  const told = tale ? tellTale(run, hero) : tellDeeds(deeds, hero, walks, rng);

  const { weapon, soldiers, best } = run;
  const arms: string[] = [];
  if (way === "sand") {
    if (soldiers.length > 0) arms.push(tableLine(soldiers));
  } else if (way !== "throne" && !tale && weapon) arms.push(armsLine(hero, run.school, weapon, soldiers));
  let half = tale ? 1 : Math.ceil(told.length / 2);
  while (half < deeds.length && ENDS.has(deeds[half].id)) half++;
  const lines = told.map(({ text }) => text);
  const start = [OPENINGS[way ?? stage], words?.enters?.(hero) ?? ENTRANCES[run.hero]];
  if (run.endless) start.push(ENDLESS_LINE);
  start.push(...arms);
  const spent = [hero, clockInWords(run.seconds), inWords(run.kills)] as const;
  const end = [(words?.closings[ending] ?? one(CLOSINGS[ending]))(...spent)];
  if (arms.length > 0 && best)
    end.push(levelLine(inWords(run.level)), meritLine(best.name, shareInWords(best.share)));
  return {
    n,
    title: titleOf(run, used, rng),
    verse: VERSES[way ?? stage],
    text: [start, lines.slice(0, half), lines.slice(half), end].filter((p) => p.length > 0),
    best: told.toSorted((a, b) => b.weight - a.weight)[0]?.text ?? "",
    remark: one(REMARKS),
    couplet: words?.couplets?.[ending] ?? one(COUPLETS[ending]),
    last: (words?.wonder ?? one(WONDERS[ending])(hero)) + NEXT_TIME,
  };
}

/** The whole of it as plain text. */
export function chapterText(book: string, chapter: Omit<Chapter, "id" | "plate" | "seal">): string {
  const { n, title, verse, text, couplet, last } = chapter;
  return [
    `《${book}》${chapterName(n)}`,
    title.join("　"),
    "",
    `詩曰：${verse[0]}，${verse[1]}。${verse[2]}，${verse[3]}。`,
    "",
    ...text.map((paragraph) => `　　${paragraph.join("")}`),
    "",
    `正是：${couplet[0]}，${couplet[1]}。`,
    last,
  ].join("\n");
}

/** 殘旗演義: a volume of it, on this device only. */
export class NovelShelf extends Shelf<Chapter> {
  constructor(chest: Chest<Chapter> = database("lastBanner.novel", "chapters")) {
    super(chest, VOLUME);
  }

  /** Have the next one written and put away. */
  async add(write: (n: number, used: ReadonlySet<string>) => Chapter): Promise<Chapter> {
    const told = await this.list();
    const chapter = write((told[0]?.n ?? 0) + 1, new Set(told.map(({ title }) => title.join(""))));
    await this.keep(chapter);
    return chapter;
  }
}
