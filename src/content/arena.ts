import { deriveSeed, seededRng, shuffled, type Rng } from "../util/rng";
import type { EnemyId } from "./enemies";
import { isGeneral } from "./generals";
import type { HeroId } from "./heroes";
import type { ScriptedId } from "./stageEnemies";
import { STAGE_IDS, STAGES } from "./stages";
import type { WeaponId } from "./upgrades";

/**
 * 鏡中擂台: no crowd and no battlefield, only a round floor that is a mirror, and one opponent after another
 * climbing out of it. Between two rounds the next two stand there already, each with something to be won:
 * the hero walks up to one of them. The shades around the ring have their likes, and throw things in. In
 * the last round the hero's own reflection comes, with the weapons of whoever won here last. The rules are
 * in game/arena, the look in render/ArenaView; the numbers and words are here.
 */
export const ARENA = {
  /** So many battlefields won before the gates open. */
  opensAfter: 2,
  /** Every vow taken adds this share to the merit of the run; 天鐵 for each round won, and for each leaf. */
  vowMerit: 0.2,
  iron: 1,
  leafIron: 2,
  rounds: 10,
  /** The floor (m), and where the hero steps onto it. */
  radius: 11,
  start: { x: 0, z: 1.8 },

  /** Levels the hero rises before the first round, and after every one. */
  opening: 6,
  levels: 2,
  /** Of the HP the hero lacks, this share comes back after a round. */
  heal: 0.34,

  /** A common enemy's HP round by round, and what every blow on the hero is multiplied by. */
  hp: [6.5, 10, 16, 23, 29, 48, 64, 84, 92, 130],
  hurt: [0.8, 0.9, 0.95, 0.82, 0.95, 1.1, 1.2, 1.3, 1.4, 1.55],
  /** Each of two who come together has this share of their HP. */
  pairHp: 0.9,

  /** Seconds a new opponent stands still and cannot be hurt. */
  overture: 1.4,
  /** Living enemies up to which an opponent may call others. */
  summonCap: 16,
  /** Seconds from the end of a round to its rewards. */
  restFor: 1.7,
  /** Where nobody falls: whose bones lie under the floor (亡者大軍), and how much longer a frenzy lasts that a cheer sets off. */
  bones: "skeleton",
  rage: 2,

  gate: {
    /** Where the two stand (either side of the middle), how far apart a pair does, and where the last one stands. */
    x: 3.3,
    z: -3.8,
    pair: 1.4,
    last: -3.8,
    /** The hero picks one by standing on the plate before it: that much nearer the camera, so wide (m), so long (s). */
    before: 2.8,
    plate: 1.2,
    fill: 0.7,
    /** Rising out of the mirror takes so long; whoever has waited this long steps forward unasked (s). */
    rise: 0.7,
    patience: 16,
  },
} as const;

/** 彩頭: what is to be won from an opponent, besides the levels. */
export type PrizeId = "skill" | "recruit" | "chest" | "star" | "feast" | "fame";

export interface PrizeDef {
  name: string;
  text: string;
}

export const PRIZES: Readonly<Record<PrizeId, PrizeDef>> = {
  skill: { name: "技藝", text: "多抽兩次技能" },
  recruit: { name: "援兵", text: "多招兩次兵" },
  chest: { name: "寶箱", text: "身上的技能升一到三級" },
  star: { name: "將星", text: "一種兵升一顆星" },
  feast: { name: "盛宴", text: "生命上限 +12%，傷口全好" },
  fame: { name: "名聲", text: "之後的喝采漲得更快" },
};
export const PRIZE_IDS = Object.keys(PRIZES) as PrizeId[];
/** Only of use to somebody with an army. */
export const ARMY_PRIZES: ReadonlySet<PrizeId> = new Set<PrizeId>(["recruit", "star"]);

export const PRIZE = { drafts: 2, life: 0.12, fame: 0.25 } as const;

/** 自縛: what the hero may take upon themselves before the first round; each kept to the end is a leaf more. */
export type VowId = "alone" | "dry" | "dark" | "narrow" | "twins";

export interface VowDef {
  name: string;
  text: string;
}

