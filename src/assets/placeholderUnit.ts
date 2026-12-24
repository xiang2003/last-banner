import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { UnitSource } from "./unitLoader";

/**
 * Procedural stand-ins for RTS Units models, used until the pack is downloaded. They follow the
 * pack's conventions (1 unit = 1 m, +Y up, facing −Z, pivot on the ground, one skinned mesh,
 * clips named Idle1 / Walk / Run / Death1, all of them on everybody: a giant is ridden, a soldier may be
 * the army's avatar) and are tessellated to about the pack's median triangle count, so the same loading,
 * baking and performance numbers apply to both.
 */

type BoneName = "root" | "hips" | "spine" | "head" | "armL" | "armR" | "legL" | "legR";
type Vec3 = [number, number, number];

const BONES: { name: BoneName; parent: BoneName | null; world: Vec3 }[] = [
  { name: "root", parent: null, world: [0, 0, 0] },
  { name: "hips", parent: "root", world: [0, 0.85, 0] },
  { name: "spine", parent: "hips", world: [0, 0.95, 0] },
  { name: "head", parent: "spine", world: [0, 1.42, 0] },
  // Facing −Z, the unit's right hand is on +X.
  { name: "armL", parent: "spine", world: [-0.36, 1.38, 0] },
  { name: "armR", parent: "spine", world: [0.36, 1.38, 0] },
  { name: "legL", parent: "hips", world: [-0.14, 0.85, 0] },
  { name: "legR", parent: "hips", world: [0.14, 0.85, 0] },
];
const HIPS_Y = 0.85;

interface Part {
  bone: BoneName;
  size: Vec3;
  center: Vec3;
  color: number;
}

function mirrored(part: Omit<Part, "bone"> & { bone: "arm" | "leg" }): Part[] {
  const [x, y, z] = part.center;
  return [
    { ...part, bone: `${part.bone}L` as BoneName, center: [-Math.abs(x), y, z] },
    { ...part, bone: `${part.bone}R` as BoneName, center: [Math.abs(x), y, z] },
  ];
}

const HERO_PARTS: Part[] = [
  ...mirrored({ bone: "leg", size: [0.22, 0.82, 0.26], center: [0.14, 0.43, 0], color: 0x3b4252 }),
  { bone: "spine", size: [0.58, 0.62, 0.34], center: [0, 1.14, 0], color: 0x2f5fb3 },
  { bone: "hips", size: [0.5, 0.12, 0.3], center: [0, 0.86, 0], color: 0xd8a63a },
  { bone: "head", size: [0.36, 0.36, 0.36], center: [0, 1.62, 0], color: 0xe0b48a },
  { bone: "head", size: [0.42, 0.12, 0.42], center: [0, 1.84, 0], color: 0xd8a63a },
  { bone: "head", size: [0.07, 0.06, 0.02], center: [-0.08, 1.64, -0.185], color: 0x1a1a1a },
  { bone: "head", size: [0.07, 0.06, 0.02], center: [0.08, 1.64, -0.185], color: 0x1a1a1a },
  ...mirrored({ bone: "arm", size: [0.17, 0.62, 0.2], center: [0.38, 1.08, 0], color: 0x9aa4b2 }),
  ...mirrored({ bone: "arm", size: [0.26, 0.14, 0.28], center: [0.38, 1.4, 0], color: 0xd8a63a }),
  { bone: "armR", size: [0.07, 0.85, 0.07], center: [0.4, 0.72, -0.16], color: 0xdfe6ee },
  { bone: "spine", size: [0.54, 0.9, 0.05], center: [0, 1.0, 0.2], color: 0x9b2335 },
  // The banner on his back: the "last banner" of the title.
  { bone: "spine", size: [0.05, 1.5, 0.05], center: [0.2, 1.55, 0.26], color: 0x6b4a2b },
  { bone: "spine", size: [0.42, 0.32, 0.03], center: [0.43, 2.1, 0.26], color: 0x2f5fb3 },
  { bone: "spine", size: [0.12, 0.12, 0.035], center: [0.43, 2.1, 0.26], color: 0xd8a63a },
];

const SKELETON_PARTS: Part[] = [
  ...mirrored({ bone: "leg", size: [0.12, 0.82, 0.14], center: [0.13, 0.43, 0], color: 0xe8e2cf }),
  { bone: "hips", size: [0.36, 0.12, 0.2], center: [0, 0.88, 0], color: 0xd6cdb3 },
  { bone: "spine", size: [0.44, 0.5, 0.26], center: [0, 1.18, 0], color: 0xdcd4bd },
  { bone: "spine", size: [0.1, 0.5, 0.1], center: [0, 1.15, 0.1], color: 0xbfb59a },
  { bone: "head", size: [0.38, 0.36, 0.38], center: [0, 1.62, 0], color: 0xefe9d6 },
  { bone: "head", size: [0.09, 0.08, 0.02], center: [-0.09, 1.65, -0.195], color: 0xff3b2f },
  { bone: "head", size: [0.09, 0.08, 0.02], center: [0.09, 1.65, -0.195], color: 0xff3b2f },
  ...mirrored({ bone: "arm", size: [0.1, 0.62, 0.12], center: [0.33, 1.08, 0], color: 0xe8e2cf }),
  { bone: "armR", size: [0.06, 0.75, 0.06], center: [0.35, 0.68, -0.12], color: 0x8a6a48 },
  { bone: "armL", size: [0.08, 0.5, 0.42], center: [-0.42, 1.05, -0.05], color: 0x5b4636 },
];

