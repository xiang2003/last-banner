import { clearFrame, composite, createFrame } from "pixelfx";
import { Feel } from "../feel/Feel";
import { FIRE, GOLD, RESPONSES, WIND, type CueResponse } from "../feel/responses";
import type { CueName } from "../game/cues";
import { FxPool } from "../render/FxPool";

/**
 * A page that plays the skills' pixel effects side by side, before and after decisions 55 and 58,
 * through the game's own Feel, RESPONSES and FxPool: what a cue looks like here is what it looks
 * like in a run (without the 3D scene). Dev and review only; the game does not load it.
 */

/** Game pixels per metre and the camera's foreshortening, as in a run (270 px tall, 12 m, 55°). */
const PPM = 270 / 12;
const TILT = Math.sin((55 * Math.PI) / 180);
const W = 240;
const H = 150;
const BG = 0x2a2430;

/** One cue played at `t` seconds into a loop; x, z in metres from the hero. */
interface Ev {
  t: number;
  cue: CueName;
  x?: number;
  z?: number;
  size?: number;
  value?: number;
}

interface Card {
  title: string;
  when: string;
  /** Seconds per loop. */
  period: number;
  /** The cues of loop `k`, before and after. */
  before: (k: number) => Ev[];
  after: (k: number) => Ev[];
  /** Enemies to mark in loop `k` (x, z, elite). */
  dots?: (k: number) => [number, number, boolean?][];
  /** The new effects it uses, for the caption. */
  fx: string;
}

interface Section {
  weapon: string;
  cards: Card[];
  /** Which batch: 1 (decision 55) or 2 (decision 58). */
  batch?: 1 | 2;
}

/**
 * How the cues that changed their look in place (the same cue, a new effect) were answered before
 * decision 58, for the second batch's "before" side.
 */
const BEFORE_58: Partial<Record<CueName, CueResponse>> = {
  meteor: { fx: { id: "groundSlam", palette: FIRE, sizeOption: "reach", priority: 2 } },
  shatter: { fx: { id: "snowflakeBurst", every: 0.05 } },
  hammer: { fx: { id: "smite", palette: GOLD, priority: 3 } },
  heroDodge: { fx: { id: "critHit", palette: WIND, priority: 3 } },
  heroRally: { fx: { id: "smite", palette: GOLD, priority: 5 } },
  thorns: { fx: { id: "groundSlam", palette: GOLD, sizeOption: "reach", priority: 2, every: 0.2 } },
  echo: { fx: { id: "manaBurst", palette: WIND, priority: 1, every: 0.5 } },
  gravity: { fx: { id: "manaBurst", palette: GOLD, priority: 3 } },
  warhorn: { fx: { id: "collectBurst", palette: GOLD, priority: 2 } },
};

/** A turn per loop, so directional effects show every way round. */
const heading = (k: number) => -0.4 + k * 0.9;
const along = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d];
const ring = (n: number, r: number, turn = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => along(turn + (i / n) * Math.PI * 2, r));
const hits = (cue: CueName, at: [number, number][], t = 0, gap = 0): Ev[] =>
  at.map(([x, z], i) => ({ t: t + i * gap, cue, x, z }));

const LINE = [1.4, 2.4, 3.4];

