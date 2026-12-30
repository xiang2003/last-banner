import * as THREE from "three";
import { WEAPON_COLORS } from "../content/evolutions";
import { HARP } from "../content/harpist";
import { crossing, MOST_CHORDS, MOST_STRINGS, type Chord, type Harp } from "../game/heroes/harpist";
import { uploadUsed } from "../util/upload";
import { COMMON } from "./vfx/shaders";

/** How far from her the strings are stretched (m), and how wide the piece of ground is they are drawn on. */
const RADIUS = 1.32;
const HALF = 1.8;
/** Rings on their way at most: every chord's, on both sides of the mirror. */
const MOST_RINGS = MOST_CHORDS * MOST_STRINGS * 2;
/** A ring dies away over its last stretch (m), and is this strong on its way back. */
const DIES = 1.2;
const RETURNS = 0.75;

/**
 * 五音 on the ground: the harp round her feet, a string for each of her weapons that fills while it waits,
 * trembles as it sounds and shines until the chord; and the chord's rings, each a trembling string in its
 * weapon's colour. Reads the harp's rules only.
 */
export class HarpView {
  readonly group = new THREE.Group();
  private readonly strings: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly rings: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(MOST_RINGS * 4), 4);
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(MOST_RINGS * 4), 4);
  private readonly colour = new THREE.Color();
  private shown = 0;

  constructor(private readonly harp: Harp) {
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    this.strings = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2),
      stringMaterial(),
    );
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index;
    shape.setAttribute("position", flat.getAttribute("position"));
    shape.setAttribute("aAt", this.at);
    shape.setAttribute("aLook", this.look);
    this.rings = new THREE.Mesh(shape, ringMaterial());
    // (Over whatever her weapons leave on the ground: it is what she looks at.)
    this.rings.renderOrder = 0.3;
    this.strings.renderOrder = 1.6;
    this.strings.frustumCulled = this.rings.frustumCulled = false;
    this.group.add(this.strings, this.rings);
    this.group.visible = false;
  }

  /** (x, z): where she stands. */
  update(x: number, z: number, hidden: boolean): void {
    const { harp, group } = this;
    group.visible = harp.active && !hidden;
    if (!group.visible) return;
    this.drawStrings(x, z);
    this.drawRings();
  }

  private drawStrings(x: number, z: number): void {
    const { harp, strings, colour } = this;
    const u = strings.material.uniforms;
    strings.visible = harp.strings.length > 0;
    strings.position.set(x, 0.045, z);
    u.uTime.value = harp.t;
    u.uCount.value = harp.strings.length;
    const colours = u.uColour.value as THREE.Vector4[];
    const plays = u.uPlay.value as THREE.Vector2[];
    for (const [k, s] of harp.strings.entries()) {
      colour.setHex(WEAPON_COLORS[s.slot], THREE.LinearSRGBColorSpace);
      const since = harp.t - s.soundedAt;
      colours[k].set(colour.r, colour.g, colour.b, s.lit ? 1 : 0);
      // How far it is on its way to its next note, going by the last one.
      plays[k].set(Math.min(1, since / s.wait), since);
    }
  }

  private drawRings(): void {
    const { harp, rings, at, look } = this;
    this.shown = 0;
    for (const chord of harp.chords) this.drawChord(chord);
    rings.visible = this.shown > 0;
    rings.geometry.instanceCount = this.shown;
    if (this.shown === 0) return;
    uploadUsed(at, this.shown * 4);
    uploadUsed(look, this.shown * 4);
    rings.material.uniforms.uTime.value = harp.t;
  }

  private drawChord(chord: Readonly<Chord>): void {
    const { harp } = this;
    const n = chord.slots.length;
    if (harp.t - chord.at > n * HARP.apart + 2 * crossing(chord)) return;
    for (let k = 0; k < n; k++) {
      let r = harp.front(chord) - k * HARP.apart * HARP.speed;
      if (r <= 0) continue;
      let strength = Math.min(1, (chord.reach - r) / DIES);
      if (chord.back) {
        strength = r > chord.reach ? RETURNS * Math.min(1, (2 * chord.reach - r) / DIES) : 1;
        if (r > chord.reach) r = 2 * chord.reach - r;
      }
      if (strength <= 0 || r <= 0) continue;
      this.put(chord.x, chord.z, r, k, strength, chord.slots[k]);
      if (chord.line !== null) this.put(chord.x, 2 * chord.line - chord.z, r, k, strength, chord.slots[k]);
    }
  }

  private put(
    x: number,
    z: number,
    r: number,
    k: number,
    strength: number,
    slot: Chord["slots"][number],
  ): void {
    if (this.shown >= MOST_RINGS) return;
    this.at.setXYZW(this.shown, x, z, r, k);
    this.look.setXYZW(this.shown++, WEAPON_COLORS[slot], strength, 5 + 2 * k, k * 1.7);
  }
}

