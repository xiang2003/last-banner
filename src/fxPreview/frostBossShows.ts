import { ENEMIES, type EnemyId } from "../content/enemies";
import type { Show } from "./shows";

/** One of 霜嶺雪原's bosses, who goes through his moves (the more of them, the less HP he has left). */
function card(foe: EnemyId, id: string, what: string, text: string, left = 1): Show {
  return {
    id: `boss-${foe}${id && `-${id}`}`,
    name: `${ENEMIES[foe].name}・${what}`,
    text,
    foe,
    scene: { left },
    crowd: 0,
    wide: 2,
  };
}

export const FROST_BOSS_SHOWS: readonly Show[] = [
  card(
    "orcSeer",
    "",
    "雪崩",
    "召喚山雪沿著一條路衝下來：往旁邊跑出去，或趁他施法時狠狠打斷。骨圖騰會拖慢腳步，貼上去一下就碎。",
  ),
  card(
    "demolitionMaster",
    "",
    "引信",
    "火藥桶排成圖案，引信一桶接一桶燒過去。搶在火花前踩熄它，啞火的桶還能踢回他臉上。",
  ),
  card(
    "demolitionMaster",
    "ride",
    "滾桶狂歡",
    "血量過半，他就踩著滾桶追著你跑，一路丟下地雷。桶子轉彎慢：等它靠近再往側邊閃。",
    0.45,
  ),
  card(
    "thunderWarden",
    "",
    "引雷",
    "鐵樁落地，相鄰的樁子之間會竄過雷電。貼著一根樁子站一秒就能推倒它，連著的電線跟著斷。",
  ),
  card(
    "thunderWarden",
    "hammer",
    "雷雲與飛錘",
    "雷雲追著你走，雷錘飛出去還會折回來，穿過你當時站的地方。別停在原地。",
    0.3,
  ),
];
