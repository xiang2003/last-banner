import * as THREE from "three";
import { PIPS, TOPS } from "./dieFaces";
import type { VfxUniforms } from "./InstanceRing";
import { toneOf, type Tone } from "./palette";
import { Ribbons } from "./Ribbons";
import { COMMON, ON_SCREEN } from "./shaders";
import { SPARK, sparkLook, type SparkLook, type Sparks } from "./Sparks";

/** Places a trail remembers. */
const POINTS = 16;
/** Seconds between two of them, at least (a 144 Hz screen must not shorten every trail). */
const SAMPLE = 1 / 75;
/** Shots in the air at once, over all looks. */
const CAPACITY = 200;
/** Of each solid shape. */
const BODIES = 96;
/** Where a shot waits before its first placing, out of sight. */
const NOWHERE = -50;

type Body =
  | "arrow"
  | "axe"
  | "shield"
  | "spiked"
  | "blade"
  | "flask"
  | "tornado"
  | "skull"
  | "link"
  | "die"
  | "bomb"
  | "dragon"
  | "scale";

interface ShotStyle {
  /** A solid shape, turned and sized by whoever flies it. */
  body?: Body;
  /** A boiling ball (m across). */
  ball?: number;
  hole?: number;
  /** The light round it (m across). */
  halo: number;
  /** Half the width of its trail (m), and how long the trail lasts (seconds). */
  trail: number;
  span: number;
  /** What falls off it, and every how many metres. */
  shed?: (tone: Tone) => SparkLook;
  every?: number;
  /** How it tumbles by itself (radians a second). */
  tumble?: number;
  /** It spins too fast to see: the disc its edge draws (m across, at scale 1). */
  disc?: number;
  /** Its body keeps the colours it was painted with; the shot's own tints the rest. */
  painted?: boolean;
  /** Its body in this colour, whatever the shot's own is. */
  tint?: number;
}

const ember = (tone: Tone) =>
  sparkLook({ color: tone.bright, endColor: tone.deep, life: 0.45, size: 0.13, endSize: 0.04, gravity: -2 });
const twinkle = (tone: Tone) =>
  sparkLook({
    shape: SPARK.star,
    color: tone.bright,
    endColor: tone.base,
    life: 0.4,
    size: 0.34,
    endSize: 0.1,
  });
const drip = (tone: Tone) =>
  sparkLook({ color: tone.base, endColor: tone.deep, life: 0.4, size: 0.12, gravity: 9, solid: true });
/** How what falls off a shot strays from its path, either way. */
const jitter = () => (Math.random() - 0.5) * 1.6;

