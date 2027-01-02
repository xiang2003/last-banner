import { earned, PARTS, type Part } from "../content/heraldry";
import { FACTIONS, FACTION_IDS, SOLDIERS, type FactionId, type SoldierId } from "../content/army";
import {
  ARMORY_IDS,
  MERIT,
  UNLOCKS,
  UNLOCK_IDS,
  armoryDef,
  boostsFor,
  openedFactions,
  openedSoldiers,
  openedWeapons,
  unlockDef,
  type ArmoryId,
  type RunBoosts,
  type UnlockId,
} from "../content/armory";
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, type Achievement } from "../content/achievements";
import { DOLL_IDS, dollDef, TIERS, type DollId } from "../content/claw";
import { DAILY_MERIT } from "../content/daily";
import { CORRUPTION } from "../content/endless";
import { ENEMY_IDS, type EnemyId } from "../content/enemies";
import { EVOLUTIONS, formsOf, type FormId } from "../content/evolutions";
import { otherAffixes, rollAffixes, type Affix } from "../content/affixes";
import type { FallenBanner } from "../content/legacy";
import { spoilsOf } from "../content/rivals";
import {
  FORGE,
  gearDef,
  pieceCost,
  rollQuality,
  salvageOf,
  type Cost,
  type GearId,
  type GearSlot,
  type WornGear,
} from "../content/gear";
import { DEFAULT_HERO, HERO_IDS, heroDef, type HeroId } from "../content/heroes";
import { MAX_RANK, RANKS, RANK_MERIT } from "../content/ranks";
import { FATE_WAYS } from "../content/fates";
import { SONG_IDS, type SongId } from "../content/music";
import { RIFT_IDS, type RiftId } from "../content/rifts";
import { COLOSSUS_IDS } from "../content/colossi";
import { GENERAL_IDS, type GeneralId } from "../content/generals";
import { MOUNT_IDS, type MountId } from "../content/mounts";
import { STABLE } from "../content/stable";
import { OMEN_IDS, type OmenId } from "../content/omens";
import { SECRETS, SECRET_IDS, SECRET_MERIT, type SecretId } from "../content/secrets";
import { SCHOOL_IDS, SCHOOLS, schoolsOf, type SchoolId } from "../content/schools";
import { DEFAULT_STAGE, LAST_STAGE, STAGE_IDS, stageDef, type StageId } from "../content/stages";
import { ARENA, VOW_IDS, type VowId } from "../content/arena";
import { TALES } from "../content/tales";
import { DEN, type Prize, type TableId } from "../content/den";
import { RAID_NAME, type RaidCard } from "../content/raid";
import { SAND, SAND_NAME, type SandCard } from "../content/sand";
import { THRONE } from "../content/throne";
import { MARCH } from "../content/march";
import { LESSON_IDS, type LessonId } from "../content/tutorial";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import type { RunReport } from "../game/Session";
import type { RiftRecord } from "../game/rift/Rift";
import type { TowerRecord } from "../game/tower/Tower";
import { bookBanner, readBanners, type FallenBanners } from "./fallenBanners";
import { bookRival, newRivals, readRivals, type RivalNews, type Rivals } from "./rivals";
import {
  keepPiece,
  lootOf,
  newForge,
  openFactions,
  pieceOf,
  readForge,
  storedPieces,
  wornPieces,
  type Forge,
  type GearPiece,
  type Loot,
} from "./forge";
import { newStable, readStable, steedOf, type Stable } from "./stable";
import { newFestivals, readFestivals, type Festivals } from "./festivals";
import { GIFT, type FestivalId } from "../content/festivals";
import { giftWaits, type Feast } from "../game/camp/growth";
import type { Rng } from "../util/rng";
import { fillBoard, newBoard, readBoard, type Board } from "./board";
import { bookArena, newArena, readArena, type ArenaBook, type ArenaOutcome } from "./arena";
import {
  against,
  bookLetter,
  LETTER_MERIT,
  newLetters,
  readLetters,
  type Letter,
  type LetterBook,
} from "./letter";
import { bookTale, newTales, outdoes, readTales, type TaleBook, type TaleOutcome } from "./tales";
import { dayKey } from "../content/daily";
import {
  bookRaid,
  campFound,
  layCard,
  newRaid,
  nightsOpen,
  readRaid,
  type RaidBook,
  type RaidOutcome,
} from "./raid";
import { bookSand, drawLands, gradesOpen, newSand, readSand, type SandBook, type SandOutcome } from "./sand";
import { bookThrone, newThrone, readThrone, type ThroneBook, type ThroneOutcome } from "./throne";
import { bookMarch, newMarches, readMarches, type MarchBook, type MarchOutcome } from "./march";
import { bookPloys, newPloys, readPloys, type PloyBook } from "./ploys";
import { bookStake, bookWin, newDen, readDen, unpack, type DenBook, type Luck, type Payout } from "./den";
import { bannerFor, newHeraldry, readHeraldry, type Heraldry } from "./heraldry";
import {
  SWAP_MERIT,
  bountyOf,
  drawPoster,
  isMet,
  type Bounty,
  type BountyCamp,
  type Tier,
} from "../content/bounties";

export const SAVE_VERSION = 1;
const KEY = "lastBanner.save";
/** Export codes start with this, so a pasted settings string or random text is refused. */
const CODE_PREFIX = "LB1.";

export interface Records {
  runs: number;
  wins: number;
  bestSeconds: number;
  bestKills: number;
  bestLevel: number;
  totalKills: number;
  meritEarned: number;
}

/** An endless run's best, for one hero on one stage at one banner rank. */
export interface EndlessBest {
  seconds: number;
  kills: number;
}

/** The key of a hero × stage endless record; one fought under banners names their rank as well. */
export type EndlessKey = `${HeroId}/${StageId}` | `${HeroId}/${StageId}/${number}`;

export function endlessKey(hero: HeroId, stage: StageId, rank = 0): EndlessKey {
  return rank > 0 ? `${hero}/${stage}/${rank}` : `${hero}/${stage}`;
}

