import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type EnemyShotLook, type Hazards, SHOT_LOOKS, type Thrown, type Wave } from "../game/Hazards";
import { HOSTILE_FX, HOSTILE_ORDER } from "./teamColor";

const SHOT_HEIGHT = 0.9;
/** An axe slides over the ground. */
const SLIDE_HEIGHT = 0.16;
/** What turns about itself as it flies. */
const SPINNING: ReadonlySet<EnemyShotLook> = new Set<EnemyShotLook>(["dart", "leaf", "axe"]);
const GROUND_Y = 0.04;
const MOST = 96;
/** A thrown thing is seen for its last so many seconds, and rises so high for every metre it flies. */
const FLIGHT = 1.1;
const ARCH = 0.42;
/** How fast a blade spins, a flask tumbles (radians a second). */
const SPIN = 17;
const TUMBLE = 7;

type Body = EnemyShotLook | Thrown;

/** Flat triangle pointing back from the origin: a flying thing's tail. */
function tail(length: number, half: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -half, 0, 0, half, -length, 0, 0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  g.setIndex([0, 1, 2]);
  return g;
}

const cone = (r: number, length: number, sides: number) =>
  new THREE.ConeGeometry(r, length, sides).rotateZ(-Math.PI / 2);
const rod = (length: number, thick: number) => new THREE.BoxGeometry(length, thick, thick);
/** `parts` as one, all with an index. */
const join = (...parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts);

/** What flies, pointing along +x: its body, and the hostile glow round and behind it. */
const BODIES: Record<Body, () => [body: THREE.BufferGeometry, glow: THREE.BufferGeometry]> = {
  orb: () => [new THREE.SphereGeometry(0.17, 7, 5), new THREE.SphereGeometry(0.33, 7, 5)],
  arrow: () => [
    join(
      rod(0.62, 0.055),
      cone(0.11, 0.26, 4).translate(0.38, 0, 0),
      new THREE.BoxGeometry(0.16, 0.02, 0.2).translate(-0.28, 0, 0),
    ),
    join(cone(0.2, 0.5, 4).translate(0.38, 0, 0), tail(1.5, 0.13)),
  ],
  spine: () => [cone(0.12, 0.72, 5), join(cone(0.24, 0.9, 5), tail(1.1, 0.16))],
  dart: () => [
    new THREE.TorusGeometry(0.3, 0.07, 4, 9, Math.PI * 1.15).rotateX(Math.PI / 2),
    new THREE.TorusGeometry(0.31, 0.15, 4, 9, Math.PI * 1.25).rotateX(Math.PI / 2),
  ],
  ring: () => [
    new THREE.TorusGeometry(0.27, 0.05, 4, 14).rotateX(Math.PI / 2),
    new THREE.TorusGeometry(0.27, 0.13, 4, 14).rotateX(Math.PI / 2),
  ],
  // A leaf as long as a hand, folded along its rib.
  leaf: () => [
    join(
      new THREE.CircleGeometry(0.3, 6).scale(1.25, 0.5, 1).rotateX(-1.25),
      new THREE.CircleGeometry(0.3, 6).scale(1.25, 0.5, 1).rotateX(-1.9),
    ),
    new THREE.CircleGeometry(0.42, 7).scale(1.25, 0.75, 1).rotateX(-Math.PI / 2),
  ],
  // Flat on the ice: a haft, and a blade to either side of its head.
  axe: () => [
    join(
      rod(0.95, 0.07),
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 7, 1, false, 0.5, Math.PI - 1).translate(0.3, 0, 0.02),
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 7, 1, false, Math.PI + 0.5, Math.PI - 1).translate(
        0.3,
        0,
        -0.02,
      ),
    ),
    new THREE.CylinderGeometry(0.62, 0.62, 0.04, 14),
  ],
  icicle: () => [cone(0.11, 0.62, 4), join(cone(0.22, 0.8, 4), tail(0.8, 0.13))],
  flask: () => [
    join(new THREE.SphereGeometry(0.2, 7, 5), rod(0.24, 0.12).translate(0.22, 0, 0)),
    new THREE.SphereGeometry(0.34, 7, 5),
  ],
  rock: () => [
    new THREE.DodecahedronGeometry(0.34, 0),
    join(new THREE.SphereGeometry(0.5, 7, 5), tail(1.7, 0.4)),
  ],
};

/** So many of one thing in one draw. */
class Many {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;

