import * as THREE from "three";
import { COUNT_SIGNS, OMEN_ICONS } from "../content/omenIcons";
import { BALL, LAVA, STATUES } from "../content/omens";
import { Ball } from "../game/omens/ball";
import { Lava } from "../game/omens/lava";
import type { Omen } from "../game/omens/Omen";
import { Statues } from "../game/omens/statues";
import { markerSprite } from "./markers";
import { HOSTILE_FX } from "./teamColor";
import { COMMON } from "./vfx/shaders";

/** How high over the hero the count is shown, and how big it is (m). */
const SIGN_HEIGHT = 3.1;
const SIGN_SIZE = 1.45;
/** The ground the lava covers round the hero (m): past every screen's edge. */
const LAVA_WIDE = 48;
const LAVA_DEEP = 40;
/** The ball comes down from this high (m). */
const SKY = 11;
const LEATHER = 0xd08a48;
const SEAM = 0x8c2c22;
const STUD = 0xffd36a;

const ground = (width: number, depth: number) => new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);

const shader = (uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      ...uniforms,
    },
    vertexShader,
    fragmentShader: COMMON + fragmentShader,
    transparent: true,
    depthWrite: false,
  });

/** The eye on the ground round the hero: shut, a line with lashes; open, an iris that looks about. */
const eyeMaterial = () =>
  shader(
    { uOpen: { value: 0 }, uGlow: { value: 0 }, uAlpha: { value: 0 } },
    /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    /* glsl */ `
      uniform float uOpen, uGlow, uAlpha;
      varying vec2 vP;
      void main() {
        float x = vP.x / 6.1;
        if (abs(x) > 1.0) discard;
        float lid = 3.7 * uOpen * (1.0 - x * x);
        float y = abs(vP.y);
        float d = length(vP);
        float turn = atan(vP.y, vP.x) / TAU;
        float a = line(y - lid, 0.075);
        // Lashes, outward from both lids.
        float lash = step(0.86, fract(vP.x * 0.85 + 0.43)) * step(lid, y) * step(y, lid + 0.55 * (1.0 - x * x));
        a = max(a, lash * 0.75);
        float inside = step(y, lid);
        a = max(a, inside * line(d - 2.75, 0.075));
        a = max(a, inside * line(d - 1.25, 0.06) * 0.9);
        float ray = step(0.55, fract(turn * 26.0 + uTime * 0.12)) * step(1.4, d) * step(d, 2.55);
        a = max(a, inside * ray * 0.34);
        a = max(a, inside * step(d, 2.75) * 0.1);
        a *= uAlpha * (0.45 + 0.55 * uGlow);
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.95, 0.72, 0.3), vec3(1.0, 0.95, 0.72), uGlow), a);
      }`,
  );

