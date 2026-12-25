import * as THREE from "three";
import { DANCE } from "../content/dancer";
import { MOST_LOOPS, MOST_PETALS, type Dance } from "../game/heroes/dancer";
import { COMMON } from "./vfx/shaders";

/** How big a flower is (m), and how fast it opens (s). */
const FLOWER = 0.33;
const OPENS = 0.18;
/** The ribbon stays this long where the blade has passed, 圓舞's pattern after it has struck (s). */
const LINGERS = 0.42;
const BLINK = 0.5;
/** Pieces of ribbon from one footprint to the next. */
const PARTS = 4;
const SAMPLES = (MOST_PETALS - 1) * PARTS + 1;
/** Over the crowd, under the sparks. */
const IN_AIR = 4.6;

/**
 * 步步生花 on the ground: a flower of light at every footprint, a ribbon along the chain when the blade
 * runs, and a pattern in what the chain has closed around. Reads the dance's rules only.
 */
export class DancerView {
  readonly group = new THREE.Group();
  private readonly flowers: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PETALS * 4), 4);
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PETALS * 4), 4);
  private readonly ribbon = ribbonMesh();
  private readonly rounds = Array.from({ length: MOST_LOOPS }, roundMesh);
  /** 鏡中之我: the same ribbon and pattern on the other side of the mirror. */
  private readonly twin = new THREE.Group();
  /** The figure the ribbon lies along: when it set out. */
  private drawn = -Infinity;

  constructor(private readonly dance: Dance) {
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index;
    shape.setAttribute("position", flat.getAttribute("position"));
    shape.setAttribute("aAt", this.at);
    shape.setAttribute("aLook", this.look);
    this.flowers = new THREE.Mesh(shape, flowerMaterial());
    this.flowers.renderOrder = 0.3;
    for (const mesh of [this.flowers, this.ribbon, ...this.rounds]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.twin.scale.z = -1;
    this.twin.add(this.ribbon.clone(), ...this.rounds.map((round) => round.clone()));
    this.group.add(this.twin);
    this.group.visible = false;
  }

  /** `now`: the shared clock. */
  update(now: number, hidden: boolean): void {
    const { dance, group } = this;
    group.visible = dance.active && !hidden;
    if (!group.visible) return;
    this.drawFlowers();
    this.drawRibbon();
    this.drawRounds(now);
    this.drawTwin();
  }

  /** (Its meshes share their shapes and materials with the real ones.) */
  private drawTwin(): void {
    const { twin, ribbon, rounds, dance } = this;
    twin.visible = dance.line !== null && dance.phase !== "steps";
    if (!twin.visible) return;
    twin.position.z = 2 * dance.line!;
    for (const [k, copy] of twin.children.entries()) {
      const own = k === 0 ? ribbon : rounds[k - 1];
      copy.visible = own.visible;
      copy.position.copy(own.position);
      copy.scale.copy(own.scale);
    }
  }

  private drawFlowers(): void {
    const { dance, at, look, flowers } = this;
    const { count, x, z, t, loops } = dance;
    // Where the blade has passed the flowers have sprung up and are gone.
    const blade = dance.phase === "steps" ? -1 : ((t - dance.begunAt) / DANCE.run) * (count - 1);
    let shown = 0;
    for (let k = 0; k < count; k++) {
      if (k < blade) continue;
      const next = Math.min(count - 1, k + 1);
      const last = Math.max(0, next - 1);
      const way = Math.atan2(z[next] - z[last], x[next] - x[last]);
      const open = Math.min(1, (t - dance.at[k]) / OPENS);
      let closed = 0;
      for (let n = 0; n < loops.count; n++) if (k >= loops.from[n] && k <= loops.to[n]) closed = 1;
      // Left foot, right foot. (By when it bloomed: the others move up when the oldest is gone.)
      const foot = dance.odd[k] === 1 ? 0.14 : -0.14;
      at.setXYZW(shown, x[k] - Math.sin(way) * foot, z[k] + Math.cos(way) * foot, way, FLOWER);
      look.setXYZW(shown++, open, count > 1 ? k / (count - 1) : 1, closed, dance.at[k]);
    }
    flowers.geometry.instanceCount = shown;
    flowers.visible = shown > 0;
    if (shown === 0) return;
    at.needsUpdate = look.needsUpdate = true;
    flowers.material.uniforms.uTime.value = t;
  }

  private drawRibbon(): void {
    const { dance, ribbon } = this;
    const since = dance.t - dance.begunAt;
    ribbon.visible = since < DANCE.run + LINGERS;
    if (!ribbon.visible) return;
    const u = ribbon.material.uniforms;
    if (this.drawn !== dance.begunAt && dance.phase === "figure") {
      this.drawn = dance.begunAt;
      u.uLong.value = lay(ribbon.geometry, dance.x, dance.z, dance.count);
      u.uReach.value = dance.reach;
    }
    u.uSince.value = since;
  }

  private drawRounds(now: number): void {
    const { dance, rounds } = this;
    const { loops } = dance;
    // (Closed, but not struck yet: the pattern only shows what will be cut.)
    const struck = dance.phase === "breath" ? dance.t - dance.begunAt - DANCE.run : -1;
    for (let k = 0; k < rounds.length; k++) {
      const round = rounds[k];
      round.visible = k < loops.count && struck < BLINK;
      if (!round.visible) continue;
      const u = round.material.uniforms;
      u.uTime.value = now;
      u.uStruck.value = struck;
      outline(round, dance, loops.from[k], loops.to[k]);
    }
  }
}

