import { PACHINKO, POCKETS, REELS, WHEELS } from "../../content/pachinko";
import { drawPixelArt } from "../markers";
import { own } from "./kit";

/** So many of the painting's dots to a metre of the board: about as many as the picture has. */
const DOTS = 50;
const WIDE = PACHINKO.wide * 2 * DOTS;
const HIGH = PACHINKO.high * DOTS;

const RAYS = [0x2e2a78, 0x3d3c9c];
const DEEP = [0x1f1c56, 0x29276e];
const GILT = 0xd8a848;
const LACQUER = 0x8a2030;
const SKIN = 0xb8362e;
const SKIN_DARK = 0x84202a;
const SKIN_LIGHT = 0xd8563e;
const BEARD = 0xf08a28;
const BEARD_DARK = 0xc05a1c;
const HORN = 0xe8d8b0;
const HORN_DARK = 0xb09a70;
const STONE = [0x6c6484, 0x5a5272];
const MORTAR = 0x3a3450;

/** The middle of his face. */
const FACE = { x: 0, y: 1.88, wide: 0.5, high: 0.5 };
/** One of his horns, from its root to its tip, and how thick it is at either. */
const HORN_WAY = { from: [0.44, 2.2], by: [1.02, 2.56], to: [0.74, 3.16], thick: [0.12, 0.02] } as const;

/** How far along a horn (0–1) the point (x, y) is, and how far beside it, in its own thickness. */
function onHorn(x: number, y: number): { along: number; beside: number } | null {
  const { from, by, to, thick } = HORN_WAY;
  let best: { along: number; beside: number } | null = null;
  for (let k = 0; k <= 20; k++) {
    const u = k / 20;
    const px = (1 - u) ** 2 * from[0] + 2 * u * (1 - u) * by[0] + u * u * to[0];
    const py = (1 - u) ** 2 * from[1] + 2 * u * (1 - u) * by[1] + u * u * to[1];
    const beside = Math.hypot(x - px, y - py) / (thick[0] + (thick[1] - thick[0]) * u);
    if (beside < 1 && (!best || beside < best.beside)) best = { along: u, beside };
  }
  return best;
}

/** His face, flames for a beard; null: beside it. */
function face(x: number, y: number, dot: boolean): number | null {
  const off = Math.abs(x);
  const horn = onHorn(off, y);
  if (horn) return horn.beside > 0.62 || Math.floor(horn.along * 9) % 2 === 0 ? HORN_DARK : HORN;
  const [dx, dy] = [x - FACE.x, y - FACE.y];
  const r = Math.hypot(dx / FACE.wide, dy / FACE.high);
  const turn = Math.atan2(dx, -dy);
  // The beard: tongues of fire round the lower half.
  const tongue = 1.14 + 0.2 * Math.abs((((turn / Math.PI) * 9 + 40.5) % 2) - 1);
  if (r > 1 && r < tongue && dy < 0.12) return r > tongue - 0.09 ? BEARD_DARK : BEARD;
  if (r > 1) return null;
  // The mouth, wide open, with four teeth.
  const mouth = Math.hypot(x / 0.24, (y - 1.58) / 0.17);
  if (mouth < 1) {
    const fang = Math.abs(off - 0.15) < 0.035 + (y - 1.62) * 0.3 && y > 1.6;
    return fang ? 0xf4ecd8 : mouth < 0.72 ? 0x1a0610 : 0x4a0e1c;
  }
  if (mouth < 1.22) return SKIN_DARK;
  // Eyes that glow, under brows that slope.
  const eye = Math.hypot((off - 0.24) / 0.11, (y - 1.96) / 0.055);
  if (eye < 1) return Math.abs(off - 0.24) < 0.022 ? 0x20080c : 0xffd840;
  if (off > 0.07 && off < 0.4 && Math.abs(y - (2 + off * 0.32)) < 0.028) return 0x3a0e14;
  // The nose, and folds beside it.
  if (off < 0.07 && y > 1.78 && y < 1.92) return off < 0.03 ? SKIN_LIGHT : SKIN_DARK;
  if (Math.abs(off - 0.3) < 0.02 && y > 1.6 && y < 1.84) return SKIN_DARK;
  if (r > 0.9) return SKIN_DARK;
  return r > 0.72 && dot ? SKIN_DARK : dy > 0.24 && off < 0.1 ? SKIN_LIGHT : SKIN;
}

