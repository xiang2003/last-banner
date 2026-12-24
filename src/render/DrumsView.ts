import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DRUMS } from "../content/rifts";
import type { UnitSource } from "../assets/unitLoader";
import type { Hero } from "../game/Hero";
import { CORNERS, DRUM_SPOTS, type Note } from "../game/rift/drumChart";
import { Drums } from "../game/rift/Drums";
import type { World } from "../game/rift/world";
import { Flames, flicker } from "./camp/fires";
import { CampDrummers } from "./CampDrummers";
import { ball, box, paintedBy, rod } from "./camp/solids";
import { drawArc, groundRing, lightMaterial, type GroundRing } from "./groundLight";

/** How high a drum stands (m), and how far its skin gives when it is struck. */
const HIGH = 0.34;
const GIVES = 0.13;
/** How quickly the hero is up on it (per second). */
const CLIMBS = 36;
const LACQUER = 0xa8301e;
const DEEP = 0x5a1a14;
const GILT = 0xe8b040;
const WOOD = 0x8a5a30;
/** The five directions' own colours: the middle, north, east, south, west. */
const SUNS = ["#e8a020", "#4a5cb8", "#2f9a6c", "#e2601c", "#8a8ea8"];
const LIGHTS = [0xffc850, 0x8ca4ff, 0x64e8a8, 0xff9a4c, 0xe8ecff];
/** The light of a note that is to be held, and of the roll. */
const HELD = 0x7ce0ff;
const ROLLED = 0xffe48a;
/** What a drum looks like that asks to be answered, and the ring that only tells the time. */
const ASKS = 0xc89cff;
const TIME = 0xf4f0ff;
/** What is written when the drums ask and when it is the hero's turn, how high it is (m), and for how long (s). */
const WORDS = ["聽！", "換你！"];
const LETTERS = 1;
const SAYS = 1.5;
/** …and where: to the left and the right between two drums each, from the middle (m). No drum is ever covered. */
const SAID = { x: 2.95, z: -2.3 };
/** Rings on the ground at once; dots along the painted floor. */
const RINGS = 7;
const SKIN = 48;
const FLOOR = { metres: 13, dots: 208 };
/** A torch and a drummer at each corner of the camp. */
const TORCHES = CORNERS.map(({ x, z }) => ({ x: x * 1.12, z: z * 1.13 }));
const DRUMMERS = CORNERS.map(({ x, z }) => ({ x: x * 0.92, z: z * 0.92 }));
const TORCH_HIGH = 1.7;

const lightOf = ({ drum, at, until, roll, blind }: Note): number => {
  if (blind) return TIME;
  if (until > at) return HELD;
  return roll ? ROLLED : LIGHTS[drum];
};

const clamp = (u: number) => Math.min(1, Math.max(0, u));

function canvasOf(size: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A drum's skin with a sun painted on it, worn in the middle. */
const skinOf = (sun: string) =>
  canvasOf(SKIN, (g) => {
    const m = SKIN / 2;
    const disc = (r: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(m, m, r, 0, Math.PI * 2);
      g.fill();
    };
    disc(m, "#d8c090");
    disc(m - 1.5, "#f0dfba");
    g.fillStyle = sun;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const at = (r: number, b: number) => [m + Math.cos(b) * r, m + Math.sin(b) * r] as const;
      g.beginPath();
      g.moveTo(...at(12, a - 0.17));
      g.lineTo(...at(k % 2 ? 16.5 : 19, a));
      g.lineTo(...at(12, a + 0.17));
      g.fill();
    }
    disc(10.5, sun);
    disc(7.5, "#f4e6c4");
    disc(5.5, sun);
  });

