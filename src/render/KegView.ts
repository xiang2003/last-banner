import * as THREE from "three";
import { KEG } from "../content/sapper";
import { KEG_STATE, MOST_SCRAPS, type Kegs } from "../game/heroes/sapper";
import { BlobShadows } from "./BlobShadows";
import type { Effects } from "./Effects";
import { KEG_FUSE, KEG_TALL, kegMesh } from "./kegMesh";
import { COMMON } from "./vfx/shaders";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** How high one leaps where somebody has fallen, how high one that is thrown flies, and what a burst scatters (m). */
const LEAPS = 0.75;
const FLIES = 1.7;
const TOSSED = 1.25;
/** A small one is so much smaller. */
const SMALL = 0.44;
/** Come to lie, it rocks so far (radians), so fast, and so long. */
const ROCKS = { far: 0.3, fast: 21, fades: 7 };
/** Kicked, it lies on its side after this long (s). */
const TIPS = 0.09;
/** Burning fuses throw sparks this often (s). */
const SHEDS = 0.035;
/** Places on the ground: a ring round each, and as few fuses as join them. */
const MARKS = KEG.most * 2;

const FLARE = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: 0xffa63c,
  life: 0.11,
  size: 0.62,
  endSize: 0.24,
  vary: 0.35,
});
const FUSE = sparkLook({
  shape: SPARK.streak,
  color: 0xfff0b0,
  endColor: 0xff7a20,
  life: 0.34,
  size: 0.09,
  endSize: 0.03,
  gravity: 7,
  drag: 1.5,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb4a48c,
  endColor: 0x6e645c,
  life: 0.45,
  size: 0.22,
  endSize: 0.5,
  gravity: -0.5,
  drag: 3,
  solid: true,
});

/**
 * 連環引信 on the field: the kegs themselves, standing, thrown or rolling on their sides, their burning
 * fuses, the small ones a burst scatters, and on the ground a ring round each and the fuse that runs from one
 * to the next: what hangs together goes up together. Reads the kegs' rules only.
 */
export class KegView {
  readonly group = new THREE.Group();
  private readonly barrels = kegMesh(KEG.most + MOST_SCRAPS);
  private readonly shadows = new BlobShadows(KEG.most + MOST_SCRAPS);
  private readonly ground: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  /** How far each still is from those that are joined, and from which of them. */
  private readonly far = new Float32Array(KEG.most);
  private readonly via = new Int8Array(KEG.most);
  private shedAt = 0;
  private sheds = false;

  constructor(
    private readonly kegs: Kegs,
    private readonly effects: Effects,
  ) {
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index;
    shape.setAttribute("position", flat.getAttribute("position"));
    shape.setAttribute("aAt", this.at);
    shape.setAttribute("aLook", this.look);
    this.ground = new THREE.Mesh(shape, groundMaterial());
    this.ground.frustumCulled = false;
    this.ground.renderOrder = 0.3;
    this.group.add(this.barrels, this.shadows.mesh, this.ground);
    this.group.visible = false;
  }

  update(hidden: boolean): void {
    const { kegs, group } = this;
    group.visible = kegs.on && !hidden;
    if (!group.visible) return;
    const { t } = kegs;
    // (The clock starts over with a new run.)
    this.sheds = t - this.shedAt >= SHEDS || t < this.shedAt;
    if (this.sheds) this.shedAt = t;
    let n = 0;
    for (let k = 0; k < kegs.count; k++) this.drawKeg(n++, k);
    for (let s = 0; s < kegs.scraps; s++) this.drawScrap(n++, s);
    this.barrels.count = n;
    this.barrels.visible = n > 0;
    this.barrels.instanceMatrix.needsUpdate = true;
    this.shadows.commit(n);
    this.drawGround();
  }

