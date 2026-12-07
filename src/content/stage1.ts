import type { EnemyId } from "./enemies";

/**
 * Stage 1, 亡者墓園: ten minutes of undead, then the Lich King. The spawn rate comes from
 * balance.ts (`spawnRateAt`) times the current wave's `rateMul`; the wave's weights decide which
 * enemy each spawn is. Events are one-off arrivals (elites and bosses) at fixed times.
 */
export interface Wave {
  /** Seconds into the run this wave starts (it lasts until the next one). */
  from: number;
  rateMul: number;
  weights: Partial<Record<EnemyId, number>>;
}

export interface StageEvent {
  at: number;
  enemy: EnemyId;
  count: number;
  /** Shown on screen when it happens. */
  announce: string;
  /** The common crowd collapses as it arrives (a final boss clearing the field for the duel). */
  clearsField?: boolean;
}

export interface Stage {
  name: string;
  /** When the final boss arrives (the timer counts toward it). */
  bossAt: number;
  waves: readonly Wave[];
  events: readonly StageEvent[];
}

export const STAGE1: Stage = {
  name: "亡者墓園",
  bossAt: 600,
  waves: [
    { from: 0, rateMul: 1, weights: { gravedigger: 3, skeleton: 1 } },
    { from: 60, rateMul: 1, weights: { gravedigger: 2, skeleton: 3 } },
    { from: 120, rateMul: 1, weights: { gravedigger: 1, skeleton: 4, boneArcher: 1 } },
    { from: 180, rateMul: 1, weights: { skeleton: 4, boneArcher: 1, mourner: 1 } },
    { from: 240, rateMul: 1, weights: { skeleton: 4, boneArcher: 1, mourner: 1, boneRider: 1 } },
    { from: 300, rateMul: 1, weights: { skeleton: 4, boneArcher: 2, mourner: 1, boneRider: 1 } },
    { from: 360, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 2 } },
    { from: 420, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 2 } },
    // The Death Knight's minute: fewer, so the duel reads.
    { from: 480, rateMul: 0.6, weights: { skeleton: 4, boneArcher: 1, mourner: 1 } },
    { from: 540, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 3 } },
    // The Lich King: a thin crowd to keep the hero moving.
    { from: 600, rateMul: 0.1, weights: { skeleton: 3, gravedigger: 2, boneArcher: 1 } },
  ],
  events: [
    { at: 120, enemy: "boneGolem", count: 1, announce: "骨魔像出現！擊倒可得寶箱" },
    { at: 180, enemy: "necromancer", count: 1, announce: "死靈法師在喚醒屍骸！" },
    { at: 240, enemy: "boneGolem", count: 1, announce: "骨魔像出現！" },
    { at: 300, enemy: "necromancer", count: 1, announce: "死靈法師出現！" },
    { at: 360, enemy: "boneGolem", count: 2, announce: "兩隻骨魔像！" },
    { at: 420, enemy: "necromancer", count: 2, announce: "死靈法師集結！" },
    { at: 480, enemy: "deathKnight", count: 1, announce: "死亡騎士降臨" },
    { at: 540, enemy: "boneGolem", count: 2, announce: "骨魔像來襲！" },
    { at: 600, enemy: "lichKing", count: 1, announce: "巫妖王甦醒，亡者盡數倒下", clearsField: true },
  ],
};
