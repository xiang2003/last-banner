/**
 * 天降異象 (omens): a few times a run the heavens change the rules of the battlefield for half a
 * minute. Each is a gift and a danger at once. What they do is in game/omens, how they look in
 * render/OmenView; the numbers are here.
 */
export const OMEN = {
  /** Seconds it is announced ahead, and how long it lasts. */
  lead: 3,
  seconds: 30,
  /** When the omens of a run's ten minutes begin, give or take `jitter` seconds. */
  at: [150, 315, 540],
  jitter: 8,
  /** Endless mode: after those, one this often (and its own jitter). */
  every: 180,
  everyJitter: 12,
  /** No omen this close (s) to a boss's arrival. */
  clear: 20,
  /** Seconds its sentence stays on screen after it has begun. */
  noticeFor: 3,
} as const;

export type OmenId =
  "mountain" | "gravity" | "ghosts" | "eclipse" | "gold" | "giants" | "twins" | "silence" | "meteors";

export interface OmenDef {
  name: string;
  /** What changes, for good and for bad. */
  text: string;
  /** What to do about it. */
  advice: string;
}

export const OMENS: Readonly<Record<OmenId, OmenDef>> = {
  mountain: {
    name: "不動如山",
    text: "你站定，敵人就幾乎停住；你一走動，他們便狂奔",
    advice: "站著蓄滿山勢，再一步震開他們",
  },
  gravity: {
    name: "顛倒重力",
    text: "被打中的敵人飛上天，砸傷底下的同伴；地面滑得像冰",
    advice: "往人堆裡打，提早轉彎",
  },
  ghosts: {
    name: "亡者倒戈",
    text: "誰倒下誰換邊：死去的敵人替你衝鋒，倒下的兵種回頭咬你",
    advice: "多殺，護好你的兵",
  },
  eclipse: {
    name: "日蝕",
    text: "暗處的敵人看不見你，受到的傷害加倍；一踏進光裡就撲上來",
    advice: "拉開距離，專打暗處",
  },
  gold: {
    name: "黃金雨",
    text: "天上落下金塊，敵人也會搶，吃了就變大變強",
    advice: "搶先去撿；被吃掉的，打倒他加倍討回",
  },
  giants: {
    name: "巨人之夢",
    text: "幾個敵人脹成巨人，一步踩扁一片同類，也踩你",
    advice: "引巨人走進敵群，避開落腳的紅圈；打倒他有寶藏",
  },
  twins: {
    name: "雙生命運",
    text: "敵人兩兩以光線相連，一個受傷，另一個同樣受傷；落單的會發狂",
    advice: "找連著大傢伙的小兵打",
  },
  silence: {
    name: "靜默",
    text: "你的武器全部沉默，兵種加倍狂怒",
    advice: "別躲，直接衝進人群把他們撞飛",
  },
  meteors: {
    name: "流星祭",
    text: "流星砸向最密的敵群；你停下腳步，就換砸你",
    advice: "別停步，回頭撿隕坑裡的經驗",
  },
};

export const OMEN_IDS = Object.keys(OMENS) as OmenId[];

// The omens' own numbers. Damage is in shares of what a common enemy has in HP at that minute.

/** 不動如山. */
export const MOUNTAIN = {
  /** How fast time runs for the enemies while the hero stands, and while it moves. */
  still: 0.06,
  rush: 1.45,
  /** How quickly it changes between the two (per second). */
  turn: 9,
  /** 山勢: seconds of standing that fill it, and the least (0–1) that breaks loose with a step. */
  full: 2.5,
  least: 0.3,
  /** The quake of a full one: radius (m), damage and push. */
  radius: 4.4,
  damage: 1,
  shove: 14,
} as const;

/** 顛倒重力. */
export const GRAVITY = {
  /** Seconds in the air, seconds dazed after the fall, and until it can be thrown again. */
  air: 0.8,
  daze: 0.35,
  again: 3,
  /** Thrown this far (m), and at most so many in the air at once. */
  near: 1.4,
  far: 3.2,
  most: 32,
  /** A body coming down: how wide, what it does to those under it and to itself, and the push. */
  radius: 1.15,
  damage: 0.4,
  own: 0.25,
  shove: 4,
  /** Ice: seconds the hero takes to come round to a new course. */
  glide: 0.55,
} as const;

