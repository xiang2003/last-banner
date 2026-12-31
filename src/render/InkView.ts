import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PixelArt } from "../content/icons";
import { CRANE_DOWN, CRANE_UP, DRAGON_BODY, DRAGON_CLAW, DRAGON_HEAD } from "../content/riftIcons";
import { INK } from "../content/rifts";
import { Ink } from "../game/rift/Ink";
import { CELLS, WHITE } from "../game/rift/inkSheet";
import type { World } from "../game/rift/world";
import { grain } from "./ink";
import { inkPicture, PICTURES } from "./inkPictures";
import { drawPixelArt } from "./markers";

const WIDE = INK.wide * INK.cell;
const DEEP = INK.deep * INK.cell;
/** The silk the paper is mounted on goes so far beyond it (m), and the rods it is rolled on. */
const MOUNT = { side: 0.95, over: 0.9 };
const ROD = { thick: 0.36, beyond: 0.55 };
/** Per second: ink shows, is washed away, a stroke dries into the picture, washed paper dries. */
const RATE = { shows: 7, goes: 5, dries: 2.6, water: 0.45, blooms: 5 };
/** What becomes of whoever is gone round: gold, azure, violet, jade. */
const HUES = [0xf0b030, 0x3f8ee0, 0xa06ce0, 0x35b48c].map((hex) => new THREE.Color(hex));
/** A flower for each of them: so many at most, how wide (m), how long it takes to open (s). */
const BLOSSOM = { most: 16, wide: 2.5, opens: 0.45 };
/** The cranes fly so high over the paper, and beat their wings so often a second. */
const CRANE = { most: INK.cranes.many, high: 1.5, beats: 2.6, dot: 0.115 };
/** Each time it is asked to get ready, it paints at a picture for so long (ms). */
const PAINTS = 5;
/** The dragon: how high it swims over the paper (m), how wide it is to each side, and how large its head. */
const DRAGON = { high: 0.75, wide: 0.6, dot: 0.13 };
/** Its claws: at which joints there is one on each side. */
const CLAWS = [3, 3, 9, 9] as const;
/** The seal: how wide (m), how long it takes to come down (s), and when after the brush was laid down. */
const SEAL = { wide: 3.4, falls: 0.22, at: 1.15 };
/** The camera looks down at that angle: whatever is to face it leans back so far. */
const LEAN = -((90 - 55) * Math.PI) / 180;

const { min, max, hypot } = Math;
const clamp = (k: number) => min(1, max(0, k));

