import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PUPPETS, RIFT } from "../content/rifts";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import { Puppets } from "../game/rift/Puppets";
import type { World } from "../game/rift/world";
import { ball, box, painted } from "./camp/solids";
import { CLOTH, clothScene, HOUSE, houseRow } from "./shadowCloth";

/** The cloth: how wide and high it is, and how far behind the line it hangs (m). */
const WIDE = 21.4;
const HIGH = 9;
const BEHIND = -1.7;
/** Red lacquer, gilt, and the dark of the house. */
const LACQUER = 0x8c2418;
const DEEP = 0x4a120c;
const GILT = 0xe8b040;
/** How the scenery goes by as the hero runs: far off, near by (1: with the boards). */
const DRIFT = { far: 0.16, near: 0.5 };
/** Seconds: the curtain goes up before it counts, and falls before the end. */
const RISES = 1.05;
const FALLS = 0.55;
const RODS = 48;
const LANTERNS = 14;
/** A somersault on the way from one head to the next (s), about the hero's middle (m). */
const FLIP = 0.42;
const WAIST = 0.95;
/** What the house shouts, how high it is written (m), and for how long it hangs in the air (s). */
const SHOUTS = ["好！", "妙！", "絕！", "神乎其技！"];
const LETTERS = 1.6;
const HANGS = 1.1;
/** Where it is written, from the middle of the picture (m): the hero leaps beside it. */
const ASIDE = 2.9;
/** Beside the stage it is dark, and those who watch sit there too (m to each side). */
const WINGS = 9;
const ROW = WIDE + 2 * WINGS;

