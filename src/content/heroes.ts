import type { FactionId, SoldierId } from "./army";
import type { UnlockId } from "./armory";
import { readyIds } from "./coming";
import type { UnitId } from "./units";
import type { WeaponId } from "./upgrades";

/**
 * The heroes a run can start with. A hero differs by its starting weapon, one passive trait and the
 * faction emblem it carries (it counts as one soldier of that faction for synergies). The design
 * pillar holds: the player only moves, so no hero has an active skill.
 * Shared values (radius, pickup radius, invulnerability) stay in `BALANCE.hero`.
 */
export interface HeroDef {
  name: string;
  /** How it plays, in two characters and in one line, for the hero select screen. */
  style: string;
  role: string;
  unit: UnitId;
  emblem: FactionId;
  weapon: WeaponId;
  maxHp: number;
  speed: number;
  trait: { name: string; text: string };
  /** Must be bought at the camp first. */
  unlock?: UnlockId;
  /** Extra soldiers on every recruit draft. */
  recruitChoices?: number;
  /** Soldiers near the hero take less damage, and all healing is stronger. */
  guard?: { radius: number; damageTakenMul: number; healMul: number };
  /** Every `every` kills, a short frenzy: faster weapons and feet. */
  frenzy?: { every: number; seconds: number; cooldownMul: number; speedMul: number };
  /** Slows hurt less; a little armour. */
  steadfast?: { slowResist: number; armor: number };
  /** Recruit drafts come every this many levels (instead of `ARMY.recruitEvery`). */
  recruitEvery?: number;
  /** The run starts with this soldier (★1) already in the army. */
  startSoldier?: SoldierId;
  /**
   * The hero's own weapons hit softer and its soldiers harder; soldiers within `radius` of the hero
   * also attack faster.
   */
  banner?: { weaponDamageMul: number; soldierDamageMul: number; radius: number; attackSpeedMul: number };
  /** Some of those who fall near the hero get up and fight on its side (see `RISEN`). */
  raises?: true;
  /** 蓋牌: every upgrade draft has one more card, face down (progression.ts). */
  gambles?: true;
  /** 連環引信: the fallen leave powder kegs (content/sapper.ts). */
  kegs?: true;
  /** 親衛: a few picked soldiers instead of an army (content/schools.ts). */
  guards?: true;
  /** 加注: upgrades are played for, card by card (content/schools.ts). */
  stakes?: true;
  /** What the hero's own weapons deal (default 1). */
  weaponDamageMul?: number;
  /** 步步生花: the steps leave footprints, and a blade runs along them (see `DANCE`). */
  dances?: true;
  /** 五音: every weapon is a string, and all of them together make a chord (see `HARP`). */
  plays?: true;
  /** 安魂曲: the chords put to sleep instead of hurting (content/schools.ts). */
  lulls?: true;
  /** 行軍曲: the chords have every soldier strike instead of hurting anybody (content/schools.ts). */
  rouses?: true;
  /** What is announced when an enemy with the hero's own face arrives (default: the one from the throne). */
  double?: string;
}

