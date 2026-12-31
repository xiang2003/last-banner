import { GENERAL_IDS, type GeneralId } from "../../content/generals";
import { FATE, liesIn, SCENE_IDS, type SceneId } from "../../content/fates";
import { MARCH, PLACES, STOP_KINDS, STOPS, type StopKind } from "../../content/march";
import { OMEN_IDS, type OmenId } from "../../content/omens";
import { RIFT_IDS, type RiftId } from "../../content/rifts";
import { STAGES, STORY_ARRIVALS, type StageId } from "../../content/stages";
import { deriveSeed, seededRng, shuffled, weightedOrder, type Rng } from "../../util/rng";

/** A place on the map. */
export interface Stop {
  /** Its place in the route's list. */
  readonly id: number;
  /** How many stops lie before it on the way. */
  readonly layer: number;
  /** Where it lies: along the way and across it (0–1 each). */
  readonly along: number;
  readonly across: number;
  readonly kind: StopKind;
  readonly stage: StageId;
  readonly name: string;
  /** Who or what waits there, where it can be told: the omen, the world behind the rift, the challenger. */
  readonly omen?: OmenId;
  readonly rift?: RiftId;
  readonly duel?: GeneralId;
  /** Whom or what one meets there. */
  readonly scene?: SceneId;
  /** The stops the roads from here lead to. */
  readonly next: readonly number[];
}

/** A land on the map: whatever lies nearer to it than to any other is this battlefield. */
export interface Land {
  readonly stage: StageId;
  readonly along: number;
  readonly across: number;
}

/** The map of a march: where it can lead, and through what. */
export interface Route {
  readonly seed: number;
  /** From the camp to the end; the last one is its master's. */
  readonly lands: readonly Land[];
  readonly stops: readonly Stop[];
}

/** The map is this many times as long as it is wide. */
export const MAP_SHAPE = 2.1;
const LANDS = 6;
/** Stops in a layer, each as likely as the next. */
const WIDTHS: readonly number[] = [3, 3, 4];
/** How far a stop strays from its place in the row (share of a step). */
const STRAY = { along: 0.2, across: 0.16 };
const AGAIN = ["", "北", "南", "上"];
/** Tries at a layer in which no road leads from one kind to the same again. */
const TRIES = 12;

/** Which land (along, across) lies in. */
export function landAt(lands: readonly Land[], along: number, across: number): Land {
  let best = lands[0];
  let least = Infinity;
  for (const land of lands) {
    const d = Math.hypot((along - land.along) * MAP_SHAPE, across - land.across);
    if (d < least) [least, best] = [d, land];
  }
  return best;
}

/** The stops that can still be come to from `at` (null: from the camp), itself not among them. */
export function reachable(route: Route, at: Stop | null): ReadonlySet<number> {
  const first = at ? at.next : route.stops.filter((s) => s.layer === 0).map((s) => s.id);
  // A set grows while it is walked.
  const open = new Set(first);
  for (const id of open) for (const next of route.stops[id].next) open.add(next);
  return open;
}

/** Where the stops of `layer` lie along the way: the camp before them all is at 0, the last battle at the end. */
export function alongOf(layer: number): number {
  return (layer + 1.1) / (MARCH.stops + 1.6);
}

/** The lands from the camp to the end, no two alike next to each other, over `open` battlefields. */
function drawLands(open: readonly StageId[], rng: Rng): Land[] {
  const lands: Land[] = [];
  let bag: StageId[] = [];
  let side = rng() < 0.5 ? 0 : 1;
  for (let k = 0; k < LANDS; k++) {
    if (bag.length === 0) bag = shuffled(open, rng);
    // (With a single battlefield open there is nothing else to take.)
    if (bag.at(-1) === lands.at(-1)?.stage && bag.length > 1) bag.unshift(bag.pop()!);
    const last = k === LANDS - 1;
    side = 1 - side;
    lands.push({
      stage: bag.pop()!,
      along: last ? 0.97 : (k + 0.25 + rng() * 0.5) / LANDS,
      across: last ? 0.5 : side * 0.5 + 0.08 + rng() * 0.34,
    });
  }
  return lands;
}

/** The roads from a row of `from` stops to one of `to`: nobody is left out, and none cross. */
function drawRoads(from: number, to: number, rng: Rng): number[][] {
  const roads = Array.from({ length: from }, (): number[] => []);
  let a = 0;
  let b = 0;
  roads[0].push(0);
  while (a < from - 1 || b < to - 1) {
    // One side on, or both; both the more often, or every stop would lead everywhere.
    const both = a < from - 1 && b < to - 1 && rng() < 0.55;
    const left = both || b === to - 1 || (a < from - 1 && rng() < 0.5);
    if (left) a++;
    if (both || !left) b++;
    roads[a].push(b);
  }
  return roads;
}

/** What `n` stops of `layer` have in store: no two of a layer alike, as far as there is a choice. */
function drawKinds(layer: number, n: number, rng: Rng): StopKind[] {
  const can = STOP_KINDS.filter((k) => STOPS[k].weight > 0 && STOPS[k].from <= layer);
  const kinds = weightedOrder(can, (k) => STOPS[k].weight, rng).slice(0, n);
  while (kinds.length < n) kinds.push("battle");
  if ((MARCH.camps as readonly number[]).includes(layer)) kinds[Math.floor(rng() * n)] = "camp";
  return kinds;
}

