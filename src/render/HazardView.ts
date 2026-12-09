import * as THREE from "three";
import type { Hazard, Hazards } from "../game/Hazards";
import { HOSTILE_FX } from "./teamColor";

const GROUND_Y = 0.03;
const MAX_SHOTS = 96;
const SHOT_HEIGHT = 0.9;
/** Width (m) of the hostile edge round every enemy shape… */
const EDGE = 0.14;
/** …and round a boss's ultimate, heavy enough to read apart from everything else on the ground. */
const ULTIMATE_EDGE = 0.5;
/** Enemy projectiles: a core in their own colour inside a darker hostile halo this much bigger. */
const HALO_SCALE = 2;
const HALO_COLOR = new THREE.Color(HOSTILE_FX).multiplyScalar(0.75);
const SAFE_COLOR = 0x6aff9c;
const SAFE_EDGE = 0xffffff;

/** The four layers shapes are drawn in, back to front (each is one draw for every hazard). */
const LAYER_ORDERS = [1, 2, 3, 4] as const;
type Layer = 0 | 1 | 2 | 3;
const FILL_LAYER: Layer = 0;
const SAFE_FILL_LAYER: Layer = 1;
const SAFE_EDGE_LAYER: Layer = 2;
const EDGE_LAYER: Layer = 3;

/** One flat piece of a hazard's shape, in world space, ready to copy into its layer's batch. */
export interface Part {
  /** The hazard it belongs to. */
  id: number;
  layer: Layer;
  positions: Float32Array;
  index: ArrayLike<number>;
  /** Linear RGB. */
  r: number;
  g: number;
  b: number;
  /** The hostile edge (pulsing, always strong) rather than a fill that follows the warning. */
  edge: boolean;
  /** Where its vertices start in the layer's batch, after the last rebuild. */
  start: number;
}

interface Shape {
  parts: Part[];
  seen: number;
}

/**
 * Every hazard's pieces of one layer, merged into one mesh: one draw however many hazards there
 * are (late swamp has about a hundred on screen). Positions and triangles are rewritten only when a
 * hazard comes or goes; each frame only the alphas change. Shapes lie flat facing up and the
 * camera always looks down, so one side is enough.
 */
class FlatBatch {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private positions = new Float32Array(0);
  private colors = new Float32Array(0);
  private index = new Uint32Array(0);
  private parts: Part[] = [];

  constructor(order: number) {
    this.mesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    );
    this.mesh.renderOrder = order;
    // Hazards spread over the whole arena; the batch is cheap to draw whole.
    this.mesh.frustumCulled = false;
    this.grow(1024, 2048);
  }

  /** Lay out `parts` from scratch. */
  rebuild(parts: Part[]): void {
    this.parts = parts;
    let vertices = 0;
    let indices = 0;
    for (const p of parts) {
      vertices += p.positions.length / 3;
      indices += p.index.length;
    }
    if (vertices > this.positions.length / 3 || indices > this.index.length)
      this.grow(vertices * 2, indices * 2);
    let v = 0;
    let i = 0;
    for (const p of parts) {
      p.start = v;
      this.positions.set(p.positions, v * 3);
      const count = p.positions.length / 3;
      for (let k = 0; k < count; k++) {
        const c = (v + k) * 4;
        this.colors[c] = p.r;
        this.colors[c + 1] = p.g;
        this.colors[c + 2] = p.b;
      }
      for (let k = 0; k < p.index.length; k++) this.index[i + k] = p.index[k] + v;
      v += count;
      i += p.index.length;
    }
    const geometry = this.mesh.geometry;
    geometry.setDrawRange(0, i);
    geometry.attributes.position.needsUpdate = true;
    geometry.index!.needsUpdate = true;
    this.mesh.visible = i > 0;
  }

  /** Set every part's alpha (`fill` or `edge` by its kind) for this frame. */
  setAlphas(fill: (p: Part) => number, edge: (p: Part) => number): void {
    for (const p of this.parts) {
      const a = p.edge ? edge(p) : fill(p);
      const end = p.start + p.positions.length / 3;
      for (let k = p.start; k < end; k++) this.colors[k * 4 + 3] = a;
    }
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }

  private grow(vertices: number, indices: number): void {
    this.positions = new Float32Array(vertices * 3);
    this.colors = new Float32Array(vertices * 4);
    this.index = new Uint32Array(indices);
    // A buffer cannot change size once on the GPU: a bigger batch is a new geometry.
    this.mesh.geometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(this.colors, 4).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh.geometry = geometry;
  }
}

