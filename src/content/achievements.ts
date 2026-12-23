import type { RunReport } from "../game/Session";
import type { SaveData } from "../meta/Progress";
import { HERO_IDS } from "./heroes";
import { COLOSSUS_IDS } from "./colossi";
import { OMEN_IDS } from "./omens";
import { MAX_RANK } from "./ranks";
import { SECRET_IDS } from "./secrets";
import { STAGE_IDS, stageDef } from "./stages";

export interface Achievement {
  id: string;
  name: string;
  text: string;
  merit: number;
  /**
   * How far along it is, out of `goal`, from the save after the run was booked (and the run itself
   * for feats done within one).
   */
  goal: number;
  count: (save: SaveData, run: RunReport | null) => number;
}

/** A feat within one run: all or nothing. */
const feat =
  (test: (run: RunReport) => boolean): Achievement["count"] =>
  (_save, run) =>
    run && test(run) ? 1 : 0;

const highestRank = (save: SaveData) => Math.max(0, ...Object.values(save.ranks));

const highestFloor = (save: SaveData) => Math.max(0, ...Object.values(save.tower.best));

/** Goals across runs. Reaching one pays merit once, booked with the run that did it. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: "firstRun",
    name: "扛起殘旗",
    text: "完成第一次出征",
    merit: 20,
    goal: 1,
    count: (s) => s.records.runs,
  },
  ...STAGE_IDS.map((stage) => ({
    id: `clear:${stage}`,
    name: `收復${stageDef(stage).name}`,
    text: `在${stageDef(stage).name}獲勝`,
    merit: 50,
    goal: 1,
    count: (s: SaveData) => (s.cleared.includes(stage) ? 1 : 0),
  })),
  {
    id: "allHeroes",
    name: "五旗同心",
    text: "用每一位英雄各獲勝一次",
    merit: 200,
    goal: HERO_IDS.length,
    count: (s) => s.heroWins.length,
  },
  {
    id: "allSecrets",
    name: "尋秘者",
    text: "發現每一個戰場秘密",
    merit: 150,
    goal: SECRET_IDS.length,
    count: (s) => s.secrets.length,
  },
  {
    id: "allOmens",
    name: "觀天者",
    text: "見過每一種天降異象",
    merit: 100,
    goal: OMEN_IDS.length,
    count: (s) => s.omens.length,
  },
  {
    id: "colossus",
    name: "千軍一體",
    text: "讓全軍合體成一尊化身",
    merit: 30,
    goal: 1,
    count: (s) => s.colossi.length,
  },
  {
    id: "allColossi",
    name: "七像齊聚",
    text: "召喚過每一個陣營的化身",
    merit: 150,
    goal: COLOSSUS_IDS.length,
    count: (s) => s.colossi.length,
  },
  {
    id: "kills10k",
    name: "萬軍突圍",
    text: "累計擊殺 10,000 名敵人",
    merit: 60,
    goal: 10000,
    count: (s) => s.records.totalKills,
  },
  {
    id: "kills100k",
    name: "屍山血海",
    text: "累計擊殺 100,000 名敵人",
    merit: 200,
    goal: 100000,
    count: (s) => s.records.totalKills,
  },
  {
    id: "forms10",
    name: "魂晶學徒",
    text: "進化出 10 種不同的武器型態",
    merit: 60,
    goal: 10,
    count: (s) => s.codex.forms.length,
  },
  {
    id: "forms30",
    name: "魂晶大師",
    text: "進化出 30 種不同的武器型態",
    merit: 150,
    goal: 30,
    count: (s) => s.codex.forms.length,
  },
  {
    id: "soldiers12",
    name: "八方來援",
    text: "招募過 12 種不同的兵種",
    merit: 60,
    goal: 12,
    count: (s) => s.codex.soldiers.length,
  },
  {
    id: "level40",
    name: "百戰之身",
    text: "單局達到 40 級",
    merit: 60,
    goal: 1,
    count: feat((r) => r.level >= 40),
  },
  {
    id: "kills2500",
    name: "以一敵千",
    text: "單局擊殺 2,500 名敵人",
    merit: 80,
    goal: 1,
    count: feat((r) => r.kills >= 2500),
  },
  {
    id: "endless20",
    name: "永夜行軍",
    text: "在無盡模式存活 20 分鐘",
    merit: 100,
    goal: 1,
    count: feat((r) => r.endless && r.seconds >= 1200),
  },
  {
    id: "cursed",
    name: "以身試咒",
    text: "在無盡模式一局接受 2 項詛咒",
    merit: 80,
    goal: 1,
    count: feat((r) => r.endless && r.curses >= 2),
  },
  { id: "rank1", name: "再揚戰旗", text: "在任一戰場通過一階", merit: 60, goal: 1, count: highestRank },
  {
    id: "rank5",
    name: "不倒之旗",
    text: "在任一戰場通過五階",
    merit: 250,
    goal: MAX_RANK,
    count: highestRank,
  },
  {
    id: "daily1",
    name: "今日之戰",
    text: "贏得一次每日挑戰",
    merit: 60,
    goal: 1,
    count: (s) => s.daily.wins,
  },
  {
    id: "daily7",
    name: "七日烽火",
    text: "在 7 個不同的日子完成每日挑戰",
    merit: 150,
    goal: 7,
    count: (s) => s.daily.days,
  },
  {
    id: "legacyRaise",
    name: "薪火相傳",
    text: "升起一面倒下的殘旗",
    merit: 40,
    goal: 1,
    count: feat((r) => r.legacy?.raised === true),
  },
  {
    id: "legacyWin",
    name: "捲土重來",
    text: "在升起殘旗的那一局獲勝",
    merit: 120,
    goal: 1,
    count: feat((r) => r.won && r.legacy?.raised === true),
  },
  {
    id: "tower3",
    name: "初登高塔",
    text: "一局內通過通天塔 3 層",
    merit: 80,
    goal: 3,
    count: highestFloor,
  },
  {
    id: "tower7",
    name: "凌雲之志",
    text: "一局內通過通天塔 7 層",
    merit: 160,
    goal: 7,
    count: highestFloor,
  },
  {
    id: "tower12",
    name: "通天之人",
    text: "一局內通過通天塔 12 層",
    merit: 300,
    goal: 12,
    count: highestFloor,
  },
];

export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
