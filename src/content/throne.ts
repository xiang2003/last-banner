import { boostsFor, type RunBoosts } from "./armory";
import type { EnemyId } from "./enemies";
import type { HeroId } from "./heroes";
import type { PloyId } from "./ploys";
import type { ScriptedId } from "./stageEnemies";
import type { StageId } from "./stages";

export const THRONE_NAME = "換你當魔王";

/**
 * 換你當魔王: the game turned round. At dusk a hero rides into one of the lands (the bot plays him, with
 * everything he learns on the way), and the player is that land's master: 魔氣 gathers in a vessel and is
 * spent on cards, each of which puts a band, a trap or a curse where the player points. Whoever falls feeds
 * the hero, so sending many is not yet doing much. He has won when the sun rises after the fifth watch.
 * The rules are in game/throne, the looks in render/ThroneView; the numbers and words are here.
 */
export const THRONE = {
  /** So many battlefields won before one may sit down on it. */
  opensAfter: 1,
  /** The night: so many watches (更) of so many seconds. */
  watches: 5,
  watch: 60,

  /** 魔氣: at the start, the most the vessel holds, and how much flows in a second, watch by watch. */
  power: 5,
  vessel: 10,
  flow: [0.45, 0.5, 0.56, 0.64, 0.75],
  /** Every so large a share of his HP the hero loses gives so much more. */
  wound: { share: 0.1, power: 1 },

  /** Cards in the hand, and how long an empty place stays empty (s). */
  hand: 5,
  redraw: 0.7,

  /** Nothing is put nearer to the hero than this, nor farther off (m). */
  near: 4,
  far: 13,
  /** From the card to the band's leaping out of the ground (s), and how long the leap takes. */
  warn: 0.8,
  leap: 0.42,
  /** How many of the horde there may be: beyond it no band comes. */
  most: 150,

  /**
   * A common enemy's HP and every blow on the hero, next to an ordinary run at the same minute: as each
   * watch begins, and at the end of the night (it goes up evenly in between).
   */
  hp: [0.9, 1.05, 1.3, 1.6, 2, 2.5],
  hurt: [1, 1.15, 1.3, 1.5, 1.7, 1.9],
  /** What the fallen leave for the hero to learn from. */
  xp: 2.2,

  /** The master in person: from this watch on (0 = the first), so much power, and so long he stays (s). */
  master: { from: 3, price: 8, stays: 30, hp: 1.1, speed: 3.4 },
  /** Seconds after the hero's fall, or the sunrise, until the run is over. */
  curtain: 1.2,
} as const;

/** 對手的來頭: how far the hero has come already when the night falls. */
export interface GradeDef {
  name: string;
  text: string;
  /** The level he begins at, and what his HP and his weapons' damage are multiplied by. */
  level: number;
  life: number;
  power: number;
  /** Whether he sometimes sees through 三十六計. */
  sees: boolean;
  /** 戰功 for the first time in a day one brings somebody like him down. */
  merit: number;
}

export const GRADES: readonly GradeDef[] = [
  {
    name: "初出茅廬",
    text: "剛離開家鄉，見什麼都想撿",
    level: 4,
    life: 1.6,
    power: 1.2,
    sees: false,
    merit: 15,
  },
  {
    name: "身經百戰",
    text: "帶著一隊人馬，看得穿幾條計",
    level: 8,
    life: 2.2,
    power: 1.55,
    sees: true,
    merit: 25,
  },
  {
    name: "一代傳奇",
    text: "酒館裡唱的就是這個人",
    level: 12,
    life: 3,
    power: 1.9,
    sees: true,
    merit: 40,
  },
];

/** What a band is made of; every land has its own people for each. */
export type RoleId = "mob" | "line" | "archers" | "riders" | "adept" | "caster" | "giant" | "captain";

/** Whom a land's master sends out, and what only he can do. */
export interface HostDef {
  /** Himself. */
  master: ScriptedId;
  roles: Readonly<Record<RoleId, EnemyId>>;
  /** What their cards say of those who do not do what is done elsewhere in their place. */
  words?: Partial<Record<RoleId, string>>;
  art: ArtId;
  /** Evens the lands out: what the HP and the blows of its people are multiplied by. */
  hp: number;
  hurt: number;
}

/** 絕活: what only the master of one land can do. */
export type ArtId = "graves" | "fissure" | "mire" | "judgement" | "siege" | "thorns" | "hail";

