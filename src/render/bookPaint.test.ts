import { describe, expect, it } from "vitest";
import { columnsOf } from "./bookPaint";

const set = (text: string, rows: number, indent = 0) =>
  columnsOf(
    [...text].map((c) => ({ c })),
    rows,
    indent,
  ).map((column) => column.map(({ c }) => c || "　").join(""));

describe("書頁: writing from the top down", () => {
  it("fills column after column, the first one a little lower", () => {
    expect(set("一二三四五六七", 4, 2)).toEqual(["　　一二", "三四五六", "七"]);
  });

  it("lets a stop hang under its column rather than begin the next one", () => {
    expect(set("一二三四，五六", 4)).toEqual(["一二三四，", "五六"]);
    // (Only one of them: a second would fall off the page.)
    expect(set("一二三四。」五", 4)).toEqual(["一二三四。", "」五"]);
  });

  it("does not open a quotation in the last place of a column", () => {
    expect(set("一二三「四五", 4)).toEqual(["一二三", "「四五"]);
  });

  it("loses nothing", () => {
    const text = "話說那亡者墓園，月色如水，碑石成行，土裡的人卻一個也不曾睡著。「罷了！」";
    expect(set(text, 7, 2).join("").replaceAll("　", "")).toBe(text);
  });
});
