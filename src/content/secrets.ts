import { COMING } from "./coming";
import type { EnemyId } from "./enemies";
import { FOREST_SECRET } from "./lands/forest/land";
import { FROST_SECRET } from "./lands/frost/land";
import { STORY_STAGES, type StageId } from "./stages";

/**
 * Battlefield secrets: one hidden puzzle per stage, the same spots every run, with a clue near the
 * start. Solving it grants a boon for the rest of the run (outside the weapon and passive slots);
 * the first time also books it in the save's codex. A new stage adds an entry to SECRETS, picking
 * one of the puzzle kinds and one of the boons (or a new boon, implemented in Session).
 *
 * Ground coordinates: the hero starts at the origin, and −z is up the screen ("north").
 */
export type Spot = readonly [x: number, z: number];

export type Puzzle =
  /** Stand on every site for `hold` seconds, in any order; a lit site stays lit for the run. */
  | { kind: "altars"; sites: readonly Spot[]; radius: number; hold: number }
  /**
   * Light the sites in the order listed by stepping on them; a wrong one puts every site out. The
   * view draws the sites ever taller in that order, which is the clue.
   */
  | { kind: "sequence"; sites: readonly Spot[]; radius: number }
  /** Stand on the site until `seconds` have filled; off it, the progress drains `drain` times as fast. */
  | { kind: "channel"; site: Spot; radius: number; seconds: number; drain: number }
  /**
   * The first `dropFrom` slain drops a key where it fell; walking onto the site with the key opens it.
   * Without the key the site only says it is sealed.
   */
  | { kind: "key"; dropFrom: EnemyId; site: Spot; radius: number; pickup: number }
  /**
   * Something lies at `from` from the start; carry it to the site `home` (near the start). `flame`: it is
   * fire, which goes out once it has been in a blizzard's cold for so long (s) and then burns at `from` again.
   */
  | { kind: "carry"; from: Spot; home: Spot; radius: number; pickup: number; flame?: number }
  /**
   * Stones that cry like animals one after the other while the hero is within `hear` of them, `gap` seconds
   * apart, over again after `pause`: they want to be walked in that order, which is another in every run.
   */
  | { kind: "cries"; sites: readonly Spot[]; radius: number; hear: number; gap: number; pause: number };

/**
 * What hints at a secret from the start:
 * - compass: a ring under the start with a spoke toward every site;
 * - trail: glowing specks on the ground leading from near the start toward the sites;
 * - fireflies: motes drifting from the start toward the site, over and over;
 * - glow: only the site's own glow (a key secret: the key, once held, sends glints toward it).
 *
 * The empty home of a carried thing, standing by the start, is a clue of its own.
 */
export type Clue = "compass" | "trail" | "fireflies" | "glow";

export type BoonId =
  | "soulLantern"
  | "magmaHeart"
  | "runeResonance"
  | "angelWings"
  | "bannerHome"
  | "forestFriend"
  | "undyingEmber";

export interface BoonDef {
  name: string;
  /** What it does, for the loadout bar, the announcement and the codex. */
  text: string;
}

/** The numbers behind the boons (their texts below say the same). */
export const BOON = {
  /** 冥燈: a pulse around the hero every `every` seconds. */
  soulLantern: { every: 4, radius: 3.5, damage: 20, perMinute: 3, knockback: 5 },
  /** 熔岩之心: burn damage taken × `burnMul`; weapon damage + `perStack` per burn stack. */
  magmaHeart: { burnMul: 0.5, perStack: 0.05 },
  /** 符文共鳴: chest drafts given instead when no passive can be raised. */
  runeResonance: { fallbackChests: 2 },
  /** 天使之翼: once a run, rise from a killing blow, with a holy blast. */
  angelWings: { hpShare: 0.5, invulnerable: 3, radius: 5, damage: 60, knockback: 8 },
  /** 殘旗歸位: war banners fall `captureMul` × as fast, and near a gold one weapons hit harder. */
  bannerHome: { captureMul: 2, weaponDamage: 0.2 },
  /** 森林之友: a white stag runs through the crowd (game/forest/ForestFriend). */
  forestFriend: { every: 20, speed: 15, length: 24, width: 1.5, strike: 3, toss: 2.6, air: 0.45, daze: 0.8 },
  /** 不滅火種: no cold reaches the hero, and whoever comes near him burns, every `every` seconds. */
  undyingEmber: { every: 0.6, radius: 2.6, damage: 7, perMinute: 1 },
} as const satisfies Record<BoonId, object>;

const L = BOON.soulLantern;
const M = BOON.magmaHeart;
const W = BOON.angelWings;
const B = BOON.bannerHome;
const E = BOON.undyingEmber;

