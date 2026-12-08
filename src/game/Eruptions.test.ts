import { describe, expect, it } from "vitest";
import { STAGES } from "../content/stages";
import { seededRng } from "../util/rng";
import { Eruptions, LAVA_COLOR } from "./Eruptions";
import { Hazards } from "./Hazards";

const DEF = STAGES.abyss.eruptions!;

function vents(e: Eruptions, x: number, z: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  e.forEachVent(x, z, r, (vx, vz) => out.push([vx, vz]));
  return out;
}

describe("Eruptions", () => {
  it("has no vents on a stage without lava", () => {
    const e = new Eruptions();
    e.use(STAGES.graveyard.eruptions);
    expect(vents(e, 0, 0, 50)).toEqual([]);
    const hazards = new Hazards();
    for (let t = 0; t < 30; t += 0.1) e.update(0.1, t, 0.5, 0, 0, hazards, seededRng(1));
    expect(hazards.list).toHaveLength(0);
  });

  it("puts the vents in the same places every run, about `density` per cell, none at the start", () => {
    const a = new Eruptions();
    const b = new Eruptions();
    a.use(DEF);
    b.use(DEF);
    const found = vents(a, 30, -20, 60);
    expect(vents(b, 30, -20, 60)).toEqual(found);
    const cells = (Math.PI * 60 * 60) / (DEF.cell * DEF.cell);
    expect(found.length / cells).toBeGreaterThan(DEF.density * 0.7);
    expect(found.length / cells).toBeLessThan(DEF.density * 1.3);
    for (const [x, z] of vents(a, 0, 0, 10)) expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(5);
  });

  it("erupts vents near the hero after the first wait, each a warned circle, never one twice", () => {
    const e = new Eruptions();
    e.use(DEF);
    const hazards = new Hazards();
    const rng = seededRng(2);
    let t = 0;
    while (hazards.list.length === 0 && t < 10) {
      e.update(0.1, t, 0, 40, 40, hazards, rng);
      t += 0.1;
    }
    expect(t).toBeCloseTo(DEF.every[0], 0);
    expect(hazards.list).toHaveLength(DEF.vents[0]);
    const h = hazards.list[0];
    expect([h.role, h.shape, h.color]).toEqual(["strike", "circle", LAVA_COLOR]);
    expect(h.at - h.born).toBeCloseTo(DEF.warn);
    expect(Math.hypot(h.x - 40, h.z - 40)).toBeLessThanOrEqual(DEF.reach);

    const all = new Hazards();
    const n = e.erupt(0, 40, 40, Infinity, 10, all, rng);
    expect(n).toBe(vents(e, 40, 40, DEF.reach).length);
    expect(new Set(all.list.map((s) => `${s.x},${s.z}`)).size).toBe(n);
  });

  it("erupts more vents, harder, as the final boss nears", () => {
    const e = new Eruptions();
    e.use(DEF);
    const hazards = new Hazards();
    e.update(DEF.every[0], 0, 1, 40, 40, hazards, seededRng(3));
    expect(hazards.list).toHaveLength(DEF.vents[1]);
    expect(hazards.list[0].damage).toBe(DEF.damage[1]);
  });
});
