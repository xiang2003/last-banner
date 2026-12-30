import { BANNER_ICONS } from "./bannerIcons";
import { DEALER_SAYS } from "./den";
import { DEN_ICON } from "./denIcons";
import { GIFT_ICON } from "./festivalIcons";
import { MATERIAL_ICONS } from "./gearIcons";
import type { HeroId } from "./heroes";
import type { PixelArt } from "./icons";
import { FOREST_RUMOUR } from "./lands/forest/land";
import { FROST_RUMOUR } from "./lands/frost/land";
import { PASSIVE_ICONS } from "./loadoutIcons";
import { MENU_ICONS } from "./menuIcons";
import { HORSESHOE } from "./mounts";
import type { ScenerySet } from "./scenery";
import type { SecretId } from "./secrets";
import type { StageLook } from "./stages";

/**
 * The camp as a place: a clearing round a fire that the hero walks about in between runs. Whoever keeps
 * one of its pages stands somewhere in it, and it grows with the save (game/camp/growth.ts). How it is
 * walked in is in game/camp/CampWalk.ts, its looks in render/CampView.ts.
 *
 * Places are metres from the fire: x to the right, z toward the viewer.
 */
export type CampPage =
  "armory" | "smithy" | "stable" | "unlocks" | "achievements" | "codex" | "records" | "banner";

/** Somewhere to go up to: a page of the camp, 懸賞榜, 賭坊, a festival's gift, or the way out. */
export type SpotId = CampPage | "board" | "den" | "gift" | "gate";

export interface Spot {
  name: string;
  art: PixelArt;
  x: number;
  z: number;
  /** Nobody walks into it (m); from this near one is there. */
  body: number;
  reach: number;
}

export const SPOTS: Readonly<Record<SpotId, Spot>> = {
  armory: { name: "軍備", art: MENU_ICONS.anvil, x: -6.2, z: -3.2, body: 0.45, reach: 2 },
  smithy: { name: "工匠", art: MATERIAL_ICONS.hammer, x: -6, z: 1.7, body: 0.45, reach: 2 },
  stable: { name: "獸欄", art: HORSESHOE, x: 6.4, z: -0.2, body: 0.6, reach: 2 },
  unlocks: { name: "解鎖", art: MENU_ICONS.key, x: 5.2, z: 4.5, body: 0.45, reach: 2 },
  achievements: { name: "成就", art: MENU_ICONS.trophy, x: -3.6, z: -7.3, body: 1, reach: 2.2 },
  codex: { name: "圖鑑", art: PASSIVE_ICONS.learning, x: -4.2, z: 6, body: 0.45, reach: 2 },
  records: { name: "戰績", art: MENU_ICONS.flag, x: 3.3, z: -7.5, body: 0.45, reach: 2 },
  board: { name: "懸賞榜", art: MENU_ICONS.wanted, x: 6.3, z: -4.7, body: 0.9, reach: 2 },
  den: { name: "賭坊", art: DEN_ICON, x: -7, z: 4.65, body: 0.45, reach: 2 },
  gift: { name: "節禮", art: GIFT_ICON, x: -4, z: -0.8, body: 0.6, reach: 1.75 },
  gate: { name: "出征", art: MENU_ICONS.tower, x: 0, z: -9.9, body: 0, reach: 2 },
  banner: { name: "旗匠", art: BANNER_ICONS.banner, x: 3.9, z: 7.9, body: 0.45, reach: 2 },
};

export const SPOT_IDS = Object.keys(SPOTS) as SpotId[];

/** The pages, in the order of their tabs. */
export const CAMP_PAGES: readonly CampPage[] = [
  "armory",
  "smithy",
  "stable",
  "unlocks",
  "achievements",
  "codex",
  "records",
  "banner",
];

