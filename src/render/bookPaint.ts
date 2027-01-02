import { chapterName, volumeName } from "../content/novel";
import type { Chapter } from "../meta/novel";

/** One sign of the writing: in red, small, with a circle beside it; or a blank. */
export interface Sign {
  c: string;
  red?: boolean;
  small?: boolean;
  ring?: boolean;
}

/** So many signs stand under each other, so far apart; and so wide is a column of them (px). */
const ROWS = 24;
const STEP = 33;
const COLUMN = 46;
const SIZE = 27;
const TITLE = 34;
/** The print takes the room of so many columns. */
const PLATE = 11;
const MARGIN = 44;
const FOLD = 54;
const INK = "#2c1c14";
const RED = "#b4372a";
const RULE = "rgb(156 58 40 / 0.38)";
const PAPER = ["#ecdfbd", "#f2e8cc", "#e2d2a6"] as const;

/** What may not stand at the head of a column hangs under the one before; what may not end one goes on to the next. */
const HANGS = new Set("，。、；：！？」』）");
const OPENS = new Set("「『（");
/** Signs that have a form of their own where one writes from the top down. */
const UPRIGHT: Readonly<Record<string, string>> = {
  "「": "﹁",
  "」": "﹂",
  "『": "﹃",
  "』": "﹄",
  "（": "︵",
  "）": "︶",
  "：": "︰",
};

/** Set `signs` in columns of `rows`, the first of them `indent` lower. */
export function columnsOf(signs: readonly Sign[], rows: number, indent = 0): Sign[][] {
  const columns: Sign[][] = [Array.from({ length: indent }, () => ({ c: "" }))];
  for (const sign of signs) {
    const column = columns.at(-1)!;
    const room = rows - column.length;
    if (room > 1 || (room === 1 && !OPENS.has(sign.c))) column.push(sign);
    else if (!HANGS.has(sign.c)) columns.push([sign]);
    else if (room === 0) column.push(sign);
    else {
      // (Two of them go on to the next column, together with the sign they belong to.)
      let from = column.findLastIndex(({ c }) => !HANGS.has(c));
      while (from > 0 && OPENS.has(column[from - 1].c)) from--;
      columns.push([...column.splice(from), sign]);
    }
  }
  return columns;
}

const signsOf = (text: string, style: Omit<Sign, "c"> = {}): Sign[] =>
  [...text].map((c) => ({ c, ...style }));

