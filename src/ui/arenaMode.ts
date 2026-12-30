import { ARENA, VOW_IDS, VOWS, type VowId } from "../content/arena";
import { ARENA_ICON, CROWN_OF_LAUREL, LAUREL_ICON, VOW_ICONS } from "../content/arenaIcons";
import { MATERIAL_ICONS } from "../content/gearIcons";
import { HEROES } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { MENU_ICONS } from "../content/menuIcons";
import { WEAPONS } from "../content/upgrades";
import type { SoundSink } from "../feel/Feel";
import type { ArenaCard } from "../game/arena/Arena";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { button, el } from "./dom";
import { iconImage } from "./LoadoutBar";
import { needed, type Mode } from "./modes";

/** What the hero steps into the ring with, as the save has it now. */
export function ringCard({ data }: Progress): ArenaCard {
  const { vows, champion } = data.arena;
  return { vows: [...vows], champion };
}

/** 鏡中擂台 on the stage select: what is taken on before the first round, and who waits in the last one. */
export function arenaMode(
  progress: Progress,
  portraits: PortraitSource,
  start: (card: ArenaCard) => void,
  sound?: SoundSink,
): Mode {
  // (Asked for anew every time: a save can be put in the place of another.)
  const book = () => progress.data.arena;
  /** The vow touched last: the only one told of. */
  let told: VowId | null = null;

  const chips = (row: HTMLElement) => {
    row.replaceChildren();
    const { vows, wins, best } = book();
    chip(row, HUD_ICONS.crown, `${ARENA.rounds} 回合`, "每一回合前，兩位對手任選一位");
    const merit = Math.round((1 + ARENA.vowMerit * vows.length) * 10) / 10;
    chip(row, MENU_ICONS.medal, `×${merit}`, "戰功", vows.length > 0 ? "more" : "");
    chip(row, MATERIAL_ICONS.iron, `每回合 ${ARENA.iron}`, "天鐵");
    const most = Math.max(0, ...Object.values(best).map(({ rounds }) => rounds));
    if (wins === 0 && most > 0) chip(row, MENU_ICONS.trophy, `${most} 回合`, "贏得最多");
  };

  /** 自縛: a row of switches, and in words only the one touched last. */
  const vowed = (side: HTMLElement, row: HTMLElement) => {
    const box = el(side, "div", "ring-vows");
    el(box, "span", "ring-vows-name", "自縛").title = "先綁住自己：贏得越難，戰功與天鐵越多";
    const switches = el(box, "div", "pick-ranks");
    const leaves = el(box, "span", "ring-leaves");
    const text = el(side, "div", "pick-text ring-vow-text");
    const buttons = VOW_IDS.map((id) => {
      const b = button(switches, "pick-rank ring-vow", "", () => {
        sound?.play("uiMove");
        told = id;
        progress.vow(id);
        draw();
      });
      b.append(artImage(VOW_ICONS[id], "pick-flag"));
      // One that was kept to the end once has its leaf.
      if (book().kept.includes(id)) b.append(artImage(LAUREL_ICON, "ring-kept", "守住過"));
      b.title = `${VOWS[id].name}：${VOWS[id].text}`;
      b.setAttribute("aria-label", b.title);
      return b;
    });
    const draw = () => {
      const { vows } = book();
      VOW_IDS.forEach((id, k) => {
        buttons[k].classList.toggle("on", vows.includes(id));
        buttons[k].setAttribute("aria-pressed", String(vows.includes(id)));
      });
      leaves.replaceChildren(...vows.map(() => artImage(LAUREL_ICON, "chip-icon", "桂葉")));
      leaves.title = `守到最後，每一道多得一片桂葉與天鐵 ${ARENA.leafIron}`;
      text.textContent = told
        ? `${VOWS[told].name}：${VOWS[told].text}。`
        : `每一道，戰功 +${Math.round(ARENA.vowMerit * 100)}%；守到最後，再得天鐵 ${ARENA.leafIron}。`;
      chips(row);
    };
    draw();
  };

  /** Who waits in the last round. */
  const holder = (side: HTMLElement) => {
    const { champion } = book();
    const box = el(side, "div", "stage-legacy ring-holder");
    if (!champion) {
      box.append(artImage(ARENA_ICON, "ring-holder-icon"));
      el(box, "span", "", "還沒有人贏過。最後一回合，倒影會走出來。");
      return;
    }
    const { hero, arms, held } = champion;
    const face = el(box, "span", "ring-holder-face");
    portrait(face, portraits, { kind: "hero", id: hero });
    face.append(artImage(CROWN_OF_LAUREL, "ring-crown"));
    const words = el(box, "span", "ring-holder-words");
    el(words, "span", "ring-holder-name", `擂主・${HEROES[hero].name}`);
    if (held > 0) el(words, "span", "ring-held", `守住 ${held} 次`);
    const carried = el(words, "span", "ring-holder-arms");
    for (const id of arms) carried.append(iconImage(`w:${id}`, "rival-arm", WEAPONS[id].name));
    box.title = "上一次在這裡獲勝的你，帶著當時的武器。每守住一次就更強一些";
  };

  return {
    id: "arena",
    name: "鏡中擂台",
    icon: ARENA_ICON,
    open: () => progress.arenaOpen,
    wins: () => book().wins,
    start: () => start(ringCard(progress)),
    describe: (who, side) => {
      el(who, "div", "pick-line", "一次一位對手，站在鏡面上打給滿場的影子看");
      const row = el(who, "div", "pick-chips");
      told = null;
      if (progress.arenaOpen) {
        vowed(side, row);
        holder(side);
        return;
      }
      chips(row);
      needed(side, `攻下 ${ARENA.opensAfter} 個戰場（現在 ${progress.data.cleared.length} 個）`);
    },
  };
}
