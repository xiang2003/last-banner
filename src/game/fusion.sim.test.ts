/**
 * What the fused skills are worth: each against the strongest evolved form of the weapons it is made
 * of, at the same stats, on the training ground (test-support/powerArena.ts). Part of `npm run sim`;
 * run it after changing content/fusions.ts or content/evolutions.ts.
 */
import { afterAll, expect, it } from "vitest";
import { formsOf, type FormId } from "../content/evolutions";
import { FUSION_IDS, fusionDef, type FusionId } from "../content/fusions";
import type { PassiveId, WeaponId } from "../content/upgrades";
import { measurePower, type PowerScene } from "../test-support/powerArena";
import { createEvolved } from "./weapons/evolved";
import { createFused } from "./weapons/fused";
import type { Weapon } from "./weapons/Weapon";

/** Of the strongest form's damage (for a two-weapon fusion: both strongest forms' together): from, to. */
const ONE: [number, number] = [1.45, 2.2];
const TWO: [number, number] = [1.25, 1.9];
const SCENES: PowerScene[] = ["horde", "boss"];

const lines: string[] = [];
afterAll(() => console.info(lines.join("\n")));

/** Two weapons fighting side by side, sharing the same enemies as they would in one hero's hands. */
function together(a: Weapon, b: Weapon): Weapon {
  return {
    id: a.id,
    level: 5,
    update(dt, ctx) {
      a.update(dt, ctx);
      b.update(dt, ctx);
    },
    clear() {},
  };
}

function strongestForm(weapon: WeaponId, scene: PowerScene, passive: PassiveId): FormId {
  const power = (f: FormId) => measurePower(createEvolved(f), scene, passive);
  return formsOf(weapon).reduce((best, f) => (power(f) > power(best) ? f : best));
}

function rate(id: FusionId, scene: PowerScene): { fused: number; forms: number } {
  const { weapons, passive } = fusionDef(id).needs;
  const [first, second] = weapons.map((w) => createEvolved(strongestForm(w, scene, passive)));
  return {
    fused: measurePower(createFused(id), scene, passive),
    forms: measurePower(second ? together(first, second) : first, scene, passive),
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