/** Everything kept between visits. Plain JSON: it is stored and exported as is. */
export interface SaveData {
  version: number;
  merit: number;
  /** The hero picked last time (the hero select screen starts on it). */
  hero: HeroId;
  /** The stage picked last time (the stage select screen starts on it). */
  stage: StageId;
  /** Whether endless mode was picked last time (only kept for a stage that is won). */
  endless: boolean;
  /** The way to play picked last beside the battlefields and 遠征 ("": none of them; see ui/modes.ts). */
  mode: string;
  /** Stages won at least once (winning one opens the next). */
  cleared: StageId[];
  armory: Partial<Record<ArmoryId, number>>;
  unlocked: UnlockId[];
  /** Records of normal runs (endless runs count in runs and totals only). */
  records: Records;
  /** Endless mode: the longest run, and the most kills, per hero × stage × banner rank. */
  endlessBest: Partial<Record<EndlessKey, EndlessBest>>;
  /** What the player has met: enemies fought, soldiers recruited, weapon forms evolved. */
  codex: { enemies: EnemyId[]; soldiers: SoldierId[]; forms: FormId[] };
  /** Battlefield secrets found at least once. */
  secrets: SecretId[];
  /** Omens (天降異象) lived through at least once. */
  omens: OmenId[];
  /** Whose giants the army has become (萬軍化身). */
  colossi: FactionId[];
  /** The giants ridden (坐騎). */
  mounts: MountId[];
  /** 降將 who have served. */
  generals: GeneralId[];
  /** 異界裂縫: the best visit to each world. */
  rifts: Partial<Record<RiftId, RiftBest>>;
  /** 奇遇 on a march: what was done about them ("scene/choice"). */
  fates: string[];
  /** 曲譜: the songs that have been heard, and the one the camp plays instead of its own. */
  songs: string[];
  tune: string | null;
  /** First-run hints learned (or skipped); the tutorial shows the others. */
  lessons: LessonId[];
  /** Heroes that have won a run. */
  heroWins: HeroId[];
  /** 流派: the way a hero goes instead of their own, and the schools that have won a run. */
  schools: Partial<Record<HeroId, SchoolId>>;
  schoolWins: SchoolId[];
  /** The highest banner rank won on each stage. */
  ranks: Partial<Record<StageId, number>>;
  /** The rank picked last time (0: none). */
  rank: number;
  /** The version up to which 更新日誌 keeps quiet, as the player asked ("": it opens by itself). */
  news: string;
  /** Achievements reached. */
  achievements: string[];
  daily: DailyRecord;
  /** 通天塔: the most floors cleared in one run, per hero, and the hero who holds the best. */
  tower: { best: Partial<Record<HeroId, number>>; holder: HeroId | null };
  /** 殘旗遺志: the banner left on each battlefield where an army fell. */
  legacies: FallenBanners;
  /** 宿敵: whoever struck a hero down and waits there, and how many of them have been beaten. */
  rivals: Rivals;
  /** 營地工匠: his level, the materials, and the equipment. */
  forge: Forge;
  /** 馴獸師, the giants he has tamed, and the one that goes along. */
  stable: Stable;
  /** 時節: the festivals kept, the gifts taken, and the dress the camp keeps. */
  festivals: Festivals;
  /** 懸賞榜: the posters up there, and how many were fulfilled. */
  board: Board;
  /** 三十六計: how often each was met and seen through, and the bags opened. */
  ploys: PloyBook;
  /** 遠征: how many set out, and how far they came. */
  march: MarchBook;
  /** 鏡中擂台: how far each hero came, the vows, and who holds the ring. */
  arena: ArenaBook;
  /** 換你當魔王: what was picked last, and whom one has brought down. */
  throne: ThroneBook;
  sand: SandBook;
  raid: RaidBook;
  /** 英雄外傳: how well every hero's story was brought to its end. */
  tales: TaleBook;
  /** 戰書 that were beaten. */
  letters: LetterBook;
  /** 旗幟工坊: the banners sewn there. */
  heraldry: Heraldry;
  /** 賭坊: its tables, the chest, and how the luck has been. */
  den: DenBook;
}

/** The most stars and the highest count in one of 異界裂縫's worlds. */
export interface RiftBest {
  stars: number;
  score: number;
}

/** The daily challenge: today's best attempt (for `date`), and the tally over all days. */
export interface DailyRecord {
  date: string;
  seconds: number;
  kills: number;
  won: boolean;
  /** Days with at least one finished attempt, and days won. */
  days: number;
  wins: number;
}

export const ALL_FORMS: readonly FormId[] = (Object.keys(EVOLUTIONS) as WeaponId[]).flatMap(formsOf);
const SOLDIER_IDS = Object.keys(SOLDIERS) as SoldierId[];

export function emptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    merit: 0,
    hero: DEFAULT_HERO,
    stage: DEFAULT_STAGE,
    endless: false,
    mode: "",
    cleared: [],
    armory: {},
    unlocked: [],
    records: { runs: 0, wins: 0, bestSeconds: 0, bestKills: 0, bestLevel: 0, totalKills: 0, meritEarned: 0 },
    endlessBest: {},
    codex: { enemies: [], soldiers: [], forms: [] },
    secrets: [],
    omens: [],
    colossi: [],
    mounts: [],
    generals: [],
    rifts: {},
    fates: [],
    songs: [],
    tune: null,
    lessons: [],
    heroWins: [],
    schools: {},
    schoolWins: [],
    ranks: {},
    rank: 0,
    news: "",
    achievements: [],
    daily: { date: "", seconds: 0, kills: 0, won: false, days: 0, wins: 0 },
    tower: { best: {}, holder: null },
    legacies: {},
    rivals: newRivals(),
    forge: newForge(),
    stable: newStable(),
    festivals: newFestivals(),
    board: newBoard(),
    ploys: newPloys(),
    march: newMarches(),
    arena: newArena(),
    throne: newThrone(),
    sand: newSand(),
    raid: newRaid(),
    tales: newTales(),
    letters: newLetters(),
    heraldry: newHeraldry(),
    den: newDen(),
  };
}

/**
 * Upgrades a save written by an older version, one step at a time: `MIGRATIONS[n]` turns version
 * n into n + 1. Empty while there is only version 1.
 */
const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {};

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

function known<T extends string>(v: unknown, ids: readonly T[]): T[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is T => ids.includes(x as T)))];
}

/**
 * Reads any stored value into a valid save: migrates old versions, and drops whatever is missing,
 * malformed or unknown (an id from content that was renamed), so a bad entry never breaks the game.
 * Returns null for a save from a newer version, which must not be overwritten.
 */