// Tessellation chosen so the units land near the pack's median of ~1,180 triangles.
const SEGMENTS: Vec3 = [3, 4, 3];

function buildGeometry(parts: Part[]): THREE.BufferGeometry {
  const boneIndex = new Map(BONES.map((b, i) => [b.name, i]));
  const color = new THREE.Color();
  const pieces = parts.map((part) => {
    const g = new THREE.BoxGeometry(...part.size, ...SEGMENTS);
    g.translate(...part.center);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    const skinIndex = new Uint16Array(n * 4);
    const skinWeight = new Float32Array(n * 4);
    color.setHex(part.color);
    const bone = boneIndex.get(part.bone) ?? 0;
    for (let i = 0; i < n; i++) {
      colors.set([color.r, color.g, color.b], i * 3);
      skinIndex[i * 4] = bone;
      skinWeight[i * 4] = 1;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
    return g;
  });
  const merged = mergeGeometries(pieces);
  if (!merged) throw new Error("placeholder: could not merge unit geometry");
  return merged;
}

function buildSkeleton(): { bones: THREE.Bone[]; root: THREE.Bone } {
  const byName = new Map<BoneName, { bone: THREE.Bone; world: Vec3 }>();
  const bones = BONES.map(({ name, parent, world }) => {
    const bone = new THREE.Bone();
    bone.name = name;
    const p = parent ? byName.get(parent) : undefined;
    bone.position.set(
      world[0] - (p?.world[0] ?? 0),
      world[1] - (p?.world[1] ?? 0),
      world[2] - (p?.world[2] ?? 0),
    );
    p?.bone.add(bone);
    byName.set(name, { bone, world });
    return bone;
  });
  return { bones, root: bones[0] };
}

const AXIS = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) };

function rotation(bone: BoneName, axis: "x" | "z", times: number[], angles: number[]): THREE.KeyframeTrack {
  const q = new THREE.Quaternion();
  const values = angles.flatMap((a) => q.setFromAxisAngle(AXIS[axis], a).toArray());
  return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
}

function hipsBob(times: number[], offsets: number[]): THREE.KeyframeTrack {
  return new THREE.VectorKeyframeTrack(
    "hips.position",
    times,
    offsets.flatMap((dy) => [0, HIPS_Y + dy, 0]),
  );
}

function swingClip(
  name: string,
  duration: number,
  leg: number,
  arm: number,
  lean: number,
  bob: number,
): THREE.AnimationClip {
  const t = [0, 0.25, 0.5, 0.75, 1].map((k) => k * duration);
  return new THREE.AnimationClip(name, duration, [
    rotation("legL", "x", t, [leg, 0, -leg, 0, leg]),
    rotation("legR", "x", t, [-leg, 0, leg, 0, -leg]),
    rotation("armL", "x", t, [-arm, 0, arm, 0, -arm]),
    rotation("armR", "x", t, [arm, 0, -arm, 0, arm]),
    rotation("spine", "x", t, [lean, lean, lean, lean, lean]),
    hipsBob(t, [0, -bob, 0, -bob, 0]),
  ]);
}

function idleClip(): THREE.AnimationClip {
  const t = [0, 0.8, 1.6];
  return new THREE.AnimationClip("Idle1", 1.6, [
    hipsBob(t, [0, -0.025, 0]),
    rotation("spine", "x", t, [0, -0.05, 0]),
    rotation("armL", "z", t, [-0.06, -0.12, -0.06]),
    rotation("armR", "z", t, [0.06, 0.12, 0.06]),
  ]);
}

const walkClip = () => swingClip("Walk", 1.0, 0.5, 0.35, -0.06, 0.03);
const runClip = () => swingClip("Run", 0.6, 0.75, 0.6, -0.16, 0.05);

function skeletonWalkClip(): THREE.AnimationClip {
  const clip = swingClip("Walk", 1.0, 0.5, 0.35, -0.12, 0.03);
  // A lolling skull sells "undead" from far away.
  const t = [0, 0.5, 1];
  clip.tracks.push(rotation("head", "z", t, [0.14, -0.14, 0.14]));
  return clip;
}