/** The camp's floor: a ring road, ways from the middle to the four directions, and a border of steps. */
const floorOf = () =>
  canvasOf(FLOOR.dots, (g) => {
    const m = FLOOR.dots / 2;
    const dot = FLOOR.dots / FLOOR.metres;
    g.translate(m, m);
    const oval = (k: number, wide: number, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.beginPath();
      g.ellipse(0, 0, DRUMS.across * k * dot, DRUMS.along * k * dot, 0, 0, Math.PI * 2);
      g.stroke();
    };
    g.fillStyle = "rgba(150, 112, 78, 0.34)";
    g.beginPath();
    g.ellipse(0, 0, DRUMS.across * 1.62 * dot, DRUMS.along * 1.62 * dot, 0, 0, Math.PI * 2);
    g.fill();
    oval(1.62, 2, "rgba(232, 176, 64, 0.55)");
    oval(1.54, 1, "rgba(232, 176, 64, 0.35)");
    oval(1, 9, "rgba(240, 214, 160, 0.13)");
    DRUM_SPOTS.slice(1).forEach(({ x, z }, k) => {
      g.strokeStyle = SUNS[k + 1];
      g.globalAlpha = 0.5;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(x * dot, z * dot);
      g.stroke();
    });
    g.globalAlpha = 1;
  });

interface Word {
  group: THREE.Group;
  ink: THREE.SpriteMaterial;
}

/** The same word on both sides of the northern drum. */
function word(text: string): Word {
  const canvas = document.createElement("canvas");
  canvas.width = 52 * text.length + 16;
  canvas.height = 64;
  const g = canvas.getContext("2d")!;
  g.font = "900 52px 'Noto Serif TC', 'Microsoft JhengHei', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 12;
  g.strokeStyle = "#1c1038";
  g.strokeText(text, canvas.width / 2, 34);
  g.fillStyle = "#ecd8ff";
  g.fillText(text, canvas.width / 2, 34);
  const map = new THREE.CanvasTexture(canvas);
  // (Drawn at twice the dots it gets: so many strokes want to be smoothed.)
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.colorSpace = THREE.SRGBColorSpace;
  const ink = new THREE.SpriteMaterial({ map, depthTest: false });
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const sprite = new THREE.Sprite(ink);
    sprite.renderOrder = 5;
    sprite.scale.set((canvas.width / canvas.height) * LETTERS, LETTERS, 1);
    sprite.position.set(side * SAID.x, 0, SAID.z);
    group.add(sprite);
  }
  group.visible = false;
  return { group, ink };
}

/** The body of a drum: a barrel of red lacquer, gilt at its rims, nailed all round. */
function barrel(): THREE.BufferGeometry {
  const r = DRUMS.wide;
  const profile = [
    [0, 0],
    [r * 0.94, 0],
    [r * 1.05, HIGH * 0.35],
    [r * 1.05, HIGH * 0.65],
    [r * 0.99, HIGH * 0.98],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [
    paintedBy(new THREE.LatheGeometry(profile, 22), ({ y }) =>
      y > HIGH * 0.8 ? GILT : y < HIGH * 0.2 ? DEEP : LACQUER,
    ),
  ];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    parts.push(ball(0.05, Math.cos(a) * r * 1.01, HIGH * 0.93, Math.sin(a) * r * 1.01, 0xfff0b0, 0));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute("uv")))!;
}

/** A stick with a padded head, lying along x with its middle at the origin. */
const stick = () =>
  mergeGeometries(
    [box(1.05, 0.08, 0.08, -0.1, 0, 0, WOOD), ball(0.12, 0.46, 0, 0, 0xf0dfba, 0)].map((g) =>
      (g.index ? g.toNonIndexed() : g).deleteAttribute("uv"),
    ),
  )!;

const torch = () =>
  mergeGeometries(
    TORCHES.flatMap(({ x, z }) => [
      rod(0.07, TORCH_HIGH, x, 0, z, 0x5a3a20),
      rod(0.17, 0.2, x, TORCH_HIGH - 0.12, z, 0x3a3a48),
    ]),
  )!;