export const BOONS: Readonly<Record<BoonId, BoonDef>> = {
  soulLantern: {
    name: "冥燈",
    text: `每 ${L.every} 秒對 ${L.radius} 公尺內的敵人造成 ${L.damage} 傷害（每分鐘 +${L.perMinute}）並擊退`,
  },
  magmaHeart: {
    name: "熔岩之心",
    text: `受到的燃燒傷害減半；身上每層燃燒，武器傷害 +${Math.round(M.perStack * 100)}%`,
  },
  runeResonance: {
    name: "符文共鳴",
    text: "選一個身上還沒滿級的被動，直接升到滿級並覺醒",
  },
  angelWings: {
    name: "天使之翼",
    text: `每局一次：生命歸零時以 ${W.hpShare * 100}% 生命站起、${W.invulnerable} 秒無敵，放出聖光衝擊（${W.radius} 公尺內 ${W.damage} 傷害並擊退）`,
  },
  bannerHome: {
    name: "殘旗歸位",
    text: `奪旗快一倍；站在金旗旁時，武器傷害 +${Math.round(B.weaponDamage * 100)}%`,
  },
  forestFriend: {
    name: "森林之友",
    text: `每 ${BOON.forestFriend.every} 秒，一頭白鹿從最密的敵群中奔過，把擋路的敵人頂飛`,
  },
  undyingEmber: {
    name: "不滅火種",
    text: `風雪不侵，路過的火盆自己點燃；${E.radius} 公尺內的敵人不斷受到 ${E.damage} 點灼燒（每分鐘 +${E.perMinute}）`,
  },
};

/** War merit for finding a secret the first time. */
export const SECRET_MERIT = 50;

export type SecretId =
  | "graveAltars"
  | "abyssBraziers"
  | "swampRune"
  | "heavenReliquary"
  | "citadelStandard"
  | "forestAltars"
  | "frostFlame";

export interface SecretDef {
  id: SecretId;
  stage: StageId;
  name: string;
  puzzle: Puzzle;
  clue: Clue;
  boon: BoonId;
  /** The colour its sites glow in. */
  color: number;
  /** The codex's riddle, shown once the stage is won and the secret still hidden. */
  riddle: string;
  /** How it is solved, shown in the codex once found. */
  how: string;
}

const ALL: readonly SecretDef[] = [
  {
    id: "graveAltars",
    stage: "graveyard",
    name: "四方祭壇",
    puzzle: {
      kind: "altars",
      sites: [
        [0, -30],
        [30, 0],
        [0, 30],
        [-30, 0],
      ],
      radius: 1.3,
      hold: 1,
    },
    clue: "compass",
    boon: "soulLantern",
    color: 0x6ac8ff,
    riddle: "四方的亡者，各等一盞燈。",
    how: "點亮起點四方各 30 公尺的石祭壇",
  },
  {
    id: "abyssBraziers",
    stage: "abyss",
    name: "三座火盆",
    puzzle: {
      kind: "sequence",
      // Shortest to tallest: the order to light them.
      sites: [
        [25, -21],
        [22, -17],
        [27, -15],
      ],
      radius: 1.1,
    },
    clue: "trail",
    boon: "magmaHeart",
    color: 0xff7a2a,
    riddle: "火要從小燒到大。",
    how: "由矮到高依序點燃東北方的三座火盆",
  },
  {
    id: "swampRune",
    stage: "swamp",
    name: "沉睡符文",
    puzzle: { kind: "channel", site: [-25, 25], radius: 1.5, seconds: 6, drain: 2 },
    clue: "fireflies",
    boon: "runeResonance",
    color: 0xb8f070,
    riddle: "螢火蟲記得古老的石頭。",
    how: "在西南方的符文石上站滿 6 秒",
  },
  {
    id: "heavenReliquary",
    stage: "heaven",
    name: "封印聖匣",
    puzzle: { kind: "key", dropFrom: "marbleColossus", site: [0, -40], radius: 1.4, pickup: 1.1 },
    clue: "glow",
    boon: "angelWings",
    color: 0xffd870,
    riddle: "巨像守著的，不只是寶箱。",
    how: "撿起第一尊大理石巨像掉落的鑰匙，打開北方的聖匣",
  },
  {
    id: "citadelStandard",
    stage: "citadel",
    name: "無主的舊旗",
    // An empty socket stands by the start; the trail leads from it to the banner it is missing.
    puzzle: { kind: "carry", from: [-27, -19], home: [0, -4.5], radius: 1.4, pickup: 1.3 },
    clue: "trail",
    boon: "bannerHome",
    color: 0xffc860,
    riddle: "旗子記得它出發的地方。",
    how: "撿起西北方的舊旗，插回起點旁的空旗座",
  },
  FOREST_SECRET,
  FROST_SECRET,
];
export const SECRETS = ALL.filter((s) => !COMING.stages.has(s.stage));

export const SECRET_IDS: readonly SecretId[] = SECRETS.map((s) => s.id);
/** Those of the story's battlefields. */
export const STORY_SECRETS: readonly SecretId[] = SECRETS.filter((s) => STORY_STAGES.includes(s.stage)).map(
  (s) => s.id,
);

/** The secret hidden on stage `id`, if it has one. */
export function secretFor(id: StageId): SecretDef | undefined {
  return SECRETS.find((s) => s.stage === id);
}

/** Ground kept free of scenery on stage `id`: around each of its secret's sites. */
export function secretClearings(id: StageId): { x: number; z: number; r: number }[] {
  const def = secretFor(id);
  return def ? secretSites(def).map(([x, z]) => ({ x, z, r: 3 })) : [];
}

/**
 * Every site of a secret, in order (for drawing, and for keeping scenery off them). A carried
 * thing's home comes first, then where it lies.
 */
export function secretSites(def: SecretDef): readonly Spot[] {
  const p = def.puzzle;
  if (p.kind === "altars" || p.kind === "sequence" || p.kind === "cries") return p.sites;
  return p.kind === "carry" ? [p.home, p.from] : [p.site];
}
