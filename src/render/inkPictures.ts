import { INK } from "../content/rifts";
import { seededRng, type Rng } from "../util/rng";
import { grain } from "./ink";

/**
 * The pictures of 水墨江山 as they are once the brush has gone round them: blue and green hills on golden silk,
 * a bamboo grove by moonlight, a pond of lotus. The hero uncovers them; render/InkView shows as much as there is.
 */

/** Dots a metre across, and up the sheet (it lies on the ground, and is seen from the side a little). */
const ACROSS = 22;
const UP = 18.4;
/** They are laid out on a sheet of this size, however large the paper is. */
const W = 680;
const H = 408;

const LINE = "rgba(38, 30, 40, 0.78)";
const VERMILION = "#d9532c";

type Ctx = CanvasRenderingContext2D;
/** Painting, with a pause wherever one may put the brush down for a while. */
type Work = Generator<void, void, void>;

/** One of the pictures, and as small as one dot for each cell of the paper (red, green, blue, 255). */
export interface Picture {
  readonly name: string;
  readonly canvas: HTMLCanvasElement;
  readonly small: Uint8ClampedArray;
}

const { PI, sin, cos, min, max } = Math;
const from = (rng: Rng, a: number, b: number) => a + rng() * (b - a);

/** Golden silk, woven, darker toward its rims. */
function silk(ctx: Ctx, [top, middle, foot]: readonly [string, string, string], seed: number): void {
  const wash = ctx.createLinearGradient(0, 0, 0, H);
  wash.addColorStop(0, top);
  wash.addColorStop(0.45, middle);
  wash.addColorStop(1, foot);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const t = tile.getContext("2d")!;
  const dots = t.createImageData(64, 64);
  for (let k = 0; k < 64 * 64; k++) {
    const x = k % 64;
    const y = k >> 6;
    const dark = 9 * grain(x, y >> 2, seed) + 9 * grain(x >> 2, y, seed + 1);
    dots.data.set([92, 60, 24, dark], k * 4);
  }
  t.putImageData(dots, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, W, H);
}

/** A stroke through `points` that swells and ends in a tip. */
function brush(ctx: Ctx, points: readonly (readonly [number, number])[], wide: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  const n = points.length - 1;
  for (let k = 0; k < n; k++) {
    ctx.lineWidth = max(0.6, wide * (0.45 + 0.75 * sin(((k + 0.6) / n) * PI)));
    ctx.beginPath();
    ctx.moveTo(...points[k]);
    ctx.lineTo(...points[k + 1]);
    ctx.stroke();
  }
}

/** What a hill is painted with, from its top down (red, green, blue), and how clearly. */
type Hill = readonly [string, string, string, number];
const BLUE: Hill = ["34, 84, 150", "58, 142, 116", "150, 158, 96", 1];
const GREEN: Hill = ["44, 116, 128", "72, 150, 100", "172, 150, 88", 1];
const FAR: Hill = ["96, 138, 156", "142, 164, 140", "196, 178, 126", 0.62];

