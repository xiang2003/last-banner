import type { PixelArt } from "../content/icons";
import { FOREST_TONES } from "../content/lands/forest/land";
import { FROST_TONES } from "../content/lands/frost/land";
import { COMPASS, LAND_GLYPHS, stopArt } from "../content/marchIcons";
import { STAGES, type StageId } from "../content/stages";
import { landAt, MAP_SHAPE, reachable, type Land, type Route, type Stop } from "../game/march/Route";
import { deriveSeed, seededRng } from "../util/rng";
import { clouds, grain } from "./ink";
import { drawPixelArt } from "./markers";

/** The paper the map of a march is painted on, in dots. Held upright, one walks from the bottom to the top. */
export interface Sheet {
  readonly width: number;
  readonly height: number;
  readonly upright: boolean;
}

/** A place on the map: along the way and across it (0–1 each). */
export interface Place {
  readonly along: number;
  readonly across: number;
}

/** A small drawing on the map, by its upper left corner. */
interface Mark {
  readonly art: PixelArt;
  readonly x: number;
  readonly y: number;
}

/** What a land is called, by the middle of the word. */
export interface Label {
  readonly stage: StageId;
  readonly x: number;
  readonly y: number;
}

/** Where every march sets out. */
export const START: Place = { along: 0.022, across: 0.5 };

/** The bare paper around the land (dots), and how deep it is torn. */
const RIM = 10;
const TORN = 3;
/** Nothing is drawn this near to a stop, to the camp, or to a road (dots). */
const CLEAR = { stop: 12, start: 15, road: 4 };
/** One of these fields after the other gets a mark, or stays empty. */
const FIELD = { width: 15, height: 12, bare: 0.3 };
/** How much room a character of a land's name takes, and how far below its picture the name is. */
const LETTER = { width: 12, height: 11, below: 8 };
/** What a land is washed with. */
export const LAND_TONES: Readonly<Record<StageId, readonly [number, number, number]>> = {
  graveyard: [104, 112, 142],
  abyss: [186, 84, 56],
  swamp: [98, 138, 78],
  heaven: [226, 176, 78],
  citadel: [140, 88, 130],
  forest: FOREST_TONES,
  frost: FROST_TONES,
};
const INK = "77, 58, 44";
const RED = "176, 50, 34";

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where on the sheet a place is (dots). */
export function onSheet({ width, height, upright }: Sheet, { along, across }: Place): [number, number] {
  const wide = width - 2 * RIM;
  const high = height - 2 * RIM;
  return upright
    ? [RIM + across * wide, height - RIM - along * high]
    : [RIM + along * wide, RIM + across * high];
}

/** Which place is at a dot of the sheet. */
function placeAt({ width, height, upright }: Sheet, x: number, y: number): Place {
  const u = (x - RIM) / (width - 2 * RIM);
  const v = (y - RIM) / (height - 2 * RIM);
  return upright ? { along: 1 - v, across: u } : { along: u, across: v };
}

/** A road from `a` to `b`, never quite straight: where one is after a share of it (dots). */
export function roadBetween(sheet: Sheet, a: Place, b: Place): (share: number) => [number, number] {
  const [x0, y0] = onSheet(sheet, a);
  const [x1, y1] = onSheet(sheet, b);
  const bend = (grain(Math.round(x0 * 7 + x1), Math.round(y0 * 5 + y1), 3) - 0.5) * 0.36;
  const mx = (x0 + x1) / 2 - (y1 - y0) * bend;
  const my = (y0 + y1) / 2 + (x1 - x0) * bend;
  return (t) => {
    const s = 1 - t;
    return [s * s * x0 + 2 * s * t * mx + t * t * x1, s * s * y0 + 2 * s * t * my + t * t * y1];
  };
}

/** Every road there is: from the camp to the first row, and on from every stop. */
function allRoads(route: Route): { from: Stop | null; to: Stop }[] {
  return [
    ...route.stops.filter((s) => s.layer === 0).map((to) => ({ from: null, to })),
    ...route.stops.flatMap((from) => from.next.map((id) => ({ from, to: route.stops[id] }))),
  ];
}

/**
 * What the lands are strewn with, whatever stands farther up first, and where their names go. It keeps off
 * the stops and the roads.
 */