const PLAIN = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/** The cloth with the lamp behind it, in bands of light, and the leather pinned to it. */
const CLOTH_LIGHT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene;
  uniform float uX;
  uniform float uTime;
  uniform float uGlow;
  void main() {
    vec2 m = vec2((vUv.x - 0.5) * ${WIDE.toFixed(1)}, vUv.y * ${HIGH.toFixed(1)});
    float flicker = 0.12 * sin(uTime * 7.0) + 0.07 * sin(uTime * 13.7) - 1.2 * uGlow;
    float d = length((m - vec2(0.0, 3.4)) * vec2(0.6, 1.0)) + flicker;
    // The weave: bands meet dot by dot.
    float weave = 0.5 * mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
    float light = clamp(1.0 - (d - 0.6) / 6.6, 0.0, 1.0);
    light = floor(light * 8.0 + weave) / 8.0;
    vec3 c = mix(vec3(0.36, 0.115, 0.04), vec3(1.0, 0.74, 0.36), light);
    vec2 size = vec2(${CLOTH.metres.toFixed(1)}, ${((CLOTH.metres * CLOTH.high) / CLOTH.wide).toFixed(1)});
    vec4 far = texture2D(uScene, vec2((m.x + uX * ${DRIFT.far}) / size.x, m.y / size.y));
    vec4 near = texture2D(uScene, vec2((m.x + uX * ${DRIFT.near}) / size.x, m.y / size.y));
    c = mix(c, vec3(1.0, 0.93, 0.7), far.b * 0.85);
    c *= mix(vec3(1.0), vec3(0.42, 0.3, 0.26), far.r);
    c *= mix(vec3(1.0), vec3(0.2, 0.09, 0.07), near.g);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

/** The curtain: folds of red, darker toward its foot, a gilt hem. */
const FOLDS = /* glsl */ `
  varying vec2 vUv;
  uniform float uDrawn;
  void main() {
    float fold = 0.5 + 0.5 * sin(vUv.x * 34.0 + 0.8 * sin(vUv.y * 5.0));
    vec3 c = mix(vec3(0.2, 0.012, 0.012), vec3(0.52, 0.035, 0.025), floor(fold * 4.0) / 3.0);
    c *= 0.62 + 0.38 * vUv.y;
    if (vUv.y < 0.045) c = vec3(0.8, 0.45, 0.06) * (0.6 + 0.4 * fold);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

/** The house: a row of heads that bob, and leap when they shout. */
const HEADS = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uHeads;
  uniform float uTime;
  uniform float uGlow;
  uniform float uRow;
  void main() {
    float u = vUv.x * ${(ROW / 1.25).toFixed(2)} + uRow * 0.5;
    float seat = floor(u);
    float wild = 0.05 + 0.24 * uGlow;
    float hop = wild * abs(sin(uTime * (3.0 + 6.0 * step(0.02, uGlow)) + seat * 1.7 + uRow));
    vec4 t = texture2D(uHeads, vec2(u / ${(HOUSE.wide / HOUSE.seat).toFixed(1)}, vUv.y * 1.3 - hop));
    if (vUv.y * 1.3 - hop > 0.98 || max(t.r, t.g) < 0.5) discard;
    vec3 rim = vec3(0.5, 0.19, 0.06) * (1.0 - 0.45 * uRow);
    gl_FragColor = vec4(t.r > 0.5 ? vec3(0.022, 0.012, 0.012) * (1.6 - uRow * 0.6) : rim, 1.0);
    #include <colorspace_fragment>
  }`;

const strip = (data: Uint8Array, wide: number, high: number) => {
  const texture = new THREE.DataTexture(data, wide, high, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
};

/** The stage round the cloth: boards, posts, a beam with a valance. */
function stageGeometry(): THREE.BufferGeometry {
  const half = WIDE / 2;
  const parts = [
    // The boards one runs on, and their front.
    box(WIDE + 2, 0.12, 3.4, 0, -0.07, 0, 0x5a3018),
    box(WIDE + 2, 0.9, 0.12, 0, -0.55, 1.7, LACQUER),
    box(WIDE + 2, 0.08, 0.14, 0, -0.14, 1.72, GILT),
    box(WIDE + 2, 0.08, 0.14, 0, -0.96, 1.72, GILT),
    box(WIDE + 2.4, 0.7, 0.8, 0, HIGH + 0.2, -0.6, LACQUER),
    box(WIDE + 2.4, 0.1, 0.86, 0, HIGH - 0.16, -0.6, GILT),
    box(WIDE + 2.4, 0.1, 0.86, 0, HIGH + 0.52, -0.6, GILT),
  ];
  for (let x = -half + 0.6; x < half; x += 1.2) parts.push(box(0.5, 0.3, 0.13, x, -0.55, 1.73, DEEP));
  // Scallops of cloth along the beam.
  const n = 17;
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * (WIDE / n);
    const flap = new THREE.CircleGeometry(WIDE / n / 2, 10, Math.PI, Math.PI).scale(1, 0.85, 1);
    parts.push(painted(flap.translate(x, HIGH - 0.2, -0.3), k % 2 ? 0xa8301e : 0xc8482c));
    parts.push(ball(0.09, x, HIGH - 0.78, -0.28, GILT, 0));
  }
  for (const side of [-1, 1]) {
    // (Whoever is still beside the stage, or already, is not to be seen.)
    parts.push(box(WINGS, 26, 0.1, side * (half + 0.7 + WINGS / 2), 3, 2.2, 0x0a0505));
    parts.push(box(0.8, HIGH + 1, 0.7, side * (half + 0.3), HIGH / 2 - 0.2, 1.9, LACQUER));
    for (const y of [0.4, 2.6, 4.8, 7]) parts.push(box(0.88, 0.14, 0.78, side * (half + 0.3), y, 1.9, GILT));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute("uv")))!;
}

/** A red lantern about its own middle, with a tassel. */
const lanternGeometry = () =>
  mergeGeometries(
    [
      ball(0.42, 0, 0, 0, 0xff5638).scale(1.08, 0.86, 1.08),
      ball(0.27, 0, 0, 0.2, 0xffb050).scale(1, 0.86, 1),
      box(0.34, 0.1, 0.34, 0, 0.38, 0, GILT),
      box(0.34, 0.1, 0.34, 0, -0.38, 0, GILT),
      box(0.07, 0.36, 0.07, 0, -0.6, 0, 0xffc850),
    ].map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute("uv")),
  )!;

function shout(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 26 * text.length + 8;
  canvas.height = 32;
  const g = canvas.getContext("2d")!;
  g.font = "900 26px 'Noto Serif TC', 'Microsoft JhengHei', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 6;
  g.strokeStyle = "#3a0c08";
  g.strokeText(text, canvas.width / 2, 17);
  g.fillStyle = "#ffe080";
  g.fillText(text, canvas.width / 2, 17);
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  sprite.renderOrder = 5;
  // (A long one is written smaller: an upright phone sees no more than that.)
  const high = LETTERS * Math.min(1, 3 / text.length);
  sprite.scale.set((canvas.width / canvas.height) * high, high, 1);
  sprite.visible = false;
  return sprite;
}

const clamp = (u: number) => Math.min(1, Math.max(0, u));
const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * 皮影戲: the lit cloth with its scenery, the stage round it, the curtain, the rods the puppets are led by,
 * the lanterns on their strings and the house that shouts. Reads `Puppets` only; built when first seen.
 */
