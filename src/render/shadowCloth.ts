/**
 * What is cut out of leather and pinned to the cloth behind 皮影戲: peaks, a moon and clouds far off; near by a
 * pagoda, a gate, a bridge and pines, with holes for the light. Drawn dot by dot into a strip that goes on
 * from its right edge to its left. Also the heads of those who watch. Plain bytes, no canvas.
 */
export const CLOTH = { wide: 512, high: 144, metres: 32 } as const;
/** Where the bytes of a dot say what: how dark it is far off and near by, and how much light comes through. */
const FAR = 0;
const NEAR = 1;
const LIGHT = 2;

class Strip {
  readonly data: Uint8Array;

  constructor(
    readonly wide: number,
    readonly high: number,
  ) {
    this.data = new Uint8Array(wide * high * 4);
  }

  dot(x: number, y: number, layer: number, value: number): void {
    const row = Math.round(y);
    if (row < 0 || row >= this.high) return;
    const column = ((Math.round(x) % this.wide) + this.wide) % this.wide;
    this.data[(row * this.wide + column) * 4 + layer] = value;
  }

  rect(x0: number, y0: number, w: number, h: number, layer: number, value: number): void {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.dot(x0 + x, y0 + y, layer, value);
  }

  oval(cx: number, cy: number, rx: number, ry: number, layer: number, value: number): void {
    for (let y = -Math.ceil(ry); y <= ry; y++)
      for (let x = -Math.ceil(rx); x <= rx; x++)
        if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) this.dot(cx + x, cy + y, layer, value);
  }
}

const PEAK = 105;
const MIST = 70;
const CUT = 235;

/** Steep green hills as on a scroll, one behind the other. */
function peaks(strip: Strip): void {
  const hills = [
    [30, 66, 20],
    [74, 48, 26],
    [130, 82, 17],
    [160, 58, 24],
    [228, 44, 34],
    [292, 74, 19],
    [330, 52, 28],
    [404, 40, 36],
    [470, 78, 18],
    [500, 54, 22],
  ];
  for (let x = 0; x < CLOTH.wide; x++) {
    let top = 22;
    for (const [at, high, wide] of hills) {
      const off = Math.abs(((x - at + CLOTH.wide * 1.5) % CLOTH.wide) - CLOTH.wide / 2) / wide;
      top = Math.max(top, high * Math.exp(-(off ** 2.6)) + 3 * Math.sin(x * 0.7) * Math.exp(-off));
    }
    for (let y = 0; y < top; y++) strip.dot(x, y, FAR, y > top - 9 ? PEAK : MIST + (PEAK - MIST) * (y / top));
  }
}

/** A cloud as it is embroidered: curls on a flat foot. */
function cloud(strip: Strip, x: number, y: number, s: number): void {
  for (const [dx, dy, r] of [
    [-1.5, 0, 0.8],
    [0, 0.5, 1.15],
    [1.5, 0.1, 0.9],
  ]) {
    strip.oval(x + dx * s, y + dy * s, r * s, r * s, FAR, PEAK);
    strip.oval(x + (dx + 0.12) * s, y + (dy - 0.08) * s, r * s * 0.62, r * s * 0.62, FAR, 0);
    strip.oval(x + (dx + 0.25) * s, y + (dy - 0.15) * s, r * s * 0.3, r * s * 0.3, FAR, PEAK);
  }
  strip.rect(x - 2.6 * s, y - 1.05 * s, 5.6 * s, 2, FAR, PEAK);
}

/** A roof with its corners turned up, `w` wide at its eaves, its foot at y. */
function roof(strip: Strip, x: number, y: number, w: number, h: number): void {
  for (let k = 0; k < h; k++) {
    const half = (w / 2) * (1 - k / h) ** 1.5 + w * 0.12;
    strip.rect(x - half, y + k, half * 2, 1, NEAR, CUT);
  }
  for (const side of [-1, 1])
    for (let k = 0; k < 4; k++) strip.rect(x + side * (w * 0.62 + k) - 1, y + k, 2, 2, NEAR, CUT);
}

function pagoda(strip: Strip, x: number, floors: number): void {
  let y = 6;
  strip.rect(x - 24, 4, 48, 4, NEAR, CUT);
  for (let k = 0; k < floors; k++) {
    const w = 32 - k * 5;
    strip.rect(x - w / 2, y, w, 12, NEAR, CUT);
    for (let n = -1; n <= 1; n++) strip.rect(x + n * w * 0.3 - 2, y + 3, 4, 6, NEAR, 40);
    y += 12;
    roof(strip, x, y, w + 12, 6);
    y += 5;
  }
  strip.rect(x - 1, y, 2, 12, NEAR, CUT);
  strip.oval(x, y + 4, 3, 2, NEAR, CUT);
}

