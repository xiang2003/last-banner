import { HEROES } from "../content/heroes";
import { TALE_ICONS, TALES_ICON } from "../content/taleIcons";
import { TALES, TALES_NAME } from "../content/tales";
import type { Session } from "../game/Session";
import type { TaleRecord } from "../game/tale/Tale";
import type { TaleOutcome } from "../meta/tales";
import type { PortraitSource } from "../render/Portraits";
import { artImage, portrait } from "./art";
import { el } from "./dom";
import type { Leaf } from "./PausePages";
import { taleCount } from "./TaleHud";
import { medalLadder, medalRow } from "./taleMode";

/** So many medals of three, in signs. */
const stars = (medals: number) => "★".repeat(medals) + "☆".repeat(3 - medals);

/** How a story ended, as the end panel's title. */
export const taleTitle = ({ id, won }: TaleRecord, retreated: boolean): string =>
  won ? `${TALES[id].name}　完` : retreated ? "闔上書頁" : "故事未完";

/** And in one line beneath it. */
export function taleLine({ id, medals, score }: TaleRecord): string {
  return `${TALES_NAME}　${HEROES[id].name}・${TALES[id].name}　${stars(medals)}　${taleCount(TALES[id], score)}`;
}

/** The last page: how it ended (or what it was about), next to who tells it. In place of the damage table. */
export function lastPage(
  box: HTMLElement,
  { id, won, medals, score }: TaleRecord,
  portraits: PortraitSource,
): void {
  const { after, goal, marks, fewer } = TALES[id];
  box.replaceChildren();
  const page = el(box, "div", "tale-page ends");
  portrait(el(page, "span", "tale-face"), portraits, { kind: "hero", id });
  const text = el(page, "div", "tale-words");
  el(text, "div", "", won ? after : `${goal}。`);
  const row = el(box, "div", "tale-score");
  row.append(artImage(TALE_ICONS[id], "tale-sign"));
  el(row, "span", "", taleCount(TALES[id], score));
  medalRow(row, medals);
  const next = marks.find((mark) => (fewer ? score > mark : score < mark));
  if (next !== undefined && medals < marks.length)
    el(row, "span", "tale-next", `下一枚：${taleCount(TALES[id], next)}${fewer ? "內" : ""}`);
}

/** 外傳: what is being told, what is to be done and what each medal asks for. */
export function taleLeaf({ tale }: Session, portraits: PortraitSource): Leaf {
  return {
    name: TALES_NAME,
    art: TALES_ICON,
    face: () => TALE_ICONS[tale.id],
    write: (page) => {
      if (!tale.on) return false;
      const { name, before, goal } = TALES[tale.id];
      const title = el(page, "div", "tale-title");
      el(title, "span", "tale-name", name);
      medalRow(title, tale.medals);
      const told = el(page, "div", "tale-page");
      portrait(el(told, "span", "tale-face"), portraits, { kind: "hero", id: tale.id });
      el(told, "div", "tale-words", before);
      el(page, "div", "ui-school-text", `${goal}。`);
      medalLadder(page, TALES[tale.id], tale.medals);
      return true;
    },
  };
}

/** What the camp has to say about it. */
export function taleNews(box: HTMLElement, { tale, before }: TaleOutcome): void {
  const { id, won, medals } = tale;
  if (!won) return;
  const text = before
    ? `外傳「${TALES[id].name}」　先前最佳 ${taleCount(TALES[id], before.score)}　${stars(before.medals)}`
    : `外傳「${TALES[id].name}」的結局，收進圖鑑了`;
  const more = before && medals > before.medals ? `　→　${stars(medals)}` : "";
  el(box, "div", "ui-merit-endless", text + more);
}
