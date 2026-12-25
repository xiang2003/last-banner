import { MATERIAL_ICONS } from "../content/gearIcons";
import { HUD_ICONS } from "../content/icons";
import { MARCH } from "../content/march";
import { MARCH_ICON } from "../content/marchIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { stageDef, type StageId } from "../content/stages";
import type { Progress } from "../meta/Progress";
import { chip } from "./art";
import { el } from "./dom";
import { needed, type Mode } from "./modes";

/** 遠征 on the stage select: a march over every battlefield that is open. */
export function marchMode(progress: Progress, start: (over: readonly StageId[]) => void): Mode {
  return {
    id: "march",
    name: "遠征",
    icon: MARCH_ICON,
    open: () => progress.marchOpen,
    wins: () => progress.data.march.wins,
    start: () => start(progress.marchLands),
    describe: (who, side) => {
      const { marchOpen, marchLands, data } = progress;
      el(who, "div", "pick-line", "攤開輿圖，自己挑路，一站換一個戰場");
      const chips = el(who, "div", "pick-chips");
      chip(chips, MENU_ICONS.flag, `${MARCH.stops} 站`, "一站七十秒，每站一種考驗");
      chip(chips, HUD_ICONS.crown, "決戰", "路的盡頭是其中一位首領");
      chip(chips, MENU_ICONS.medal, `×${MARCH.merit}`, "戰功");
      chip(chips, MATERIAL_ICONS.iron, `每站 ${MARCH.iron}`, "天鐵");
      if (!marchOpen) {
        needed(side, `攻下 ${MARCH.opensAfter} 個戰場（現在 ${data.cleared.length} 個）`);
        return;
      }
      const { runs, wins, best } = data.march;
      if (runs > 0) {
        const text = wins > 0 ? `完成 ${wins} 次，出征 ${runs} 次` : `最遠走過 ${best} 站，出征 ${runs} 次`;
        el(side, "div", "pick-text", text);
      }
      const names = marchLands.map((id) => stageDef(id).name).join("、");
      el(side, "div", "pick-text", `路上會經過${names}。每一站等著你的是什麼，地圖上先看得到。`);
      el(side, "div", "pick-text", "越往前敵人越強，和在哪個戰場無關。沒有戰旗，也沒有無盡。");
    },
  };
}