/** One hill: its outline drawn in ink, colour that runs out into mist at its foot, and folds down its sides. */
function hill(
  ctx: Ctx,
  rng: Rng,
  x: number,
  foot: number,
  wide: number,
  high: number,
  [top, middle, low, clear]: Hill,
): void {
  const ridge: [number, number][] = [];
  const lean = from(rng, -0.22, 0.22);
  const shoulder = from(rng, -0.62, 0.62);
  const n = 16;
  for (let k = 0; k <= n; k++) {
    const u = (k / n) * 2 - 1;
    const v = max(-1, min(1, u - lean * (1 - u * u)));
    const bump = 0.2 * Math.exp(-(((u - shoulder) / 0.2) ** 2)) * (1 - u * u);
    const rise = min(1.05, max(0, cos((v * PI) / 2)) ** 1.35 + bump + (rng() - 0.5) * 0.07 * (1 - u * u));
    ridge.push([x + u * wide, foot - high * rise]);
  }
  const peak = ridge.reduce((best, p) => (p[1] < best[1] ? p : best));
  const wash = ctx.createLinearGradient(0, peak[1], 0, foot);
  wash.addColorStop(0, `rgba(${top}, ${clear})`);
  wash.addColorStop(0.38, `rgba(${middle}, ${clear})`);
  wash.addColorStop(0.72, `rgba(${low}, ${clear * 0.75})`);
  wash.addColorStop(1, `rgba(${low}, 0)`);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(ridge[0][0], foot);
    for (const [px, py] of ridge) ctx.lineTo(px, py);
    ctx.lineTo(ridge[n][0], foot);
    ctx.closePath();
  };
  ctx.save();
  shape();
  ctx.clip();
  // (Whatever is behind it does not shine through, but for the mist.)
  const paper = ctx.createLinearGradient(0, peak[1], 0, foot);
  paper.addColorStop(0, `rgba(226, 202, 150, ${clear})`);
  paper.addColorStop(0.6, `rgba(230, 208, 158, ${clear * 0.9})`);
  paper.addColorStop(1, "rgba(232, 210, 160, 0)");
  for (const fill of [paper, wash]) {
    ctx.fillStyle = fill;
    ctx.fillRect(x - wide, peak[1] - 4, wide * 2, high + 8);
  }
  // The side away from the light, and the folds.
  const shade = ctx.createLinearGradient(peak[0] - wide * 0.1, 0, x + wide, 0);
  shade.addColorStop(0, "rgba(16, 34, 74, 0)");
  shade.addColorStop(0.5, `rgba(16, 34, 74, ${0.3 * clear})`);
  shade.addColorStop(1, "rgba(16, 34, 74, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(x - wide, peak[1], wide * 2, high * 0.8);
  const folds = Math.round(wide / 9);
  for (let k = 0; k < folds; k++) {
    const u = ((k + from(rng, 0.2, 0.8)) / folds) * 2 - 1;
    const down = from(rng, 0.35, 0.62);
    const [sx, sy] = [peak[0] + u * wide * 0.16, peak[1] + high * (0.05 + 0.22 * Math.abs(u))];
    const [ex, ey] = [peak[0] + u * wide * 0.82, peak[1] + high * (down + 0.25 * Math.abs(u))];
    const bend = from(rng, -0.12, 0.12) * wide;
    brush(
      ctx,
      Array.from({ length: 6 }, (_, i) => {
        const s = i / 5;
        return [sx + (ex - sx) * s + bend * sin(s * PI), sy + (ey - sy) * s ** 1.15] as const;
      }),
      1.5,
      `rgba(20, 34, 62, ${0.34 * clear})`,
    );
  }
  ctx.restore();
  brush(ctx, ridge.slice(1, n), 1.9 * clear + 0.3, `rgba(30, 28, 44, ${0.86 * clear})`);
  if (clear < 1) return;
  // Moss along the ridge.
  for (let k = 0; k < wide / 5; k++) {
    const [px, py] = ridge[2 + Math.floor(rng() * (n - 4))];
    ctx.fillStyle = "rgba(24, 48, 52, 0.75)";
    ctx.fillRect(Math.round(px + from(rng, -6, 6)), Math.round(py + from(rng, 0, high * 0.12)), 2, 1);
  }
}

/** Water: thin lines, crowded here and none at all there. */
function ripples(ctx: Ctx, rng: Rng, top: number, foot: number, colour: string, every = 8): void {
  for (let y = top; y < foot; y += every * from(rng, 0.7, 1.3))
    for (let x = from(rng, -60, 30); x < W; x += from(rng, 34, 130)) {
      const long = from(rng, 16, 62);
      const n = Math.ceil(long / 8);
      const phase = rng() * 6;
      brush(
        ctx,
        Array.from(
          { length: n + 1 },
          (_, k) => [x + (k * long) / n, y + 1.3 * sin(k * 1.7 + phase)] as const,
        ),
        1.1,
        colour,
      );
    }
}