/** The ribbon's shape: two rows of points, laid along the chain by `lay`. */
function ribbonMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 3), 3));
  shape.setAttribute("aAt", new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 4), 4));
  shape.setAttribute("aAcross", new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 2), 2));
  const index = new Uint16Array((SAMPLES - 1) * 6);
  for (let k = 0; k < SAMPLES - 1; k++) {
    const a = k * 2;
    index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], k * 6);
  }
  shape.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(shape, ribbonMaterial());
  mesh.renderOrder = IN_AIR;
  mesh.visible = false;
  return mesh;
}

/** Catmull–Rom from b to c, f of the way. */
function curve(a: number, b: number, c: number, d: number, f: number): number {
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Lay the ribbon along the `count` footprints. Returns how long it is (m). */
function lay(shape: THREE.BufferGeometry, px: Float32Array, pz: Float32Array, count: number): number {
  const at = shape.getAttribute("aAt") as THREE.BufferAttribute;
  const across = shape.getAttribute("aAcross") as THREE.BufferAttribute;
  const samples = (count - 1) * PARTS + 1;
  let long = 0;
  let wasX = px[0];
  let wasZ = pz[0];
  let nx = 0;
  let nz = 0;
  for (let s = 0; s < samples; s++) {
    const k = Math.min(count - 2, Math.floor(s / PARTS));
    const f = s / PARTS - k;
    const a = Math.max(0, k - 1);
    const d = Math.min(count - 1, k + 2);
    const x = curve(px[a], px[k], px[k + 1], px[d], f);
    const z = curve(pz[a], pz[k], pz[k + 1], pz[d], f);
    const step = Math.hypot(x - wasX, z - wasZ);
    if (step > 1e-4) {
      nx = -(z - wasZ) / step;
      nz = (x - wasX) / step;
      // The first pair of points lies across the way like the second.
      if (s === 1) for (let e = 0; e < 2; e++) across.setXY(e, nx, nz);
    }
    long += step;
    for (let e = 0; e < 2; e++) {
      at.setXYZW(s * 2 + e, x, z, s / (samples - 1), e * 2 - 1);
      across.setXY(s * 2 + e, nx, nz);
    }
    wasX = x;
    wasZ = z;
  }
  at.needsUpdate = across.needsUpdate = true;
  shape.setDrawRange(0, (samples - 1) * 6);
  return long;
}

type RoundMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

function roundMesh(): RoundMesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), roundMaterial());
  mesh.renderOrder = 0.25;
  mesh.visible = false;
  return mesh;
}

