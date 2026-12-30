/**
 * 懸賞: three posters hang on the board, one of each tier. Whoever does what one of them asks within a single
 * run gets its reward, and another takes its place. A poster is kept as its id: "kind", or "kind:subject" where
 * it is about somebody or something. Which of them can hang there depends on what the camp has opened.
 */
import type { RunReport } from "../game/Session";
import type { Rng } from "../util/rng";
import { FACTIONS, FACTION_IDS, type FactionId } from "./army";
import type { EnemyId } from "./enemies";
import { EVOLUTIONS } from "./evolutions";
import type { Cost } from "./gear";
import { generalName, isGeneral, type GeneralId } from "./generals";
import { HERO_IDS, heroDef, type HeroId } from "./heroes";
import { HUD_ICONS, type PixelArt } from "./icons";
import { TORN_FLAG } from "./legacy";
import { RIVAL_ICON } from "./rivals";
import { WEAPON_ICONS } from "./loadoutIcons";
import { MENU_ICONS } from "./menuIcons";
import { ARENA_ICON, CROWN_OF_LAUREL } from "./arenaIcons";
import { MARCH_ICON } from "./marchIcons";
import { FAN_ICON } from "./ployIcons";
import { isMount, mountName, type MountId } from "./mounts";
import { RANKS } from "./ranks";
import { RIFT_ICON } from "./riftIcons";
import { STAGE_IDS, stageDef, type StageId } from "./stages";
import { TOWER } from "./tower";
import { commonWeapons, WEAPONS, type WeaponId } from "./upgrades";

/** How hard it is: one, two or three stars. */
export type Tier = 0 | 1 | 2;
export const TIERS: readonly Tier[] = [0, 1, 2];

/** What each tier pays. */
export const BOUNTY_PAY: readonly Cost[] = [
  { merit: 20, iron: 5, core: 0 },
  { merit: 50, iron: 12, core: 0 },
  { merit: 120, iron: 25, core: 1 },
];

/** To have another poster in the place of one nobody wants (戰功). */
export const SWAP_MERIT = 30;

/** What they ask for in numbers (measured with the simulated player, decision 98). */
export const BOUNTY_GOALS = {
  kills: 2000,
  elites: 8,
  level: 25,
  forms: 2,
  recruits: 4,
  schemes: 2,
  stops: 5,
  rounds: 5,
  /** The hard ones: more kills than a run of ten minutes has, the boss down so soon (s), and so long in endless mode (min). */
  slaughter: 5000,
  swift: 15,
  night: 15,
};

/** Floors of 通天塔 that are asked for: the highest two within reach. */
const FLOORS = [3, 5, 8, 11, 15, 20];

/** What stands on a poster: a drawing, or somebody's likeness. */
export type BountyArt =
  | PixelArt
  | { kind: "hero"; id: HeroId }
  | { kind: "enemy"; id: EnemyId }
  | { kind: "mount"; id: MountId }
  | { kind: "general"; id: GeneralId }
  | { kind: "colossus"; id: FactionId };

interface Poster {
  name: string;
  text: string;
  art: BountyArt;
  /** How far along a run is with it, out of `goal`. */
  goal: number;
  count: (run: RunReport) => number;
}

export interface Bounty extends Poster {
  id: string;
  tier: Tier;
  pay: Cost;
}

/** What the camp has opened, as far as the board needs to know. */
export interface BountyCamp {
  heroes: readonly HeroId[];
  /** Battlefields that can be entered, and those won. */
  stages: readonly StageId[];
  cleared: readonly StageId[];
  factions: readonly FactionId[];
  rankOpen: (id: StageId) => number;
  /** The highest floor of 通天塔 ever cleared. */
  floor: number;
  /** Where a banner of the player's lies, and where a 宿敵 waits. */
  banners: readonly StageId[];
  rivals: readonly StageId[];
  /** 遠征 can set out, and 鏡中擂台 lets somebody in. */
  march: boolean;
  arena: boolean;
}

interface Kind {
  tier: Tier;
  /** What it can be about in such a camp ("" for nothing in particular); none while it cannot be done. */
  subjects: (camp: BountyCamp) => readonly string[];
  poster: (subject: string) => Poster;
}