  private drawKeg(n: number, k: number): void {
    const { kegs, p, q } = this;
    const { t } = kegs;
    const wide = kegs.wide(k) * 2;
    const age = t - kegs.since[k];
    const x = kegs.x[k];
    const z = kegs.z[k];
    if (age < KEG.hop) {
      // Out of the fallen it leaps up, or it comes flying end over end.
      const f = age / KEG.hop;
      const fromX = kegs.fromX[k];
      const fromZ = kegs.fromZ[k];
      const thrown = fromX !== x || fromZ !== z;
      const grown = Math.min(1, 0.35 + f * 1.6);
      p.set(fromX + (x - fromX) * f, 0, fromZ + (z - fromZ) * f);
      p.y = 4 * f * (1 - f) * (thrown ? FLIES : LEAPS) + (KEG_TALL / 2) * wide * grown;
      const way = thrown ? Math.atan2(z - fromZ, x - fromX) : k;
      this.across(way, (1 - f) * (thrown ? Math.PI * 2 : 1.2));
      this.place(n, wide * grown, 1 - p.y / 5);
      return;
    }
    if (kegs.state[k] === KEG_STATE.rolls) {
      this.drawRolling(n, k, wide);
      return;
    }
    // It rocks a little until it stands, and trembles once its fuse burns.
    const since = age - KEG.hop;
    const lit = kegs.state[k] === KEG_STATE.lit;
    const tremble = lit ? Math.sin(t * 90) * 0.07 : 0;
    const swells = lit ? 1 + 0.12 * Math.max(0, 1 - (kegs.at[k] - t) / 0.25) : 1;
    p.set(x, (KEG_TALL / 2) * wide * swells, z);
    this.across(
      kegs.since[k] * 7.3,
      tremble + ROCKS.far * Math.exp(-since * ROCKS.fades) * Math.sin(since * ROCKS.fast),
    );
    this.place(n, wide * swells, 1);
    if (lit) this.burn(q, wide, 0, 0);
  }

  /** On its side, turning as far as it has come. */
  private drawRolling(n: number, k: number, wide: number): void {
    const { kegs, p, q, turn, axis, effects } = this;
    const { speed, drag } = KEG.kick;
    const vx = kegs.vx[k];
    const vz = kegs.vz[k];
    const v = Math.hypot(vx, vz);
    const way = Math.atan2(vz, vx);
    const down = Math.min(1, Math.max(0, (speed - v) / drag / TIPS));
    const gone = Math.max(0, speed * speed - v * v) / (2 * drag);
    // Tipped over to the side; then it turns about the way it now points.
    axis.set(Math.cos(way), 0, Math.sin(way));
    q.setFromAxisAngle(axis, (down * Math.PI) / 2);
    axis.set(-Math.sin(way), 0, Math.cos(way));
    turn.setFromAxisAngle(axis, -gone / (wide / 2));
    q.premultiply(turn);
    p.set(kegs.x[k], (KEG_TALL / 2 + (0.5 - KEG_TALL / 2) * down) * wide, kegs.z[k]);
    // Small leaps over the uneven ground.
    p.y += Math.abs(Math.sin(gone * 2.1)) * 0.09 * Math.min(1, v / 4);
    this.place(n, wide, 1);
    this.burn(q, wide, vx * 0.25, vz * 0.25);
    if (this.sheds && v > 3) effects.spark(DUST, p.x, 0.12, p.z, -vx * 0.12, 0.7, -vz * 0.12);
  }

  private drawScrap(n: number, s: number): void {
    const { kegs, p } = this;
    const { sx, sz, sFromX, sFromZ, lands, t } = kegs;
    const f = Math.min(1, Math.max(0, 1 - (lands[s] - t) / KEG.bomblets.seconds));
    const wide = KEG.radius * 2 * SMALL;
    p.set(sFromX[s] + (sx[s] - sFromX[s]) * f, 0, sFromZ[s] + (sz[s] - sFromZ[s]) * f);
    p.y = 0.3 * wide + 4 * f * (1 - f) * TOSSED;
    this.across(Math.atan2(sz[s] - sFromZ[s], sx[s] - sFromX[s]), -f * Math.PI * 3);
    this.place(n, wide, 1 - p.y / 4);
    this.burn(this.q, wide, 0, 0);
  }

  /** Turn it by `angle` over the axis that lies across the heading `way`. */
  private across(way: number, angle: number): void {
    this.axis.set(-Math.sin(way), 0, Math.cos(way));
    this.q.setFromAxisAngle(this.axis, angle);
  }

  private place(n: number, wide: number, shade: number): void {
    const { barrels, shadows, m, p, q, s } = this;
    barrels.setMatrixAt(n, m.compose(p, q, s.setScalar(wide)));
    shadows.set(n, p.x, p.z, wide * 1.2 * Math.max(0.2, shade));
  }

  /** Its fuse burns: a flare at the end of it, and sparks that fall behind. */
  private burn(q: THREE.Quaternion, wide: number, vx: number, vz: number): void {
    if (!this.sheds) return;
    const { tip, p, effects } = this;
    tip.set(KEG_FUSE.x, KEG_FUSE.y, 0).multiplyScalar(wide).applyQuaternion(q).add(p);
    const y = Math.max(0.12, tip.y);
    effects.spark(FLARE, tip.x, y, tip.z, 0, 0, 0);
    const a = Math.random() * Math.PI * 2;
    effects.spark(FUSE, tip.x, y, tip.z, vx + Math.cos(a) * 1.6, 2.2, vz + Math.sin(a) * 1.6);
  }