function pine(ctx: Ctx, rng: Rng, x: number, y: number, s: number): void {
  const lean = from(rng, -0.3, 0.3) * s;
  brush(
    ctx,
    [
      [x, y],
      [x + lean * 0.2, y - s * 0.4],
      [x + lean * 0.7, y - s * 0.75],
      [x + lean, y - s],
    ],
    max(1.2, s * 0.09),
    "rgba(66, 42, 30, 0.95)",
  );
  for (let k = 0; k < 4; k++) {
    const h = 0.42 + k * 0.2;
    const [px, py] = [x + lean * h + from(rng, -0.2, 0.2) * s, y - s * h];
    const r = s * (0.44 - k * 0.07);
    ctx.fillStyle = "rgba(22, 52, 50, 0.95)";
    ctx.beginPath();
    ctx.ellipse(px, py + 1, r, r * 0.36, 0, 0, 2 * PI);
    ctx.fill();
    ctx.fillStyle = "rgba(52, 116, 84, 0.95)";
    ctx.beginPath();
    ctx.ellipse(px - 0.5, py - 0.6, r * 0.84, r * 0.24, 0, 0, 2 * PI);
    ctx.fill();
  }
}

/** A house with a curved roof on red pillars; two roofs are a tower. */
function pavilion(ctx: Ctx, x: number, y: number, s: number, roofs = 1): void {
  for (let k = 0; k < roofs; k++) {
    const w = s * (1 - k * 0.24);
    const foot = y - k * s * 0.78;
    ctx.fillStyle = "#efe0bc";
    ctx.fillRect(x - w * 0.34, foot - s * 0.42, w * 0.68, s * 0.42);
    ctx.fillStyle = "#a8452c";
    for (const u of [-0.36, -0.12, 0.12, 0.36]) ctx.fillRect(x + u * w - 0.8, foot - s * 0.42, 1.7, s * 0.42);
    ctx.fillStyle = "#33485c";
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.62, foot - s * 0.44);
    ctx.quadraticCurveTo(x - w * 0.3, foot - s * 0.5, x - w * 0.16, foot - s * 0.82);
    ctx.lineTo(x + w * 0.16, foot - s * 0.82);
    ctx.quadraticCurveTo(x + w * 0.3, foot - s * 0.5, x + w * 0.62, foot - s * 0.44);
    ctx.quadraticCurveTo(x, foot - s * 0.33, x - w * 0.62, foot - s * 0.44);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9a441";
    ctx.fillRect(x - w * 0.17, foot - s * 0.86, w * 0.34, 1.8);
  }
}

function boat(ctx: Ctx, x: number, y: number, s: number, way: 1 | -1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way, 1);
  ctx.fillStyle = "rgba(40, 84, 92, 0.4)";
  ctx.fillRect(-s * 0.8, s * 0.1, s * 1.7, 1.6);
  ctx.fillStyle = "#5e3a26";
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.16);
  ctx.quadraticCurveTo(0, s * 0.34, s, -s * 0.24);
  ctx.quadraticCurveTo(0, s * 0.02, -s, -s * 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c08a44";
  ctx.beginPath();
  ctx.ellipse(-s * 0.2, -s * 0.03, s * 0.36, s * 0.32, 0, PI, 0);
  ctx.fill();
  ctx.stroke();
  // Somebody fishes.
  ctx.fillStyle = "#33485c";
  ctx.fillRect(s * 0.38, -s * 0.38, s * 0.16, s * 0.34);
  ctx.fillStyle = "#e6c078";
  ctx.beginPath();
  ctx.moveTo(s * 0.28, -s * 0.38);
  ctx.lineTo(s * 0.46, -s * 0.58);
  ctx.lineTo(s * 0.64, -s * 0.38);
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.24);
  ctx.quadraticCurveTo(s, -s * 0.72, s * 1.5, -s * 0.42);
  ctx.lineTo(s * 1.5, s * 0.1);
  ctx.stroke();
  ctx.restore();
}

