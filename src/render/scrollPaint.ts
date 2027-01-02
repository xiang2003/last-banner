import {
  clockInWords,
  dateInWords,
  EPILOGUES,
  NIGHT_EPILOGUES,
  TABLE_EPILOGUES,
  WATCH_EPILOGUES,
  TALE_EPILOGUES,
  inWords,
  scrollTitle,
  type Ending,
} from "../content/chronicle";
import { heroDef, type HeroId } from "../content/heroes";
import { FOREST_HILLS, FOREST_SILK } from "../content/lands/forest/land";
import { FROST_HILLS, FROST_SILK } from "../content/lands/frost/land";
import { STAGES, type StageId } from "../content/stages";
import { TALES } from "../content/tales";
import { RAID_GRADES, RAID_NAME } from "../content/raid";
import { SAND_GRADES, SAND_NAME } from "../content/sand";
import { GRADES, THRONE_NAME } from "../content/throne";
import { bannerCanvas, CLOTH } from "./bannerCloth";
import { clouds, grain, paint } from "./ink";

/** Dots of the field that go into one scene; on an upright phone just as many as it shows beside its words. */
const SCENE = { width: 200, upright: 126, height: 146 };
/** So far from the hero towards whatever a scene is about its middle is. */
const LEAN = 0.65;
/** At least so many dots are left beside that, over it (it is taller than the ground it stands on) and below. */
const BESIDE = 24;
const OVER = 40;
const BELOW = 14;
/** Dots of the scroll for one of a scene's. */
const DOT = 2;
const SILK = 30;
const PAPER = SCENE.height * DOT + 48;
export const SCROLL_HEIGHT = PAPER + 2 * SILK;
/** The strip the words beside a scene stand in, and the bare paper after it. */
const WORDS = 62;
const GAP = 22;
const TITLE = 210;
const LAST = 250;
const END = 26;

const INK = "#2a1c1a";
const RED = "#a8281c";
/** The mountains far behind, in the colour of the battlefield. */
const HILLS: Readonly<Record<StageId, string>> = {
  graveyard: "74, 78, 104",
  abyss: "122, 58, 44",
  swamp: "66, 96, 74",
  heaven: "168, 128, 62",
  citadel: "110, 70, 66",
  forest: FOREST_HILLS,
  frost: FROST_HILLS,
};

/** The silk above and below, and what is woven into it: every battlefield has its own. */
export const SILKS: Readonly<Record<StageId, readonly [string, string]>> = {
  graveyard: ["#2b3850", "#40536e"],
  abyss: ["#5a2119", "#7c3a2a"],
  swamp: ["#25432f", "#3b6146"],
  heaven: ["#7a5a20", "#9c7a38"],
  citadel: ["#442338", "#623a52"],
  forest: FOREST_SILK,
  frost: FROST_SILK,
};

/** 鏡中擂台 lies in no land: the silk is of the mirror's own bronze, and the hills are hardly there. */
export const RING_SILK = ["#1d3f4a", "#7a5a2c"] as const;
const RING_HILLS = "70, 104, 112";
/** A night on the throne is on silk of its own colour, whatever the land. */
export const NIGHT_SILK = ["#2c1a44", "#7a5a9c"] as const;
const NIGHT_HILLS = "84, 62, 112";
/** 沙盤推演: the lacquer of the tray, and dunes. */
export const TABLE_SILK = ["#54201a", "#a8743a"] as const;
const TABLE_HILLS = "150, 116, 62";
/** 夜襲營地: the night over the camp, and the fire's own gold. */
export const WATCH_SILK = ["#1a2440", "#b0702c"] as const;
const WATCH_HILLS = "98, 74, 66";

/** What is written on it besides the scenes. */
export interface ScrollFacts {
  hero: HeroId;
  stage: StageId;
  rank: number;
  endless: boolean;
  ending: Ending;
  seconds: number;
  kills: number;
  date: Date;
  /** A march: whose seat it led to, and the stops left behind. */
  march?: { goal: StageId; stops: number };
  /** 鏡中擂台: so many rounds won. */
  arena?: { rounds: number };
  /** 換你當魔王: how far the hero had come (his place in GRADES). */
  throne?: { grade: number };
  /** 英雄外傳: so many medals. */
  tale?: { medals: number };
  /** 沙盤推演: how hard it was, and so many formations broken. */
  sand?: { grade: number; broken: number };
  /** 夜襲營地: how hard a night it was. */
  raid?: { grade: number };
  /** The banner they carried, if it was sewn in the camp (its code). */
  banner?: string;
}