/** A gate of honour over the road. */
function arch(strip: Strip, x: number): void {
  for (const [dx, h] of [
    [-24, 34],
    [-10, 46],
    [8, 46],
    [22, 34],
  ])
    strip.rect(x + dx, 4, 3, h, NEAR, CUT);
  strip.rect(x - 10, 38, 21, 3, NEAR, CUT);
  strip.rect(x - 7, 42, 15, 7, NEAR, CUT);
  strip.rect(x - 4, 44, 9, 3, NEAR, 40);
  strip.rect(x - 24, 28, 14, 3, NEAR, CUT);
  strip.rect(x + 11, 28, 14, 3, NEAR, CUT);
  roof(strip, x + 0.5, 50, 30, 7);
  roof(strip, x - 17, 37, 18, 5);
  roof(strip, x + 18, 37, 18, 5);
}

function pine(strip: Strip, x: number, h: number, lean: number): void {
  for (let y = 3; y < h; y++)
    strip.rect(x + lean * Math.sin((y / h) * 3) - 1.5, y, y < h * 0.4 ? 4 : 3, 1, NEAR, CUT);
  for (const [dx, up, r] of [
    [-13, 0.62, 13],
    [12, 0.74, 14],
    [-8, 0.9, 12],
    [3, 1.04, 11],
  ]) {
    const cx = x + dx + lean * Math.sin(up * 3);
    strip.oval(cx, h * up, r, 4.4, NEAR, CUT);
    for (let k = -2; k <= 2; k++) strip.rect(cx + k * r * 0.34, h * up - 1, 2, 2, NEAR, 40);
  }
}

/** A bridge like a bow, and its rails. */
function bridge(strip: Strip, x: number, w: number): void {
  for (let k = -w / 2; k <= w / 2; k++) {
    const u = (2 * k) / w;
    const top = 5 + 16 * Math.sqrt(1 - u * u * 0.96);
    const inner = 13 * Math.sqrt(Math.max(0, 1 - (u / 0.62) ** 2));
    for (let y = 3; y < top; y++) if (y > inner) strip.dot(x + k, y, NEAR, CUT);
    if (k % 6 === 0) strip.rect(x + k, top, 2, 6, NEAR, CUT);
    strip.dot(x + k, top + 6, NEAR, CUT);
  }
}

/** The strip behind the puppets. */
export function clothScene(): Uint8Array {
  const strip = new Strip(CLOTH.wide, CLOTH.high);
  peaks(strip);
  for (const [x, y, s] of [
    [60, 108, 8],
    [196, 92, 6],
    [262, 118, 9],
    [444, 100, 7],
  ])
    cloud(strip, x, y, s);
  strip.oval(356, 104, 17, 17, LIGHT, 255);
  for (let x = 0; x < CLOTH.wide; x++) {
    const tuft = [3, 4, 6, 4, 3, 3, 5, 3][(x * 5) % 8];
    for (let y = 0; y < tuft; y++) strip.dot(x, y, NEAR, CUT);
  }
  pagoda(strip, 80, 4);
  pine(strip, 158, 54, 5);
  bridge(strip, 232, 78);
  pine(strip, 304, 40, -4);
  arch(strip, 372);
  pine(strip, 450, 60, -6);
  return strip.data;
}

export const HOUSE = { wide: 256, high: 32, seat: 16 } as const;

/** Those who watch, from behind: how dark (red byte), and where the lamp touches them (green). */
export function houseRow(): Uint8Array {
  const { wide, high, seat } = HOUSE;
  const strip = new Strip(wide, high);
  const heads = [5.4, 6.2, 5, 5.8, 6.4, 5.2, 6, 5.6];
  const hats = ["bun", "", "cap", "", "ears", "bun", "tuft", "cap"];
  for (let n = 0; n < wide / seat; n++) {
    const x = n * seat + seat / 2;
    const r = heads[(n * 3) % 8];
    const shape = (up: number, layer: number) => {
      const y = 14 + up;
      strip.oval(x, y, r, r + 0.6, layer, 255);
      const hat = hats[(n * 5) % 8];
      if (hat === "bun") strip.oval(x, y + r + 2.4, 2.4, 2.4, layer, 255);
      if (hat === "cap") strip.rect(x - r - 1, y + 2, 2 * r + 2, 2.6, layer, 255);
      if (hat === "tuft") strip.rect(x - 1, y + r, 2, 5, layer, 255);
      if (hat === "ears")
        for (const side of [-1, 1]) strip.oval(x + side * 4, y + r + 0.6, 1.9, 2.6, layer, 255);
      strip.oval(x, 1 + up, 8.5, 7, layer, 255);
    };
    // The light is on what looks up: the shape a dot higher, and the dark of it over that.
    shape(1, 1);
    shape(0, 0);
  }
  return strip.data;
}
