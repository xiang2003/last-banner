import { CAMP_LOOK, type SpotId } from "./campGround";
import type { HeroId } from "./heroes";
import type { StageLook } from "./stages";

/**
 * 時節: on the year's festivals the camp dresses up, and a gift waits beside the fire. The fights know nothing
 * of it: a seed gives the same run on any day. When which one is, is found out in game/camp/calendar.ts; what
 * stands there and what flies is in render/camp (festive.ts, airs.ts).
 */
export type FestivalId =
  "spring" | "lanterns" | "blossom" | "boats" | "bridge" | "ghosts" | "moon" | "pumpkins" | "snow";

export type Day = readonly [month: number, day: number];

/** Its first and its last day, by the sun's calendar or by the moon's; and in words. */
export interface When {
  by: "sun" | "moon";
  from: Day;
  to: Day;
  text: string;
}

type Rgb = readonly [number, number, number];

/** What is unlike other nights in the camp itself. */
export interface Dress {
  look: Partial<StageLook>;
  /** The trodden earth round the fire. */
  earth?: number;
  /** What has come down on everything that looks up: its colour, and the share of it that is covered. */
  cover?: { color: number; share: number };
  /** The woods' colours, and what lies on their branches. */
  woods?: { tint: Rgb; cover?: { color: number; from: number } };
  /** The fire, from its dark rim to its bright middle; the light it throws on the ground, and on faces. */
  fire?: { flames: readonly [number, number, number, number]; ground: number; faces: Rgb };
}

export interface FestivalDef {
  name: string;
  when: When;
  /** What there is to see. */
  text: string;
  /** What is said in the camp then, before anything else. */
  says: Partial<Record<SpotId | HeroId, string>>;
  /** What the gift beside the fire is. */
  gift: string;
  dress: Dress;
}

/** The gift: about half of what a won run brings. */
export const GIFT = { merit: 150, iron: 3 } as const;

/** Whoever speaks of a festival to come does so from this many days before. */
export const SOON = 7;

