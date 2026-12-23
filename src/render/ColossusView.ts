import * as THREE from "three";
import type { FactionId } from "../content/army";
import { BLOWS, COLOSSUS } from "../content/colossi";
import { SYNERGY_ICONS } from "../content/icons";
import { turnToward, yawToward } from "../game/angles";
import type { Colossus } from "../game/colossus/Colossus";
import type { Hero } from "../game/Hero";
import { FIGURES, JOINTS, MAX_BLOCKS, type Figure, type Joint } from "./colossusFigures";
import { drawPixelArt } from "./markers";

/** A soldier's height (m); the giant's is `colossus.size` of them, and the figures are ten units tall. */
const SOLDIER = 1.7;
const UNITS = 10;
/** How solid it looks, and when the hero would be behind it. */
const SOLID = 0.86;
const FAINT = 0.28;
/** Seconds it takes to burst into light. */
const BURST = 0.4;
/** How fast a joint follows its pose (per second), and what a blow does. */
const EASE = 13;
const SNAP = 26;

/** One angle (radians) or shift per way the figure moves. */
interface Pose {
  lean: number;
  twist: number;
  nod: number;
  armR: number;
  armL: number;
  /** The arms away from the body. */
  openR: number;
  openL: number;
  held: number;
  legR: number;
  legL: number;
  wings: number;
  bob: number;
}
const REST: Readonly<Pose> = {
  lean: 0,
  twist: 0,
  nod: 0,
  armR: 0.5,
  armL: 0.15,
  openR: 0.18,
  openL: 0.18,
  held: 0.35,
  legR: 0,
  legL: 0,
  wings: 0,
  bob: 0,
};
const KEYS = Object.keys(REST) as (keyof Pose)[];

/** Swung back (0) and through (1) at `t` seconds into a blow, and how much of the blow is left in the pose. */
const drawn = (t: number) => Math.min(1, t / (COLOSSUS.windup * 0.75));
const struck = (t: number) => Math.min(1, Math.max(0, (t - COLOSSUS.windup * 0.75) / 0.14));

/** The great moves, as poses: `back` (0–1) is how far it has drawn back, `down` (0–1) the blow itself. */
const GREAT: Readonly<Record<FactionId, (p: Pose, back: number, down: number) => void>> = {
  kingdom: chop,
  dwarf: chop,
  horde: (p, _back, down) => {
    p.armR = 1.5;
    p.armL = 1.2;
    p.openR = p.openL = 0.5 + 0.7 * down;
    p.held = -1.3;
    p.lean = 0.15;
  },
  sylvan: (p, back, down) => {
    p.armR = p.armL = 2.7 * back - 1.9 * down;
    p.held = -1 * down;
    p.lean = 0.5 * down - 0.15 * back;
    p.bob = -0.5 * down;
  },
  demon: (p, back, down) => {
    p.lean = 0.65 * down - 0.3 * back;
    p.nod = 0.35 * back - 0.5 * down;
    p.openR = p.openL = 0.5 + 0.5 * down;
    p.armR = p.armL = -0.5 * back;
    p.wings = 0.6 * down;
  },
  lizard: (p, back, down) => {
    p.bob = -1.2 * back + 1.2 * down;
    p.armR = 2.4 * back - 1.1 * down;
    p.lean = 0.5 * back;
    p.legR = 0.9 * down;
    p.legL = -0.7 * down;
  },
  heaven: (p, back) => {
    p.armR = 2.7 * back;
    p.armL = 1.1 * back;
    p.openL = 0.5;
    p.held = 0.3;
    p.wings = 0.75 * back;
    p.bob = 0.6 * back;
  },
};

/** Over the head with both hands, and down. */
function chop(p: Pose, back: number, down: number): void {
  p.armR = 2.8 * back - 1.7 * down;
  p.armL = 2.4 * back - 1.4 * down;
  p.held = 0.2 - 1.5 * down;
  p.lean = 0.55 * down - 0.2 * back;
  p.openL = 0;
}

/**
 * 萬軍化身 on the field: a figure of blocks in its faction's colours, see-through and with edges of light,
 * that rises out of the ground, walks, and swings what it holds. It is drawn in three calls: its depth
 * (so that one sees through the figure, not into it), its blocks and the emblem on chest and back.
 * Reads `Colossus` only.
 */
export class ColossusView {
  readonly group = new THREE.Group();
  private readonly blocks: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly depth: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly emblem: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shine = { value: new THREE.Color() };
  private readonly line = { value: 0.1 };
  private readonly emblems = new Map<FactionId, THREE.Texture>();
  private readonly joints = Object.fromEntries(
    Object.keys(JOINTS).map((id) => [id, new THREE.Matrix4()]),
  ) as Record<Joint, THREE.Matrix4>;
  private readonly boxes: { joint: Joint; at: THREE.Matrix4 }[] = [];
  private shown: FactionId | null = null;
  private readonly pose: Pose = { ...REST };
  private readonly goal: Pose = { ...REST };
  private yaw = 0;
  private stride = 0;
  private alpha = SOLID;
  /** Seconds since it burst. */
  private gone = BURST;
  private last = 0;