export const HOSTS: Readonly<Record<StageId, HostDef>> = {
  graveyard: {
    master: "lichKing",
    roles: {
      mob: "gravedigger",
      line: "skeleton",
      archers: "boneArcher",
      riders: "boneRider",
      adept: "mourner",
      caster: "necromancer",
      giant: "boneGolem",
      captain: "deathKnight",
    },
    art: "graves",
    hp: 1,
    hurt: 0.97,
  },
  abyss: {
    master: "ashDuke",
    roles: {
      mob: "imp",
      line: "legionary",
      archers: "spineHurler",
      riders: "nightmareRider",
      adept: "censerBearer",
      caster: "cultistSummoner",
      giant: "magmaColossus",
      captain: "abyssExecutioner",
    },
    art: "fissure",
    hp: 1,
    hurt: 0.95,
  },
  swamp: {
    master: "sunPriestess",
    roles: {
      mob: "reedGatherer",
      line: "scaleWarrior",
      archers: "blowgunHunter",
      riders: "runnerRider",
      adept: "chameleonShaman",
      caster: "totemKeeper",
      giant: "swampBulwark",
      captain: "featheredChief",
    },
    art: "mire",
    hp: 1,
    hurt: 1,
  },
  heaven: {
    master: "archangel",
    roles: {
      mob: "angelApprentice",
      line: "gateWarden",
      archers: "ringThrower",
      riders: "pegasusKnight",
      adept: "scaleOracle",
      caster: "lightbearer",
      giant: "marbleColossus",
      captain: "avenger",
    },
    art: "judgement",
    hp: 1,
    hurt: 0.81,
  },
  citadel: {
    master: "archmage",
    roles: {
      mob: "peasant",
      line: "halberdier",
      archers: "crossbowman",
      riders: "royalKnight",
      adept: "horseArcher",
      caster: "plagueDoctor",
      giant: "armoredGiant",
      captain: "ogreMercenary",
    },
    art: "siege",
    hp: 1,
    hurt: 1.02,
  },
  forest: {
    master: "groveLord",
    roles: {
      mob: "forester",
      line: "treeling",
      archers: "antlerArcher",
      riders: "stagRider",
      adept: "leafSeer",
      caster: "windHarpist",
      giant: "elderTreant",
      captain: "bladeDancer",
    },
    words: {
      riders: "高高躍起，踏在他頭上",
      caster: "一名精英，琴聲讓部下跑得更快，琴弦會割人",
    },
    art: "thorns",
    hp: 1,
    hurt: 1.12,
  },
  frost: {
    master: "thunderWarden",
    roles: {
      mob: "frostGrunt",
      line: "dwarfMiner",
      archers: "iceAxer",
      riders: "boarRider",
      adept: "frostShaman",
      caster: "orcSeer",
      giant: "mountainBrute",
      captain: "demolitionMaster",
    },
    words: { caster: "一名精英，喚來一整道雪崩，連自己人也沖走" },
    art: "hail",
    hp: 1,
    hurt: 1.04,
  },
};

/** The stratagems a master may have in his hand (三十六計, played the other way round). */
export type StratagemId = Extract<PloyId, "gate" | "chain" | "feint">;
export const STRATAGEMS: readonly StratagemId[] = ["gate", "chain", "feint"];
/** So many of them are in one night's deck. */
export const STRATAGEMS_A_NIGHT = 2;

export type CardId = RoleId | "snare" | "mimic" | "drum" | "seal" | "art" | StratagemId;

export interface CardDef {
  name: string;
  /** What it does, for the one that is picked. */
  text: string;
  price: number;
  /** How many of it are in the deck, and from which watch on (0 = the first). */
  copies: number;
  from: number;
  /** Whom it sends: so many of this land's people. */
  band?: number;
  /**
   * What makes a card worth its price, next to the same people in an ordinary run, where there are hundreds of
   * them: how much faster they run, and how much harder every blow is that it brings on the hero.
   */
  haste?: number;
  might?: number;
  /** The hero learns nothing from them. */
  bare?: true;
  /** Needs no place: it is played wherever one points. */
  everywhere?: true;
  /** It is gone for good once played. */
  once?: true;
}