export function readSave(raw: unknown): SaveData | null {
  const save = emptySave();
  if (typeof raw !== "object" || raw === null) return save;
  let data = raw as Record<string, unknown>;
  let version = count(data.version) || 1;
  if (version > SAVE_VERSION) return null;
  while (version < SAVE_VERSION) data = MIGRATIONS[version++](data);

  save.merit = count(data.merit);
  if (HERO_IDS.includes(data.hero as HeroId)) save.hero = data.hero as HeroId;
  const armory = (typeof data.armory === "object" && data.armory) as Record<string, unknown> | false;
  if (armory) {
    for (const id of ARMORY_IDS) {
      const level = Math.min(count(armory[id]), armoryDef(id).costs.length);
      if (level > 0) save.armory[id] = level;
    }
  }
  save.unlocked = known(data.unlocked, UNLOCK_IDS);
  // (1.41.0 sold a hero who was not there yet: the merit comes back.)
  for (const id of known(data.unlocked, Object.keys(UNLOCKS) as UnlockId[]))
    if (!UNLOCK_IDS.includes(id)) save.merit += unlockDef(id).cost;
  if (STAGE_IDS.includes(data.stage as StageId)) save.stage = data.stage as StageId;
  const records = (typeof data.records === "object" && data.records) as Record<string, unknown> | false;
  if (records)
    for (const key of Object.keys(save.records) as (keyof Records)[]) save.records[key] = count(records[key]);
  const climbed = (typeof data.tower === "object" && data.tower) as Record<string, unknown> | false;
  const floors = climbed && ((typeof climbed.best === "object" && climbed.best) as Record<string, unknown>);
  if (floors) {
    let most = 0;
    for (const hero of HERO_IDS) {
      const n = count(floors[hero]);
      if (n > 0) save.tower.best[hero] = n;
      // Of several with the same best, the one the save names; else the first.
      if (n > most || (n > 0 && n === most && climbed.holder === hero)) save.tower.holder = hero;
      most = Math.max(most, n);
    }
  }
  const best = (typeof data.endlessBest === "object" && data.endlessBest) as Record<string, unknown> | false;
  if (best) {
    for (const hero of HERO_IDS) {
      for (const stage of STAGE_IDS) {
        for (let rank = 0; rank <= MAX_RANK; rank++) {
          const key = endlessKey(hero, stage, rank);
          const entry = (typeof best[key] === "object" && best[key]) as Record<string, unknown> | false;
          if (entry && count(entry.seconds) > 0) {
            save.endlessBest[key] = { seconds: count(entry.seconds), kills: count(entry.kills) };
          }
        }
      }
    }
  }
  const codex = (typeof data.codex === "object" && data.codex) as Record<string, unknown> | false;
  if (codex) {
    save.codex.enemies = known(codex.enemies, ENEMY_IDS);
    save.codex.soldiers = known(codex.soldiers, SOLDIER_IDS);
    save.codex.forms = known(codex.forms, ALL_FORMS);
  }
  save.secrets = known(data.secrets, SECRET_IDS);
  save.omens = known(data.omens, OMEN_IDS);
  save.colossi = known(data.colossi, COLOSSUS_IDS);
  save.mounts = known(data.mounts, MOUNT_IDS);
  save.generals = known(data.generals, GENERAL_IDS);
  save.fates = known(data.fates, FATE_WAYS);
  const rifts = (typeof data.rifts === "object" && data.rifts) as Record<string, unknown> | false;
  for (const id of rifts ? RIFT_IDS : []) {
    const visit = (rifts as Record<string, Partial<RiftBest> | undefined>)[id];
    if (visit && typeof visit === "object")
      save.rifts[id] = { stars: Math.min(count(visit.stars), 3), score: count(visit.score) };
  }
  // Saves from before there was a tutorial: whoever has fought a run knows how to play.
  save.lessons =
    "lessons" in data ? known(data.lessons, LESSON_IDS) : save.records.runs > 0 ? [...LESSON_IDS] : [];
  save.heroWins = known(data.heroWins, HERO_IDS);
  save.schoolWins = known(data.schoolWins, SCHOOL_IDS);
  for (const id of known(Object.values(data.schools ?? {}), SCHOOL_IDS)) save.schools[SCHOOLS[id].hero] = id;
  save.achievements = known(data.achievements, ACHIEVEMENT_IDS);
  const ranks = (typeof data.ranks === "object" && data.ranks) as Record<string, unknown> | false;
  if (ranks) {
    for (const id of STAGE_IDS) {
      const rank = Math.min(count(ranks[id]), MAX_RANK);
      if (rank > 0) save.ranks[id] = rank;
    }
  }
  save.rank = Math.min(count(data.rank), MAX_RANK);
  if (typeof data.news === "string") save.news = data.news.slice(0, 16);
  save.legacies = readBanners(data.legacies);
  save.rivals = readRivals(data.rivals);
  save.stable = readStable(data.stable);
  save.festivals = readFestivals(data.festivals);
  save.board = readBoard(data.board);
  save.ploys = readPloys(data.ploys);
  save.march = readMarches(data.march);
  save.arena = readArena(data.arena);
  save.throne = readThrone(data.throne);
  save.sand = readSand(data.sand);
  save.raid = readRaid(data.raid);
  save.tales = readTales(data.tales);
  save.letters = readLetters(data.letters);
  save.heraldry = readHeraldry(data.heraldry);
  save.den = readDen(data.den);
  if (typeof data.mode === "string") save.mode = data.mode;
  const daily = (typeof data.daily === "object" && data.daily) as Record<string, unknown> | false;
  if (daily) {
    save.daily = {
      date: typeof daily.date === "string" && /^\d{4}-\d\d-\d\d$/.test(daily.date) ? daily.date : "",
      seconds: count(daily.seconds),
      kills: count(daily.kills),
      won: daily.won === true,
      days: count(daily.days),
      wins: count(daily.wins),
    };
  }
  // Saves from before there were stages: their wins were all on the graveyard.
  save.cleared =
    "cleared" in data ? known(data.cleared, STAGE_IDS) : save.records.wins > 0 ? ["graveyard"] : [];
  // Before there was a songbook, the camp and the battlefields had their songs: whoever won there knows them.
  save.songs =
    "songs" in data
      ? known(data.songs, SONG_IDS)
      : save.records.runs > 0
        ? known(["camp", ...save.cleared], SONG_IDS)
        : [];
  save.tune = save.songs.find((id) => id === data.tune) ?? null;
  if (!stageOpenIn(save, save.stage)) save.stage = DEFAULT_STAGE;
  save.endless = data.endless === true && save.cleared.includes(save.stage);
  if (save.cleared.length < MARCH.opensAfter) save.march.picked = false;
  if (save.cleared.length < ARENA.opensAfter && save.mode === "arena") save.mode = "";
  if (save.cleared.length < THRONE.opensAfter && save.mode === "throne") save.mode = "";
  if (save.cleared.length < SAND.opensAfter && save.mode === "sand") save.mode = "";
  if (!campFound(save) && save.mode === "raid") save.mode = "";
  // (One sits only on the thrones one has emptied.)
  if (save.throne.land && !save.cleared.includes(save.throne.land)) save.throne.land = null;
  // (Only now is it known whose soldiers a line can be about.)
  save.forge = readForge(data.forge, save.cleared);
  return save;
}

/** Whether a save may fight on stage `id` (it needs no earlier stage, or has won them all). */
function stageOpenIn(save: SaveData, id: StageId): boolean {
  return (stageDef(id).after ?? []).every((before) => save.cleared.includes(before));
}

/** One line of the merit a run earned, for the end screen. */
export interface MeritLine {
  label: string;
  amount: number;
}

/**
 * The merit a run earns, line by line. `firstWin`: no earlier run beat the stage (or came to the end of a
 * march, or won the ring). A tougher stage adds a bonus line on top, and so do a march, wherever it ended,
 * every vow taken into the ring, curses, banners and gear: each a share of what the run itself was worth.
 * (They add up; multiplied with one another they came to twenty times that.)
 */
export function meritFor(report: RunReport, firstWin: boolean): MeritLine[] {
  const lines: MeritLine[] = [
    { label: "存活", amount: Math.floor((report.seconds / 60) * MERIT.perMinute) },
    { label: "擊殺", amount: Math.floor(report.kills / MERIT.killsPerMerit) },
    { label: "精英", amount: report.elites * MERIT.elite },
    { label: "首領", amount: report.bosses * MERIT.boss },
  ];
  if (report.won) lines.push({ label: "通關", amount: MERIT.victory });
  if (report.won && firstWin) lines.push({ label: "首次通關", amount: MERIT.firstVictory });
  const base = lines.reduce((total, l) => total + l.amount, 0);
  const more = (label: string, share: number) => {
    if (share > 0) lines.push({ label, amount: Math.floor(base * share) });
  };
  const { arena, curses, rank, march, spoils } = report;
  more(`腐化 ×${curses}`, CORRUPTION.merit * curses);
  if (rank > 0) more(`戰旗${RANKS[rank - 1].name}`, RANK_MERIT * rank);
  if (arena) more(`自縛 ×${arena.vows.length}`, ARENA.vowMerit * arena.vows.length);
  const mul = march ? MARCH.merit : arena ? 1 : stageDef(report.stage).meritMul;
  more(march ? "遠征加成" : "戰場加成", mul - 1);
  more("裝備詞墜", spoils ?? 0);
  return lines.filter((l) => l.amount > 0);
}

/** The ways to fight a stage again once it is won. */
export interface StageMode {
  endless: boolean;
  /** The banner rank (0: none). */
  rank: number;
}