  constructor(
    private readonly colossus: Colossus,
    private readonly hero: Hero,
  ) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ transparent: true });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uShine = this.shine;
      shader.uniforms.uLine = this.line;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
varying vec3 vSpot;
varying vec3 vSize;
varying vec3 vFacing;`,
        )
        .replace(
          "void main() {",
          /* glsl */ `void main() {
vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vSpot = position;
vFacing = normalize(mat3(instanceMatrix) * (normal / vSize));`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
uniform vec3 uShine;
uniform float uLine;
varying vec3 vSpot;
varying vec3 vSize;
varying vec3 vFacing;`,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
// Lit from above and in front; the edges of every block are light.
float lit = 0.5 + 0.55 * max(0.0, dot(normalize(vFacing), vec3(0.33, 0.8, 0.5)));
vec3 off = (0.5 - abs(vSpot)) * vSize;
float edge = max(min(off.x, off.y), min(max(off.x, off.y), off.z));
outgoingLight = outgoingLight * lit + uShine * (1.0 - smoothstep(0.0, uLine, edge));
#include <opaque_fragment>`,
        );
    };
    this.blocks = new THREE.InstancedMesh(box, material, MAX_BLOCKS);
    this.blocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.blocks.setColorAt(0, new THREE.Color());
    this.depth = new THREE.InstancedMesh(
      box,
      new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false }),
      MAX_BLOCKS,
    );
    this.depth.instanceMatrix = this.blocks.instanceMatrix;

    // The emblem twice: on its chest, and on its back.
    const front = new THREE.PlaneGeometry(1.9, 2.05).rotateY(Math.PI);
    const back = new THREE.PlaneGeometry(1.9, 2.05);
    const quads = new THREE.BufferGeometry();
    for (const name of ["position", "uv"] as const) {
      const [a, b] = [front.attributes[name], back.attributes[name]];
      const both = new Float32Array([...a.array, ...b.array]);
      quads.setAttribute(name, new THREE.BufferAttribute(both, a.itemSize));
    }
    quads.setIndex([...front.index!.array, ...[...back.index!.array].map((k) => k + 4)]);
    this.emblem = new THREE.Mesh(quads, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05 }));
    this.emblem.matrixAutoUpdate = false;

    // Above the warnings on the ground, below sparks.
    [this.depth, this.blocks, this.emblem].forEach((mesh, k) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = 4.4 + 0.02 * k;
      this.group.add(mesh);
    });
    this.group.visible = false;
  }

  update(now: number): void {
    const { colossus } = this;
    // (The clock starts over with a new run, which begins without one.)
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    const restarted = now < this.last;
    this.last = now;
    if (colossus.stands) this.gone = 0;
    else this.gone = restarted ? BURST : this.gone + dt;
    this.group.visible = this.gone < BURST;
    if (!this.group.visible) return;

    const { faction, phase } = colossus;
    if (this.shown !== faction) this.dress(faction);
    const risen = phase === "rising" ? 1 - Math.max(0, colossus.left) / COLOSSUS.rise : 1;
    const burst = this.gone / BURST;

    this.move(dt, now, risen);
    this.place(risen, burst);

    // Seen through where the hero would be behind it, and as it comes and goes.
    const clear = this.covers() ? FAINT : SOLID;
    this.alpha += (clear - this.alpha) * (1 - Math.exp(-dt * 9));
    const alpha = this.alpha * (0.35 + 0.65 * risen) * (1 - burst);
    this.blocks.material.opacity = this.emblem.material.opacity = alpha;
    const light = 0.5 + 0.08 * Math.sin(now * 5) + 1.2 * (1 - risen) + 2 * burst;
    this.shine.value.set(FIGURES[faction].light).multiplyScalar(light);
  }

  /** Put on the figure of `faction`. */
  private dress(faction: FactionId): void {
    this.shown = faction;
    const figure: Figure = FIGURES[faction];
    const color = new THREE.Color();
    this.boxes.length = 0;
    figure.blocks.forEach(([joint, x, y, z, w, h, d, paint, glow = 1], k) => {
      this.boxes.push({ joint, at: new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z) });
      this.blocks.setColorAt(k, color.set(paint).multiplyScalar(glow));
    });
    this.blocks.count = this.depth.count = figure.blocks.length;
    this.blocks.instanceColor!.needsUpdate = true;

    const { position } = this.emblem.geometry.attributes;
    for (let v = 0; v < 8; v++) position.setZ(v, v < 4 ? -1.24 : figure.back);
    position.needsUpdate = true;
    let map = this.emblems.get(faction);
    if (!map) {
      map = new THREE.CanvasTexture(drawPixelArt(SYNERGY_ICONS[faction]));
      map.magFilter = map.minFilter = THREE.NearestFilter;
      map.generateMipmaps = false;
      map.colorSpace = THREE.SRGBColorSpace;
      this.emblems.set(faction, map);
    }
    this.emblem.material.map = map;
    this.emblem.material.needsUpdate = true;
    Object.assign(this.pose, REST);
    this.yaw = this.heading();
  }

  private heading(): number {
    return yawToward(Math.cos(this.colossus.aim), Math.sin(this.colossus.aim));
  }

  /** The pose of this moment; the joints follow it. */
  private move(dt: number, now: number, risen: number): void {
    const { act, actFor, swing, walking, faction, lift } = this.colossus;
    const p = Object.assign(this.goal, REST);
    this.stride += dt * (walking ? 7 : 0);
    const step = walking ? Math.sin(this.stride) : 0;
    p.legR = 0.55 * step;
    p.legL = -0.55 * step;
    p.armL += -0.3 * step;
    p.bob = walking ? 0.18 * Math.abs(Math.cos(this.stride)) : 0.08 * Math.sin(now * 2.2);
    p.wings = 0.12 * Math.sin(now * 3);
    // It spreads its arms as it comes up.
    p.openR += 0.8 * (1 - risen);
    p.openL += 0.8 * (1 - risen);
    if (act !== "none") {
      const left = act === "sweep" ? 0.85 - actFor : 1.15 - actFor;
      // The pose lets go of the blow over its last 0.3 s.
      const k = Math.min(1, Math.max(0, left / 0.3));
      const back = drawn(actFor) * k;
      const down = struck(actFor) * k;
      if (act === "sweep") {
        p.armR = REST.armR + 0.95 * back;
        p.held = REST.held - 1.7 * back;
        p.twist = swing * (0.95 * back - 2.1 * down);
        p.openR = 0.4 * back;
        p.lean = 0.2 * down;
      } else {
        GREAT[faction](p, back, down);
        if (faction === "horde" && actFor > COLOSSUS.windup) {
          const turn = BLOWS.horde.cuts * BLOWS.horde.every;
          p.twist = Math.min(1, (actFor - COLOSSUS.windup) / turn) * Math.PI * 4;
          // Whole turns: at the end it stands as it did before them.
          this.pose.twist = p.twist;
          if (p.twist >= Math.PI * 4) p.twist = this.pose.twist = 0;
        }
      }
    }
    if (lift > 0) p.bob = 0;
    const follow = 1 - Math.exp(-dt * (act === "none" ? EASE : SNAP));
    for (const key of KEYS) this.pose[key] += (p[key] - this.pose[key]) * follow;
    this.yaw = turnToward(this.yaw, this.heading(), 1 - Math.exp(-dt * 14));
  }

  /** Every block where the pose has it. */
  private place(risen: number, burst: number): void {
    const { colossus, pose, joints } = this;
    const scale = ((SOLDIER * colossus.size) / UNITS) * (1 + 0.3 * burst);
    // Out of the ground, quickly at first.
    const under = (1 - risen) ** 2 * -UNITS * scale;
    joints.root
      .makeRotationY(this.yaw)
      .scale(V.setScalar(scale))
      .setPosition(colossus.x, under + colossus.lift + pose.bob * scale, colossus.z);
    // A joint after the one it hangs on.
    this.turn("legR", pose.legR, 0, 0);
    this.turn("legL", pose.legL, 0, 0);
    this.turn("body", -pose.lean, pose.twist, 0);
    this.turn("head", pose.nod + 0.6 * pose.lean, -0.4 * Math.max(-1, Math.min(1, pose.twist)), 0);
    this.turn("armR", pose.armR, 0, pose.openR);
    this.turn("armL", pose.armL, 0, -pose.openL);
    this.turn("held", pose.held, 0, 0);
    this.turn("wingR", 0, -0.35 - pose.wings, 0.1 + 0.3 * pose.wings);
    this.turn("wingL", 0, 0.35 + pose.wings, -0.1 - 0.3 * pose.wings);
    this.turn("tail", 0, 0.5 * Math.sin(this.last * 2.4), 0);
    this.boxes.forEach(({ joint, at }, k) =>
      this.blocks.setMatrixAt(k, M.multiplyMatrices(joints[joint], at)),
    );
    this.blocks.instanceMatrix.needsUpdate = true;
    this.line.value = 0.14 * scale;
    this.emblem.matrix.copy(joints.body).multiply(M.makeTranslation(0, 2.62, 0));
    this.emblem.matrixWorldNeedsUpdate = true;
  }

  private turn(id: Exclude<Joint, "root">, x: number, y: number, z: number): void {
    const [parent, px, py, pz] = JOINTS[id];
    M.makeRotationFromEuler(E.set(x, y, z)).setPosition(px, py, pz);
    this.joints[id].multiplyMatrices(this.joints[parent], M);
  }

  /** Whether the hero is behind it, as the camera sees them. */
  private covers(): boolean {
    const { x, z, size } = this.colossus;
    const { position } = this.hero;
    const high = SOLDIER * size;
    const dz = z - position.z;
    return dz > -0.3 && dz < 0.75 * high && Math.abs(x - position.x) < 0.32 * high;
  }
}

const M = new THREE.Matrix4();
const V = new THREE.Vector3();
const E = new THREE.Euler(0, 0, 0, "YXZ");
