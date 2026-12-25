import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GROVE } from "../content/lands/forest/seasons";
import type { BladeDancerBrain } from "../game/enemies/bosses/dancer";
import type { GroveLordBrain } from "../game/enemies/bosses/grove";
import { bossBench } from "../test-support/bossBench";
import { GAME_OVER_DELAY } from "../ui/GameUi";
import { ForestBossView } from "./ForestBossView";
import { treePlace } from "./forest/seasonTree";

type Bench = ReturnType<typeof bossBench>;

/** What the view shows: its parts, by the names the view gives them. */
function watch(bench: Bench) {
  const view = new ForestBossView({ bosses: [bench.brain] }, bench.swarm);
  const look = () => {
    const { x, z } = bench.hero.position;
    view.update(bench.dt, bench.time.value, x, z);
  };
  const shown = () => ({
    ground: view["ground"].visible,
    beams: view["columns"].filter((c) => c.visible).length,
    saplings: view["crowns"].count,
    healing: view["rings"].count,
    steps: view["steps"].count,
    tree: view["tree"].visible,
  });
  const uniforms = view["ground"].material.uniforms;
  return { view, look, shown, uniforms };
}

const NOTHING = { ground: false, beams: 0, saplings: 0, healing: 0, steps: 0, tree: false };

/** `bench`'s lord of the grove stands in the last moments of the season before `season`. */
function comesTo(bench: Bench, season: number): void {
  const brain = bench.brain as GroveLordBrain;
  while (brain.season < season) {
    const i = bench.at();
    bench.swarm.hp[i] = bench.swarm.maxHp[i] * (1 - (brain.season + 1) / 4);
    bench.step();
    bench.until(() => bench.time.value >= brain.turnsUntil, 3);
  }
}

describe("what 千年古森's bosses hold up (ForestBossView)", () => {
  it("shows nothing while none of them is there, and nothing after a new start", () => {
    const bench = bossBench("windHarpist");
    const { view, look, shown } = watch(bench);
    look();
    expect(shown()).toEqual(NOTHING);
    const lord = bossBench<GroveLordBrain>("groveLord");
    const seen = watch(lord);
    lord.step();
    seen.look();
    expect(seen.shown().ground).toBe(true);
    seen.view.reset();
    expect(seen.shown()).toEqual(NOTHING);
    expect(view.group.children.length).toBeGreaterThan(0);
  });

  it("the season's colour runs out from where he stands, and each sapling that heals him glows", () => {
    const bench = bossBench<GroveLordBrain>("groveLord", { hp: 1e5 });
    const { look, shown, uniforms } = watch(bench);
    bench.step();
    look();
    const spring = (uniforms.uColor.value as THREE.Vector3).clone();
    const near = (uniforms.uFrom.value as THREE.Vector4).z;
    const i = bench.at();
    bench.swarm.hp[i] = bench.swarm.maxHp[i] * 0.9;
    bench.until(() => bench.brain.saplings.every((p) => p.age > GROVE.saplings.grows + 0.1), 3);
    look();
    expect(shown()).toMatchObject({
      saplings: bench.brain.saplings.length,
      healing: bench.brain.saplings.length,
    });
    expect((uniforms.uFrom.value as THREE.Vector4).z).toBeGreaterThan(near);
    comesTo(bench, 1);
    look();
    expect((uniforms.uColor.value as THREE.Vector3).equals(spring)).toBe(false);
    expect(shown().healing).toBe(0);
  });

  it("summer's beams stand where they burn, and at noon the shadow where it is safe", () => {
    const bench = bossBench<GroveLordBrain>("groveLord", { hp: 1e5 });
    const { view, look, shown, uniforms } = watch(bench);
    comesTo(bench, 1);
    bench.until(() => bench.brain.beams.length > 0, 4);
    look();
    expect(shown().beams).toBe(GROVE.beams.count);
    const [beam] = bench.brain.beams;
    expect(view["columns"][0].position).toMatchObject({ x: beam.x, z: beam.z });
    const shadow = uniforms.uShadow.value as THREE.Vector4;
    expect(shadow.w).toBe(0);
    expect(bench.until(() => bench.brain.glareAt > 0, 20)).toBe(true);
    bench.until(() => bench.time.value > bench.brain.glareAt + 0.5, 4);
    look();
    expect(shown().beams).toBe(0);
    expect([shadow.x, shadow.y, shadow.w]).toEqual([bench.brain.shadow.x, bench.brain.shadow.z, 1]);
    // It burns fully only once the light has fallen.
    expect(uniforms.uGlare.value).toBeCloseTo(1, 5);
    bench.until(() => bench.time.value > bench.brain.glareUntil, 8);
    look();
    expect([shadow.w, uniforms.uGlare.value]).toEqual([0, 0]);
  });

  it("the steps of the dance lie there before she sets out, and go as she passes", () => {
    const bench = bossBench<BladeDancerBrain>("bladeDancer");
    const { look, shown } = watch(bench);
    expect(bench.until(() => bench.brain.dancing, 6)).toBe(true);
    const { way } = bench.brain;
    bench.until(() => bench.time.value > way.setsOutAt - 0.1, 3);
    look();
    const all = shown().steps;
    expect(all).toBeGreaterThan(20);
    bench.until(() => bench.time.value > (way.setsOutAt + way.endsAt) / 2, 5);
    look();
    expect(shown().steps).toBeLessThan(all * 0.7);
    bench.until(() => !bench.brain.dancing, 5);
    look();
    expect(shown().steps).toBe(0);
  });

  it("he falls, and a tree grows beside the hero before the results come up, and stays", () => {
    const bench = bossBench<GroveLordBrain>("groveLord");
    const { view, look, shown } = watch(bench);
    bench.step();
    look();
    const i = bench.at();
    const [x, z] = [bench.swarm.x[i], bench.swarm.z[i]];
    bench.swarm.damage(i, 1e9, 0, 0);
    look();
    // His roots are on their way there first.
    expect(shown()).toEqual({ ...NOTHING, ground: true });
    const tree = view["tree"];
    const { x: hx, z: hz } = bench.hero.position;
    expect(tree.position).toMatchObject(treePlace(x, z, hx, hz, 10));
    for (let t = 0; t < GAME_OVER_DELAY; t += bench.dt) look();
    expect(shown().tree).toBe(true);
    expect(tree.scale.toArray()).toEqual([1, 1, 1]);
    for (let k = 0; k < 240; k++) look();
    expect(shown()).toEqual({ ...NOTHING, tree: true });
    view.reset();
    look();
    expect(shown()).toEqual(NOTHING);
  });
});
