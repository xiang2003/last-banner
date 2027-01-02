import * as THREE from "three";
import { SAND } from "../../content/sand";
import type { StageId } from "../../content/stages";
import { seededRng } from "../../util/rng";
import { ball, box, cone, GOLD, painted, PAPER, put, rod, type Parts } from "../camp/solids";
import { crisp, merged, own } from "../den/kit";

/** Pixels of the sand per metre. */
const GRAIN = 16;
/** The desk the table stands on lies so far beneath the sand (m), and the rim rises so far above it. */
const DESK = -0.9;
const RIM = 0.42;
const WIDE = 1;
const LACQUER = 0x6a2c22;
const DARK_LACQUER = 0x4a1c18;
const BRASS = 0xc89a40;
const INK = 0x15141c;

/** The sand of every land: four grains, from the one there is most of. */
const SANDS: Readonly<Record<StageId, readonly [string, string, string, string]>> = {
  graveyard: ["#8f8a74", "#857f6a", "#9a947d", "#767059"],
  abyss: ["#95533b", "#874732", "#a36046", "#743a28"],
  swamp: ["#808858", "#757d4f", "#8c9463", "#676f44"],
  heaven: ["#dccb9b", "#d2c08e", "#e8dab0", "#c2ae7c"],
  citadel: ["#a08e7c", "#948271", "#ac9a88", "#837160"],
  forest: ["#ab8f56", "#9f8349", "#b89c62", "#8c733d"],
  frost: ["#c4d2db", "#b7c7d2", "#d3dfe6", "#a5b7c5"],
};

/** The sand with its squares: raked in waves, as somebody leaves it who has time to think. */
export function paintSand(land: StageId): THREE.CanvasTexture {
  const size = SAND.half * 2 * GRAIN;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rng = seededRng(land.length * 977 + 5);
  const [common, darker, lighter, line] = SANDS[land];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const wave = Math.sin(y * 0.62 + Math.sin(x * 0.045) * 2.6 + Math.sin(x * 0.013 + 2) * 4);
      const roll = rng();
      ctx.fillStyle =
        wave > 0.72 ? (roll < 0.8 ? lighter : common) : wave < -0.8 ? darker : roll < 0.08 ? darker : common;
      ctx.fillRect(x, y, 1, 1);
    }
  // The squares: thin lines, and a dot where they cross.
  const { cols, rows, cell } = SAND;
  const step = cell * GRAIN;
  const [left, top] = [size / 2 - (cols / 2) * step, size / 2 - (rows / 2) * step];
  ctx.fillStyle = line;
  for (let c = 0; c <= cols; c++)
    ctx.fillRect(Math.round(left + c * step), Math.round(top), 1, Math.round(rows * step));
  for (let r = 0; r <= rows; r++)
    ctx.fillRect(Math.round(left), Math.round(top + r * step), Math.round(cols * step), 1);
  for (let c = 0; c <= cols; c++)
    for (let r = 0; r <= rows; r++)
      ctx.fillRect(Math.round(left + c * step) - 1, Math.round(top + r * step) - 1, 3, 3);
  return crisp(canvas);
}

