import type { PassiveId, WeaponId } from "./upgrades";

/**
 * 融合技 (skill fusion): when every part of a recipe is at its max level, elites leave a 融合之核;
 * picking it up fuses the weapon (or two) into one new skill that plays by rules of its own. An
 * evolved weapon counts as at its max level, and its form goes on as a 殘響 (REMNANT). The passive is
 * only a condition: it stays as it is.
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
      grind: 20,
      tick: 0.2,
      /** Elites and bosses stand in the middle of it all the time: they take this share. */
      eliteMul: 0.47,
      /** Every kill makes it this much bigger and stronger, up to `maxGrowth`. */
      growth: 0.03,
      maxGrowth: 0.9,
      /** Life it gives back per kill when it dies down, at most `maxHeal`. */
      heal: 0.3,
      maxHeal: 6,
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
      eliteMul: 1.6,
    },
  },
  thousandBlades: {
    name: "千刃歸巢",
    needs: { weapons: ["gale"], passive: "keen" },
    text: "每次暴擊都在敵人身後留下一把懸空的飛刃；集滿 10 把，飛刃一起穿過牠們飛回你手中，貫穿途中的一切",
    color: 0x7affc8,
    stats: {
      damage: 56,
      reach: 3.5,
      cooldown: 0.38,
      slashes: 3,
      /** Blades that call the flock home, and how long the first one waits otherwise. */
      blades: 10,
      patience: 5,
      /** How far behind the struck enemy a blade hangs. */
      behind: 4.5,
      homeDamage: 160,
      homeSpeed: 24,
      homeWidth: 1.6,
    },
  },
  windfall: {
    name: "天降橫財",
    needs: { weapons: ["dice"], passive: "multicast" },
    text: "骰子像雨一樣從天上落下，點數全部存進彩池；滿 100 點就開獎：震翻全場、撒出經驗寶石，巨大的金骰子砸向最硬的敵人",
    color: 0xffcf4a,
    stats: {
      /** Of a die that shows 3½, and how wide it blasts. */
      damage: 32,
      radius: 2.2,
      count: 5,
      cooldown: 1.15,
      range: 9,
      /** From how high they fall (m). */
      from: 9,
      /** The pips that make it pay, what that does to everyone this near, and the gems it throws out. */
      pot: 100,
      prize: 300,
      wave: 10,
      gems: 10,
      gemWorth: 2,
      /** And one golden die as tall as a man, on the biggest enemy near (or the thick of the crowd). */
      crown: 560,
      crownRadius: 2.6,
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
      eliteMul: 0.3,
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
      damage: 48,
      radius: 6.2,
      cooldown: 1.5,
      chill: 2.6,
      /** Every how many novas time stops, how far and for how long. */
      every: 4,
      stillRadius: 7,
      still: 1.6,
      /** When it moves again: this share of the life lost meanwhile (from any hand), and a blow. */
      echo: 0.6,
      burst: 180,
      eliteMul: 1.6,
    },
  },
  phoenixTrail: {
    name: "鳳凰行跡",
    needs: { weapons: ["trail"], passive: "swift" },
    text: "腳下的火痕更寬更久；繞一圈踩回自己的火痕，圈住的敵人會被一次引爆，還會飛出一隻火鳳凰，撲向頭目或最密集的敵群",
    color: 0xff8a2a,
    stats: {
      damage: 62,
      radius: 2,
      duration: 7,
      tick: 0.3,
      /** The blaze inside a closed loop, and the share of it (and of the bird) that elites and bosses take. */
      loopDamage: 400,
      eliteMul: 0.2,
      /** The phoenix that flies from it: what its wings do, their reach to either side, how far and fast. */
      birdDamage: 400,
      wing: 2.8,
      birdRange: 14,
      birdSpeed: 15,
    },
  },
  gemStorm: {
    name: "晶石雷網",
    needs: { weapons: ["chain"], passive: "magnet" },
    text: "閃電沿著地上的經驗寶石一顆接一顆奔竄，貫穿途中所有敵人；經過的寶石越多，最後劈向最強敵人的落雷越重",
    color: 0x7ab8ff,
    stats: {
      damage: 60,
      cooldown: 1,
      /** Leaps at most, how far the first and the others go, and how wide each strikes. */
      hops: 10,
      range: 10,
      hop: 6,
      width: 1,
      /** The last thunderbolt: its own strength, what every gem adds, how much more elites and bosses take. */
      charge: 110,
      chargePerGem: 18,
      eliteMul: 2.2,
      splash: 1.6,
    },
  },
  hungrySerpent: {
    name: "貪食冥蛇",
    needs: { weapons: ["poison"], passive: "vigor" },
    text: "毒霧聚成一條白骨冥蛇，自己在敵群裡穿梭，遇到精英與頭目就纏上去；吃得越多越長，長到底便蛻皮，從尾巴一路炸到頸子",
    color: 0x9ae85a,
    stats: {
      /** Its bite: how hard, how wide and how often (s); an elite or boss takes this share of it. */
      bite: 90,
      jaws: 1.9,
      biteEvery: 0.32,
      eliteBite: 0.18,
      /** The venom for whoever touches its body, every `tick` (s). */
      venom: 60,
      reach: 1.5,
      tick: 0.5,
      /** Elites and bosses lie in its coils all the time: they take this share of venom and bursts. */
      eliteMul: 0.09,
      /** How fast it goes and turns (radians a second), and how near it winds round a big one (m). */
      speed: 7,
      turn: 5.5,
      coil: 1.3,
      /** Links: at first, at most (and with every extra shot), how far apart (m), what each takes to grow. */
      young: 10,
      most: 28,
      perShot: 3,
      gap: 0.5,
      meals: 2,
      /** What a bite out of a big one counts for. */
      morsel: 2,
      /** The shedding: it begins after (s), a link goes every (s), what each does and how far (m). */
      shedAfter: 0.4,
      fuse: 0.05,
      burst: 120,
      burstRadius: 2.2,
    },
  },
  frostfire: {
    name: "冰火輪迴",
    needs: { weapons: ["fireball", "frost"], passive: "multicast" },
    text: "寒潮凍住四周的敵人，隨後火球擊碎冰凍者，碎冰再凍住並震碎鄰近的敵人，一路連鎖；頭目凍不住，但冷熱交擊讓他受到加倍傷害",
    color: 0xffa060,
    stats: {
      cooldown: 2.6,
      /** The cold: a nova that freezes. */
      damage: 60,
      radius: 6,
      freeze: 1.6,
      /** The heat, a moment later: fireballs, which hit a chilled boss `shock` times as hard. */
      heatAfter: 0.55,
      count: 5,
      range: 11,
      speed: 16,
      heat: 50,
      blast: 2.4,
      shock: 2,
      /** A shattering enemy's shards; the neighbours freeze and shatter too, up to `links` in a row. */
      shard: 70,
      shardReach: 2,
      refreeze: 0.8,
      links: 4,
    },
  },
  constellation: {
    name: "星座審判",
    needs: { weapons: ["arcane", "holy"], passive: "learning" },
    text: "飛彈貫穿敵人後化為一顆星；星星連成星座，湊滿 7 顆圖形閉合，審判之光落在圈住的一切上",
    color: 0xe0c8ff,
    stats: {
      damage: 36,
      count: 8,
      cooldown: 1,
      speed: 12,
      range: 12,
      /** How far behind the struck enemy the star stays, how many close the figure, how long they wait. */
      beyond: 3.4,
      figure: 7,
      fade: 6,
      judgement: 200,
      eliteMul: 0.7,
    },
  },
  thunderShell: {
    name: "震天雷",
    needs: { weapons: ["fireball"], passive: "armor" },
    text: "火藥裝進鐵殼，拋向最密集的敵群；落地一炸就彈向下一群，一次比一次更大更重，有敵人倒下就多彈一次，最後鐵殼迸裂，鐵片四射",
    color: 0xffa03c,
    stats: {
      /** Its first burst; it is thrown so far, and is so long in the air (s). */
      damage: 85,
      radius: 2.8,
      cooldown: 2.1,
      range: 11,
      flight: 0.55,
      /** It goes off so often for certain, and once more for every burst that fells somebody, so often at most. */
      sure: 3,
      more: 2,
      /** From one burst to the next: how far (m) and how long (s). */
      leap: 3.6,
      hop: 0.34,
      /** Every burst is so much harder and wider than the one before, so many times at most. */
      harder: 1.14,
      wider: 1.07,
      steps: 4,
      eliteMul: 1.5,
      /** Its iron flies so much farther than the last burst. */
      shard: 80,
      shardReach: 3.2,
    },
  },
} as const satisfies Record<string, FusionDef>;

export type FusionId = keyof typeof FUSIONS;

export const FUSION_IDS = Object.keys(FUSIONS) as FusionId[];

/** Fusion `id`'s definition, without its exact stats type. */
export function fusionDef(id: FusionId): FusionDef {
  return FUSIONS[id];
}

/**
 * 殘響: the evolved forms of what a fusion uses up are not lost. They go on beside the fused skill with
 * this share of their damage and healing; all else they do (slowing, holding, breaking armour) is whole.
 */
export const REMNANT = { power: 0.5 } as const;

/** Most cards when a 融合之核 is picked up. */
export const FUSION_CARDS = 4;

/**
 * 融合之核: once a recipe is complete the next elite or boss leaves one for certain; any other kill
 * does with `chance`, and the `pity`th without one does too.
 */
export const CORE = { chance: 0.0015, pity: 400 } as const;
