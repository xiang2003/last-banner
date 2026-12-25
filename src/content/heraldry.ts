import type { SaveData } from "../meta/Progress";
import { readyIds } from "./coming";
import { EMBLEM_ROWS, type EmblemId } from "./emblems";
import { HEROES, type HeroId } from "./heroes";
import { STAGES, type StageId } from "./stages";

/**
 * 旗幟工坊: what a banner can be sewn of. One is a cut of cloth, a pattern, three dyes (the cloth, what the
 * pattern is sewn of, the emblem) and an emblem, kept as a short code of their numbers: "1.3.05.02.11.07".
 * A number is never given to another part, or the banners in people's saves would change. How a banner is
 * painted is in render/bannerCloth.ts.
 */
export interface Deed {
  /** How to get it, in one line. */
  text: string;
  met: (save: SaveData) => boolean;
}

export interface Part {
  /** Its number in the code. */
  no: number;
  name: string;
  /** What has to be done for it first; without one everybody has it. */
  deed?: Deed;
}

const deed = (text: string, met: Deed["met"]): Deed => ({ text, met });
const won = (id: StageId): Deed => deed(`收復${STAGES[id].name}`, (s) => s.cleared.includes(id));
const victor = (id: HeroId): Deed => deed(`用${HEROES[id].name}獲勝一次`, (s) => s.heroWins.includes(id));
const reached = (text: string, id: string): Deed => deed(text, (s) => s.achievements.includes(id));
const climbed = (floors: number): Deed =>
  deed(`一局內通過通天塔 ${floors} 層`, (s) => most(Object.values(s.tower.best)) >= floors);
const ranked = (text: string, rank: number): Deed => deed(text, (s) => most(Object.values(s.ranks)) >= rank);

const most = (counts: readonly number[]): number => Math.max(0, ...counts);

export type ShapeId =
  | "points"
  | "square"
  | "swallow"
  | "pennon"
  | "tattered"
  | "forked"
  | "gonfalon"
  | "toothed"
  | "lobed"
  | "shield";

export const SHAPES: Readonly<Record<ShapeId, Part>> = {
  points: { no: 1, name: "三尖旗" },
  square: { no: 2, name: "方旗" },
  swallow: { no: 3, name: "燕尾旗" },
  pennon: { no: 4, name: "角旗" },
  tattered: { no: 5, name: "殘旗", deed: reached("升起一面倒下的殘旗", "legacyRaise") },
  forked: { no: 6, name: "戟尾旗", deed: ranked("在任一戰場通過一階", 1) },
  gonfalon: { no: 7, name: "長幡", deed: climbed(5) },
  toothed: { no: 8, name: "牙旗", deed: deed("走完一次遠征", (s) => s.march.wins > 0) },
  lobed: {
    no: 9,
    name: "雲腳旗",
    deed: deed("走進 3 個不同的異界", (s) => Object.keys(s.rifts).length >= 3),
  },
  shield: { no: 10, name: "盾旗", deed: deed("帶過 20 種兵", (s) => s.codex.soldiers.length >= 20) },
};

export type PatternId =
  | "plain"
  | "halves"
  | "fess"
  | "stripes"
  | "chevron"
  | "border"
  | "bend"
  | "quarters"
  | "cross"
  | "rays"
  | "wave"
  | "checks"
  | "lozenges"
  | "scales";

export const PATTERNS: Readonly<Record<PatternId, Part>> = {
  plain: { no: 1, name: "素面" },
  halves: { no: 2, name: "對開" },
  fess: { no: 3, name: "腰帶" },
  stripes: { no: 4, name: "橫紋" },
  chevron: { no: 5, name: "人字紋" },
  border: { no: 6, name: "鑲邊" },
  bend: { no: 7, name: "斜帶" },
  quarters: { no: 8, name: "四分", deed: deed("收復 2 個戰場", (s) => s.cleared.length >= 2) },
  cross: { no: 9, name: "十字", deed: victor("paladin") },
  rays: { no: 10, name: "日芒", deed: deed("贏得一次每日挑戰", (s) => s.daily.wins > 0) },
  wave: { no: 11, name: "水波", deed: deed("發現一個戰場秘密", (s) => s.secrets.length > 0) },
  checks: { no: 12, name: "棋格", deed: deed("完成 10 張懸賞", (s) => s.board.done >= 10) },
  lozenges: { no: 13, name: "菱紋", deed: deed("識破 3 種計策", (s) => schemes(s) >= 3) },
  scales: { no: 14, name: "鱗紋", deed: deed("馴服一隻巨獸", (s) => s.stable.tamed.length > 0) },
};