const G = BOUNTY_GOALS;
const always = () => [""];
/** The stage's master has fallen (a normal run is won by it, an endless one goes on). */
const won = (run: RunReport) => run.won || run.fieldTaken === true;
/** (A march that ends on a battlefield has come from elsewhere, and the ring lies on none.) */
const onField = (run: RunReport) => !run.march && !run.arena;
const yes = (test: (run: RunReport) => unknown) => (run: RunReport) => (test(run) ? 1 : 0);

/** Who comes to the battlefields that are open, out of those `wanted`. */
const arrivals = (camp: BountyCamp, wanted: (id: EnemyId) => boolean) => [
  ...new Set(
    camp.stages.flatMap((id) =>
      stageDef(id)
        .events.map((e) => e.enemy)
        .filter(wanted),
    ),
  ),
];

/** When the stage's master arrives (s). */
const masterAt = (id: StageId): number => {
  const { events, finalBoss } = stageDef(id);
  return events.find((e) => e.enemy === finalBoss)!.at;
};

/** A deed that is about nothing in particular. */
const deed = (tier: Tier, poster: Poster): Kind => ({ tier, subjects: always, poster: () => poster });

const KINDS: Readonly<Record<string, Kind>> = {
  slay: deed(0, {
    name: "除魔",
    text: `一局擊殺 ${G.kills.toLocaleString("en-US")} 名敵人`,
    art: HUD_ICONS.skull,
    goal: G.kills,
    count: (r) => r.kills,
  }),
  elites: deed(0, {
    name: "獵精英",
    text: `一局打倒 ${G.elites} 名精英`,
    art: { kind: "enemy", id: "necromancer" },
    goal: G.elites,
    count: (r) => r.elites,
  }),
  level: deed(0, {
    name: "百戰",
    text: `一局達到 ${G.level} 級`,
    art: HUD_ICONS.crown,
    goal: G.level,
    count: (r) => r.level,
  }),
  forms: deed(0, {
    name: "淬鍊",
    text: `一局進化 ${G.forms} 把武器`,
    art: WEAPON_ICONS.whirl,
    goal: G.forms,
    count: (r) => r.forms.length,
  }),
  recruits: deed(0, {
    name: "廣納賢才",
    text: `一局招募 ${G.recruits} 種兵種`,
    art: MENU_ICONS.tent,
    goal: G.recruits,
    count: (r) => r.soldiers.length,
  }),
  rift: deed(0, {
    name: "異界來客",
    text: "在異界裂縫拿到一顆星",
    art: RIFT_ICON,
    goal: 1,
    count: yes((r) => r.rifts?.some((visit) => visit.stars > 0)),
  }),
  mount: deed(0, {
    name: "馴獸",
    text: "騎上一隻巨獸",
    art: { kind: "mount", id: "boneGolem" },
    goal: 1,
    count: yes((r) => r.mounts?.length),
  }),
  colossus: deed(0, {
    name: "萬軍一心",
    text: "召喚一尊萬軍化身",
    art: { kind: "colossus", id: "kingdom" },
    goal: 1,
    count: yes((r) => r.colossi?.length),
  }),

  win: {
    tier: 1,
    subjects: (camp) => camp.stages,
    poster: (id) => {
      const { name, finalBoss } = stageDef(id as StageId);
      return {
        name: "收復失土",
        text: `在${name}獲勝`,
        art: { kind: "enemy", id: finalBoss },
        goal: 1,
        count: yes((r) => won(r) && onField(r) && r.stage === id),
      };
    },
  },
  hero: {
    tier: 1,
    subjects: (camp) => (camp.heroes.length > 1 ? camp.heroes : []),
    poster: (id) => ({
      name: "點將",
      text: `派${heroDef(id as HeroId).name}出征並獲勝`,
      art: { kind: "hero", id: id as HeroId },
      goal: 1,
      count: yes((r) => won(r) && r.hero === id),
    }),
  },
  evolve: {
    tier: 1,
    subjects: (camp) => commonWeapons(camp.cleared),
    poster: (id) => ({
      name: "神兵",
      text: `把${WEAPONS[id as WeaponId].name}進化`,
      art: WEAPON_ICONS[id as WeaponId],
      goal: 1,
      count: yes((r) => r.forms.some((form) => form in EVOLUTIONS[id as WeaponId])),
    }),
  },
  giant: {
    tier: 1,
    subjects: (camp) => camp.factions,
    poster: (id) => ({
      name: "巨靈",
      text: `召喚${FACTIONS[id as FactionId].name}的化身`,
      art: { kind: "colossus", id: id as FactionId },
      goal: 1,
      count: yes((r) => r.colossi?.includes(id as FactionId)),
    }),
  },
  beast: {
    tier: 1,
    subjects: (camp) => arrivals(camp, isMount),
    poster: (id) => ({
      name: "駕馭",
      text: `騎上${mountName(id as MountId)}`,
      art: { kind: "mount", id: id as MountId },
      goal: 1,
      count: yes((r) => r.mounts?.includes(id as MountId)),
    }),
  },
  general: {
    tier: 1,
    subjects: (camp) => arrivals(camp, isGeneral),
    poster: (id) => ({
      name: "招降",
      text: `收${generalName(id as GeneralId)}為將`,
      art: { kind: "general", id: id as GeneralId },
      goal: 1,
      count: yes((r) => r.generals?.includes(id as GeneralId)),
    }),
  },
  schemes: deed(1, {
    name: "識計",
    text: `一局識破 ${G.schemes} 條敵方計策`,
    art: FAN_ICON,
    goal: G.schemes,
    count: (r) => (r.ploys ?? []).filter(({ outcome }) => outcome === "seen").length,
  }),
  march: {
    tier: 1,
    subjects: (camp) => (camp.march ? always() : []),
    poster: () => ({
      name: "行軍",
      text: `一次遠征走過 ${G.stops} 站`,
      art: MARCH_ICON,
      goal: G.stops,
      count: (r) => r.march?.stops ?? 0,
    }),
  },
  marchEnd: {
    tier: 2,
    subjects: (camp) => (camp.march ? always() : []),
    poster: () => ({
      name: "遠征功成",
      text: "走完一次遠征",
      art: MARCH_ICON,
      goal: 1,
      count: yes((r) => r.won && r.march),
    }),
  },
  ring: {
    tier: 1,
    subjects: (camp) => (camp.arena ? always() : []),
    poster: () => ({
      name: "登臺",
      text: `在鏡中擂台贏下 ${G.rounds} 回合`,
      art: ARENA_ICON,
      goal: G.rounds,
      count: (r) => r.arena?.rounds ?? 0,
    }),
  },
  ringEnd: {
    tier: 2,
    subjects: (camp) => (camp.arena ? always() : []),
    poster: () => ({
      name: "奪擂",
      text: "打敗鏡中擂台的擂主",
      art: CROWN_OF_LAUREL,
      goal: 1,
      count: yes((r) => r.won && r.arena),
    }),
  },
  stars: {
    tier: 1,
    subjects: always,
    poster: () => ({
      name: "摘星",
      text: "在異界裂縫拿到三顆星",
      art: RIFT_ICON,
      goal: 1,
      count: yes((r) => r.rifts?.some((visit) => visit.stars === 3)),
    }),
  },
  banner: {
    tier: 1,
    subjects: (camp) => camp.banners,
    poster: (id) => ({
      name: "殘旗再起",
      text: `升起倒在${stageDef(id as StageId).name}的殘旗`,
      art: TORN_FLAG,
      goal: 1,
      count: yes((r) => r.stage === id && r.legacy?.raised),
    }),
  },
  rival: {
    tier: 1,
    subjects: (camp) => camp.rivals,
    poster: (id) => ({
      name: "雪恥",
      text: `打倒在${stageDef(id as StageId).name}等你的宿敵`,
      art: RIVAL_ICON,
      goal: 1,
      count: yes((r) => r.stage === id && r.rival?.beaten),
    }),
  },

  rank: {
    tier: 2,
    subjects: (camp) =>
      camp.cleared.filter((id) => camp.rankOpen(id) > 0).map((id) => `${id}:${camp.rankOpen(id)}`),
    poster: (subject) => {
      const [id, rank] = subject.split(":");
      const { name, finalBoss } = stageDef(id as StageId);
      return {
        name: "插旗",
        text: `在${name}帶著${RANKS[Number(rank) - 1].name}戰旗獲勝`,
        art: { kind: "enemy", id: finalBoss },
        goal: 1,
        count: yes((r) => won(r) && r.stage === id && r.rank >= Number(rank)),
      };
    },
  },
  tower: {
    tier: 2,
    subjects: (camp) =>
      camp.cleared.includes(TOWER.stage)
        ? FLOORS.filter((n) => n <= Math.max(FLOORS[0], camp.floor + 3))
            .slice(-2)
            .map(String)
        : [],
    poster: (floors) => ({
      name: "登塔",
      text: `一局通過通天塔 ${floors} 層`,
      art: MENU_ICONS.tower,
      goal: Number(floors),
      count: (r) => r.tower?.cleared ?? 0,
    }),
  },
  night: {
    tier: 2,
    subjects: (camp) => (camp.cleared.length > 0 ? always() : []),
    poster: () => ({
      name: "長夜",
      text: `在無盡模式活過 ${G.night} 分鐘`,
      art: MENU_ICONS.infinity,
      goal: G.night,
      count: (r) => (r.endless ? Math.floor(r.seconds / 60) : 0),
    }),
  },
  swift: {
    tier: 2,
    subjects: (camp) => camp.stages,
    poster: (id) => {
      const { name, finalBoss } = stageDef(id as StageId);
      return {
        name: "速決",
        text: `在${name}，首領登場 ${G.swift} 秒內打倒他`,
        art: { kind: "enemy", id: finalBoss },
        goal: 1,
        count: yes(
          (r) => r.won && onField(r) && r.stage === id && r.seconds <= masterAt(id as StageId) + G.swift,
        ),
      };
    },
  },
  all: deed(2, {
    name: "全都要",
    text: "一局內騎巨獸、召喚化身、走進裂縫、收一名降將",
    art: MENU_ICONS.trophy,
    goal: 4,
    count: (r) => [r.mounts, r.colossi, r.rifts, r.generals].filter((had) => had && had.length > 0).length,
  }),
  slaughter: {
    tier: 2,
    subjects: (camp) => (camp.cleared.length > 0 ? always() : []),
    poster: () => ({
      name: "屍山血海",
      text: `一局擊殺 ${G.slaughter.toLocaleString("en-US")} 名敵人`,
      art: HUD_ICONS.skull,
      goal: G.slaughter,
      count: (r) => r.kills,
    }),
  },
};

