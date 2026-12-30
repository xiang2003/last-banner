import { BRAZIER, SNOW_PEAK } from "../content/lands/frost/icon";
import { FROST_FIELD } from "../content/lands/frost/terrain";
import { BOONS } from "../content/secrets";
import type { Show } from "./shows";

const { fires, blizzard, ice } = FROST_FIELD;
const [lakeX, lakeZ] = ice.giant;

/** 霜嶺雪原: what its land does to whoever fights there. */
export const FROST_LAND_SHOWS: readonly Show[] = [
  {
    id: "frost-storm",
    name: "暴風雪與火盆",
    text: `起風後 ${blizzard.warns} 秒，風雪就到：站到火盆旁把火點起來，${fires.warm} 公尺內不冷，士兵打得更快，敵人會遲疑。沒有火的人走得慢，還會凍傷。`,
    icon: BRAZIER,
    sky: "frost",
    frost: "storm",
    soldiers: ["footman"],
    crowd: 12,
    wide: 1.6,
  },
  {
    id: "frost-ice",
    name: "冰面",
    text: "結冰的湖上，腳步停不下來；把敵人推上冰面，他們會滑倒。",
    icon: SNOW_PEAK,
    sky: "frost",
    frost: "ice",
    at: [lakeX, lakeZ],
    weapon: { id: "shield" },
    crowd: 16,
    wide: 1.4,
    runs: 2.6,
  },
  {
    id: "frost-ember",
    name: BOONS.undyingEmber.name,
    text: `${BOONS.undyingEmber.text}。`,
    icon: BRAZIER,
    sky: "frost",
    frost: "ember",
    crowd: 26,
    runs: true,
  },
];
