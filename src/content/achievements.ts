import type { RunReport } from "../game/Session";
import type { SaveData } from "../meta/Progress";
import { COMING } from "./coming";
import { DOLL_IDS } from "./claw";
import { TABLES } from "./den";
import { BELL_ICON, DIE_FACES, TABLE_ICONS } from "./denIcons";
import type { EnemyId } from "./enemies";
import { FUSION_ICONS } from "./fusionIcons";
import { FORGE_TOP, GEAR_SLOTS } from "./gear";
import { GEAR_ICONS, MATERIAL_ICONS } from "./gearIcons";
import { GUEST_HEROES, HERO_IDS, STORY_HEROES } from "./heroes";
import { FLAME_ICON, HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "./icons";
import { TORN_FLAG } from "./legacy";
import { RIVAL, RIVAL_ICON } from "./rivals";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { BLACK_FLAG, MENU_ICONS, recoloured } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import { COLOSSUS_IDS } from "./colossi";
import { STORY_GENERALS, WHITE_FLAG } from "./generals";
import { HORSESHOE, STORY_MOUNTS } from "./mounts";
import { OMEN_IDS } from "./omens";
import { ARENA_ICON, CROWD_ICON, CROWN_OF_LAUREL } from "./arenaIcons";
import { ART_ICONS, PREY_ARROW, THRONE_ICON } from "./throneIcons";
import { SAND, SAND_GRADES, SAND_NAME } from "./sand";
import { RAID_GRADES, RAID_NAME } from "./raid";
import { FIRE_ICON, RAID_ICON } from "./raidIcons";
import { DRUM_ICON, LINEUP_ICON, SAND_ICON, TACTIC_ICONS } from "./sandIcons";
import { GRADES } from "./throne";
import { SCENE_ICONS } from "./fateIcons";
import { SCENE_IDS, sceneOf } from "./fates";
import { CHANCE_ICON, HORNS_ICON, MARCH_ICON, REST_ICONS } from "./marchIcons";
import { FAN_ICON } from "./ployIcons";
import { PLOY_IDS } from "./ploys";
import { MAX_RANK, PLAIN_RANKS } from "./ranks";
import { RIFT_COIN, RIFT_ICON } from "./riftIcons";
import { RIFT_IDS } from "./rifts";
import { LETTER_ICON } from "./letterIcons";
import { TALE_ICONS, TALES_ICON } from "./taleIcons";
import { TALE, TALES_NAME } from "./tales";
import { SCHOOL_ICONS } from "./schoolIcons";
import { SCHOOL_IDS } from "./schools";
import { STORY_SECRETS } from "./secrets";
import { STAGE_IDS, stageDef } from "./stages";

/** What stands on an achievement's tile: a drawing, or the likeness of the enemy it was won over. */
export type AchievementArt = PixelArt | { enemy: EnemyId };

export interface Achievement {
  id: string;
  name: string;
  art: AchievementArt;
  text: string;
  merit: number;
  /**
   * How far along it is, out of `goal`, from the save after the run was booked (and the run itself
   * for feats done within one).
   */
  goal: number;
  count: (save: SaveData, run: RunReport | null) => number;
  /** Only a run there can bring it: a night on the throne (換你當魔王), at the table (沙盤推演), or by the fire (夜襲營地). */
  only?: "throne" | "sand" | "raid";
}

/** A feat within one run: all or nothing. */
const feat =
  (test: (run: RunReport) => boolean): Achievement["count"] =>
  (_save, run) =>
    run && test(run) ? 1 : 0;

/** How many of the kinds of stratagem have been seen through. */
const schemes = (save: SaveData) => Object.values(save.ploys.played).filter(({ seen }) => seen > 0).length;

/**
 * How many of `these` are among those the save knows. What asks for every giant, general or secret means
 * those of the story's battlefields: it was reached when there were no others, and must stay true.
 */
const among = <T>(these: readonly T[], known: readonly T[]) =>
  these.filter((id) => known.includes(id)).length;

/** The stories that have been brought to their end, with so many medals or more. */
const told = (save: SaveData, medals = 1) =>
  Object.values(save.tales.best).filter((best) => best.medals >= medals).length;

const highestRank = (save: SaveData) => Math.max(0, ...Object.values(save.ranks));

const highestFloor = (save: SaveData) => Math.max(0, ...Object.values(save.tower.best));

/** Goals across runs. Reaching one pays merit once, booked with the run that did it. */
const ALL: readonly Achievement[] = [
  {
    id: "firstRun",
    name: "扛起殘旗",
    art: TORN_FLAG,
    text: "完成第一次出征",
    merit: 20,
    goal: 1,
    count: (s) => s.records.runs,
  },
  ...STAGE_IDS.map((stage) => ({
    id: `clear:${stage}`,
    name: `收復${stageDef(stage).name}`,
    art: { enemy: stageDef(stage).finalBoss },
    text: `在${stageDef(stage).name}獲勝`,
    merit: 50,
    goal: 1,
    count: (s: SaveData) => (s.cleared.includes(stage) ? 1 : 0),
  })),
  {
    id: "allHeroes",
    name: "五旗同心",
    art: HUD_ICONS.crown,
    text: "用起初的七位英雄各獲勝一次",
    merit: 200,
    goal: STORY_HEROES.length,
    count: (s) => among(STORY_HEROES, s.heroWins),
  },
  {
    id: "guestHeroes",
    name: "化敵為友",
    art: recoloured(HUD_ICONS.crown, { y: 0x9fe0ff, o: 0x3f7ac0 }),
    text: "用劍舞者、爆破師與撥弦者各獲勝一次",
    merit: 200,
    goal: GUEST_HEROES.length,
    count: (s) => among(GUEST_HEROES, s.heroWins),
  },
  {
    id: "firstSchool",
    name: "另闢蹊徑",
    art: SCHOOL_ICONS.draw,
    text: "用任何一種流派獲勝",
    merit: 50,
    goal: 1,
    count: (s) => s.schoolWins.length,
  },
  {
    id: "someSchools",
    name: "博採眾長",
    art: SCHOOL_ICONS.oath,
    text: "用五種流派各獲勝一次",
    merit: 150,
    goal: 5,
    count: (s) => s.schoolWins.length,
  },
  {
    id: "allSchools",
    name: "開宗立派",
    art: SCHOOL_ICONS.guards,
    text: `用全部 ${SCHOOL_IDS.length} 種流派各獲勝一次`,
    merit: 300,
    goal: SCHOOL_IDS.length,
    count: (s) => s.schoolWins.length,
  },
  {
    id: "allSecrets",
    name: "尋秘者",
    art: MENU_ICONS.key,
    text: "發現從墓園到王城的每一個戰場秘密",
    merit: 150,
    goal: STORY_SECRETS.length,
    count: (s) => among(STORY_SECRETS, s.secrets),
  },
  {
    id: "allOmens",
    name: "觀天者",
    art: OMEN_ICONS.eclipse,
    text: "見過每一種天降異象",
    merit: 100,
    goal: OMEN_IDS.length,
    count: (s) => s.omens.length,
  },
  {
    id: "ploy",
    name: "洞若觀火",
    art: FAN_ICON,
    text: "識破敵方軍師的一條計策",
    merit: 30,
    goal: 1,
    count: schemes,
  },
  {
    id: "allPloys",
    name: "將計就計",
    art: recoloured(FAN_ICON, { w: 0xffe08a, g: 0xc8862c }),
    text: "識破過每一條計策",
    merit: 150,
    goal: PLOY_IDS.length,
    count: schemes,
  },
  {
    id: "ploys3",
    name: "算無遺策",
    art: recoloured(FAN_ICON, { w: 0x9fe0ff, g: 0x3f7ac0 }),
    text: "一局識破三條計策並獲勝",
    merit: 120,
    goal: 1,
    count: feat((r) => r.won && (r.ploys ?? []).filter(({ outcome }) => outcome === "seen").length >= 3),
  },
  {
    id: "march",
    name: "萬里長征",
    art: MARCH_ICON,
    text: "走完一次遠征",
    merit: 100,
    goal: 1,
    count: (s) => s.march.wins,
  },
  {
    id: "marchWalk",
    name: "千里之行",
    art: HORNS_ICON,
    text: "遠征累計走過 60 站",
    merit: 120,
    goal: 60,
    count: (s) => s.march.walked,
  },
  {
    id: "marchFast",
    name: "過營不入",
    art: recoloured(REST_ICONS.fire, { r: 0x5a5f70, o: 0x7a8092, y: 0xa8b0c0, w: 0xc8d0dc }),
    text: "一次都不紮營，走完一次遠征",
    merit: 150,
    goal: 1,
    count: feat((r) => r.won && r.march !== undefined && r.march.path.every(({ kind }) => kind !== "camp")),
  },
  {
    id: "fate",
    name: "萍水相逢",
    art: SCENE_ICONS.lantern,
    text: "在遠征的路上遇見一個人，或一件怪事",
    merit: 30,
    goal: 1,
    count: (s) => s.fates.length,
  },
  {
    id: "allFates",
    name: "閱盡千帆",
    art: CHANCE_ICON,
    text: "遠征路上的每一種奇遇都遇過",
    merit: 150,
    goal: SCENE_IDS.length,
    count: (s) => new Set(s.fates.map(sceneOf)).size,
  },
  {
    id: "arena",
    name: "鏡中稱王",
    art: ARENA_ICON,
    text: "打贏鏡中擂台的十個回合",
    merit: 100,
    goal: 1,
    count: (s) => s.arena.wins,
  },
  {
    id: "arenaVows",
    name: "作繭不縛",
    art: CROWN_OF_LAUREL,
    text: "立下三條自縛，打贏鏡中擂台",
    merit: 150,
    goal: 3,
    count: (s) => Math.max(0, ...Object.values(s.arena.best).map(({ leaves }) => leaves)),
  },
  {
    id: "arenaCheers",
    name: "滿堂喝采",
    art: CROWD_ICON,
    text: "在鏡中擂台一局博得 15 次歡呼",
    merit: 80,
    goal: 1,
    count: feat((r) => (r.arena?.cheers ?? 0) >= 15),
  },
  {
    id: "throne",
    name: "一夜之主",
    art: THRONE_ICON,
    text: "坐上寶座，在天亮以前打倒來犯的英雄",
    merit: 80,
    goal: 1,
    count: (s) => s.throne.wins,
    only: "throne",
  },
  {
    id: "thronePerson",
    name: "御駕親征",
    art: recoloured(THRONE_ICON, { v: 0xc8303c, u: 0x7a1a2a, p: 0xffb0a0 }),
    text: "離開寶座親自上場，並在那時打倒英雄",
    merit: 100,
    goal: 1,
    count: feat((r) => r.throne?.inPerson === true),
    only: "throne",
  },
  {
    id: "throneEarly",
    name: "不見四更",
    art: ART_ICONS.graves,
    text: `不等四更，就打倒「${GRADES[1].name}」以上的英雄`,
    merit: 120,
    goal: 1,
    count: feat((r) => r.throne !== undefined && r.throne.felled && r.throne.watch < 3 && r.throne.grade > 0),
    only: "throne",
  },
  {
    id: "throneLegend",
    name: "傳奇落幕",
    art: recoloured(HUD_ICONS.crown, { y: 0xb06af0, o: 0x5a2a96, r: 0xffd45a }),
    text: `打倒「${GRADES[2].name}」的英雄`,
    merit: 150,
    goal: 1,
    count: feat((r) => r.throne !== undefined && r.throne.felled && r.throne.grade === 2),
    only: "throne",
  },
  {
    id: "throneAll",
    name: "獵盡群英",
    art: PREY_ARROW,
    text: "坐在寶座上，把每一位英雄都打倒過",
    merit: 200,
    goal: HERO_IDS.length,
    count: (s) => Object.keys(s.throne.best).length,
    only: "throne",
  },
  {
    id: "sand",
    name: "紙上談兵",
    art: SAND_ICON,
    text: `在${SAND_NAME}破盡十陣`,
    merit: 80,
    goal: 1,
    count: (s) => s.sand.wins,
    only: "sand",
  },
  {
    id: "sandOnce",
    name: "一氣呵成",
    art: DRUM_ICON,
    text: "一次也不重擺，破盡十陣",
    merit: 120,
    goal: 1,
    count: feat((r) => r.sand !== undefined && r.sand.broken >= SAND.waves && r.sand.retries === 0),
    only: "sand",
  },
  {
    id: "sandStars",
    name: "三星拱月",
    art: LINEUP_ICON,
    text: "沙盤上同時站著三名 ★3 的兵",
    merit: 100,
    goal: 1,
    count: feat((r) => (r.sand?.lineup.filter(({ star }) => star >= 3).length ?? 0) >= 3),
    only: "sand",
  },
  {
    id: "sandGod",
    name: "運籌帷幄",
    art: recoloured(SAND_ICON, { r: 0xffce50, b: 0x8a5ad8, m: 0x3a2a5a }),
    text: `在「${SAND_GRADES[2].name}」破盡十陣`,
    merit: 200,
    goal: 1,
    count: (s) => s.sand.won[2],
    only: "sand",
  },
  {
    id: "sandAll",
    name: "眾將獻策",
    art: TACTIC_ICONS.scouts,
    text: "帶每一位英雄上沙盤，都破過至少五陣",
    merit: 150,
    goal: HERO_IDS.length,
    count: (s) => Object.values(s.sand.far).filter((far) => Math.max(...far) >= 5).length,
    only: "sand",
  },
  {
    id: "raid",
    name: "長夜將盡",
    art: RAID_ICON,
    text: `在${RAID_NAME}守住營火，直到天亮`,
    merit: 80,
    goal: 1,
    count: (s) => s.raid.wins,
    only: "raid",
  },
  {
    id: "raidChief",
    name: "擒賊擒王",
    art: HUD_ICONS.crown,
    text: "五更天打倒帶頭的頭目，守到天亮",
    merit: 100,
    goal: 1,
    count: feat((r) => r.raid?.won === true && r.raid.felled),
    only: "raid",
  },
  {
    id: "raidStands",
    name: "不倒之人",
    art: FIRE_ICON,
    text: "一次也沒被抬回營火，守到天亮",
    merit: 120,
    goal: 1,
    count: feat((r) => r.raid?.won === true && r.raid.carried === 0),
    only: "raid",
  },
  {
    id: "raidWhole",
    name: "固若金湯",
    art: recoloured(RAID_ICON, { w: 0x8a98ac, W: 0x4e5a6e }),
    text: "天亮時，營地裡沒有一處倒下",
    merit: 150,
    goal: 1,
    count: feat((r) => r.raid?.won === true && r.raid.stood.length >= r.raid.posts),
    only: "raid",
  },
  {
    id: "raidAll",
    name: "群魔退散",
    art: recoloured(RAID_ICON, { m: 0xc890ff, f: 0x6426c4, F: 0xa464ff, y: 0xeed4ff }),
    text: `守過「${RAID_GRADES[2].name}」`,
    merit: 200,
    goal: 1,
    count: (s) => s.raid.won[2],
    only: "raid",
  },
  {
    id: "tale",
    name: "話說當年",
    art: TALES_ICON,
    text: `把一段「${TALES_NAME}」說到結局`,
    merit: 60,
    goal: 1,
    count: (save) => told(save),
  },
  {
    id: "taleBest",
    name: "一字不漏",
    art: TALE_ICONS.blademaster,
    text: `在一段「${TALES_NAME}」拿到 ${TALE.merit.length} 枚勳章`,
    merit: 100,
    goal: 1,
    count: (save) => told(save, TALE.merit.length),
  },
  {
    id: "taleAll",
    name: "英雄譜",
    art: TALE_ICONS.banner,
    text: "每一位英雄的外傳，都說到結局",
    merit: 300,
    goal: HERO_IDS.length,
    count: (save) => told(save),
  },
  {
    id: "taleMedals",
    name: "滿篇星光",
    art: TALE_ICONS.harpist,
    text: "每一位英雄的外傳，都拿到三枚勳章",
    merit: 600,
    goal: HERO_IDS.length,
    count: (save) => told(save, TALE.merit.length),
  },
  {
    id: "letter",
    name: "有來有往",
    art: LETTER_ICON,
    text: "勝過一封別人下的戰書",
    merit: 100,
    goal: 1,
    count: (save) => save.letters.won,
  },
  {
    id: "letters",
    name: "來者不拒",
    art: LETTER_ICON,
    text: "勝過十封不同的戰書",
    merit: 300,
    goal: 10,
    count: (save) => save.letters.won,
  },
  {
    id: "colossus",
    name: "千軍一體",
    art: HUD_ICONS.wall,
    text: "讓全軍合體成一尊化身",
    merit: 30,
    goal: 1,
    count: (s) => s.colossi.length,
  },
  {
    id: "allColossi",
    name: "七像齊聚",
    art: OMEN_ICONS.mountain,
    text: "召喚過每一個陣營的化身",
    merit: 150,
    goal: COLOSSUS_IDS.length,
    count: (s) => s.colossi.length,
  },
  {
    id: "mount",
    name: "馭獸者",
    art: HORSESHOE,
    text: "騎上一隻被打倒的菁英巨獸",
    merit: 30,
    goal: 1,
    count: (s) => s.mounts.length,
  },
  {
    id: "allMounts",
    name: "五獸歸心",
    art: recoloured(HORSESHOE, { g: 0x6ab0ff, w: 0xe0f2ff, d: 0x2c5cb8, k: 0x08102c }),
    text: "騎過從墓園到王城的每一種巨獸",
    merit: 150,
    goal: STORY_MOUNTS.length,
    count: (s) => among(STORY_MOUNTS, s.mounts),
  },
  {
    id: "rescued",
    name: "過命的交情",
    art: recoloured(HORSESHOE, { g: 0xff7a6a, w: 0xffe0d8, d: 0xa82c2c, k: 0x2c0808 }),
    text: "被自己馴服的坐騎接走，還贏下那一局",
    merit: 120,
    goal: 1,
    count: feat((r) => r.won && (r.rescues ?? 0) > 0),
  },
  {
    id: "allTamed",
    name: "獸王",
    art: recoloured(HORSESHOE, { g: 0x7fd18a, w: 0xe0ffe4, d: 0x2c7a3c, k: 0x08200c }),
    text: "馴服從墓園到王城的每一種巨獸",
    merit: 200,
    goal: STORY_MOUNTS.length,
    count: (s) => among(STORY_MOUNTS, s.stable.tamed),
  },
  {
    id: "general",
    name: "不打不相識",
    art: WHITE_FLAG,
    text: "收一名被打倒的小頭目為將",
    merit: 30,
    goal: 1,
    count: (s) => s.generals.length,
  },
  {
    id: "allGenerals",
    name: "五虎上將",
    art: recoloured(WHITE_FLAG, { k: 0x2a1600, b: 0x8a4a1c, w: 0xffc84a, s: 0xc8820e }),
    text: "從墓園到王城，每一名小頭目都曾為你效力",
    merit: 150,
    goal: STORY_GENERALS.length,
    count: (s) => among(STORY_GENERALS, s.generals),
  },
  {
    id: "rift",
    name: "別有洞天",
    art: RIFT_ICON,
    text: "走進一道異界裂縫",
    merit: 30,
    goal: 1,
    count: (s) => Object.keys(s.rifts).length,
  },
  {
    id: "allRifts",
    name: "異界稱雄",
    art: recoloured(RIFT_ICON, { v: 0xffc84a, d: 0x8a4a1c }),
    text: "在每一個異界都拿到三顆星",
    merit: 150,
    goal: 3 * RIFT_IDS.length,
    count: (s) => Object.values(s.rifts).reduce((sum, best) => sum + best.stars, 0),
  },
  {
    id: "bounties10",
    name: "賞金獵人",
    art: MENU_ICONS.wanted,
    text: "完成 10 張懸賞",
    merit: 100,
    goal: 10,
    count: (s) => s.board.done,
  },
  {
    id: "bounties50",
    name: "懸賞榜常客",
    art: MENU_ICONS.wanted,
    text: "完成 50 張懸賞",
    merit: 300,
    goal: 50,
    count: (s) => s.board.done,
  },
  {
    id: "kills10k",
    name: "萬軍突圍",
    art: HUD_ICONS.skull,
    text: "累計擊殺 10,000 名敵人",
    merit: 60,
    goal: 10000,
    count: (s) => s.records.totalKills,
  },
  {
    id: "kills100k",
    name: "屍山血海",
    art: recoloured(HUD_ICONS.skull, { w: 0xf0685a }),
    text: "累計擊殺 100,000 名敵人",
    merit: 200,
    goal: 100000,
    count: (s) => s.records.totalKills,
  },
  {
    id: "forms10",
    name: "魂晶學徒",
    art: WEAPON_ICONS.arcane,
    text: "進化出 10 種不同的武器型態",
    merit: 60,
    goal: 10,
    count: (s) => s.codex.forms.length,
  },
  {
    id: "forms30",
    name: "魂晶大師",
    art: FUSION_ICONS.constellation,
    text: "進化出 30 種不同的武器型態",
    merit: 150,
    goal: 30,
    count: (s) => s.codex.forms.length,
  },
  {
    id: "soldiers12",
    name: "八方來援",
    art: SYNERGY_ICONS.guardian,
    text: "招募過 12 種不同的兵種",
    merit: 60,
    goal: 12,
    count: (s) => s.codex.soldiers.length,
  },
  {
    id: "level40",
    name: "百戰之身",
    art: PASSIVE_ICONS.learning,
    text: "單局達到 40 級",
    merit: 60,
    goal: 1,
    count: feat((r) => r.level >= 40),
  },
  {
    id: "kills2500",
    name: "以一敵千",
    art: PASSIVE_ICONS.drill,
    text: "單局擊殺 2,500 名敵人",
    merit: 80,
    goal: 1,
    count: feat((r) => r.kills >= 2500),
  },
  {
    id: "endless20",
    name: "永夜行軍",
    art: MENU_ICONS.infinity,
    text: "在無盡模式存活 20 分鐘",
    merit: 100,
    goal: 1,
    count: feat((r) => r.endless && r.seconds >= 1200),
  },
  {
    id: "cursed",
    name: "以身試咒",
    art: FLAME_ICON,
    text: "在無盡模式一局接受 2 項詛咒",
    merit: 80,
    goal: 1,
    count: feat((r) => r.endless && r.curses >= 2),
  },
  {
    id: "rank1",
    name: "再揚戰旗",
    art: MENU_ICONS.flag,
    text: "在任一戰場通過一階",
    merit: 60,
    goal: 1,
    count: highestRank,
  },
  {
    id: "rank5",
    name: "不倒之旗",
    art: recoloured(MENU_ICONS.flag, { r: 0xe8b84a, y: 0xfff6d8 }),
    text: "在任一戰場通過五階",
    merit: 250,
    goal: PLAIN_RANKS,
    count: highestRank,
  },
  {
    id: "rank10",
    name: "黑旗之主",
    art: BLACK_FLAG,
    text: "在任一戰場通過十階",
    merit: 600,
    goal: MAX_RANK,
    count: highestRank,
  },
  {
    id: "daily1",
    name: "今日之戰",
    art: MENU_ICONS.calendar,
    text: "贏得一次每日挑戰",
    merit: 60,
    goal: 1,
    count: (s) => s.daily.wins,
  },
  {
    id: "daily7",
    name: "七日烽火",
    art: recoloured(MENU_ICONS.calendar, { r: 0xe8b84a }),
    text: "在 7 個不同的日子完成每日挑戰",
    merit: 150,
    goal: 7,
    count: (s) => s.daily.days,
  },
  {
    id: "legacyRaise",
    name: "薪火相傳",
    art: TORN_FLAG,
    text: "升起一面倒下的殘旗",
    merit: 40,
    goal: 1,
    count: feat((r) => r.legacy?.raised === true),
  },
  {
    id: "legacyWin",
    name: "捲土重來",
    art: MENU_ICONS.trophy,
    text: "在升起殘旗的那一局獲勝",
    merit: 120,
    goal: 1,
    count: feat((r) => r.won && r.legacy?.raised === true),
  },
  {
    id: "rival1",
    name: "雪恥",
    art: RIVAL_ICON,
    text: "打倒一名宿敵",
    merit: 60,
    goal: 1,
    count: (s) => s.rivals.beaten,
  },
  {
    id: "rival10",
    name: "恩怨兩清",
    art: recoloured(RIVAL_ICON, { b: 0xe8b84a }),
    text: "打倒 10 名宿敵",
    merit: 200,
    goal: 10,
    count: (s) => s.rivals.beaten,
  },
  {
    id: "rivalTop",
    name: "養虎為患",
    art: recoloured(RIVAL_ICON, { b: 0x8c86a8, h: 0xc23a4a }),
    text: `打倒一名 Lv ${RIVAL.top} 的宿敵`,
    merit: 200,
    goal: 1,
    count: feat((r) => r.rival?.beaten === true && r.rival.found?.level === RIVAL.top),
  },
  {
    id: "tower3",
    name: "初登高塔",
    art: MENU_ICONS.tower,
    text: "一局內通過通天塔 3 層",
    merit: 80,
    goal: 3,
    count: highestFloor,
  },
  {
    id: "tower7",
    name: "凌雲之志",
    art: recoloured(MENU_ICONS.tower, { a: 0x6ac8f0, b: 0x2f7ab0 }),
    text: "一局內通過通天塔 7 層",
    merit: 160,
    goal: 7,
    count: highestFloor,
  },
  {
    id: "tower12",
    name: "通天之人",
    art: recoloured(MENU_ICONS.tower, { a: 0xffd878, b: 0xc8822a, s: 0xf4ead0 }),
    text: "一局內通過通天塔 12 層",
    merit: 300,
    goal: 12,
    count: highestFloor,
  },
  {
    id: "outfitted",
    name: "全副武裝",
    art: GEAR_ICONS.bulwark,
    text: "旗、甲、符各穿一件，打完一局",
    merit: 80,
    goal: GEAR_SLOTS.length,
    count: (save) => Object.keys(save.forge.worn).length,
  },
  {
    id: "legendary",
    name: "神兵天降",
    art: GEAR_ICONS.phoenix,
    text: "擁有一件傳說裝備",
    merit: 200,
    goal: 1,
    count: (save) => Number(save.forge.pieces.some((p) => p.quality === 3)),
  },
  {
    id: "masterSmith",
    name: "百鍊成鋼",
    art: MATERIAL_ICONS.hammer,
    text: `工匠升到 Lv ${FORGE_TOP}`,
    merit: 300,
    goal: FORGE_TOP,
    count: (save) => save.forge.level,
  },
  {
    id: "denRound",
    name: "初試手氣",
    art: TABLE_ICONS.dice,
    text: "賭坊的每一張檯子都玩過",
    merit: 40,
    goal: TABLES.length,
    count: (save) => TABLES.filter((id) => save.den.played[id]).length,
  },
  {
    id: "denTriple",
    name: "豹子",
    art: DIE_FACES[5],
    text: "骰盅押豹子，開出豹子",
    merit: 100,
    goal: 1,
    count: (save) => save.den.triples,
  },
  {
    id: "denGate",
    name: "魔王開口",
    art: TABLE_ICONS.pachinko,
    text: "小鋼珠的大門開過 5 次",
    merit: 60,
    goal: 5,
    count: (save) => save.den.gates,
  },
  {
    id: "denOutsider",
    name: "大冷門",
    art: TABLE_ICONS.race,
    text: "群魔賽跑押中 10 倍以上的冷門",
    merit: 80,
    goal: 1,
    count: (save) => save.den.outsiders,
  },
  {
    id: "denDoll",
    name: "第一隻娃娃",
    art: TABLE_ICONS.claw,
    text: "在賭坊得到一隻娃娃",
    merit: 30,
    goal: 1,
    count: (save) => save.den.dolls.length,
  },
  {
    id: "denPair",
    name: "一爪兩隻",
    art: TABLE_ICONS.claw,
    text: "夾娃娃機一次夾回兩隻以上",
    merit: 80,
    goal: 1,
    count: (save) => save.den.pairs,
  },
  {
    id: "denShelf",
    name: "娃娃收藏家",
    art: TABLE_ICONS.claw,
    text: "娃娃架上有 20 種娃娃",
    merit: 200,
    goal: 20,
    count: (save) => save.den.dolls.length,
  },
  {
    id: "denEverybody",
    name: "全員到齊",
    art: TABLE_ICONS.claw,
    text: `集滿 ${DOLL_IDS.length} 種娃娃`,
    merit: 500,
    goal: DOLL_IDS.length,
    count: (save) => save.den.dolls.length,
  },
  {
    id: "denRain",
    name: "金雨",
    art: BELL_ICON,
    text: "推金山推下 3 個金鈴",
    merit: 60,
    goal: 3,
    count: (save) => save.den.rains,
  },
  {
    id: "denSpender",
    name: "千金散盡",
    art: RIFT_COIN,
    text: "在賭坊一共押出 50,000 戰功",
    merit: 100,
    goal: 50_000,
    count: (save) => save.den.staked,
  },
];
export const ACHIEVEMENTS = ALL.filter((a) => !COMING.achievements.has(a.id));

export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
