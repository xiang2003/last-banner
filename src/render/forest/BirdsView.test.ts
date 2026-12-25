import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { STAGES } from "../../content/stages";
import { groundTaken } from "../../game/forest/taken";
import { birdsNear, BirdsView } from "./BirdsView";

const taken = groundTaken(STAGES.forest)!;
/** The view as the forest's field has it. */
function inForest(): BirdsView {
  const view = new BirdsView();
  view.use(taken);
  return view;
}
const shown = (view: BirdsView) => (view.group.children[0] as THREE.InstancedMesh).count;

describe("the birds of the forest", () => {
  it("sit in the same places every time, none where a run begins", () => {
    const birds = birdsNear(0, 0, 40, taken);
    expect(birds).toEqual(birdsNear(0, 0, 40, taken));
    expect(birds.length).toBeGreaterThan(15);
    expect(Math.min(...birds.map(({ x, z }) => Math.hypot(x, z)))).toBeGreaterThan(3.6);
  });

  it("fly up as the hero comes near, the whole flock, and stay away", () => {
    const view = inForest();
    const [first] = birdsNear(0, 0, 20, taken);
    const flock = birdsNear(0, 0, 20, taken).filter((b) => b.flock === first.flock).length;
    const [x, z] = [first.x + 8, first.z];
    view.update(x, z, 0, true);
    const before = shown(view);
    // (A step short of looking round anew, so that the same birds are drawn.)
    view.update(first.x + 5.2, first.z, 1, true);
    const near = birdsNear(first.x + 8, first.z, 20, taken).length;
    expect(before).toBe(Math.min(48, near));
    view.update(first.x + 2, first.z, 2, true);
    view.update(first.x + 2, first.z, 6, true);
    const left = birdsNear(first.x + 2, first.z, 20, taken).filter((b) => b.flock === first.flock);
    expect(left).toHaveLength(flock);
    expect(shown(view)).toBeLessThanOrEqual(birdsNear(first.x + 2, first.z, 20, taken).length - flock);
  });

  it("are not seen in the tower, nor in other lands", () => {
    const view = inForest();
    view.update(0, 0, 0, false);
    expect(view.group.visible).toBe(false);
    view.update(0, 0, 0, true);
    expect(view.group.visible).toBe(true);
    view.use(groundTaken(STAGES.graveyard));
    view.update(0, 0, 0, true);
    expect(view.group.visible).toBe(false);
  });
});
