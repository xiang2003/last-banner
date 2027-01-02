/** So many dots of the print to one of the picture: a knife is finer than a pixel of the field. */
const GRAIN = 3;
type Rgb = readonly [number, number, number];
/** Ink and paper, and the colours the other blocks are inked with: few, and thin enough to see the paper through. */
const INK: Rgb = [44, 28, 20];
const PAPER: Rgb = [240, 230, 203];
const TINTS: readonly Rgb[] = [
  [196, 84, 58], // vermilion
  [218, 168, 88], // ochre
  [120, 146, 104], // green
  [92, 124, 156], // indigo
  [148, 108, 140], // madder
  [156, 136, 112], // grey earth
];
/** How coloured something has to be to get a colour of its own, and how strongly the blocks are inked. */
const VIVID = 0.2;
const WASH = 0.72;
/** What has less than this share of the light round it (within so many dots) is black, or filled with lines. */
const ROUND = 26;
const BLACK = 0.5;
const LINED = 0.74;
const APART = 4;
/** Every edge has a line of its own; and the darkest of a plain ground a few far apart. */
const EDGE = 0.2;
const PLAIN = { share: 0.18, apart: 7 };

/** The mean of `light` over a square of `reach` dots round every dot. */
function around(light: Float32Array, w: number, h: number, reach: number): Float32Array {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++)
    for (let x = 0, row = 0; x < w; x++) {
      row += light[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  const mean = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [x0, x1] = [Math.max(0, x - reach), Math.min(w, x + reach + 1)];
      const [y0, y1] = [Math.max(0, y - reach), Math.min(h, y + reach + 1)];
      const all =
        sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
      mean[y * w + x] = all / ((x1 - x0) * (y1 - y0));
    }
  return mean;
}

/** Where a woodcut of `light` (0–1, `w` dots a row) is inked (1) and where the paper shows (0). */
export function engrave(light: Float32Array, w: number, h: number): Uint8Array {
  const soft = around(light, w, h, 2);
  const ground = around(light, w, h, ROUND);
  const sorted = Float32Array.from(soft).toSorted();
  const plain = sorted[Math.floor(PLAIN.share * (sorted.length - 1))];
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const tone = soft[k];
      const about = Math.max(0.12, ground[k]);
      const right = soft[y * w + Math.min(w - 1, x + 3)];
      const below = soft[Math.min(h - 1, y + 3) * w + x];
      const edge = Math.hypot(right - tone, below - tone) > EDGE * Math.max(0.3, about);
      // The lines follow the knife: a little aslant, and never quite straight.
      const along = y + Math.floor(x / 7) + Math.floor(Math.sin(x / 11) * 1.5) + 2;
      const line = tone < LINED * about && along % APART === 0;
      // (A picture that is all of one tone has neither shade nor edge.)
      const far = tone < plain && along % PLAIN.apart === 0;
      ink[k] = tone < BLACK * about || edge || line || far ? 1 : 0;
    }
  return ink;
}

/** Which of the blocks prints a colour (0–255 each), -1: none of them. */
export function tintOf(r: number, g: number, b: number): number {
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  if (high - low < VIVID * high || high < 40) return -1;
  // (As if all of them were as bright: it is the hue that counts.)
  let best = -1;
  let least = Infinity;
  TINTS.forEach((tint, k) => {
    const top = Math.max(...tint);
    const apart = Math.hypot(r / high - tint[0] / top, g / high - tint[1] / top, b / high - tint[2] / top);
    if (apart < least) [least, best] = [apart, k];
  });
  return best;
}

/** 繡像: a picture of the field as an old print: lines in ink, and a few thin colours under them. */
export function woodcut(picture: HTMLCanvasElement): HTMLCanvasElement {
  const print = document.createElement("canvas");
  const w = (print.width = picture.width * GRAIN);
  const h = (print.height = picture.height * GRAIN);
  const g = print.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(picture, 0, 0, w, h);
  const image = g.getImageData(0, 0, w, h);
  const { data } = image;
  const light = new Float32Array(w * h);
  for (let k = 0; k < light.length; k++)
    light[k] = (0.3 * data[4 * k] + 0.59 * data[4 * k + 1] + 0.11 * data[4 * k + 2]) / 255;
  const ground = around(light, w, h, ROUND);
  engrave(light, w, h).forEach((inked, k) => {
    const at = 4 * k;
    const tint = tintOf(data[at], data[at + 1], data[at + 2]);
    // (The brighter of two things of one colour keeps more of the paper.)
    const wash = WASH * Math.min(1, Math.max(0.35, 1.25 - 0.5 * (light[k] / Math.max(0.08, ground[k]))));
    for (let c = 0; c < 3; c++) {
      const paper = tint < 0 ? PAPER[c] : PAPER[c] + (TINTS[tint][c] - PAPER[c]) * wash;
      data[at + c] = inked ? INK[c] : paper;
    }
    data[at + 3] = 255;
  });
  g.putImageData(image, 0, 0);
  return print;
}