/** One of its pictures, and the words beside it. */
export interface Leaf<P> {
  title: string;
  /** On the run's clock (s). */
  at: number;
  picture: P;
  /** It is a drawing already, and goes on the scroll as it is. */
  drawn?: boolean;
}

/** All there is on a scroll. */
export interface Tale<P> {
  facts: ScrollFacts;
  leaves: readonly Leaf<P>[];
}

/** The last words that go with a run of its kind. */
export function epiloguesOf({
  throne,
  tale,
  sand,
  raid,
}: Pick<ScrollFacts, "throne" | "tale" | "sand" | "raid">): typeof EPILOGUES {
  if (raid) return WATCH_EPILOGUES;
  return throne ? NIGHT_EPILOGUES : tale ? TALE_EPILOGUES : sand ? TABLE_EPILOGUES : EPILOGUES;
}

/** The silk it is mounted on, and the hills behind it. */
export function silkOf({ throne, arena, sand, raid, stage }: ScrollFacts): readonly [string, string] {
  if (raid) return WATCH_SILK;
  return throne ? NIGHT_SILK : arena ? RING_SILK : sand ? TABLE_SILK : SILKS[stage];
}
function hillsOf({ throne, arena, sand, raid, stage }: ScrollFacts): string {
  if (raid) return WATCH_HILLS;
  return throne ? NIGHT_HILLS : arena ? RING_HILLS : sand ? TABLE_HILLS : HILLS[stage];
}

type Ctx = CanvasRenderingContext2D;

/** Where `part` of `all` dots begins, for whatever is at `at` with so much room before and after it. */
function begin(all: number, part: number, at: number, before: number, after: number): number {
  const middle = all / 2 + (at - all / 2) * LEAN;
  const from = Math.min(at - before, Math.max(at + after - part, middle - part / 2));
  return Math.round(Math.min(all - part - 1, Math.max(1, from)));
}

/**
 * Which part of a picture goes into a scene. The hero is in the middle of it; whatever else the scene is about
 * is `seen` so far from there (−1 to 1, up is more), and the frame lies between the two.
 */
export function sceneFrame(
  picture: { width: number; height: number },
  seen: { x: number; y: number } | null,
): { x: number; y: number; width: number; height: number } {
  const upright = picture.width < picture.height;
  const width = Math.min(picture.width - 2, upright ? SCENE.upright : SCENE.width);
  const height = Math.min(picture.height - 2, SCENE.height);
  const { x, y } = seen ?? { x: 0, y: 0 };
  return {
    x: begin(picture.width, width, ((x + 1) / 2) * picture.width, BESIDE, BESIDE),
    y: begin(picture.height, height, ((1 - y) / 2) * picture.height, OVER, BELOW),
    width,
    height,
  };
}

/**
 * All of something that is `wide` × `high` dots about the middle of a picture (as far as it shows it): which part
 * that is, and how large it goes into a scene.
 */
export function wholeFrame(
  picture: { width: number; height: number },
  wide: number,
  high: number,
): { x: number; y: number; width: number; height: number; to: { width: number; height: number } } {
  const width = Math.min(picture.width, Math.round(wide));
  const height = Math.min(picture.height, Math.round(high));
  const k = Math.min(1, SCENE.width / width, SCENE.height / height);
  return {
    x: Math.round((picture.width - width) / 2),
    y: Math.round((picture.height - height) / 2),
    width,
    height,
    to: { width: Math.round(width * k), height: Math.round(height * k) },
  };
}

/** `text` from the top down, a character under the other. */
function column(ctx: Ctx, text: string, x: number, y: number, size: number, colour = INK): void {
  ctx.font = `${size}px ${getComputedStyle(document.getElementById("app")!).getPropertyValue("--ui-title")}`;
  ctx.fillStyle = colour;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let at = y;
  for (const c of text) {
    ctx.fillText(c, x, at);
    at += size * 1.1;
  }
}