const longest = (s: SaveData) => most(Object.values(s.endlessBest).map((best) => best?.seconds ?? 0));
const stars = (s: SaveData) => most(Object.values(s.rifts).map((best) => best?.stars ?? 0));
const schemes = (s: SaveData) => Object.values(s.ploys.played).filter(({ seen }) => seen > 0).length;

export type DyeId =
  | "madder"
  | "gamboge"
  | "indigo"
  | "ink"
  | "moon"
  | "pine"
  | "ochre"
  | "sky"
  | "olive"
  | "mauve"
  | "silver"
  | "rouge"
  | "violet"
  | "teal"
  | "apricot"
  | "gilt";

export interface Dye extends Part {
  color: number;
}

/** Soft enough for the field's own light, and each apart from every other at a glance. */
export const DYES: Readonly<Record<DyeId, Dye>> = {
  madder: { no: 1, name: "茜紅", color: 0xb5483f },
  gamboge: { no: 2, name: "藤黃", color: 0xd9ae48 },
  indigo: { no: 3, name: "靛青", color: 0x3a5c9c },
  ink: { no: 4, name: "玄黑", color: 0x322c3a },
  moon: { no: 5, name: "月白", color: 0xdde6ea },
  pine: { no: 6, name: "松綠", color: 0x4a8054 },
  ochre: { no: 7, name: "赭石", color: 0x96592f },
  sky: { no: 8, name: "天青", color: 0x74b0d0 },
  olive: { no: 9, name: "秋香", color: 0x9c9440 },
  mauve: { no: 10, name: "藕荷", color: 0xb08cbc },
  silver: { no: 11, name: "銀灰", color: 0x9ba1ae },
  rouge: { no: 12, name: "胭脂", color: 0x93305a, deed: deed("打倒一名宿敵", (s) => s.rivals.beaten > 0) },
  violet: {
    no: 13,
    name: "黛紫",
    color: 0x63468c,
    deed: deed("見過 5 種天降異象", (s) => s.omens.length >= 5),
  },
  teal: {
    no: 14,
    name: "石青",
    color: 0x2c8a8c,
    deed: deed("打倒 10000 個敵人", (s) => s.records.totalKills >= 10000),
  },
  apricot: {
    no: 15,
    name: "杏黃",
    color: 0xdf8a42,
    deed: deed("無盡模式撐過 20 分鐘", (s) => longest(s) >= 1200),
  },
  gilt: { no: 16, name: "鎏金", color: 0xf0cf6c, deed: ranked("在任一戰場通過五階", 5) },
};

export { type EmblemId } from "./emblems";

export const EMBLEMS: Readonly<Record<EmblemId, Part>> = {
  none: { no: 1, name: "無徽" },
  flame: { no: 2, name: "薪火" },
  sword: { no: 3, name: "劍" },
  shield: { no: 4, name: "盾" },
  star: { no: 5, name: "星" },
  sun: { no: 6, name: "日" },
  moon: { no: 7, name: "月" },
  tree: { no: 8, name: "松" },
  mountain: { no: 9, name: "山" },
  plum: { no: 10, name: "梅" },
  crown: { no: 11, name: "王冠", deed: won("citadel") },
  skull: { no: 12, name: "骷髏", deed: won("graveyard") },
  axe: { no: 13, name: "雙刃斧", deed: won("abyss") },
  lotus: { no: 14, name: "蓮", deed: won("swamp") },
  crane: { no: 15, name: "鶴", deed: won("heaven") },
  stag: { no: 16, name: "鹿", deed: won("forest") },
  snow: { no: 17, name: "雪花", deed: won("frost") },
  hammer: { no: 18, name: "鍛鎚", deed: deed("營地工匠升到 3 級", (s) => s.forge.level >= 3) },
  horseshoe: { no: 19, name: "蹄鐵", deed: deed("騎過一隻巨獸", (s) => s.mounts.length > 0) },
  wolf: { no: 20, name: "狼", deed: deed("打倒 3 名宿敵", (s) => s.rivals.beaten >= 3) },
  helm: { no: 21, name: "將盔", deed: deed("收服一名降將", (s) => s.generals.length > 0) },
  dragon: { no: 22, name: "龍", deed: climbed(12) },
  phoenix: { no: 23, name: "鳳", deed: reached("升起殘旗後打贏那一局", "legacyWin") },
  dice: { no: 24, name: "骰子", deed: victor("gambler") },
  fan: { no: 25, name: "摺扇", deed: deed("識破 8 種計策", (s) => schemes(s) >= 8) },
  tower: { no: 26, name: "塔", deed: climbed(8) },
  eye: { no: 27, name: "天眼", deed: deed("發現 3 個戰場秘密", (s) => s.secrets.length >= 3) },
  rift: { no: 28, name: "裂縫", deed: deed("在一個異界拿到 3 顆星", (s) => stars(s) >= 3) },
  harp: { no: 29, name: "豎琴", deed: victor("harpist") },
  bomb: { no: 30, name: "火雷", deed: victor("sapper") },
  key: { no: 31, name: "鑰匙", deed: deed("在營地解鎖 6 樣", (s) => s.unlocked.length >= 6) },
};

