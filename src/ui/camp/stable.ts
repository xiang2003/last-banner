import { HUD_ICONS } from "../../content/icons";
import { MENU_ICONS } from "../../content/menuIcons";
import { HORSESHOE, MOUNT_IDS, mountName, MOUNTS, type MountId } from "../../content/mounts";
import { STABLE, STABLE_TOP, steedLines } from "../../content/stable";
import { stageEnemies } from "../../content/stageEnemies";
import { STAGE_IDS, STAGES } from "../../content/stages";
import { artImage, pips, portrait } from "../art";
import { button, el } from "../dom";
import { dues, finished, heading, need, price } from "./parts";
import type { Shop } from "./shop";
import type { Exhibit, Shelf } from "./Showcase";

/** The battlefield a giant is met on. */
const homeOf = (id: MountId): string =>
  STAGES[STAGE_IDS.find((stage) => stageEnemies(stage, false, []).includes(id))!].name;

/** 獸欄: the tamer, and the five giants. */
export function stableShelves(shop: Shop): Shelf[] {
  const { level } = shop.progress.data.stable;
  return [
    { title: `馴獸師 Lv ${level}`, exhibits: [tamer(shop), ...MOUNT_IDS.map((id) => giant(shop, id))] },
  ];
}

/** The tamer himself: what the giants would do next, and what he asks for it. */
function tamer({ progress, portraits, buy }: Shop): Exhibit {
  const { level } = progress.data.stable;
  const cost = progress.stableCost;
  const picture = (face: HTMLElement) => {
    portrait(face, portraits, { kind: "soldier", id: "runnerRider" });
  };
  return {
    id: "tamer",
    name: "馴獸師",
    faction: "lizard",
    look: cost && progress.affords(cost) ? "ready" : "",
    picture: (face) => {
      picture(face);
      pips(face, level, STABLE_TOP);
    },
    describe: (panel) => {
      panel.dataset.faction = "lizard";
      pips(heading(panel, "馴獸師", `Lv ${level} / ${STABLE_TOP}`, picture), level, STABLE_TOP);
      el(panel, "div", "camp-text", "你快倒下時，跟著你的巨獸會來接你。");
      gains(panel, level, cost ? level + 1 : level);
      if (!cost) return finished(panel, "已滿級");
      price(panel, "升級", dues(cost, progress), () => buy(() => progress.raiseStable()));
    },
  };
}

/** What a tamed giant does at `level`, and beside it whatever is better at `next`. */
function gains(panel: HTMLElement, level: number, next = level): void {
  const now = steedLines(level);
  const then = steedLines(next);
  const rows = [
    [HUD_ICONS.heart, "生命低於", "below", "時趕來"],
    [HORSESHOE, "載你", "seconds", ""],
    [MENU_ICONS.dice, "每局", "times", ""],
  ] as const;
  for (const [art, before, key, after] of rows) {
    const row = el(panel, "div", "steed-gain");
    row.append(artImage(art, "chip-icon"));
    el(row, "span", "", `${before} ${now[key]}${after && ` ${after}`}`);
    if (then[key] !== now[key]) el(row, "b", "", `→ ${then[key]}`);
  }
}

function giant({ progress, portraits, buy }: Shop, id: MountId): Exhibit {
  const { mounts, stable } = progress.data;
  const known = mounts.includes(id);
  const tamed = stable.tamed.includes(id);
  const along = stable.steed === id;
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "mount", id });
  const { trait, text } = MOUNTS[id];
  return {
    id,
    name: mountName(id),
    look: along ? "along" : tamed ? "" : known && progress.affords(STABLE.tame) ? "ready" : "locked",
    picture,
    describe: (panel) => {
      heading(panel, mountName(id), along ? "跟著你出征" : tamed ? "已馴服" : trait, picture);
      el(panel, "div", "camp-text", `${trait}：${text}`);
      if (tamed) {
        gains(panel, stable.level);
        const words = along ? "讓牠留下" : "帶牠出征";
        const look = along ? "menu-button camp-buy" : "menu-button primary camp-buy";
        button(panel, look, words, () => buy(() => progress.takeSteed(along ? null : id)));
        return;
      }
      if (!known) return need(panel, `在${homeOf(id)}騎過一次才能馴服`);
      price(panel, "馴服", dues(STABLE.tame, progress), () => buy(() => progress.tameMount(id)));
    },
  };
}
