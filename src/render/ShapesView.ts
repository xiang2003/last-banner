import * as THREE from "three";
import { BUBBLES, DOMINOES, YINYANG } from "../content/omens";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Bubbles } from "../game/omens/bubbles";
import { Dominoes } from "../game/omens/dominoes";
import type { Omen } from "../game/omens/Omen";
import { Yinyang } from "../game/omens/yinyang";
import { COMMON } from "./vfx/shaders";

/** A tile: how wide, how tall and how thick (m), and how far behind the back of whoever carries it. */
const TILE = { wide: 0.88, tall: 1.5, thick: 0.2, behind: 0.34 };
/** Standing ones drawn at once: more than a screen holds. */
const STANDING = 260;
/** How far from the hero they are still drawn (m). */
const SIGHT = 17;
/** The last seconds of a fallen one, in which it sinks into the ground. */
const SINKS = 0.5;
/** Added to a tile's pips: it is of gold. */
const GOLDEN = 100;
/** Over the units, and over the film. */
const ON_TOP = 7;

const uniforms = (own: Record<string, THREE.IUniform>) => ({
  uTime: { value: 0 },
  uPixel: { value: 0 },
  uHero: { value: new THREE.Vector2() },
  ...own,
});

/** Bone on black, with pips in both halves. */
const tileMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: uniforms({ uK: { value: 0 } }),
    vertexShader: /* glsl */ `
      attribute float aPips;
      varying vec3 vAt, vN, vTurned;
      varying float vPips;
      void main() {
        vAt = position;
        vN = normal;
        vTurned = normalize(mat3(instanceMatrix) * normal);
        vPips = aPips;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform float uK;
      varying vec3 vAt, vN, vTurned;
      varying float vPips;
      float pip(vec2 p, vec2 at) { return step(length(p - at), 0.092); }
      float pipsOf(vec2 p, float n) {
        vec2 o = vec2(0.25, 0.2);
        float d = mod(n, 2.0) > 0.5 ? pip(p, vec2(0.0)) : 0.0;
        if (n > 1.5) d = max(d, max(pip(p, o), pip(p, -o)));
        if (n > 3.5) d = max(d, max(pip(p, vec2(o.x, -o.y)), pip(p, vec2(-o.x, o.y))));
        if (n > 5.5) d = max(d, max(pip(p, vec2(o.x, 0.0)), pip(p, vec2(-o.x, 0.0))));
        return d;
      }
      void main() {
        // They come up out of the ground when the omen begins, and crumble when it is over.
        if (uK < 1.0 && uK < bayer(gl_FragCoord.xy)) discard;
        float gold = step(${GOLDEN - 1}.0, vPips);
        float n = vPips - gold * ${GOLDEN}.0;
        vec3 bone = mix(vec3(0.74, 0.7, 0.6), vec3(1.0, 0.76, 0.26), gold);
        float light = 0.5 + 0.5 * max(0.0, dot(vTurned, normalize(vec3(0.25, 0.85, 0.5))));
        vec3 color = bone * light;
        if (abs(vN.z) > 0.5) {
          vec2 p = vec2(vAt.x, vAt.y - ${(TILE.tall / 2).toFixed(3)});
          float half_ = ${(TILE.tall / 4).toFixed(3)};
          float ink = p.y > 0.0 ? pipsOf(p - vec2(0.0, half_), floor(n / 7.0)) : pipsOf(p + vec2(0.0, half_), mod(n, 7.0));
          ink = max(ink, step(abs(p.y), 0.03) * step(abs(p.x), ${(TILE.wide * 0.36).toFixed(3)}));
          float edge = step(${(TILE.wide / 2 - 0.05).toFixed(3)}, abs(p.x)) + step(${(TILE.tall / 2 - 0.05).toFixed(3)}, abs(p.y));
          color = mix(color, vec3(0.1, 0.08, 0.1), ink);
          color *= edge > 0.5 ? 0.62 : 1.0;
        } else color *= 0.7;
        gl_FragColor = vec4(color, 1.0);
      }`,
  });