export function strew(route: Route, sheet: Sheet): { marks: Mark[]; labels: Label[] } {
  const rng = seededRng(deriveSeed(route.seed, "map"));
  const { width, height } = sheet;
  const rings: { x: number; y: number; r: number }[] = [];
  const keep = (place: Place, r: number) => {
    const [x, y] = onSheet(sheet, place);
    rings.push({ x, y, r });
  };
  keep(START, CLEAR.start);
  for (const stop of route.stops) keep(stop, stop.kind === "boss" ? CLEAR.stop * 1.6 : CLEAR.stop);
  for (const { from, to } of allRoads(route)) {
    const road = roadBetween(sheet, from ?? START, to);
    for (let t = 0.1; t < 0.95; t += 0.08) {
      const [x, y] = road(t);
      rings.push({ x, y, r: CLEAR.road });
    }
  }
  const marks: Mark[] = [];
  const labels: Label[] = [];
  /** What the names take up. */
  const taken: { x: number; y: number; w: number; h: number }[] = [];
  const free = (x: number, y: number, w: number, h: number): boolean => {
    if (x < RIM || y < RIM || x + w > width - RIM || y + h > height - RIM) return false;
    if (taken.some((t) => x < t.x + t.w + 2 && t.x < x + w + 2 && y < t.y + t.h + 1 && t.y < y + h + 1))
      return false;
    return rings.every((c) => {
      const dx = Math.max(x - c.x, 0, c.x - x - w);
      const dy = Math.max(y - c.y, 0, c.y - y - h);
      return dx * dx + dy * dy >= c.r * c.r;
    });
  };
  const put = (art: PixelArt, x: number, y: number): boolean => {
    const [w, h] = [art.rows[0].length, art.rows.length];
    const mark = { art, x: Math.round(x - w / 2), y: Math.round(y - h / 2) };
    if (!free(mark.x, mark.y, w, h)) return false;
    marks.push(mark);
    taken.push({ x: mark.x, y: mark.y, w, h });
    return true;
  };

  // The corner beyond the last stop is empty; north is up there however the sheet is held.
  const half = COMPASS.rows.length / 2 + RIM + 3;
  put(COMPASS, sheet.upright ? half : width - half, sheet.upright ? half : height - half);
  // The one large thing of a land stands as near to its middle as there is room, its name beneath it.
  for (const land of route.lands) {
    const [great] = LAND_GLYPHS[land.stage];
    const [cx, cy] = onSheet(sheet, land);
    const wide = STAGES[land.stage].name.length * LETTER.width;
    for (let k = 0; k < 160; k++) {
      const a = rng() * Math.PI * 2;
      const x = cx + Math.cos(a) * k * 0.45;
      const y = cy + Math.sin(a) * k * 0.35;
      const { along, across } = placeAt(sheet, x, y);
      const under = y + great.rows.length / 2 + LETTER.below;
      if (landAt(route.lands, along, across) !== land) continue;
      if (!free(x - wide / 2, under - LETTER.height / 2, wide, LETTER.height) || !put(great, x, y)) continue;
      labels.push({ stage: land.stage, x, y: under });
      taken.push({ x: x - wide / 2, y: under - LETTER.height / 2, w: wide, h: LETTER.height });
      break;
    }
  }
  for (let v = RIM; v < height - RIM; v += FIELD.height)
    for (let u = RIM; u < width - RIM; u += FIELD.width) {
      const x = u + rng() * FIELD.width;
      const y = v + rng() * FIELD.height;
      const { along, across } = placeAt(sheet, x, y);
      const small = LAND_GLYPHS[landAt(route.lands, along, across).stage].slice(1);
      const art = small[Math.floor(rng() * small.length)];
      if (rng() > FIELD.bare) put(art, x, y);
    }
  return { marks: marks.toSorted((a, b) => a.y + a.art.rows.length - b.y - b.art.rows.length), labels };
}

/** The land nearest to a place, and by how much it is nearer than the next that is another battlefield. */
function landsAt(lands: readonly Land[], along: number, across: number): { stage: StageId; edge: number } {
  const { stage } = landAt(lands, along, across);
  let own = Infinity;
  let other = Infinity;
  for (const land of lands) {
    const d = Math.hypot((along - land.along) * MAP_SHAPE, across - land.across);
    if (land.stage === stage) own = Math.min(own, d);
    else other = Math.min(other, d);
  }
  return { stage, edge: other - own };
}