/** The things that fly. */
export const SHOTS = {
  /** A fireball: boiling, trailing flame. */
  fireball: { ball: 0.78, halo: 2.3, trail: 0.32, span: 0.2, shed: ember, every: 0.16 },
  /** A bomblet or an ember thrown from a blast. */
  ember: { ball: 0.42, halo: 1.3, trail: 0.17, span: 0.18, shed: ember, every: 0.3 },
  /** A rocket of 沖天煙火: a small head, a long tail that glitters. */
  rocket: { ball: 0.34, halo: 1.2, trail: 0.13, span: 0.3, shed: twinkle, every: 0.55 },
  missile: { ball: 0.5, halo: 1.6, trail: 0.22, span: 0.27, shed: twinkle, every: 0.4 },
  /** Half of a split missile. */
  splinter: { ball: 0.34, halo: 1.1, trail: 0.14, span: 0.2, shed: twinkle, every: 0.6 },
  /** Ball lightning. */
  storm: { ball: 0.95, halo: 3, trail: 0.3, span: 0.16, shed: twinkle, every: 0.4 },
  /** A black hole. */
  hole: { hole: 1.9, halo: 4.6, trail: 0.4, span: 0.2, shed: twinkle, every: 0.4 },
  flask: { body: "flask", halo: 0.9, trail: 0.13, span: 0.18, shed: drip, every: 0.3, tumble: 11 },
  axe: { body: "axe", halo: 0, trail: 0.16, span: 0.2, disc: 1.5, painted: true },
  shield: { body: "shield", halo: 1.3, trail: 0.42, span: 0.24 },
  spikedShield: { body: "spiked", halo: 1.3, trail: 0.46, span: 0.2 },
  blade: { body: "blade", halo: 1, trail: 0.3, span: 0.26 },
  /** 噬血龍捲's funnel, standing on the ground (about 1.7 m across at scale 1). */
  tornado: { body: "tornado", halo: 3, trail: 0, span: 0.2, shed: ember, every: 0.35, painted: true },
  /** 貪食冥蛇: its skull, and one of the bones behind it (each about 0.6 m long). */
  serpentHead: { body: "skull", halo: 1.8, trail: 0, span: 0.2, shed: drip, every: 0.4, painted: true },
  serpentLink: { body: "link", halo: 0.95, trail: 0, span: 0.2, shed: drip, every: 2.5, painted: true },
  /** 筆走龍蛇: a dragon's head of ink, and one of the scales behind it (each about 0.6 m long). */
  inkDragon: { body: "dragon", halo: 2, trail: 0.16, span: 0.3, painted: true },
  inkScale: { body: "scale", halo: 1, trail: 0, span: 0.2, painted: true },
  /** 命運骰子: a die of bone, of gold (豹子) and of lead (灌鉛骰); and 巨骰, of jade. */
  die: { body: "die", halo: 0.9, trail: 0.2, span: 0.2, painted: true },
  goldDie: { body: "die", halo: 1.1, trail: 0.22, span: 0.2, tint: 0xffc94a },
  leadDie: { body: "die", halo: 0.9, trail: 0.2, span: 0.2, tint: 0x9cb4e0 },
  giantDie: { body: "die", halo: 0, trail: 0, span: 0.2, tint: 0x8af0c4 },
  crownDie: { body: "die", halo: 0, trail: 0, span: 0.2, tint: 0xffc94a },
  /** 震天雷: a shell of iron, its fuse burning (about 0.8 m across). */
  shell: {
    body: "bomb",
    halo: 1.7,
    trail: 0.17,
    span: 0.22,
    shed: ember,
    every: 0.2,
    tumble: 7,
    painted: true,
  },
  /** A soldier's arrow, axe or bullet. */
  arrow: { body: "arrow", halo: 0, trail: 0.07, span: 0.12 },
  /** 鹿角弓手's, heavy enough to go through a whole line and take somebody along. */
  heavyArrow: { body: "arrow", halo: 0.8, trail: 0.15, span: 0.26 },
} as const satisfies Record<string, ShotStyle>;

export type ShotLook = keyof typeof SHOTS;

/** One thing in flight. Whoever fires it moves it by its `position`, `rotation` and `scale`. */
export class Shot extends THREE.Object3D {
  style: ShotStyle = SHOTS.arrow;
  tone: Tone = toneOf(0xffffff);
  shed: SparkLook | null = null;
  live = false;
  /** Its last places (x, y, z, time), newest first. */
  readonly trail = new Float32Array(POINTS * 4);
  points = 0;
  walked = 0;
  readonly seed = Math.random();
}

/** Paint a part of a body one colour (multiplied by the shot's own tint). */
function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const part = g.index ? g.toNonIndexed() : g;
  part.deleteAttribute("uv");
  const c = new THREE.Color(hex);
  const n = part.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) colors.set([c.r, c.g, c.b], k * 3);
  part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return part;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const total = parts.reduce((n, p) => n + p.attributes.position.count, 0);
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const out = new Float32Array(total * 3);
    let at = 0;
    for (const p of parts) {
      out.set(p.attributes[name].array as Float32Array, at);
      at += p.attributes[name].count * 3;
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  for (const p of parts) p.dispose();
  return g;
}