/** 奇遇 takes the place of what a few stops had in store: on a layer once, and never twice in a row. */
function strewChances(kinds: StopKind[][], roads: readonly number[][][], rng: Rng): void {
  const from = (layer: number, a: number) => roads[layer][a].some((b) => kinds[layer + 1]?.[b] === "chance");
  const to = (layer: number, b: number) =>
    roads[layer - 1].some((row, a) => row.includes(b) && kinds[layer - 1][a] === "chance");
  for (const layer of shuffled(FATE.layers, rng).slice(0, FATE.stops)) {
    const free = kinds[layer].flatMap((kind, k) =>
      kind === "camp" || from(layer, k) || to(layer, k) ? [] : [k],
    );
    if (free.length > 0) kinds[layer][free[Math.floor(rng() * free.length)]] = "chance";
  }
}

/**
 * The map of a march over the `open` battlefields, from its seed alone. Every stop can be reached and leads
 * on; whoever goes any way meets a camp only where there is one, and never the same kind of stop twice in a
 * row if it can be helped (battles aside).
 */
export function drawRoute(seed: number, open: readonly StageId[]): Route {
  const rng = seededRng(deriveSeed(seed, "route"));
  const lands = drawLands(open, rng);
  const widths = Array.from({ length: MARCH.stops }, (_, layer) =>
    layer === 0 ? 3 : WIDTHS[Math.floor(rng() * WIDTHS.length)],
  );
  widths.push(1);
  const roads = widths.slice(1).map((to, layer) => drawRoads(widths[layer], to, rng));
  const kinds: StopKind[][] = [];
  for (let layer = 0; layer < MARCH.stops; layer++) {
    const again = (row: readonly StopKind[]) =>
      layer > 0 &&
      roads[layer - 1].some((to, a) => to.some((b) => row[b] === kinds[layer - 1][a] && row[b] !== "battle"));
    let row = drawKinds(layer, widths[layer], rng);
    for (let k = 0; k < TRIES && again(row); k++) row = drawKinds(layer, widths[layer], rng);
    kinds.push(row);
  }
  const luck = seededRng(deriveSeed(seed, "chance"));
  strewChances(kinds, roads, luck);
  kinds.push(["boss"]);

  // A wide land runs out of names: then there is a second place by that name, farther north.
  const names = new Map(
    open.map((stage) => [
      stage,
      AGAIN.flatMap((far) =>
        shuffled(
          PLACES[stage].map((name) => far + name),
          rng,
        ),
      ),
    ]),
  );
  // Everything once before anything comes again.
  const bagOf = <T>(ids: readonly T[]) => {
    let left: T[] = [];
    return (fits: (id: T) => boolean = () => true): T => {
      if (!left.some(fits)) left = shuffled(ids, rng);
      return left.splice(left.findIndex(fits), 1)[0];
    };
  };
  const omens = bagOf(OMEN_IDS);
  const rifts = bagOf(RIFT_IDS);
  // (Those of a later land only once it is open: until then a seed draws what it always has.)
  const met = new Set([...STORY_ARRIVALS, ...open.flatMap((id) => STAGES[id].events.map((ev) => ev.enemy))]);
  const duels = bagOf(GENERAL_IDS.filter((id) => met.has(id)));
  // (Nobody is met twice on one way.)
  const scenes = shuffled(SCENE_IDS, luck);

  const first = widths.map((_, layer) => widths.slice(0, layer).reduce((sum, n) => sum + n, 0));
  const step = alongOf(1) - alongOf(0);
  const stops = widths.flatMap((n, layer) =>
    Array.from({ length: n }, (_, row): Stop => {
      const kind = kinds[layer][row];
      const end = kind === "boss";
      const stray = (most: number) => (end ? 0 : (rng() * 2 - 1) * most);
      const along = alongOf(layer) + stray(STRAY.along * step);
      const across = (row + 0.5) / n + stray(STRAY.across / n);
      const { stage } = end ? lands.at(-1)! : landAt(lands, along, across);
      const own = new Set(STAGES[stage].events.map((ev) => ev.enemy));
      return {
        id: first[layer] + row,
        layer,
        along,
        across,
        kind,
        stage,
        name: names.get(stage)!.shift()!,
        ...(kind === "omen" ? { omen: omens() } : {}),
        ...(kind === "rift" ? { rift: rifts() } : {}),
        // (From another battlefield than the stop's own.)
        ...(kind === "duel" ? { duel: duels((id) => !own.has(id)) } : {}),
        ...(kind === "chance"
          ? {
              scene: scenes.splice(
                scenes.findIndex((id) => liesIn(id, stage)),
                1,
              )[0],
            }
          : {}),
        next: end ? [] : roads[layer][row].map((b) => first[layer + 1] + b),
      };
    }),
  );
  return { seed, lands, stops };
}