/** What `recordRun` reports back to the end screen. */
export interface RunOutcome {
  lines: MeritLine[];
  merit: number;
  /** Names of the records this run broke. */
  records: string[];
  /** Codex entries seen for the first time. */
  discovered: number;
  /** An endless run: how it went next to the best before it (null on the first one). */
  endless: { seconds: number; kills: number; best: EndlessBest | null } | null;
  /** A run that went into 通天塔: how far, and the best of any hero before it. */
  tower?: TowerRecord & { best: number };
  /** The worlds behind 異界裂縫 it has been to, each with the highest count before (0: a first visit). */
  rifts: (RiftRecord & { best: number })[];
  /** 殘旗遺志: the banner this run left on its battlefield, if it did. */
  legacy: FallenBanner | null;
  /** 宿敵: whom it beat, and who has made a name for himself by it. */
  rival: RivalNews;
  /** What it brought back for the craftsman. */
  loot: Loot;
  /** It is the first 天鐵 ever: the player should hear what it is for. */
  firstIron: boolean;
  /** A march: how far it came, next to the best before it. */
  march?: MarchOutcome;
  /** 鏡中擂台: the rounds it won, and against whom the last one was. */
  arena?: ArenaOutcome;
  /** 換你當魔王: how the night went (the rest of this is then as good as empty: it is no run of the hero's). */
  throne?: ThroneOutcome;
  /** …or one at the table of 沙盤推演. */
  sand?: SandOutcome;
  raid?: RaidOutcome;
  /** 英雄外傳: how the story went (nor is this one a run like the others). */
  tale?: TaleOutcome;
  /** 懸賞 it fulfilled (paid already, and other posters hang in their places). */
  bounties: Bounty[];
  /** Names of the stages this run's win opened. */
  opened: string[];
  /** 流派 the hero has learnt by this run's win. */
  learnt: SchoolId[];
  /** Names of the factions and lone soldiers this run's win brought into the recruit pool. */
  joined: string[];
  /** Names of the weapons it brought into the drafts. */
  weapons: string[];
  /** Names of the secrets this run found for the first time. */
  secrets: string[];
  /** Names of the achievements this run reached. */
  achievements: string[];
  /** The rank this run opened on its stage ("二階"), if any. */
  rankOpened: string | null;
  /** The last battlefield fell for the first time: show the ending before the results. */
  ending: boolean;
  /** 旗幟工坊: what it has earned to sew with, and the banner it was fought under (null: none sewn). */
  sewing?: Part[];
  banner?: string | null;
}

/** The part of `localStorage` used here, so tests can pass a plain object. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The player's progress: merit, armory levels, unlocks, records and codex, saved to storage after
 * every change. Storage that cannot be read or written leaves the game playable for this visit.
 */
export class Progress {
  data: SaveData;
  /**
   * True when storage holds a save from a newer version: nothing is written over it until the
   * player imports a code or resets on purpose.
   */
  readOnly: boolean;

  constructor(private readonly store: Store | undefined) {
    let loaded: SaveData | null = emptySave();
    try {
      const raw = store?.getItem(KEY);
      if (raw) loaded = readSave(JSON.parse(raw));
    } catch {
      // Unreadable storage or bad JSON: start fresh.
    }
    this.readOnly = loaded === null;
    this.data = loaded ?? emptySave();
    fillBoard(this.data.board, this.bountyCamp, Math.random);
  }

  get unlocked(): ReadonlySet<UnlockId> {
    return new Set(this.data.unlocked);
  }

  /** Whether hero `id` can lead a run (it needs no unlock, or it has been bought). */
  heroOpen(id: HeroId): boolean {
    const unlock = heroDef(id).unlock;
    return !unlock || this.unlocked.has(unlock);
  }

  /** Remember the hero picked for the next visit. */
  pickHero(id: HeroId): void {
    if (!this.heroOpen(id) || this.data.hero === id) return;
    this.data.hero = id;
    this.save();
  }

  /** 流派: whether the hero has learnt this one. The first opens with a win of theirs, the next with one of the first's. */
  schoolOpen(id: SchoolId): boolean {
    const { hero } = SCHOOLS[id];
    const all = schoolsOf(hero);
    const before = all[all.indexOf(id) - 1];
    return before ? this.data.schoolWins.includes(before) : this.data.heroWins.includes(hero);
  }

  /** The way this hero goes (undefined: their own). */
  schoolOf(hero: HeroId): SchoolId | undefined {
    const id = this.data.schools[hero];
    return id && this.schoolOpen(id) ? id : undefined;
  }

  /** The hero goes this way from now on (null: their own). */
  pickSchool(hero: HeroId, id: SchoolId | null): void {
    if (id && (SCHOOLS[id].hero !== hero || !this.schoolOpen(id))) return;
    if (id) this.data.schools[hero] = id;
    else delete this.data.schools[hero];
    this.save();
  }

  /** Whether stage `id` can be fought (it needs no earlier stage, or that one has been won). */
  stageOpen(id: StageId): boolean {
    return stageOpenIn(this.data, id);
  }

  /** Whether the last battlefield has been won: the camp's codex can play the ending again. */
  get endingSeen(): boolean {
    return this.data.cleared.includes(LAST_STAGE);
  }

  /** Remember the stage picked for the next visit. */
  pickStage(id: StageId): void {
    const { data } = this;
    if (!this.stageOpen(id) || (data.stage === id && this.modePicked === null)) return;
    data.stage = id;
    data.march.picked = false;
    data.mode = "";
    this.save();
  }

  /** Whether 遠征 can set out: some battlefields have to be won first. */
  get marchOpen(): boolean {
    return this.data.cleared.length >= MARCH.opensAfter;
  }

  /** The battlefields a march can lead over. */
  get marchLands(): StageId[] {
    return STAGE_IDS.filter((id) => this.stageOpen(id));
  }

  /** Whether 鏡中擂台 lets anybody in: some battlefields have to be won first. */
  get arenaOpen(): boolean {
    return this.data.cleared.length >= ARENA.opensAfter;
  }

  /** A hero's story is told once they have won a run. */
  taleOpen(id: HeroId): boolean {
    return this.data.heroWins.includes(id);
  }

  /** Whether there is a throne to sit down on: some battlefield has to be won first. */
  get throneOpen(): boolean {
    return this.data.cleared.length >= THRONE.opensAfter;
  }

  /** The land whose throne is picked: the one of last time, or else the one won last. */
  get throneLand(): StageId {
    const { throne, cleared } = this.data;
    return throne.land ?? cleared.at(-1) ?? DEFAULT_STAGE;
  }

  /** 換你當魔王: whom to wait for next, and where. */
  pickNight({ grade, land }: { grade?: number; land?: StageId }): void {
    const { throne } = this.data;
    if (grade !== undefined) throne.grade = grade;
    if (land !== undefined) throne.land = land;
    this.save();
  }

  /** Whether the table of 沙盤推演 is set up: whose people would stand on it otherwise? */
  get sandOpen(): boolean {
    return this.data.cleared.length >= SAND.opensAfter;
  }

  /** …how hard it is to be next. */
  pickTable(grade: number): void {
    const { sand } = this.data;
    sand.grade = Math.min(grade, gradesOpen(sand) - 1);
    this.save();
  }

  /** A table as it is set up next: the grade picked, and the people of three lands. */
  nextTable(rng: Rng = Math.random): SandCard {
    return { grade: this.data.sand.grade, lands: drawLands(this.data.cleared, rng) };
  }

  get raidOpen(): boolean {
    return campFound(this.data);
  }

  /** 夜襲營地: how hard the night is to be. */
  pickRaid(grade: number): void {
    const { raid } = this.data;
    raid.grade = Math.min(grade, nightsOpen(raid) - 1);
    this.save();
  }

  /** The next night: the grade picked, the people of three lands, and the camp as it stands by now. */
  nextRaid(hero: HeroId, rng: Rng = Math.random): RaidCard {
    return layCard(this.data, hero, rng);
  }

  /** 自縛: take vow `id` upon the next run in the ring, or lay it down. */
  vow(id: VowId): void {
    const { arena } = this.data;
    const taken = arena.vows.includes(id);
    arena.vows = VOW_IDS.filter((v) => (v === id ? !taken : arena.vows.includes(v)));
    this.save();
  }

  /** The way to play that was picked last (see ui/modes.ts), or null if it was a battlefield. */
  get modePicked(): string | null {
    const { march, mode } = this.data;
    return march.picked ? "march" : mode || null;
  }