/** The paper: raw where nobody has been, the picture where somebody has, black where the stroke is still wet. */
const PAPER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPicture;
    uniform sampler2D uMask;
    uniform sampler2D uBloom;
    uniform vec2 uCells;
    uniform float uSun;
    float speck(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float cloudy(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(speck(i), speck(i + vec2(1.0, 0.0)), f.x),
        mix(speck(i + vec2(0.0, 1.0)), speck(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      vec2 at = vec2(vUv.x, 1.0 - vUv.y);
      vec2 cell = at * uCells;
      // Hairs of the brush and fibres of the paper: no edge is straight.
      float rough = 0.62 * cloudy(cell * 1.7) + 0.38 * cloudy(cell * 4.6 + 7.0);
      vec2 bent = at + (vec2(cloudy(cell * 1.1 + 3.0), cloudy(cell * 1.1 + 31.0)) - 0.5) * 0.9 / uCells;
      vec4 mask = texture2D(uMask, bent);
      float ink = smoothstep(0.4, 0.6, mask.r + (rough - 0.5) * 0.42);
      float wet = smoothstep(0.38, 0.62, mask.g + (rough - 0.5) * 0.36);

      vec3 picture = texture2D(uPicture, vUv).rgb;
      float light = dot(picture, vec3(0.3, 0.59, 0.11));
      // Raw paper, and on it the finest of lines where something will be.
      vec3 raw = vec3(0.845, 0.815, 0.745) * (0.95 + 0.07 * cloudy(cell * vec2(7.0, 2.0)));
      float line = min(1.0, (abs(dFdx(light)) + abs(dFdy(light))) * 3.4);
      raw *= 1.0 - 0.17 * line;
      raw *= mix(vec3(1.0), vec3(0.72, 0.82, 0.94), 0.75 * mask.b * smoothstep(0.25, 0.6, mask.b + (rough - 0.5) * 0.5));

      vec3 c = mix(raw, picture, ink);
      // Colour gathers where it stopped.
      c *= 1.0 - 0.5 * smoothstep(0.1, 0.5, ink) * (1.0 - smoothstep(0.5, 1.0, ink));
      // Whoever was gone round.
      vec4 bloom = texture2D(uBloom, bent);
      float grown = smoothstep(0.34, 0.6, bloom.a + (rough - 0.5) * 0.7);
      vec3 hue = bloom.rgb / max(bloom.a, 0.01);
      // (More colour at its rim, and hardly any where its flower stands.)
      float rim = 1.0 - smoothstep(0.5, 0.95, bloom.a + rough * 0.3 - 0.15);
      c = mix(c, hue, grown * (0.3 + 0.5 * rim));
      // The stroke that is still open: black, with the light in its hairs.
      float hairs = cloudy(vec2(cell.x + cell.y, cell.x - cell.y) * vec2(0.9, 5.0));
      vec3 black = mix(vec3(0.012, 0.014, 0.03), vec3(0.07, 0.085, 0.16), smoothstep(0.55, 0.9, hairs));
      c = mix(c, black, wet * ink * 0.95);
      // The sun comes up in it.
      if (uSun > 0.0) {
        vec2 away = (at - vec2(0.7, 0.17)) * uCells * vec2(1.0, 0.82);
        float far = length(away);
        float r = 4.1 * min(1.0, uSun * 1.6);
        float glow = exp(-max(0.0, far - r) / 16.0) * min(1.0, uSun);
        c += vec3(0.2, 0.1, 0.02) * glow * ink;
        float rays = 0.5 + 0.5 * cos(atan(away.y, away.x) * 14.0 + uSun * 0.35);
        c += vec3(0.16, 0.1, 0.03) * smoothstep(0.55, 0.95, rays) * glow;
        c = mix(c, vec3(0.80, 0.135, 0.035), 1.0 - smoothstep(r - 0.35, r + 0.1, far + (rough - 0.5) * 0.5));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

function pixels(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** Four numbers for each cell of the paper, read between the cells. */
function sheet(data: Uint8Array): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, INK.wide, INK.deep, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  return texture;
}

/** A flat picture lying on the ground or facing the camera, `dot` metres for each of its dots. */
function card(art: PixelArt, dot: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const [w, h] = [art.rows[0].length, art.rows.length];
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w * dot, h * dot),
    new THREE.MeshBasicMaterial({
      map: pixels(drawPixelArt(art)),
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    }),
  );
}

/** Dark blue silk with small flowers of gold, and a line of gold round the paper. */
function brocade(): HTMLCanvasElement {
  const dots = 12;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((WIDE + 2 * MOUNT.side) * dots);
  canvas.height = Math.round((DEEP + 2 * MOUNT.over) * dots);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1d3a4c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#4f7a78";
  for (let y = 3; y < canvas.height; y += 10)
    for (let x = 3 + ((y - 3) % 20 ? 5 : 0); x < canvas.width; x += 10) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  ctx.fillStyle = "#c69a4c";
  const [x, y] = [MOUNT.side * dots, MOUNT.over * dots];
  ctx.fillRect(x - 2, y - 2, WIDE * dots + 4, DEEP * dots + 4);
  return canvas;
}

/** The two rods, of dark wood with ends of ivory. */
function rods(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const colour = new THREE.Color();
  const add = (r: number, long: number, x: number, z: number, hex: number) => {
    const part = new THREE.CylinderGeometry(r, r, long, 12).rotateX(Math.PI / 2).translate(x, r * 0.7, z);
    colour.setHex(hex);
    const n = part.getAttribute("position").count;
    const colours = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) colour.toArray(colours, k * 3);
    part.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    parts.push(part);
  };
  const long = DEEP + 2 * MOUNT.over;
  for (const side of [-1, 1]) {
    const x = side * (WIDE / 2 + MOUNT.side + ROD.thick * 0.6);
    add(ROD.thick, long, x, 0, 0x5a2a20);
    for (const end of [-1, 1]) {
      add(ROD.thick * 0.72, ROD.beyond, x, end * (long / 2 + ROD.beyond / 2), 0xe8d8b0);
      add(ROD.thick * 1.08, 0.12, x, end * (long / 2 - 0.02), 0xc69a4c);
    }
  }
  return mergeGeometries(parts);
}

/** The banner's name in four characters, cut in stone and pressed on by hand. */
function sealPrint(): HTMLCanvasElement {
  const size = 60;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const app = document.getElementById("app") ?? document.body;
  const face = getComputedStyle(app).getPropertyValue("--ui-title") || "serif";
  ctx.fillStyle = "#cf4a24";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#f4e2bc";
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.fillStyle = "#f4e2bc";
  ctx.font = `bold 25px ${face}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Read from the right to the left.
  [..."殘旗之印"].forEach((c, k) => ctx.fillText(c, k < 2 ? 43 : 17, k % 2 ? 44 : 18));
  ctx.globalCompositeOperation = "destination-out";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const rim = min(x, y, size - 1 - x, size - 1 - y);
      if (grain(x, y, 5) < 0.05 || grain(x >> 1, y >> 1, 6) * 3 > rim + 2) ctx.fillRect(x, y, 1, 1);
    }
  return canvas;
}

/** A flower of five petals in `hue`, seen from above. */
function blossom(hue: THREE.Color): HTMLCanvasElement {
  const size = 27;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const tint = (light: number, white: number) => {
    const c = hue.clone().multiplyScalar(light).lerp(new THREE.Color(0xffffff), white);
    return `#${c.getHexString()}`;
  };
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const [x, y] = [i - (size - 1) / 2, j - (size - 1) / 2];
      const r = hypot(x, y) / ((size - 1) / 2);
      const a = Math.atan2(y, x) + Math.PI / 2;
      const petal = Math.abs(Math.cos(2.5 * a));
      const rim = 0.52 + 0.46 * petal ** 0.55;
      if (r > rim) continue;
      const stamen = r < 0.46 && Math.cos(10 * a) > 0.55 && r > 0.16;
      const vein = petal > 0.985 && r < rim - 0.16;
      let colour = tint(1, 0.28 + 0.5 * r);
      if (r > rim - 0.1) colour = tint(0.42, 0);
      else if (r < 0.17) colour = "#f6d048";
      else if (stamen) colour = "#fff2c0";
      else if (vein || petal < 0.16) colour = tint(0.8, 0.1);
      ctx.fillStyle = colour;
      ctx.fillRect(i, j, 1, 1);
    }
  return canvas;
}

