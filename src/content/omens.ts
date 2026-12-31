import type { Art } from "./enemyArts";
import type { WeaponId } from "./upgrades";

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
  | "mountain"
  | "gravity"
  | "ghosts"
  | "eclipse"
  | "gold"
  | "giants"
  | "twins"
  | "silence"
  | "meteors"
  | "mirror"
  | "echo"
  | "statues"
  | "lava"
  | "ball"
  | "dominoes"
  | "yinyang"
  | "bubbles";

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
  mirror: {
    name: "鏡中之我",
    text: "你的倒影走出鏡面：你進他也進，還拿著你的武器打你，連怪物一起打",
    advice: "往鏡面衝，貼身打碎他；碎了有寶箱",
  },
  echo: {
    name: "時光殘影",
    text: "兩秒前的你仍在戰鬥，敵人分不清真假；兩秒前倒下的敵人也會再站起來",
    advice: "別走回頭路，讓殘影替你引開敵人",
  },
  // 眾神的遊戲: the heavens are bored, and the battlefield is their playground.
  statues: {
    name: "木頭人",
    text: "天眼數到三就張開：誰還在動，雷就劈誰，敵人也不例外",
    advice: "數到三就停下腳步；站著不動，誰也傷不了你",
  },
  lava: {
    name: "岩漿地板",
    text: "大地化成岩漿，只有浮島能站；敵人踩進來一樣會燒",
    advice: "島緣開始閃就要沉了，趕快跳到下一座",
  },
  ball: {
    name: "蹴鞠",
    text: "天上掉下一顆大鞠球：撞上去，就把它踢進敵群",
    advice: "別讓球停下來，敵人會踢回來；看到紅線就閃開",
  },
  // 萬物有形: the heavens give everything another shape.
  dominoes: {
    name: "骨牌",
    text: "小兵化成石牌排隊走來，打起來很硬；倒下的會壓倒後一塊，越倒越重",
    advice: "站在一列的盡頭，打倒最前面那塊",
  },
  yinyang: {
    name: "陰陽",
    text: "太極在腳下轉：陽面出手重，挨打也重；陰面全軍療傷，出手卻輕",
    advice: "帶敵人跨過分界，他們會被撕開；魚眼裡只有好處",
  },
  bubbles: {
    name: "泡影",
    text: "被你打中的小兵不會倒下，而是裝進泡泡飄走；放著不管會氣沖沖掉出來",
    advice: "跑去撞破泡泡，把裡面的敵人射進人群",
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
  most: 24,
  /** Our own ghosts: how long they last, how fast they run, how far they see, what they hit with. */
  seconds: 5,
  speed: 4.6,
  sight: 10,
  damage: 0.3,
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

/** 鏡中之我. */
export const MIRROR = {
  /** The mirror stands this far from the hero (m), comes after it so fast (m/s), and never stays farther behind. */
  gap: 1.9,
  drift: 1.1,
  far: 3,
  /** The reflection's HP, in a common enemy's. */
  hp: 60,
  /** Seconds until its first blow. */
  first: 1.8,
  /** Its blows grow by this share a minute; to the crowd they do so much, and push it. */
  mightPerMinute: 0.05,
  crowd: 2,
  shove: 7,
  /** It breaks: the shards fly so far (m), and what they do. */
  shards: 6,
  cut: 3,
  /** Seconds the omen lasts on after that. */
  after: 1.4,
} as const;

/**
 * What the reflection makes of each of the hero's weapons: the same thing, coming at the hero, announced
 * on the ground like any enemy's (`every`: seconds of rest after it).
 */
export const MIRROR_ARTS: Readonly<Record<WeaponId, Art>> = {
  whirl: {
    name: "旋風劍斬",
    kind: "whirl",
    look: "steel",
    reach: 4.4,
    stand: 0.8,
    every: 0.8,
    damage: 10,
    inner: 0,
    radius: 3.4,
  },
  fireball: {
    name: "火球投擲",
    kind: "rain",
    look: "fire",
    thrown: "rock",
    reach: 12,
    stand: 0.7,
    every: 1.1,
    damage: 10,
    count: 3,
    spread: 1.9,
    radius: 1.25,
    warn: 1.05,
    gap: 0.2,
  },
  chain: {
    name: "連鎖閃電",
    kind: "rain",
    look: "steel",
    reach: 12,
    stand: 0.6,
    every: 1.1,
    damage: 8,
    count: 5,
    spread: 2.3,
    radius: 0.85,
    warn: 0.9,
    gap: 0.12,
  },
  frost: {
    name: "冰霜新星",
    kind: "wave",
    look: "steel",
    reach: 9,
    stand: 0.8,
    every: 1.6,
    damage: 9,
    rings: 2,
    gap: 0.6,
    radius: 9,
    speed: 5.5,
    half: 0.55,
  },
  arcane: {
    name: "奧術飛彈",
    kind: "cross",
    look: "shadow",
    reach: 12,
    stand: 0.7,
    every: 1.4,
    damage: 9,
    speed: 7.5,
    lean: 0.95,
  },
  holy: {
    name: "聖光審判",
    kind: "rain",
    look: "holy",
    reach: 12,
    stand: 0.8,
    every: 1.1,
    damage: 10,
    count: 4,
    spread: 2.1,
    radius: 1.05,
    warn: 1,
    gap: 0.26,
  },
  poison: {
    name: "毒霧瓶",
    kind: "rain",
    look: "venom",
    thrown: "flask",
    reach: 12,
    stand: 0.7,
    every: 1.4,
    damage: 6,
    count: 2,
    spread: 2.4,
    radius: 1.3,
    warn: 1.05,
    gap: 0.3,
    pool: 3,
  },
  trail: {
    name: "烈焰足跡",
    kind: "spikes",
    look: "fire",
    reach: 10,
    stand: 0.7,
    every: 1.1,
    damage: 10,
    rows: 1,
    fan: 0,
    length: 10,
    radius: 0.85,
    warn: 0.8,
    speed: 9,
  },
  axe: {
    name: "迴旋飛斧",
    kind: "cross",
    look: "steel",
    reach: 12,
    stand: 0.7,
    every: 1.4,
    damage: 10,
    speed: 8.5,
    lean: 0.7,
  },
  shield: {
    name: "守護飛盾",
    kind: "prison",
    look: "holy",
    reach: 12,
    stand: 0.8,
    every: 1,
    damage: 10,
    inner: 1.2,
    radius: 3,
    warn: 1.05,
  },
  lance: {
    name: "破陣長槍",
    kind: "snipe",
    look: "steel",
    reach: 12,
    stand: 0.85,
    every: 0.9,
    damage: 13,
    length: 13,
    width: 0.6,
  },
  dice: {
    name: "命運骰子",
    kind: "rain",
    look: "steel",
    thrown: "rock",
    reach: 12,
    stand: 0.7,
    every: 1.1,
    damage: 10,
    count: 4,
    spread: 3,
    radius: 1.5,
    warn: 1,
    gap: 0.18,
  },
  fireworks: {
    name: "沖天煙火",
    kind: "rain",
    look: "fire",
    thrown: "rock",
    reach: 12,
    stand: 0.7,
    every: 1.2,
    damage: 9,
    count: 6,
    spread: 3.6,
    radius: 1.3,
    warn: 1.05,
    gap: 0.13,
  },
  brush: {
    name: "潑墨揮毫",
    kind: "snipe",
    look: "shadow",
    reach: 11,
    stand: 0.9,
    every: 1,
    damage: 12,
    length: 12,
    width: 0.9,
  },
  gale: {
    name: "疾風連斬",
    kind: "spikes",
    look: "steel",
    reach: 9,
    stand: 0.7,
    every: 1.1,
    damage: 8,
    rows: 3,
    fan: 0.8,
    length: 9,
    radius: 0.6,
    warn: 0.75,
    speed: 13,
  },
  quake: {
    name: "雷錘震地",
    kind: "scales",
    look: "bone",
    reach: 12,
    stand: 0.9,
    every: 1.3,
    damage: 11,
    radius: 3.4,
    warn: 1,
    gap: 0.8,
  },
};

/** 時光殘影. */
export const ECHO = {
  /** How far behind the hero its echo is (s): near enough to be on the screen, a phone's too. */
  lag: 2,
  /** Its blows: this share of the hero's own, on whoever is this near to where they fell (m). */
  share: 0.6,
  reach: 1,
  /** The fallen rise again with this share of their HP; at most so many wait for it. */
  hp: 0.6,
  most: 200,
  /** The ground shows it so long ahead (s). */
  warn: 1,
  /** Enemies this near to the echo (m), and nearer than to the hero, take it for the hero. */
  sight: 7,
} as const;

/** 木頭人. */
export const STATUES = {
  /** It counts to three: seconds from one beat to the next, the quickest and the slowest. */
  beat: [0.42, 0.95],
  /** Then the eye is open for so long, and shut for so long before it counts again. */
  open: 1.5,
  shut: 0.45,
  /** How fast time runs for the enemies while it counts, and under its eye. */
  rush: 1.3,
  still: 0.02,
  /** Seconds the hero has to come to a stop; a step after that costs so much HP, once a look. */
  grace: 0.3,
  hurt: 10,
  /** One of the crowd cannot hold still, this often (s): out of the so many nearest, this near (m). */
  every: 0.09,
  among: 28,
  sight: 8.5,
  damage: 3,
  /** Experience each of them leaves: at the start of a run, and more per minute. */
  worth: 1.2,
  worthPerMinute: 0.2,
} as const;

/** 岩漿地板. */
export const LAVA = {
  /** At most so many islands, so wide (m, the smallest and the widest). */
  most: 6,
  radius: [1.8, 2.5],
  /** One stands so long (s), takes so long to rise, and shows so long ahead that it goes down. */
  stands: [5, 8],
  rises: 0.5,
  sinks: 1.4,
  /** The next one rises this often (s), so far (m) from the one nearest to the hero, with a gap between. */
  every: 1,
  step: [3.8, 5.4],
  gap: 0.45,
  /** Further from the hero than this (m) one is no use any more. */
  far: 13,
  /** The hero burns after so long in the lava (s), this often, for so much (HP). */
  grace: 0.35,
  tick: 0.5,
  hurt: 3,
  /** Whoever comes after the hero wades through it, this fast next to walking. */
  wade: 0.5,
  /** Everybody else in it loses so much a second, a part of it this often (s). */
  burn: 0.3,
  part: 0.5,
} as const;

/** 蹴鞠. */
export const BALL = {
  radius: 0.62,
  /** It comes down so far from the hero (m), in so many seconds, on whoever stands there. */
  ahead: 2.6,
  fall: 0.9,
  crash: 1.7,
  /** The hero's kick (m/s); how much of its speed it keeps after a second, and after a body it bowls over. */
  kick: 13,
  keeps: 0.66,
  spent: 0.965,
  /** The pitch goes with the hero: at its edge (m) the ball comes back, with so much of its speed. */
  pitch: 4.5,
  bounce: 0.92,
  /** Faster than this (m/s) it bowls over whoever it meets: at a full kick so hard, pushed so fast. */
  fast: 3,
  damage: 1.7,
  shove: 9,
  /** The big ones are bumpers: so much harder, and it comes off them like off the edge. */
  bumper: 2.5,
  /** Seconds until it can hit the same one again, and be kicked again. */
  again: 0.35,
  rekick: 0.25,
  /** Slower than that, an enemy who gets to it kicks it at the hero: shown so long (s), this wide (m). */
  aim: 0.65,
  width: 1.1,
  theirs: 17,
  hurt: 13,
} as const;

/** 骨牌. */
export const DOMINOES = {
  /** What gets through their stone of a blow. */
  stone: 0.75,
  /** Rows round the hero, how much they wind (radians a metre) and turn (radians a second). */
  rows: 7,
  winds: 0.12,
  turns: 0.1,
  /** How hard one steps aside into its row (1: as hard as it walks on), and how near (m) no longer. */
  aside: 1.4,
  near: 1.7,
  /** Seconds a tile takes to come down, how far it reaches (m), how far to either side, and how much further
   * (for each metre) the further off. */
  falls: 0.11,
  reach: 2.6,
  wide: 0.5,
  opens: 0.4,
  /** What the first one does to the next, how much more every one after it, and at most. */
  damage: 1.2,
  more: 0.2,
  most: 6,
  /** With every so many in a row, so many crystals (`worth` XP each). */
  great: 12,
  gems: 6,
  worth: 2,
  /** Fallen tiles kept, and seconds they lie there. */
  room: 256,
  lies: 2.6,
} as const;

/** 陰陽. */
export const YINYANG = {
  /** How far its rim is from its middle, how wide its eyes are (m), and how fast it turns (radians a second). */
  wide: 9,
  eye: 1.6,
  turns: 0.32,
  /** It comes along once the hero is so far from its middle (m), so fast (m/s). */
  slack: 5.5,
  follows: 7,
  /** What the hero's blows are worth in either half, and what the enemies' are in the light one. */
  light: { might: 1.6, frail: 1.5 },
  /** Shares of their full HP the hero and the soldiers get back in a second. */
  dark: { might: 0.6, heals: 0.012, mends: 0.03 },
  /** What it does to whoever gets from one half into the other, and seconds until it can again. */
  tears: 1,
  again: 1.5,
} as const;

/** 泡影. */
export const BUBBLES = {
  /** Bubbles at once, how many fit in one, how wide one is (m), and for each more in it. */
  most: 24,
  holds: 4,
  wide: 0.95,
  more: 0.16,
  /** How high it floats (m), how fast it drifts (m/s), and seconds until it bursts by itself. */
  high: 0.5,
  drifts: 0.6,
  lasts: 5,
  /** Seconds before the hero can burst it, and how near they have to come (m from its skin). */
  sets: 0.3,
  touch: 0.3,
  /** Seconds until the same one can be caught again. */
  again: 2.5,
  /** Out of a bubble nobody burst, they are angry so long, so much faster and stronger. */
  angry: 4,
  haste: 1.35,
  might: 1.25,
  /** Those who fly out of a burst one: how far (m), for how long, and how long they are dazed (s). */
  far: 4.6,
  air: 0.4,
  daze: 0.6,
  fliers: 64,
  /** Where one comes down: how wide (m), what it does to the others and to itself, and how it pushes them. */
  radius: 1.5,
  damage: 1.5,
  own: 1.2,
  shove: 7,
} as const;