const SECTIONS: Section[] = [
  {
    weapon: "破陣長槍",
    cards: [
      {
        title: "破陣長槍（基本型）",
        when: "每次刺出一槍；刺中精英與首領時另有金色爆擊",
        period: 1.4,
        before: (k) => hits("lanceHit", [...LINE.map((d) => along(heading(k), d)), along(heading(k), 4)]),
        after: (k) => [
          { t: 0, cue: "lanceThrust", size: 4.2, value: heading(k) },
          ...hits(
            "lanceHit",
            LINE.map((d) => along(heading(k), d)),
          ),
          { t: 0, cue: "lancePierce", x: along(heading(k), 4)[0], z: along(heading(k), 4)[1] },
        ],
        dots: (k) => [...LINE.map((d) => along(heading(k), d)), [...along(heading(k), 4), true]],
        fx: "melee/thrust（鋼色，會轉向）＋ impacts/crit-hit（金色）",
      },
      {
        title: "龍槍",
        when: "一槍又長又寬，槍尖炸開",
        period: 1.8,
        before: (k) =>
          hits(
            "lanceHit",
            [1.5, 2.6, 3.7, 4.6].map((d) => along(heading(k), d)),
          ),
        after: (k) => [
          { t: 0, cue: "dragonThrust", size: 4.8, value: heading(k) },
          { t: 0.12, cue: "dragonTip", x: along(heading(k), 4.8)[0], z: along(heading(k), 4.8)[1] },
          ...hits(
            "lanceHit",
            [1.5, 2.6, 3.7].map((d) => along(heading(k), d)),
          ),
        ],
        dots: (k) => [1.5, 2.6, 3.7, 4.6].map((d) => along(heading(k), d)),
        fx: "melee/thrust（金色，會轉向）＋ explosions/small-explosion（1.2 秒）",
      },
      {
        title: "連環槍",
        when: "連刺 4 下，每下兩槍、重新瞄準",
        period: 1.6,
        before: (k) =>
          [0, 0.14, 0.28, 0.42].flatMap((t, i) =>
            hits("lanceHit", [along(heading(k) + i * 0.5, 2.6), along(heading(k) + i * 0.5 + 0.3, 2.6)], t),
          ),
        after: (k) =>
          [0, 0.14, 0.28, 0.42].flatMap((t, i) => [
            { t, cue: "flurryThrust", size: 3.4, value: heading(k) + i * 0.5 },
            { t, cue: "flurryThrust", size: 3.4, value: heading(k) + i * 0.5 + 0.3 },
            ...hits("lanceHit", [along(heading(k) + i * 0.5, 2.6)], t),
          ]),
        dots: (k) => [0, 1, 2, 3].map((i) => along(heading(k) + i * 0.5, 2.6)),
        fx: "melee/thrust（藍白，會轉向）",
      },
      {
        title: "十字槍陣",
        when: "四面同時刺出",
        period: 1.4,
        before: (k) => hits("lanceHit", ring(4, 2.6, (k * Math.PI) / 4)),
        after: (k) => [{ t: 0, cue: "crossLances" }, ...hits("lanceHit", ring(4, 2.6, (k * Math.PI) / 4))],
        dots: (k) => ring(4, 2.6, (k * Math.PI) / 4),
        fx: "holy/sunburst（金色，0.8 秒）",
      },
    ],
  },
  {
    weapon: "迴旋飛斧",
    cards: [
      {
        title: "雙刃迴旋",
        when: "每次朝四面丟出飛斧",
        period: 1.4,
        before: (k) => hits("axeHit", ring(4, 2.4, (k * Math.PI) / 4), 0.25, 0.04),
        after: (k) => [
          { t: 0, cue: "twinThrow", size: 1.4 },
          ...hits("axeHit", ring(4, 2.4, (k * Math.PI) / 4), 0.25, 0.04),
        ],
        dots: (k) => ring(4, 2.4, (k * Math.PI) / 4),
        fx: "melee/spin-slash（金色，小號）",
      },
      {
        title: "巨斧",
        when: "巨斧砍中敵人（沿著飛行方向）",
        period: 1.6,
        before: (k) =>
          hits(
            "axeHit",
            [1.6, 2.8, 4].map((d) => along(heading(k), d)),
            0.1,
            0.12,
          ),
        after: (k) =>
          [1.6, 2.8, 4].map((d, i) => ({
            t: 0.1 + i * 0.12,
            cue: "greatAxeHit" as const,
            x: along(heading(k), d)[0],
            z: along(heading(k), d)[1],
            value: heading(k),
          })),
        dots: (k) => [1.6, 2.8, 4].map((d) => along(heading(k), d)),
        fx: "melee/heavy-cleave（會轉向，最多 0.25 秒一次）",
      },
      {
        title: "斧刃風暴",
        when: "飛斧回來後繞著英雄轉 3 秒",
        period: 3,
        before: () => hits("axeHit", ring(6, 2.4), 0, 0.4),
        after: () => [
          ...[0, 0.5, 1, 1.5, 2, 2.5].map((t) => ({ t, cue: "axeCircle" as const, size: 2.4 })),
          ...hits("axeHit", ring(6, 2.4), 0, 0.4),
        ],
        dots: () => ring(6, 2.4),
        fx: "melee/spin-slash（青色，每 0.5 秒）",
      },
    ],
  },
  {
    weapon: "守護飛盾",
    cards: [
      {
        title: "聖盾環",
        when: "8 面盾撞到敵人",
        period: 1.6,
        before: () => hits("shieldHit", ring(8, 2.5), 0, 0.18),
        after: () => hits("holyShieldHit", ring(8, 2.5), 0, 0.18),
        dots: () => ring(8, 2.5),
        fx: "impacts/shield-block（金色，最多 0.25 秒一次）",
      },
      {
        title: "尖刺盾",
        when: "轉得很快的尖刺盾砍中敵人",
        period: 1.2,
        before: () => hits("shieldHit", ring(8, 2.2), 0, 0.1),
        after: () => hits("spikeHit", ring(8, 2.2), 0, 0.1),
        dots: () => ring(8, 2.2),
        fx: "impacts/crit-hit（血紅）",
      },
    ],
  },
  {
    weapon: "毒霧瓶",
    cards: [
      {
        title: "瘟疫",
        when: "死在毒霧裡的敵人原地冒出新的毒霧",
        period: 2.6,
        before: () => [{ t: 0, cue: "flask", x: -2, z: 0 }],
        after: () => [
          { t: 0, cue: "flask", x: -2, z: 0 },
          { t: 0.8, cue: "plagueSpread", x: 0.2, z: -0.6 },
          { t: 1.4, cue: "plagueSpread", x: 2.4, z: 0.6 },
        ],
        dots: () => [
          [-2, 0],
          [0.2, -0.6],
          [2.4, 0.6],
        ],
        fx: "nature/spore-burst（毒綠，1.4 秒）",
      },
      {
        title: "腐蝕",
        when: "毒霧裡受到 +25% 傷害的敵人",
        period: 2,
        before: () => [{ t: 0, cue: "flask" }],
        after: () => [
          { t: 0, cue: "flask" },
          ...hits("corrode", ring(3, 0.9, 0.5), 0.3, 0.3),
          ...hits("corrode", ring(3, 0.9, 1.5), 1.2, 0.25),
        ],
        dots: () => [...ring(3, 0.9, 0.5), ...ring(3, 0.9, 1.5)],
        fx: "nature/acid-splash（1.2 秒，最多 0.2 秒一次）",
      },
      {
        title: "毒沼",
        when: "毒瓶落地變成大片毒沼",
        period: 3,
        before: () => [{ t: 0, cue: "flask", size: 3 }],
        after: () => [{ t: 0, cue: "bogBurst", size: 3 }],
        dots: () => ring(5, 1.6, 0.3),
        fx: "nature/toxic-puddle（2.5 秒後淡出）",
      },
    ],
  },
  {
    weapon: "烈焰足跡",
    cards: [
      {
        title: "焦土",
        when: "火痕上有敵人在燒",
        period: 2.4,
        before: () =>
          hits(
            "flame",
            [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
            0,
            0.3,
          ),
        after: () => [
          ...hits(
            "flame",
            [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
            0,
            0.3,
          ),
          { t: 0, cue: "scorch", x: -1.6, z: 0.3 },
          { t: 0.9, cue: "scorch", x: 1.6, z: 0.3 },
        ],
        dots: () => [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
        fx: "fire/flame-pillar（1.2 秒，最多 0.8 秒一次）",
      },
    ],
  },
  {
    weapon: "疾風連斬",
    cards: [
      {
        title: "殘影連斬",
        when: "殘影在同一處再斬一次",
        period: 1.4,
        before: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          { t: 0.3, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
        ],
        after: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          {
            t: 0.3,
            cue: "afterimageSlash",
            x: along(heading(k), 1.4)[0],
            z: along(heading(k), 1.4)[1],
            size: 2.4,
            value: heading(k),
          },
        ],
        dots: (k) => [along(heading(k), 1.6), along(heading(k) + 0.4, 2)],
        fx: "melee/double-slash（風綠，會轉向）",
      },
      {
        title: "狂刃亂舞",
        when: "狂刃疊到 5、10…層",
        period: 3,
        before: (k) =>
          [0, 0.4, 0.8, 1.2, 1.6].map((t, i) => ({
            t,
            cue: "galeSlash" as const,
            x: along(heading(k) + i, 1.4)[0],
            z: along(heading(k) + i, 1.4)[1],
            size: 2.4,
          })),
        after: (k) => [
          ...[0, 0.4, 0.8, 1.2, 1.6].map((t, i) => ({
            t,
            cue: "galeSlash" as const,
            x: along(heading(k) + i, 1.4)[0],
            z: along(heading(k) + i, 1.4)[1],
            size: 2.4,
          })),
          { t: 1.6, cue: "frenzyStack" },
        ],
        dots: (k) => [0, 1, 2, 3, 4].map((i) => along(heading(k) + i, 1.8)),
        fx: "status/rage（英雄身上，1.5 秒）",
      },
    ],
  },
  {
    weapon: "旋風劍斬",
    cards: [
      {
        title: "劍刃風暴",
        when: "繞身的劍刃砍中敵人",
        period: 1.8,
        before: () => hits("bladeHit", ring(4, 2.2), 0, 0.2),
        after: () => [
          { t: 0, cue: "bladeStorm", size: 2.2 },
          { t: 0.9, cue: "bladeStorm", size: 2.2 },
          ...hits("bladeHit", ring(4, 2.2), 0, 0.2),
        ],
        dots: () => ring(4, 2.2),
        fx: "melee/spin-slash（鋼色，最多 0.6 秒一次）",
      },
    ],
  },
];

/** A cue at a point (x, z in metres). */
const at = (t: number, cue: CueName, [x, z]: [number, number], size = 0, value = 0): Ev => ({
  t,
  cue,
  x,
  z,
  size,
  value,
});
const CROWD: [number, number][] = [
  [2.2, -0.6],
  [-2, 0.8],
  [1, 1.6],
  [-1.2, -1.4],
  [3, 1],
  [-3, -0.4],
];

const SECTIONS_58: Section[] = [
  {
    weapon: "旋風劍斬",
    batch: 2,
    cards: [
      {
        title: "裂地斬",
        when: "旋風斬同時朝四面射出劍氣（每次轉 45°）",
        period: 1.6,
        before: (k) => [
          { t: 0, cue: "whirl", size: 1.8 },
          ...hits("bladeHit", ring(4, 3, (k * Math.PI) / 4), 0.2),
        ],
        after: (k) => [
          { t: 0, cue: "whirl", size: 1.8 },
          ...[0, 1, 2, 3].map((i) => {
            const a = (k * Math.PI) / 4 + (i * Math.PI) / 2;
            return { ...at(0, "rendingWave", along(a, 1.2), 1.8), value: a };
          }),
          ...hits("bladeHit", ring(4, 3, (k * Math.PI) / 4), 0.2),
        ],
        dots: (k) => ring(4, 3, (k * Math.PI) / 4),
        fx: "melee/spear-sweep（四道，沿劍氣方向）",
      },
      {
        title: "血之迴旋",
        when: "範圍更大的迴旋，砍中就回血",
        period: 1.2,
        before: () => [{ t: 0, cue: "whirl", size: 2.4 }],
        after: () => [{ t: 0, cue: "bloodWhirl", size: 2.4 }],
        dots: () => ring(6, 1.8, 0.4),
        fx: "melee/spin-slash（血紅）",
      },
    ],
  },
  {
    weapon: "火球投擲",
    batch: 2,
    cards: [
      {
        title: "隕石",
        when: "預告 0.7 秒後落下巨大隕石",
        period: 2.6,
        before: () => [{ t: 0.7, cue: "meteor", x: 1, z: 0.6, size: 2.2 }],
        after: () => [
          { t: 0, cue: "meteorFall", x: 1, z: 0.6, size: 2.2 },
          { t: 0.7, cue: "meteor", x: 1, z: 0.6, size: 2.2 },
        ],
        dots: () => [
          [1, 0.6],
          [1.8, 0.2],
          [0.4, 1.1],
        ],
        fx: "fire/meteor（叫下來那一刻開始落，落地時正好是傷害；1.5 秒）",
      },
      {
        title: "連環爆",
        when: "火球爆炸後再噴出 5 顆小火球",
        period: 2,
        before: () => [
          { t: 0, cue: "fireballBlast", size: 1.6 },
          ...hits("fireballBlast", ring(5, 2.2, 0.3), 0.45, 0.03),
        ],
        after: () => [
          { t: 0, cue: "clusterBlast", size: 1.6 },
          ...hits("fireballBlast", ring(5, 2.2, 0.3), 0.45, 0.03),
        ],
        dots: () => [[0, 0.2], ...ring(5, 2.2, 0.3)],
        fx: "explosions/firework-burst（火焰色，從炸開那一刻開始）",
      },
      {
        title: "烈焰噴射",
        when: "朝最近的敵人持續噴火",
        period: 2,
        before: (k) =>
          [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2].map((t) => at(t, "flame", along(heading(k), 2.1))),
        after: (k) =>
          [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2].map((t) => ({
            t,
            cue: "flamethrower" as const,
            size: 3.5,
            value: heading(k),
          })),
        dots: (k) => [along(heading(k), 1.6), along(heading(k), 2.6), along(heading(k) + 0.3, 2.2)],
        fx: "fire/flamethrower（會轉向，長度跟著噴射距離）",
      },
    ],
  },
  {
    weapon: "連鎖閃電",
    batch: 2,
    cards: [
      {
        title: "雷暴",
        when: "天空每 0.3 秒落雷",
        period: 2.4,
        before: () => CROWD.map((p, i) => at(i * 0.3, "thunder", p, 1.4)),
        after: () => CROWD.map((p, i) => at(i * 0.3, "stormBolt", p, 1.4)),
        dots: () => CROWD,
        fx: "lightning/lightning-strike（跳過蓄力，最多 0.5 秒一道）",
      },
      {
        title: "球狀閃電",
        when: "緩慢前進的電球，沿路電擊周圍",
        period: 2.4,
        before: (k) =>
          [0, 0.4, 0.8, 1.2, 1.6].flatMap((t, i) =>
            hits("chainHit", [along(heading(k) + 0.5, 0.8 + i * 0.8)], t),
          ),
        after: (k) =>
          [0, 0.4, 0.8, 1.2, 1.6].flatMap((t, i) => [
            at(t, "ballLightning", along(heading(k), 0.6 + i * 0.8)),
            ...hits("chainHit", [along(heading(k) + 0.5, 0.8 + i * 0.8)], t),
          ]),
        dots: (k) => [0, 1, 2, 3, 4].map((i) => along(heading(k) + 0.5, 0.8 + i * 0.8)),
        fx: "lightning/ball-lightning（電球所在處）",
      },
      {
        title: "超載",
        when: "閃電跳 12 次，每一下都電爆",
        period: 2,
        before: () => CROWD.map((p, i) => at(i * 0.06, "thunder", p, 1.2)),
        after: () => CROWD.map((p, i) => at(i * 0.06, "overload", p, 1.2)),
        dots: () => CROWD,
        fx: "scifi/emp-blast（從爆開那一刻開始，最多 0.12 秒一次）",
      },
    ],
  },
  {
    weapon: "冰霜新星",
    batch: 2,
    cards: [
      {
        title: "永凍領域",
        when: "英雄周圍持續的寒氣：每一跳咬住範圍內一隻敵人",
        period: 4,
        before: () => [{ t: 0, cue: "frostNova", size: 4.6 }],
        after: () => [
          { t: 0, cue: "permafrostPulse", size: 4.6 },
          ...CROWD.slice(0, 4).map((p, i) => at(i * 0.4 + 0.1, "permafrost", p)),
          ...CROWD.slice(0, 4).map((p, i) => at(i * 0.4 + 1.8, "permafrost", p)),
        ],
        dots: () => CROWD.slice(0, 4),
        fx: "ice/snowflake-burst（敵人身上，最多 0.2 秒一次；不再每 4 秒一次大新星）",
      },
      {
        title: "碎冰",
        when: "新星擊殺的敵人碎成冰片，連鎖",
        period: 2.4,
        before: () => [
          { t: 0, cue: "frostNova", size: 3 },
          ...CROWD.slice(0, 4).map((p, i) => at(0.05 + i * 0.15, "shatter", p)),
        ],
        after: () => [
          { t: 0, cue: "frostNova", size: 3 },
          ...CROWD.slice(0, 4).map((p, i) => at(0.05 + i * 0.15, "shatter", p)),
        ],
        dots: () => CROWD.slice(0, 4),
        fx: "ice/ice-shatter（從碎開那一刻開始，最多 0.15 秒一次）",
      },
      {
        title: "暴風雪",
        when: "在敵群中心召喚 4 秒的暴風雪",
        period: 4.2,
        before: () => [{ t: 0, cue: "frostNova", x: 1.2, z: 0.3, size: 3.6 }],
        after: () => [{ t: 0, cue: "blizzard", x: 1.2, z: 0.3, size: 3.6 }],
        dots: () => ring(6, 1.2, 0.2).map(([x, z]) => [x + 1.2, z + 0.3] as [number, number]),
        fx: "ice/blizzard-vortex（3.6 秒）",
      },
    ],
  },
  {
    weapon: "奧術飛彈",
    batch: 2,
    cards: [
      {
        title: "分裂飛彈",
        when: "飛彈命中後分裂成兩顆小飛彈",
        period: 1.6,
        before: () => [
          at(0, "arcaneHit", [1.6, 0]),
          at(0.45, "arcaneHit", [2.6, -1]),
          at(0.5, "arcaneHit", [2.8, 0.9]),
        ],
        after: () => [
          at(0, "splitHit", [1.6, 0]),
          at(0.45, "arcaneHit", [2.6, -1]),
          at(0.5, "arcaneHit", [2.8, 0.9]),
        ],
        dots: () => [
          [1.6, 0],
          [2.6, -1],
          [2.8, 0.9],
        ],
        fx: "impacts/parry（紫色，像一分為二的 X）",
      },
      {
        title: "奧術光束",
        when: "對最近的敵人照射持續光束",
        period: 2,
        before: (k) => [0, 0.25, 0.5, 0.75, 1, 1.25].map((t) => at(t, "arcaneHit", along(heading(k), 2))),
        after: (k) =>
          [0, 0.25, 0.5, 0.75, 1, 1.25].flatMap((t) => [
            { t, cue: "arcaneBeam" as const, size: 9, value: heading(k) },
            at(t, "arcaneHit", along(heading(k), 2)),
          ]),
        dots: (k) => [along(heading(k), 2), along(heading(k), 3.4)],
        fx: "arcane/arcane-beam（會轉向，最多 0.35 秒一次）",
      },
    ],
  },
  {
    weapon: "聖光審判",
    batch: 2,
    cards: [
      {
        title: "聖光十字",
        when: "光柱落下時展開十字光刃",
        period: 2.2,
        before: () => CROWD.slice(0, 3).map((p, i) => at(i * 0.3, "holyStrike", p, 1.6)),
        after: () => CROWD.slice(0, 3).map((p, i) => at(i * 0.3, "holyCross", p, 1.6)),
        dots: () => CROWD.slice(0, 3),
        fx: "holy/holy-pillar（光從天上收束下來，跳過開頭）",
      },
      {
        title: "聖域",
        when: "英雄腳下留下聖地，站在裡面回血",
        period: 5,
        before: () => [
          { t: 0, cue: "holyStrike", size: 3.5 },
          ...[0.5, 1.5, 2.5, 3.5].map((t) => ({ t, cue: "heal" as const })),
        ],
        after: () => [
          { t: 0, cue: "sanctuary", size: 3.5 },
          ...[0.5, 1.5, 2.5, 3.5].map((t) => ({ t, cue: "heal" as const })),
        ],
        dots: () => ring(5, 2.4, 0.2),
        fx: "arcane/rune-circle（金色，聖地持續的 5 秒）",
      },
      {
        title: "審判之錘",
        when: "對精英或首領降下巨錘",
        period: 2,
        before: () => [at(0, "hammer", [1.4, 0.4], 1.3)],
        after: () => [at(0, "hammer", [1.4, 0.4], 1.3)],
        dots: () => [[1.4, 0.4, true]],
        fx: "melee/hammer-smash（金色）",
      },
    ],
  },
  {
    weapon: "疾風連斬",
    batch: 2,
    cards: [
      {
        title: "真空刃",
        when: "斬擊同時射出貫穿的風刃",
        period: 1.4,
        before: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          ...hits("bladeHit", [along(heading(k), 3.2), along(heading(k), 4.4)], 0.25, 0.12),
        ],
        after: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          { t: 0, cue: "vacuumBlade", size: 2.4, value: heading(k) },
          ...hits("bladeHit", [along(heading(k), 3.2), along(heading(k), 4.4)], 0.25, 0.12),
        ],
        dots: (k) => [along(heading(k), 1.6), along(heading(k), 3.2), along(heading(k), 4.4)],
        fx: "melee/scythe-reap（風綠，會轉向）",
      },
    ],
  },
  {
    weapon: "雷錘震地",
    batch: 2,
    cards: [
      {
        title: "地裂",
        when: "朝 6 個方向裂開地縫（畫出其中 3 道）",
        period: 2,
        before: (k) => [
          { t: 0, cue: "quake", size: 2 },
          ...hits("bladeHit", ring(6, 2.6, (k * Math.PI) / 6), 0.2, 0.05),
        ],
        after: (k) => [
          { t: 0, cue: "quake", size: 2 },
          ...[0, 2, 4].map((i) => {
            const a = (k * Math.PI) / 6 + (i * Math.PI) / 3;
            return { ...at(0, "fissure", along(a, 3.5), 3.5), value: a };
          }),
          ...hits("bladeHit", ring(6, 2.6, (k * Math.PI) / 6), 0.2, 0.05),
        ],
        dots: (k) => ring(6, 2.6, (k * Math.PI) / 6),
        fx: "nature/quake（沿地縫方向，1.4 秒）",
      },
      {
        title: "雷神之錘",
        when: "砸地後落下 8 道閃電",
        period: 2,
        before: () => [
          { t: 0, cue: "quake", size: 2.2 },
          ...CROWD.map((p, i) => at(0.05 + i * 0.04, "thunder", p, 0.6)),
        ],
        after: () => [
          { t: 0, cue: "thunderGod", size: 2.2 },
          ...CROWD.map((p, i) => at(0.05 + i * 0.04, "thunder", p, 0.6)),
        ],
        dots: () => CROWD,
        fx: "lightning/thunderclap（範圍跟著砸地半徑）",
      },
      {
        title: "山崩",
        when: "一次超大的砸地，定身更久",
        period: 2.4,
        before: () => [{ t: 0, cue: "quake", size: 3.4 }],
        after: () => [{ t: 0, cue: "avalanche", size: 3.4 }],
        dots: () => ring(6, 2.2, 0.3),
        fx: "explosions/dirt-explosion（1.2 秒）",
      },
    ],
  },
  {
    weapon: "烈焰足跡",
    batch: 2,
    cards: [
      {
        title: "火龍捲",
        when: "火痕上每秒捲起一道火柱",
        period: 2,
        before: () => [at(0, "fireballBlast", [-1.2, 0.4], 1.2), at(1, "fireballBlast", [1.2, 0.4], 1.2)],
        after: () => [at(0, "firestorm", [-1.2, 0.4], 1.2), at(1, "firestorm", [1.2, 0.4], 1.2)],
        dots: () => [
          [-1.2, 0.4],
          [1.2, 0.4],
          [0, 0.6],
        ],
        fx: "fire/fire-tornado（矮一點，1 秒）",
      },
      {
        title: "流星步",
        when: "每跑 8 公尺，一顆流星砸向附近的敵人",
        period: 2,
        before: () => [at(0, "meteor", [1.4, 0.5], 1.4)],
        after: () => [at(0, "shootingStar", [1.4, 0.5], 1.4)],
        dots: () => [
          [1.4, 0.5, true],
          [2, 0.9],
        ],
        fx: "arcane/star-fall（火焰色，從星落地那一刻開始）",
      },
    ],
  },
  {
    weapon: "被動覺醒",
    batch: 2,
    cards: [
      {
        title: "疾風步（疾行）",
        when: "跑動中閃過一擊",
        period: 1.6,
        before: (k) => [{ t: 0, cue: "heroDodge", value: heading(k) }],
        after: (k) => [{ t: 0, cue: "heroDodge", value: heading(k) }],
        fx: "status/haste（風綠，朝跑的方向，殘影拖在後面）",
      },
      {
        title: "不屈（堅韌）",
        when: "致命一擊後站起來",
        period: 3,
        before: () => [{ t: 0, cue: "heroRally" }],
        after: () => [{ t: 0, cue: "heroRally" }],
        fx: "holy/resurrection（2.5 秒）",
      },
      {
        title: "引力場（磁石）",
        when: "把全場的寶石與魂晶吸過來",
        period: 2,
        before: () => [{ t: 0, cue: "gravity" }],
        after: () => [{ t: 0, cue: "gravity" }],
        fx: "explosions/implosion（金色，往內吸）",
      },
      {
        title: "連發（急速）",
        when: "武器立刻再發動一次",
        period: 1.6,
        before: () => [{ t: 0, cue: "echo" }],
        after: () => [{ t: 0, cue: "echo" }],
        fx: "ui/combo-counter（x2 ECHO，最多 1 秒一次）",
      },
      {
        title: "荊棘（鐵甲）",
        when: "被近身打中時反擊周圍",
        period: 2.4,
        before: () => [{ t: 0, cue: "thorns", size: 2.2 }],
        after: () => [{ t: 0, cue: "thorns", size: 2.2 }],
        dots: () => [
          [1.2, 0.3],
          [-1.3, -0.2],
          [0.4, 1],
        ],
        fx: "nature/root-snare（英雄身上）",
      },
      {
        title: "生命湧泉（再生）",
        when: "回血溢出把護盾灌滿",
        period: 2,
        before: () => [],
        after: () => [{ t: 0, cue: "wellspring" }],
        fx: "holy/divine-shield（灌滿那一刻，1.5 秒）",
      },
      {
        title: "鋼鐵方陣（軍需鎧甲）",
        when: "重傷的兵種撐住，3 秒受傷減半",
        period: 2,
        before: () => [],
        after: () => [at(0, "brace", [1, 0.4])],
        dots: () => [[1, 0.4]],
        fx: "scifi/force-field（鋼色，兵種身上）",
      },
      {
        title: "協同打擊（操練）",
        when: "兵種每第 5 擊雙倍傷害",
        period: 1.6,
        before: () => [],
        after: () => [at(0, "drillStrike", [1.6, -0.2]), at(0.6, "drillStrike", [-1.4, 0.6])],
        dots: () => [
          [1.6, -0.2],
          [-1.4, 0.6],
        ],
        fx: "melee/uppercut（金色）",
      },
      {
        title: "戰地急救（戰地醫官）",
        when: "兵種倒下時治療身邊 4 公尺的兵種",
        period: 3,
        before: () => [at(0, "heal", [0.8, 0.3])],
        after: () => [at(0, "firstAid", [0.8, 0.3], 4)],
        fx: "holy/heal-aoe（範圍跟著治療半徑）",
      },
      {
        title: "血祭（嗜血）",
        when: "每擊殺 100 名敵人回復 10% 生命",
        period: 2.4,
        before: () => [{ t: 0, cue: "heal" }],
        after: () => [{ t: 0, cue: "bloodRite" }],
        fx: "shadow/life-steal（血紅的光球流回英雄）",
      },
      {
        title: "致命一擊（利刃）",
        when: "三倍傷害的暴擊",
        period: 1.6,
        before: () => [at(0, "crit", [1.4, 0]), at(0.5, "crit", [-1.2, 0.6])],
        after: () => [at(0, "deadlyCrit", [1.4, 0]), at(0.5, "deadlyCrit", [-1.2, 0.6])],
        dots: () => [
          [1.4, 0],
          [-1.2, 0.6],
        ],
        fx: "ui/crit-number（CRIT x3，最多 0.8 秒一次）",
      },
      {
        title: "衝鋒號（衝鋒號角）",
        when: "號角吹響，兵種攻速提升",
        period: 2.4,
        before: () => [{ t: 0, cue: "warhorn" }],
        after: () => [{ t: 0, cue: "warhorn" }],
        fx: "fire/fire-ring（金色光環往外擴）",
      },
    ],
  },
];

