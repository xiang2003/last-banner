import { inWords } from "../../content/chronicle";
import { NOVEL_NAME } from "../../content/novel";
import { button, el } from "../dom";

/** 殘旗演義 as it stands on the shelf beside the scrolls: bound in blue, its name on a slip of paper. */
export function novelCover(row: HTMLElement, chapters: number, open: () => void): void {
  const book = button(row, "novel-cover", "", open);
  book.title = `${NOVEL_NAME}・${chapters} 回`;
  el(book, "span", "novel-slip", NOVEL_NAME);
  el(book, "span", "novel-count", `${inWords(chapters)}回`);
}