/** Joints of the ribbon the dragon is drawn on. */
const JOINTS = INK.dragon.joints;

const flat = (wide: number, deep: number) => new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2);

/** 水墨江山: the sheet on its silk and rods, what is painted on it, and whatever has come to life. */
export class InkView {
  readonly group = new THREE.Group();
  private built = false;
  private paper!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly mask = new Uint8Array(CELLS * 4);
  private readonly bloom = new Uint8Array(CELLS * 4);
  /** How much of each cell's ink, wetness, water and colour is to be seen (0–1). */
  private readonly ink = new Float32Array(CELLS);
  private readonly wet = new Float32Array(CELLS);
  private readonly water = new Float32Array(CELLS);
  private readonly grown = new Float32Array(CELLS);
  private readonly maskMap = sheet(this.mask);
  private readonly bloomMap = sheet(this.bloom);
  private readonly pictures = new Map<number, THREE.CanvasTexture>();
  private readonly flowers: THREE.Mesh[] = [];
  private petals: THREE.MeshBasicMaterial[] = [];
  private readonly cranes: { up: THREE.Mesh; down: THREE.Mesh; shade: THREE.Mesh }[] = [];
  private body!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shade!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private head!: THREE.Mesh;
  private readonly claws: THREE.Mesh[] = [];
  private seal!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private world: Ink | null = null;

