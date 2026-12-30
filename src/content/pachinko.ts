import { REEL_ICONS } from "./denIcons";
import type { PixelArt } from "./icons";

/**
 * 小鋼珠: a board of pins that steel balls fall down, with the demon king's face in the middle: his mouth
 * catches some of them, three reels turn over it, and when they agree the gate at the foot of the board
 * opens. The rules are in game/den/pachinko.ts. Metres from the middle of the board's foot, seconds.
 */
export const PACHINKO = {
  /** Half as wide as this, and as high. */
  wide: 1.5,
  high: 4,
  ball: 0.05,
  pin: 0.024,
  gravity: 5.2,
  /** Of the speed at which a ball meets a pin, so much is left. */
  bounce: 0.46,
  /** A stake buys so many, and they leave so long after one another. */
  balls: 50,
  every: 0.19,
  /** How fast the weakest and the strongest shot leave, and how much a shot is off (shares). */
  shot: { x: -1.38, y: 3.78, from: 0.5, to: 5.6, off: 0.2 },
  /** Slapping the frame makes every ball hop, so many times a round. */
  slaps: 3,
  /** The reels: how long they turn, how long when two agree already, how many turns may wait. */
  spin: 1.5,
  tease: 3.4,
  waiting: 4,
  /** One turn in so many opens the gate; as often two agree and the third does not (times that). */
  chance: 1 / 17,
  teases: 2.6,
  /** Balls on the house rain for so long, one after so many seconds; the gate is open until they are all down. */
  fever: 5,
  crowned: 9,
  rain: 0.17,
} as const;

export interface Pocket {
  kind: "mouth" | "cup" | "gate";
  x: number;
  y: number;
  /** Half as wide as this. */
  half: number;
  /** Balls it pays for one. */
  pays: number;
}

export const POCKETS: readonly Pocket[] = [
  { kind: "mouth", x: 0, y: 1.6, half: 0.14, pays: 2 },
  { kind: "cup", x: -1.02, y: 1.62, half: 0.1, pays: 4 },
  { kind: "cup", x: 1.02, y: 1.62, half: 0.1, pays: 4 },
  { kind: "cup", x: -0.56, y: 0.98, half: 0.1, pays: 2 },
  { kind: "cup", x: 0.56, y: 0.98, half: 0.1, pays: 2 },
  { kind: "gate", x: 0, y: 0.4, half: 0.42, pays: 8 },
];

/** The reels' window, which balls roll off: its middle, half its width and height, and how high its roof is. */
export const WINDOW = { x: 0, y: 2.5, half: 0.56, tall: 0.3, roof: 0.24 } as const;

/** Under the window two ledges lead whatever rolls off it toward the mouth: from and to (x, y). */
export const LEDGES: readonly (readonly [number, number, number, number])[] = [
  [-0.8, 2.12, -0.52, 1.98],
  [0.8, 2.12, 0.52, 1.98],
];

/** The gate's wings, which swing out when it opens and lead balls into it. */
export const WINGS: typeof LEDGES = [
  [-1, 0.68, -0.42, 0.4],
  [1, 0.68, 0.42, 0.4],
];

/** Wheels that throw a ball on the way they turn. */
export const WHEELS: readonly { x: number; y: number; r: number; turns: number }[] = [
  { x: -1.03, y: 2.3, r: 0.15, turns: 1.1 },
  { x: 1.03, y: 2.3, r: 0.15, turns: -1.1 },
];

/** Whether there is room for a pin: off the window, the ledges, the wheels and the pockets. */
function free(x: number, y: number): boolean {
  const { half, tall, roof } = WINDOW;
  const off = Math.abs(x - WINDOW.x);
  if (off < half + 0.13 && Math.abs(y - WINDOW.y - roof / 2) < tall + roof / 2 + 0.12) return false;
  if (off > 0.42 && off < 0.95 && y > 1.86 && y < 2.4) return false;
  return (
    WHEELS.every((w) => Math.hypot(x - w.x, y - w.y) > w.r + 0.15) &&
    POCKETS.every((p) => Math.abs(x - p.x) > p.half + 0.13 || y - p.y > 0.2 || y - p.y < -0.3)
  );
}

/** The pins, row under row, wherever there is room for them. */
export const PINS: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  let odd = 0;
  for (let y = 3.36; y > 0.72; y -= 0.2, odd = 1 - odd)
    for (let x = -1.3 + odd * 0.13; x < 1.36; x += 0.26) if (free(x, y)) out.push({ x, y });
  // The lips of the pockets.
  for (const p of POCKETS) out.push({ x: p.x - p.half, y: p.y }, { x: p.x + p.half, y: p.y });
  return out;
})();

/** What is on the reels; the last of them opens the gate for longer. */
export const REELS: readonly { name: string; art: PixelArt }[] = [
  { name: "骷髏", art: REEL_ICONS.skull },
  { name: "鬼火", art: REEL_ICONS.flame },
  { name: "藍寶石", art: REEL_ICONS.gem },
  { name: "紅七", art: REEL_ICONS.seven },
  { name: "蛇眼", art: REEL_ICONS.eye },
  { name: "王冠", art: REEL_ICONS.crown },
];