/** How a band stands when it lands: a heap, a front, a bow, or a wedge that points at the hero. */
export type Shape = "heap" | "front" | "bow" | "wedge";
export const SHAPES: Readonly<Record<RoleId, Shape>> = {
  mob: "heap",
  line: "front",
  archers: "bow",
  riders: "wedge",
  adept: "bow",
  caster: "heap",
  giant: "heap",
  captain: "heap",
};

export const CARDS: Readonly<Record<CardId, CardDef>> = {
  mob: {
    name: "嘍囉",
    text: "一大群，跑得快。打倒了也學不到東西",
    price: 2,
    copies: 4,
    from: 0,
    band: 12,
    haste: 1.6,
    might: 2.5,
    bare: true,
  },
  line: {
    name: "陣線",
    text: "橫著排開，擋住去路",
    price: 3,
    copies: 4,
    from: 0,
    band: 9,
    haste: 1.3,
    might: 2.5,
  },
  archers: {
    name: "箭陣",
    text: "站在遠處放箭",
    price: 3,
    copies: 3,
    from: 0,
    band: 5,
    haste: 1.3,
    might: 2.8,
  },
  riders: {
    name: "突騎",
    text: "朝他筆直衝過去",
    price: 4,
    copies: 3,
    from: 1,
    band: 4,
    haste: 1.2,
    might: 2,
  },
  adept: {
    name: "術士",
    text: "三名幫手，各有本事",
    price: 3,
    copies: 2,
    from: 0,
    band: 3,
    haste: 1.2,
    might: 3,
  },
  snare: { name: "陷坑", text: "他看不見。踩進去就動彈不得", price: 1, copies: 2, from: 0 },
  mimic: { name: "假寶箱", text: "英雄看到寶箱都會去開", price: 2, copies: 2, from: 0 },
  art: { name: "絕活", text: "", price: 3, copies: 3, from: 0, might: 1 },
  drum: {
    name: "戰鼓",
    text: "場上所有部下發狂八秒：更快、更痛",
    price: 3,
    copies: 1,
    from: 1,
    everywhere: true,
  },
  seal: { name: "封印", text: "他的武器啞掉五秒", price: 3, copies: 1, from: 1, everywhere: true },
  caster: {
    name: "祭司",
    text: "一名精英，倒下的人會再站起來",
    price: 5,
    copies: 1,
    from: 2,
    band: 1,
    haste: 1,
    might: 1,
  },
  gate: {
    name: "關門捉賊",
    text: "盾陣從四面合攏",
    price: 5,
    copies: 1,
    from: 1,
    everywhere: true,
    might: 0.5,
  },
  chain: {
    name: "連環計",
    text: "一排重甲用鐵鍊相連，撞過去",
    price: 5,
    copies: 1,
    from: 1,
    everywhere: true,
    might: 2,
  },
  feint: {
    name: "聲東擊西",
    text: "鼓聲在這頭，騎兵從背後來",
    price: 5,
    copies: 1,
    from: 1,
    everywhere: true,
    might: 3,
  },
  giant: {
    name: "巨獸",
    text: "一名精英，皮厚，撞得很重",
    price: 7,
    copies: 2,
    from: 2,
    band: 1,
    haste: 1,
    might: 1,
  },
  captain: {
    name: "大將",
    text: "你的左右手，一夜只來一次",
    price: 9,
    copies: 1,
    from: 3,
    band: 1,
    haste: 1,
    might: 1,
    once: true,
  },
};
export const CARD_IDS = Object.keys(CARDS) as CardId[];

export interface ArtDef {
  name: string;
  text: string;
}

export const LAND_ARTS: Readonly<Record<ArtId, ArtDef>> = {
  graves: { name: "開墳", text: "附近倒下的人全都再站起來；他撿不到第二次好處" },
  fissure: { name: "地火", text: "大地裂開三道火縫，之後還會燒五秒" },
  mire: { name: "毒沼", text: "腳下湧出一大池毒水，又毒又慢" },
  judgement: { name: "天罰", text: "五道光柱一道接一道追著他落下" },
  siege: { name: "投石", text: "三塊巨石砸下來" },
  thorns: { name: "荊棘籠", text: "一圈荊棘把他圍住，只在你指的那頭留個缺口" },
  hail: { name: "冰雹", text: "一大片冰錐落下，踩著的地面都結霜" },
};