/** The boards of the desk. */
export function paintDesk(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const board = 32;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / board);
      const grain =
        Math.sin(x * 0.05 + row * 9 + Math.sin(y * 0.9 + row) * 1.4) * Math.sin(y * 1.7 + row * 3);
      const shade = 34 + own(row) * 9 + grain * 4 - (y % board === 0 ? 14 : 0);
      ctx.fillStyle = `rgb(${Math.round(shade * 1.25)},${Math.round(shade * 0.74)},${Math.round(shade * 0.58)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  const texture = crisp(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The wooden tray: four walls of red lacquer with a line of brass, and brass on every corner. */
function tray(): Parts {
  const parts: Parts = [];
  const mid = SAND.half + WIDE / 2;
  const long = (SAND.half + WIDE) * 2;
  const high = RIM - DESK;
  const y = DESK + high / 2;
  for (const side of [-1, 1]) {
    parts.push(
      box(long, high, WIDE, 0, y, side * mid, LACQUER),
      box(WIDE, high, long - WIDE * 2, side * mid, y, 0, LACQUER),
      box(long - 2.6, 0.05, 0.16, 0, RIM + 0.01, side * mid, BRASS),
      box(0.16, 0.05, long - 2.6, side * mid, RIM + 0.01, 0, BRASS),
      // (The inner edge lies in its own shadow.)
      box(long - WIDE * 2, 0.5, 0.06, 0, RIM - 0.28, side * (SAND.half + 0.03), DARK_LACQUER),
      box(0.06, 0.5, long - WIDE * 2, side * (SAND.half + 0.03), RIM - 0.28, 0, DARK_LACQUER),
    );
    for (const other of [-1, 1]) {
      parts.push(
        box(1.5, 0.14, 1.5, side * mid, RIM + 0.04, other * mid, BRASS),
        ball(0.24, side * mid, RIM + 0.2, other * mid, GOLD),
      );
      for (const dx of [-0.5, 0.5])
        parts.push(ball(0.09, side * mid + dx, RIM + 0.12, other * mid + 0.5 * other, 0x8a6424, 0));
    }
  }
  return parts;
}

/** Where the candles burn (the tip of the wick), and how large. */
export const CANDLES = [
  { x: -13.4, y: 4.3, z: -4.6, size: 1.5 },
  { x: 13.8, y: 2.5, z: -6.2, size: 1.25 },
] as const;

/** A candle on its plate, and what has run down it. */
function candle(x: number, z: number, top: number): Parts {
  const WAX = 0xf0e2c0;
  const parts: Parts = [
    rod(2, 0.22, 0, DESK, 0, BRASS, 18),
    rod(1.72, 0.1, 0, DESK + 0.2, 0, 0x8a6424, 18),
    rod(0.95, top - 0.35 - DESK, 0, DESK + 0.2, 0, WAX, 12),
    rod(0.08, 0.4, 0, top - 0.3, 0, INK, 5),
    painted(
      new THREE.TorusGeometry(0.34, 0.1, 5, 10).rotateX(Math.PI / 2).translate(2.1, DESK + 0.25, 0),
      BRASS,
    ),
  ];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + own(k) * 0.5;
    const long = 0.5 + own(k, 1) * 1.5;
    parts.push(
      rod(0.17, long, Math.cos(a) * 0.86, top - 0.25 - long, Math.sin(a) * 0.86, 0xe2d0a6, 5),
      ball(0.2, Math.cos(a) * 0.9, top - 0.25 - long, Math.sin(a) * 0.9, 0xf8eed4, 0),
    );
  }
  return put(parts, x, z);
}

/** The inkstone with its ink, and the brush on its rest. */
function writing(): Parts {
  const stone: Parts = [
    box(3.6, 0.5, 5, 0, DESK + 0.25, 0, 0x34343e),
    box(3, 0.06, 3, 0, DESK + 0.52, 0.7, 0x26262e),
    box(2.6, 0.07, 1.1, 0, DESK + 0.53, -1.6, INK),
    box(1.6, 0.03, 0.3, -0.3, DESK + 0.58, -1.8, 0x4a4a6a),
    box(0.8, 0.9, 0.5, 0.7, DESK + 0.9, 0.9, 0x1c1a22),
    box(0.82, 0.3, 0.52, 0.7, DESK + 1.15, 0.9, BRASS),
  ];
  const brush: Parts = [
    painted(new THREE.CylinderGeometry(0.2, 0.2, 5.4, 7).rotateX(Math.PI / 2).translate(0, 0, 0.4), 0xc8a050),
    painted(
      new THREE.CylinderGeometry(0.24, 0.24, 0.5, 7).rotateX(Math.PI / 2).translate(0, 0, -2.3),
      LACQUER,
    ),
    painted(new THREE.ConeGeometry(0.27, 1.5, 7).rotateX(-Math.PI / 2).translate(0, 0, -3.2), PAPER),
    painted(new THREE.ConeGeometry(0.16, 0.7, 6).rotateX(-Math.PI / 2).translate(0, 0, -3.66), INK),
  ];
  for (const part of brush) part.translate(0, DESK + 0.62, 0);
  return [...put(stone, 13.7, 1.3, -0.12), ...put(brush, 17, 1.6, 0.34)];
}

/** A map half unrolled, with a river, hills and a way through them. */
function map(): Parts {
  const parts: Parts = [box(4.6, 0.05, 6.4, 0, DESK + 0.04, 0, PAPER)];
  for (const side of [-1, 1]) {
    parts.push(
      painted(
        new THREE.CylinderGeometry(0.42, 0.42, 5, 9)
          .rotateZ(Math.PI / 2)
          .translate(0, DESK + 0.42, side * 3.3),
        0xd8c492,
      ),
      painted(
        new THREE.CylinderGeometry(0.2, 0.2, 6, 7).rotateZ(Math.PI / 2).translate(0, DESK + 0.42, side * 3.3),
        LACQUER,
      ),
    );
  }
  for (let k = 0; k < 9; k++)
    parts.push(box(0.5, 0.02, 0.34, -1.6 + k * 0.42, DESK + 0.08, Math.sin(k * 0.8) * 0.9, 0x5a86a8));
  for (let k = 0; k < 8; k++) {
    const x = -1.7 + own(k) * 3.4;
    const z = (k % 2 ? 1 : -1) * (1.3 + own(k, 2) * 1);
    parts.push(
      box(0.5, 0.02, 0.12, x, DESK + 0.08, z, 0x8a6a42),
      box(0.24, 0.02, 0.24, x, DESK + 0.08, z - 0.14, 0x8a6a42),
    );
  }
  for (let k = 0; k < 7; k++)
    parts.push(box(0.2, 0.03, 0.1, -1.5 + k * 0.45, DESK + 0.09, 1.9 - k * 0.55, 0xb03028));
  return put(parts, -13.9, 2.7, 0.18);
}

const china = (r: number, h: number, y: number, color: number, top = r) =>
  painted(new THREE.CylinderGeometry(top, r, h, 14).translate(0, y + h / 2, 0), color);

/** A cup of tea that has been forgotten. */
function cup(): Parts {
  const parts: Parts = [
    china(2.1, 0.14, DESK, 0xd8dde8, 2.3),
    china(0.8, 0.2, DESK + 0.14, 0xb8c0d4),
    china(0.95, 1.1, DESK + 0.3, 0xeef2f8, 1.55),
    china(1.42, 0.06, DESK + 1.36, 0x8a6a2a),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    parts.push(ball(0.17, Math.cos(a) * 1.36, DESK + 0.95, Math.sin(a) * 1.36, 0x3a5aa8, 0));
  }
  return put(parts, -13.2, 9.2);
}

function die(x: number, z: number, yaw: number, pips: readonly (readonly [number, number])[]): Parts {
  const parts: Parts = [box(1.3, 1.3, 1.3, 0, DESK + 0.65, 0, 0xf4ead2)];
  for (const [dx, dz] of pips) {
    parts.push(rod(0.15, 0.03, dx * 0.38, DESK + 1.3, dz * 0.38, 0xa82820, 7));
    parts.push(box(0.2, 0.2, 0.03, dx * 0.36, DESK + 0.65 + dz * 0.36, 0.66, INK));
  }
  return put(parts, x, z, yaw);
}

/** Two dice: which side one marches on was once decided like that. */
function dice(): Parts {
  return [
    ...die(13, 7.6, 0.4, [[0, 0]]),
    ...die(15, 8.9, -0.5, [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ]),
  ];
}

/** Books behind the table, the seal, and a few coins before it (an upright phone shows them). */
function rest(): Parts {
  const book = (w: number, h: number, d: number, color: number, y: number, turn: number): Parts =>
    [
      box(w, h, d, 0, DESK + y + h / 2, 0, PAPER),
      box(w + 0.1, 0.08, d + 0.1, 0, DESK + y + h, 0, color),
      box(w + 0.1, 0.08, d + 0.1, 0, DESK + y + 0.02, 0, color),
      box(0.12, h, d + 0.1, -w / 2, DESK + y + h / 2, 0, color),
    ].map((part) => part.rotateY(turn));
  const seal: Parts = [
    box(1.5, 1.1, 1.5, 0, DESK + 0.55, 0, 0xa82c28),
    box(0.9, 0.5, 0.5, 0, DESK + 1.35, 0, 0x7a9a68),
    ball(0.42, 0.35, DESK + 1.7, 0, 0x7a9a68),
  ];
  const coins: Parts = [0, 1, 2, 3, 4].map((k) =>
    rod(0.5, 0.12, (k % 3) * 0.9 - 0.8, DESK + (k > 2 ? 0.12 : 0), k > 2 ? 0.2 : 0, k % 2 ? GOLD : BRASS, 10),
  );
  return [
    ...put(
      [...book(4.6, 0.6, 3.2, 0x2f4a6a, 0, 0), ...book(4, 0.5, 2.8, 0x7a2c30, 0.68, 0.22)],
      -4.6,
      -13.4,
      0.1,
    ),
    ...put(seal, 4.6, -12.6, 0.3),
    ...put(coins, 3.4, 12.7),
  ];
}

/** Everything that stands on the desk and never moves. */
export const deskSet = (): THREE.BufferGeometry =>
  merged([
    ...tray(),
    ...CANDLES.flatMap(({ x, y, z }) => candle(x, z, y)),
    ...writing(),
    ...map(),
    ...cup(),
    ...dice(),
    ...rest(),
  ]);

/** Little models of each land, one or the other on every corner of the sand. */
const MODELS: Readonly<Record<StageId, (k: number) => Parts>> = {
  graveyard: (k) =>
    k % 2
      ? [box(0.5, 0.7, 0.14, 0, 0.35, 0, 0x8a8c92), box(0.34, 0.14, 0.15, 0, 0.74, 0, 0x8a8c92)]
      : [rod(0.1, 0.9, 0, 0, 0, 0x4a4038, 5), box(0.5, 0.07, 0.07, 0.1, 0.7, 0, 0x4a4038)],
  abyss: () => [cone(0.3, 1.1, 0, 0, 0, 0x2a2028, 4), cone(0.14, 0.5, 0.3, 0, 0.1, 0xe86a28, 4)],
  swamp: (k) => [
    rod(0.1, 0.7, 0, 0, 0, 0x4a4430, 5),
    ball(0.42, 0, 0.95, 0, k % 2 ? 0x4a6a34 : 0x5a7a3a, 0),
    ball(0.24, 0.3, 0.7, 0.1, 0x3e5a2e, 0),
  ],
  heaven: (k) => [
    rod(0.3, 0.14, 0, 0, 0, 0xf0ead8, 8),
    rod(0.2, k % 2 ? 1.1 : 0.55, 0, 0.14, 0, 0xfaf6ea, 8),
    ...(k % 2 ? [rod(0.32, 0.14, 0, 1.2, 0, GOLD, 8)] : []),
  ],
  citadel: (k) => [
    box(0.8, 0.7, 0.4, 0, 0.35, 0, 0x6a625a),
    ...[-0.3, 0, 0.3].map((x) => box(0.16, 0.2, 0.4, x, 0.8, 0, k % 2 ? 0x7a7068 : 0x6a625a)),
  ],
  forest: (k) => [
    rod(0.09, 0.4, 0, 0, 0, 0x5a4028, 5),
    cone(0.46, 0.7, 0, 0.3, 0, k % 2 ? 0x3f6e3a : 0x4e7f40, 7),
    cone(0.32, 0.6, 0, 0.72, 0, k % 2 ? 0x4e7f40 : 0x5e9048, 7),
  ],
  frost: (k) => [
    cone(0.24, 1, 0, 0, 0, 0x9fd4ec, 5),
    cone(0.16, 0.6, 0.28, 0, 0.1, k % 2 ? 0xd8f2fc : 0x7cb8d8, 5),
  ],
};

/** …where nobody fights: in the four corners. */
export function landModels(land: StageId): THREE.BufferGeometry {
  const parts: Parts = [];
  const edge = SAND.half - 0.5;
  for (const [n, [sx, sz]] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].entries())
    for (let k = 0; k < 6; k++) {
      // (Along both sides of the corner, one behind the other.)
      const along = [0, 0.95, 1.9][k % 3] + own(n * 7 + k) * 0.3;
      const [x, z] = k < 3 ? [edge - along, edge] : [edge - 0.1, edge - 0.95 - along * 0.9];
      const model = MODELS[land](n + k).map((part) => part.scale(0.9, 0.9, 0.9));
      parts.push(...put(model, sx * x, sz * z, own(n * 5 + k, 3) * 1.2 - 0.6));
    }
  return merged(parts);
}
