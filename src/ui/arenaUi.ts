import { ARENA, PRIZES, VOWS } from "../content/arena";
import { ARENA_ICON, CROWN_OF_LAUREL, LAUREL_ICON } from "../content/arenaIcons";
import { ENEMIES } from "../content/enemies";
import { HERO_IDS, HEROES } from "../content/heroes";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { MENU_ICONS } from "../content/menuIcons";
import type { Arena } from "../game/arena/Arena";
import type { ArenaBook, ArenaOutcome } from "../meta/arena";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { clock, el } from "./dom";

/** Where 鏡中擂台 is told of outside the ring: at the end of a run, and in the camp. */

/** Who came, round by round, and whom the hero fell to. */
export function ringText({ path, holderName }: Arena, lost: boolean): string {
  const rounds = path.map(({ foes }) =>
    foes.length > 0 ? foes.map((id) => ENEMIES[id].name).join("＋") : holderName,
  );
  return rounds.map((name, k) => (lost && k === rounds.length - 1 ? `${name}（落敗）` : name)).join("→");
}

/** The vows a run was fought under, in words ("": none). */
export function vowText({ vows }: Arena): string {
  return [...vows].map((id) => VOWS[id].name).join("、");
}

/** The rounds of a run in a row, by the faces of who came; `lost`: the hero fell in the last of them. */
export function ringTrail(row: HTMLElement, arena: Arena, lost: boolean, portraits: PortraitSource): void {
  row.replaceChildren();
  const { path, holder, holderName } = arena;
  path.forEach(({ foes, prize }, k) => {
    const mark = el(row, "span", "trail-bout");
    const names = foes.length > 0 ? foes.map((id) => ENEMIES[id].name).join("與") : holderName;
    mark.title = `第 ${k + 1} 回合　${names}${prize ? `（${PRIZES[prize].name}）` : ""}`;
    mark.classList.toggle("fell", lost && k === path.length - 1);
    for (const id of foes) portrait(mark, portraits, { kind: "enemy", id });
    if (foes.length > 0) return;
    if (holder.hero) portrait(mark, portraits, { kind: "hero", id: holder.hero });
    else mark.append(artImage(ARENA_ICON, "trail-self", holderName));
  });
}

/** At the end of a run: how far it got, next to the best before, and who holds the ring now. */
export function ringNews(
  parent: HTMLElement,
  { rounds, won, leaves, before, champion, challenged }: ArenaOutcome,
): void {
  const line = (art: typeof ARENA_ICON, head: string, text: string) => {
    const box = el(parent, "div", "ui-ring");
    box.append(artImage(art, "ui-ring-icon"));
    const words = el(box, "div", "");
    el(words, "b", "", head);
    el(words, "div", "", text);
  };
  if (won) {
    const kept = leaves > 0 ? `守住 ${leaves} 道自縛，得 ${leaves} 片桂葉。` : "";
    line(CROWN_OF_LAUREL, "新的擂主", `${kept}下一次在最後一回合等著的，就是現在的你。`);
    return;
  }
  const best = before?.rounds ?? 0;
  const was = best === 0 ? "" : rounds > best ? `，先前最好 ${best} 回合` : `，最好 ${best} 回合`;
  if (challenged && champion)
    line(CROWN_OF_LAUREL, "擂主守住了擂台", `第 ${champion.held + 1} 次。每守住一次，他就更強一些。`);
  else line(ARENA_ICON, `贏得 ${rounds} 回合`, `共 ${ARENA.rounds} 回合${was}。`);
}

/** In the camp's records: the best of every hero, the one who holds the ring first. */
export function ringBests(list: HTMLElement, { best, champion }: ArenaBook, portraits: PortraitSource): void {
  const heroes = HERO_IDS.filter((id) => best[id]).toSorted(
    (a, b) => Number(b === champion?.hero) - Number(a === champion?.hero),
  );
  for (const hero of heroes) {
    const { rounds, seconds, leaves } = best[hero]!;
    const row = el(list, "div", "camp-best stage-arena");
    portrait(row, portraits, { kind: "hero", id: hero });
    const name = el(row, "span", "camp-best-name", HEROES[hero].name);
    if (hero === champion?.hero) name.append(artImage(CROWN_OF_LAUREL, "camp-best-crown", "擂主"));
    if (leaves > 0) chip(row, LAUREL_ICON, String(leaves), "一次守住最多的自縛");
    if (seconds > 0) chip(row, PASSIVE_ICONS.haste, clock(seconds), "最快稱王");
    else chip(row, MENU_ICONS.trophy, `${rounds} 回合`, "贏得最多");
  }
}
