/**
 * What the fused skills are worth: each against the strongest evolved form of the weapons it is made
 * of, at the same stats, on the training ground (test-support/powerArena.ts). Part of `npm run sim`;
 * run it after changing content/fusions.ts or content/evolutions.ts.
 */
import { afterAll, expect, it } from "vitest";
import { formsOf } from "../content/evolutions";
import { FUSION_IDS, fusionDef, type FusionId } from "../content/fusions";
import { measurePower, type PowerScene } from "../test-support/powerArena";
import { createEvolved } from "./weapons/evolved";
import { createFused } from "./weapons/fused";

/** Of the strongest form's damage (both weapons' together for a two-weapon fusion): from, to. */
const ONE: [number, number] = [1.45, 2.2];
const TWO: [number, number] = [1.15, 1.8];
const SCENES: PowerScene[] = ["horde", "boss"];

const lines: string[] = [];
afterAll(() => console.info(lines.join("\n")));

function rate(id: FusionId, scene: PowerScene): { fused: number; forms: number } {
  const { weapons, passive } = fusionDef(id).needs;
  const best = (w: (typeof weapons)[number]) =>
    Math.max(...formsOf(w).map((f) => measurePower(createEvolved(f), scene, passive)));
  return {
    fused: measurePower(createFused(id), scene, passive),
    forms: weapons.reduce((sum, w) => sum + best(w), 0),
  };
}

it.each(FUSION_IDS)("%s beats what it is made of, but does not run away", (id) => {
  const [from, to] = fusionDef(id).needs.weapons.length > 1 ? TWO : ONE;
  const crowd = rate(id, "crowd");
  let line = `${fusionDef(id).name.padEnd(5, "　")} crowd ${Math.round(crowd.fused)}/${Math.round(crowd.forms)}`;
  const ratios = SCENES.map((scene) => {
    const { fused, forms } = rate(id, scene);
    line += `  ${scene} ${Math.round(fused)}/${Math.round(forms)} = ${(fused / forms).toFixed(2)}`;
    return fused / forms;
  });
  lines.push(line);
  for (const r of ratios) {
    expect(r).toBeGreaterThan(from);
    expect(r).toBeLessThan(to);
  }
});