/** What the cards that are no band do. */
export const TRICKS = {
  /** 陷坑: how near he must come (m), how long it holds him (s), what it takes of his HP, how many may lie there. */
  snare: { radius: 1.25, seconds: 2, share: 0.02, most: 4 },
  /** 假寶箱: the bite, and who jumps out of it. */
  mimic: { seconds: 1.6, share: 0.04, mob: 4 },
  drum: { seconds: 8, haste: 1.4, might: 1.35 },
  seal: { seconds: 5 },
  /** 開墳: everybody within so far (m), so many at most. */
  graves: { radius: 7, most: 14 },
  /** 地火: so many cracks, so far apart (rad). */
  fissure: { forks: 3, fan: 0.42, length: 14, width: 1, warn: 0.8, damage: 16, burns: 5 },
  mire: { radius: 4.6, warn: 0.6, seconds: 9, damage: 12 },
  judgement: { pillars: 5, every: 0.45, warn: 1, radius: 1.5, damage: 13 },
  siege: { rocks: 3, apart: 2.3, every: 0.22, warn: 1.15, radius: 2, damage: 17 },
  thorns: { inner: 2.5, outer: 3.8, half: 0.5, warn: 0.7, seconds: 7, slow: 0.22, damage: 18 },
  hail: { spikes: 9, spread: 3.6, over: 1.1, warn: 0.9, radius: 1.25, damage: 11, slow: 0.6, chill: 4 },
} as const;

/** 魔令: what a new watch brings the horde. */
export type EdictId =
  | "march"
  | "blades"
  | "hides"
  | "crowd"
  | "burst"
  | "famine"
  | "spring"
  | "thrift"
  | "blood"
  | "close"
  | "quiver"
  | "longNight"
  | "deep"
  | "vessel";

export interface EdictDef {
  name: string;
  text: string;
}

export const EDICTS: Readonly<Record<EdictId, EdictDef>> = {
  march: { name: "急行軍", text: "部下跑得快 18%" },
  blades: { name: "磨刀", text: "部下傷害 +20%" },
  hides: { name: "厚皮", text: "部下生命 +30%" },
  crowd: { name: "人多勢眾", text: "嘍囉、陣線與箭陣各多三分之一" },
  burst: { name: "屍爆", text: "倒下的小兵會炸開" },
  famine: { name: "窮兵", text: "他從你的部下身上只學到一半" },
  spring: { name: "魔泉", text: "魔氣流得快 20%" },
  thrift: { name: "精打細算", text: "五點以上的牌便宜 1 點" },
  blood: { name: "嗜血", text: "他每流一次血，你多得 1 點魔氣" },
  close: { name: "貼身", text: "可以放到離他很近的地方" },
  quiver: { name: "箭雨", text: "箭陣多三名弓手" },
  longNight: { name: "長夜", text: "太陽晚三十秒出來" },
  deep: { name: "深坑", text: "陷坑與假寶箱咬住他的時間加倍" },
  vessel: { name: "大肚量", text: "魔氣最多存 14 點，現在就裝滿" },
};
export const EDICT_IDS = Object.keys(EDICTS) as EdictId[];

export const EDICT = {
  choices: 3,
  march: 1.18,
  blades: 1.2,
  hides: 1.3,
  crowd: 4 / 3,
  burst: { warn: 0.55, radius: 1.3, damage: 7 },
  famine: 0.5,
  spring: 1.2,
  thrift: { from: 5, off: 1 },
  blood: 1,
  close: 2.6,
  quiver: 3,
  longNight: 30,
  deep: 2,
  vessel: 14,
} as const;

/** What makes one hero harder prey than another, evened out: their HP is multiplied by this. */
export const PREY: Partial<Record<HeroId, number>> = {
  commander: 0.9,
  paladin: 0.95,
  blademaster: 1.1,
  banner: 0.88,
  lich: 1.12,
  dancer: 1.05,
  sapper: 1.08,
  harpist: 1.05,
};

/** What the hero sets out with: everybody and everything the lands `cleared` have opened, and nothing of the camp's. */
export function preyBoosts(cleared: readonly StageId[]): RunBoosts {
  return boostsFor({}, new Set(), cleared);
}

/** 更: what the watches of the night are called, and the end of it. */
export const WATCH_NAMES = ["一更", "二更", "三更", "四更", "五更"] as const;

export const ART_IDS = Object.keys(LAND_ARTS) as ArtId[];