export const CAMP = {
  /** The fire's place in the world (m): so far off that no battlefield is in sight. */
  place: { x: 0, z: 6000 },
  /** The fire itself: nobody walks into it. */
  fire: 1,
  /** The hero walks within this ellipse (m, to the sides and toward the viewer). */
  bounds: { x: 8.2, z: 9.4 },
  /** Where one comes in: from a menu beside the fire, from the field through the gate. */
  start: { x: 0, z: 3.4 },
  back: { x: 0, z: -7.6 },
  /** Whoever goes this far north between the posts has left through the gate. */
  out: { z: -9.05, wide: 1.4 },
  /** The hero's own body, and how fast everyone walks here (m/s). */
  hero: 0.35,
  speed: 5.4,
  /** The heroes round the fire: this far from it, and one hears them from this near (m). */
  circle: 3.1,
  hear: 1.7,
  /** A tap this near to a place (m) means the place. */
  tap: 1.9,
} as const;

/** What else is in the way: the anvil, the scholar's desk, the chest beside the drummer, the banner's frame. */
export const CLUTTER = {
  anvil: { x: -7.1, z: 1.9, r: 0.4 },
  desk: { x: -5.2, z: 6.1, r: 0.45 },
  chest: { x: 6.35, z: 4.7, r: 0.5 },
  frame: { x: 5.2, z: 7.1, r: 0.55 },
} as const;

/** On a festival, small things stand about in these places: beside the fire, by the way in, and at the gate. */
export const NOOKS: readonly { x: number; z: number; r: number }[] = [
  { x: 4.3, z: -2.4, r: 0.3 },
  { x: 2.7, z: 6.9, r: 0.35 },
  { x: -2.2, z: 8.1, r: 0.35 },
  { x: -3, z: -4.4, r: 0.3 },
  { x: 2.3, z: -9, r: 0.3 },
  { x: -7.4, z: -1.3, r: 0.3 },
];

/**
 * Seats round the fire (as angles: 0 to the right, a quarter turn on toward the viewer), and a second row
 * behind it for those who came last. The front stays open.
 */
export const SEATS: readonly { x: number; z: number }[] = [
  ...[2.8, 0.46, 3.79, 5.9, 4.49, 5.2].map((a) => ({
    x: Math.cos(a) * CAMP.circle,
    z: Math.sin(a) * CAMP.circle,
  })),
  { x: 0.9, z: -5.1 },
  { x: -1.3, z: -5.1 },
  { x: 3.1, z: -4.1 },
];

