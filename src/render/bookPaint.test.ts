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
    // (Only one of them: a second would fall off the page, and takes the sign they belong to along.)
    expect(set("一二三四。」五", 4)).toEqual(["一二三", "四。」五"]);
    expect(set("一二三「四」。五", 5)).toEqual(["一二三", "「四」。五"]);
  });

  it("does not open a quotation in the last place of a column", () => {
    expect(set("一二三「四五", 4)).toEqual(["一二三", "「四五"]);
  });

  it("loses nothing, and begins no column with a stop, whatever its length", () => {
    const text =
      "話說敵陣中使出一條「笑裡藏刀」。聖騎士哈哈大笑：「此計瞞得過誰？」土裡的人，卻一個也不曾睡著。「罷了！」";
    for (let rows = 5; rows < 30; rows++) {
      const columns = set(text, rows, 2);
      expect(columns.join("").replaceAll("　", "")).toBe(text);
      expect(columns.filter((column) => /^[，。、；：！？」』）]/.test(column))).toEqual([]);
      expect(columns.filter((column) => column.length > rows + 1)).toEqual([]);
    }
  });
});