/**
 * Draws hazards on the ground: the shape of every telegraphed strike (filling in as it is about
 * to land), slowing zones, burning ground (flickering) and harmless aim lines; plus enemy projectiles. Reads Hazards only.
 * Every shape has a pulsing hostile edge and every projectile a hostile halo: the fill may be ice
 * or shadow, but the edge says "enemy" (the hero's own effects never draw it).
 * A shape's vertices are made when its hazard appears (a few per second at most); all shapes are
 * drawn in four merged batches (FlatBatch), one per layer.
 */
export class HazardView {
  readonly group = new THREE.Group();
  private readonly shapes = new Map<number, Shape>();
  private readonly batches = LAYER_ORDERS.map((order) => new FlatBatch(order));
  /** Opacities this frame, by hazard id (fills, then edges). */
  private readonly fillAlpha = new Map<number, number>();
  private readonly edgeAlpha = new Map<number, number>();
  private readonly shots: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly color = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();
  private frame = 0;

  constructor(private readonly hazards: Hazards) {
    this.shots = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial(),
      MAX_SHOTS,
    );
    this.shots.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHOTS * 3), 3);
    this.shots.frustumCulled = false;
    this.shots.count = 0;
    this.halos = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.16 * HALO_SCALE, 0),
      new THREE.MeshBasicMaterial({ color: HALO_COLOR, transparent: true, opacity: 0.7, depthWrite: false }),
      MAX_SHOTS,
    );
    this.halos.frustumCulled = false;
    this.halos.count = 0;
    this.halos.renderOrder = 4;
    this.shots.renderOrder = 5;
    this.group.add(this.halos, this.shots, ...this.batches.map((b) => b.mesh));
  }

  update(now: number): void {
    const frame = ++this.frame;
    let changed = false;
    for (const h of this.hazards.list) {
      let shape = this.shapes.get(h.id);
      if (!shape) {
        shape = { parts: build(h), seen: 0 };
        this.shapes.set(h.id, shape);
        changed = true;
      }
      shape.seen = frame;
      let opacity = opacityOf(h, now);
      // Burning ground flickers, so it never reads as a still (slowing) fog.
      if (h.role === "zone" && h.burn > 0) opacity *= 0.8 + 0.35 * Math.sin(now * 9 + h.id);
      this.fillAlpha.set(h.id, opacity);
      const edge = (h.role === "zone" ? 0.45 : 0.7) + 0.3 * Math.sin(now * 12);
      this.edgeAlpha.set(h.id, Math.min(opacity * 3, edge));
    }
    for (const [id, shape] of this.shapes) {
      if (shape.seen === frame) continue;
      this.shapes.delete(id);
      this.fillAlpha.delete(id);
      this.edgeAlpha.delete(id);
      changed = true;
    }
    if (changed) {
      const layers: Part[][] = this.batches.map(() => []);
      for (const shape of this.shapes.values()) for (const p of shape.parts) layers[p.layer].push(p);
      this.batches.forEach((b, k) => b.rebuild(layers[k]));
    }
    for (const b of this.batches) {
      b.setAlphas(
        (p) => this.fillAlpha.get(p.id) ?? 0,
        (p) => this.edgeAlpha.get(p.id) ?? 0,
      );
    }

    const hz = this.hazards;
    for (let s = 0; s < hz.shotCount; s++) {
      this.matrix.makeTranslation(hz.shotX[s], SHOT_HEIGHT, hz.shotZ[s]);
      this.shots.setMatrixAt(s, this.matrix);
      this.halos.setMatrixAt(s, this.matrix);
      this.shots.setColorAt(s, this.color.setHex(hz.shotColor[s]));
    }
    this.shots.count = hz.shotCount;
    this.halos.count = hz.shotCount;
    this.shots.instanceMatrix.needsUpdate = true;
    this.halos.instanceMatrix.needsUpdate = true;
    if (this.shots.instanceColor) this.shots.instanceColor.needsUpdate = true;
  }
}

