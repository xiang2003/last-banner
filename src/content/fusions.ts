import type { PassiveId, WeaponId } from "./upgrades";

/**
 * 融合技 (skill fusion): when every part of a recipe is at its max level, elites leave a 融合之核;
 * picking it up fuses the weapon (or two) into one new skill that plays by rules of its own. An
 * evolved weapon counts as at its max level. The passive is only a condition: it stays as it is.
 *
 * Adding one: an entry here, its behaviour in game/weapons/fused/ (and a case in its index.ts).
 */
export interface FusionDef {
  name: string;
  /**
   * What has to be at its max level. The first weapon's slot becomes the fused skill's; a second one
   * (雙技融合) is used up and its slot is free again.
   */
  needs: { weapons: readonly [WeaponId] | readonly [WeaponId, WeaponId]; passive: PassiveId };
  /** What it does, in a sentence (the fuse card and the pause menu). */
  text: string;
  color: number;
  stats: Readonly<Record<string, number>>;
}

export const FUSIONS = {
  bloodTornado: {
    name: "噬血龍捲",
    needs: { weapons: ["whirl"], passive: "lifesteal" },
    text: "劍氣捲成血色龍捲橫掃戰場，拖著敵人一起走；每殺一隻就更大更痛，散去時把生命還給你",
    color: 0xc8283c,
    stats: {
      /** The slash around the hero that sends each tornado off. */
      damage: 34,
      radius: 3.4,
      cooldown: 0.9,
      /** The tornado: how often one sets off, how fast and how long it travels, how wide it cuts and drags. */
      every: 3.4,
      speed: 4.2,
      life: 5,
      core: 1.7,
      pull: 3.4,
      pullSpeed: 4.5,
      grind: 23,
      tick: 0.2,
      /** Elites and bosses stand in the middle of it all the time: they take this share. */
      eliteMul: 0.5,
      /** Every kill makes it this much bigger and stronger, up to `maxGrowth`. */
      growth: 0.03,
      maxGrowth: 0.9,
      /** Life it gives back per kill when it dies down, at most `maxHeal`. */
      heal: 0.4,
      maxHeal: 8,
    },
  },
  abyssRift: {
    name: "深淵地裂",
    needs: { weapons: ["quake"], passive: "area" },
    text: "重錘砸下，大地沿著你行走的方向前後裂開；裂縫會停留一陣子，燒灼踩上去的敵人，並把虛弱的小兵直接吞下去",
    color: 0x9a48ec,
    stats: {
      /** The blow around the hero. */
      damage: 80,
      radius: 3.6,
      cooldown: 2,
      root: 1,
      /** The rift: how far it runs each way, half its width, how fast it opens and how long it stays. */
      length: 8,
      width: 1,
      speed: 22,
      stay: 3,
      burn: 30,
      tick: 0.25,
      /** The crowd is swallowed below this share of its life; elites and bosses are burned harder. */
      swallow: 0.35,
      eliteMul: 2,
    },
  },
  thousandBlades: {
    name: "千刃歸巢",
    needs: { weapons: ["gale"], passive: "keen" },
    text: "每次暴擊都在敵人身後留下一把懸空的飛刃（精英與頭目 2 把）；集滿 10 把，飛刃一起穿過牠們飛回你手中，貫穿途中的一切",
    color: 0x7affc8,
    stats: {
      damage: 46,
      reach: 3.5,
      cooldown: 0.38,
      slashes: 3,
      /** Blades that call the flock home, how long the first one waits otherwise, and an elite's share. */
      blades: 10,
      patience: 5,
      eliteBlades: 2,
      /** How far behind the struck enemy a blade hangs. */
      behind: 3,
      homeDamage: 105,
      homeSpeed: 24,
      homeWidth: 1.2,
    },
  },
  pilgrimLight: {
    name: "巡行聖光",
    needs: { weapons: ["holy"], passive: "regen" },
    text: "審判光柱落下後不再熄滅，會自己走向敵人、一路灼燒；你站進光裡就持續回復生命",
    color: 0xffe08a,
    stats: {
      /** The landing of each pillar. */
      damage: 90,
      radius: 2.1,
      delay: 0.35,
      range: 11,
      /** The walking pillars: how many, how often one comes down, how long and how fast each walks. */
      count: 4,
      cooldown: 1.6,
      life: 8,
      speed: 3,
      burn: 40,
      tick: 0.25,
      /** All of them gather on an elite or boss, which takes this share of the burning. */
      eliteMul: 0.36,
      /** Life per second while the hero stands in the light. */
      heal: 2,
    },
  },
  stillTime: {
    name: "時停霜域",
    needs: { weapons: ["frost"], passive: "haste" },
    text: "每第 4 次新星讓周圍的時間停住：小兵與飛彈定在原地，頭目變慢；期間他們失去的生命，在時間恢復時再爆發一次",
    color: 0x9ae4ff,
    stats: {
      damage: 42,
      radius: 5.6,
      cooldown: 1.5,
      chill: 2.6,
      /** Every how many novas time stops, how far and for how long. */
      every: 4,
      stillRadius: 7,
      still: 2,
      /** When it moves again: this share of the life lost meanwhile (from any hand), and a blow. */
      echo: 0.6,
      burst: 140,
      eliteMul: 2.4,
    },
  },
} as const satisfies Record<string, FusionDef>;

export type FusionId = keyof typeof FUSIONS;

export const FUSION_IDS = Object.keys(FUSIONS) as FusionId[];

/** Fusion `id`'s definition, without its exact stats type. */
export function fusionDef(id: FusionId): FusionDef {
  return FUSIONS[id];
}

/** Most cards when a 融合之核 is picked up. */
export const FUSION_CARDS = 4;

/**
 * 融合之核: once a recipe is complete the next elite or boss leaves one for certain; any other kill
 * does with `chance`, and the `pity`th without one does too.
 */
export const CORE = { chance: 0.0015, pity: 500 } as const;