/** The long bridge, on its many legs, with a house in the middle. */
function bridge(ctx: Ctx, x: number, y: number, long: number, bow: number): void {
  const deck = (u: number) => y - bow * sin(u * PI);
  ctx.strokeStyle = "rgba(74, 44, 32, 0.95)";
  for (let k = 0; k <= 14; k++) {
    const u = k / 14;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + u * long, deck(u));
    ctx.lineTo(x + u * long, y + 7);
    ctx.stroke();
  }
  for (const [up, wide] of [
    [0, 3],
    [-5, 1],
  ]) {
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) ctx.lineTo(x + (k / 24) * long, deck(k / 24) + up);
    ctx.stroke();
  }
  pavilion(ctx, x + long / 2, deck(0.5) - 1, 17);
}

function birds(ctx: Ctx, rng: Rng, x: number, y: number, many: number): void {
  for (let k = 0; k < many; k++) {
    const [bx, by] = [x + k * 11 + from(rng, -3, 3), y + Math.abs(k - many / 2) * 5 + from(rng, -2, 2)];
    const s = from(rng, 3, 5);
    brush(
      ctx,
      [
        [bx - s, by - s * 0.5],
        [bx - s * 0.4, by - s * 0.7],
        [bx, by],
        [bx + s * 0.4, by - s * 0.7],
        [bx + s, by - s * 0.5],
      ],
      1.2,
      LINE,
    );
  }
}

function moon(ctx: Ctx, x: number, y: number, r: number): void {
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.4);
  halo.addColorStop(0, "rgba(255, 248, 222, 0.6)");
  halo.addColorStop(1, "rgba(255, 248, 222, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  ctx.fillStyle = "#fdf4d8";
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * (UP / ACROSS), 0, 0, 2 * PI);
  ctx.fill();
}