/** The wall at the foot of the board, with the gate in the middle of it. */
function wall(x: number, y: number): number | null {
  const off = Math.abs(x);
  if (off < 0.44) return y < 0.42 ? 0x120810 : null;
  const top = off < 0.62 ? 0.56 : 0.24;
  const tooth = Math.floor((off + 0.02) / 0.1) % 2 === 0 ? 0.07 : 0;
  if (y > top + tooth) return null;
  const row = Math.floor(y / 0.1);
  const seam = y % 0.1 < 0.02 || (off + (row % 2) * 0.09) % 0.18 < 0.02;
  return seam ? MORTAR : STONE[(row + Math.floor(off / 0.18)) % 2];
}

/** Round the wheels and the cups: rings of colour that lead the eye to them. */
function targets(x: number, y: number): number | null {
  for (const w of WHEELS) {
    const r = Math.hypot(x - w.x, y - w.y);
    if (r < w.r + 0.14) return r > w.r + 0.1 ? GILT : 0x6a2a70;
  }
  for (const p of POCKETS) {
    if (p.kind !== "cup") continue;
    const r = Math.hypot(x - p.x, y - p.y + 0.06);
    const size = p.pays > 2 ? 0.25 : 0.2;
    if (r < size) return r > size - 0.04 ? GILT : p.pays > 2 ? 0x7a2440 : 0x1f5c50;
  }
  return null;
}

/** The sky behind it all: rays from his face, and stars. */
function sky(x: number, y: number, i: number, j: number): number {
  const turn = Math.atan2(x - FACE.x, y - FACE.y) / Math.PI;
  const ray = Math.floor((turn + 1) * 13) % 2;
  if (own(i * 7 + j * 131, 3) > 0.994) return 0x6a6ad0;
  // (From light to dark in two steps, dot by dot between them.)
  const r = Math.hypot(x, y - FACE.y);
  const dark = r > 1.75 || (r > 1.45 && (i + j) % 2 === 0);
  return (dark ? DEEP : RAYS)[ray];
}

function colorAt(i: number, j: number): number {
  const x = (i + 0.5) / DOTS - PACHINKO.wide;
  const y = PACHINKO.high - (j + 0.5) / DOTS;
  // The corners above are round.
  const round = 0.42;
  const cx = Math.max(0, Math.abs(x) - (PACHINKO.wide - round));
  const cy = Math.max(0, y - (PACHINKO.high - round));
  const rim = cx > 0 && cy > 0 ? Math.hypot(cx, cy) : Math.max(cx, cy);
  if (rim > round - 0.01) return LACQUER;
  if (rim > round - 0.05) return GILT;
  return (
    wall(x, y) ??
    face(x, y, (i + j) % 2 === 0) ??
    targets(x, y) ??
    // The groove the balls come up in.
    (x < -1.36 && y > 0.6 && y < 3.7 ? (x < -1.42 ? 0x15123c : 0x1f1c56) : null) ??
    sky(x, y, i, j)
  );
}

/** What is painted on the board. */
export function paintBoard(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(WIDE, HIGH);
  const put = (i: number, j: number, color: number) => {
    const o = (j * WIDE + i) * 4;
    image.data[o] = color >> 16;
    image.data[o + 1] = (color >> 8) & 0xff;
    image.data[o + 2] = color & 0xff;
    image.data[o + 3] = 255;
  };
  for (let j = 0; j < HIGH; j++) for (let i = 0; i < WIDE; i++) put(i, j, colorAt(i, j));
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** So many dots high and wide is one place on a reel, each drawn so many times larger (it is seen smaller, and on the move). */
const REEL_CELL = 14;
const FINER = 4;

/** A strip with all there is on a reel, one under the other. */
export function paintReel(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = REEL_CELL * FINER;
  canvas.height = REEL_CELL * FINER * REELS.length;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.scale(FINER, FINER);
  REELS.forEach(({ art }, k) => {
    ctx.fillStyle = k % 2 ? "#fbf3dc" : "#f1e4c0";
    ctx.fillRect(0, k * REEL_CELL, REEL_CELL, REEL_CELL);
    const icon = drawPixelArt(art);
    ctx.drawImage(icon, (REEL_CELL - icon.width) / 2, (k + 0.5) * REEL_CELL - icon.height / 2);
  });
  return canvas;
}
