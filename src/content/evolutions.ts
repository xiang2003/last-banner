import type { WeaponId } from "./upgrades";

/**
 * Weapon evolutions. A weapon at its max level can be evolved with a soul crystal into one of three
 * forms. Each form is a different way to fight, not just bigger numbers (docs/GAME_DESIGN.md,
 * 「武器進化」). Radii and cooldowns are base values: the area and cooldown passives still scale them.
 */

/** How soul crystals drop while a weapon is waiting to evolve. */
export const SOUL = {
  /** Chance per crowd kill. Elites and bosses always drop one. */
  chance: 0.004,
  /** At most this many eligible kills without a drop (bad-luck protection). */
  pity: 250,
  /** Crystals on the ground at once. */
  maxOnField: 6,
} as const;

export const EVOLUTIONS = {
  dice: {
    jackpot: {
      name: "豹子",
      blurb: "三顆骰子一起擲：對子威力 1.8 倍、順子範圍更大，三顆同點就是豹子，震翻整個畫面",
      stats: {
        damage: 34,
        radius: 2.2,
        cooldown: 1.1,
        rerolls: 0,
        pair: 1.8,
        straight: 1.5,
        triple: 9,
        wave: 9.5,
      },
    },
    loaded: {
      name: "灌鉛骰",
      blurb: "每顆至少 4 點，而且每個 6 都再擲一次，最多連 6 次",
      stats: { damage: 26, count: 3, radius: 2.1, cooldown: 1.1, rerolls: 6, lowest: 4 },
    },
    colossal: {
      name: "巨骰",
      blurb: "擲出一顆比人還高的骰子，一路輾過敵群，停在最硬的敵人身上依點數炸開",
      stats: { damage: 150, radius: 3.4, cooldown: 2.5, crush: 45, length: 9, speed: 9, width: 1.5 },
    },
  },
  fireworks: {
    starfield: {
      name: "滿天星",
      blurb: "每支煙火炸開後，再撒出 6 朵小煙火圍著它炸",
      stats: {
        damage: 28,
        count: 4,
        radius: 2,
        cooldown: 1.8,
        shapes: 4,
        small: 6,
        spread: 1.55,
        smallRadius: 1,
        smallDamage: 13,
      },
    },
    silverTree: {
      name: "火樹銀花",
      blurb: "煙火落地生根，長成噴火 3 秒的銀樹，火星還會追著遠處的敵人",
      stats: {
        damage: 27,
        count: 3,
        radius: 1.9,
        cooldown: 2.1,
        shapes: 4,
        lasts: 3,
        tick: 0.3,
        spray: 9,
        sprayRadius: 1.7,
        sparkEvery: 0.6,
        sparks: 2,
        sparkDamage: 22,
        sparkReach: 5.5,
      },
    },
    longevity: {
      name: "萬壽無疆",
      blurb: "每第三輪在地上寫一個發光的大字，踩到筆劃的敵人一直燒",
      stats: {
        damage: 27,
        count: 4,
        radius: 2,
        cooldown: 1.7,
        shapes: 4,
        every: 3,
        reach: 9,
        cell: 0.45,
        lasts: 3.5,
        tick: 0.3,
        burn: 13,
      },
    },
  },
  brush: {
    dryBrush: {
      name: "飛白",
      blurb: "墨鋒走到哪，枯筆就往兩側飛到哪，割傷路旁的敵人",
      stats: {
        damage: 40,
        half: 1,
        cooldown: 1.8,
        splash: 100,
        strokes: 2,
        flick: 7.5,
        hairEvery: 1.6,
        hairFar: 3.2,
        hairHalf: 0.4,
        hairDamage: 24,
      },
    },
    inkLake: {
      name: "潑墨成池",
      blurb: "潑出的墨積成墨池 3 秒，拖住裡面的敵人；每一筆收尾也潑一灘",
      stats: {
        damage: 40,
        half: 1,
        cooldown: 1.9,
        splash: 110,
        strokes: 2,
        flick: 0,
        lasts: 3,
        tick: 0.4,
        drown: 16,
        blot: 2,
        reach: 7,
      },
    },
    inkDragon: {
      name: "筆走龍蛇",
      blurb: "每第三筆，墨跡化成墨龍沿路游過，再撲向最強的敵人",
      stats: {
        damage: 42,
        half: 1,
        cooldown: 1.8,
        splash: 100,
        strokes: 1,
        flick: 7.5,
        every: 3,
        speed: 12,
        hunts: 2.8,
        girth: 0.95,
        bite: 46,
        biteEvery: 0.4,
      },
    },
  },
  gale: {
    afterimage: {
      name: "殘影連斬",
      blurb: "每一斬都留下兩道殘影，稍後在同一處再斬一次",
      stats: {
        damage: 24,
        reach: 3.4,
        cooldown: 0.4,
        slashes: 3,
        echoes: 2,
        echoDelay: 0.12,
        echoDamage: 0.6,
      },
    },
    vacuumBlade: {
      name: "真空刃",
      blurb: "斬擊同時射出貫穿的風刃，一路切開整排敵人",
      stats: {
        damage: 22,
        reach: 3.0,
        cooldown: 0.45,
        slashes: 2,
        bladeDamage: 22,
        speed: 13,
        range: 9,
        width: 0.8,
      },
    },
    frenzyEdge: {
      name: "狂刃亂舞",
      blurb: "每次斬中都疊一層狂刃：傷害與攻速越來越高，2 秒沒砍到就散去",
      stats: {
        damage: 26,
        reach: 3.4,
        cooldown: 0.42,
        slashes: 2,
        stackDamage: 0.08,
        stackHaste: 0.04,
        maxStacks: 15,
        keep: 2,
      },
    },
  },
  quake: {
    fissure: {
      name: "地裂",
      blurb: "重錘砸下時大地裂開，6 道裂縫向外延伸，沿線的敵人都受傷",
      stats: {
        damage: 55,
        radius: 3.2,
        cooldown: 1.6,
        root: 1.0,
        lines: 6,
        lineLength: 7,
        lineDamage: 35,
        lineWidth: 0.9,
        lineSpeed: 18,
      },
    },
    thunderGod: {
      name: "雷神之錘",
      blurb: "砸地後召下落雷，劈向周圍被震住的敵人",
      stats: { damage: 55, radius: 3.2, cooldown: 1.6, root: 1.0, bolts: 8, boltDamage: 42, boltRange: 7 },
    },
    avalanche: {
      name: "山崩",
      blurb: "震波範圍大幅擴大、定身更久，被震到的敵人 3 秒內受到的傷害 +25%",
      stats: { damage: 70, radius: 4.6, cooldown: 1.9, root: 1.6, exposeFor: 3 },
    },
  },
  whirl: {
    bladeStorm: {
      name: "劍刃風暴",
      blurb: "4 把劍刃持續繞身旋轉，碰到就砍",
      stats: { blades: 4, orbit: 2.0, spin: 4.2, reach: 1.1, damage: 13, tick: 0.1 },
    },
    rendingWave: {
      name: "裂地斬",
      blurb: "斬擊朝 4 個方向射出貫穿的劍氣，每次轉 45°",
      stats: {
        damage: 34,
        radius: 3.0,
        cooldown: 0.9,
        waves: 4,
        waveDamage: 18,
        speed: 11,
        range: 10,
        width: 0.9,
      },
    },
    bloodWhirl: {
      name: "血之迴旋",
      blurb: "大範圍斬擊，每砍中一隻回血；砍中 5 隻以上疊加嗜血，傷害越砍越高",
      stats: {
        damage: 30,
        radius: 4.2,
        cooldown: 0.9,
        healPerHit: 0.6,
        maxHealHits: 12,
        stackAt: 5,
        stackBonus: 0.06,
        maxStacks: 10,
      },
    },
  },
  fireball: {
    meteor: {
      name: "隕石",
      blurb: "瞄準敵群最密集處降下巨大隕石，留下燃燒的地面",
      stats: {
        damage: 110,
        radius: 3.8,
        cooldown: 2.6,
        delay: 0.7,
        range: 14,
        burnRadius: 3.0,
        burnDamage: 12,
        burnTick: 0.5,
        burnTime: 3,
      },
    },
    clusterBomb: {
      name: "連環爆",
      blurb: "火球爆炸後再噴出 5 顆小火球向外炸開",
      stats: {
        damage: 32,
        count: 3,
        cooldown: 1.2,
        blastRadius: 2.3,
        speed: 14,
        bomblets: 5,
        bombletDamage: 22,
        bombletRadius: 1.5,
        bombletReach: 3.2,
      },
    },
    flamethrower: {
      name: "烈焰噴射",
      blurb: "朝最近的敵人持續噴出扇形火焰",
      stats: { damage: 14, tick: 0.1, length: 5.5, halfAngle: 0.5, turnRate: 6 },
    },
  },
  chain: {
    thunderstorm: {
      name: "雷暴",
      blurb: "天空不斷隨機落雷，打在附近的敵人身上並擴散",
      stats: { damage: 55, splash: 1.4, interval: 0.3, range: 11 },
    },
    ballLightning: {
      name: "球狀閃電",
      blurb: "射出緩慢前進的電球，沿路電擊周圍的敵人",
      stats: { count: 2, cooldown: 1.6, speed: 4, life: 3.5, reach: 3, zaps: 3, damage: 8, tick: 0.15 },
    },
    overload: {
      name: "超載",
      blurb: "閃電跳躍 12 次，每次擊中都引發電爆",
      stats: {
        damage: 26,
        jumps: 12,
        cooldown: 1.0,
        range: 11,
        jumpRange: 4.2,
        burstRadius: 1.6,
        burstDamage: 5,
      },
    },
  },
  frost: {
    permafrost: {
      name: "永凍領域",
      blurb: "英雄周圍持續的寒氣光環，範圍內的敵人一直被減速並受傷",
      stats: { radius: 4.6, damage: 12, tick: 0.4 },
    },
    shatter: {
      name: "碎冰",
      blurb: "新星擊殺的敵人碎裂成冰片傷害周圍，可以連鎖",
      stats: {
        damage: 32,
        radius: 5,
        cooldown: 1.8,
        chill: 3,
        shardRadius: 2,
        shardDamage: 32,
        maxShatters: 24,
      },
    },
    blizzard: {
      name: "暴風雪",
      blurb: "在敵群中心召喚持續的暴風雪，減速並傷害",
      stats: { radius: 3.6, damage: 10, tick: 0.25, duration: 4, cooldown: 3.2, range: 10, maxStorms: 3 },
    },
  },
  arcane: {
    splitting: {
      name: "分裂飛彈",
      blurb: "飛彈命中後分裂成 2 顆，追向其他敵人",
      stats: { damage: 24, count: 6, cooldown: 1.0, speed: 11, splits: 2, splitDamage: 15 },
    },
    beam: {
      name: "奧術光束",
      blurb: "對最近的敵人照射光束，貫穿整條直線",
      stats: { damage: 6, tick: 0.1, range: 10, width: 0.9, turnRate: 5 },
    },
    singularity: {
      name: "虛空奇點",
      blurb: "射出黑洞，把敵人吸向中心並持續傷害，最後爆開",
      stats: {
        cooldown: 3.4,
        speed: 7,
        range: 10,
        life: 3,
        pull: 4.5,
        pullSpeed: 3.5,
        core: 1.6,
        damage: 5,
        tick: 0.25,
        finalRadius: 3,
        finalDamage: 60,
      },
    },
  },
  holy: {
    holyCross: {
      name: "聖光十字",
      blurb: "光柱落下時朝 4 個方向展開十字形光刃",
      stats: { damage: 100, count: 3, radius: 1.6, arm: 4.5, width: 0.9, cooldown: 2.2, delay: 0.4 },
    },
    sanctuary: {
      name: "聖域",
      blurb: "在腳下留下聖地：站在裡面回血，敵人進入受傷",
      stats: { radius: 3.5, duration: 5, cooldown: 4.5, tick: 0.5, damage: 40, heal: 4, maxZones: 2 },
    },
    hammer: {
      name: "審判之錘",
      blurb: "優先鎖定精英與 Boss，降下單體超高傷害的巨錘",
      stats: { damage: 340, splash: 1.3, splashDamage: 45, cooldown: 2.4, delay: 0.35, range: 12 },
    },
  },
  poison: {
    plague: {
      name: "瘟疫",
      blurb: "死在毒霧裡的敵人會原地冒出一團新的毒霧，一路傳染下去",
      stats: {
        damage: 20,
        count: 3,
        radius: 2.6,
        duration: 4.5,
        cooldown: 2.0,
        tick: 0.5,
        spreadRadius: 1.8,
        spreadDuration: 2.5,
        maxClouds: 24,
      },
    },
    corrosion: {
      name: "腐蝕",
      blurb: "毒霧裡的敵人受到的所有傷害 +25%（兵種的攻擊也算）",
      stats: { damage: 18, count: 3, radius: 2.8, duration: 4.5, cooldown: 2.0, tick: 0.5, exposeFor: 1.5 },
    },
    miasma: {
      name: "毒沼",
      blurb: "毒霧變成大片毒沼，停留 8 秒，裡面的敵人被減速",
      stats: { damage: 18, count: 2, radius: 4.0, duration: 8, cooldown: 3.0, tick: 0.5, chill: 1 },
    },
  },
  trail: {
    firestorm: {
      name: "火龍捲",
      blurb: "火痕上不時捲起火柱，重創附近的敵人",
      stats: {
        damage: 20,
        radius: 1.6,
        duration: 3.6,
        tick: 0.4,
        pillarEvery: 1.0,
        pillarDamage: 70,
        pillarRadius: 2.0,
      },
    },
    scorched: {
      name: "焦土",
      blurb: "火痕更寬、燒 6 秒，燒得更快",
      stats: { damage: 26, radius: 2.1, duration: 6, tick: 0.3 },
    },
    meteorStep: {
      name: "流星步",
      blurb: "每跑 8 公尺，一顆流星砸向附近的敵人",
      stats: {
        damage: 20,
        radius: 1.6,
        duration: 3.6,
        tick: 0.4,
        every: 8,
        meteorDamage: 150,
        meteorRadius: 2.6,
        delay: 0.5,
        range: 10,
      },
    },
  },
  axe: {
    twinAxes: {
      name: "雙刃迴旋",
      blurb: "每次朝四個方向各丟一把飛斧，每次轉 45°，四面八方都切得到",
      stats: { damage: 30, count: 4, range: 8, speed: 13, cooldown: 1.4, size: 0.9, cross: 1 },
    },
    greatAxe: {
      name: "巨斧",
      blurb: "只丟一把巨大的飛斧：飛得慢，但傷害極高、範圍大，把敵人整排撞開",
      stats: { damage: 85, count: 1, range: 9, speed: 8, cooldown: 1.6, size: 1.7, push: 9 },
    },
    axeStorm: {
      name: "斧刃風暴",
      blurb: "飛斧飛回來後不落地，繞著英雄轉 3 秒，碰到就砍",
      stats: {
        damage: 28,
        count: 3,
        range: 8,
        speed: 13,
        cooldown: 1.6,
        size: 0.9,
        circle: 3,
        circleRadius: 2.4,
        circleSpin: 5,
      },
    },
  },
  shield: {
    holyRing: {
      name: "聖盾環",
      blurb: "盾牌加倍成 8 面，圍成一圈更大的盾牆",
      stats: { damage: 15, shields: 8, orbit: 2.5, spin: 2.6, reach: 1.0, tick: 0.2, push: 8 },
    },
    spikedShield: {
      name: "尖刺盾",
      blurb: "盾牌長出尖刺，轉得更快、傷害大幅提高",
      stats: { damage: 42, shields: 4, orbit: 2.2, spin: 5.2, reach: 1.0, tick: 0.15, push: 3 },
    },
    shieldBurst: {
      name: "衝擊盾",
      blurb: "每 3 秒盾牌一起向外衝出再收回，沿途重擊並把敵人遠遠撞開",
      stats: {
        damage: 16,
        shields: 4,
        orbit: 2.2,
        spin: 3.4,
        reach: 1.0,
        tick: 0.2,
        push: 7,
        burstEvery: 3,
        burstTime: 0.8,
        burstOrbit: 6.5,
        burstDamage: 45,
        burstPush: 14,
      },
    },
  },
  lance: {
    dragonLance: {
      name: "龍槍",
      blurb: "只刺一槍，但又長又寬，對精英與頭目 4 倍傷害",
      stats: { damage: 110, count: 1, length: 13, width: 1.1, cooldown: 1.5, eliteMul: 4 },
    },
    lanceFlurry: {
      name: "連環槍",
      blurb: "每次連刺 4 下，每下重新瞄準",
      stats: { damage: 40, count: 2, length: 7.5, width: 0.7, cooldown: 1.6, eliteMul: 2.5, repeat: 3 },
    },
    crossLances: {
      name: "十字槍陣",
      blurb: "同時朝四面刺出，每次轉 45°，四周都刺得到",
      stats: { damage: 50, count: 4, length: 8, width: 0.75, cooldown: 1.2, eliteMul: 2.5, cross: 1 },
    },
  },
} as const satisfies Record<
  WeaponId,
  Record<string, { name: string; blurb: string; stats: Record<string, number> }>