/** Topple backwards and lie still: enough to read as a death at game scale. */
function deathClip(): THREE.AnimationClip {
  const t = [0, 0.25, 0.7, 1.2];
  return new THREE.AnimationClip("Death1", 1.2, [
    hipsBob(t, [0, -0.15, -0.6, -0.68]),
    rotation("spine", "x", t, [0, 0.4, 1.35, 1.45]),
    rotation("legL", "x", t, [0, 0.3, 1.2, 1.3]),
    rotation("legR", "x", t, [0, 0.2, 1.1, 1.25]),
    rotation("armL", "z", t, [0, -0.6, -1.2, -1.3]),
    rotation("armR", "z", t, [0, 0.6, 1.2, 1.3]),
  ]);
}

function assemble(name: string, parts: Part[], clips: THREE.AnimationClip[]): UnitSource {
  const geometry = buildGeometry(parts);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = `${name}-mesh`;
  const { bones, root } = buildSkeleton();
  const scene = new THREE.Group();
  scene.name = name;
  mesh.add(root);
  scene.add(mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  return { name, scene, animations: clips, source: "placeholder" };
}

export function placeholderHero(): UnitSource {
  return assemble("lord-commander", HERO_PARTS, [idleClip(), walkClip(), runClip(), deathClip()]);
}

export function placeholderSkeletonWarrior(): UnitSource {
  return assemble("skeleton-warrior", SKELETON_PARTS, [
    idleClip(),
    skeletonWalkClip(),
    runClip(),
    attackClip(),
    deathClip(),
  ]);
}

/** Both arms raised overhead and held: reads as spell-casting at game scale. */
function castClip(): THREE.AnimationClip {
  const t = [0, 0.3, 1.0, 1.2];
  return new THREE.AnimationClip("Cast1", 1.2, [
    rotation("armL", "x", t, [0, -2.6, -2.6, 0]),
    rotation("armR", "x", t, [0, -2.6, -2.6, 0]),
    rotation("spine", "x", t, [0, -0.2, -0.2, 0]),
  ]);
}

export interface PlaceholderEnemyLook {
  /** Bones (or skin) colour. */
  body: number;
  /** Robe or armour over the torso. */
  cloth: number;
  eyes: number;
}

/**
 * A generic undead in the skeleton's proportions, recoloured per type (size comes from the enemy's
 * `scale`), with every clip an enemy may use (Attack1 and Cast1 too).
 */
export function placeholderEnemy(name: string, look: PlaceholderEnemyLook): UnitSource {
  const parts = SKELETON_PARTS.map((p): Part => {
    if (p.color === 0xff3b2f) return { ...p, color: look.eyes };
    if (p.bone === "spine" && p.size[1] === 0.5 && p.size[0] > 0.3) return { ...p, color: look.cloth };
    if (p.color === 0x5b4636 || p.color === 0x8a6a48) return p;
    return { ...p, color: look.body };
  });
  return assemble(name, parts, [
    idleClip(),
    skeletonWalkClip(),
    runClip(),
    attackClip(),
    castClip(),
    deathClip(),
  ]);
}

/** Overhead swing: wind up, strike down, recover. */
function attackClip(): THREE.AnimationClip {
  const t = [0, 0.3, 0.45, 0.8];
  return new THREE.AnimationClip("Attack1", 0.8, [
    rotation("armR", "x", t, [0, -2.2, 0.6, 0]),
    rotation("armL", "x", t, [0, -0.4, 0.2, 0]),
    rotation("spine", "x", t, [0, -0.15, 0.25, 0]),
  ]);
}

export interface PlaceholderSoldierLook {
  /** Tunic colour (team trim in the real models). */
  body: number;
  skin: number;
  /** A long weapon in the right hand (sword/axe) or a bow in the left. */
  weapon: "blade" | "bow";
}

/** A generic soldier in the hero's proportions, coloured and armed per type. */
export function placeholderSoldier(name: string, look: PlaceholderSoldierLook): UnitSource {
  const parts: Part[] = [
    ...mirrored({ bone: "leg", size: [0.2, 0.82, 0.24], center: [0.13, 0.43, 0], color: 0x4a4038 }),
    { bone: "spine", size: [0.52, 0.58, 0.32], center: [0, 1.13, 0], color: look.body },
    { bone: "head", size: [0.34, 0.34, 0.34], center: [0, 1.6, 0], color: look.skin },
    { bone: "head", size: [0.38, 0.1, 0.38], center: [0, 1.8, 0], color: 0x8a8f98 },
    ...mirrored({ bone: "arm", size: [0.15, 0.6, 0.18], center: [0.35, 1.08, 0], color: look.body }),
  ];
  if (look.weapon === "blade") {
    parts.push({ bone: "armR", size: [0.07, 0.8, 0.07], center: [0.37, 0.72, -0.15], color: 0xdfe6ee });
  } else {
    parts.push({ bone: "armL", size: [0.05, 0.9, 0.05], center: [-0.37, 1.0, -0.2], color: 0x8a6a48 });
  }
  return assemble(name, parts, [idleClip(), walkClip(), runClip(), attackClip(), deathClip()]);
}