/**
 * 鼓陣: the camp's painted floor and its torches, the five drums with their suns and sticks, and the rings
 * that close in on whichever is to be struck. Reads `Drums` only; built when it is first seen.
 */
export class DrumsView {
  readonly group = new THREE.Group();
  /** What stands still in there, about the middle of the camp. */
  private readonly camp = new THREE.Group();
  private built = false;
  private readonly drummers = new CampDrummers(DRUMMERS);
  private readonly drums: THREE.Group[] = [];
  private readonly glows: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private sticks!: THREE.InstancedMesh;
  private readonly rings: GroundRing[] = [];
  private flames!: Flames;
  private words: Word[] = [];
  /** What is written now (0: nothing), and since when. */
  private said = 0;
  private saidAt = 0;
  private readonly pools: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly o = new THREE.Object3D();
  /** How high the hero stands (m), and when that was. */
  private up = 0;
  private seen = 0;

  constructor(private readonly hero: Hero) {
    this.group.add(this.camp);
    this.camp.add(this.drummers.group);
    this.group.visible = false;
  }

  /** Those who beat the time look like `source`. */
  hire(source: UnitSource): void {
    this.drummers.hire(source);
  }

  /** Make it, if it is not there yet. Whether there is something new to compile. */
  prepare(): boolean {
    if (this.built) return false;
    this.built = true;
    const { camp, group } = this;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR.metres, FLOOR.metres).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: floorOf(), transparent: true, depthWrite: false }),
    );
    floor.position.y = 0.012;
    floor.renderOrder = -2;
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
    camp.add(floor, new THREE.Mesh(torch(), solid));
    this.flames = new Flames(TORCHES.map(({ x, z }) => ({ x, y: TORCH_HIGH, z, size: 0.62 })));
    camp.add(this.flames.mesh);
    const disc = new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2);
    for (const { x, z } of TORCHES) {
      const pool = new THREE.Mesh(disc, lightMaterial(0.14));
      pool.material.color.setHex(0xff8a3a);
      pool.position.set(x, 0.03, z);
      this.pools.push(pool);
      camp.add(pool);
    }
    const body = barrel();
    DRUM_SPOTS.forEach(({ x, z }, k) => {
      const drum = new THREE.Group();
      const skin = new THREE.Mesh(disc, new THREE.MeshLambertMaterial({ map: skinOf(SUNS[k]) }));
      skin.scale.setScalar(DRUMS.wide * 0.97);
      skin.position.y = HIGH;
      const glow = new THREE.Mesh(disc, lightMaterial(0));
      glow.material.color.setHex(LIGHTS[k]);
      glow.scale.setScalar(DRUMS.wide * 0.97);
      glow.position.y = HIGH + 0.02;
      drum.add(new THREE.Mesh(body, solid), skin, glow);
      drum.position.set(x, 0, z);
      this.drums.push(drum);
      this.glows.push(glow);
      camp.add(drum);
    });
    this.sticks = new THREE.InstancedMesh(stick(), solid, 2 * DRUM_SPOTS.length);
    this.sticks.frustumCulled = false;
    camp.add(this.sticks);
    for (let k = 0; k < RINGS; k++) this.rings.push(groundRing(0.88, 0.95));
    this.words = WORDS.map(word);
    camp.add(...this.words.map((w) => w.group));
    group.add(...this.rings);
    return true;
  }

  update(world: World | null, now: number): void {
    if (!(world instanceof Drums)) {
      if (this.group.visible) this.hero.seat(0, (this.up = 0), 0);
      this.group.visible = false;
      return;
    }
    this.prepare();
    this.group.visible = true;
    this.camp.position.set(world.x, 0, world.z);
    this.flames.update(now);
    this.drummers.update(world);
    this.pools.forEach((pool, k) => pool.scale.setScalar(1.7 * flicker(now + k * 3)));
    this.beat(world, Math.min(0.1, Math.max(0, now - this.seen)));
    this.seen = now;
    this.close(world);
    this.say(world, now);
  }

  /** 「聽！」 as the drums begin to ask, 「換你！」 when they have. */
  private say(world: Drums, now: number): void {
    const { asks } = world;
    if (asks !== this.said) {
      this.said = asks;
      this.saidAt = now;
    }
    const u = now - this.saidAt;
    this.words.forEach(({ group, ink }, k) => {
      group.visible = asks === k + 1 && u < SAYS;
      ink.opacity = clamp(Math.min(u / 0.12, (SAYS - u) / 0.3));
    });
  }

  /** The skins give and spring back, the sticks leap off them, and the hero goes up and down with them. */
  private beat(world: Drums, dt: number): void {
    const { hero, o } = this;
    let under = 0;
    world.drums.forEach((drum, k) => {
      const since = world.t - drum.struckAt;
      const shiver = since < 0.6 ? GIVES * Math.exp(-since * 7) * Math.cos(since * 34) : 0;
      const [, skin, glow] = this.drums[k].children;
      skin.position.y = HIGH - shiver;
      glow.position.y = HIGH - shiver + 0.02;
      if (Math.hypot(drum.x - hero.position.x, drum.z - hero.position.z) < DRUMS.wide) under = HIGH - shiver;
      const { x, z } = DRUM_SPOTS[k];
      const leap = since < 0.55 ? Math.sin((since / 0.55) * Math.PI) : 0;
      for (const side of [-1, 1]) {
        // They lie across its far rim, one over the other.
        o.position.set(x + side * 0.28, HIGH + 0.1 + leap * (0.9 + 0.2 * side), z - DRUMS.wide * 0.78);
        o.rotation.set(0, side * (0.45 + leap * 2.2), leap * 0.5 * side);
        o.updateMatrix();
        this.sticks.setMatrixAt(2 * k + (side < 0 ? 0 : 1), o.matrix);
      }
    });
    this.sticks.instanceMatrix.needsUpdate = true;
    this.up += (under - this.up) * (1 - Math.exp(-dt * CLIMBS));
    hero.seat(0, this.up, 0);
  }

  /** The rings: each closes in on its drum and touches the rim right on the beat; a held one burns down there. */
  private close(world: Drums): void {
    this.glows.forEach((glow, k) => {
      const { struckAt, row } = world.drums[k];
      // One that has just played by itself shines on in the colour of the question.
      const since = world.t - struckAt;
      glow.material.opacity = row === 0 && since < 0.55 ? 0.6 * (1 - since / 0.55) : 0;
      glow.material.color.setHex(row === 0 && since < 0.55 ? ASKS : LIGHTS[k]);
    });
    let used = 0;
    for (let k = world.next; k < world.fates.length && used < RINGS; k++) {
      const note = world.chart.notes[k];
      // (An answer: a ring round the hero's own feet says when, and nothing says where.)
      const closes = note.blind ? DRUMS.closes * 0.5 : DRUMS.closes;
      const left = note.at - world.t;
      if (left > closes) break;
      const share = clamp(left / closes);
      const { x, z } = note.blind ? this.hero.position : world.drums[note.drum];
      const long = note.until - note.at;
      const ring = this.rings[used++];
      ring.visible = true;
      ring.position.set(x, HIGH + 0.05 + used * 0.004, z);
      ring.scale.setScalar(DRUMS.wide * (1 + (DRUMS.from - 1) * share) * (note.blind ? 0.7 : 1));
      ring.material.color.setHex(lightOf(note));
      ring.material.opacity = 0.25 + 0.75 * (1 - share);
      drawArc(ring, world.fates[k] === "holds" ? clamp((note.until - world.t) / long) : 1);
      if (note.blind) continue;
      const { material } = this.glows[note.drum];
      material.opacity = Math.max(material.opacity, 0.08 + 0.34 * (1 - share) ** 2);
    }
    for (let k = used; k < RINGS; k++) this.rings[k].visible = false;
  }
}