  /** Remember that it was this way to play that was picked last. */
  pickMode(id: string): void {
    const { data } = this;
    if (this.modePicked === id) return;
    data.march.picked = id === "march";
    data.mode = data.march.picked ? "" : id;
    this.save();
  }

  /** Whether stage `id` has endless mode open (it opens by winning the stage). */
  endlessOpen(id: StageId): boolean {
    return this.data.cleared.includes(id);
  }

  /** Remember whether endless mode is picked. */
  pickEndless(on: boolean): void {
    if (this.data.endless === on) return;
    this.data.endless = on;
    this.save();
  }

  /** The first-run hints learned so far. */
  get learned(): readonly LessonId[] {
    return this.data.lessons;
  }

  /** Remember first-run hints as learned. */
  learn(ids: readonly LessonId[]): void {
    const fresh = ids.filter((id) => !this.data.lessons.includes(id));
    if (fresh.length === 0) return;
    this.data.lessons.push(...fresh);
    this.save();
  }

  /** Show the first-run hints again. */
  replayLessons(): void {
    this.data.lessons = [];
    this.save();
  }

  /** The highest rank open on stage `id`: winning the stage opens the first, winning a rank the next. */
  rankOpen(id: StageId): number {
    if (!this.data.cleared.includes(id)) return 0;
    return Math.min((this.data.ranks[id] ?? 0) + 1, MAX_RANK);
  }

  /** What the camp has opened, as far as 懸賞 may ask for it. */
  private get bountyCamp(): BountyCamp {
    const { cleared, tower, legacies, rivals } = this.data;
    const joined = openedFactions(cleared);
    return {
      heroes: HERO_IDS.filter((id) => this.heroOpen(id)),
      stages: STAGE_IDS.filter((id) => this.stageOpen(id)),
      cleared,
      factions: FACTION_IDS.filter((id) => !FACTIONS[id].opensAfter || joined.includes(id)),
      rankOpen: (id) => this.rankOpen(id),
      floor: Math.max(0, ...Object.values(tower.best)),
      banners: STAGE_IDS.filter((id) => legacies[id]),
      rivals: STAGE_IDS.filter((id) => rivals.on[id]),
      march: this.marchOpen,
      arena: this.arenaOpen,
    };
  }

  /** 懸賞: the posters on the board, the easiest first. */
  get bounties(): Bounty[] {
    return this.data.board.posters.map(bountyOf);
  }

  /** Have another poster put up in the place of one that nobody wants. */
  swapBounty(tier: Tier, rng: Rng = Math.random): boolean {
    const { data } = this;
    if (data.merit < SWAP_MERIT) return false;
    data.merit -= SWAP_MERIT;
    const { posters } = data.board;
    posters[tier] = drawPoster(tier, this.bountyCamp, rng, posters[tier]);
    this.save();
    return true;
  }

  /** Remember the rank picked (it is capped per stage when used). */
  pickRank(rank: number): void {
    if (this.data.rank === rank) return;
    this.data.rank = rank;
    this.save();
  }

  /** Whether there is an update to `version` to tell of: a newcomer has nothing to compare it with. */
  newsWaiting(version: string): boolean {
    return this.data.records.runs > 0 && this.data.news !== version;
  }

  /** Keep 更新日誌 from opening by itself as long as the game is at `version` ("": let it). */
  muteNews(version: string): void {
    if (this.data.news === version) return;
    this.data.news = version;
    this.save();
  }

  /** How stage `id` would be fought, by the last picks: endless mode and a banner rank go together. */
  picked(id: StageId): StageMode {
    const { endless, rank } = this.data;
    return { endless: endless && this.endlessOpen(id), rank: Math.min(rank, this.rankOpen(id)) };
  }

  /** The daily challenge opens with the first win. */
  get dailyOpen(): boolean {
    return this.data.cleared.length > 0;
  }

  /** Book a daily attempt; returns its merit lines. A retreat before a minute is not an attempt. */
  private recordDaily(report: RunReport): MeritLine[] {
    const lines: MeritLine[] = [];
    const date = report.daily!;
    if (report.retreated && report.seconds < 60) return lines;
    let d = this.data.daily;
    if (d.date !== date) {
      d = this.data.daily = { ...d, date, seconds: 0, kills: 0, won: false, days: d.days + 1 };
      lines.push({ label: "今日首次挑戰", amount: DAILY_MERIT.played });
    }
    if (report.won && !d.won) {
      d.won = true;
      d.wins++;
      lines.push({ label: "每日挑戰獲勝", amount: DAILY_MERIT.won });
    }
    d.seconds = Math.max(d.seconds, Math.floor(report.seconds));
    d.kills = Math.max(d.kills, report.kills);
    return lines;
  }

  /** The achievements this save (with `run` just booked into it; null: nothing but the camp) newly reaches. */
  private reachAchievements(run: RunReport | null): readonly Achievement[] {
    const have = new Set(this.data.achievements);
    // (On the throne it was the bot who played the hero, and at the table nobody has been anywhere: none of the
    // feats of a run can be done there, only those of the place.)
    const place = run?.throne ? "throne" : run?.sand ? "sand" : run?.raid ? "raid" : undefined;
    const reached = ACHIEVEMENTS.filter(
      (a) => a.only === place && !have.has(a.id) && a.count(this.data, run) >= a.goal,
    );
    this.data.achievements.push(...reached.map((a) => a.id));
    return reached;
  }

  /** The bonuses the next run starts with (factions opened by stages won included). */
  boosts(): RunBoosts {
    const { armory, cleared, forge, stable } = this.data;
    const plain = boostsFor(armory, this.unlocked, cleared);
    return { ...plain, gear: wornPieces(forge), steed: steedOf(stable) };
  }

  armoryLevel(id: ArmoryId): number {
    return this.data.armory[id] ?? 0;
  }

  /** Merit for the next level, or null when maxed or still locked. */
  armoryCost(id: ArmoryId): number | null {
    const def = armoryDef(id);
    if (def.needs && !this.unlocked.has(def.needs)) return null;
    return def.costs[this.armoryLevel(id)] ?? null;
  }

  buyArmory(id: ArmoryId): boolean {
    const cost = this.armoryCost(id);
    if (cost === null || cost > this.data.merit) return false;
    this.data.merit -= cost;
    this.data.armory[id] = this.armoryLevel(id) + 1;
    this.save();
    return true;
  }

  /** Whether there is enough of everything `cost` asks. */
  affords({ merit, iron, core }: Cost): boolean {
    const { data } = this;
    return merit <= data.merit && iron <= data.forge.iron && core <= data.forge.core;
  }

  private pay({ merit, iron, core }: Cost): void {
    this.data.merit -= merit;
    this.data.forge.iron -= iron;
    this.data.forge.core -= core;
  }

  /** What the craftsman asks for his next level; null once he has learned all there is. */
  get forgeCost(): Cost | null {
    return FORGE.levels[this.data.forge.level - 1] ?? null;
  }

  raiseForge(): boolean {
    const cost = this.forgeCost;
    if (!cost || !this.affords(cost)) return false;
    this.pay(cost);
    this.data.forge.level++;
    this.save();
    return true;
  }

  /** Have a piece made; how well it turns out is luck, more so the lower his level. Null if it cannot be. */
  makeGear(id: GearId, rng: Rng = Math.random): GearPiece | null {
    const { forge } = this.data;
    const cost = pieceCost(id);
    const full = storedPieces(forge).length >= FORGE.room;
    if (gearDef(id).level > forge.level || full || !this.affords(cost)) return null;
    this.pay(cost);
    const quality = rollQuality(forge.level, rng);
    const affixes = rollAffixes(quality, rng, openFactions(this.data.cleared));
    const piece = keepPiece(forge, { id, quality, affixes });
    this.save();
    return piece;
  }