  constructor() {
    this.group.visible = false;
  }

  /** Get ready, a little at a time: the fight goes on outside. Whether there is something new to compile. */
  prepare(): boolean {
    let next = 0;
    while (next < PICTURES && this.pictures.has(next)) next++;
    if (next < PICTURES && inkPicture(next, PAINTS)) this.picture(next);
    if (this.built) return false;
    this.build();
    return true;
  }

  /** Picture number `which`, painted to the end now if it is not yet. */
  private picture(which: number): THREE.Texture {
    let map = this.pictures.get(which);
    if (!map) {
      map = new THREE.CanvasTexture(inkPicture(which).canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      this.pictures.set(which, map);
    }
    return map;
  }

  private build(): void {
    this.built = true;
    const { group } = this;
    this.paper = new THREE.Mesh(
      flat(WIDE, DEEP),
      new THREE.ShaderMaterial({
        ...PAPER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uPicture: { value: null as THREE.Texture | null },
          uMask: { value: this.maskMap },
          uBloom: { value: this.bloomMap },
          uCells: { value: new THREE.Vector2(INK.wide, INK.deep) },
          uSun: { value: 0 },
        },
      }),
    );
    this.paper.position.y = 0.014;
    this.paper.renderOrder = -2;
    const mount = new THREE.Mesh(
      flat(WIDE + 2 * MOUNT.side, DEEP + 2 * MOUNT.over),
      new THREE.MeshLambertMaterial({ map: pixels(brocade()), transparent: true, depthWrite: false }),
    );
    mount.position.y = 0.007;
    mount.renderOrder = -3;
    group.add(
      this.paper,
      mount,
      new THREE.Mesh(rods(), new THREE.MeshLambertMaterial({ vertexColors: true })),
    );
    this.buildFlowers(flat(BLOSSOM.wide, BLOSSOM.wide));
    this.buildCranes();
    this.buildDragon();
    this.seal = new THREE.Mesh(
      flat(SEAL.wide, SEAL.wide * 1.15),
      new THREE.MeshBasicMaterial({ map: pixels(sealPrint()), transparent: true, depthWrite: false }),
    );
    this.seal.renderOrder = 5;
    this.seal.visible = false;
    group.add(this.seal);
  }

  private buildFlowers(geometry: THREE.BufferGeometry): void {
    this.petals = HUES.map(
      (hue) =>
        new THREE.MeshBasicMaterial({ map: pixels(blossom(hue)), transparent: true, depthWrite: false }),
    );
    for (let k = 0; k < BLOSSOM.most; k++) {
      const flower = new THREE.Mesh(geometry, this.petals[0]);
      flower.position.y = 0.018;
      flower.renderOrder = -1.5;
      flower.visible = false;
      this.flowers.push(flower);
      this.group.add(flower);
    }
  }