  constructor(
    geometry: THREE.BufferGeometry,
    order: number,
    opacity: number,
    color?: THREE.ColorRepresentation,
  ) {
    const material = new THREE.MeshBasicMaterial({
      color: color ?? 0xffffff,
      // Even the solid ones: only among the see-through is the order ours to say, and a body goes over its glow.
      transparent: true,
      opacity,
      depthWrite: opacity >= 1,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, MOST);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.count = 0;
  }

  add(matrix: THREE.Matrix4, color?: THREE.Color): void {
    if (this.n >= MOST) return;
    this.mesh.setMatrixAt(this.n, matrix);
    if (color) this.mesh.setColorAt(this.n, color);
    this.n++;
  }

  /** The frame is complete. */
  close(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.n = 0;
    if (this.mesh.count === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Flat, facing up, symmetric about +x: everything but `gap` radians to either side of it, or only those. */
const band = (inner: number, half: number) =>
  new THREE.RingGeometry(inner, 1, 72, 1, half, Math.PI * 2 - half * 2).rotateX(-Math.PI / 2);
const sector = (half: number) =>
  new THREE.CircleGeometry(1, half >= Math.PI ? 32 : 18, -half, half * 2).rotateX(-Math.PI / 2);

/**
 * What the enemy throws, shoots and sends along the ground, and how near each marked blow is: from the
 * middle of its mark a second one grows, and when it fills the mark, the blow lands. Reads Hazards only.
 */
export class EnemyShots {
  readonly group = new THREE.Group();
  private readonly things = new Map<string, Many>();
  private readonly color = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YZX");
  private readonly size = new THREE.Vector3();

  constructor(private readonly hazards: Hazards) {}

  update(now: number): void {
    const { hazards } = this;
    for (let s = 0; s < hazards.shotCount; s++) {
      const look = SHOT_LOOKS[hazards.shotLook[s]];
      const heading = Math.atan2(hazards.shotDz[s], hazards.shotDx[s]);
      const yaw = SPINNING.has(look) ? now * SPIN + s : -heading;
      const y = look === "axe" ? SLIDE_HEIGHT : SHOT_HEIGHT;
      this.fly(look, hazards.shotX[s], y, hazards.shotZ[s], yaw, 0, hazards.shotColor[s]);
    }
    for (const h of hazards.list) {
      if (h.role !== "strike" || h.unseen) continue;
      const span = h.at - h.born;
      const t = Math.min(1, (now - h.born) / Math.max(0.01, span));
      if (h.thrown) this.throwAt(h.thrown, h, now);
      if (h.shape === "circle") this.grow("circle", h.x, h.z, 0, h.radius * t, h.radius * t, h.color);
      else if (h.shape === "arc") {
        const r = h.radius * t;
        this.grow(
          `arc${h.halfAngle.toFixed(2)}`,
          h.x,
          h.z,
          -Math.atan2(h.dirZ, h.dirX),
          r,
          r,
          h.color,
          h.halfAngle,
        );
      } else if (h.shape === "line") {
        this.grow("line", h.x, h.z, -Math.atan2(h.dirZ, h.dirX), h.length * t, h.width * 2, h.color);
      }
    }
    for (const w of hazards.waves) if (now >= w.born) this.wave(w);
    for (const thing of this.things.values()) thing.close();
  }

  /** Something in the air: its body in its own colour, inside the hostile glow. */
  private fly(look: Body, x: number, y: number, z: number, yaw: number, pitch: number, color: number): void {
    this.place(x, y, z, yaw, pitch, 1, 1, 1);
    const make = () => BODIES[look]();
    this.many(`${look} glow`, () => new Many(make()[1], HOSTILE_ORDER + 0.1, 0.62, HOSTILE_FX)).add(
      this.matrix,
    );
    this.many(look, () => new Many(make()[0], HOSTILE_ORDER + 0.2, 1)).add(
      this.matrix,
      this.color.setHex(color),
    );
  }

  private throwAt(what: Thrown, h: Hazards["list"][number], now: number): void {
    const flight = Math.min(FLIGHT, h.at - h.born);
    const t = 1 - (h.at - now) / flight;
    if (t <= 0) return;
    const dx = h.x - h.fromX;
    const dz = h.z - h.fromZ;
    const d = Math.hypot(dx, dz);
    const top = 1.6 + d * ARCH;
    const y = 0.9 * (1 - t) + top * 4 * t * (1 - t);
    // It points the way it flies: up at first, down at the end.
    const pitch = what === "arrow" ? Math.atan2(top * 4 * (1 - 2 * t) - 0.9, d) : now * TUMBLE;
    this.fly(what, h.fromX + dx * t, y, h.fromZ + dz * t, -Math.atan2(dz, dx), pitch, h.color);
  }

  /** The part of a mark that has filled: `long` by `wide` metres. */
  private grow(
    key: string,
    x: number,
    z: number,
    yaw: number,
    long: number,
    wide: number,
    color: number,
    half = Math.PI,
  ): void {
    this.place(x, GROUND_Y, z, yaw, 0, long, 1, wide);
    this.many(`mark ${key}`, () => {
      const g =
        key === "line"
          ? new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0)
          : sector(half);
      return new Many(g, 3, 0.34);
    }).add(this.matrix, this.color.setHex(color));
  }

  private wave(w: Wave): void {
    const yaw = -Math.atan2(w.dirZ, w.dirX);
    const key = w.half.toFixed(2);
    this.color.setHex(w.color);
    this.place(w.x, GROUND_Y + 0.02, w.z, yaw, 0, w.front, 1, w.front);
    this.many(`wave ${key}`, () => new Many(band(0.93, w.half), HOSTILE_ORDER + 0.1, 0.9)).add(
      this.matrix,
      this.color,
    );
    // Only a red rim behind it: where it has passed is safe again, and must not look like a mark.
    this.many(`rim ${key}`, () => new Many(band(0.89, w.half), HOSTILE_ORDER, 0.55, HOSTILE_FX)).add(
      this.matrix,
    );
    this.many(`wall ${key}`, () => {
      const g = new THREE.CylinderGeometry(
        1,
        1,
        0.55,
        64,
        1,
        true,
        Math.PI / 2 + w.half,
        Math.PI * 2 - w.half * 2,
      );
      return new Many(g.translate(0, 0.28, 0), HOSTILE_ORDER + 0.2, 0.45);
    }).add(this.matrix, this.color);
  }

  private place(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    sx: number,
    sy: number,
    sz: number,
  ): void {
    this.at.set(x, y, z);
    this.turn.setFromEuler(this.euler.set(0, yaw, pitch));
    this.matrix.compose(this.at, this.turn, this.size.set(Math.max(1e-3, sx), sy, Math.max(1e-3, sz)));
  }

  private many(key: string, make: () => Many): Many {
    let thing = this.things.get(key);
    if (!thing) {
      thing = make();
      this.things.set(key, thing);
      this.group.add(thing.mesh);
    }
    return thing;
  }
}