export const VOWS: Readonly<Record<VowId, VowDef>> = {
  alone: { name: "孤身", text: "不帶兵。招兵的機會都換成技能" },
  dry: { name: "斷藥", text: "所有治療減半" },
  dark: { name: "熄燈", text: "火把全滅，只看得清身邊幾步" },
  narrow: { name: "縮台", text: "每一回合，擂台會慢慢縮小" },
  twins: { name: "雙影", text: "第三回合起，對手多帶一名小頭目" },
};
export const VOW_IDS = Object.keys(VOWS) as VowId[];

export const VOW = {
  healMul: 0.5,
  /** 熄燈: how far one sees (m). */
  sees: 6.5,
  /** 縮台: down to this radius (m) within so many seconds of a round. */
  least: 7.5,
  shrinks: 45,
  /** 雙影: from this round on, and the share of its HP the second one has. */
  twinsFrom: 3,
  twinHp: 0.45,
} as const;

/** 喝采: how much the shades around the ring like what they see (0–100). */
export const FAVOUR = {
  start: 35,
  most: 100,
  /** Where it stands after a gift was thrown in, and after a beast was. */
  after: 30,
  afterBoo: 25,
  /** A second of a fight costs so much: they want to be entertained. */
  bores: 2.4,
  /** A blow that comes down so near the hero (m, from their body) and misses. */
  hair: 0.9,
  dodge: 7,
  /** Not more often than this (s). */
  dodgeEvery: 0.35,
  /** A second within so many metres of an opponent. */
  near: 2.6,
  daring: 3.2,
  /** Spread over all the HP of a round's opponents. */
  blows: 45,
  /** The round is won; the hero was hit (not more often than `hurtEvery` seconds). */
  win: 18,
  hurt: 7,
  hurtEvery: 0.6,
  /** Nothing left of it for so long (s): they let a beast in. */
  patience: 5,
} as const;

/** What they throw in when they are pleased. */
export type GiftId = "fruit" | "garland" | "drum" | "net" | "cup";

export interface GiftDef {
  name: string;
  /** Said when it is picked up. */
  text: string;
  /** How often it comes next to the others. */
  weight: number;
}

export const GIFTS: Readonly<Record<GiftId, GiftDef>> = {
  fruit: { name: "靈果", text: "靈果：回復生命", weight: 3 },
  garland: { name: "花環", text: "花環：護盾擋下一段傷害", weight: 2 },
  drum: { name: "戰鼓", text: "戰鼓：出手與腳步都變快", weight: 2 },
  net: { name: "漁網", text: "漁網：罩住對手，傷得更重", weight: 2 },
  cup: { name: "金盃", text: "金盃：多抽一次技能", weight: 1 },
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];

export const GIFT = {
  /** It flies for so long (s), comes down so near the hero (m), lies there so long, and is picked up from so near. */
  flies: 0.9,
  near: 2.6,
  far: 4.6,
  lies: 11,
  reach: 1.15,
  /** 靈果 and 花環: shares of the hero's max HP. */
  fruit: 0.2,
  garland: 0.22,
  /** 戰鼓. */
  drum: { seconds: 9, cooldownMul: 0.7, speedMul: 1.18 },
  /** 漁網. */
  net: { seconds: 3.2 },
} as const;

/** What they let in when they are bored: riders of one battlefield or another, so many of them. */
export const BEASTS: readonly EnemyId[] = ["boneRider", "nightmareRider", "runnerRider", "royalKnight"];
export const BEAST = { count: 3, hp: 1.5 } as const;

/** 擂主: who won here last: that hero, and what they won with. The save keeps him. */
export interface Champion {
  hero: HeroId;
  /** The weapons that did most, the best one first. */
  arms: WeaponId[];
  /** So many have come to the last round since and not beaten him. */
  held: number;
}

