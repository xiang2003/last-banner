import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { dollDef, SHAPES, TIERS, type DollId } from "../../content/claw";
import { CLIPS, type UnitSource } from "../../assets/unitLoader";
import { applyUnitMaterials } from "../materials";
import { TEAM_HUES } from "../teamColor";
import type { Load } from "./Figure";
import { box, painted, type Parts } from "../camp/solids";
import { standing } from "./kit";

/** What a doll has a big one of, and what only a toy. */
const HEAD = 1.42;
const TOY = 0.5;
const TOYS = ["Weapon", "OffHand", "Shield", "Banner", "Flag"];
/** How long whoever rides may be, from nose to tail (m). */
const LONG = 1.12;
const GOLD = 0xffcf5c;

/** Somebody stuffed: one still mesh, its middle where the rules have the middle of the doll. */
export interface Plush {
  geometry: THREE.BufferGeometry;
  /** The same without its edges and corners, for the line round it. */
  skin: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

/** Somebody's model as a doll: standing at ease, with a big head and little weapons. */
function stuffed(source: UnitSource, id: DollId): Plush {
  const { who, shape, tier } = dollDef(id);
  const model = cloneSkinned(source.scene);
  applyUnitMaterials(model, who.kind === "enemy" ? { teamHue: TEAM_HUES.hostile } : {});
  const idle = THREE.AnimationClip.findByName(source.animations, CLIPS.idle);
  if (idle) {
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(idle).play();
    mixer.update(0.01);
  }
  model.getObjectByName("Head")?.scale.setScalar(HEAD);
  for (const name of TOYS) model.getObjectByName(name)?.scale.setScalar(TOY);
  // (The pack's models look away from the viewer.)
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  let skinned: THREE.SkinnedMesh | null = null;
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned ??= o as THREE.SkinnedMesh;
  });
  const mesh = skinned as THREE.SkinnedMesh | null;
  if (!mesh) return bundle();
  mesh.skeleton.update();
  const { position, uv, skinIndex, skinWeight } = mesh.geometry.attributes;
  const toys = new Set(
    mesh.skeleton.bones.flatMap((bone, k) => (TOYS.some((toy) => bone.name === toy) ? [k] : [])),
  );
  const places = new Float32Array(position.count * 3);
  const v = new THREE.Vector3();
  const body = new THREE.Box3();
  for (let k = 0; k < position.count; k++) {
    mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
    v.toArray(places, k * 3);
    // (What they hold does not count for how big they are.)
    let [most, bone] = [0, 0];
    for (let w = 0; w < 4; w++) {
      const weight = skinWeight?.getComponent(k, w) ?? 0;
      if (weight > most) [most, bone] = [weight, skinIndex.getComponent(k, w)];
    }
    if (!toys.has(bone)) body.expandByPoint(v);
  }
  const size = body.getSize(new THREE.Vector3());
  const middle = body.getCenter(new THREE.Vector3());
  const big = TIERS[tier].size;
  const scale = Math.min(
    (SHAPES[shape].tall * big) / size.y,
    shape === "rider" ? (LONG * big) / size.z : Infinity,
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  if (uv) geometry.setAttribute("uv", uv.clone());
  if (mesh.geometry.index) geometry.setIndex(mesh.geometry.index.clone());
  for (const { start, count, materialIndex } of mesh.geometry.groups)
    geometry.addGroup(start, count, materialIndex);
  geometry
    .translate(shape === "rider" ? -middle.x : 0, -body.min.y, shape === "rider" ? -middle.z : 0)
    .scale(scale, scale, scale)
    .translate(0, -waistOf(id), 0)
    .computeVertexNormals();
  const { material } = mesh;
  for (const m of [material].flat() as THREE.MeshToonMaterial[]) {
    // A little paler than on the battlefield, as cloth is; the masters are all of gold.
    m.emissive?.setHex(tier === 3 ? 0x6a4200 : 0x2e2430);
    if (tier === 3) m.color.setHex(GOLD);
    else m.color.multiplyScalar(1.3);
  }
  return { geometry, skin: smooth(geometry), material };
}

/** The same shape in one piece: what is pushed outwards does not come apart at its edges. */
function smooth(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const bare = new THREE.BufferGeometry();
  bare.setAttribute("position", geometry.getAttribute("position"));
  if (geometry.index) bare.setIndex(geometry.index);
  const skin = mergeVertices(bare, 0.002);
  skin.computeVertexNormals();
  return skin;
}

/** How tall a doll is (m). */
export const tallOf = (id: DollId): number => SHAPES[dollDef(id).shape].tall * TIERS[dollDef(id).tier].size;

/** How high the middle of a doll is above its feet (as the rules have it: by weight). */
export function waistOf(id: DollId): number {
  const { shape, tier } = dollDef(id);
  const { balls } = SHAPES[shape];
  const weight = balls.reduce((sum, b) => sum + b[4], 0);
  return (balls.reduce((sum, b) => sum + b[1] * b[4], 0) / weight) * TIERS[tier].size;
}

/** What lies there until a doll's model is in: something in brown paper, with string round it. */
function bundle(): Plush {
  const parts: Parts = [
    painted(new THREE.IcosahedronGeometry(0.3, 1).scale(0.9, 1.15, 0.8), 0xb08a58),
    box(0.62, 0.05, 0.5, 0, 0, 0, 0xe8d8b0),
    box(0.06, 0.72, 0.5, 0, 0, 0, 0xe8d8b0),
  ];
  const { geometry, material } = standing(parts);
  return { geometry, skin: smooth(geometry), material };
}

/** A line all round a doll (m wide), or it would be lost among the others. */
function line(color: number, wide: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `vec3 transformed = position + normal * ${wide.toFixed(4)};`,
    );
  };
  material.customProgramCacheKey = () => `plush-line-${wide}`;
  return material;
}
const DARK_LINE = line(0x1c0f20, 0.016);
const LIT_LINE = line(0xfff0a0, 0.024);

/** Everybody's doll, made once each, when first asked for. */
export class PlushShop {
  private readonly made = new Map<DollId, Plush>();
  private readonly asked = new Set<DollId>();
  private readonly paper = bundle();

  constructor(
    private readonly load: Load,
    private readonly fresh: (object: THREE.Object3D) => void,
  ) {}

  /** A doll to put somewhere; until its model is in it is still wrapped up. */
  doll(id: DollId): THREE.Mesh {
    const mesh = new THREE.Mesh(this.paper.geometry, this.paper.material);
    const edge = new THREE.Mesh(this.paper.skin, DARK_LINE);
    mesh.frustumCulled = edge.frustumCulled = false;
    mesh.userData.doll = id;
    mesh.add(edge);
    this.dress(mesh);
    if (!this.asked.has(id)) {
      this.asked.add(id);
      void this.load(dollDef(id).who).then((source) => {
        const plush = stuffed(source, id);
        this.made.set(id, plush);
        this.fresh(new THREE.Mesh(plush.geometry, plush.material));
      });
    }
    return mesh;
  }

  /** Out of its paper, if it is ready. */
  dress(mesh: THREE.Mesh): void {
    const plush = this.made.get(mesh.userData.doll as DollId);
    if (!plush || mesh.geometry === plush.geometry) return;
    mesh.geometry = plush.geometry;
    mesh.material = plush.material;
    (mesh.children[0] as THREE.Mesh).geometry = plush.skin;
  }

  /** It stands out from the others, or does not. */
  static light(mesh: THREE.Mesh, on: boolean): void {
    (mesh.children[0] as THREE.Mesh).material = on ? LIT_LINE : DARK_LINE;
  }
}