export const FESTIVALS: Readonly<Record<FestivalId, FestivalDef>> = {
  spring: {
    name: "春節",
    when: { by: "moon", from: [12, 28], to: [1, 12], text: "農曆正月初一前後" },
    text: "營門貼上春聯，牆邊掛滿紅燈籠，夜空裡放著煙火。",
    says: {
      commander: "新年第一件事：把旗洗乾淨，把隊伍帶整齊。",
      gambler: "一年就這幾天，沒人敢說我賭。",
      dancer: "紅綢借我一條。今天不舞劍，舞這個。",
      sapper: "煙火交給我。放心，今晚只往天上炸。",
      harpist: "爆竹聲太吵？我替它們調好音了。",
      unlocks: "今晚不敲戰鼓，敲慶鼓！",
      gate: "恭喜發財！出征之前，先去火邊領個紅包。",
    },
    gift: "紅包",
    dress: {
      look: { ambient: [0xb89ab8, 0x70402c], specks: ["#c8402c", "#e8b040"] },
      earth: 0x6a4434,
    },
  },
  lanterns: {
    name: "元宵",
    when: { by: "moon", from: [1, 13], to: [1, 17], text: "農曆正月十五前後" },
    text: "天燈一盞盞從營火旁升起，牆邊掛的是各色花燈。",
    says: {
      banner: "我在天燈上寫了每一位弟兄的名字。",
      codex: "猜燈謎嗎？謎底都在我的書裡。",
      records: "天燈飛得比我的箭還高。",
      dancer: "繞著花燈走一圈，影子也跟著跳舞。",
      sapper: "天燈我來點。只飛，不炸，我保證。",
      harpist: "燈謎我猜不出，燈下的曲子我倒會彈。",
    },
    gift: "燈謎彩頭",
    dress: { look: { ambient: [0xa890c4, 0x6c4a38] } },
  },
  blossom: {
    name: "花季",
    when: { by: "sun", from: [3, 25], to: [4, 10], text: "三月底到四月初" },
    text: "枯枝開滿了花，風一吹，花瓣落得整個營地都是。",
    says: {
      paladin: "枯了一整年的樹，也會開花。",
      dancer: "今天不用我，地上自己就開滿了花。",
      sapper: "今天不點引信，別驚了滿樹的花。",
      harpist: "花落一瓣，我就撥一根弦。",
      stable: "牠在花瓣裡打滾，洗了我一個下午。",
      codex: "花瓣又落在書頁上了。……就夾著吧。",
    },
    gift: "花籃",
    dress: {
      look: {
        ambient: [0xc0a8cc, 0x5c5c48],
        floor: ["#323c2c", "#384432", "#2c3626", "#3e4a34", "#344030"],
        specks: ["#f0b0c8", "#d888a8"],
      },
      earth: 0x6c5848,
      woods: { tint: [0.62, 0.56, 0.58], cover: { color: 0xf0a0c0, from: 0.1 } },
    },
  },
  boats: {
    name: "端午",
    when: { by: "moon", from: [5, 3], to: [5, 7], text: "農曆五月初五前後" },
    text: "龍舟架在火邊，營門掛著菖蒲、艾草和一串串粽子。",
    says: {
      thane: "粽子我能吃十個。鹹的。",
      dancer: "我站在船頭給他們打拍子，一次也沒落水。",
      sapper: "炮響三聲就開船。三聲都是我點的。",
      harpist: "鼓太快了，我的弦追不上你們的槳。",
      smithy: "龍舟的龍頭是我刻的，看看那對角。",
      unlocks: "划龍舟也要有人打鼓，那個人就是我。",
    },
    gift: "粽子",
    dress: {
      look: {
        ambient: [0xa4a8c4, 0x4c5c38],
        floor: ["#2c3a28", "#32422e", "#273422", "#384a32", "#2f3e2a"],
        specks: ["#8ab060", "#c8c060"],
      },
      earth: 0x5c5038,
      woods: { tint: [0.46, 0.62, 0.42], cover: { color: 0x5c8a3c, from: 0.25 } },
    },
  },
  bridge: {
    name: "七夕",
    when: { by: "moon", from: [7, 6], to: [7, 8], text: "農曆七月初七前後" },
    text: "喜鵲繞著營地飛，流星一顆接一顆，火邊搭起一座星橋。",
    says: {
      blademaster: "她在河的那邊。……別問。",
      dancer: "橋再窄也能跳舞，何況是鵲鳥搭的。",
      sapper: "那顆不是流星，是我的引信。快退後。",
      harpist: "今晚這一曲，隔著一條河也聽得見。",
      records: "那兩顆星，今晚離得最近。",
      banner: "看見流星就許願，別出聲。",
    },
    gift: "許願籤",
    dress: {
      look: {
        sky: 0x0c1030,
        ambient: [0x8c98ec, 0x40406c],
        floor: ["#23283c", "#292f46", "#1f2436", "#2e354e", "#262b40"],
        specks: ["#8aa0e0", "#d8e0ff"],
      },
      earth: 0x46485e,
      woods: { tint: [0.42, 0.5, 0.78] },
    },
  },
  ghosts: {
    name: "中元",
    when: { by: "moon", from: [7, 13], to: [7, 17], text: "農曆七月十五前後" },
    text: "營火燒成青色，鬼火在帳篷間飄，桌上擺好了供品。",
    says: {
      lich: "今晚他們都回來了。放心，他們認得你。",
      dancer: "今晚這支舞，是跳給看不見的人看的。",
      sapper: "今晚我只點香，不點引信。",
      harpist: "這一曲不收錢，也請別問是彈給誰的。",
      armory: "別從背後拍人肩膀。今晚不行。",
      gate: "門開著，讓他們進來坐坐。",
    },
    gift: "供品",
    dress: {
      look: {
        sky: 0x08161c,
        ambient: [0x78a8b4, 0x2c484c],
        floor: ["#212b2e", "#273236", "#1d2628", "#2c383c", "#242f32"],
        specks: ["#d8c050", "#7aa8a0"],
      },
      earth: 0x3e4a48,
      woods: { tint: [0.34, 0.52, 0.56] },
      fire: {
        flames: [0x1c7a94, 0x34b4bc, 0x8aeee0, 0xe0fff6],
        ground: 0x3ac8c8,
        faces: [0.02, 0.13, 0.13],
      },
    },
  },
  moon: {
    name: "中秋",
    when: { by: "moon", from: [8, 13], to: [8, 18], text: "農曆八月十五前後" },
    text: "月光亮得像白天，桂花落在肩上，火邊有月餅和柚子。",
    says: {
      commander: "月圓的時候，一個都不能少。",
      gambler: "來博餅！六顆骰子下碗，狀元拿最大的餅。",
      smithy: "爐子今天借他們烤肉，別說出去。",
      lich: "這麼多年，月亮倒是沒變過。",
      dancer: "月光夠亮，劍可以留在鞘裡。",
      sapper: "圓的東西都好：月亮、月餅、火藥桶。",
      harpist: "月亮圓的時候，弦自己就會響。",
    },
    gift: "月餅",
    dress: {
      look: {
        ambient: [0xc4ccf4, 0x5c5c74],
        sun: 0xe4ecff,
        floor: ["#3a3c46", "#42444e", "#34363e", "#494c56", "#3e4048"],
        specks: ["#e0b850", "#c8983c"],
      },
      earth: 0x74685c,
      woods: { tint: [0.72, 0.78, 0.96] },
    },
  },
  pumpkins: {
    name: "萬聖夜",
    when: { by: "sun", from: [10, 28], to: [11, 2], text: "十月底" },
    text: "南瓜在每個角落咧著嘴笑，蝙蝠在頭頂打轉。",
    says: {
      lich: "我不用扮。",
      unlocks: "不給糖？那就出征！",
      thane: "我的南瓜最大。用雷錘挖的。",
      dancer: "我扮成風。看不出來？那就對了。",
      sapper: "南瓜挖空了，剛好裝一桶火藥。",
      harpist: "南瓜挖空，繃上五根弦，也是一把好琴。",
      gambler: "搗蛋還是給糖？擲一把，單數給糖。",
    },
    gift: "糖果",
    dress: {
      look: {
        sky: 0x160c22,
        ambient: [0xa07cc8, 0x50301c],
        floor: ["#2e2428", "#362b2e", "#281f22", "#3c3033", "#322729"],
        specks: ["#d0702c", "#7c4a28"],
      },
      earth: 0x5a4034,
      woods: { tint: [0.66, 0.42, 0.34], cover: { color: 0xb0561c, from: 0.45 } },
    },
  },
  snow: {
    name: "歲末雪夜",
    when: { by: "sun", from: [12, 20], to: [1, 2], text: "冬至到新年" },
    text: "整個營地都白了，火邊立起一棵掛滿燈的樹，雪下個不停。",
    says: {
      thane: "這點雪？我家鄉的夏天比這冷。",
      dancer: "雪地真好，跳過的每一步都看得見。",
      sapper: "雪夜裡點一根引信，也能暖手。",
      harpist: "雪落在弦上，聲音會輕半個音。",
      gate: "先喝口熱的再走，戰場不會跑。",
      paladin: "最長的夜過後，白天就一天比一天長。",
    },
    gift: "禮物",
    dress: {
      look: {
        sky: 0x18203a,
        ambient: [0xb4c2f0, 0x74789a],
        floor: ["#a8b6cc", "#9eadc4", "#b4c0d4", "#94a3bc", "#bcc8da"],
        specks: ["#e8f0fc", "#8494ae"],
      },
      earth: 0x9c94a0,
      cover: { color: 0xe8f0fc, share: 0.86 },
      woods: { tint: [0.52, 0.56, 0.66], cover: { color: 0xdce6f6, from: 0.3 } },
    },
  },
};

export const FESTIVAL_IDS = Object.keys(FESTIVALS) as FestivalId[];

const LOOKS = Object.fromEntries(
  FESTIVAL_IDS.map((id) => [id, { ...CAMP_LOOK, ...FESTIVALS[id].dress.look }]),
) as Record<FestivalId, StageLook>;

/** The camp's light and ground on a night like this. */
export const campLook = (festival: FestivalId | null): StageLook => (festival ? LOOKS[festival] : CAMP_LOOK);