/** A warm night: moonlight from above, and the ground trodden bare round the fire. */
export const CAMP_LOOK: StageLook = {
  sky: 0x100e1c,
  ambient: [0x9a94c8, 0x5a4436],
  sun: 0xffc890,
  floor: ["#2c2a26", "#33302a", "#28261f", "#38352c", "#302e24"],
  specks: ["#5a5a34", "#6e675a"],
  stones: null,
};

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_${i + 1}`);

/** The woods round it. */
export const CAMP_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("CommonTree_Dead", 5), ...range("BirchTree_Dead", 5), ...range("DeadTree", 10)],
      density: 42,
      height: [3.4, 5.6],
      spacing: 1.9,
    },
    { models: ["Bush_1", "Bush_2"], density: 70, height: [0.6, 1.2], spacing: 0.9 },
    { models: range("Rock_Moss", 7), density: 26, height: [0.25, 0.7], spacing: 0.8, tilt: 0.25 },
    {
      models: ["Grass", "Grass_2", "Grass_Short"],
      density: 260,
      height: [0.2, 0.5],
      spacing: 0,
      clump: { size: [4, 9], radius: 1.3 },
    },
  ],
  grade: { desaturate: 0.3, tint: [0.5, 0.56, 0.62] },
  clearRadius: 13.4,
};

/** What those who keep a page say when the hero comes up. */
export const KEEPERS_SAY: Partial<Record<SpotId, readonly string[]>> = {
  armory: [
    "劍都磨過了，挑一件強化吧。",
    "體魄先練起來，活著才有得打。",
    "軍容、兵器坊：兵帶得多的先升這兩樣。",
  ],
  smithy: [
    "天鐵拿來，我給你打件好的。",
    "用不到的裝備別丟，我拆了還你材料。",
    "塔心只有通天塔和最難的懸賞才有。",
  ],
  stable: ["騎過的巨獸才馴得服。", "牠記得你。你快倒下時，牠會衝進來。", "巨獸跪下時走過去，別急著開寶箱。"],
  unlocks: ["營火旁還有位子，再請幾位英雄來。", "重抽令和放逐令，抽卡不順時才知道好。"],
  codex: ["你遇過的，我都畫下來了。", "每個戰場都藏著一個秘密，先看看腳邊。"],
  records: ["升起來的旗，都是你打下來的戰場。", "通過五階之後，還有五面黑旗。"],
  gate: ["出了這道門，就是戰場。", "路上小心，早點回來烤火。"],
  den: DEALER_SAYS.greets,
  banner: [
    "旗破了可以再縫，先說你要什麼顏色。",
    "你倒下的地方，插的就是這面旗。",
    "茜草染紅，藍草染青，你走過的路染其餘的。",
  ],
};

/** What the heroes round the fire talk about: how they fight, and what they have seen. */
export const HEROES_SAY: Readonly<Record<HeroId, readonly string[]>> = {
  commander: [
    "三個一樣的兵會合成更強的一個。",
    "盾牆擋得住人，散開打得到人。",
    "寧可湊滿一個羈絆，也別每種都拿一名。",
  ],
  paladin: [
    "站在兵的中間，我的光環才照得到他們。",
    "帶個牧師吧，在我身邊他治得更多。",
    "預警的紅線看起來很近，其實走兩步就好。",
  ],
  blademaster: [
    "人越多我越快。別躲，衝進去。",
    "滿級的武器碰到魂晶，會變成另一種東西。",
    "叫陣的來了就別跑，單挑贏了全場都怕你。",
  ],
  thane: [
    "天空裂開的時候走進去，裡面沒人要你的命。",
    "站穩。會移動的光環都有缺口。",
    "通天塔的門開了就進去，外面的王等得起。",
  ],
  banner: [
    "倒下的軍隊會留下殘旗，升起它，本事就是你的。",
    "小頭目跪下來時別急著走，他願意跟你。",
    "打倒過你的那個，會在同一個戰場等你。",
  ],
  lich: [
    "倒在我身邊的，都會再站起來。",
    "墓園王座上那個？那是以前的我。",
    "塔裡沒有活人，不過塔底多的是骨頭。",
  ],
  gambler: [
    "背簍裡全是骰子。石頭？那是還沒刻點的骰子。",
    "擲出一點別急著哭，下一顆欠你的。",
    "蓋著的牌最貴，因為你永遠不知道它便宜在哪。",
  ],
  dancer: [
    "風停的時候，劍還在走。",
    "古森的鹿比騎兵難追。等牠衝過來就好。",
    "繞著他們跑一圈再停下，花就開了。",
  ],
  sapper: ["引信留長一點，命也長一點。", "雪地裡的坑？不是我挖的。", "先數到三。數到二就跑。"],
  harpist: [
    "一根弦彈不成曲子，帶五種兵器來找我。",
    "最後一根弦響之前，走進他們中間去。",
    "遠征的路我走過三回，每回都寫成一首新曲。",
  ],
};

/**
 * What one of them knows about a battlefield's secret: told once that battlefield is won, until it is found.
 * (Plainer than the codex's riddle, not as plain as what the codex says afterwards.)
 */
export const RUMOURS: Readonly<Record<SecretId, { hero: HeroId; text: string }>> = {
  graveAltars: { hero: "paladin", text: "墓園的東南西北，各有一座祭壇在等人點亮。" },
  abyssBraziers: { hero: "thane", text: "深淵東北有三座火盆，要從矮的點到高的。" },
  swampRune: { hero: "blademaster", text: "毒沼西南有塊符文石，站上去等它醒。" },
  heavenReliquary: { hero: "banner", text: "第一尊大理石巨像身上，帶著一把鑰匙。" },
  citadelStandard: { hero: "commander", text: "王城起點有個空旗座，舊旗掉在西北邊。" },
  forestAltars: { hero: "commander", text: FOREST_RUMOUR },
  frostFlame: { hero: "commander", text: FROST_RUMOUR },
};