  /**
   * 重鑄: pay for a few other lines to choose from in place of line `line` of piece `no`; null if there is
   * no such line, or not enough to pay. Whoever takes none of them (`setAffix`) keeps what was there.
   */
  reforgeGear(no: number, line: number, rng: Rng = Math.random): Affix[] | null {
    const { forge, cleared } = this.data;
    const piece = pieceOf(forge, no);
    if (!piece?.affixes[line]) return null;
    const cost = FORGE.reforge[piece.quality];
    if (!this.affords(cost)) return null;
    this.pay(cost);
    this.save();
    return otherAffixes(piece.affixes, line, piece.quality, FORGE.others, rng, openFactions(cleared));
  }

  /** Line `line` of piece `no` says `affix` from now on. */
  setAffix(no: number, line: number, affix: Affix): boolean {
    const piece = pieceOf(this.data.forge, no);
    if (!piece?.affixes[line]) return false;
    piece.affixes = piece.affixes.with(line, affix);
    this.save();
    return true;
  }

  /** Wear piece `no` in its slot, in place of the one there. */
  wearGear(no: number): boolean {
    const { forge } = this.data;
    const piece = pieceOf(forge, no);
    if (!piece) return false;
    forge.worn[gearDef(piece.id).slot] = no;
    this.save();
    return true;
  }

  takeOffGear(slot: GearSlot): boolean {
    const { worn } = this.data.forge;
    if (worn[slot] === undefined) return false;
    delete worn[slot];
    this.save();
    return true;
  }

  /** Take piece `no` apart for some of what it cost (not one that is worn). */
  salvageGear(no: number): boolean {
    const { forge } = this.data;
    const piece = pieceOf(forge, no);
    if (!piece || forge.worn[gearDef(piece.id).slot] === no) return false;
    forge.pieces = forge.pieces.filter((p) => p !== piece);
    const { iron, core } = salvageOf(piece);
    forge.iron += iron;
    forge.core += core;
    this.save();
    return true;
  }

  /** Whether the masked man has put up his tent in the camp. */
  get denOpen(): boolean {
    return this.data.cleared.length >= DEN.opensAfter;
  }

  /** What putting up the next table costs (戰功); null once they are all there. */
  get denCost(): number | null {
    return DEN.levels[this.data.den.level - 1] ?? null;
  }

  raiseDen(): boolean {
    const cost = this.denCost;
    if (cost === null || cost > this.data.merit) return false;
    this.data.merit -= cost;
    this.data.den.level++;
    this.save();
    return true;
  }

  /** Whether a round at this stake is on the house: the first small one of the day. */
  denTreats(stake: number): boolean {
    return stake <= DEN.treat && this.data.den.treated !== dayKey(new Date());
  }

  /** Sit down at `table` with this stake; it is gone at once. False: there is not enough 戰功. */
  stakeDen(table: TableId, stake: number, prize: Prize): boolean {
    const { data } = this;
    const { den } = data;
    const treat = this.denTreats(stake);
    if (!treat && stake > data.merit) return false;
    if (treat) den.treated = dayKey(new Date());
    else data.merit -= stake;
    bookStake(den, table, stake, prize);
    this.save();
    return true;
  }

  /** A round is over that was worth `worth` (戰功) for `stake`: what it is paid in, and feats newly reached. */
  payDen(
    prize: Prize,
    stake: number,
    worth: number,
    luck?: Partial<Luck>,
  ): Payout & { feats: readonly Achievement[] } {
    const { data } = this;
    const paid = bookWin(data.den, prize, stake, worth, luck);
    data.merit += paid.merit;
    data.forge.iron += paid.iron;
    data.forge.core += paid.core;
    // (What is reached in the camp is paid there: no run comes along to book it.)
    const feats = this.reachAchievements(null);
    data.merit += feats.reduce((sum, a) => sum + a.merit, 0);
    this.save();
    return { ...paid, feats };
  }

  /** A doll out of the claw machine goes on the shelf; the first of its kind is worth something besides (戰功). */
  keepDoll(id: DollId): number {
    const { den } = this.data;
    if (den.dolls.includes(id)) return 0;
    den.dolls = DOLL_IDS.filter((doll) => doll === id || den.dolls.includes(doll));
    const { fresh } = TIERS[dollDef(id).tier];
    this.data.merit += fresh;
    this.save();
    return fresh;
  }

  /** Open the den's chest: the piece, and whether there was room for it. Null: too little is in it. */
  openDenChest(rng: Rng = Math.random): { piece: WornGear; kept: boolean } | null {
    const { den, forge, cleared } = this.data;
    const piece = unpack(den, rng, openFactions(cleared));
    if (!piece) return null;
    const kept = keepPiece(forge, piece) !== null;
    this.save();
    return { piece, kept };
  }

  /** The banner `hero` carries, as a code (null: the plain cloth in the hero's own colour). */
  bannerOf(hero: HeroId): string | null {
    return bannerFor(this.data.heraldry, hero);
  }

  /** Sew a banner for everybody, or for one hero alone (null: take it down). */
  sewBanner(code: string | null, hero: HeroId | null = null): void {
    const { heraldry } = this.data;
    if (hero === null) heraldry.banner = code;
    else if (code === null) delete heraldry.own[hero];
    else heraldry.own[hero] = code;
    this.save();
  }

  /** What 馴獸師 asks for his next level; null once he knows all there is. */
  get stableCost(): Cost | null {
    return STABLE.levels[this.data.stable.level - 1] ?? null;
  }

  raiseStable(): boolean {
    const cost = this.stableCost;
    if (!cost || !this.affords(cost)) return false;
    this.pay(cost);
    this.data.stable.level++;
    this.save();
    return true;
  }

  /** Have a giant tamed that the hero has ridden; the first one goes along at once. */
  tameMount(id: MountId): boolean {
    const { stable, mounts } = this.data;
    if (!mounts.includes(id) || stable.tamed.includes(id) || !this.affords(STABLE.tame)) return false;
    this.pay(STABLE.tame);
    stable.tamed = MOUNT_IDS.filter((m) => m === id || stable.tamed.includes(m));
    stable.steed ??= id;
    this.save();
    return true;
  }

  /** Take a tamed giant along (none: null). */
  takeSteed(id: MountId | null): boolean {
    const { stable } = this.data;
    if (id !== null && !stable.tamed.includes(id)) return false;
    stable.steed = id;
    this.save();
    return true;
  }

  /** A festival has been kept in the camp. */
  keepFestival(id: FestivalId): void {
    const { festivals } = this.data;
    if (festivals.seen.includes(id)) return;
    festivals.seen.push(id);
    this.save();
  }

  /** Take the gift that waits beside the fire; false: there is none (any more). */
  takeGift(feast: Feast | null): boolean {
    const { data } = this;
    if (!feast || !giftWaits(data, feast)) return false;
    data.festivals.gifts[feast.id] = feast.since;
    data.merit += GIFT.merit;
    data.forge.iron += GIFT.iron;
    this.save();
    return true;
  }

  /** 曲譜: song `id` has been heard. */
  hear(id: SongId): void {
    const { songs } = this.data;
    if (songs.includes(id)) return;
    songs.push(id);
    this.save();
  }

  /** What plays at the camp's fire. */
  get tune(): SongId {
    return (this.data.tune ?? "camp") as SongId;
  }

  /** Have the camp play `id` from now on; one has to have heard it. */
  keepTune(id: SongId): boolean {
    if (!this.data.songs.includes(id)) return false;
    this.data.tune = id === "camp" ? null : id;
    this.save();
    return true;
  }