/** A flat outline given thickness, lying in the ground plane. */
function plate(outline: [number, number][], thick: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, steps: 1 }).translate(
    0,
    0,
    -thick / 2,
  );
}

/** An axe's head: a broad curved edge on one side of the haft, `reach` from it. */
function axeHead(side: 1 | -1, reach: number, thick: number): THREE.BufferGeometry {
  const edge: [number, number][] = [[0.05 * side, 0.44]];
  for (let k = 0; k <= 6; k++) {
    const a = 0.95 - (k / 6) * 1.9;
    edge.push([side * (0.1 + Math.cos(a) * reach), 0.32 + Math.sin(a) * reach * 0.95]);
  }
  edge.push([0.05 * side, 0.2]);
  return plate(edge, thick).rotateX(-Math.PI / 2);
}

/** A kite shield's outline, its point down. */
function kite(k: number): [number, number][] {
  return [
    [0, 0.5],
    [0.36, 0.42],
    [0.4, 0.02],
    [0.22, -0.34],
    [0, -0.55],
    [-0.22, -0.34],
    [-0.4, 0.02],
    [-0.36, 0.42],
  ].map(([x, y]) => [x * k, y * k]);
}

/** A shield standing on edge, its face along +x (outward, as the ring turns it). */
function shieldParts(spiked: boolean): THREE.BufferGeometry[] {
  const parts = [
    paint(plate(kite(1.05), 0.1).rotateY(Math.PI / 2), 0xffffff),
    paint(plate(kite(0.82), 0.14).rotateY(Math.PI / 2), 0x5a6478),
    paint(new THREE.BoxGeometry(0.18, 0.66, 0.1).translate(0.02, 0, 0), 0xffffff),
    paint(new THREE.BoxGeometry(0.18, 0.1, 0.5).translate(0.02, 0.12, 0), 0xffffff),
  ];
  if (!spiked) return parts;
  for (const [y, z] of [
    [0.3, 0.24],
    [0.3, -0.24],
    [-0.1, 0.2],
    [-0.1, -0.2],
  ]) {
    const spike = new THREE.ConeGeometry(0.09, 0.42, 4).rotateZ(-Math.PI / 2);
    parts.push(paint(spike.translate(0.26, y, z), 0xfff0e0));
  }
  return parts;
}

/** Open hoops, wider the higher they hang and each turned against the last: a funnel once it spins. */
function funnel(): THREE.BufferGeometry[] {
  return Array.from({ length: 7 }, (_, k) => {
    const hoop = new THREE.TorusGeometry(0.3 + 0.2 * k, 0.05 + 0.012 * k, 4, 12, 4.6);
    hoop.rotateX(Math.PI / 2 + 0.09).rotateY(k * 2.1);
    return paint(hoop.translate(0, 0.12 + 0.36 * k, 0), k % 3 === 1 ? 0xffc8b8 : k % 3 ? 0xe0484c : 0xa82838);
  });
}

const BONE = 0xe4ffc0;
const OLD_BONE = 0x9ce070;
const VENOM = 0x54e028;
const SOCKET = 0x14280c;
const GLARE = 0xf8ff70;

