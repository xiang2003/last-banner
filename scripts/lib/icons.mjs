// The game's own icon, for a phone's home screen: a torn banner before a setting sun, and the spears of
// ten thousand below. Drawn dot by dot on 32 × 32 and written as PNG without any library.
import { deflateSync } from "node:zlib";

export const SIZE = 32;
const NIGHT = [0x17, 0x0e, 0x18];

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/** The icon's dots, from the top left on, three bytes each. */
export function drawIcon() {
  const dots = Array.from({ length: SIZE * SIZE }, () => NIGHT);
  const set = (x, y, hex) => {
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) dots[y * SIZE + x] = rgb(hex);
  };
  const rect = (x, y, w, h, hex) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, hex);
  };
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x - 17.5, y - 17);
      if (d < 15) set(x, y, 0x3a141c);
      if (d < 12.4) set(x, y, 0x7a2420);
      if (d < 9.8) set(x, y, 0xd8562c);
      if (d < 7.2) set(x, y, 0xf8a648);
    }
  // The crowd: heads and spears against the light.
  for (let x = 0; x < SIZE; x++) {
    const high = [3, 4, 3, 5, 4, 3, 4, 5][(x * 5) % 8];
    rect(x, SIZE - high, 1, high, 0x0c070c);
  }
  for (const [x, y] of [
    [3, 21],
    [15, 23],
    [20, 20],
    [25, 22],
    [29, 20],
  ]) {
    rect(x, y, 1, SIZE - y, 0x0c070c);
    set(x, y - 1, 0xe8dcc0);
  }
  // The pole, its tip and the torn cloth.
  rect(8, 4, 2, 28, 0x5a3418);
  rect(8, 4, 1, 28, 0xa06a34);
  rect(7, 2, 4, 2, 0xf4c848);
  rect(8, 1, 2, 1, 0xffeaa0);
  const ends = [27, 28, 27, 28, 26, 27, 28, 26, 27, 25, 26, 23, 24, 20, 17, 13];
  ends.forEach((end, k) => {
    const y = 5 + k;
    for (let x = 10; x < end; x++) set(x, y, (x + (k >> 1)) % 7 < 2 ? 0x9c1f28 : 0xc4302f);
    set(end - 1, y, 0x6e141e);
  });
  rect(10, 5, 17, 1, 0xf0c050);
  // A crown on it.
  for (const [x, y, w, h] of [
    [14, 13, 9, 3],
    [14, 10, 1, 3],
    [18, 9, 1, 4],
    [22, 10, 1, 3],
    [16, 12, 1, 1],
    [20, 12, 1, 1],
  ])
    rect(x, y, w, h, 0xffd85a);
  rect(14, 15, 9, 1, 0xc88820);
  return dots;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name, "latin1"), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = CRC[(crc ^ byte) & 255] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

/** The icon as a PNG `size` dots wide: every dot of it `scale` wide, in the middle, night around it. */
export function iconPng(size, scale) {
  const dots = drawIcon();
  const edge = Math.floor((size - SIZE * scale) / 2);
  const rows = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = Math.floor((x - edge) / scale);
      const v = Math.floor((y - edge) / scale);
      const inside = u >= 0 && v >= 0 && u < SIZE && v < SIZE;
      const [r, g, b] = inside ? dots[v * SIZE + u] : NIGHT;
      rows.set([r, g, b], y * (1 + size * 3) + 1 + x * 3);
    }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Every icon the page and its manifest name: its file, how wide it is, how wide a dot. */
export const ICONS = [
  { file: "icon-192.png", size: 192, scale: 6 },
  { file: "icon-512.png", size: 512, scale: 16 },
  // (A phone may cut a circle out of this one.)
  { file: "maskable-512.png", size: 512, scale: 11 },
  { file: "apple-touch-icon.png", size: 180, scale: 5 },
];