/** Its name in the corner, from the top down, and the painter's little seal. */
function sign(ctx: Ctx, name: string, x: number, y: number): void {
  const app = document.getElementById("app") ?? document.body;
  const face = getComputedStyle(app).getPropertyValue("--ui-title") || "serif";
  ctx.font = `bold 30px ${face}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(36, 26, 30, 0.9)";
  [...name].forEach((c, k) => ctx.fillText(c, x, y + k * 32));
  const foot = y + name.length * 32 + 5;
  ctx.fillStyle = VERMILION;
  ctx.fillRect(x - 8, foot, 16, 16);
  ctx.fillStyle = "#f6e6c0";
  ctx.font = `12px ${face}`;
  ctx.fillText("印", x, foot + 2);
}

/** 千里江山: ranges of blue and green hills, water between them, a long bridge, a tower, boats. */
function* hills(ctx: Ctx, rng: Rng): Work {
  silk(ctx, ["#d9bb82", "#ead6a4", "#d6b678"], 11);
  yield;
  for (let k = 0; k < 11; k++) {
    hill(ctx, rng, from(rng, 0, W), 150, from(rng, 50, 96), from(rng, 52, 104), FAR);
    yield;
  }
  birds(ctx, rng, 250, 44, 6);
  ripples(ctx, rng, 150, H + 8, "rgba(52, 116, 128, 0.55)");
  yield;
  function* range(
    middle: number,
    spread: number,
    foot: number,
    many: number,
    high: number,
    kind: readonly Hill[],
  ): Work {
    for (let k = 0; k < many; k++) {
      // The tall ones stand in the middle of the range, and the low ones before them.
      const u = ((k * 0.618 + 0.13) % 1) * 2 - 1;
      const x = middle + u * spread;
      const h = high * (1 - 0.62 * Math.abs(u)) * from(rng, 0.8, 1.1) * (1 - (0.45 * k) / many);
      hill(ctx, rng, x, foot + (k * 16) / many, h * from(rng, 0.52, 0.74), h, kind[k % kind.length]);
      yield;
    }
  }
  yield* range(140, 128, 232, 9, 150, [BLUE, GREEN, BLUE]);
  yield* range(538, 110, 214, 8, 134, [GREEN, BLUE]);
  bridge(ctx, 262, 236, 168, 13);
  pavilion(ctx, 214, 214, 26, 3);
  pavilion(ctx, 470, 212, 20);
  for (const [x, y, s] of [
    [60, 214, 26],
    [82, 220, 20],
    [186, 224, 18],
    [604, 206, 24],
    [622, 212, 18],
    [440, 218, 17],
  ])
    pine(ctx, rng, x, y, s);
  boat(ctx, 366, 292, 17, 1);
  boat(ctx, 168, 306, 13, -1);
  boat(ctx, 520, 270, 11, -1);
  yield;
  yield* range(330, 210, 420, 9, 92, [GREEN, BLUE, GREEN]);
  yield* range(30, 110, 430, 6, 128, [BLUE, GREEN]);
  yield* range(650, 100, 430, 6, 140, [BLUE, BLUE, GREEN]);
  for (const [x, y, s] of [
    [226, 384, 34],
    [254, 392, 26],
    [470, 388, 32],
    [418, 396, 22],
  ])
    pine(ctx, rng, x, y, s);
  pavilion(ctx, 344, 384, 28, 2);
}

/** A stalk of bamboo from (x, foot) up over `long` dots, joint by joint. Where its joints are. */
function stalk(
  ctx: Ctx,
  rng: Rng,
  x: number,
  foot: number,
  long: number,
  wide: number,
  pale: number,
): [number, number][] {
  const joints: [number, number][] = [];
  const lean = from(rng, -0.1, 0.1);
  let [y, k] = [foot, 0];
  while (foot - y < long) {
    const part = from(rng, 27, 40);
    const [a, b] = [x + lean * (foot - y), x + lean * (foot - y + part)];
    const body = ctx.createLinearGradient(a - wide / 2, 0, a + wide / 2, 0);
    body.addColorStop(0, `rgba(136, 186, 112, ${pale})`);
    body.addColorStop(0.45, `rgba(82, 148, 96, ${pale})`);
    body.addColorStop(1, `rgba(34, 92, 82, ${pale})`);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(a - wide / 2, y);
    ctx.lineTo(b - wide / 2, y - part + 1.5);
    ctx.lineTo(b + wide / 2, y - part + 1.5);
    ctx.lineTo(a + wide / 2, y);
    ctx.fill();
    ctx.fillStyle = `rgba(24, 50, 46, ${pale})`;
    ctx.fillRect(b - wide / 2 - 1, y - part + 0.4, wide + 2, 1.4);
    y -= part;
    if (k++ > 1) joints.push([b, y]);
  }
  return joints;
}

/** Leaves as they are written: three to five strokes from one place. */
function leaves(ctx: Ctx, rng: Rng, x: number, y: number, side: number, colour: string): void {
  const many = 3 + Math.floor(rng() * 3);
  const [bx, by] = [x + side * from(rng, 10, 24), y + from(rng, -8, 4)];
  brush(
    ctx,
    [
      [x, y],
      [(x + bx) / 2, (y + by) / 2 - 2],
      [bx, by],
    ],
    1,
    "rgba(28, 66, 54, 0.9)",
  );
  for (let k = 0; k < many; k++) {
    const a = PI / 2 - side * (0.25 + (k / many) * 1.35) + from(rng, -0.12, 0.12);
    const long = from(rng, 20, 34);
    const [ex, ey] = [bx + cos(a) * long, by + sin(a) * long * 0.8];
    const [nx, ny] = [-(ey - by) / long, (ex - bx) / long];
    const fat = from(rng, 2.6, 4);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + (ex - bx) * 0.4 + nx * fat, by + (ey - by) * 0.4 + ny * fat, ex, ey);
    ctx.quadraticCurveTo(bx + (ex - bx) * 0.4 - nx * fat, by + (ey - by) * 0.4 - ny * fat, bx, by);
    ctx.fill();
  }
}

function panda(ctx: Ctx, x: number, y: number, s: number): void {
  const blob = (dx: number, dy: number, rx: number, ry: number, colour: string, turn = 0) => {
    ctx.fillStyle = colour;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, rx * s, ry * s, turn, 0, 2 * PI);
    ctx.fill();
    ctx.stroke();
  };
  const [white, black] = ["#f8f2e2", "#2a2430"];
  blob(0, -0.42, 0.5, 0.46, white);
  blob(-0.4, -0.06, 0.24, 0.15, black, 0.3);
  blob(0.4, -0.06, 0.24, 0.15, black, -0.3);
  blob(-0.36, -0.56, 0.13, 0.28, black, 0.7);
  blob(0.34, -0.6, 0.13, 0.28, black, -1);
  for (const side of [-1, 1]) blob(side * 0.29, -1.28, 0.13, 0.12, black);
  blob(0, -1.0, 0.38, 0.32, white);
  for (const side of [-1, 1]) blob(side * 0.15, -1.0, 0.08, 0.1, black, side * 0.5);
  blob(0, -0.86, 0.06, 0.04, black);
  // What it eats.
  leaves(ctx, seededRng(5), x + s * 0.3, y - s * 0.8, 1, "rgba(52, 122, 82, 0.95)");
}

/** 竹林月色: a grove of bamboo by the full moon, stones, a stream, and somebody who sits there and eats. */
function* grove(ctx: Ctx, rng: Rng): Work {
  silk(ctx, ["#b9b184", "#dccf9e", "#c4ad74"], 23);
  yield;
  moon(ctx, 452, 118, 58);
  for (let k = 0; k < 8; k++)
    hill(ctx, rng, from(rng, 0, W), 250, from(rng, 70, 120), from(rng, 50, 90), FAR);
  birds(ctx, rng, 508, 76, 4);
  yield;
  for (let k = 0; k < 15; k++) {
    const x = from(rng, 0, W);
    for (const [jx, jy] of stalk(ctx, rng, x, 300 + from(rng, -10, 20), 340, 4, 0.4))
      if (rng() < 0.5) leaves(ctx, rng, jx, jy, rng() < 0.5 ? -1 : 1, "rgba(92, 146, 116, 0.45)");
    yield;
  }
  ripples(ctx, rng, 316, 372, "rgba(56, 122, 132, 0.6)", 6);
  for (const [x, wide, high] of [
    [40, 80, 74],
    [128, 58, 46],
    [560, 96, 82],
    [660, 70, 60],
    [470, 46, 34],
  ])
    hill(ctx, rng, x, H + 10, wide, high, GREEN);
  yield;
  const near = [26, 70, 98, 150, 196, 236, 300, 392, 430, 500, 548, 592, 674];
  for (const x of near) {
    const foot = H - from(rng, 2, 46);
    const wide = from(rng, 7, 11);
    const joints = stalk(ctx, rng, x, foot, foot + 20, wide, 1);
    for (const [jx, jy] of joints) {
      const colour = rng() < 0.55 ? "rgba(28, 92, 78, 0.95)" : "rgba(70, 140, 84, 0.95)";
      if (rng() < 0.62) leaves(ctx, rng, jx, jy, rng() < 0.5 ? -1 : 1, colour);
    }
    yield;
  }
  panda(ctx, 350, 372, 34);
  panda(ctx, 268, 384, 22);
}

function lily(ctx: Ctx, rng: Rng, x: number, y: number, r: number): void {
  const flat = 0.56;
  const gap = from(rng, 0, 2 * PI);
  ctx.fillStyle = "rgba(24, 60, 62, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 4, r, r * flat, 0, 0, 2 * PI);
  ctx.fill();
  const body = ctx.createRadialGradient(x, y, 1, x, y, r);
  body.addColorStop(0, "#8fc48a");
  body.addColorStop(0.55, "#4f9e7e");
  body.addColorStop(1, "#2c6f72");
  ctx.fillStyle = body;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.ellipse(x, y, r, r * flat, 0, gap + 0.2, gap + 2 * PI - 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(24, 66, 62, 0.55)";
  ctx.lineWidth = 0.9;
  for (let k = 1; k < 11; k++) {
    const a = gap + 0.2 + (k / 11) * (2 * PI - 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + cos(a) * r * 0.86, y + sin(a) * r * 0.86 * flat);
    ctx.stroke();
  }
}

/** A lotus in flower on its stalk (`open` 0–1), or a bud. */
function lotus(ctx: Ctx, x: number, y: number, s: number, open: number): void {
  brush(
    ctx,
    [
      [x, y + s * 1.9],
      [x + 2, y + s],
      [x, y],
    ],
    2,
    "rgba(52, 110, 84, 0.95)",
  );
  const petal = (a: number, long: number, tint: string) => {
    const [ex, ey] = [x + sin(a) * long, y - cos(a) * long];
    const [nx, ny] = [cos(a) * long * 0.32, sin(a) * long * 0.32];
    const body = ctx.createLinearGradient(x, y, ex, ey);
    body.addColorStop(0, "#fdeef0");
    body.addColorStop(1, tint);
    ctx.fillStyle = body;
    ctx.strokeStyle = "rgba(116, 52, 92, 0.7)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + nx, (y + ey) / 2 + ny, ex, ey);
    ctx.quadraticCurveTo((x + ex) / 2 - nx, (y + ey) / 2 - ny, x, y);
    ctx.fill();
    ctx.stroke();
  };
  for (const u of [-1, 1, -0.6, 0.6]) petal(u * 1.45 * open, s, "#dd86b4");
  if (open > 0.5) {
    ctx.fillStyle = "#e9b93e";
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.32, s * 0.24, s * 0.16, 0, 0, 2 * PI);
    ctx.fill();
  }
  for (const u of [-0.75, 0.75, -0.25, 0.25, 0]) petal(u * open, s * (0.86 - 0.1 * Math.abs(u)), "#eba6c8");
}

/** A carp that swims toward `a`. */
function carp(ctx: Ctx, x: number, y: number, s: number, a: number, spots: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.85);
  ctx.rotate(a);
  ctx.fillStyle = "rgba(20, 56, 64, 0.3)";
  ctx.beginPath();
  ctx.ellipse(2, 6, s, s * 0.3, 0, 0, 2 * PI);
  ctx.fill();
  const main = spots ? "#f6ead2" : "#e2682c";
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.fillStyle = spots ? "#f0d8b4" : "#ec9450";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.35, side * s * 0.2);
    ctx.quadraticCurveTo(s * 0.2, side * s * 0.62, -s * 0.12, side * s * 0.56);
    ctx.lineTo(s * 0.05, side * s * 0.18);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-s * 0.7, 0);
  ctx.quadraticCurveTo(-s * 1.1, -s * 0.5, -s * 1.5, -s * 0.42);
  ctx.quadraticCurveTo(-s * 1.2, 0, -s * 1.44, s * 0.46);
  ctx.quadraticCurveTo(-s * 1.05, s * 0.44, -s * 0.7, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.5, -s * 0.8, -s * 0.06);
  ctx.quadraticCurveTo(-s * 0.9, 0, -s * 0.8, s * 0.06);
  ctx.quadraticCurveTo(s * 0.5, s * 0.5, s, 0);
  ctx.fill();
  ctx.stroke();
  if (spots) {
    ctx.fillStyle = "#e2682c";
    for (const [dx, r] of [
      [0.52, 0.17],
      [0.02, 0.2],
      [-0.45, 0.11],
    ]) {
      ctx.beginPath();
      ctx.ellipse(dx * s, 0, r * s * 1.3, r * s, 0, 0, 2 * PI);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#1f1a22";
  for (const side of [-1, 1]) ctx.fillRect(s * 0.72, side * s * 0.13 - 0.8, 1.8, 1.8);
  ctx.restore();
}

/** 荷塘清趣: leaves and flowers of lotus over green water, and carp between them. */
function* pond(ctx: Ctx, rng: Rng): Work {
  silk(ctx, ["#c8c08c", "#b9cba0", "#9dbd9a"], 37);
  yield;
  for (let k = 0; k < 7; k++) hill(ctx, rng, from(rng, 0, W), 92, from(rng, 60, 110), from(rng, 34, 66), FAR);
  yield;
  ripples(ctx, rng, 86, H, "rgba(36, 104, 112, 0.5)", 7);
  yield;
  // They swim round in a ring.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 2 * PI + 0.4;
    const far = k % 2 ? 58 : 82;
    carp(ctx, 344 + cos(a) * far, 226 + sin(a) * far * 0.72, 24 - (k % 3) * 4, a + PI / 2 + 0.2, k % 2 === 0);
  }
  for (const [x, y, r] of [
    [78, 158, 34],
    [146, 128, 22],
    [40, 232, 44],
    [138, 224, 30],
    [214, 164, 26],
    [570, 152, 36],
    [534, 126, 22],
    [648, 236, 44],
    [548, 208, 30],
    [470, 158, 20],
    [90, 318, 52],
    [208, 304, 36],
    [310, 352, 44],
    [30, 390, 40],
    [420, 330, 30],
    [500, 368, 50],
    [600, 316, 46],
    [188, 390, 34],
    [656, 392, 44],
    [400, 402, 28],
  ]) {
    lily(ctx, rng, x, y, r);
    yield;
  }
  for (const [x, y, s, open] of [
    [112, 122, 25, 1],
    [180, 250, 30, 1],
    [58, 280, 21, 0.35],
    [576, 104, 24, 1],
    [624, 262, 32, 1],
    [520, 262, 20, 0.35],
    [262, 320, 27, 1],
    [452, 306, 28, 1],
    [364, 358, 19, 0.35],
    [560, 372, 26, 1],
    [140, 360, 24, 1],
  ]) {
    lotus(ctx, x, y, s, open);
    yield;
  }
  // Two dragonflies.
  for (const [x, y] of [
    [300, 120],
    [420, 96],
  ]) {
    ctx.fillStyle = "rgba(240, 250, 250, 0.8)";
    for (const [dx, a] of [
      [2, 0.5],
      [-2, -0.5],
      [2, 0.1],
      [-2, -0.1],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * 4, y - 1, 9, 2.4, a, 0, 2 * PI);
      ctx.fill();
    }
    brush(
      ctx,
      [
        [x, y - 5],
        [x + 1, y + 4],
        [x + 4, y + 15],
      ],
      2.6,
      "rgba(34, 92, 140, 0.95)",
    );
  }
}

const PAINTERS: readonly (readonly [string, (ctx: Ctx, rng: Rng) => Work])[] = [
  ["千里江山", hills],
  ["竹林月色", grove],
  ["荷塘清趣", pond],
];
export const PICTURES = PAINTERS.length;

/** Those that are done, and those somebody is still at. */
const painted = new Map<number, Picture>();
const easels = new Map<number, { canvas: HTMLCanvasElement; ctx: Ctx; work: Work }>();

function begin(which: number) {
  const [, paint] = PAINTERS[which];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(INK.wide * INK.cell * ACROSS);
  canvas.height = Math.round(INK.deep * INK.cell * UP);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(canvas.width / W, canvas.height / H);
  const easel = { canvas, ctx, work: paint(ctx, seededRng(4242 + which * 97)) };
  easels.set(which, easel);
  return easel;
}

/**
 * Picture number `which`. It takes a while to paint: with `most` milliseconds at a time it is null until all of
 * it is there.
 */
export function inkPicture(which: number): Picture;
export function inkPicture(which: number, most: number): Picture | null;
export function inkPicture(which: number, most = Infinity): Picture | null {
  const done = painted.get(which);
  if (done) return done;
  const { canvas, ctx, work } = easels.get(which) ?? begin(which);
  const until = performance.now() + most;
  while (!work.next().done) {
    if (most === Infinity) continue;
    // (A browser puts strokes off until somebody looks.)
    ctx.getImageData(0, 0, 1, 1);
    if (performance.now() > until) return null;
  }
  easels.delete(which);
  const [name] = PAINTERS[which];
  sign(ctx, name, W - 34, 26);
  const little = document.createElement("canvas");
  little.width = INK.wide;
  little.height = INK.deep;
  const l = little.getContext("2d")!;
  l.drawImage(canvas, 0, 0, INK.wide, INK.deep);
  const picture = { name, canvas, small: l.getImageData(0, 0, INK.wide, INK.deep).data };
  painted.set(which, picture);
  return picture;
}
