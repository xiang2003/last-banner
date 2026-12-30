import { ENEMIES, type EnemyId } from "../content/enemies";
import { ENEMY_ARTS } from "../content/enemyArts";
import type { Show } from "./shows";

/** One attack of one of 霜嶺雪原's crowd. */
function card(foe: EnemyId, id: string, what: string, text: string, more: Partial<Show> = {}): Show {
  return {
    id: `foe-${foe}${id && `-${id}`}`,
    name: `${ENEMIES[foe].name}・${what}`,
    text,
    foe,
    crowd: 0,
    ...more,
  };
}

const blow = (foe: EnemyId): string => ENEMY_ARTS[foe]!.name;

/** 霜嶺雪原's crowd: everything they do has a card, and what to do about it. */
export const FROST_CROWD_SHOWS: readonly Show[] = [
  card(
    "frostGrunt",
    "wedge",
    "楔陣",
    "五名獸兵跟著揹旗的頭目列陣衝來，又快又推不動。先斬頭目，其餘的便亂了陣腳。",
    {
      wide: 1.5,
      scene: { band: Array.from({ length: 4 }, () => "frostGrunt" as const), from: 9.5, falls: 6 },
    },
  ),
  card("frostGrunt", "", blow("frostGrunt"), "舉斧當頭劈下，只劈得到身前一線：往旁邊跨一步。"),
  card(
    "dwarfMiner",
    "",
    "鑽雪",
    "鑽進雪裡，雪堆一路追來，再從你身邊的圈裡破雪而出。離開那個圈，趁他頭暈時反擊。",
    { scene: { falls: 3.7 } },
  ),
  card("iceAxer", "", blow("iceAxer"), "斧頭貼冰滑來，到底會折向一次：兩條線都畫在地上，站到線外。", {
    wide: 1.5,
    runs: 2.2,
  }),
  card("frostShaman", "wall", "冰牆", "在你背後喚起一道冰牆，截斷退路，撞上去會受傷。過幾秒它自己會融化。", {
    scene: { blow: 0 },
  }),
  card("frostShaman", "", "寒息", "吐出的寒氣會跟著你轉，但轉得很慢：繞著他跑，跑到他背後去。"),
  card(
    "boarRider",
    "",
    "衝鋒",
    "刨完地便沿著長線直衝到底。往旁邊讓開，撲空的會一頭栽進雪裡，那時受傷更重。",
    { wide: 1.7, runs: 2 },
  ),
  card(
    "ramRider",
    "",
    blow("ramRider"),
    "左一跳、右一跳地逼近，落點都畫在地上，最後一跳對準你站的地方：那時再讓開。",
    { wide: 1.2, scene: { from: 6.5, again: 6.5 } },
  ),
  card(
    "mountainBrute",
    "ball",
    "滾雪球",
    "雪球越滾越大，連自己人也捲進去，滾到盡頭便炸成冰錐。離開那條路，也別站在盡頭。",
    {
      wide: 1.6,
      scene: { blow: 0, band: Array.from({ length: 4 }, () => "dwarfMiner" as const), from: 7, again: 5.8 },
    },
  ),
  card(
    "mountainBrute",
    "",
    blow("mountainBrute"),
    "雙拳連捶三次，每次震出一道光環，缺口一次在左、一次在右：跟著缺口走。",
    { wide: 1.3 },
  ),
];
