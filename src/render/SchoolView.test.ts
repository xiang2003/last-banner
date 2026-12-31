import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BOMB, BONES, FEAST, FORGE, PENANCE, SCHOOL_IDS, SCHOOLS, WHEEL } from "../content/schools";
import type { BonePlates } from "../game/schools/BonePlates";
import type { DraggedBomb } from "../game/schools/DraggedBomb";
import type { Feast } from "../game/schools/Feast";
import type { Flags } from "../game/schools/Flags";
import type { Forge } from "../game/schools/Forge";
import type { Penance } from "../game/schools/Penance";
import type { Resolve } from "../game/schools/Resolve";
import type { Stitched } from "../game/schools/Stitched";
import type { Wheel } from "../game/schools/Wheel";
import { enemy, field, go, type Field } from "../test-support/schools";
import { RING } from "./schools/rings";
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
        id === "guards" || id === "anthem" ? 0 : 1,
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

const meshes = (view: SchoolView) => {
  const found: THREE.Mesh[] = [];
  view.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh);
  });
  return found;
};
/** Which rings lie there (RING), and what each of them says. */
const rings = (view: SchoolView) =>
  meshes(view).flatMap(({ geometry }) => {
    const { aAt, aLook } = geometry.attributes;
    const n = (geometry as THREE.InstancedBufferGeometry).instanceCount;
    return aAt ? Array.from({ length: n }, (_, k) => [aAt.getW(k), aLook.getX(k)]) : [];
  });

describe("the second ten on the field", () => {
  it("a crown of thorns fills with the pain, and the blood beats by how deep he is in", () => {
    const run = field("penance");
    const view = viewOf(run);
    (run.session.school as Penance).pain = PENANCE.every / 2;
    draw(view, run);
    expect(rings(view)).toEqual([[RING.thorns, 0.5]]);
    const other = field("blood");
    const blood = viewOf(other);
    draw(blood, other);
    const few = drawn(blood)[0];
    other.hero.hp = other.hero.maxHp * 0.1;
    other.session.update(1 / 60, { x: 0, z: 0 });
    draw(blood, other);
    expect(rings(blood)).toEqual([[RING.blood, 3]]);
    expect(drawn(blood)[0]).toBe(few * 3);
  });

  it("the iron lies there, goes with him, and the hammer comes out only while he works", () => {
    const run = field("forge");
    const view = viewOf(run);
    const rule = run.session.school as Forge;
    go(run, 0, 0, FORGE.first + 0.1);
    rule.ingots.push({ x: 9, z: 9, age: 1 }, { x: 8, z: 9, age: 1 });
    rule.carried = 4;
    draw(view, run);
    // (The ingots, the anvil, the hammer and the sign.)
    expect(drawn(view)).toEqual([6, 1, 0, 1]);
    run.hero.position.set(rule.anvil!.x, 0, rule.anvil!.z);
    go(run, 0, 0, 0.1);
    draw(view, run);
    expect(drawn(view).slice(1)).toEqual([1, 1, 0]);
  });

  it("the light runs from everyone who lends it, and only while it gathers", () => {
    const run = field("resolve");
    const view = viewOf(run);
    const rule = run.session.school as Resolve;
    enemy(run, 5, 0);
    draw(view, run);
    expect(drawn(view)).toEqual([0, 0]);
    for (let k = 0; k < 600 && rule.gathered < 0.5; k++) run.session.update(1 / 60, { x: 0, z: 0 });
    draw(view, run);
    expect(drawn(view)).toEqual([1, rule.lenders.length]);
    expect(rule.lenders.length).toBeGreaterThan(0);
  });

  it("a lit bomb blinks inside the ring of its blast; the rope goes with it", () => {
    const run = field("bomb");
    const view = viewOf(run);
    go(run, 1, 0, 2);
    draw(view, run);
    expect(rings(view)).toEqual([]);
    expect(drawn(view)[0]).toBe(1);
    (run.session.school as DraggedBomb).ball!.fuse = BOMB.fuse / 2;
    draw(view, run);
    expect(rings(view)).toEqual([[RING.fuse, 0.5]]);
    expect(drawn(view)[2]).toBe(2);
  });

  it("coins fall one after the other, and fire burns round the wheel as long as it lasts", () => {
    const run = field("wheel");
    const view = viewOf(run);
    const rule = run.session.school as Wheel;
    enemy(run, 3, 0);
    rule["pay"]("gold");
    rule["pay"]("fire");
    draw(view, run);
    const [first] = drawn(view);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(WHEEL.gold.coins);
    expect(rings(view)).toEqual([[RING.flames, 1]]);
    go(run, 0, 0, WHEEL.fire.seconds + 0.1);
    draw(view, run);
    expect(rings(view)).toEqual([]);
    expect(drawn(view)).toEqual([0]);
  });

  it("has the shape of whoever fell last ready before the creature rises in it", () => {
    const run = field("stitched");
    const view = viewOf(run);
    draw(view, run);
    expect(view.prepare()).toBe(true);
    expect(view.prepare()).toBe(false);
    (run.session.school as Stitched).last = 0;
    expect(view.prepare()).toBe(true);
    expect(view.prepare()).toBe(false);
  });
});