/** One looping canvas: a pool, the game's Feel, and the cues of one side of a card. */
class Stage {
  private readonly pool = new FxPool(2.5);
  private readonly feel: Feel;
  private readonly frame = createFrame(W, H);
  private readonly image = new ImageData(W, H);
  private readonly ctx: CanvasRenderingContext2D;
  private readonly at = { x: 0, y: 0 };
  private t = 0;
  private loop = 0;
  private events: Ev[] = [];
  private bg = new Uint32Array(W * H);

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly card: Card,
    private readonly script: (k: number) => Ev[],
    responses: Partial<Record<CueName, CueResponse>> = RESPONSES,
  ) {
    this.feel = new Feel({ fx: this.pool, pixelsPerMeter: PPM, responses });
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d")!;
    this.startLoop();
  }

  update(dt: number): void {
    const from = this.t;
    this.t += dt;
    for (const e of this.events) {
      if (e.t >= from && e.t < this.t) this.feel.emit(e.cue, e.x ?? 0, e.z ?? 0, e.size ?? 0, e.value ?? 0);
    }
    this.feel.update(dt, 0, 0);
    this.pool.update(dt);
    if (this.t >= this.card.period) {
      this.t -= this.card.period;
      this.loop++;
      this.startLoop();
    }
  }

  /** Back to the start of the first loop, with nothing playing. */
  restart(): void {
    this.pool.clear();
    this.feel.clear();
    this.t = 0;
    this.loop = 0;
    this.startLoop();
  }

  draw(): void {
    clearFrame(this.frame);
    this.pool.draw(this.frame, this.project);
    composite(this.frame, this.image.data, this.bg);
    this.ctx.putImageData(this.image, 0, 0);
  }

  private readonly project = (x: number, z: number, out: { x: number; y: number }): void => {
    out.x = Math.round(W / 2 + x * PPM);
    out.y = Math.round(H / 2 + z * PPM * TILT);
  };

  /** Next loop: its cues, and a background with the hero and the enemies marked. */
  private startLoop(): void {
    this.events = this.script(this.loop);
    this.bg = this.paintBackground(this.card.dots?.(this.loop) ?? []);
  }

  private paintBackground(dots: [number, number, boolean?][]): Uint32Array<ArrayBuffer> {
    const out = new Uint32Array(W * H).fill(abgr(BG));
    const put = (px: number, py: number, color: number) => {
      if (px >= 0 && py >= 0 && px < W && py < H) out[py * W + px] = abgr(color);
    };
    // A faint metre grid on the ground.
    for (let m = -6; m <= 6; m++) {
      for (let py = 0; py < H; py += 2) put(Math.round(W / 2 + m * PPM), py, 0x312a38);
      const gy = Math.round(H / 2 + m * PPM * TILT);
      for (let px = 0; px < W; px += 2) put(px, gy, 0x312a38);
    }
    for (const [x, z, elite] of dots) {
      this.project(x, z, this.at);
      const r = elite ? 3 : 2;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++)
          if (dx * dx + dy * dy <= r * r) put(this.at.x + dx, this.at.y + dy, elite ? 0xd84a4a : 0x8a8494);
    }
    // The hero: a gold diamond.
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= 4) put(W / 2 + dx, H / 2 + dy, 0xf2c84a);
    return out;
  }
}

