import { RIVAL_ICON, STOLEN_ARTS, TITLES, type Rival } from "../content/rivals";
import { FUSION_ICONS } from "../content/fusionIcons";
import { FUSION_IDS, fusionDef, type FusionId } from "../content/fusions";
import { FACTIONS, SOLDIERS, STAR_TRAITS, type FactionId, type SoldierId } from "../content/army";
import { COLOSSI, COLOSSUS_IDS } from "../content/colossi";
import { formInfo, formsOf, type FormId } from "../content/evolutions";
import { HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "../content/icons";
import { HERO_IDS, heroDef, HEROES, type HeroId } from "../content/heroes";
import { formIcon, PASSIVE_ICONS, WEAPON_ICONS } from "../content/loadoutIcons";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { GEAR_IDS, GEAR_SLOTS, gearDef, QUALITIES, type Quality, type WornGear } from "../content/gear";
import { GEAR_ICONS } from "../content/gearIcons";
import { ENEMY_ARTS, type Art, type ArtKind } from "../content/enemyArts";
import type { FoeScene } from "./FoeShow";
import { FOREST_CROWD_SHOWS } from "./forestShows";
import { FROST_BOSS_SHOWS } from "./frostBossShows";
import { FROST_CROWD_SHOWS } from "./frostCrowdShows";
import type { FrostPlay } from "./FrostShow";
import { FROST_LAND_SHOWS } from "./frostLandShows";
import { GENERAL_ICONS } from "../content/generalIcons";
import { GENERAL_IDS, generalName, GENERALS, WHITE_FLAG, type GeneralId } from "../content/generals";
import { HORSESHOE, MOUNT_IDS, mountName, MOUNTS, type MountId } from "../content/mounts";
import { OMEN_ICONS } from "../content/omenIcons";
import { SCENE_ICONS } from "../content/fateIcons";
import { SCENE_IDS, sceneDef, type SceneId } from "../content/fates";
import { CHANCE_ICON } from "../content/marchIcons";
import { OMEN_IDS, OMENS, type OmenId } from "../content/omens";
import { BAG_ICONS, FAN_ICON, PLOY_ICONS } from "../content/ployIcons";
import { BAG_IDS, BAGS, PLOY_IDS, PLOYS, type BagId, type PloyId } from "../content/ploys";
import { RIFT_ICON, RIFT_ICONS } from "../content/riftIcons";
import { countText, RIFT_IDS, RIFTS, type RiftId } from "../content/rifts";
import { stageEnemies } from "../content/stageEnemies";
import { STAGE_IDS, STAGES, type StageId } from "../content/stages";
import { FOREST_NIGHT } from "../content/lands/forest/land";
import { SNOW_PEAK } from "../content/lands/frost/icon";
import { FROST_NIGHT } from "../content/lands/frost/land";
import { MENU_ICONS } from "../content/menuIcons";
import { RELICS } from "../content/relics";
import { SCHOOL_ICONS } from "../content/schoolIcons";
import { SCHOOL_IDS, SCHOOLS, type SchoolId } from "../content/schools";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { TURN_IDS, TURNS, type TurnId } from "../content/affixes";
import { TURN_ICONS } from "../content/affixIcons";
import { inWords } from "../content/chronicle";
import { THRONE_NAME } from "../content/throne";
import { THRONE_ICON } from "../content/throneIcons";
import type { CueName } from "../game/cues";
import type { ThronePlay } from "./ThroneShow";
import { THRONE_SHOWS } from "./throneShows";

/**
 * What the gallery (fx-preview.html) shows: one small battlefield per skill. Weapons and soldiers
 * simply fight; what only happens now and then in a run (a heal, an awakening, a level-up) is
 * announced on a loop. Names and texts come from the game's own content, so they cannot drift apart.
 */

/** A moment announced `t` seconds into a loop, `x`, `z` metres from whoever it happens to. */
export interface Beat {
  t: number;
  cue: CueName;
  /** Who it happens to: the hero, unless a soldier. */
  on?: "soldier";
  x?: number;
  z?: number;
  size?: number;
  value?: number;
}

export interface Show {
  id: string;
  name: string;
  text: string;
  icon?: PixelArt;
  /** Who fights here, if not the commander. */
  hero?: HeroId;
  /** …and by which way of theirs (流派). */
  school?: SchoolId;
  /** The hero's weapon, at its top level (or at this one). */
  weapon?: { id: WeaponId; form?: FormId };
  level?: number;
  /** Or a fused skill of theirs. */
  fusion?: FusionId;
  /** 質變: what a line of the equipment has made of the weapon. */
  turn?: TurnId;
  /** The battlefield whose evening, night and morning go by here. */
  sky?: StageId;
  /** What 霜嶺雪原's own land does here. */
  frost?: FrostPlay;
  /** Where on it the hero stands (its middle, unless said). */
  at?: readonly [x: number, z: number];
  /** An omen that holds here, over and over (it needs soldiers too). */
  omen?: OmenId;
  /** A stratagem the hero sees through, over and over (it needs soldiers too). */
  ploy?: PloyId;
  /** Or one of the bags that are won that way, whose need arises over and over. */
  bag?: BagId;
  /** 換你當魔王: what is played against the hero, over and over. */
  throne?: ThronePlay;
  /** A giant that kneels here and is ridden, over and over (it needs soldiers too). */
  mount?: MountId;
  /** It is the hero's own, and comes running for them (馴獸師). */
  own?: boolean;
  /** A beaten mini-boss who kneels here and then fights for the hero, over and over (it needs soldiers too). */
  general?: GeneralId;
  /** A world behind 異界裂縫 that the hero plays, over and over. */
  rift?: RiftId;
  /** 奇遇: whom the hero meets by the road. */
  meeting?: SceneId;
  /** An enemy that attacks the hero, over and over (or, in a rift, the one who dreams it). */
  foe?: EnemyId;
  /** …and how, if there is more to it than one who comes on and strikes. */
  scene?: FoeScene;
  /** 宿敵, who goes for the hero with what he took from them. */
  rival?: Rival;
  /** 裝備 the hero wears. */
  gear?: readonly WornGear[];
  /** The soldiers melt into their faction's giant, over and over. */
  colossus?: FactionId;
  /** Who stands with the hero, each at ★3. */
  soldiers?: readonly SoldierId[];
  /** …who take a blow every now and then: what they do is about that. */
  bruised?: true;
  beats?: { every: number; list: readonly Beat[] };
  /** Enemies kept on the field. */
  crowd: number;
  /** How much more of the field than usual is in the picture (1: a card's own width). */
  wide?: number;
  /** How tough they are (1: as seven minutes into a run). */
  tough?: number;
  /** The hero keeps running (what trails behind them needs that). (a number: this many metres wide to either side) */
  runs?: boolean | number;
}

export interface Section {
  id: string;
  name: string;
  icon?: PixelArt;
  shows: Show[];
}

const CROWD = 26;

function weaponSection(id: WeaponId): Section {
  const { name, describe } = WEAPONS[id];
  // (Who paints with their own way has to go round for it: 潑墨揮毫 in circles small enough to close.)
  const base = { crowd: CROWD, runs: id === "brush" ? 2.6 : id === "trail" };
  return {
    id,
    name,
    icon: WEAPON_ICONS[id],
    shows: [
      { ...base, id: `${id}-base`, name, text: describe(1), icon: WEAPON_ICONS[id], weapon: { id } },
      ...formsOf(id).map((form): Show => {
        const info = formInfo(id, form);
        return {
          ...base,
          id: form,
          name: info.name,
          text: info.blurb,
          icon: formIcon(id, form),
          weapon: { id, form },
        };
      }),
    ],
  };
}

function soldierShow(id: SoldierId): Show {
  const { name, role } = SOLDIERS[id];
  const [two, three] = STAR_TRAITS[id];
  return {
    id,
    name: `${name} ★3`,
    text: `${two.name}：${two.text}。${three.name}：${three.text}。`,
    // Someone for a healer or a drummer to help.
    soldiers: role === "support" ? [id, "footman", "footman"] : [id],
    ...((id === "orcBrute" || id === "leafSeer") && { bruised: true }),
    crowd: 18,
  };
}

/** 質變: each on a skill that shows it well. */
const TURNED: Readonly<Record<TurnId, WeaponId>> = {
  frost: "whirl",
  storm: "axe",
  blaze: "lance",
  burst: "arcane",
  vortex: "holy",
  leech: "shield",
  legion: "whirl",
  giant: "fireball",
  volley: "frost",
  gold: "chain",
};

const TURNED_SKILLS: Section = {
  id: "turns",
  name: "詞墜質變",
  icon: TURN_ICONS.vortex,
  shows: TURN_IDS.map((turn) => ({
    id: `turn-${turn}`,
    name: `${TURNS[turn].name}・${WEAPONS[TURNED[turn]].name}`,
    text: `${TURNS[turn].text}。`,
    icon: TURN_ICONS[turn],
    weapon: { id: TURNED[turn] },
    turn,
    ...(turn === "legion" && { soldiers: ["footman"] }),
    crowd: CROWD,
  })),
};

/** The same moment over and over. */
const loop = (every: number, ...list: Beat[]) => ({ every, list });

function awakening(id: PassiveId, every: number, ...list: Beat[]): Show {
  const { name, text } = PASSIVES[id].awakening;
  return { id: `awaken-${id}`, name, text, icon: PASSIVE_ICONS[id], beats: loop(every, ...list), crowd: 12 };
}

/** 「復生：兵種倒下時…」: a bond's skill has its name before the colon. */
const [REBIRTH, REBIRTH_TEXT] = FACTIONS.heaven.tiers[2].text.split("：");

/** A quiet spot, to see a moment by itself. */
const quiet = { crowd: 0, soldiers: ["footman"] as const };

const HEALING: Section = {
  id: "healing",
  name: "治療",
  shows: [
    {
      ...quiet,
      id: "heal",
      name: "治療",
      text: "牧師替傷勢最重的人補血；光環落在被治療的人腳下。",
      beats: loop(1.6, { t: 0.2, cue: "heal", on: "soldier" }, { t: 0.9, cue: "heal" }),
    },
    {
      ...quiet,
      id: "bloom",
      name: "綻放",
      text: "德魯伊回復範圍內所有兵種與英雄。",
      beats: loop(2.2, { t: 0.2, cue: "bloom", size: 4 }),
    },
    {
      ...awakening("medic", 2.4, { t: 0.2, cue: "firstAid", on: "soldier", size: 4 }),
      ...quiet,
      id: "firstAid",
    },
    {
      ...quiet,
      id: "soldierRevive",
      name: "兵種復活",
      text: "倒下的兵種回到隊伍。",
      beats: loop(2, { t: 0.2, cue: "soldierRevive", on: "soldier" }),
    },
    {
      ...quiet,
      id: "rebirth",
      name: REBIRTH,
      text: `${FACTIONS.heaven.name} ${FACTIONS.heaven.tiers[2].count} 人：${REBIRTH_TEXT}`,
      beats: loop(2, { t: 0.2, cue: "rebirth", on: "soldier" }),
    },
    { ...awakening("regen", 2.2, { t: 0.2, cue: "wellspring" }), ...quiet, id: "wellspring" },
    { ...awakening("lifesteal", 2.4, { t: 0.2, cue: "bloodRite" }), ...quiet, id: "bloodRite" },
    { ...awakening("vigor", 3.4, { t: 0.2, cue: "heroRally" }), ...quiet, id: "heroRally" },
  ],
};

const AWAKENINGS: Section = {
  id: "awakenings",
  name: "被動覺醒",
  shows: [
    {
      ...awakening("swift", 1.5, { t: 0.2, cue: "heroDodge", value: 0 }),
      runs: true,
    },
    awakening("armor", 1.4, { t: 0.2, cue: "thorns", size: 2.2 }),
    awakening("magnet", 2.4, { t: 0.2, cue: "gravity" }),
    awakening("haste", 1.6, { t: 0.2, cue: "echo" }),
    {
      ...awakening("armory", 2, { t: 0.2, cue: "brace", on: "soldier" }),
      soldiers: ["footman"],
    },
    {
      ...awakening("drill", 1.3, { t: 0.2, cue: "drillStrike", on: "soldier", x: 0.8 }),
      soldiers: ["footman"],
    },
    awakening(
      "keen",
      1.4,
      { t: 0.2, cue: "deadlyCrit", x: 1.8, z: -0.4 },
      { t: 0.9, cue: "deadlyCrit", x: -1.6, z: 0.8 },
    ),
    { ...awakening("warhorn", 2.6, { t: 0.2, cue: "warhorn" }), soldiers: ["footman", "footman"] },
  ],
};

const bond = (faction: keyof typeof FACTIONS, tier: number, every: number, ...list: Beat[]): Show => ({
  id: `bond-${faction}-${tier}`,
  name: `${FACTIONS[faction].name} ${FACTIONS[faction].tiers[tier].count} 人`,
  text: FACTIONS[faction].tiers[tier].text,
  beats: loop(every, ...list),
  crowd: 16,
  soldiers: ["footman"],
});

const BONDS: Section = {
  id: "bonds",
  name: "軍隊羈絆",
  shows: [
    bond("kingdom", 1, 2, { t: 0.2, cue: "shieldUp" }, { t: 0.2, cue: "shieldUp", on: "soldier" }),
    bond("kingdom", 2, 3, { t: 0.2, cue: "lastStand" }),
    bond(
      "demon",
      1,
      1.4,
      { t: 0.2, cue: "hellfire", x: 2, z: -0.6, size: 1.6 },
      { t: 0.7, cue: "hellfire", x: -2.2, z: 0.8, size: 1.6 },
    ),
    bond(
      "lizard",
      2,
      1.6,
      { t: 0.2, cue: "plague", x: 2.1, z: 0.6, size: 2.5 },
      { t: 0.8, cue: "plague", x: -1.8, z: -0.9, size: 2.5 },
    ),
    bond("heaven", 1, 2, { t: 0.2, cue: "smite", x: 2.2, z: 0.4, size: 2.5 }),
  ],
};

const FRENZY = HEROES.blademaster.trait;

const moment = (cue: CueName, every: number, name: string, text: string, x = 0): Show => ({
  id: cue,
  name,
  text,
  crowd: 0,
  beats: loop(every, { t: 0.2, cue, x }),
});

const MOMENTS: Section = {
  id: "moments",
  name: "關鍵時刻",
  shows: [
    moment("levelUp", 2.4, "升級", "經驗值滿了，選一項強化。"),
    moment("evolve", 3.2, "武器進化", "滿級的武器吸收魂晶，換成新的型態。"),
    moment("awaken", 3, "被動覺醒", "被動升到滿級，多出一項能力。"),
    moment("recruit", 2.2, "招募", "新的兵種加入軍隊。"),
    moment("merge", 2.6, "合成升星", "三名同星的兵種合成一名更強的。"),
    moment("relicDrop", 2.2, `${RELICS.generalStar.name}墜落`, "小頭目倒下時留下的將星。", 1.6),
    moment("promote", 2.8, "軍功晉升", "撿起將星，一名兵種直接升一星。"),
    moment("chestOpen", 2.4, "開啟寶箱", "擊倒精英留下的寶箱。", 1.6),
    moment("frenzy", 2.4, FRENZY.name, FRENZY.text),
    moment("eliteDeath", 2.6, "擊倒精英", "精英倒下時的爆散與靈光。", 1.6),
    moment("bossDeath", 3, "擊敗首領", "整局最盛大的一幕。", 1.6),
    moment("rivalFell", 3, "雪恥", "打倒過你的宿敵，倒在你面前。", 1.6),
    {
      ...moment("legacyRaised", 3.2, "殘旗再起", "升起上一支軍隊的殘旗：敵人被震退，遺志交到手上。", 1.6),
      beats: loop(
        5.2,
        { t: 0.2, cue: "legacyWake", x: 1.6, size: 3 },
        ...[0, 1, 2, 3, 4, 5].map((k): Beat => {
          const a = (k / 6) * Math.PI * 2;
          return { t: 0.35, cue: "shadeRise", x: 1.6 + 3 * Math.cos(a), z: 3 * Math.sin(a) };
        }),
        { t: 2.8, cue: "legacyRaised", x: 1.6, size: 7 },
      ),
    },
    moment("towerRise", 3.6, "通天塔升起", "無盡模式的第五關，擊敗篡位大法師之後。", 1.6),
    moment("starFall", 2.2, "墜星", "塔律「墜星」與恩賜「召星令」落下的星。", 1.6),
    moment("lawSplit", 2.4, "鏡影", "塔律「鏡影」：首領分裂的瞬間。", 1.6),
    moment("lawRise", 2.6, "輪迴", "塔律「輪迴」：首領再次站起。", 1.6),
    moment("shieldBreak", 2.2, "軍魂破盾", "塔律「軍魂」：兵種打破首領的護盾。", 1.6),
    moment("towerClear", 3, "通過一層", "光環一路擴散到場地邊緣。"),
  ],
};

/** Everything on the page, in order. */
function fusionShow(id: FusionId): Show {
  const { name, needs, text } = fusionDef(id);
  const parts = [...needs.weapons.map((w) => WEAPONS[w].name), PASSIVES[needs.passive].name];
  return {
    id: `fusion-${id}`,
    name,
    text: `${parts.join("＋")}：${text}`,
    icon: FUSION_ICONS[id],
    fusion: id,
    crowd: 26,
    // The rift opens along the way they go; the phoenix rises where a wide round closes.
    runs: id === "phoenixTrail" ? 2.6 : id === "abyssRift",
  };
}

/** A hero with the weapon they start with. */
export function heroShow(id: HeroId): Show {
  const { name, trait, weapon, raises, dances, kegs } = heroDef(id);
  return {
    id: `hero-${id}`,
    name: `${name}・${trait.name}`,
    text: `${trait.text}。`,
    icon: WEAPON_ICONS[weapon],
    hero: id,
    weapon: { id: weapon },
    soldiers: ["footman"],
    // Many have to fall, and near him, before anyone gets up again or leaves a powder keg.
    crowd: raises || kegs ? 38 : CROWD,
    tough: raises || kegs ? 0.12 : 1,
    // One round is what her chain closes in.
    runs: dances ? 1.55 : !raises,
  };
}

/** 流派: the same hero, gone another way. */
/** 流派 that are shown with more soldiers, and those that live on whoever falls. */
const SOLDIERLY: ReadonlySet<SchoolId> = new Set(["guards", "vanguard", "resolve", "anthem"]);
const FED: ReadonlySet<SchoolId> = new Set(["bones", "stitched", "forge"]);

export function schoolShow(id: SchoolId): Show {
  const { hero, name, text } = SCHOOLS[id];
  const { name: who, weapon } = heroDef(hero);
  return {
    id: `school-${id}`,
    name: `${name}・${who}`,
    text: `${text}。`,
    icon: SCHOOL_ICONS[id],
    hero,
    school: id,
    weapon: { id: weapon },
    level: 2,
    soldiers: SOLDIERLY.has(id) ? ["footman", "archer", "priest"] : ["footman"],
    // Where the fallen feed the rule, many have to fall.
    crowd: FED.has(id) ? 38 : CROWD,
    tough: FED.has(id) ? 0.12 : 1,
    // (His flags close into a ring once he comes round.)
    runs: id === "flags" ? 4.4 : id !== "guards",
  };
}

function omenShow(id: OmenId): Show {
  const { name, text, advice } = OMENS[id];
  return {
    id: `omen-${id}`,
    name,
    text: `${text}。${advice}。`,
    icon: OMEN_ICONS[id],
    omen: id,
    // Under 靜默 it would only hang there.
    weapon: id === "silence" ? undefined : { id: "whirl" },
    soldiers: ["footman"],
    crowd: 40,
    runs: true,
  };
}

/** 三十六計: how each is seen through. */
const SEEN_BY: Record<PloyId, string> = {
  feint: "鳥從另一側驚起，騎兵就從那裡來：離開他們的來路。",
  knife: "兩只箱子在呼吸，走向不動的那一只。",
  cicada: "六個裡只有一個有影子，走過去揪住他。",
  gate: "旗幟晃動的那一段最亂，從那裡衝出去。",
  fort: "鳥停在城牆上，城是空的；鳥在天上盤旋，門後就有伏兵。",
  chain: "先打倒拿火把的那一個，整排會跟著燒起來。",
  lure: "地上的圈就是營地，別踏出去；等他失去耐心，寶箱就是你的。",
  snake: "停下腳步，站兩秒半，蛇自己會露出來。",
  passage: "跟著裂縫看，站到它停下來的地方等。",
  shore: "離他們遠一點，等只剩幾個人站著，再去拿寶箱。",
};

function ployShow(id: PloyId): Show {
  const { no, name, text, tell } = PLOYS[id];
  return {
    id: `ploy-${id}`,
    name: `第${inWords(no)}計・${name}`,
    text: `${text}。「${tell}」：${SEEN_BY[id]}`,
    icon: PLOY_ICONS[id],
    ploy: id,
    // Only these two take a weapon.
    weapon: id === "gate" || id === "chain" ? { id: "whirl" } : undefined,
    soldiers: ["footman"],
    crowd: 0,
    wide: 1.6,
  };
}

function bagShow(id: BagId): Show {
  const { name, when, text } = BAGS[id];
  return {
    id: `bag-${id}`,
    name: `錦囊・${name}`,
    text: `${when}時自己打開：${text}。`,
    icon: BAG_ICONS[id],
    bag: id,
    ...(id === "king" ? { foe: "lichKing" } : { weapon: { id: "whirl" } }),
    soldiers: ["footman", "footman", "archer"],
    // 釜底抽薪 is for whoever has got into a tight spot.
    crowd: { flee: 30, king: 0, rise: 16, douse: 44 }[id],
  };
}

/** 天色: what each stage's night brings, as the caption tells it. */
const NIGHTS: Record<StageId, string> = {
  graveyard: "黃昏的長影、夜雨、巫妖王帶來的雪",
  abyss: "落灰遮住天光，入夜後地火從下方照上來",
  swamp: "一場大雨過後，螢火蟲在月光裡亮起來",
  heaven: "雲影掠過地面，晚霞之後是滿天星光",
  citadel: "殘陽下火星橫飛，決戰的那一夜下起雨",
  forest: FOREST_NIGHT,
  frost: FROST_NIGHT,
};

function skyShow(id: StageId): Show {
  return {
    id: `sky-${id}`,
    name: STAGES[id].name,
    text: `${NIGHTS[id]}。打倒首領，天就亮了。`,
    sky: id,
    crowd: 10,
    runs: true,
  };
}

function riftShow(id: RiftId): Show {
  const { name, goal, marks, master } = RIFTS[id];
  return {
    id: `rift-${id}`,
    name,
    text: `${goal}。${countText(id, marks.join("、"))} 各得一顆星。`,
    icon: RIFT_ICONS[id],
    rift: id,
    foe: master ? "lichKing" : undefined,
    crowd: 0,
    runs: true,
  };
}

function fateShow(id: SceneId): Show {
  const { name, text, choices } = sceneDef(id);
  return {
    id: `fate-${id}`,
    name,
    text: `${text} ${choices.map((choice) => choice.name).join("／")}。`,
    icon: SCENE_ICONS[id],
    meeting: id,
    crowd: 0,
  };
}

function mountShow(id: MountId): Show {
  const { trait, text } = MOUNTS[id];
  return {
    id: `mount-${id}`,
    name: `${mountName(id)}・${trait}`,
    text: `${text}。`,
    icon: HORSESHOE,
    mount: id,
    soldiers: ["footman"],
    crowd: 24,
    // Wide enough for 衝鋒 to come up to speed.
    runs: 9,
  };
}

function generalShow(id: GeneralId): Show {
  const { move, moveText, creed, text } = GENERALS[id];
  return {
    id: `general-${id}`,
    name: `${generalName(id)}・${move}`,
    text: `${moveText}。${creed}：${text}。`,
    icon: GENERAL_ICONS[id],
    general: id,
    soldiers: ["footman"],
    crowd: 30,
  };
}

function colossusShow(id: FactionId): Show {
  const { name, move, text } = COLOSSI[id];
  const fighters = (Object.keys(SOLDIERS) as SoldierId[]).filter(
    (s) => SOLDIERS[s].faction === id && SOLDIERS[s].role !== "support",
  );
  return {
    id: `colossus-${id}`,
    name,
    text: `每第三擊「${move}」：${text}。`,
    icon: SYNERGY_ICONS[id],
    colossus: id,
    soldiers: fighters.slice(0, 3),
    crowd: 34,
  };
}

/** How to get out of it, by what it is. */
const ANSWERS: Record<ArtKind, string> = {
  rain: "從天上落下：看地上的圈，走出去。",
  cross: "兩把飛刃繞弧線在你站的地方交會，再飛回去：往旁邊讓開。",
  wave: "貼地擴散的光環，只有一個缺口：從缺口穿過去，或退到它跑不到的地方。",
  snipe: "瞄準線很長，弩箭會貫穿路上所有人：離開那條線。",
  scales: "先打一半，再打另一半：站到另一邊，然後換回來。",
  sweep: "身前一大片：繞到側面或背後。",
  spikes: "三排尖刺從牠腳下一路竄過來：站在兩排之間。",
  whirl: "掃過整圈，只有貼著牠身邊打不到：靠進去，或跑遠。",
  prison: "骨牢圍著你落下：站著別動就沒事。",
  crescent: "箭雨落在你背後，截斷退路：別往後跑，迎上去或站定。",
  leap: "從人群上方躍來，落在圈裡：離開那幾個圈，趁牠轉身時反擊。",
  roots: "樹根沿著地面蜿蜒竄來：看它彎向哪邊，往另一邊讓。",
  bounce: "斧頭貼冰滑來，到底會折向一次：兩條線都畫在地上，站到線外。",
};

/** 霜嶺雪原's crowd has cards of its own, once that battlefield can be met. */
const FROST_FOES = STAGE_IDS.includes("frost") ? FROST_CROWD_SHOWS : [];
const OWN_CARDS = new Set(FROST_CROWD_SHOWS.map(({ foe }) => foe));

/** The attacks of everybody who is met on some battlefield, and has no card of its own. */
function foeArts(): [EnemyId, Art][] {
  const met = new Set(STAGE_IDS.flatMap((id) => [...stageEnemies(id)]));
  return (Object.entries(ENEMY_ARTS) as [EnemyId, Art][]).filter(([id]) => met.has(id) && !OWN_CARDS.has(id));
}

function foeShow([id, art]: [EnemyId, Art]): Show {
  return {
    id: `foe-${id}`,
    name: `${ENEMIES[id].name}・${art.name}`,
    text: ANSWERS[art.kind],
    foe: id,
    crowd: 0,
  };
}

/** What was stolen is not always thrown the way the art was made for. */
const STOLEN_ANSWERS: Partial<Record<WeaponId, string>> = {
  chain: "三道閃電貼地竄過來：站在兩道之間。",
  frost: "冰環圍著你落下，中心晚一步也會炸：先別動，再衝出去。",
};

/** 宿敵 with one stolen weapon after the other; whoever carries it, his own blow comes in between. */
function rivalShow(id: WeaponId, k: number): Show {
  const { kind, name } = STOLEN_ARTS[id];
  return {
    id: `rival-${id}`,
    name: `${TITLES[id]}・${name}`,
    text: STOLEN_ANSWERS[id] ?? ANSWERS[kind],
    icon: WEAPON_ICONS[id],
    rival: {
      enemy: "skeleton",
      given: k,
      level: 1,
      arms: [id],
      hero: HERO_IDS[k % HERO_IDS.length],
      felled: 1,
    },
    crowd: 0,
  };
}

/** 馴獸師's work: the hero's own giant comes for them, right through the crowd. */
const STEED_SHOW: Show = {
  ...mountShow("armoredGiant"),
  id: "mount-own",
  name: "馴服的坐騎",
  text: "你快倒下時衝進來，撞開敵人把你載走。",
  own: true,
};

/** The hero in one piece a slot, all of one quality; between them the four show every piece there is. */
function outfitShow(name: string, k: number): Show {
  const gear = GEAR_SLOTS.map((slot) => ({
    id: GEAR_IDS.filter((id) => gearDef(id).slot === slot)[k],
    quality: k as Quality,
  }));
  return {
    id: `gear-${k}`,
    name: `${name}裝備`,
    text: gear.map(({ id }) => gearDef(id).name).join("、"),
    icon: GEAR_ICONS[gear[0].id],
    gear,
    runs: true,
    weapon: { id: "whirl" },
    crowd: 8,
  };
}

export function sections(): Section[] {
  return [
    { id: "heroes", name: "英雄", icon: HUD_ICONS.crown, shows: HERO_IDS.map(heroShow) },
    { id: "schools", name: "流派", icon: SCHOOL_ICONS.guards, shows: SCHOOL_IDS.map(schoolShow) },
    ...(Object.keys(WEAPONS) as WeaponId[]).map(weaponSection),
    { id: "fusions", name: "融合技", shows: FUSION_IDS.map(fusionShow) },
    HEALING,
    AWAKENINGS,
    { id: "soldiers", name: "兵種", shows: (Object.keys(SOLDIERS) as SoldierId[]).map(soldierShow) },
    BONDS,
    { id: "colossi", name: "萬軍化身", icon: HUD_ICONS.wall, shows: COLOSSUS_IDS.map(colossusShow) },
    { id: "mounts", name: "坐騎", icon: HORSESHOE, shows: [...MOUNT_IDS.map(mountShow), STEED_SHOW] },
    { id: "generals", name: "降將", icon: WHITE_FLAG, shows: GENERAL_IDS.map(generalShow) },
    { id: "gear", name: "裝備", icon: GEAR_ICONS.unyielding, shows: QUALITIES.map(outfitShow) },
    TURNED_SKILLS,
    { id: "skies", name: "天色", icon: MENU_ICONS.moon, shows: STAGE_IDS.map(skyShow) },
    ...(STAGE_IDS.includes("frost")
      ? [
          {
            id: "frost",
            name: STAGES.frost.name,
            icon: SNOW_PEAK,
            shows: [...FROST_LAND_SHOWS, ...FROST_BOSS_SHOWS],
          },
        ]
      : []),
    { id: "omens", name: "天降異象", icon: OMEN_ICONS.eclipse, shows: OMEN_IDS.map(omenShow) },
    {
      id: "ploys",
      name: "三十六計",
      icon: FAN_ICON,
      shows: [...PLOY_IDS.map(ployShow), ...BAG_IDS.map(bagShow)],
    },
    { id: "throne", name: THRONE_NAME, icon: THRONE_ICON, shows: [...THRONE_SHOWS] },
    { id: "rifts", name: "異界裂縫", icon: RIFT_ICON, shows: RIFT_IDS.map(riftShow) },
    { id: "fates", name: "路上奇遇", icon: CHANCE_ICON, shows: SCENE_IDS.map(fateShow) },
    {
      id: "foes",
      name: "敵人的招式",
      icon: HUD_ICONS.skull,
      shows: [...foeArts().map(foeShow), ...FOREST_CROWD_SHOWS, ...FROST_FOES],
    },
    {
      id: "rivals",
      name: "宿敵",
      icon: RIVAL_ICON,
      shows: (Object.keys(WEAPONS) as WeaponId[]).map(rivalShow),
    },
    MOMENTS,
  ];
}