export const HEROES = {
  commander: {
    name: "領主指揮官",
    style: "均衡",
    role: "招募選擇多，最好湊出強力軍隊",
    unit: "lord-commander",
    emblem: "kingdom",
    weapon: "whirl",
    maxHp: 150,
    speed: 5,
    trait: { name: "統帥", text: "開局帶 1 名步兵；招募關多 1 名兵種可選（4 選 1）" },
    recruitChoices: 1,
    startSoldier: "footman",
  },
  paladin: {
    name: "聖騎士",
    style: "護兵",
    role: "站在隊伍中間，讓兵種撐得更久",
    unit: "paladin",
    emblem: "kingdom",
    weapon: "holy",
    maxHp: 175,
    speed: 4.7,
    trait: { name: "聖盾光環", text: "身邊 4 公尺內的兵種受到傷害 −20%；所有治療效果 +30%" },
    unlock: "paladin",
    guard: { radius: 4, damageTakenMul: 0.8, healMul: 1.3 },
  },
  blademaster: {
    name: "獸人劍聖",
    style: "單打",
    role: "生命低、出手快，越殺越狂",
    unit: "orc-blademaster",
    emblem: "horde",
    weapon: "gale",
    maxHp: 120,
    speed: 5.4,
    trait: {
      name: "劍舞狂熱",
      text: "每擊殺 100 名敵人狂暴 5 秒：武器冷卻 −40%、移動速度 +20%。擂台上每次喝采也會狂暴",
    },
    unlock: "blademaster",
    frenzy: { every: 100, seconds: 5, cooldownMul: 0.6, speedMul: 1.2 },
  },
  thane: {
    name: "雷霆領主",
    style: "坦克",
    role: "走得慢、生命高，站穩了就不怕包圍",
    unit: "dwarf-thane",
    emblem: "dwarf",
    weapon: "quake",
    maxHp: 210,
    speed: 4.3,
    trait: { name: "山岳之軀", text: "受到的減速效果減半；每次受到的傷害 −2" },
    unlock: "thane",
    steadfast: { slowResist: 0.5, armor: 2 },
  },
  banner: {
    name: "掌旗官",
    style: "統兵",
    role: "自己打得弱，兵種打得狠，招募更頻繁",
    unit: "banner-bearer",
    emblem: "kingdom",
    weapon: "frost",
    maxHp: 140,
    speed: 4.9,
    trait: {
      name: "戰旗",
      text: "每 2 級一次招募關；開局帶 1 名步兵；兵種傷害 +25%，身邊 5 公尺內的兵種攻擊速度 +15%；自己的武器傷害 −35%",
    },
    unlock: "banner",
    recruitEvery: 2,
    startSoldier: "footman",
    banner: { weaponDamageMul: 0.65, soldierDamageMul: 1.25, radius: 5, attackSpeedMul: 1.15 },
  },
  lich: {
    name: "巫妖王",
    style: "亡者",
    role: "打倒的敵人站起來替你打，殺得越多軍隊越大",
    unit: "lich-king",
    emblem: "demon",
    weapon: "poison",
    maxHp: 110,
    speed: 4.8,
    trait: {
      name: "亡者大軍",
      text: "身邊每倒下 6 名敵人，就有 1 名站起來為你作戰 10 秒，最後炸開；同時最多 8 名，每 4 級多 1 名。每 4 級才一次招募關；自己的武器傷害 −40%",
    },
    unlock: "lich",
    recruitEvery: 4,
    raises: true,
    weaponDamageMul: 0.6,
  },
  gambler: {
    name: "命運賭徒",
    style: "賭運",
    role: "把一切交給骰子：輸贏都比別人大",
    unit: "goblin-porter",
    emblem: "horde",
    weapon: "dice",
    maxHp: 115,
    speed: 5.3,
    trait: {
      name: "蓋牌",
      text: "每次升級多一張蓋著的牌：隨機一項技能，由骰子決定升 1～3 級，或是落空",
    },
    unlock: "gambler",
    gambles: true,
  },
  dancer: {
    name: "劍舞者",
    style: "劍舞",
    role: "腳步最快，走過的路就是她的劍",
    unit: "blade-dancer",
    emblem: "sylvan",
    weapon: "gale",
    maxHp: 120,
    speed: 5.5,
    trait: {
      name: "步步生花",
      text: "走過的路留下花印；停步或急轉時，劍光沿花印斬過，繞成一圈就連圈內一起斬",
    },
    unlock: "dancer",
    dances: true,
    double: "林中走出另一位劍舞者，步伐與你一模一樣",
  },
  sapper: {
    name: "爆破師",
    style: "爆破",
    role: "把火藥桶踢進敵群，一桶接一桶炸開",
    unit: "demolition-master",
    emblem: "dwarf",
    weapon: "fireball",
    maxHp: 125,
    speed: 4.8,
    trait: {
      name: "連環引信",
      text: "身邊每倒下 8 名敵人，就留下一桶火藥：撞上去會踢飛，碰到你的爆炸會引爆；一桶接一桶，越炸越狠",
    },
    unlock: "sapper",
    kegs: true,
    double: "雪中走出另一位爆破師，手裡的引信已經點著",
  },
  harpist: {
    name: "撥弦者",
    style: "和弦",
    role: "每把武器是一根弦，種類越多，和弦越響",
    unit: "wind-harpist",
    emblem: "sylvan",
    weapon: "chain",
    maxHp: 105,
    speed: 5,
    trait: {
      name: "五音",
      text: "每把武器是一根弦，出手就響；全都響過就奏成和弦盪開，離她越近越痛。三根弦吹散敵箭、激勵士兵，五根弦還會盪回來。自己的武器傷害減半",
    },
    unlock: "harpist",
    plays: true,
    weaponDamageMul: 0.5,
    double: "風中走出另一位撥弦者，彈的是你的曲子",
  },
} as const satisfies Record<string, HeroDef>;

export type HeroId = keyof typeof HEROES;
export const HERO_IDS: readonly HeroId[] = readyIds("heroes", HEROES);
/**
 * The seven who set out from the camp, and those who were enemies in the lands beyond the capital. What asks for
 * every hero means the seven (it was reached when there were no others, and must stay true), and the daily
 * challenge draws from them.
 */
export const STORY_HEROES: readonly HeroId[] = [
  "commander",
  "paladin",
  "blademaster",
  "thane",
  "banner",
  "lich",
  "gambler",
];
export const GUEST_HEROES: readonly HeroId[] = HERO_IDS.filter((id) => !STORY_HEROES.includes(id));
export const DEFAULT_HERO: HeroId = "commander";

export function heroDef(id: HeroId): HeroDef {
  return HEROES[id];
}