/** Put `round` over the footprints `from`…`to`, and tell its shader where they are. */
function outline(round: RoundMesh, { x, z }: Dance, from: number, to: number): void {
  const u = round.material.uniforms;
  const points = u.uAt.value as THREE.Vector2[];
  let left = Infinity;
  let right = -Infinity;
  let far = Infinity;
  let near = -Infinity;
  for (let k = from; k <= to; k++) {
    points[k - from].set(x[k], z[k]);
    left = Math.min(left, x[k]);
    right = Math.max(right, x[k]);
    far = Math.min(far, z[k]);
    near = Math.max(near, z[k]);
  }
  u.uCount.value = to - from + 1;
  u.uMid.value.set((left + right) / 2, (far + near) / 2);
  u.uExtent.value.set(right - left, near - far);
  u.uSize.value = Math.max(0.5, Math.max(right - left, near - far) / 2);
  round.position.set((left + right) / 2, 0.035, (far + near) / 2);
  round.scale.set(right - left, 1, near - far);
}

const SHARED = () => ({
  uTime: { value: 0 },
  uPixel: { value: 0 },
  uHero: { value: new THREE.Vector2() },
  uCrowd: { value: 0 },
  uFloor: { value: 0 },
});

/** The wind's own colours, silvery at their brightest (as they appear on screen). */
const TONE = /* glsl */ `
const vec3 DEEP = vec3(0.10, 0.44, 0.34);
const vec3 LEAF = vec3(0.30, 0.86, 0.64);
const vec3 PALE = vec3(0.76, 1.0, 0.90);
`;

function flowerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: SHARED(),
    vertexShader: /* glsl */ `
      attribute vec4 aAt;    // x, z, the way she went, size
      attribute vec4 aLook;  // how far it has opened, its place in the chain (1: the newest), in a loop, seed
      varying vec2 vP;
      varying vec4 vLook;
      void main() {
        vP = position.xz;
        vLook = aLook;
        // It turns as it opens.
        float a = aAt.z + aLook.w * 7.0 - (1.0 - aLook.x) * 1.6;
        float c = cos(a), s = sin(a);
        vec2 p = mat2(c, s, -s, c) * position.xz * aAt.w * (0.25 + 0.75 * aLook.x) * (1.0 + 0.5 * aLook.x * (1.0 - aLook.x));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.x + p.x, 0.04, aAt.y + p.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}${TONE}
      varying vec2 vP;
      varying vec4 vLook;
      void main() {
        float r = length(vP);
        // Five petals round a heart.
        float edge = 0.36 + 0.64 * pow(abs(cos(atan(vP.y, vP.x) * 2.5)), 0.75);
        if (r > edge) discard;
        float place = vLook.y;
        float glow = vLook.z * (0.5 + 0.5 * sin(uTime * 9.0 - place * 9.0));
        float heart = step(r, 0.27);
        float tip = step(edge * 0.62, r);
        vec3 col = mix(mix(DEEP, LEAF, 0.35 + 0.65 * place), PALE, max(heart, max(tip * 0.55 * place, glow * 0.8)));
        gl_FragColor = vec4(col, (0.42 + 0.46 * place + 0.12 * vLook.z) * vLook.x);
      }`,
  });
}

function ribbonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    uniforms: { ...SHARED(), uSince: { value: 0 }, uReach: { value: 1 }, uLong: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aAt;      // x, z, how far along the chain (0–1), which edge (−1, 1)
      attribute vec2 aAcross;
      uniform float uSince, uReach, uLong;
      varying vec3 vAt;        // along (m), edge, seconds since the blade passed here
      void main() {
        float passed = uSince - aAt.z * ${DANCE.run.toFixed(3)};
        float old = clamp(passed / ${LINGERS.toFixed(3)}, 0.0, 1.0);
        vAt = vec3(aAt.z * uLong, aAt.w, passed);
        // A dancer's ribbon: narrow at the blade, wide behind it, turning about its own length.
        float wide = uReach * (0.16 + 0.5 * smoothstep(0.0, 0.3, old)) * (1.0 - 0.7 * old * old);
        float turn = aAt.z * uLong * 0.7 - uSince * 7.0;
        vec3 p = vec3(aAt.x, 0.42 + old * 0.35, aAt.y);
        p.xz += aAcross * aAt.w * wide * (0.62 + 0.38 * cos(turn));
        p.y += aAt.w * wide * 0.45 * sin(turn);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}${TONE}
      varying vec3 vAt;
      void main() {
        if (vAt.z < 0.0) discard;
        float old = vAt.z / ${LINGERS.toFixed(3)};
        float d = abs(vAt.y);
        // White only at the blade itself; behind it threads of light that thin out.
        float blade = 1.0 - smoothstep(0.0, 0.07, vAt.z);
        float threads = 0.5 + 0.5 * sin(vAt.y * 9.0 + vAt.x * 1.1);
        float body = (1.0 - d * 0.55) * (0.55 + 0.45 * step(0.45, threads));
        float a = bands((1.0 - old) * body, 5.0);
        if (a < 0.08) discard;
        vec3 col = mix(LEAF, PALE, bands(max(blade, (1.0 - d) * (1.0 - old)), 4.0));
        gl_FragColor = vec4(mix(col, vec3(1.0), blade * 0.6 * step(d, 0.6)), min(0.86, a));
      }`,
  });
}

function roundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...SHARED(),
      uAt: { value: Array.from({ length: MOST_PETALS }, () => new THREE.Vector2()) },
      uCount: { value: 0 },
      uMid: { value: new THREE.Vector2() },
      uExtent: { value: new THREE.Vector2() },
      uSize: { value: 1 },
      uStruck: { value: -1 },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uMid, uExtent;
      varying vec2 vP;
      void main() {
        // (Where it is on this side of the mirror, also for its twin on the other.)
        vP = uMid + position.xz * uExtent;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}${TONE}
      uniform vec2 uAt[${MOST_PETALS}];
      uniform vec2 uMid;
      uniform int uCount;
      uniform float uSize, uStruck;
      varying vec2 vP;
      void main() {
        bool within = false;
        float off = 100.0;
        for (int k = 0; k < uCount; k++) {
          vec2 a = uAt[k], b = uAt[k + 1 < uCount ? k + 1 : 0];
          if ((a.y > vP.y) != (b.y > vP.y) && vP.x < (a.x - b.x) * (vP.y - b.y) / (a.y - b.y) + b.x) within = !within;
          vec2 way = b - a;
          float t = clamp(dot(vP - a, way) / max(dot(way, way), 0.0001), 0.0, 1.0);
          off = min(off, length(vP - a - way * t));
        }
        if (!within) discard;
        // A rosette, one ring of petals in the other, turning.
        vec2 q = (vP - uMid) / uSize;
        float r = length(q), angle = atan(q.y, q.x) + uTime * 0.7;
        float outer = abs(r - 0.3 - 0.62 * abs(cos(angle * 3.0)));
        float inner = abs(r - 0.12 - 0.36 * abs(sin(angle * 3.0)));
        float thin = 0.065 / uSize;
        float lines = max(line(outer, thin), line(inner, thin));
        float rim = 1.0 - smoothstep(0.0, 0.5, off);
        float a, bright;
        if (uStruck < 0.0) {
          a = 0.07 + 0.2 * lines + 0.14 * rim;
          bright = 0.2;
        } else {
          float left = 1.0 - uStruck / ${BLINK.toFixed(3)};
          a = left * (0.3 + 0.5 * lines + 0.25 * rim);
          bright = left;
        }
        gl_FragColor = vec4(mix(LEAF, PALE, bands(max(lines * 0.6, bright), 4.0)), dithered(min(a, 0.8), 10.0));
        if (gl_FragColor.a < 0.03) discard;
      }`,
  });
}