const SHARED = () => ({
  uTime: { value: 0 },
  uPixel: { value: 0 },
  uHero: { value: new THREE.Vector2() },
  uCrowd: { value: 0 },
  uFloor: { value: 0 },
});

function stringMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...SHARED(),
      uCount: { value: 1 },
      uColour: { value: Array.from({ length: MOST_STRINGS }, () => new THREE.Vector4()) },
      uPlay: { value: Array.from({ length: MOST_STRINGS }, () => new THREE.Vector2()) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform int uCount;
      uniform vec4 uColour[${MOST_STRINGS}];  // its colour, and whether it has sounded
      uniform vec2 uPlay[${MOST_STRINGS}];    // how near its next note is (0–1), and seconds since the last
      varying vec2 vP;
      void main() {
        float r = length(vP);
        if (abs(r - ${RADIUS.toFixed(2)}) > 0.42) discard;
        // Clockwise from the back.
        float n = float(uCount);
        float round = fract(atan(vP.x, -vP.y) / TAU + 1.0) * n;
        int k = min(uCount - 1, int(round));
        float gap = 0.035 * n;
        float u = (fract(round) - gap) / (1.0 - 2.0 * gap);
        if (u < 0.0 || u > 1.0) discard;
        vec4 own = uColour[k];
        vec2 play = uPlay[k];
        // It trembles as strings do: held at both ends, less and less.
        float swing = sin(u * TAU * 1.5) * sin(u * 3.1416) * cos(play.y * 55.0) * exp(-play.y * 6.0) * 0.2;
        float d = abs(r - ${RADIUS.toFixed(2)} - swing);
        float lit = own.a;
        float ready = step(u, play.x);
        vec3 col = mix(own.rgb * mix(0.5, 0.95, ready), mix(own.rgb, vec3(1.0), 0.45), lit);
        float body = step(d, mix(0.05, 0.085, lit));
        float glow = dithered((1.0 - d / 0.34) * 0.55 * lit, 4.0);
        float a = max(body * mix(mix(0.4, 0.75, ready), 1.0, lit), max(0.0, glow) * 0.6);
        if (a < 0.03) discard;
        gl_FragColor = vec4(col, a);
      }`,
  });
}

function ringMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: SHARED(),
    vertexShader: /* glsl */ `
      attribute vec4 aAt;    // x, z, how wide it is now (m), which of its chord's
      attribute vec4 aLook;  // its colour, how strong it is, how often it swings round the circle, seed
      varying vec2 vP;
      varying float vWide;
      varying vec4 vLook;
      void main() {
        float size = aAt.z + 0.6;
        vP = position.xz * size;
        vWide = aAt.z;
        vLook = aLook;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.x + vP.x, 0.05, aAt.y + vP.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP;
      varying float vWide;
      varying vec4 vLook;
      void main() {
        float swing = sin(atan(vP.y, vP.x) * vLook.z + vLook.w) * cos(uTime * 38.0 + vLook.w) * min(0.24, vWide * 0.12);
        float d = length(vP) - vWide - swing;
        if (d > 0.09 || d < -0.9) discard;
        vec3 own = unpackRgb(vLook.x);
        float body = step(abs(d), 0.062);
        // What it has just gone over still shimmers.
        float wake = dithered((1.0 + d / 0.9) * 0.4, 4.0) * step(d, 0.0);
        float a = max(body, wake * 0.42) * vLook.y;
        if (a < 0.03) discard;
        gl_FragColor = vec4(mix(own, vec3(1.0), body * 0.35), a);
      }`,
  });
}