/** A serpent's skull along its local −Z: a broad brow, sunken eyes that glow, the jaws open, horns swept back. */
function skull(): THREE.BufferGeometry[] {
  return [
    paint(new THREE.BoxGeometry(0.6, 0.32, 0.44).translate(0, 0.1, 0.18), BONE),
    paint(
      new THREE.CylinderGeometry(0.2, 0.42, 0.56, 4, 1)
        .rotateY(Math.PI / 4)
        .rotateX(-Math.PI / 2)
        .scale(1, 0.5, 1)
        .translate(0, 0.12, -0.3),
      BONE,
    ),
    paint(new THREE.BoxGeometry(0.1, 0.06, 0.6).translate(0, 0.27, 0.1), OLD_BONE),
    paint(new THREE.BoxGeometry(0.4, 0.09, 0.66).rotateX(0.36).translate(0, -0.2, -0.3), OLD_BONE),
    ...[-1, 1].flatMap((side) => [
      paint(
        new THREE.BoxGeometry(0.17, 0.12, 0.24).rotateY(side * 0.35).translate(side * 0.2, 0.23, -0.06),
        SOCKET,
      ),
      paint(new THREE.BoxGeometry(0.08, 0.1, 0.1).translate(side * 0.2, 0.27, -0.08), GLARE),
      paint(new THREE.BoxGeometry(0.06, 0.08, 0.08).translate(side * 0.07, 0.24, -0.46), SOCKET),
      paint(
        new THREE.ConeGeometry(0.05, 0.28, 4).rotateX(Math.PI).translate(side * 0.14, -0.08, -0.52),
        0xffffff,
      ),
      paint(
        new THREE.ConeGeometry(0.1, 0.74, 4)
          .rotateX(1.25)
          .rotateY(side * 0.45)
          .translate(side * 0.4, 0.24, 0.56),
        OLD_BONE,
      ),
    ]),
  ];
}

/** One of its bones: a vertebra with a spine on it and a rib to either side, venom between them. */
function link(): THREE.BufferGeometry[] {
  return [
    paint(new THREE.BoxGeometry(0.3, 0.28, 0.4), BONE),
    paint(new THREE.IcosahedronGeometry(0.24, 0).translate(0, -0.06, 0), VENOM),
    paint(new THREE.ConeGeometry(0.09, 0.34, 4).rotateX(0.5).translate(0, 0.28, 0.06), OLD_BONE),
    ...[-1, 1].map((side) =>
      paint(
        new THREE.BoxGeometry(0.44, 0.1, 0.13).rotateZ(side * -0.6).translate(side * 0.3, -0.06, 0.02),
        OLD_BONE,
      ),
    ),
  ];
}

const INK_BLACK = 0x1a2044;
const INK_BLUE = 0x3a4a9c;
const PALE = 0xc8d4ff;
const GOLD_LEAF = 0xffd86a;

/** A dragon's head along its local −Z: a long snout, brows, eyes of gold, antlers swept back, two whiskers. */
function dragon(): THREE.BufferGeometry[] {
  return [
    paint(new THREE.BoxGeometry(0.5, 0.34, 0.5).translate(0, 0.06, 0.12), INK_BLACK),
    paint(new THREE.BoxGeometry(0.34, 0.2, 0.52).translate(0, 0.02, -0.34), INK_BLUE),
    paint(new THREE.BoxGeometry(0.4, 0.12, 0.14).translate(0, 0.12, -0.56), INK_BLACK),
    paint(new THREE.BoxGeometry(0.3, 0.08, 0.5).rotateX(0.3).translate(0, -0.17, -0.28), INK_BLACK),
    // Its mane, and the ridge of its brow.
    paint(new THREE.ConeGeometry(0.36, 0.5, 5).rotateX(Math.PI / 2).translate(0, 0.02, 0.52), PALE),
    paint(new THREE.BoxGeometry(0.1, 0.1, 0.5).translate(0, 0.27, 0.06), PALE),
    ...[-1, 1].flatMap((side) => [
      paint(new THREE.BoxGeometry(0.12, 0.12, 0.16).translate(side * 0.2, 0.24, -0.08), GOLD_LEAF),
      paint(
        new THREE.ConeGeometry(0.07, 0.8, 4)
          .rotateX(1.05)
          .rotateY(side * 0.35)
          .translate(side * 0.24, 0.4, 0.42),
        GOLD_LEAF,
      ),
      paint(
        new THREE.ConeGeometry(0.05, 0.34, 4)
          .rotateX(0.2)
          .rotateZ(side * -0.7)
          .translate(side * 0.36, 0.46, 0.36),
        GOLD_LEAF,
      ),
      paint(
        new THREE.BoxGeometry(0.05, 0.05, 0.9).rotateY(side * -0.55).translate(side * 0.44, 0.02, -0.32),
        PALE,
      ),
    ]),
  ];
}