export class PuppetView {
  readonly group = new THREE.Group();
  /** What goes along with the picture. */
  private readonly theatre = new THREE.Group();
  private cloth?: THREE.ShaderMaterial;
  private house: THREE.ShaderMaterial[] = [];
  private curtains: THREE.Mesh[] = [];
  private lines!: THREE.InstancedMesh;
  private lanterns!: THREE.InstancedMesh;
  private shouts: THREE.Sprite[] = [];
  private shouted = { at: -9, text: 0, lean: 0.09 };
  private seen = -1;
  private glow = 0;
  private readonly o = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly hero: Hero,
  ) {
    this.group.visible = false;
  }

  /** Make it, if it is not there yet. Whether there is something new to compile. */
  prepare(): boolean {
    if (this.cloth) return false;
    this.build();
    return true;
  }

  private build(): void {
    const { theatre, group } = this;
    this.cloth = new THREE.ShaderMaterial({
      vertexShader: PLAIN,
      fragmentShader: CLOTH_LIGHT,
      uniforms: {
        uScene: { value: strip(clothScene(), CLOTH.wide, CLOTH.high) },
        uX: { value: 0 },
        uTime: { value: 0 },
        uGlow: { value: 0 },
      },
    });
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE, HIGH).translate(0, HIGH / 2, BEHIND),
      this.cloth,
    );
    const wood = new THREE.Mesh(stageGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    theatre.add(cloth, wood);
    const heads = strip(houseRow(), HOUSE.wide, HOUSE.high);
    for (const row of [1, 0]) {
      const material = new THREE.ShaderMaterial({
        vertexShader: PLAIN,
        fragmentShader: HEADS,
        uniforms: {
          uHeads: { value: heads },
          uTime: { value: 0 },
          uGlow: { value: 0 },
          uRow: { value: row },
        },
      });
      const plane = new THREE.PlaneGeometry(ROW, 2.9).translate(0, row ? -1.35 : -2.2, row ? 4 : 5.5);
      this.house.push(material);
      theatre.add(new THREE.Mesh(plane, material));
    }
    for (const side of [-1, 1]) {
      const plane = new THREE.PlaneGeometry(WIDE / 2 + 0.2, HIGH).translate(
        (-side * (WIDE / 2 + 0.2)) / 2,
        0,
        0,
      );
      const curtain = new THREE.Mesh(
        plane,
        new THREE.ShaderMaterial({ vertexShader: PLAIN, fragmentShader: FOLDS, side: THREE.DoubleSide }),
      );
      curtain.position.set((side * WIDE) / 2, HIGH / 2, 1.5);
      this.curtains.push(curtain);
      theatre.add(curtain);
    }
    this.lines = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0x3a1c10 }),
      RODS + LANTERNS,
    );
    this.lanterns = new THREE.InstancedMesh(
      lanternGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true }),
      LANTERNS,
    );
    this.lines.frustumCulled = this.lanterns.frustumCulled = false;
    this.shouts = SHOUTS.map(shout);
    theatre.add(...this.shouts);
    group.add(theatre, this.lines, this.lanterns);
  }

  /** The camera is at `x` now. */
  follow(x: number): void {
    if (!this.group.visible || !this.cloth) return;
    this.theatre.position.x = x;
    // (By whole dots of the strip, so that it does not crawl.)
    const dot = CLOTH.metres / CLOTH.wide / DRIFT.near;
    this.cloth.uniforms.uX.value = Math.round((x - RIFT.place.x) / dot) * dot;
  }

  update(world: World | null, now: number, dt: number): void {
    const { group, hero } = this;
    if (!(world instanceof Puppets)) {
      if (!group.visible) return;
      group.visible = false;
      this.tumble(0, 0);
      hero.seat(0, 0, 0);
      return;
    }
    this.prepare();
    if (!group.visible) {
      group.visible = true;
      this.seen = world.landed.at;
      this.shouted.at = -9;
      this.glow = 0;
      this.theatre.position.set(hero.position.x, 0, world.z);
    }
    this.glow = Math.max(0, this.glow - dt / 1.4);
    this.leap(world, now);
    this.string(world, now);
    this.cheer(world, now);
    const { uTime, uGlow } = this.cloth!.uniforms;
    uTime.value = now;
    uGlow.value = this.glow;
    for (const { uniforms } of this.house) {
      uniforms.uTime.value = now;
      uniforms.uGlow.value = this.glow;
    }
    const end = RIFT.seconds - RIFT.overture;
    const open = smooth(clamp((world.t + RIFT.overture) / RISES)) * smooth(clamp((end - world.t) / FALLS));
    for (const curtain of this.curtains) curtain.scale.x = 1 - 0.88 * open;
  }

  /** The hero in the air, head over heels after every other head. */
  private leap(world: Puppets, now: number): void {
    const { row, at } = world.landed;
    const u = (now - at) / FLIP;
    const turns = world.y > 0 && row > 1 && row % 2 === 0 && u < 1 ? smooth(clamp(u)) * Math.PI * 2 : 0;
    this.tumble(world.y, turns);
  }

  /** The hero `y` above the boards, turned by `a` about its middle. */
  private tumble(y: number, a: number): void {
    this.hero.tumble(a);
    this.hero.seat(0, y + WAIST * (1 - Math.cos(a)), WAIST * Math.sin(a));
  }

  /** A line from (x, y) to (tx, ty). */
  private line(k: number, x: number, y: number, tx: number, ty: number, z: number, wide: number): void {
    const { o } = this;
    o.position.set((x + tx) / 2, (y + ty) / 2, z);
    o.rotation.set(0, 0, Math.atan2(ty - y, tx - x));
    o.scale.set(Math.hypot(tx - x, ty - y), wide, wide);
    o.updateMatrix();
    this.lines.setMatrixAt(k, o.matrix);
  }

  /** The rods the puppets are led by, the lanterns and what they hang on. */
  private string(world: Puppets, now: number): void {
    const { swarm, hero, lines, lanterns, o } = this;
    const { x: hx } = hero.position;
    let n = 0;
    this.line(n++, hx, world.y + 1.1, hx + (world.y > 0 ? 0.5 : 0.8), -0.1, world.z - 0.2, 0.07);
    for (let i = 0; i < swarm.count && n < RODS; i++) {
      if (!swarm.isAlive(i) || Math.abs(swarm.x[i] - hx) > 15) continue;
      const back = -swarm.mark[i];
      this.line(n++, swarm.x[i], 1.15, swarm.x[i] + back * 0.85, -0.1, swarm.z[i] - 0.12, 0.06);
    }
    let lit = 0;
    for (const lantern of world.lanterns) {
      if (lit === LANTERNS) break;
      if (Math.abs(lantern.x - hx) > 16) continue;
      const since = lantern.litAt < 0 ? 9 : world.t - lantern.litAt;
      // Knocked, it swings up and burns down; then another one is let down.
      const sway =
        0.07 * Math.sin(now * 1.8 + lantern.x) + 0.9 * Math.exp(-since * 2.6) * Math.sin(since * 11);
      const y = lantern.y;
      const x = lantern.x + sway;
      this.line(n++, lantern.x, HIGH, x, y + 0.4, world.z - 0.9, 0.05);
      o.position.set(x, y, world.z - 0.8);
      o.rotation.set(0, 0, sway * 0.5);
      o.scale.setScalar(lantern.litAt < 0 ? 1 : 1 + 0.35 * Math.exp(-since * 4));
      o.updateMatrix();
      lanterns.setMatrixAt(lit, o.matrix);
      const burns = lantern.litAt < 0 ? 1 : 1.5 * Math.exp(-since * 0.9) + 0.18;
      lanterns.setColorAt(lit++, this.color.setScalar(burns));
    }
    lines.count = n;
    lanterns.count = lit;
    lines.instanceMatrix.needsUpdate = lanterns.instanceMatrix.needsUpdate = true;
    if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true;
  }

  /** The house shouts for a long row. */
  private cheer(world: Puppets, now: number): void {
    const { landed } = world;
    if (landed.at !== this.seen) {
      this.seen = landed.at;
      const k = PUPPETS.cheers.indexOf(landed.row);
      if (k >= 0) {
        this.glow = 1;
        this.shouted = { at: now, text: Math.min(SHOUTS.length - 1, k), lean: -this.shouted.lean };
      }
    }
    const { at, text, lean } = this.shouted;
    const u = (now - at) / HANGS;
    const long = text === SHOUTS.length - 1;
    this.shouts.forEach((sprite, k) => {
      sprite.visible = k === text && u >= 0 && u < 1;
      if (!sprite.visible) return;
      sprite.position.set(long ? 0 : ASIDE, (long ? 7.2 : 6.3) + 0.6 * Math.sqrt(u), 1.2);
      sprite.material.rotation = long ? 0 : lean;
    });
  }
}
