import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BONES, FEAST, SCHOOL_IDS, SCHOOLS } from "../content/schools";
import type { BonePlates } from "../game/schools/BonePlates";
import type { Feast } from "../game/schools/Feast";
import type { Flags } from "../game/schools/Flags";
import { enemy, field, go, type Field } from "../test-support/schools";
import { SchoolView } from "./SchoolView";

const viewOf = ({ session, swarm }: Field) => new SchoolView(session, swarm);
const draw = (view: SchoolView, { session, hero }: Field, hidden = false) =>
  view.update(session["parts"].time.value, hero.position, hidden);

/** How many instances of each mesh of the view are drawn. */
function drawn(view: SchoolView): number[] {
  const counts: number[] = [];
  view.group.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (mesh.isInstancedMesh) counts.push(mesh.visible ? mesh.count : 0);
  });
  return counts;
}

describe("流派 on the field", () => {
  it("shows nothing for who goes his own way, and nothing where the rule rests", () => {
    const run = field(undefined);
    const view = viewOf(run);
    draw(view, run);
    expect(view.group.visible).toBe(false);
    const flags = field("flags");
    const other = viewOf(flags);
    draw(other, flags);
    expect(other.group.visible).toBe(true);
    draw(other, flags, true);
    expect(other.group.visible).toBe(false);
  });

  it("draws every school through some seconds of a walk", () => {
    for (const id of SCHOOL_IDS) {
      const run = field(id);
      const view = viewOf(run);
      for (let k = 0; k < 6; k++) enemy(run, 3 + k, 1);
      for (let k = 0; k < 8; k++) {
        go(run, Math.cos(k), Math.sin(k), 1);
        draw(view, run);
      }
      expect([SCHOOLS[id].name, view.group.children.length]).toEqual([
        SCHOOLS[id].name,
        id === "guards" ? 0 : 1,
      ]);
    }
  });

  it("shows what the rule has: a flag for each, a cord between them, the plates, the barrels and their signs", () => {
    const flags = field("flags");
    const flagView = viewOf(flags);
    go(flags, 1, 0, 11 / flags.hero.speed);
    draw(flagView, flags);
    const { length } = (flags.session.school as Flags).flags;
    expect(length).toBeGreaterThan(1);
    // (Poles, and cloths of the game's own; none of the player's.)
    expect(drawn(flagView)).toEqual([length, length, 0]);

    const bones = field("bones");
    const boneView = viewOf(bones);
    (bones.session.school as BonePlates).plates = BONES.more;
    draw(boneView, bones);
    expect(drawn(boneView)).toEqual([BONES.more]);

    const feast = field("feast");
    const feastView = viewOf(feast);
    go(feast, 0, 0, FEAST.first + 0.2);
    draw(feastView, feast);
    expect((feast.session.school as Feast).barrels).toHaveLength(1);
    expect(drawn(feastView)).toEqual([1, 1]);
  });

  it("has signs rise over whoever sleeps, and none over the others", () => {
    const run = field("requiem");
    const view = viewOf(run);
    const sleepers = [enemy(run, 3, 0), enemy(run, 0, 4)];
    enemy(run, -3, 0);
    draw(view, run);
    expect(drawn(view)).toEqual([0]);
    const now = run.session["parts"].time.value;
    for (const i of sleepers) run.swarm.lull(i, now + 5);
    let most = 0;
    for (let k = 0; k < 20; k++) {
      go(run, 0, 0, 0.15);
      draw(view, run);
      most = Math.max(most, ...drawn(view));
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(2);
  });

  it("changes with the run", () => {
    const run = field("flags");
    const view = viewOf(run);
    draw(view, run);
    const [before] = view.group.children;
    run.session.restart(undefined, "commander", "graveyard", false);
    draw(view, run);
    expect(view.group.children).not.toContain(before);
    expect(view.group.visible).toBe(false);
  });
});