/** A piece of its body: dark, a pale fin along its back and scales that catch the light to either side. */
function scale(): THREE.BufferGeometry[] {
  return [
    paint(new THREE.IcosahedronGeometry(0.33, 0).scale(1, 0.9, 1.15), INK_BLACK),
    paint(new THREE.ConeGeometry(0.13, 0.4, 4).rotateX(0.7).translate(0, 0.32, 0.1), PALE),
    ...[-1, 1].map((side) =>
      paint(
        new THREE.BoxGeometry(0.1, 0.22, 0.34).rotateZ(side * 0.5).translate(side * 0.27, 0.06, 0),
        INK_BLUE,
      ),
    ),
  ];
}

/** Half a die's side (m, at scale 1). */
export const DIE_HALF = 0.42;
const BONE_WHITE = 0xfff4d8;
const PIP = 0x0c3a2a;

/** A die, its edges cut off, with dark pips; the one is a single large one. */
function die(): THREE.BufferGeometry[] {
  const long = DIE_HALF * 2;
  const short = long * 0.84;
  const parts = [
    paint(new THREE.BoxGeometry(long, short, short), BONE_WHITE),
    paint(new THREE.BoxGeometry(short, long, short), BONE_WHITE),
    paint(new THREE.BoxGeometry(short, short, long), BONE_WHITE),
  ];
  PIPS.forEach((spots, k) => {
    // Laid out on top, then turned to the face that number has.
    const face = TOPS[k].clone().invert();
    const size = k === 0 ? 0.3 : 0.18;
    for (const [u, v] of spots) {
      const pip = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
      parts.push(paint(pip.translate(u * 0.21, DIE_HALF + 0.012, v * 0.21).applyQuaternion(face), PIP));
    }
  });
  return parts;
}

/** A ball of iron with a hoop of brass round it, and in its neck the fuse, alight. */
function bomb(): THREE.BufferGeometry[] {
  return [
    paint(new THREE.IcosahedronGeometry(0.38, 1), 0x8490a6),
    paint(new THREE.CylinderGeometry(0.4, 0.4, 0.13, 10, 1), 0xe8ac44),
    paint(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 6).translate(0, 0.4, 0), 0x5c667c),
    paint(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 4).rotateZ(-0.5).translate(0.05, 0.55, 0), 0xd8b070),
    paint(new THREE.IcosahedronGeometry(0.09, 0).translate(0.1, 0.65, 0), 0xffe890),
  ];
}

const BODY: Record<Body, () => THREE.BufferGeometry> = {
  die: () => merge(die()),
  bomb: () => merge(bomb()),
  tornado: () => merge(funnel()),
  skull: () => merge(skull()),
  link: () => merge(link()),
  dragon: () => merge(dragon()),
  scale: () => merge(scale()),
  // Along its local −Z, like the units.
  arrow: () =>
    merge([
      paint(new THREE.BoxGeometry(0.07, 0.07, 0.6), 0xffffff),
      paint(new THREE.ConeGeometry(0.09, 0.2, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.38), 0xffffff),
    ]),
  axe: () =>
    merge([
      paint(new THREE.BoxGeometry(0.1, 0.1, 1.2), 0x7a4a28),
      paint(axeHead(1, 0.44, 0.08), 0xf4f8ff),
      paint(axeHead(-1, 0.44, 0.08), 0xf4f8ff),
      paint(axeHead(1, 0.33, 0.13), 0x7c8cac),
      paint(axeHead(-1, 0.33, 0.13), 0x7c8cac),
      paint(new THREE.BoxGeometry(0.2, 0.18, 0.24).translate(0, 0, -0.32), 0xe0a838),
    ]),
  shield: () => merge(shieldParts(false)),
  spiked: () => merge(shieldParts(true)),
  // A sword lying flat, its point along +z (the way the storm turns).
  blade: () =>
    merge([
      paint(
        plate(
          [
            [0, 0.95],
            [0.13, 0.62],
            [0.11, -0.2],
            [-0.11, -0.2],
            [-0.13, 0.62],
          ],
          0.08,
        ).rotateX(Math.PI / 2),
        0xffffff,
      ),
      paint(new THREE.BoxGeometry(0.5, 0.12, 0.1).translate(0, 0, -0.24), 0xf0c050),
      paint(new THREE.BoxGeometry(0.09, 0.09, 0.32).translate(0, 0, -0.42), 0x7a5030),
    ]),
  flask: () =>
    merge([
      paint(new THREE.IcosahedronGeometry(0.22, 0), 0xffffff),
      paint(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 5).translate(0, 0.27, 0), 0xd8f0d0),
      paint(new THREE.BoxGeometry(0.12, 0.08, 0.12).translate(0, 0.4, 0), 0x9a6a3a),
    ]),
};

