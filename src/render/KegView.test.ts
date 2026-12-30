import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KEG } from "../content/sapper";
import { DamageMeter } from "../game/DamageMeter";
import { Kegs } from "../game/heroes/sapper";
import { makeHero, makeSwarm } from "../test-support/fixtures";
import { Effects } from "./Effects";
import { KEG_FUSE, KEG_TALL, kegGeometry } from "./kegMesh";
import { KegView } from "./KegView";

const DT = 1 / 60;

/** The kegs of a sapper far away from them, the view of them, and what stands on the field and lies on the ground. */
function stage(level = 1) {
  const { swarm } = makeSwarm();
  const hero = makeHero();
  hero.position.set(0, 0, 9);
  const kegs = new Kegs({
    hero,
    swarm,
    meter: new DamageMeter(),
    baseHp: () => 100,
    level: () => level,
    area: () => 1,
    body: () => 0.5,
    open: () => false,
  });
  kegs.reset(true, "sapper", 1);
  const effects = new Effects();
  const view = new KegView(kegs, effects);
  const barrels = view.group.children.find(
    (c) => c instanceof THREE.InstancedMesh && c.geometry.hasAttribute("color"),
  );
  const mesh = barrels as THREE.InstancedMesh;
  const ground = view.group.children.at(-1) as THREE.Mesh<THREE.InstancedBufferGeometry>;
  const play = (seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      kegs.update(DT);
      view.update(false);
      effects.update(DT, 0, 9);
    }
  };
  /** Where keg `n` is drawn, and which way its head points. */
  const drawn = (n: number) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(n, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    return { at, up: new THREE.Vector3(0, 1, 0).transformDirection(m) };
  };
  return { kegs, view, mesh, ground, play, drawn, effects };
}

describe("a powder keg", () => {
  it("is 1 m across the belly, has its fuse in its head and shows its faces outward", () => {
    const g = kegGeometry();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(max.x - min.x).toBeGreaterThan(0.95);
    expect(max.x - min.x).toBeLessThan(1.1);
    expect(-min.y).toBeCloseTo(KEG_TALL / 2);
    expect(max.y).toBeCloseTo(KEG_FUSE.y, 1);
    const { position, normal } = g.attributes;
    let inward = 0;
    for (let k = 0; k < position.count; k += 3) {
      const [x, y, z] = [0, 1, 2].map((a) =>
        [k, k + 1, k + 2].reduce((sum, v) => sum + position.getComponent(v, a) / 3, 0),
      );
      const wide = Math.hypot(x, z);
      // (The staves only: the hoops have a foot, the head lies flat.)
      if (wide < 0.4 || Math.abs(normal.getY(k)) > 0.6 || Math.abs(y) > 0.55) continue;
      if (normal.getX(k) * x + normal.getZ(k) * z <= 0) inward++;
    }
    expect(inward).toBe(0);
  });
});

describe("KegView", () => {
  it("draws as many as lie there, on their feet, and nothing for the other heroes", () => {
    const { kegs, view, mesh, play, drawn } = stage();
    play(0.1);
    expect([view.group.visible, mesh.visible]).toEqual([true, false]);
    kegs.lay(3, 1, false);
    kegs.lay(-3, 1, true);
    play(2);
    expect([mesh.visible, mesh.count]).toEqual([true, 2]);
    for (const n of [0, 1]) {
      const { at, up } = drawn(n);
      expect(up.y).toBeGreaterThan(0.99);
      expect(at.x).toBeCloseTo(kegs.x[n]);
      expect(at.y).toBeCloseTo(kegs.wide(n) * KEG_TALL, 1);
    }
    view.update(true);
    expect(view.group.visible).toBe(false);
    kegs.reset(false, "commander", 1);
    view.update(false);
    expect(view.group.visible).toBe(false);
  });

  it("flies through the air when it is thrown, and rolls on its side when it is kicked", () => {
    const { kegs, play, drawn } = stage();
    kegs.lay(4, 0, false, 0, 0);
    play(KEG.hop / 2);
    expect(drawn(0).at.x).toBeCloseTo(2, 0);
    expect(drawn(0).at.y).toBeGreaterThan(1.2);
    play(KEG.hop);
    expect(drawn(0).at.x).toBeCloseTo(4);
    kegs.state[0] = 2;
    kegs.vx[0] = KEG.kick.speed;
    play(0.4);
    expect(Math.abs(drawn(0).up.y)).toBeLessThan(0.1);
    expect(Math.abs(drawn(0).up.x)).toBeLessThan(0.1);
    expect(drawn(0).at.x).toBeGreaterThan(6);
  });

  it("marks every keg on the ground, and lays a fuse where one would light the next", () => {
    const { kegs, ground, play } = stage();
    for (const x of [0, 3, 6]) kegs.lay(x, 0, false);
    kegs.lay(0, -20 + KEG.leash / 2, false);
    play(1);
    // Four rings; the first three hang together by two fuses, the last lies by itself.
    expect(ground.geometry.instanceCount).toBe(4 + 2);
  });

  it("shows a whole chain and what it scatters without a bad number", () => {
    const { kegs, mesh, play, effects } = stage(KEG.bomblets.from);
    for (let k = 0; k < KEG.most; k++) kegs.lay((k % 5) * 2.5, Math.floor(k / 5) * 3, k === 3);
    play(1);
    kegs["light"](0, 0, 2, false);
    let most = 0;
    for (let t = 0; t < 3; t += DT) {
      play(DT);
      most = Math.max(most, mesh.count);
      expect(mesh.instanceMatrix.array.every((v) => Number.isFinite(v))).toBe(true);
    }
    expect(kegs.count).toBe(0);
    expect(most).toBeGreaterThan(KEG.most);
    for (const child of effects.group.children) {
      const a0 = (child as THREE.Mesh).geometry?.getAttribute("a0") as
        THREE.InterleavedBufferAttribute | undefined;
      expect(a0?.data.array.every((v) => Number.isFinite(v)) ?? true).toBe(true);
    }
  });
});