  private buildCranes(): void {
    const dark = new THREE.MeshBasicMaterial({
      color: 0x0c1024,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const disc = new THREE.CircleGeometry(0.62, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.45);
    for (let k = 0; k < CRANE.most; k++) {
      const up = card(CRANE_UP, CRANE.dot);
      const down = card(CRANE_DOWN, CRANE.dot);
      const shade = new THREE.Mesh(disc, dark);
      for (const wing of [up, down]) {
        wing.rotation.x = LEAN;
        wing.renderOrder = 6;
      }
      this.cranes.push({ up, down, shade });
      this.group.add(up, down, shade);
    }
  }

  /** A ribbon to lay along where it has been, its shadow, and its head. */
  private buildDragon(): void {
    const geometry = new THREE.BufferGeometry();
    const n = JOINTS + 1;
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const uv = new Float32Array(n * 4);
    const index: number[] = [];
    for (let k = 0; k < n; k++) {
      uv.set([k * 0.62, 0, k * 0.62, 1], k * 4);
      if (k > 0) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const scales = pixels(drawPixelArt(DRAGON_BODY));
    scales.wrapS = THREE.RepeatWrapping;
    this.body = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ map: scales, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }),
    );
    this.shade = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: 0x0c1024,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    this.head = card(DRAGON_HEAD, DRAGON.dot);
    this.head.geometry.rotateX(-Math.PI / 2);
    this.body.renderOrder = 6;
    this.head.renderOrder = 7;
    for (let k = 0; k < CLAWS.length; k++) {
      const claw = card(DRAGON_CLAW, DRAGON.dot);
      claw.geometry.translate(0, (DRAGON_CLAW.rows.length / 2) * DRAGON.dot, 0).rotateX(-Math.PI / 2);
      claw.renderOrder = 5.5;
      this.claws.push(claw);
    }
    for (const mesh of [this.body, this.shade, this.head, ...this.claws]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  update(world: World | null, now: number, dt: number): void {
    const { group } = this;
    if (!(world instanceof Ink)) {
      group.visible = false;
      this.world = null;
      return;
    }
    if (!this.built) this.build();
    if (this.world !== world) this.begin(world);
    group.visible = true;
    this.soak(world, dt);
    this.open(world);
    this.fly(world, now);
    this.swim(world);
    const { uSun } = this.paper.material.uniforms;
    uSun.value = world.sunAt < 0 ? 0 : max(0, world.now - world.sunAt);
    const u = world.doneAt < 0 ? -1 : (world.now - world.doneAt - SEAL.at) / SEAL.falls;
    this.seal.visible = u > 0;
    this.seal.scale.setScalar(1 + 0.9 * (1 - clamp(u)));
    this.seal.material.opacity = 0.94 * clamp(u * 1.5);
  }

  private begin(world: Ink): void {
    this.world = world;
    this.group.position.set(world.x, 0, world.z);
    this.paper.material.uniforms.uPicture.value = this.picture(world.picture % PICTURES);
    for (const amount of [this.ink, this.wet, this.water, this.grown]) amount.fill(0);
    this.seal.position.set(-WIDE / 2 + 2.6, 0.05, DEEP / 2 - 2.7);
  }

  /** What is to be seen of every cell follows what it is. */
  private soak(world: Ink, dt: number): void {
    const { ink, wet, water, grown, mask, bloom } = this;
    const { paper, hue, shows, now } = world;
    const step = (amount: Float32Array, k: number, there: boolean, up: number, down: number) => {
      amount[k] = there ? min(1, amount[k] + up * dt) : max(0, amount[k] - down * dt);
    };
    for (let k = 0; k < CELLS; k++) {
      const there = paper[k] !== WHITE && shows[k] <= now;
      // (Washed off: the paper is soaked, and dries.)
      if (!there && ink[k] > 0.9) water[k] = 1;
      step(ink, k, there, RATE.shows, RATE.goes);
      step(wet, k, world.wet[k] === 1, 30, RATE.dries);
      step(water, k, false, 0, RATE.water);
      step(grown, k, there && hue[k] > 0, RATE.blooms, RATE.blooms);
      const o = k * 4;
      mask[o] = ink[k] * 255;
      mask[o + 1] = wet[k] * 255;
      mask[o + 2] = water[k] * 255;
      if (hue[k] > 0) {
        const { r, g, b } = HUES[(hue[k] - 1) % HUES.length];
        const a = grown[k] * 255;
        bloom[o] = r * a;
        bloom[o + 1] = g * a;
        bloom[o + 2] = b * a;
        bloom[o + 3] = a;
      } else bloom[o] = bloom[o + 1] = bloom[o + 2] = bloom[o + 3] = 0;
    }
    this.maskMap.needsUpdate = this.bloomMap.needsUpdate = true;
  }

  /** Whoever was gone round opens, a little too far at first. */
  private open(world: Ink): void {
    this.flowers.forEach((flower, k) => {
      const one = world.blossoms[k];
      flower.visible = one !== undefined;
      if (!one) return;
      const u = clamp((world.now - one.at) / BLOSSOM.opens);
      flower.material = this.petals[(one.hue - 1) % this.petals.length];
      flower.position.x = one.x - world.x;
      flower.position.z = one.z - world.z;
      flower.rotation.y = k * 1.9;
      flower.scale.setScalar(max(0.01, u * (1 + 0.6 * Math.sin(u * Math.PI))));
    });
  }

  private fly(world: Ink, now: number): void {
    this.cranes.forEach(({ up, down, shade }, k) => {
      const crane = world.cranes[k];
      const beat = crane !== undefined && (now * CRANE.beats + k * 0.37) % 1 < 0.5;
      up.visible = beat;
      down.visible = crane !== undefined && !beat;
      shade.visible = crane !== undefined;
      if (!crane) return;
      const [x, z] = [crane.x - world.x, crane.z - world.z];
      for (const wing of [up, down]) {
        wing.position.set(x, CRANE.high + (beat ? 0 : 0.12), z);
        wing.scale.x = crane.way;
      }
      shade.position.set(x, 0.03, z);
    });
  }

  /** The ribbon along where the dragon has been, from its neck to the tip of its tail. */
  private swim(world: Ink): void {
    const { body, shade, head, claws } = this;
    const { dragon } = world;
    body.visible = shade.visible = head.visible = dragon !== null && dragon.trail.length > 1;
    for (const claw of claws) claw.visible = body.visible;
    if (!dragon || !body.visible) return;
    const { trail } = dragon;
    const place = body.geometry.getAttribute("position") as THREE.BufferAttribute;
    let [x, z, i] = [dragon.x, dragon.z, 0];
    let [ux, uz] = [Math.cos(dragon.yaw), Math.sin(dragon.yaw)];
    for (let k = 0; k <= JOINTS; k++) {
      // On along the trail by the length of a joint.
      let left = k === 0 ? 0 : INK.dragon.joint;
      while (left > 0 && i < trail.length) {
        const d = hypot(trail[i].x - x, trail[i].z - z);
        if (d > 1e-4) [ux, uz] = [(x - trail[i].x) / d, (z - trail[i].z) / d];
        const go = min(left, d);
        x -= ux * go;
        z -= uz * go;
        left -= go;
        if (go === d) i++;
      }
      const u = k / JOINTS;
      const w = DRAGON.wide * min(1, 0.7 + u * 3) * (1 - 0.86 * max(0, (u - 0.35) / 0.65) ** 1.4);
      place.setXYZ(2 * k, x - world.x - uz * w, 0, z - world.z + ux * w);
      place.setXYZ(2 * k + 1, x - world.x + uz * w, 0, z - world.z - ux * w);
      for (const [c, claw] of claws.entries()) {
        if (CLAWS[c] !== k) continue;
        // It rows with them, one after the other.
        const side = c % 2 ? 1 : -1;
        const row = 0.5 + 0.4 * Math.sin(world.now * 7 + c * 1.6);
        claw.position.set(
          x - world.x + side * uz * w * 0.6,
          DRAGON.high - 0.02,
          z - world.z - side * ux * w * 0.6,
        );
        claw.rotation.y = -Math.atan2(uz, ux) + side * (Math.PI / 2 - row) - Math.PI / 2;
      }
    }
    place.needsUpdate = true;
    body.position.y = DRAGON.high;
    shade.position.set(0.12, 0.03, 0.1);
    const [first] = trail;
    const yaw = Math.atan2(dragon.z - first.z, dragon.x - first.x) || dragon.yaw;
    head.position.set(
      dragon.x - world.x + Math.cos(yaw) * 0.55,
      DRAGON.high + 0.04,
      dragon.z - world.z + Math.sin(yaw) * 0.55,
    );
    head.rotation.y = -yaw;
  }
}