/** Paper with its fibres, and a band of woven silk above and below. */
function ground(ctx: Ctx, width: number, [silk, weave]: readonly [string, string], seed: number): void {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const t = tile.getContext("2d")!;
  const dots = t.createImageData(128, 128);
  for (let k = 0; k < 128 * 128; k++) {
    const x = k % 128;
    const y = k >> 7;
    const shade = 5 * grain(x, y >> 1, seed) + 6 * grain(x >> 3, y, seed + 1);
    dots.data.set([226 - shade, 206 - shade, 164 - shade * 1.2, 255], k * 4);
  }
  t.putImageData(dots, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, width, SCROLL_HEIGHT);
  for (const [y, inner] of [
    [0, SILK - 3],
    [SCROLL_HEIGHT - SILK, 0],
  ]) {
    ctx.fillStyle = silk;
    ctx.fillRect(0, y, width, SILK);
    ctx.fillStyle = weave;
    for (let x = 0; x < width; x += 24)
      for (const [dx, dy, w, h] of [
        [8, 8, 8, 2],
        [11, 5, 2, 8],
        [0, 18, 6, 2],
        [2, 16, 2, 6],
      ])
        ctx.fillRect(x + dx, y + dy + 2, w, h);
    ctx.fillStyle = "#c69a4c";
    ctx.fillRect(0, y + inner, width, 3);
  }
}

/** Three ranges of mountains along the whole of it, each paler than the one before, with mist in the valleys. */
function hills(ctx: Ctx, width: number, tint: string, seed: number): void {
  for (let range = 0; range < 3; range++) {
    const foot = SILK + 92 + range * 38;
    for (let x = 0; x < width; x += 2) {
      const high =
        70 * clouds(x, range * 50, 150 - range * 30, seed + range) + 26 * clouds(x, range * 50, 34, seed + 9);
      const mist = clouds(x, range * 90, 230, seed + 20 + range);
      const top = foot - high;
      const wash = ctx.createLinearGradient(0, top, 0, foot + 24);
      const alpha = (0.1 + 0.09 * range) * Math.max(0, mist * 1.7 - 0.45);
      wash.addColorStop(0, `rgba(${tint}, ${alpha})`);
      wash.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(x, top, 2, high + 24);
    }
  }
}

/** A seal of two characters, cut in stone and pressed on by hand. */
function seal(ctx: Ctx, text: string, x: number, y: number, seed: number): void {
  const size = 62;
  const stone = document.createElement("canvas");
  stone.width = size;
  stone.height = size * 1.5;
  const s = stone.getContext("2d")!;
  s.fillStyle = RED;
  s.fillRect(0, 0, stone.width, stone.height);
  column(s, text, size / 2, 8, 38, "#f0dcb4");
  s.globalCompositeOperation = "destination-out";
  for (let j = 0; j < stone.height; j += 2)
    for (let i = 0; i < size; i += 2) {
      const rim = Math.min(i, size - i, j, stone.height - j);
      if (grain(i, j, seed) < 0.05 || clouds(i, j, 7, seed) * 9 > rim + 5) s.fillRect(i, j, 2, 2);
    }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.03);
  ctx.globalAlpha = 0.92;
  ctx.drawImage(stone, 0, 0);
  ctx.restore();
}

/** The banner of the run on its rod, over the seal: in rags if the army fell. */
function standard(ctx: Ctx, code: string | undefined, torn: boolean, middle: number, top: number): void {
  const cloth = bannerCanvas(code, 1, torn);
  if (!cloth) return;
  const wide = CLOTH.width * DOT;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = INK;
  ctx.fillRect(middle - wide / 2 - 5, top - 5, wide + 10, 5);
  ctx.fillRect(middle - 1, top - 12, 2, 8);
  ctx.drawImage(cloth, middle - wide / 2, top, wide, CLOTH.height * DOT);
  ctx.restore();
}

