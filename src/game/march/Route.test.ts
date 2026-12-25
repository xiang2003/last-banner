import { describe, expect, it } from "vitest";
import { MARCH, PLACES, STOP_KINDS, STOPS } from "../../content/march";
import { STORY_GENERALS } from "../../content/generals";
import { STAGE_IDS, STAGES, STORY_STAGES, type StageId } from "../../content/stages";
import { drawRoute, landAt, reachable, type Route, type Stop } from "./Route";

const SEEDS = Array.from({ length: 300 }, (_, k) => k + 1);
const EARLY: StageId[] = ["graveyard", "abyss", "swamp"];
const layerOf = (route: Route, layer: number) => route.stops.filter((s) => s.layer === layer);
const parentsOf = (route: Route, stop: Stop) => route.stops.filter((s) => s.next.includes(stop.id));

/** The generals who wait on the marches over these lands. */
const duelsOver = (open: readonly StageId[]) =>
  new Set(SEEDS.flatMap((seed) => drawRoute(seed, open).stops.flatMap(({ duel }) => duel ?? [])));

describe("the map of a march", () => {
  const routes = SEEDS.map((seed) => drawRoute(seed, STAGE_IDS));

  it("is the same for the same seed, and another for another", () => {
    expect(drawRoute(7, STAGE_IDS)).toEqual(drawRoute(7, STAGE_IDS));
    expect(drawRoute(7, STAGE_IDS)).not.toEqual(drawRoute(8, STAGE_IDS));
  });

  it("leads through eight rows of stops to one last battle", () => {
    for (const route of routes) {
      for (let layer = 0; layer < MARCH.stops; layer++) {
        const row = layerOf(route, layer);
        expect(row.length).toBeGreaterThanOrEqual(3);
        expect(row.length).toBeLessThanOrEqual(4);
      }
      const last = layerOf(route, MARCH.stops);
      expect(last.map((s) => s.kind)).toEqual(["boss"]);
      expect(last[0].stage).toBe(route.lands.at(-1)!.stage);
      expect(route.stops.map((s) => s.id)).toEqual(route.stops.map((_, k) => k));
    }
  });

  it("has a road to every stop and on from it, to the next row only", () => {
    for (const route of routes) {
      const { stops } = route;
      expect(stops.every((stop) => stop.layer === 0 || parentsOf(route, stop).length > 0)).toBe(true);
      expect(stops.every((stop) => stop.kind === "boss" || stop.next.length > 0)).toBe(true);
      for (const stop of stops) for (const id of stop.next) expect(stops[id].layer).toBe(stop.layer + 1);
    }
  });

  it("meets a later land's general only once that land is open", () => {
    const story = duelsOver(STORY_STAGES);
    expect(STORY_GENERALS).toEqual(expect.arrayContaining([...story]));
    expect(story.size).toBe(STORY_GENERALS.length);
    expect(duelsOver(STAGE_IDS).size).toBeGreaterThan(story.size);
  });

  it("has no two roads that cross", () => {
    for (const route of routes)
      for (let layer = 0; layer < MARCH.stops; layer++) {
        const ends = layerOf(route, layer).map((s) => s.next);
        for (let k = 1; k < ends.length; k++)
          expect(Math.min(...ends[k])).toBeGreaterThanOrEqual(Math.max(...ends[k - 1]));
      }
  });

  it("keeps the stops of a row in order across the map, and the rows along it", () => {
    for (const { stops } of routes) {
      const pairs = stops.slice(1).map((stop, k) => [stops[k], stop]);
      for (const [stop, beside] of pairs.filter(([a, b]) => a.layer === b.layer))
        expect(beside.across - stop.across).toBeGreaterThan(0.12);
      for (const stop of stops)
        for (const id of stop.next) expect(stops[id].along).toBeGreaterThan(stop.along);
    }
  });

  it("gives a choice: hardly any two stops of a row are alike", () => {
    for (const route of routes)
      for (let layer = 2; layer < MARCH.stops; layer++) {
        const kinds = layerOf(route, layer).map((s) => s.kind);
        expect(new Set(kinds).size).toBe(kinds.length);
      }
  });

  it("starts with a battle, and has one camp in each of two rows", () => {
    for (const route of routes) {
      expect(new Set(layerOf(route, 0).map((s) => s.kind))).toEqual(new Set(["battle"]));
      const camps = route.stops.filter((s) => s.kind === "camp").map((s) => s.layer);
      expect(camps).toEqual([...MARCH.camps]);
    }
  });

  it("puts nothing on the map before its time", () => {
    for (const route of routes)
      for (const { kind, layer } of route.stops) expect(layer).toBeGreaterThanOrEqual(STOPS[kind].from);
  });

  it("hardly ever has the same thing twice on a road", () => {
    let roads = 0;
    let again = 0;
    for (const route of routes)
      for (const stop of route.stops)
        for (const id of stop.next) {
          roads++;
          if (stop.kind !== "battle" && route.stops[id].kind === stop.kind) again++;
        }
    expect(again / roads).toBeLessThan(0.01);
  });

  it("tells who waits: an omen, a world, a challenger who is not at home there", () => {
    for (const route of routes)
      for (const { kind, omen, rift, duel, stage } of route.stops) {
        expect(omen !== undefined).toBe(kind === "omen");
        expect(rift !== undefined).toBe(kind === "rift");
        expect(duel !== undefined).toBe(kind === "duel");
        expect(STAGES[stage].events.some((ev) => ev.enemy === duel)).toBe(false);
      }
  });

  it("goes through every kind of stop, in every part of the land", () => {
    const kinds = new Set(routes.flatMap((r) => r.stops.map((s) => s.kind)));
    expect(kinds).toEqual(new Set(STOP_KINDS));
    const ends = new Set(routes.map((r) => r.stops.at(-1)!.stage));
    expect(ends).toEqual(new Set(STAGE_IDS));
  });

  it("goes only where the player has been let in", () => {
    for (const seed of SEEDS) {
      const { stops, lands } = drawRoute(seed, EARLY);
      expect([...stops, ...lands].every((s) => EARLY.includes(s.stage))).toBe(true);
    }
  });

  it("has no two lands alike side by side, and stops that lie in the land they belong to", () => {
    for (const { lands, stops } of routes) {
      for (let k = 1; k < lands.length; k++) expect(lands[k].stage).not.toBe(lands[k - 1].stage);
      for (const s of stops.filter(({ kind }) => kind !== "boss"))
        expect(landAt(lands, s.along, s.across).stage).toBe(s.stage);
    }
  });

  it("calls no two stops by the same name", () => {
    const few = SEEDS.map((seed) => drawRoute(seed, EARLY));
    for (const { stops } of [...routes, ...few])
      expect(new Set(stops.map((s) => s.name)).size).toBe(stops.length);
    const all = Object.values(PLACES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it("takes other battlefields along: three or more on most ways", () => {
    const seen = routes.map((r) => new Set(r.stops.map((s) => s.stage)).size);
    expect(seen.filter((n) => n >= 4).length / seen.length).toBeGreaterThan(0.8);
  });
});

describe("what can still be reached", () => {
  const route = drawRoute(5, STAGE_IDS);

  it("is everything before the first stop is picked", () => {
    expect(reachable(route, null).size).toBe(route.stops.length);
  });

  it("is only what the roads lead to from where the hero is", () => {
    const at = route.stops.find(({ layer }) => layer === 3)!;
    const open = reachable(route, at);
    for (const id of at.next) expect(open.has(id)).toBe(true);
    for (const stop of route.stops.filter(({ layer }) => layer <= at.layer))
      expect(open.has(stop.id)).toBe(false);
    expect(open.has(route.stops.at(-1)!.id)).toBe(true);
  });
});