>;

export type FormId = { [W in WeaponId]: keyof (typeof EVOLUTIONS)[W] }[WeaponId];

/** The three forms of a weapon, in card order. */
export function formsOf(weapon: WeaponId): FormId[] {
  return Object.keys(EVOLUTIONS[weapon]) as FormId[];
}

/** Name and blurb of a form, whichever weapon it belongs to. */
export function formInfo(weapon: WeaponId, form: FormId): { name: string; blurb: string } {
  const forms: Record<string, { name: string; blurb: string }> = EVOLUTIONS[weapon];
  return forms[form];
}

/** Each weapon's theme colour: its crystal, and its evolved effects. */
export const WEAPON_COLORS: Record<WeaponId, number> = {
  dice: 0x3ee09a,
  fireworks: 0xffcf5a,
  brush: 0x8fa4ff,
  gale: 0xa8ffd8,
  quake: 0xffc85a,
  whirl: 0xdfe8ff,
  fireball: 0xff7a2a,
  chain: 0x9ad8ff,
  frost: 0x8ae0ff,
  arcane: 0xc07aff,
  holy: 0xffe08a,
  poison: 0x8ae04a,
  trail: 0xff8a3a,
  axe: 0xd8c8a8,
  shield: 0x8ab4e8,
  lance: 0xe8e0c8,
};