/** Lava with a crust that breaks and closes, and the islands' shores in it. */
const lavaMaterial = () =>
  shader(
    {
      uIsles: { value: Array.from({ length: LAVA.most + 1 }, () => new THREE.Vector4()) },
      uAlpha: { value: 0 },
    },
    /* glsl */ `
      varying vec2 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    /* glsl */ `
      #define ISLES ${LAVA.most + 1}
      uniform vec4 uIsles[ISLES];
      uniform float uAlpha;
      varying vec2 vW;
      void main() {
        // How far inside the nearest shore (m), and whether that island is going down.
        float land = -9.0, going = 0.0;
        for (int k = 0; k < ISLES; k++) {
          vec4 s = uIsles[k];
          if (s.z <= 0.0) continue;
          vec2 to = vW - s.xy;
          float ragged = 0.09 * sin(atan(to.y, to.x) * 7.0 + s.x * 5.0) + 0.05 * sin(atan(to.y, to.x) * 13.0 + s.y);
          float q = s.z + ragged - length(to);
          if (q > land) { land = q; going = s.w; }
        }
        float blink = going * step(0.5, fract(uTime * (2.0 + 4.0 * going)));
        if (land > 0.3) {
          // Dry land: the battlefield itself, reddening as it goes down.
          if (blink < 0.01) discard;
          gl_FragColor = vec4(1.0, 0.42, 0.1, 0.26 * blink * uAlpha);
          return;
        }
        if (land > 0.0) {
          vec3 rock = land > 0.2 ? vec3(0.83, 0.72, 0.56) : vec3(0.27, 0.19, 0.17);
          gl_FragColor = vec4(mix(rock, vec3(1.0, 0.55, 0.15), blink), uAlpha);
          return;
        }
        vec2 p = vW * 0.62;
        float slow = uTime * 0.09;
        vec2 warp = vec2(noise(p * 1.4 + slow), noise(p * 1.4 - slow + 7.3));
        float n = noise(p * 1.7 + warp * 1.6 + vec2(slow, -slow * 0.7));
        float crack = 1.0 - smoothstep(0.0, 0.13, abs(n - 0.5));
        float shore = smoothstep(-0.55, 0.0, land);
        float heat = bands(max(crack * (0.36 + 0.44 * noise(p * 4.0 - slow * 3.0)), shore * 0.85), 5.0);
        vec3 color =
          heat > 0.75 ? vec3(1.0, 0.8, 0.33)
          : heat > 0.55 ? vec3(1.0, 0.5, 0.12)
          : heat > 0.35 ? vec3(0.76, 0.24, 0.07)
          : heat > 0.15 ? vec3(0.42, 0.11, 0.06)
          : vec3(0.2, 0.07, 0.07);
        gl_FragColor = vec4(color, 0.95 * uAlpha);
      }`,
  );

/** A ball sewn of leather: three seams round it that cross, a stud where they do. */
function ballGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(BALL.radius, 3);
  const at = geometry.getAttribute("position");
  const colors = new Float32Array(at.count * 3);
  const c = new THREE.Color();
  const middle = new THREE.Vector3();
  const corner = new THREE.Vector3();
  for (let v = 0; v < at.count; v += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(at, v + k));
    middle.normalize();
    const seams = [middle.x, middle.y, middle.z].filter((n) => Math.abs(n) < 0.17).length;
    c.setHex(seams === 0 ? LEATHER : seams === 1 ? SEAM : STUD);
    // The eight patches between the seams are not all of one hide.
    if (seams === 0 && middle.x * middle.y * middle.z > 0) c.multiplyScalar(1.22);
    for (let k = 0; k < 3; k++) c.toArray(colors, (v + k) * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const disc = (color: number, opacity: number, inner: number, outer: number) =>
  new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );

/** 眾神的遊戲's looks: the eye and its count, the lava and its islands, the ball. */
export class GamesView {
  readonly group = new THREE.Group();
  private readonly signs = [...COUNT_SIGNS, OMEN_ICONS.statues].map((art) => markerSprite(art, SIGN_SIZE));
  private readonly sizes = this.signs.map((sign) => sign.scale.clone());
  private readonly eye = new THREE.Mesh(ground(12.6, 9.6), eyeMaterial());
  private readonly lava = new THREE.Mesh(ground(LAVA_WIDE, LAVA_DEEP), lavaMaterial());
  private readonly ball = new THREE.Mesh(
    ballGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  private readonly shadow = disc(0x000000, 0.34, 0, BALL.radius * 0.95);
  private readonly owner = disc(0xffffff, 0.9, BALL.radius * 1.25, BALL.radius * 1.42);
  private readonly axis = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private lastX = 0;
  private lastZ = 0;
  /** How far the eye is open. */
  private open = 0;

  constructor() {
    this.eye.renderOrder = 0.4;
    this.lava.renderOrder = -1.5;
    this.shadow.renderOrder = -0.9;
    this.owner.renderOrder = 0.5;
    for (const mesh of [this.eye, this.lava, this.ball, this.shadow, this.owner]) mesh.frustumCulled = false;
    this.group.add(...this.signs, this.eye, this.lava, this.ball, this.shadow, this.owner);
  }

  /** How hard the eye looks, 0–1: the world round the hero darkens with it. */
  get stare(): number {
    return this.open;
  }

  /** `k`: how far the world has changed (0–1). */
  update(rule: Omen | null, k: number, dt: number, now: number, hx: number, hz: number): void {
    this.drawEye(rule instanceof Statues ? rule : null, k, dt, now, hx, hz);
    this.drawLava(rule instanceof Lava ? rule : null, k, now, hx, hz);
    this.drawBall(rule instanceof Ball ? rule : null, now);
  }

  private drawEye(rule: Statues | null, k: number, dt: number, now: number, hx: number, hz: number): void {
    const { eye, signs } = this;
    eye.visible = rule !== null;
    for (const sign of signs) sign.visible = false;
    if (!rule) {
      this.open = 0;
      return;
    }
    const shutting = rule.looks && rule.seen > STATUES.open - 0.16;
    const want = rule.looks && !shutting ? 1 : 0;
    this.open += (want - this.open) * Math.min(1, dt * 16);
    eye.position.set(hx, 0.03, hz);
    const u = eye.material.uniforms;
    u.uTime.value = now;
    u.uOpen.value = this.open;
    // It glows with every beat, and stays bright while it looks.
    u.uGlow.value = Math.max(this.open, Math.max(0, 1 - rule.since * 3) * (rule.count / 3));
    u.uAlpha.value = k * (rule.looks ? 1 : 0.35 + 0.2 * rule.count);
    const n = rule.looks ? 3 : rule.count - 1;
    if (n < 0) return;
    const sign = signs[n];
    sign.visible = true;
    sign.position.set(hx, SIGN_HEIGHT, hz);
    // Each comes with a jump.
    const pop = 1 + 0.55 * Math.max(0, 1 - rule.since * 7);
    sign.scale.copy(this.sizes[n]).multiplyScalar(pop);
  }

  private drawLava(rule: Lava | null, k: number, now: number, hx: number, hz: number): void {
    const { lava } = this;
    lava.visible = rule !== null;
    if (!rule) return;
    lava.position.set(hx, 0.012, hz);
    const u = lava.material.uniforms;
    u.uTime.value = now;
    u.uAlpha.value = Math.min(1, k * 1.6);
    const spots = u.uIsles.value as THREE.Vector4[];
    spots.forEach((spot, i) => {
      const isle = rule.isles[i];
      if (isle) spot.set(isle.x, isle.z, rule.reach(isle), rule.sinking(isle));
      else spot.set(0, 0, 0, 0);
    });
  }

  private drawBall(rule: Ball | null, now: number): void {
    const { ball, shadow, owner } = this;
    ball.visible = shadow.visible = owner.visible = rule !== null;
    if (!rule) return;
    const { x, z, high } = rule;
    const dx = x - this.lastX;
    const dz = z - this.lastZ;
    const d = Math.hypot(dx, dz);
    this.lastX = x;
    this.lastZ = z;
    // It rolls about the axle across its way (not when it has just appeared somewhere).
    if (d > 1e-4 && d < 2) {
      this.axis.set(dz / d, 0, -dx / d);
      ball.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, d / BALL.radius));
    }
    // About to be kicked at the hero it trembles.
    const shake = rule.theirs && rule.speed === 0 ? Math.sin(now * 70) * 0.05 : 0;
    ball.position.set(x + shake, BALL.radius + high * high * SKY, z);
    shadow.position.set(x, 0.02, z);
    shadow.scale.setScalar(1 - 0.5 * high);
    owner.position.set(x, 0.025, z);
    owner.scale.setScalar(1 + 0.08 * Math.sin(now * 6));
    owner.material.color.setHex(rule.theirs ? HOSTILE_FX : 0xffe08a);
    owner.visible = high === 0;
  }
}
