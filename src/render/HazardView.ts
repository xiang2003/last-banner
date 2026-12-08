import * as THREE from "three";
import type { Hazard, Hazards } from "../game/Hazards";
import { HOSTILE_FX } from "./teamColor";

const GROUND_Y = 0.03;
const MAX_SHOTS = 96;
const SHOT_HEIGHT = 0.9;
/** Width (m) of the hostile edge round every enemy shape. */
const EDGE = 0.14;
/** Enemy projectiles: a core in their own colour inside a darker hostile halo this much bigger. */
const HALO_SCALE = 2;
const HALO_COLOR = new THREE.Color(HOSTILE_FX).multiplyScalar(0.75);
const SAFE_COLOR = 0x6aff9c;
const SAFE_EDGE = 0xffffff;

interface Shape {
  object: THREE.Object3D;
  /** Materials whose opacity follows the hazard's warning. */
  fills: THREE.MeshBasicMaterial[];
  /** The hostile edge: always strong, pulsing, whatever the fill colour. */
  edges: THREE.MeshBasicMaterial[];
  geometries: THREE.BufferGeometry[];
  seen: number;
}

/**
 * Shapes lie flat facing up and the camera always looks down, so one side is enough. A double-sided
 * transparent material is drawn twice (back faces, then front), and late in a run there can be
 * fifty hazards on screen.
 */
function flatMaterial(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
}

/**
 * Draws hazards on the ground: the shape of every telegraphed strike (filling in as it is about
 * to land), slowing zones, burning ground (flickering) and harmless aim lines; plus enemy projectiles. Reads Hazards only.
 * Every shape has a pulsing hostile edge and every projectile a hostile halo: the fill may be ice
 * or shadow, but the edge says "enemy" (the hero's own effects never draw it).
 * A shape's geometry is built when its hazard appears (a few per second at most) and freed after.
 */
export class HazardView {
  readonly group = new THREE.Group();
  private readonly shapes = new Map<number, Shape>();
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
    this.group.add(this.halos, this.shots);
  }

  update(now: number): void {
    const frame = ++this.frame;
    for (const h of this.hazards.list) {
      let shape = this.shapes.get(h.id);
      if (!shape) {
        shape = build(h);
        this.shapes.set(h.id, shape);
        this.group.add(shape.object);
      }
      shape.seen = frame;
      let opacity = opacityOf(h, now);
      // Burning ground flickers, so it never reads as a still (slowing) fog.
      if (h.role === "zone" && h.burn > 0) opacity *= 0.8 + 0.35 * Math.sin(now * 9 + h.id);
      for (const m of shape.fills) m.opacity = opacity;
      const edge = (h.role === "zone" ? 0.45 : 0.7) + 0.3 * Math.sin(now * 12);
      for (const m of shape.edges) m.opacity = Math.min(opacity * 3, edge);
    }
    for (const [id, shape] of this.shapes) {
      if (shape.seen === frame) continue;
      this.group.remove(shape.object);
      for (const g of shape.geometries) g.dispose();
      for (const m of shape.fills) m.dispose();
      for (const m of shape.edges) m.dispose();
      this.shapes.delete(id);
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
      return 0.18 + 0.32 * t + blink;
    }
    case "zone":
      return 0.32 * Math.min(1, (h.at - now) / 0.6);
    case "warning":
      return 0.25 + 0.35 * t;
  }
}

function build(h: Hazard): Shape {
  const object = new THREE.Group();
  object.position.set(h.x, GROUND_Y, h.z);
  const fills: THREE.MeshBasicMaterial[] = [];
  const edges: THREE.MeshBasicMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, color: number, order = 1): void => {
    const material = flatMaterial(color);
    const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), material);
    mesh.renderOrder = order;
    object.add(mesh);
    (color === HOSTILE_FX ? edges : fills).push(material);
    geometries.push(geometry);
  };
  const edge = (geometry: THREE.BufferGeometry): void => add(geometry, HOSTILE_FX, 4);
  // RingGeometry angles run counter-clockwise in its XY plane; laid flat, angle θ points along
  // (cos θ, −sin θ) on the ground, so a world heading a is θ = −a.
  const heading = -Math.atan2(h.dirZ, h.dirX);
  switch (h.shape) {
    case "circle":
      add(new THREE.CircleGeometry(h.radius, 40), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - EDGE), h.radius, 40));
      break;
    case "line": {
      const w = h.width * 2;
      const g = new THREE.PlaneGeometry(h.length, w);
      g.translate(h.length / 2, 0, 0);
      g.rotateZ(heading);
      add(g, h.color);
      // The two long sides; a thin aim line is all edge.
      for (const side of [-1, 1]) {
        const e = new THREE.PlaneGeometry(h.length, Math.min(EDGE, w / 2));
        e.translate(h.length / 2, side * (w / 2 - Math.min(EDGE, w / 2) / 2), 0);
        e.rotateZ(heading);
        edge(e);
      }
      break;
    }
    case "arc": {
      const start = heading - h.halfAngle;
      add(new THREE.RingGeometry(0.05, h.radius, 32, 1, start, h.halfAngle * 2), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - EDGE), h.radius, 32, 1, start, h.halfAngle * 2));
      break;
    }
    case "ring": {
      const start = heading + h.halfAngle;
      const span = Math.PI * 2 - h.halfAngle * 2;
      add(new THREE.RingGeometry(h.inner, h.radius, 64, 1, start, span), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - EDGE), h.radius, 64, 1, start, span));
      edge(new THREE.RingGeometry(h.inner, h.inner + EDGE, 64, 1, start, span));
      break;
    }
    case "storm": {
      add(new THREE.CircleGeometry(h.radius, 48), h.color);
      edge(new THREE.RingGeometry(Math.max(0, h.radius - EDGE), h.radius, 48));
      for (let k = 0; k < h.safe.length; k += 2) {
        const dx = h.safe[k] - h.x;
        const dz = -(h.safe[k + 1] - h.z);
        add(new THREE.CircleGeometry(h.safeRadius, 24).translate(dx, dz, 0), SAFE_COLOR, 2);
        add(new THREE.RingGeometry(h.safeRadius * 0.85, h.safeRadius, 24).translate(dx, dz, 0), SAFE_EDGE, 3);
      }
      break;
    }
  }
  return { object, fills, edges, geometries, seen: 0 };
}