/** The great taiji: its light half, its dark one, the line between them, an eye in each, the eight signs round it. */
const taijiMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: uniforms({
      uYaw: { value: 0 },
      uK: { value: 0 },
      uAura: { value: new THREE.Vector4() },
    }),
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vP, vW;
      void main() {
        vP = position.xz;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      #define WIDE ${YINYANG.wide.toFixed(2)}
      #define EYE ${YINYANG.eye.toFixed(2)}
      uniform float uYaw, uK;
      uniform vec4 uAura;
      varying vec2 vP, vW;
      const int SIGNS[8] = int[8](7, 6, 5, 4, 0, 1, 2, 3);
      void main() {
        float c = cos(uYaw), s = sin(uYaw);
        vec2 q = vec2(c * vP.x + s * vP.y, c * vP.y - s * vP.x);
        float r = length(q);
        float head = length(q - vec2(0.0, WIDE * 0.5));
        float tail = length(q + vec2(0.0, WIDE * 0.5));
        bool lit = head < WIDE * 0.5 || (tail >= WIDE * 0.5 && q.x >= 0.0);
        float edge = q.x < 0.0 ? abs(head - WIDE * 0.5) : abs(tail - WIDE * 0.5);
        vec3 color = vec3(0.0);
        float a = 0.0;
        if (r < WIDE) {
          float grain = noise(q * 0.9 + (lit ? 0.0 : 9.0) + uTime * 0.12);
          color = lit ? vec3(1.0, 0.93, 0.74) : vec3(0.05, 0.07, 0.2);
          a = lit ? 0.24 + 0.08 * bands(grain, 3.0) : 0.46 + 0.1 * bands(grain, 3.0);
          float eye = min(head, tail);
          if (eye < EYE) {
            // In the light a dark eye, in the dark a light one; both breathe.
            color = head < tail ? vec3(0.06, 0.1, 0.26) : vec3(1.0, 0.95, 0.78);
            a = head < tail ? 0.6 : 0.34;
          }
          float rim = line(eye - EYE - 0.08 * sin(uTime * 3.0), 0.08);
          float cut = line(edge, 0.07);
          float glow = 0.5 * smoothstep(0.5, 0.0, edge);
          if (max(cut, glow) > a) { color = vec3(0.72, 1.0, 0.95); a = max(cut * 0.95, glow); }
          if (rim > 0.3) { color = vec3(0.62, 1.0, 0.7); a = 0.9 * rim; }
        }
        float shore = line(r - WIDE, 0.07);
        if (shore > a) { color = vec3(0.94, 0.9, 0.74); a = shore * 0.85; }
        // The eight signs: three strokes each, whole or broken.
        float turn = atan(q.y, q.x) / TAU * 8.0 + 8.0;
        float across = (fract(turn) - 0.5) * TAU / 8.0 * r;
        float up = (r - WIDE - 0.3) / 0.3;
        if (up > 0.0 && up < 3.0 && abs(across) < 0.75 && fract(up) < 0.62) {
          int bits = SIGNS[int(mod(floor(turn), 8.0))];
          bool whole = ((bits >> int(floor(up))) & 1) == 1;
          if (whole || abs(across) > 0.14) { color = vec3(0.94, 0.9, 0.74); a = 0.62; }
        }
        // What the hero gets out of where they stand.
        float halo = line(length(vW - uHero) - 0.78, 0.06) * uAura.w;
        if (halo > 0.2) { color = uAura.rgb; a = halo; }
        a *= uK;
        if (a < 0.02) discard;
        gl_FragColor = vec4(color, a);
      }`,
  });

/** Soap: hardly there in the middle, all colours at the rim (none of them the enemy's red). */
const soapMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: uniforms({}),
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `
      attribute vec2 aSoap;
      varying vec2 vP, vSoap;
      void main() {
        vP = position.xy;
        vSoap = aSoap;
        vec4 at = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        at.xy += position.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP, vSoap;
      void main() {
        float d = length(vP);
        if (d > 1.0) discard;
        float a = atan(vP.y, vP.x);
        float hue = 0.5 + 0.5 * sin(a * 2.0 + d * 5.0 + uTime * 1.3 + vSoap.x);
        vec3 color = mix(vec3(0.42, 0.93, 1.0), vec3(0.8, 0.66, 1.0), smoothstep(0.2, 0.6, hue));
        color = mix(color, vec3(1.0, 0.95, 0.68), smoothstep(0.7, 1.0, hue));
        float rim = smoothstep(0.66, 0.98, d);
        float cover = 0.1 + 0.72 * bands(rim, 3.0);
        // The window in it, and its small echo on the other side.
        float glint = step(abs(d - 0.7), 0.075) * step(abs(a - 2.25), 0.42);
        glint = max(glint, step(length(vP - vec2(0.42, -0.48)), 0.085));
        color = mix(color, vec3(1.0), glint);
        cover = max(cover, glint * 0.95);
        // About to burst by itself, it trembles between there and not there.
        cover *= 1.0 - 0.55 * vSoap.y * step(0.5, fract(uTime * 7.0));
        gl_FragColor = vec4(color, cover);
      }`,
  });

const AURAS = {
  light: new THREE.Color(0xffe08a),
  dark: new THREE.Color(0x8ab4ff),
  eye: new THREE.Color(0x9affb4),
} as const;

/** 萬物有形's looks: the tiles on everybody's back and on the ground, the great taiji, the bubbles. */
export class ShapesView {
  readonly group = new THREE.Group();
  private readonly tiles: THREE.InstancedMesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private readonly pips: THREE.InstancedBufferAttribute;
  private readonly taiji = new THREE.Mesh(
    new THREE.PlaneGeometry(YINYANG.wide * 2 + 3, YINYANG.wide * 2 + 3).rotateX(-Math.PI / 2),
    taijiMaterial(),
  );
  private readonly bubbles: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly soap: THREE.InstancedBufferAttribute;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(private readonly swarm: EnemySwarm) {
    const { wide, tall, thick } = TILE;
    const slots = STANDING + DOMINOES.room;
    const box = new THREE.BoxGeometry(wide, tall, thick).translate(0, tall / 2, 0);
    this.pips = new THREE.InstancedBufferAttribute(new Float32Array(slots), 1);
    box.setAttribute("aPips", this.pips);
    this.tiles = new THREE.InstancedMesh(box, tileMaterial(), slots);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.soap = new THREE.InstancedBufferAttribute(new Float32Array(BUBBLES.most * 2), 2);
    quad.setAttribute("aSoap", this.soap);
    this.bubbles = new THREE.InstancedMesh(quad, soapMaterial(), BUBBLES.most);
    this.bubbles.renderOrder = ON_TOP;
    for (const mesh of [this.tiles, this.taiji, this.bubbles]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  /** `k`: how far the omen has come (0–1); `t`: seconds it has ruled; `now`: the shared clock. */
  update(rule: Omen | null, k: number, t: number, now: number, hx: number, hz: number): void {
    this.drawTiles(rule instanceof Dominoes ? rule : null, k, t, hx, hz);
    this.drawTaiji(rule instanceof Yinyang ? rule : null, k, t, now, hx, hz);
    this.drawBubbles(rule instanceof Bubbles ? rule : null, t, now);
  }

  private drawTiles(rule: Dominoes | null, k: number, t: number, hx: number, hz: number): void {
    const { tiles, pips, swarm } = this;
    tiles.visible = rule !== null;
    if (!rule) return;
    let n = 0;
    for (let i = 0; i < swarm.count && n < STANDING; i++) {
      if (!swarm.isAlive(i) || !swarm.common(i) || swarm.hidden(i)) continue;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      if (Math.abs(x - hx) > SIGHT || Math.abs(z - hz) > SIGHT) continue;
      const yaw = swarm.yaw[i];
      const { behind } = TILE;
      this.put(n, x + Math.sin(yaw) * behind, swarm.sinkOffset(i, 0), z + Math.cos(yaw) * behind, yaw, 0);
      const uid = swarm.uid[i];
      pips.array[n++] = ((uid % 6) + 1) * 7 + ((uid * 5) % 6) + 1;
    }
    const { room, falls, lies, great } = DOMINOES;
    for (let back = 1; back <= Math.min(room, rule.fallen); back++) {
      const f = (rule.fallen - back) % room;
      const age = t - rule.at[f];
      // (They fell in this order: all the rest have been gone for longer.)
      if (age > lies) break;
      const tip = Math.min(1, age / falls) ** 2;
      const sunk = Math.max(0, age - lies + SINKS) / SINKS;
      this.put(n, rule.x[f], -0.3 * sunk, rule.z[f], Math.PI / 2 - rule.yaw[f], tip * 1.5);
      const place = rule.place[f];
      pips.array[n++] = (Math.floor(place / 6) % 7) * 7 + (place % 6) + (place % great === 0 ? GOLDEN : 0);
    }
    tiles.count = n;
    tiles.instanceMatrix.needsUpdate = true;
    pips.needsUpdate = true;
    tiles.material.uniforms.uK.value = k;
  }

  /** Tile `n` stands at (x, y, z), turned by `yaw` and tipped forward by `tip` (radians). */
  private put(n: number, x: number, y: number, z: number, yaw: number, tip: number): void {
    const { m, q, e, p, s } = this;
    this.tiles.setMatrixAt(n, m.compose(p.set(x, y, z), q.setFromEuler(e.set(tip, yaw, 0)), s.setScalar(1)));
  }

  private drawTaiji(rule: Yinyang | null, k: number, t: number, now: number, hx: number, hz: number): void {
    const { taiji } = this;
    taiji.visible = rule !== null;
    if (!rule) return;
    taiji.position.set(rule.x, 0.02, rule.z);
    const u = taiji.material.uniforms;
    u.uTime.value = now;
    u.uYaw.value = rule.yaw;
    u.uK.value = k;
    (u.uHero.value as THREE.Vector2).set(hx, hz);
    const aura = u.uAura.value as THREE.Vector4;
    if (rule.side === "off") aura.w = 0;
    else {
      const { r, g, b } = AURAS[rule.side];
      aura.set(r, g, b, 0.65 + 0.35 * Math.max(0, 1 - (t - rule.since) * 2));
    }
  }

  private drawBubbles(rule: Bubbles | null, t: number, now: number): void {
    const { bubbles, soap, m, q, p, s } = this;
    bubbles.visible = rule !== null;
    if (!rule) return;
    let n = 0;
    for (let b = 0; b < BUBBLES.most; b++) {
      if (rule.many[b] === 0) continue;
      // It jumps to its size, and wobbles for as long as it floats.
      const born = Math.min(1, (t - rule.at[b]) / 0.18);
      const wide = rule.wide[b] * (0.3 + 0.7 * born);
      const wobble = 0.05 * Math.sin(now * 5 + b * 2);
      p.set(rule.x[b], BUBBLES.high + 0.62 + 0.1 * Math.sin(t * 2.4 + b), rule.z[b]);
      s.set(wide * (1 + wobble), wide * (1 - wobble), 1);
      bubbles.setMatrixAt(n, m.compose(p, q.identity(), s));
      soap.setXY(n++, b * 1.7, rule.until[b] - t < 1.1 ? 1 : 0);
    }
    bubbles.count = n;
    bubbles.instanceMatrix.needsUpdate = true;
    soap.needsUpdate = true;
    bubbles.material.uniforms.uTime.value = now;
  }
}
