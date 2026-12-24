import * as THREE from "three";
import { SPOTS } from "../../content/campGround";
import type { FestivalId } from "../../content/festivals";
import { painted } from "./solids";

/** What falls is seen within this much of the ground round the hero, and comes from this high (m). */
const WIDE = 30;
const DEEP = 26;
const HIGH = 9;

/** A number of its own (0–1) for the `k`th of many. */
const own = (k: number, salt: number): number => {
  const s = Math.sin(k * 12.9898 + salt * 78.233 + 1) * 43758.5453;
  return s - Math.floor(s);
};
/** `v`, by whole spans, to within half a span of `round`. */
const near = (v: number, round: number, span: number) =>
  round - span / 2 + THREE.MathUtils.euclideanModulo(v - round + span / 2, span);

/** Many small bits in plain colours, each one's place following from the time alone. One draw call. */
abstract class Bits {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  protected readonly o = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(count: number, geometry: THREE.BufferGeometry, colors: readonly number[]) {
    const material = new THREE.MeshBasicMaterial({ vertexColors: geometry.hasAttribute("color") });
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    for (let k = 0; k < count; k++) this.tint(k, colors[k % colors.length]);
  }

  /** `x`, `z`: where the hero is. */
  update(now: number, x: number, z: number): void {
    const { mesh, o } = this;
    for (let k = 0; k < mesh.count; k++) {
      this.place(k, now, x, z);
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  protected tint(k: number, color: number): void {
    this.mesh.setColorAt(k, this.color.setHex(color));
  }

  /** Put `o` where the `k`th bit is now. */
  protected abstract place(k: number, now: number, x: number, z: number): void;
}

const speck = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Coming down all over the camp: snow, petals, leaves. (`speed` below 0: going up.) */
class Falling extends Bits {
  constructor(
    count: number,
    geometry: THREE.BufferGeometry,
    colors: readonly number[],
    /** m/s down, m to either side, how fast it tumbles (radians/s), m/s along with the wind. */
    private readonly way: { speed: number; sway: number; spin: number; wind: number },
  ) {
    super(count, geometry, colors);
  }

  protected place(k: number, now: number, x: number, z: number): void {
    const { o, way } = this;
    const pace = way.speed * (0.75 + 0.5 * own(k, 3));
    const down = THREE.MathUtils.euclideanModulo((now * pace) / HIGH + own(k, 2), 1);
    const drift = way.sway * Math.sin(now * (0.8 + own(k, 4)) + k);
    o.position.set(
      near(own(k, 0) * WIDE + now * way.wind + drift, x, WIDE),
      HIGH * (1 - down),
      near(own(k, 1) * DEEP + drift * 0.5, z, DEEP),
    );
    o.rotation.set(way.spin * now * (0.6 + own(k, 5)), k + way.spin * now * 0.4, 0);
    // (Neither the sky's edge nor the ground makes them pop.)
    o.scale.setScalar(Math.min(1, down * 12, (1 - down) * 14) * (0.75 + 0.5 * own(k, 6)));
  }
}

/** Hanging about in the camp: fireflies, will-o'-the-wisps. */
class Hovering extends Bits {
  constructor(
    count: number,
    geometry: THREE.BufferGeometry,
    colors: readonly number[],
    /** How far from its place each strays (m), how fast, and how dark it gets in between (0–1). */
    private readonly way: { strays: number; pace: number; dims: number },
  ) {
    super(count, geometry, colors);
  }

  protected place(k: number, now: number): void {
    const { o, way } = this;
    const a = own(k, 0) * Math.PI * 2;
    const out = 0.35 + 0.65 * Math.sqrt(own(k, 1));
    const t = now * way.pace * (0.7 + 0.6 * own(k, 2)) + k * 1.9;
    o.position.set(
      Math.cos(a) * out * 11.5 + way.strays * Math.sin(t),
      0.9 + 0.35 * Math.sin(t * 1.7) + own(k, 3) * 0.9,
      Math.sin(a) * out * 10 + way.strays * Math.cos(t * 0.8),
    );
    o.rotation.set(0, t, 0.2 * Math.sin(t * 2));
    const glows = 0.5 + 0.5 * Math.sin(now * (1.6 + own(k, 4)) + k * 2.7);
    o.scale.setScalar(1 - way.dims * (1 - glows));
  }
}

/** Birds or bats: a body's two wings beat, and all of them go round over the camp. */
class Flying extends Bits {
  constructor(
    count: number,
    span: number,
    colors: readonly number[],
    private readonly pace: number,
  ) {
    // (A wing: broad at the body, pointed at its tip.)
    const wing = new THREE.ConeGeometry(span * 0.42, span * 1.3, 4).rotateZ(-Math.PI / 2).scale(1, 0.16, 1);
    super(count * 2, wing.translate(span * 0.6, 0, 0), colors);
  }

  protected place(k: number, now: number): void {
    const { o } = this;
    const bird = k >> 1;
    const left = k % 2 === 1;
    const t = now * this.pace * (0.8 + 0.4 * own(bird, 0)) + bird * 2.3;
    const r = 4.5 + 4 * own(bird, 1) + 1.2 * Math.sin(t * 1.3);
    const turn = own(bird, 2) > 0.5 ? 1 : -1;
    o.position.set(
      Math.cos(t * turn) * r,
      2.6 + own(bird, 3) + 0.4 * Math.sin(t * 3),
      Math.sin(t * turn) * r * 0.8 - 1,
    );
    const beat = 0.75 * Math.sin(now * (13 + 4 * own(bird, 4)) + bird);
    // (Along the circle; the second wing is the first turned about.)
    o.rotation.set(0, -t * turn + (left ? Math.PI : 0), beat, "YXZ");
  }
}

/** Shooting stars, one after the other. */
class Streaking extends Bits {
  constructor(count: number, colors: readonly number[]) {
    super(count, speck(2.6, 0.06, 0.06), colors);
  }

  protected place(k: number, now: number, x: number, z: number): void {
    const { o } = this;
    const every = 3.4;
    const t = now / every + k / this.mesh.count;
    const turn = Math.floor(t);
    const age = Math.min(1, (t - turn) * 3.2);
    const [side, up] = [own(k + turn * 7, 0), own(k + turn * 7, 1)];
    o.position.set(x - 9 + side * 20 + age * 7, 5.6 + up * 1.4 - age * 3, z - 3 + up * 5);
    o.rotation.set(0, 0, -0.4);
    const bright = Math.sin(Math.PI * age);
    o.scale.set(Math.max(1e-3, bright), Math.max(1e-3, bright), Math.max(1e-3, bright));
  }
}

const SHELLS = 3;
const SPARKS = 34;

/** Fireworks over the camp: each shell goes up, bursts into a ball of sparks, and these come down. */
class Bursting extends Bits {
  private readonly shown = Array.from({ length: SHELLS }, () => -1);

  constructor(private readonly colors: readonly number[]) {
    super(SHELLS * SPARKS, speck(0.13, 0.13, 0.13), colors);
  }

  override update(now: number, x: number, z: number): void {
    let changed = false;
    for (let shell = 0; shell < SHELLS; shell++) {
      const turn = Math.floor(now / 3 + shell / SHELLS);
      if (this.shown[shell] === turn) continue;
      this.shown[shell] = turn;
      changed = true;
      const color = this.colors[Math.floor(own(shell + turn * 5, 7) * this.colors.length)];
      for (let k = 0; k < SPARKS; k++) this.tint(shell * SPARKS + k, k % 4 ? color : 0xfff4d0);
    }
    if (changed) this.mesh.instanceColor!.needsUpdate = true;
    super.update(now, x, z);
  }

  protected place(k: number, now: number, x: number, z: number): void {
    const { o } = this;
    const shell = Math.floor(k / SPARKS);
    const spark = k % SPARKS;
    const t = now / 3 + shell / SHELLS;
    const turn = Math.floor(t);
    const age = t - turn;
    const [cx, cz] = [x + (own(shell + turn * 5, 0) - 0.5) * 17, z - 4.5 + own(shell + turn * 5, 1) * 3];
    const rises = 0.22;
    if (age < rises) {
      const k2 = age / rises;
      o.position.set(cx, 0.8 + 3.7 * k2 * (2 - k2) - (spark % 6) * 0.12, cz);
      o.scale.setScalar(spark < 6 ? 0.9 - spark * 0.12 : 0);
      return;
    }
    const a = (age - rises) / (1 - rises);
    const up = 1 - (2 * (spark + 0.5)) / SPARKS;
    const round = spark * 2.39996;
    const out = 2.1 * (1 - Math.exp(-4.5 * a)) * (spark % 4 ? 1 : 0.55);
    const flat = Math.sqrt(1 - up * up);
    o.position.set(
      cx + Math.cos(round) * flat * out,
      4.5 + up * out - 1.6 * a * a,
      cz + Math.sin(round) * flat * out,
    );
    o.rotation.set(a * 5, spark, 0);
    o.scale.setScalar(Math.max(0, 1 - a) ** 0.7);
  }
}

/** Seconds that a gift's paper and ribbons fly about. */
const CHEER = 1.9;

/** A gift is opened: paper and ribbons fly out of it. */
export class Cheer extends Bits {
  private since = -Infinity;

  constructor() {
    super(46, speck(0.13, 0.03, 0.17), [0xffd860, 0xff5a48, 0x6ad0ff, 0xffffff, 0x8aff8a]);
    this.mesh.visible = false;
  }

  start(now: number): void {
    this.since = now;
  }

  override update(now: number): void {
    this.mesh.visible = now - this.since < CHEER;
    if (this.mesh.visible) super.update(now, 0, 0);
  }

  protected place(k: number, now: number): void {
    const { o } = this;
    const { x, z } = SPOTS.gift;
    const age = (now - this.since) / CHEER;
    const a = own(k, 0) * Math.PI * 2;
    const out = (0.6 + 2.2 * own(k, 1)) * (1 - Math.exp(-3 * age));
    const high = 1.9 + 2.4 * own(k, 2);
    o.position.set(
      x + 0.7 + Math.cos(a) * out,
      0.6 + 4 * high * age * (1 - age),
      z + 0.8 + Math.sin(a) * out,
    );
    o.rotation.set(age * 14 + k, k, age * 9);
    o.scale.setScalar(Math.min(1, (1 - age) * 5));
  }
}

const skyLantern = () => {
  const paper = painted(new THREE.CylinderGeometry(0.27, 0.19, 0.46, 7), 0xffa850);
  const { position, color } = paper.attributes;
  const bright = new THREE.Color(0xffeaa8);
  // Brighter toward the flame.
  for (let v = 0; v < position.count; v++) if (position.getY(v) < 0) bright.toArray(color.array, v * 3);
  return paper;
};
const flame = (size: number) =>
  painted(new THREE.ConeGeometry(size, size * 2.6, 6).translate(0, size * 1.3, 0), 0xffffff);

const SNOWFLAKE = { speed: 1.35, sway: 0.5, spin: 1, wind: 0.5 };
const PETAL = { speed: 0.95, sway: 0.9, spin: 2.6, wind: 0.9 };

/** What is in the air on each festival. */
const AIRS: Readonly<Record<FestivalId, () => Bits[]>> = {
  spring: () => [
    new Bursting([0xff5a40, 0xffd24a, 0x7ad8ff, 0xff8ad0, 0x9aff8a]),
    new Falling(26, speck(0.12, 0.02, 0.12), [0xd83a2a, 0xe8b040], PETAL),
  ],
  lanterns: () => [
    new Falling(20, skyLantern(), [0xffffff, 0xffe0c0, 0xffd0a0], {
      speed: -0.62,
      sway: 0.7,
      spin: 0,
      wind: 0.25,
    }),
  ],
  blossom: () => [new Falling(85, speck(0.14, 0.03, 0.1), [0xf8b8d0, 0xffdce8, 0xe898b8], PETAL)],
  boats: () => [
    new Falling(26, speck(0.18, 0.02, 0.08), [0x8ab858, 0x6a9a44, 0xc8d070], { ...PETAL, speed: 0.75 }),
    new Hovering(16, speck(0.08, 0.08, 0.08), [0xe8ff8a], { strays: 1.1, pace: 0.6, dims: 1 }),
  ],
  bridge: () => [
    new Streaking(3, [0xffffff, 0xd8e8ff, 0xfff0c0]),
    new Flying(8, 0.42, [0xe8eeff, 0xe8eeff, 0x4a68b8, 0x4a68b8], 0.55),
    new Hovering(18, speck(0.08, 0.08, 0.08), [0xb8d8ff, 0xfff0b0], { strays: 1, pace: 0.5, dims: 1 }),
  ],
  ghosts: () => [
    new Hovering(15, flame(0.17), [0x4ad8d0, 0x8af0e0, 0x3aa8c8], { strays: 1.8, pace: 0.45, dims: 0.55 }),
  ],
  moon: () => [
    new Falling(55, speck(0.08, 0.03, 0.08), [0xffd860, 0xffb83c, 0xffecb0], { ...PETAL, speed: 0.7 }),
    new Hovering(12, speck(0.08, 0.08, 0.08), [0xf4ffb0], { strays: 1, pace: 0.5, dims: 1 }),
  ],
  pumpkins: () => [
    new Flying(9, 0.46, [0x7a5aa0, 0x7a5aa0, 0x5a4480, 0x5a4480], 0.85),
    new Falling(24, speck(0.17, 0.02, 0.13), [0xd8742c, 0xa84a24, 0xe0a03c], { ...PETAL, speed: 0.8 }),
  ],
  snow: () => [new Falling(150, speck(0.09, 0.09, 0.09), [0xffffff, 0xe4ecff, 0xc8d6f0], SNOWFLAKE)],
};

export const airsOf = (id: FestivalId | null): Bits[] => (id ? AIRS[id]() : []);
export type { Bits };