export const BOUNTY_KINDS = Object.keys(KINDS);

const idOf = (kind: string, subject: string) => (subject ? `${kind}:${subject}` : kind);
const kindOf = (id: string) => id.split(":", 1)[0];

/** The poster `id` stands for (one that `postersFor` has named). */
export function bountyOf(id: string): Bounty {
  const kind = kindOf(id);
  const { tier, poster } = KINDS[kind];
  return { id, tier, pay: BOUNTY_PAY[tier], ...poster(id.slice(kind.length + 1)) };
}

/** Every poster of that tier that can be fulfilled with such a camp. */
export function postersFor(tier: Tier, camp: BountyCamp): string[] {
  return BOUNTY_KINDS.filter((kind) => KINDS[kind].tier === tier).flatMap((kind) =>
    KINDS[kind].subjects(camp).map((subject) => idOf(kind, subject)),
  );
}

/**
 * Draw one: first the kind, so that those with many subjects do not crowd out the rest. Not of `last`'s kind
 * again, unless there is no other.
 */
export function drawPoster(tier: Tier, camp: BountyCamp, rng: Rng, last = ""): string {
  const all = postersFor(tier, camp);
  const others = all.filter((id) => kindOf(id) !== kindOf(last));
  const open = others.length > 0 ? others : all;
  const kinds = [...new Set(open.map(kindOf))];
  const kind = kinds[Math.floor(rng() * kinds.length)];
  const posters = open.filter((id) => kindOf(id) === kind);
  return posters[Math.floor(rng() * posters.length)];
}

export const isMet = (bounty: Bounty, run: RunReport): boolean => bounty.count(run) >= bounty.goal;

/** Everything the board could ever ask of a camp that has opened all there is (tests, and measuring). */
export const FULL_CAMP: BountyCamp = {
  heroes: HERO_IDS,
  stages: STAGE_IDS,
  cleared: STAGE_IDS,
  factions: FACTION_IDS,
  rankOpen: () => RANKS.length,
  floor: 20,
  banners: STAGE_IDS,
  rivals: STAGE_IDS,
  march: true,
  arena: true,
};