/** The paper and the lands on it, washed in their colours, darkest where one ends. */
function wash(ctx: CanvasRenderingContext2D, route: Route, sheet: Sheet): void {
  const { width, height } = sheet;
  const seed = route.seed % 9973;
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4;
      // Torn at the edges, and brown there from many hands.
      const torn = TORN * clouds(x, y, 5, seed) + grain(x >> 1, y >> 1, seed);
      const rim = Math.min(x, y, width - 1 - x, height - 1 - y) - torn;
      if (rim < 0) continue;
      const place = placeAt(sheet, x, y);
      // (Nobody draws a border with a ruler.)
      const along = place.along + (clouds(x, y, 30, seed + 1) - 0.5) * 0.12;
      const across = place.across + (clouds(x, y, 30, seed + 2) - 0.5) * 0.24;
      const { stage, edge } = landsAt(route.lands, along, across);
      const [r, g, b] = LAND_TONES[stage];
      const shade = 5 * grain(x, y >> 1, seed) + 6 * grain(x >> 3, y, seed + 3);
      const inside = smooth(RIM - 4, RIM + 5, rim + 5 * clouds(x, y, 12, seed + 4));
      const pool = 0.2 + 0.14 * clouds(x, y, 34, seed + 5) + 0.24 * (1 - smooth(0, 0.09, edge));
      const line = edge < 0.012 && ((x + y) >> 1) % 3 > 0 ? 0.4 : 0;
      const old = 1 - 0.34 * (1 - smooth(0, 9, rim));
      const colour = inside * pool;
      const paper = [230 - shade, 211 - shade, 170 - shade * 1.2];
      const tone = [r, g, b];
      const ink = [77, 58, 44];
      for (let c = 0; c < 3; c++) {
        const washed = paper[c] * (1 - colour) + tone[c] * colour;
        image.data[k + c] = (washed * (1 - line * inside) + ink[c] * line * inside) * old;
      }
      image.data[k + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
}

/** How a road is drawn: dashes so long, so far apart and so thick (dots). */
export interface Dash {
  readonly on: number;
  readonly off: number;
  readonly thick: number;
  readonly colour: string;
}

const DASH: Readonly<Record<"open" | "lost" | "walked", Dash>> = {
  open: { on: 3, off: 3, thick: 2, colour: `rgba(${INK}, 0.85)` },
  lost: { on: 2, off: 4, thick: 1, colour: `rgba(${INK}, 0.45)` },
  walked: { on: 5, off: 2, thick: 2, colour: `rgb(${RED})` },
};

/** Draw a road from one share of its way to another, `shift` dots on. */
export function drawRoad(
  ctx: CanvasRenderingContext2D,
  road: (share: number) => [number, number],
  { on, off, thick, colour }: Dash,
  [from, to]: readonly [number, number] = [0, 1],
  shift = 0,
): void {
  ctx.fillStyle = colour;
  let [px, py] = road(0);
  let way = 0;
  const steps = 160;
  for (let k = 1; k <= steps; k++) {
    const [x, y] = road(k / steps);
    way += Math.hypot(x - px, y - py);
    [px, py] = [x, y];
    if (k < from * steps || k > to * steps || (way - shift + 1e4 * (on + off)) % (on + off) >= on) continue;
    ctx.fillRect(Math.round(x - thick / 2), Math.round(y - thick / 2), thick, thick);
  }
}

/** The whole map as it is after `path`: the lands, what stands on them, and the roads. The names are left out. */
export function paintMap(
  route: Route,
  sheet: Sheet,
  path: readonly Stop[],
): { canvas: HTMLCanvasElement; labels: Label[] } {
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const ctx = canvas.getContext("2d")!;
  wash(ctx, route, sheet);
  const { marks, labels } = strew(route, sheet);
  for (const { art, x, y } of marks) ctx.drawImage(drawPixelArt(art), x, y);
  const at = path.at(-1) ?? null;
  const open = reachable(route, at);
  const roads = allRoads(route).map(({ from, to }) => {
    const walked = path.some((stop, k) => stop === to && (path[k - 1] ?? null) === from);
    const can = open.has(to.id) && (from === at || (from !== null && open.has(from.id)));
    return { road: roadBetween(sheet, from ?? START, to), kind: walked ? 2 : can ? 1 : 0 };
  });
  // The way walked lies over the others.
  for (const { road, kind } of roads.toSorted((a, b) => a.kind - b.kind))
    drawRoad(ctx, road, [DASH.lost, DASH.open, DASH.walked][kind]);
  return { canvas, labels };
}

/** Dots a chart is wide and high, and how large a stop is on it. */
const CHART: Sheet = { width: 306, height: 146, upright: false };
const ROUND = { walked: 9, other: 3 };

/** The map as it goes on the scroll of a march: the stops the hero came to with their marks, the others as dots. */
export function paintChart(route: Route, path: readonly Stop[]): HTMLCanvasElement {
  const { canvas } = paintMap(route, CHART, path);
  const ctx = canvas.getContext("2d")!;
  const round = ([x, y]: readonly [number, number], r: number, colour: string) => {
    ctx.fillStyle = colour;
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt((r + 0.4) ** 2 - dy * dy));
      ctx.fillRect(Math.round(x) - half, Math.round(y) + dy, 2 * half + 1, 1);
    }
  };
  for (const stop of route.stops) {
    const at = onSheet(CHART, stop);
    const been = path.includes(stop);
    const end = stop.kind === "boss";
    round(at, (been || end ? ROUND.walked : ROUND.other) + 1, been ? `rgb(${RED})` : `rgb(${INK})`);
    round(at, been || end ? ROUND.walked : ROUND.other, end ? "#6a1c16" : "#33262a");
    if (!been && !end) continue;
    const art = drawPixelArt(stopArt(stop));
    ctx.drawImage(art, Math.round(at[0] - art.width / 2), Math.round(at[1] - art.height / 2));
  }
  return canvas;
}