  /** What the camp wears on ordinary days (null: nothing). */
  dressCamp(id: FestivalId | null): boolean {
    const { festivals } = this.data;
    if (id !== null && !festivals.seen.includes(id)) return false;
    festivals.dress = id;
    this.save();
    return true;
  }

  /** Whether an unlock's condition is met (its merit aside). */
  unlockOpen(id: UnlockId): boolean {
    const condition = unlockDef(id).condition;
    const r = this.data.records;
    return (
      !condition ||
      condition.met({
        wins: r.wins,
        bestSeconds: r.bestSeconds,
        bestKills: r.bestKills,
        unlocked: this.unlocked,
        cleared: this.data.cleared,
        marches: this.data.march.wins,
      })
    );
  }

  buyUnlock(id: UnlockId): boolean {
    const cost = unlockDef(id).cost;
    if (this.unlocked.has(id) || !this.unlockOpen(id) || cost > this.data.merit) return false;
    this.data.merit -= cost;
    this.data.unlocked.push(id);
    this.save();
    return true;
  }

  /**
   * 換你當魔王: a night on the throne is no run of the hero's (the bot played him), so nothing of it is booked but
   * its own book, the 戰功 of the day and what can be achieved there.
   */
  private recordNight(report: RunReport): RunOutcome {
    const throne = bookThrone(this.data.throne, report, dayKey(new Date()))!;
    const { night, before, merit } = throne;
    const faster = night.felled && before?.grade === night.grade && night.seconds < before.seconds;
    return this.aside(report, merit > 0 ? [{ label: "打倒英雄", amount: merit }] : [], {
      throne,
      records: faster ? ["最快打倒這位英雄"] : [],
    });
  }

  /** 沙盤推演: nobody has been anywhere; only its own book is kept, and the 戰功 of the day. */
  private recordTable(report: RunReport): RunOutcome {
    const sand = bookSand(this.data.sand, report, dayKey(new Date()))!;
    const { table, won, before, merit } = sand;
    const farther = before > 0 && table.broken > before;
    const label = won ? "破盡十陣" : `破 ${table.broken} 陣`;
    return this.aside(report, merit > 0 ? [{ label, amount: merit }] : [], {
      sand,
      records: farther ? [`${SAND_NAME}破 ${table.broken} 陣`] : [],
    });
  }

  /** 夜襲營地: no battlefield is won at home; its own book is kept, and the 戰功 of the day. */
  private recordRaid(report: RunReport): RunOutcome {
    const raid = bookRaid(this.data.raid, report, dayKey(new Date()))!;
    const { stars, before, merit } = raid;
    return this.aside(report, merit > 0 ? [{ label: "守住營火", amount: merit }] : [], {
      raid,
      records: before > 0 && stars > before ? [`${RAID_NAME}${"★".repeat(stars)}`] : [],
    });
  }

  /** 英雄外傳: what was lived through long ago wins no battlefield and breaks no record of a run. */
  private recordTale(report: RunReport, letter: Letter | null): RunOutcome {
    const tale = bookTale(this.data.tales, report)!;
    const { before, merit } = tale;
    const { id, won, score, medals } = tale.tale;
    const better = won && before !== null && outdoes(id, score, before.score);
    const label = before && medals <= before.medals ? "重溫外傳" : "外傳勳章";
    const lines = merit > 0 ? [{ label, amount: merit }] : [];
    return this.aside(null, [...lines, ...this.beat(letter, report)], {
      tale,
      records: better ? [`外傳「${TALES[id].name}」`] : [],
    });
  }

  /**
   * 戰書: hero, land and a full camp were lent for it, so it opens nothing, breaks no record and brings half
   * of what such a run would.
   */
  private recordDuel(report: RunReport, letter: Letter): RunOutcome {
    const whole = meritFor(report, false).reduce((sum, l) => sum + l.amount, 0);
    const lines = whole > 1 ? [{ label: "應戰（營地是借的，算一半）", amount: Math.round(whole / 2) }] : [];
    return this.aside(null, [...lines, ...this.beat(letter, report)], {});
  }

  /** What it brings to have done better than `letter`: once. */
  private beat(letter: Letter | null, report: RunReport): MeritLine[] {
    const better = letter !== null && against(letter, report) > 0;
    return better && bookLetter(this.data.letters, letter)
      ? [{ label: "勝過戰書", amount: LETTER_MERIT }]
      : [];
  }

  /** Book a run that is none of the hero's wars: it has brought `lines`, and the feats of `run`, if any. */
  private aside(run: RunReport | null, lines: MeritLine[], of: Partial<RunOutcome>): RunOutcome {
    const d = this.data;
    const lacked = PARTS.filter((part) => !earned(part, d));
    // (What was done in a story long ago is no feat of a run: only how many were told counts.)
    const reached = this.reachAchievements(run);
    if (reached.length > 0)
      lines.push({ label: "成就", amount: reached.reduce((sum, a) => sum + a.merit, 0) });
    const merit = lines.reduce((sum, l) => sum + l.amount, 0);
    d.records.meritEarned += merit;
    d.merit += merit;
    this.save();
    return {
      sewing: lacked.filter((part) => earned(part, d)),
      banner: null,
      lines,
      merit,
      records: [],
      discovered: 0,
      endless: null,
      rifts: [],
      legacy: null,
      rival: { beaten: null, next: null, rose: false, took: null },
      loot: { iron: 0, core: 0, pieces: [] },
      firstIron: false,
      bounties: [],
      opened: [],
      learnt: [],
      joined: [],
      weapons: [],
      secrets: [],
      achievements: reached.map((a) => a.name),
      rankOpened: null,
      ending: false,
      ...of,
    };
  }