/** Strikes fill in as they near landing and blink in the last moment; zones fade out at the end. */
function opacityOf(h: Hazard, now: number): number {
  const span = Math.max(0.01, h.at - h.born);
  const t = Math.min(1, (now - h.born) / span);
  switch (h.role) {
    case "strike": {
      const blink = h.at - now < 0.2 && Math.floor(now * 20) % 2 === 0 ? 0.15 : 0;
      // An ultimate often covers the whole screen, edge out of sight: its fill has to carry it.
      return (h.ultimate ? 0.32 : 0.18) + 0.32 * t + blink;
    }
    case "zone":
      return 0.32 * Math.min(1, (h.at - now) / 0.6);
    case "warning":
      return 0.25 + 0.35 * t;
  }
}

/**
 * A hazard's pieces in world space. The three.js geometries are only a way to make the vertices:
 * they are copied out and dropped, never uploaded.
 */
export function build(h: Hazard): Part[] {
  const parts: Part[] = [];
  const rim = h.ultimate ? ULTIMATE_EDGE : EDGE;
  const color = new THREE.Color();
  const add = (geometry: THREE.BufferGeometry, hex: number, layer: Layer = FILL_LAYER): void => {
    geometry.rotateX(-Math.PI / 2).translate(h.x, GROUND_Y, h.z);
    color.setHex(hex);
    parts.push({
      id: h.id,
      layer,
      positions: geometry.attributes.position.array as Float32Array,
      index: geometry.index!.array,
      r: color.r,
      g: color.g,
      b: color.b,
      edge: hex === HOSTILE_FX,
      start: 0,
    });
    geometry.dispose();
  };
  const edge = (geometry: THREE.BufferGeometry): void => add(geometry, HOSTILE_FX, EDGE_LAYER);
  // RingGeometry angles run counter-clockwise in its XY plane; laid flat, angle θ points along
  // (cos θ, −sin θ) on the ground, so a world heading a is θ = −a.
  const heading = -Math.atan2(h.dirZ, h.dirX);
  switch (h.shape) {
    case "circle":
      add(new THREE.CircleGeometry(h.radius, 40), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - rim), h.radius, 40));
      break;
    case "line": {
      const w = h.width * 2;
      const g = new THREE.PlaneGeometry(h.length, w);
      g.translate(h.length / 2, 0, 0);
      g.rotateZ(heading);
      add(g, h.color);
      // The two long sides; a thin aim line is all edge.
      for (const side of [-1, 1]) {
        const e = new THREE.PlaneGeometry(h.length, Math.min(rim, w / 2));
        e.translate(h.length / 2, side * (w / 2 - Math.min(rim, w / 2) / 2), 0);
        e.rotateZ(heading);
        edge(e);
      }
      break;
    }
    case "arc": {
      const start = heading - h.halfAngle;
      add(new THREE.RingGeometry(0.05, h.radius, 32, 1, start, h.halfAngle * 2), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - rim), h.radius, 32, 1, start, h.halfAngle * 2));
      break;
    }
    case "ring": {
      const start = heading + h.halfAngle;
      const span = Math.PI * 2 - h.halfAngle * 2;
      add(new THREE.RingGeometry(h.inner, h.radius, 64, 1, start, span), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - rim), h.radius, 64, 1, start, span));
      edge(new THREE.RingGeometry(h.inner, h.inner + rim, 64, 1, start, span));
      break;
    }
    case "storm": {
      add(new THREE.CircleGeometry(h.radius, 48), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - rim), h.radius, 48));
      for (let k = 0; k < h.safe.length; k += 2) {
        const dx = h.safe[k] - h.x;
        const dz = -(h.safe[k + 1] - h.z);
        add(new THREE.CircleGeometry(h.safeRadius, 24).translate(dx, dz, 0), SAFE_COLOR, SAFE_FILL_LAYER);
        add(
          new THREE.RingGeometry(h.safeRadius * 0.85, h.safeRadius, 24).translate(dx, dz, 0),
          SAFE_EDGE,
          SAFE_EDGE_LAYER,
        );
      }
      break;
    }
  }
  return parts;
}