export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];
export const DYE_IDS = Object.keys(DYES) as DyeId[];
export const EMBLEM_IDS: readonly EmblemId[] = readyIds("emblems", EMBLEM_ROWS);

export interface Blazon {
  shape: ShapeId;
  pattern: PatternId;
  /** The cloth, what the pattern is sewn of, and the emblem. */
  field: DyeId;
  second: DyeId;
  mark: DyeId;
  emblem: EmblemId;
}

/** What the workshop begins with. */
export const FIRST_BLAZON: Blazon = {
  shape: "points",
  pattern: "plain",
  field: "indigo",
  second: "gamboge",
  mark: "moon",
  emblem: "flame",
};

const two = (n: number): string => String(n).padStart(2, "0");

/** The short string a banner is kept as. */
export function blazonCode({ shape, pattern, field, second, mark, emblem }: Blazon): string {
  const dyes = [field, second, mark].map((id) => two(DYES[id].no));
  return [SHAPES[shape].no, PATTERNS[pattern].no, ...dyes, two(EMBLEMS[emblem].no)].join(".");
}

const numbered = <Id extends string>(table: Readonly<Record<Id, Part>>): ReadonlyMap<number, Id> =>
  new Map((Object.keys(table) as Id[]).map((id) => [table[id].no, id]));
const BY_NO = {
  shape: numbered(SHAPES),
  pattern: numbered(PATTERNS),
  dye: numbered(DYES),
  emblem: numbered(EMBLEMS),
};

/** The banner a code stands for; null for anything that is none. */
export function readBlazon(code: unknown): Blazon | null {
  if (typeof code !== "string" || !/^\d{1,2}(\.\d{1,2}){5}$/.test(code.trim())) return null;
  const [a, b, c, d, e, f] = code.trim().split(".").map(Number);
  const shape = BY_NO.shape.get(a);
  const pattern = BY_NO.pattern.get(b);
  const [field, second, mark] = [c, d, e].map((no) => BY_NO.dye.get(no));
  const emblem = BY_NO.emblem.get(f);
  if (!shape || !pattern || !field || !second || !mark || !emblem) return null;
  return { shape, pattern, field, second, mark, emblem };
}

/** Whether `save` may sew with a part. */
export const earned = ({ deed: asked }: Part, save: SaveData): boolean => !asked || asked.met(save);

/** The parts of a banner that `save` has not earned. */
export function missing({ shape, pattern, field, second, mark, emblem }: Blazon, save: SaveData): Part[] {
  const parts = [SHAPES[shape], PATTERNS[pattern], DYES[field], DYES[second], DYES[mark], EMBLEMS[emblem]];
  return [...new Set(parts)].filter((part) => !earned(part, save));
}

/** Everything there is to sew with. */
export const PARTS: readonly Part[] = [SHAPES, PATTERNS, DYES, EMBLEMS].flatMap((table) =>
  Object.values<Part>(table),
);

/** How light a dye is (0–1). */
const lightOf = (id: DyeId): number => {
  const { color } = DYES[id];
  return (0.3 * (color >> 16) + 0.59 * ((color >> 8) & 255) + 0.11 * (color & 255)) / 255;
};

/** Whether a dye is lighter or darker than `from` by so much. */
const off = (from: DyeId, by: number) => (id: DyeId) => Math.abs(lightOf(id) - lightOf(from)) >= by;

/**
 * A banner nobody thought of, out of what `save` has: its emblem stands out from the cloth, light on dark or
 * dark on light, and the pattern can be told from both.
 */
export function rollBlazon(save: SaveData, rng: () => number): Blazon {
  const any = <Id extends string>(ids: readonly Id[], table: Readonly<Record<Id, Part>>): Id => {
    const open = ids.filter((id) => earned(table[id], save));
    return open[Math.floor(rng() * open.length)];
  };
  const field = any(DYE_IDS, DYES);
  const second = any(DYE_IDS.filter(off(field, 0.08)), DYES);
  const clear = DYE_IDS.filter(off(field, 0.24));
  const clearer = clear.filter(off(second, 0.12)).filter((id) => earned(DYES[id], save));
  return {
    shape: any(SHAPE_IDS, SHAPES),
    pattern: any(PATTERN_IDS, PATTERNS),
    field,
    second,
    mark: any(clearer.length > 0 ? clearer : clear, DYES),
    emblem: any(
      EMBLEM_IDS.filter((id) => id !== "none"),
      EMBLEMS,
    ),
  };
}