  /**
   * Book a finished run: merit, records, codex and materials (`rng` picks what the tower gives; `letter`: the
   * one it was the answer to).
   */
  recordRun(report: RunReport, rng: Rng = Math.random, letter: Letter | null = null): RunOutcome {
    if (report.throne) return this.recordNight(report);
    if (report.sand) return this.recordTable(report);
    if (report.raid) return this.recordRaid(report);
    if (report.tale) return this.recordTale(report, letter);
    if (letter) return this.recordDuel(report, letter);
    const d = this.data;
    const lacked = PARTS.filter((part) => !earned(part, d));
    const r = d.records;
    // A daily run borrows its hero, stage and camp, so it opens nothing and sets no normal record.
    const own = report.daily === null;
    // The end of a march is no battlefield won: its master was only the last of many there. Nor is the ring.
    const { arena: ring } = report;
    const field = !report.march && !ring;
    const clears = own && report.won && field;
    const wins = ring ? d.arena.wins : d.march.wins;
    const first = field ? !d.cleared.includes(report.stage) : wins === 0;
    const lines = meritFor(report, own && first);
    const bounties = own ? this.bounties.filter((b) => isMet(b, report)) : [];
    if (!own) lines.push(...this.recordDaily(report));
    const found = report.secrets.filter((id) => !d.secrets.includes(id));
    if (found.length > 0) lines.push({ label: "首次發現秘密", amount: found.length * SECRET_MERIT });
    d.secrets.push(...found);
    d.omens = [...new Set([...d.omens, ...(report.omens ?? [])])];
    bookPloys(d.ploys, report);
    d.colossi = [...new Set([...d.colossi, ...(report.colossi ?? [])])];
    d.mounts = [...new Set([...d.mounts, ...(report.mounts ?? [])])];
    d.generals = [...new Set([...d.generals, ...(report.generals ?? [])])];
    d.fates = [...new Set([...d.fates, ...(report.march?.path ?? []).flatMap(({ way }) => way ?? [])])];
    const rifts = (report.rifts ?? []).map((visit) => {
      const { stars, score } = d.rifts[visit.id] ?? { stars: 0, score: 0 };
      d.rifts[visit.id] = { stars: Math.max(stars, visit.stars), score: Math.max(score, visit.score) };
      return { ...visit, best: score };
    });
    const closed = STAGE_IDS.filter((id) => !this.stageOpen(id));
    const before = openedFactions(d.cleared);
    const soldiersBefore = openedSoldiers(d.cleared);
    const weaponsBefore = openedWeapons(d.cleared);
    const hadEnding = this.endingSeen;
    const strange = schoolsOf(report.hero).filter((id) => !this.schoolOpen(id));
    if (clears && !d.cleared.includes(report.stage)) d.cleared.push(report.stage);
    if (own && report.won && !d.heroWins.includes(report.hero)) d.heroWins.push(report.hero);
    if (own && report.won && report.school && !d.schoolWins.includes(report.school))
      d.schoolWins.push(report.school);
    const learnt = strange.filter((id) => this.schoolOpen(id));
    let rankOpened: string | null = null;
    // An endless run never ends in a win: there, the fall of the stage's master passes the rank.
    const passes = clears || (own && report.endless && report.fieldTaken === true);
    if (passes && report.rank > (d.ranks[report.stage] ?? 0)) {
      d.ranks[report.stage] = report.rank;
      rankOpened = RANKS[report.rank]?.name ?? null;
    }
    const opened = closed.filter((id) => this.stageOpen(id)).map((id) => stageDef(id).name);
    const joined = openedFactions(d.cleared)
      .filter((id) => !before.includes(id))
      .map((id) => FACTIONS[id].name);
    for (const id of openedSoldiers(d.cleared)) {
      if (!soldiersBefore.includes(id)) joined.push(SOLDIERS[id].name);
    }
    const weapons = openedWeapons(d.cleared)
      .filter((id) => !weaponsBefore.includes(id))
      .map((id) => WEAPONS[id].name);
    const records: string[] = [];
    let endless: RunOutcome["endless"] = null;
    if (report.endless) {
      // Endless runs keep their own records, per hero, stage and rank: they would swamp the normal ones.
      const key = endlessKey(report.hero, report.stage, report.rank);
      const best = d.endlessBest[key] ?? null;
      const seconds = Math.floor(report.seconds);
      endless = { seconds, kills: report.kills, best: best && { ...best } };
      if (best && seconds > best.seconds) records.push("無盡最長存活");
      if (best && report.kills > best.kills) records.push("無盡最多擊殺");
      d.endlessBest[key] = {
        seconds: Math.max(best?.seconds ?? 0, seconds),
        kills: Math.max(best?.kills ?? 0, report.kills),
      };
    } else if (own && field) {
      if (r.runs > 0 && report.seconds > r.bestSeconds) records.push("最長存活");
      if (r.runs > 0 && report.kills > r.bestKills) records.push("最多擊殺");
      r.bestSeconds = Math.max(r.bestSeconds, Math.floor(report.seconds));
      r.bestKills = Math.max(r.bestKills, report.kills);
      r.bestLevel = Math.max(r.bestLevel, report.level);
    }
    let tower: RunOutcome["tower"];
    if (report.tower) {
      const { cleared } = report.tower;
      const top = Math.max(0, ...Object.values(d.tower.best));
      tower = { ...report.tower, best: top };
      if (cleared > (d.tower.best[report.hero] ?? 0)) d.tower.best[report.hero] = cleared;
      if (cleared > top) {
        d.tower.holder = report.hero;
        records.push("通天塔最高層");
      }
    }
    const march = bookMarch(d.march, report);
    if (march && march.best > 0 && march.stops > march.best) records.push("遠征走得最遠");
    const arena = bookArena(d.arena, report);
    if (arena?.before && arena.rounds > arena.before.rounds) records.push("擂台贏得最多");
    const legacy = bookBanner(d.legacies, report.stage, report.legacy, report.seconds);
    const cloth = this.bannerOf(report.hero);
    if (cloth && report.legacy?.left && legacy === report.legacy.left) legacy.cloth = cloth;
    const rival = bookRival(d.rivals, report, rng);
    if (rival.beaten) lines.push({ label: "雪恥", amount: spoilsOf(rival.beaten.level).merit });
    const loot = lootOf(report, rng, openFactions(d.cleared));
    const { level, iron, made } = d.forge;
    for (const { pay } of [{ pay: loot }, ...bounties]) {
      d.forge.iron += pay.iron;
      d.forge.core += pay.core;
    }
    const firstIron = d.forge.iron > 0 && level === 1 && iron === 0 && made === 0;
    for (const piece of loot.pieces) keepPiece(d.forge, piece);
    r.runs++;
    if (report.won) r.wins++;
    r.totalKills += report.kills;
    const codexBefore = d.codex.enemies.length + d.codex.soldiers.length + d.codex.forms.length;
    d.codex.enemies = [...new Set([...d.codex.enemies, ...report.enemies])];
    d.codex.soldiers = [...new Set([...d.codex.soldiers, ...report.soldiers])];
    d.codex.forms = [...new Set([...d.codex.forms, ...report.forms])];
    const after = d.codex.enemies.length + d.codex.soldiers.length + d.codex.forms.length;
    if (bounties.length > 0) {
      lines.push({ label: "懸賞", amount: bounties.reduce((sum, b) => sum + b.pay.merit, 0) });
      d.board.done += bounties.length;
      for (const { id, tier } of bounties) d.board.posters[tier] = drawPoster(tier, this.bountyCamp, rng, id);
    }
    fillBoard(d.board, this.bountyCamp, rng);
    const reached = this.reachAchievements(report);
    if (reached.length > 0)
      lines.push({ label: "成就", amount: reached.reduce((sum, a) => sum + a.merit, 0) });
    const merit = lines.reduce((sum, l) => sum + l.amount, 0);
    r.meritEarned += merit;
    d.merit += merit;
    this.save();
    const achievements = reached.map((a) => a.name);
    const secrets = found.map((id) => SECRETS.find((s) => s.id === id)!.name);
    return {
      sewing: lacked.filter((part) => earned(part, d)),
      banner: cloth,
      lines,
      merit,
      records,
      discovered: after - codexBefore,
      endless,
      tower,
      rifts,
      legacy,
      rival,
      loot,
      firstIron,
      march,
      arena,
      bounties,
      opened,
      learnt,
      joined,
      weapons,
      secrets,
      achievements,
      rankOpened,
      ending: this.endingSeen && !hadEnding,
    };
  }

  /** The save as a text code, to carry it to another browser. */
  exportCode(): string {
    const bytes = new TextEncoder().encode(JSON.stringify(this.data));
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    return CODE_PREFIX + btoa(binary);
  }

  /** Replace the save with an exported code. False (and nothing changed) if the code is not valid. */
  importCode(code: string): boolean {
    const text = code.trim();
    if (!text.startsWith(CODE_PREFIX)) return false;
    let save: SaveData | null;
    try {
      const binary = atob(text.slice(CODE_PREFIX.length));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      save = readSave(JSON.parse(new TextDecoder().decode(bytes)));
    } catch {
      return false;
    }
    if (!save) return false;
    this.data = save;
    fillBoard(save.board, this.bountyCamp, Math.random);
    this.readOnly = false;
    this.save();
    return true;
  }

  /** Start over: no merit, no upgrades, no records. */
  reset(): void {
    this.data = emptySave();
    fillBoard(this.data.board, this.bountyCamp, Math.random);
    this.readOnly = false;
    this.save();
  }

  private save(): void {
    if (this.readOnly) return;
    try {
      this.store?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Storage full or blocked: progress still holds for this visit.
    }
  }
}