/** One 回 as it stands in the book, all of it on one leaf. */
export function paintChapter(book: string, chapter: Chapter, print: ImageBitmap | null): HTMLCanvasElement {
  const { n, title, verse, text, best, remark, couplet, last, seal, plate } = chapter;
  const head = [signsOf(title[0]), [{ c: "" }, { c: "" }, ...signsOf(title[1])]];
  const poem = (first: string, lines: readonly string[]) => [
    signsOf(first, { red: true }),
    ...lines.map((line) => [{ c: "" }, { c: "" }, ...signsOf(line)]),
  ];
  const before = [signsOf(chapterName(n))];
  const song = poem("詩曰", [`${verse[0]}　${verse[1]}`, `${verse[2]}　${verse[3]}`]);
  const body = text.flatMap((paragraph) =>
    columnsOf(
      paragraph.flatMap((line) =>
        line === best
          ? [...signsOf(line, { ring: true }), ...signsOf(remark, { red: true, small: true })]
          : signsOf(line),
      ),
      ROWS,
      2,
    ),
  );
  const end = [...poem("正是", [couplet.join("　")]), ...columnsOf(signsOf(last), ROWS, 2)];

  const plates = print ? PLATE : 0;
  const many = before.length + head.length + song.length + plates + body.length + end.length + 1;
  const canvas = document.createElement("canvas");
  const wide = (canvas.width = 2 * MARGIN + FOLD + many * COLUMN + COLUMN / 2);
  const high = (canvas.height = 2 * MARGIN + (ROWS + 1) * STEP + 20);
  const g = canvas.getContext("2d")!;
  const paper = g.createLinearGradient(0, 0, wide, 0);
  PAPER.forEach((colour, k) => paper.addColorStop(k / 2, colour));
  g.fillStyle = paper;
  g.fillRect(0, 0, wide, high);
  const face = getComputedStyle(document.getElementById("app")!).getPropertyValue("--ui-title") || "serif";
  g.textAlign = "center";
  g.textBaseline = "middle";

  const top = MARGIN + 10;
  const right = wide - MARGIN - FOLD;
  const middle = (column: number) => right - COLUMN / 4 - (column + 0.5) * COLUMN;
  const put = (signs: readonly Sign[], x: number, size: number, step = STEP) => {
    signs.forEach(({ c, red, small, ring }, row) => {
      const y = top + (row + 0.5) * step;
      g.fillStyle = red ? RED : INK;
      g.font = `${small ? size * 0.72 : size}px ${face}`;
      g.fillText(UPRIGHT[c] ?? c, x, y);
      if (!ring) return;
      g.strokeStyle = RED;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x + COLUMN / 2 - 5, y, 4, 0, 2 * Math.PI);
      g.stroke();
    });
  };

  // The rules between the columns, and the double frame.
  g.fillStyle = RULE;
  for (let k = 0; k <= many; k++)
    g.fillRect(Math.round(middle(k) + COLUMN / 2), MARGIN, 1, high - 2 * MARGIN);
  g.strokeStyle = INK;
  for (const [out, thick] of [
    [0, 3],
    [7, 1],
  ] as const) {
    g.lineWidth = thick;
    g.strokeRect(MARGIN - out, MARGIN - out, wide - 2 * MARGIN + 2 * out, high - 2 * MARGIN + 2 * out);
  }

  // 版心: the name of the book, the fish's tail, and which 回 it is.
  g.lineWidth = 3;
  g.strokeRect(right, MARGIN, FOLD, high - 2 * MARGIN);
  const spine = right + FOLD / 2;
  put(signsOf(book), spine, 25, 32);
  const tail = top + 32 * (book.length + 0.6);
  g.fillStyle = INK;
  g.beginPath();
  for (const [x, y] of [
    [right, tail],
    [right + FOLD, tail],
    [right + FOLD, tail + 34],
    [spine, tail + 15],
    [right, tail + 34],
  ])
    g.lineTo(x, y);
  g.fill();
  const where = signsOf(`${volumeName(n)}　${chapterName(n)}`);
  const blanks = Array.from({ length: Math.ceil((tail + 60 - top) / 26) }, () => ({ c: "" }));
  put([...blanks, ...where], spine, 20, 26);

  let at = 0;
  for (const column of before) put(column, middle(at++), SIZE);
  g.save();
  g.lineWidth = 1;
  for (const column of head) put(column, middle(at++), TITLE, STEP * 1.22);
  g.restore();
  for (const column of song) put(column, middle(at++), SIZE);
  if (print && plate) {
    const x = middle(at + plates - 1) - COLUMN / 2 + 16;
    const size = [plates * COLUMN - 32, high - 2 * MARGIN - 24] as const;
    const { width: w, height: h } = print;
    const scale = Math.max(size[0] / w, size[1] / h);
    const part = [size[0] / scale, size[1] / scale] as const;
    g.drawImage(print, (w - part[0]) / 2, (h - part[1]) / 2, ...part, x, MARGIN + 12, ...size);
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.strokeRect(x, MARGIN + 12, ...size);
    const slip = signsOf(plate.title);
    g.fillStyle = PAPER[1];
    g.fillRect(x + size[0] - 50, MARGIN + 24, 38, slip.length * 27 + 16);
    g.lineWidth = 1.5;
    g.strokeRect(x + size[0] - 47, MARGIN + 27, 32, slip.length * 27 + 10);
    g.fillStyle = INK;
    g.font = `23px ${face}`;
    slip.forEach(({ c }, k) => g.fillText(c, x + size[0] - 31, MARGIN + 46 + k * 27));
  }
  at += plates;
  for (const column of [...body, ...end]) put(column, middle(at++), SIZE);
  const tall = seal.length * 34 + 14;
  g.fillStyle = "#b4302a";
  g.fillRect(middle(at) - 20, high - MARGIN - tall - 16, 40, tall);
  g.fillStyle = PAPER[1];
  g.font = `29px ${face}`;
  [...seal].forEach((c, k) => g.fillText(c, middle(at), high - MARGIN - tall + 8 + k * 34));
  return canvas;
}