/**
 * Everything in flight: fireballs, missiles, flasks, axes, shields, arrows. A weapon takes one and
 * moves it; its light, its trail and what falls off it follow by themselves. Shots of one shape are
 * drawn in one call, their lights and trails in one each.
 */
export class Shots {
  readonly group = new THREE.Group();
  private readonly all: Shot[] = [];
  private readonly free: Shot[] = [];
  private readonly bodies = new Map<Body, THREE.InstancedMesh>();
  private readonly ribbons: Ribbons;
  private readonly sheds = new Map<string, SparkLook>();
  private readonly tint = new THREE.Color();
  private lastSample = 0;

  constructor(
    uniforms: VfxUniforms,
    /** The lights shots carry: written anew every frame. */
    private readonly glints: Sparks,
    /** Where what they shed goes. */
    private readonly sparks: Sparks,
    pitchDeg: number,
  ) {
    this.ribbons = new Ribbons(uniforms, CAPACITY * POINTS, pitchDeg, 5);
    this.group.add(this.ribbons.mesh);
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    // What flies stays solid, but for the dots of it left out in front of the hero.
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", (chunk) => chunk + COMMON + ON_SCREEN)
        .replace("#include <clipping_planes_fragment>", (chunk) => `thinned(clearing());\n${chunk}`);
    };
    for (const name of Object.keys(BODY) as Body[]) {
      const mesh = new THREE.InstancedMesh(BODY[name](), material, BODIES);
      mesh.setColorAt(0, this.tint.setHex(0xffffff));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.bodies.set(name, mesh);
      this.group.add(mesh);
    }
    for (let k = 0; k < CAPACITY; k++) {
      const shot = new Shot();
      this.all.push(shot);
      this.free.push(shot);
    }
  }

  /** Take a shot, or null if all are in flight. It shows once it has been placed. */
  acquire(look: ShotLook, color: number): Shot | null {
    const shot = this.free.pop();
    if (!shot) return null;
    const style: ShotStyle = SHOTS[look];
    shot.style = style;
    shot.tone = toneOf(color);
    shot.shed = this.shedOf(look, style, shot.tone);
    shot.live = true;
    shot.points = 0;
    shot.walked = 0;
    shot.position.set(0, NOWHERE, 0);
    shot.rotation.set(0, 0, 0);
    shot.scale.set(1, 1, 1);
    return shot;
  }

  /** Give a shot back. Giving back one that is already free does nothing. */
  release(shot: Shot): void {
    if (!shot.live) return;
    shot.live = false;
    this.free.push(shot);
  }

  get flying(): number {
    return this.all.length - this.free.length;
  }

  update(dt: number, now: number, density: number): void {
    for (const mesh of this.bodies.values()) mesh.count = 0;
    this.glints.clear();
    this.ribbons.begin();
    const sample = now - this.lastSample >= SAMPLE;
    if (sample) this.lastSample = now;
    for (const shot of this.all) {
      if (!shot.live || shot.position.y <= NOWHERE) continue;
      const { style, tone, position: p } = shot;
      this.follow(shot, now, sample, density);
      const big = Math.max(shot.scale.x, shot.scale.z);
      if (style.tumble) {
        shot.rotation.x += style.tumble * dt;
        shot.rotation.z += style.tumble * 0.7 * dt;
      }
      if (style.halo)
        this.glints.hold(SPARK.glow, now, p.x, p.y, p.z, style.halo * big, tone.base, tone.base, false);
      if (style.ball)
        this.glints.hold(
          SPARK.ball,
          now,
          p.x,
          p.y,
          p.z,
          style.ball * big,
          tone.bright,
          tone.base,
          true,
          shot.seed,
        );
      if (style.hole)
        this.glints.hold(
          SPARK.hole,
          now,
          p.x,
          p.y,
          p.z,
          style.hole * big,
          tone.hot,
          tone.base,
          true,
          shot.seed,
        );
      if (style.disc)
        this.glints.hold(
          SPARK.whirl,
          now,
          p.x,
          p.y,
          p.z,
          style.disc * big,
          tone.bright,
          tone.base,
          false,
          shot.seed,
        );
      if (style.trail) this.ribbons.strip(shot.trail, shot.points, style.trail * big, tone);
      if (style.body) this.place(style.body, shot);
    }
    this.ribbons.end();
    for (const mesh of this.bodies.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  clear(): void {
    this.free.length = 0;
    for (const shot of this.all) {
      shot.live = false;
      this.free.push(shot);
    }
    for (const mesh of this.bodies.values()) mesh.visible = false;
    this.ribbons.begin();
    this.ribbons.end();
    this.glints.clear();
    this.lastSample = 0;
  }

  private place(body: Body, shot: Shot): void {
    const mesh = this.bodies.get(body)!;
    if (mesh.count >= BODIES) return;
    shot.updateMatrix();
    mesh.setMatrixAt(mesh.count, shot.matrix);
    const { painted, tint } = shot.style;
    mesh.setColorAt(mesh.count++, this.tint.setHex(tint ?? (painted ? 0xffffff : shot.tone.bright)));
  }

  /** Remember where the shot is, and let fall what it sheds on the way. */
  private follow(shot: Shot, now: number, sample: boolean, density: number): void {
    const t = shot.trail;
    const { x, y, z } = shot.position;
    if (shot.points > 0) {
      const step = Math.hypot(x - t[0], z - t[2]);
      shot.walked += step;
      const every = (shot.style.every ?? 0) / Math.max(density, 0.1);
      if (shot.shed && every > 0 && shot.walked >= every) {
        shot.walked %= every;
        this.sparks.fly(
          shot.shed,
          now,
          x + jitter() * 0.1,
          y + jitter() * 0.1,
          z + jitter() * 0.1,
          jitter(),
          0.3 + jitter() * 0.5,
          jitter(),
        );
      }
    }
    if (sample || shot.points === 0) {
      t.copyWithin(4, 0, (POINTS - 1) * 4);
      shot.points = Math.min(POINTS, shot.points + 1);
    }
    t[0] = x;
    t[1] = y;
    t[2] = z;
    t[3] = now;
    while (shot.points > 1 && now - t[(shot.points - 1) * 4 + 3] > shot.style.span) shot.points--;
  }

  private shedOf(look: ShotLook, style: ShotStyle, tone: Tone): SparkLook | null {
    if (!style.shed) return null;
    const key = `${look} ${tone.base}`;
    let made = this.sheds.get(key);
    if (!made) {
      made = style.shed(tone);
      this.sheds.set(key, made);
    }
    return made;
  }
}