  private drawGround(): void {
    const { kegs, ground, at, look } = this;
    let n = 0;
    for (let k = 0; k < kegs.count; k++) {
      if (kegs.state[k] !== KEG_STATE.lies) continue;
      const size = kegs.wide(k) * 2.1;
      at.setXYZW(n, kegs.x[k], kegs.z[k], size, size);
      look.setXYZW(n++, 0, 0, this.ready(k), kegs.since[k] % 7);
    }
    n = this.join(n);
    ground.visible = n > 0;
    if (n === 0) return;
    ground.geometry.instanceCount = n;
    at.needsUpdate = look.needsUpdate = true;
    ground.material.uniforms.uTime.value = kegs.t;
  }

  /** How far keg `k` has settled (0: anything but a burst may still happen to it; 1: ready to go off). */
  private ready(k: number): number {
    return Math.min(1, Math.max(0, (this.kegs.t - this.kegs.since[k] - KEG.hop) / (KEG.settle - KEG.hop)));
  }

  /**
   * Lay fuses from keg to keg, as few as join all that one burst would set off: always to the one closest to
   * those that hang together already.
   */
  private join(n: number): number {
    const { kegs, far, via } = this;
    far.fill(Infinity, 0, kegs.count);
    for (let done = 0; done < kegs.count; done++) {
      let k = -1;
      for (let j = 0; j < kegs.count; j++) if (far[j] >= 0 && (k < 0 || far[j] < far[k])) k = j;
      if (far[k] < Infinity) this.fuse(n++, via[k], k, far[k]);
      far[k] = -1;
      if (kegs.state[k] === KEG_STATE.rolls) continue;
      for (let j = 0; j < kegs.count; j++) {
        if (far[j] < 0 || kegs.state[j] === KEG_STATE.rolls) continue;
        const d = Math.hypot(kegs.x[j] - kegs.x[k], kegs.z[j] - kegs.z[k]);
        if (d > KEG.spark.reach + kegs.wide(j) || d >= far[j]) continue;
        far[j] = d;
        via[j] = k;
      }
    }
    return n;
  }

  private fuse(n: number, a: number, b: number, d: number): void {
    const { kegs, at, look } = this;
    const { x, z } = kegs;
    const long = Math.max(0.05, (d - (kegs.wide(a) + kegs.wide(b)) * 0.8) / 2);
    at.setXYZW(n, (x[a] + x[b]) / 2, (z[a] + z[b]) / 2, long, 0.1);
    const way = Math.atan2(z[b] - z[a], x[b] - x[a]);
    look.setXYZW(n, way, 1, Math.min(this.ready(a), this.ready(b)), 0);
  }
}

function groundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uCrowd: { value: 0 },
      uFloor: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aAt;    // x, z, half its length and half its width (m)
      attribute vec4 aLook;  // its heading, a ring (0) or a fuse (1), how plain it is, seed
      varying vec2 vP;
      varying vec2 vMetres;
      varying vec3 vLook;
      void main() {
        vP = position.xz;
        vMetres = position.xz * aAt.zw;
        vLook = aLook.yzw;
        float c = cos(aLook.x), s = sin(aLook.x);
        vec2 at = aAt.xy + mat2(c, s, -s, c) * vMetres;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x, 0.035, at.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP;
      varying vec2 vMetres;
      varying vec3 vLook;
      void main() {
        if (vLook.x < 0.5) {
          // Eight strokes going round it, breathing slowly.
          float r = length(vP);
          if (r > 1.0 || r < 0.84) discard;
          float stroke = fract(atan(vP.y, vP.x) / TAU * 8.0 + uTime * 0.16 + vLook.z);
          if (stroke > 0.56) discard;
          float breath = 0.5 + 0.5 * sin(uTime * 2.6 + vLook.z * 2.0);
          gl_FragColor = vec4(mix(vec3(0.96, 0.62, 0.2), vec3(1.0, 0.84, 0.46), breath), vLook.y * (0.4 + 0.3 * breath));
          return;
        }
        // A twisted cord: light strands, dark between them and along both edges.
        float strand = step(0.42, fract(vMetres.x * 3.4 + vP.y * 0.3));
        float core = step(abs(vP.y), 0.5);
        vec3 col = mix(vec3(0.27, 0.18, 0.12), vec3(0.95, 0.84, 0.6), core * strand);
        gl_FragColor = vec4(col, vLook.y * mix(0.34, 0.82, core));
        if (gl_FragColor.a < 0.03) discard;
      }`,
  });
}