export const CHAMPION = {
  /** So many of the winner's weapons he has. */
  arms: 4,
  /** His HP in a common enemy's of the last round, and what every defence adds, up to so many. */
  hp: 260,
  hpPer: 0.08,
  might: 1,
  mightPer: 0.06,
  most: 5,
  /** He walks (m/s; chilled, so much of it), and stays this near (m) between two blows. */
  speed: 3.3,
  chilled: 0.6,
  keeps: 3.4,
  /** Between two blows (s): alone, with his images, and at the end. */
  every: [1.9, 1.5, 1.25],
  /** 鏡步: whoever is farther off than this sees him step through the mirror beside them (m, s). */
  step: { from: 7.5, warn: 0.95, radius: 2.5, damage: 14, every: 5 },
  /** 分身: below this share of his HP there are three of him; an image has this share of it, hits so hard. */
  splits: 0.66,
  images: 2,
  imageHp: 0.05,
  imageMight: 0.6,
  /** Broken ones come back after so long (s). */
  again: 11,
  /** 萬鏡歸一: below this share, first after so long, then every so often (s); two may stand at the safe place. */
  shatters: 0.33,
  first: 3,
  round: 17,
  safe: 2.3,
} as const;

/** How he is told of. */
export const REFLECTION_NAME = "鏡中之我";
export const CHAMPION_NAME = "擂主";

/** The mini-bosses of all battlefields, and their masters. */
export const CONTENDERS: readonly ScriptedId[] = STAGE_IDS.flatMap((id) =>
  STAGES[id].events.flatMap(({ enemy }) => (isGeneral(enemy) ? [enemy as ScriptedId] : [])),
);
export const MASTERS: readonly ScriptedId[] = STAGE_IDS.map((id) => STAGES[id].finalBoss as ScriptedId);

/** Who comes in a round: mini-bosses, a master, two mini-bosses, a master and one of them; the hero's own reflection. */
export type Tier = "minor" | "master" | "pair" | "court" | "self";
export const TIERS: readonly Tier[] = [
  "minor",
  "minor",
  "minor",
  "master",
  "master",
  "pair",
  "master",
  "pair",
  "court",
  "self",
];

/** Two masters are never up together: two ultimates at once could leave no spot to stand on. */
const NEEDS: Readonly<Record<Tier, readonly ("minor" | "master")[]>> = {
  minor: ["minor"],
  master: ["master"],
  pair: ["minor", "minor"],
  court: ["master", "minor"],
  self: [],
};

/**
 * Who stands at the gates, round by round: drawn from the run's seed. Whoever has been beaten comes again
 * only when everybody else of the same rank has been; whoever was passed over goes to the back of the line.
 */
export class Lineup {
  private readonly rng: Rng;
  private readonly lines: Record<"minor" | "master", ScriptedId[]> = { minor: [], master: [] };

  constructor(seed: number) {
    this.rng = seededRng(deriveSeed(seed, "lineup"));
    this.fill("minor");
    this.fill("master");
  }

  private fill(rank: "minor" | "master"): void {
    const line = this.lines[rank];
    const all = rank === "minor" ? CONTENDERS : MASTERS;
    line.push(
      ...shuffled(
        all.filter((id) => !line.includes(id)),
        this.rng,
      ),
    );
  }

  /** The two that stand at the gates before `round` (from 1); one of nobody for the last. */
  offer(round: number): ScriptedId[][] {
    const needs = NEEDS[TIERS[round - 1]];
    if (needs.length === 0) return [[]];
    for (const rank of ["minor", "master"] as const)
      if (this.lines[rank].length < needs.filter((n) => n === rank).length * 2) this.fill(rank);
    const next = { minor: 0, master: 0 };
    return [0, 1].map(() => needs.map((rank) => this.lines[rank][next[rank]++]));
  }

  /** `taken` was picked and `left` passed over. */
  pick(taken: readonly ScriptedId[], left: readonly ScriptedId[]): void {
    for (const line of Object.values(this.lines)) {
      for (const id of [...taken, ...left]) {
        const k = line.indexOf(id);
        if (k < 0) continue;
        line.splice(k, 1);
        if (left.includes(id)) line.push(id);
      }
    }
  }

  /** One more of the crowd of mini-bosses, nobody of `not` (雙影). */
  second(not: readonly ScriptedId[]): ScriptedId {
    const free = CONTENDERS.filter((id) => !not.includes(id));
    return free[Math.floor(this.rng() * free.length)];
  }
}