/** 0xRRGGBB as the frame's ABGR word, opaque. */
function abgr(rgb: number): number {
  return (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
}

function build(): Stage[] {
  const root = document.getElementById("cards")!;
  const stages: Stage[] = [];
  let batch = 0;
  for (const section of [...SECTIONS, ...SECTIONS_58]) {
    const b = section.batch ?? 1;
    if (b !== batch) {
      batch = b;
      const h = document.createElement("h2");
      h.className = "batch";
      h.textContent = b === 1 ? "第一批：進化型態（決策 55）" : "第二批：其餘進化型態與被動覺醒（決策 58）";
      root.append(h);
    }
    const h2 = document.createElement("h2");
    h2.textContent = section.weapon;
    const grid = document.createElement("div");
    grid.className = "grid";
    root.append(h2, grid);
    for (const card of section.cards) {
      const el = document.createElement("article");
      el.className = "card";
      el.innerHTML = `<h3></h3><p class="when"></p><div class="pair">
        <figure class="before"><figcaption><b>之前</b>：${b === 1 ? "決策 55 以前" : "決策 58 以前"}</figcaption><canvas></canvas></figure>
        <figure class="after"><figcaption><b>之後</b>：${b === 1 ? "決策 55" : "決策 58"}</figcaption><canvas></canvas></figure>
      </div><p class="fx"></p>`;
      el.querySelector("h3")!.textContent = card.title;
      el.querySelector(".when")!.textContent = card.when;
      el.querySelector(".fx")!.textContent = `新特效：${card.fx}`;
      const [before, after] = el.querySelectorAll("canvas");
      const old = b === 2 ? { ...RESPONSES, ...BEFORE_58 } : RESPONSES;
      stages.push(new Stage(before, card, card.before, old), new Stage(after, card, card.after));
      grid.append(el);
    }
  }
  return stages;
}

const stages = build();
let paused = false;
let speed = 1;
const pauseButton = document.getElementById("pause")!;
const slowButton = document.getElementById("slow")!;
pauseButton.addEventListener("click", () => {
  paused = !paused;
  pauseButton.setAttribute("aria-pressed", String(paused));
  pauseButton.textContent = paused ? "繼續" : "暫停";
});
slowButton.addEventListener("click", () => {
  speed = speed === 1 ? 0.5 : 1;
  slowButton.setAttribute("aria-pressed", String(speed !== 1));
});

/** For checking frames by hand from the console: restart every loop, then step it. */
(window as unknown as { preview: object }).preview = {
  pause: () => {
    paused = true;
  },
  restart: () => {
    for (const s of stages) s.restart();
  },
  step: (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) for (const s of stages) s.update(1 / 60);
    for (const s of stages) s.draw();
  },
};

let last = performance.now();
function tick(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000) * speed;
  last = now;
  for (const s of stages) {
    if (!paused) s.update(dt);
    s.draw();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