/** A picture of the field painted over with a brush. */
function inInk(picture: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const { width, height } = picture;
  const from = picture.getContext("2d")!.getImageData(0, 0, width, height);
  const leaf = document.createElement("canvas");
  leaf.width = width;
  leaf.height = height;
  const ctx = leaf.getContext("2d")!;
  const dots = ctx.createImageData(width, height);
  dots.data.set(paint(from.data, width, height, seed));
  ctx.putImageData(dots, 0, 0);
  return leaf;
}

/** The whole scroll of a run, `scale` times its size: read from the right to the left, as it is unrolled. */
export function paintScroll({ facts, leaves }: Tale<HTMLCanvasElement>, scale = 1): HTMLCanvasElement {
  const widths = leaves.map(({ picture }) => picture.width * DOT + WORDS + GAP);
  const long = TITLE + LAST + 2 * END + widths.reduce((sum, w) => sum + w, 0);
  const scroll = document.createElement("canvas");
  scroll.width = long * scale;
  scroll.height = SCROLL_HEIGHT * scale;
  const ctx = scroll.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.scale(scale, scale);
  const seed = Math.floor(facts.seconds * 7 + facts.kills);
  const { march, arena, throne, tale, sand, raid } = facts;
  ground(ctx, long, silkOf(facts), seed);
  hills(ctx, long, hillsOf(facts), seed);

  let right = long - END;
  const place = tale ? `外傳${TALES[facts.hero].name}` : scrollTitle(STAGES[facts.stage].name);
  const title = march ? `遠征${STAGES[march.goal].name}` : place;
  const named = throne ? THRONE_NAME : arena ? "鏡中擂台" : sand ? SAND_NAME : raid ? RAID_NAME : title;
  column(ctx, named, right - 58, SILK + 26, 46);
  const flags = `${facts.rank > 0 ? `${inWords(facts.rank)}階戰旗` : ""}${facts.endless ? "無盡" : ""}`;
  const how = march
    ? `走過${inWords(march.stops)}站`
    : arena
      ? `贏得${inWords(arena.rounds)}回合`
      : throne
        ? GRADES[throne.grade].name
        : sand
          ? SAND_GRADES[sand.grade].name
          : tale
            ? tale.medals > 0
              ? `勳章${inWords(tale.medals)}枚`
              : ""
            : raid
              ? RAID_GRADES[raid.grade].name
              : flags;
  const { name } = heroDef(facts.hero);
  column(ctx, name, right - 118, SILK + 44, 24);
  if (how) column(ctx, how, right - 118, SILK + 64 + name.length * 26, 18, RED);
  column(ctx, dateInWords(facts.date), right - 158, SILK + 44, 16, "#6a5546");
  right -= TITLE;

  leaves.forEach(({ title: said, at, picture, drawn }, i) => {
    const { width, height } = picture;
    const leaf = drawn ? picture : inInk(picture, seed + i);
    const top = SILK + (PAPER - height * DOT) / 2;
    ctx.drawImage(leaf, right - WORDS - width * DOT, top, width * DOT, height * DOT);
    column(ctx, said, right - 20, SILK + 30, said.length > 9 ? 25 : 28);
    // (The first one is where the clock begins, and a map has none.)
    if (i > 0 && at > 0) column(ctx, clockInWords(at), right - 47, SILK + 62, 15, RED);
    right -= widths[i];
  });

  const { seal: carved, lines } = epiloguesOf(facts)[facts.ending];
  column(ctx, `歷時${clockInWords(facts.seconds)}`, right - 34, SILK + 40, 20);
  column(ctx, `${throne ? "折損" : "斬敵"}${inWords(facts.kills)}`, right - 70, SILK + 40, 20);
  const [first, second = ""] = lines[seed % lines.length].split("，");
  column(ctx, first, right - 122, SILK + 40, 28);
  column(ctx, second, right - 162, SILK + 72, 28);
  // (The banner is the hero's, whoever it is that has won.)
  standard(ctx, facts.banner, facts.ending === (throne ? "won" : "lost"), right - 209, SILK + 52);
  seal(ctx, carved, right - 240, SILK + PAPER - 118, seed);
  return scroll;
}