/** 亡者倒戈. */
export const GHOSTS = {
  most: 40,
  /** Our own ghosts: how long they last, how fast they run, how far they see, what they hit with. */
  seconds: 6,
  speed: 4.6,
  sight: 10,
  damage: 0.45,
  every: 0.6,
  reach: 0.65,
  /** The ghost of a fallen soldier: it goes for the hero until the soldier is back up. */
  foeSpeed: 3.7,
  foeDamage: 9,
  foeEvery: 1.1,
} as const;

/** 日蝕. */
export const ECLIPSE = {
  /** The circle of light around the hero (m); an enemy that comes in must be this far out to forget. */
  light: 4.8,
  forget: 1.5,
  /** What a blow on an enemy in the dark is multiplied by. */
  blow: 2,
  /** How fast the blind wander, and how much of it still leads to the hero. */
  wander: 0.6,
  drawn: 0.3,
  /** Whoever steps into the light: faster and stronger, for so long. */
  haste: 1.7,
  might: 1.25,
  frenzy: 2,
} as const;

/** 黃金雨. */
export const GOLD = {
  most: 40,
  /** One falls this often (s), this far from the hero (m), for so long. */
  every: 0.3,
  near: 2.5,
  far: 9,
  fall: 0.9,
  /** Experience in each: at the start of a run, and more per minute. */
  worth: 1.2,
  worthPerMinute: 0.2,
  /** It is the hero's from this near (m; then it flies in like any gem). */
  reach: 2.4,
  /** Enemies this near go for it, and eat it when they stand on it. */
  smell: 4,
  bite: 0.6,
  /** Each one eaten: HP (in a common enemy's) and size; at most so many. */
  hp: 0.8,
  grow: 0.1,
  fill: 6,
  /** Slay the eater: this much more than it ate. */
  interest: 2,
} as const;

/** 巨人之夢. */
export const GIANTS = {
  /** So many at the start, another one this often (s), at most so many in all. */
  first: 3,
  every: 7,
  most: 6,
  /** They grow this far from the hero (m), in so many seconds, to this size. Only the drawing grows. */
  near: 5,
  far: 13,
  growFor: 1.2,
  size: 2.7,
  /** HP next to what it had, and walking speed. */
  hp: 11,
  speed: 0.8,
  /** A step every so many seconds: where the foot comes down (ahead), how wide, how long it shows. */
  step: 1.1,
  stride: 0.9,
  radius: 1.5,
  warn: 0.8,
  /** What it does to its own kind, and to the hero and soldiers (HP). */
  damage: 0.9,
  shove: 9,
  hurt: 10,
  /** What bursts out of one: so many gems, each worth this at the start of a run and more per minute. */
  gems: 8,
  worth: 2,
  worthPerMinute: 0.3,
} as const;

/** 雙生命運. */
export const TWINS = {
  /** At most so many pairs; tied this far apart at most (m), and let go when they are further. */
  most: 200,
  reach: 7,
  slack: 11,
  /** Whoever loses its twin: seconds of frenzy, faster and stronger. */
  frenzy: 3.5,
  haste: 1.6,
  might: 1.4,
} as const;

/** 靜默. */
export const SILENCE = {
  /** The soldiers' attack speed. */
  fury: 2,
  /** The hero's charge: how near (m past the bodies), damage, push, and until one can be hit again. */
  reach: 0.55,
  damage: 0.7,
  shove: 15,
  again: 0.7,
  daze: 0.35,
} as const;

/** 流星祭. */
export const METEORS = {
  /** One on the crowd this often (s); the ground shows it so long ahead. */
  every: 1.1,
  warn: 1.7,
  radius: 2,
  damage: 1.6,
  /** What it does to the hero and soldiers (HP). */
  hurt: 16,
  /** Standing still this long brings one down on the hero, and then one this often. */
  still: 0.7,
  stillEvery: 1,
  /** The crater's gems, each worth this at the start of a run and more per minute. */
  gems: 3,
  worth: 1.5,
  worthPerMinute: 0.25,
  /** The densest of so many places looked at, at most this far from the hero (m). */
  looks: 6,
  far: 10,
} as const;
