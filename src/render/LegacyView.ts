import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BANNER_CLOTH, LEGACY } from "../content/legacy";
import type { HeroId } from "../content/heroes";
import type { Legacy } from "../game/Legacy";
import { bannerTexture } from "./bannerCloth";
import { Beacons } from "./Beacons";

const POLE = 2.8;
/** How far it leans while it is down (radians). */
const LEAN = 1.02;
/** The cloth hangs from a crossbar (the war banners' fly from the side of their pole). */
const CLOTH_W = 1.3;
const CLOTH_H = 1.75;
/** How much of the cloth hangs free before the raising begins. */
const FURLED = 0.42;
/** The ring to stand in shows from this far off (m), and is all there at half of it; the beam fades as it does. */
const RING_SEEN = 12;
/** What is left of the beam once the ring is all there: it must not hide who stands in it. */
const BEAM_NEAR = 0.25;
/** No tree or rock within this distance (m) of a spot this far before the banner: it would hide it. */
const CLEARING = 4.6;
const CLEARING_AHEAD = 1.2;
const ARC_PARTS = 72;

const COLD = new THREE.Color(0x7fc0ff);
const WARM = new THREE.Color(0xffd070);

/** The cloth's texture: this many texels, about one to a pixel of the scene. */
const TEX_W = 21;
const TEX_H = 28;

/** The mark on the cloth, a flame that is handed on (薪火). */
const EMBLEM = [
  ".....#.....",
  "....##.....",
  "....###....",
  "...####.#..",
  ".#.#####...",
  "..######.#.",
  ".#########.",
  ".####.####.",
  ".###...###.",
  "..##...##..",
  "...#####...",
];

/** How much of each column's foot is torn away, and the holes in the cloth (texel, radius). */
const RAGGED = [9, 6, 8, 3, 1, 4, 2, 7, 11, 8, 5, 2, 0, 3, 6, 4, 9, 13, 10, 7, 11];
const HOLES: readonly [number, number, number][] = [
  [5, 17, 1.6],
  [16, 7, 1.3],
  [13, 20, 1.9],
];

/** The hero's cloth, torn or whole (its foot then ends in three points). */
export function clothTexture(color: number, torn: boolean): THREE.DataTexture {
  const data = new Uint8Array(TEX_W * TEX_H * 4);
  const rgb = [16, 8, 0].map((shift) => (color >> shift) & 255);
  const left = (TEX_W - EMBLEM[0].length) >> 1;
  for (let y = 0; y < TEX_H; y++) {
    for (let x = 0; x < TEX_W; x++) {
      const third = TEX_W / 3;
      const point = 5 * Math.abs(((x + 0.5) % third) / third - 0.5) * 2;
      const foot = TEX_H - (torn ? RAGGED[x] : point);
      const holed = torn && HOLES.some(([hx, hy, r]) => Math.hypot(x - hx, y - hy) < r);
      if (y >= foot || holed) continue;
      const marked = EMBLEM[y - 7]?.[x - left] === "#";
      const edge = x === 0 || x === TEX_W - 1 || y < 2 || y >= foot - 1;
      // Towards white for the mark, towards black along the hem.
      const mix = marked ? 0.78 : 0;
      const shade = edge ? 0.55 : 1;
      // The texture's first row is the cloth's lowest.
      const o = ((TEX_H - 1 - y) * TEX_W + x) * 4;
      for (let c = 0; c < 3; c++) data[o + c] = (rgb[c] + (255 - rgb[c]) * mix) * shade;
      data[o + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, TEX_W, TEX_H);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** `geometry` in one colour, ready to be merged with others. */
function painted(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geometry.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) colors.set([c.r, c.g, c.b], v * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const STEEL = 0xb4c0d4;
const WOOD = 0x6a4a2c;
const BRASS = 0xa88a4a;

/** A sword standing on its point; `sunk` is how much of the blade is in the ground. */
function sword(sunk: number): THREE.BufferGeometry {
  return mergeGeometries([
    painted(new THREE.BoxGeometry(0.13, 1, 0.05).translate(0, 0.5 - sunk, 0), STEEL),
    painted(new THREE.BoxGeometry(0.46, 0.09, 0.1).translate(0, 1.02 - sunk, 0), BRASS),
    painted(new THREE.BoxGeometry(0.08, 0.28, 0.08).translate(0, 1.2 - sunk, 0), WOOD),
  ]);
}

/** What the fallen dropped round their banner, and the stump of its pole. */
function remains(): THREE.BufferGeometry {
  const flat = Math.PI / 2;
  const shield = mergeGeometries([
    painted(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 12), WOOD),
    painted(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 12, 1, true), STEEL),
    painted(new THREE.SphereGeometry(0.14, 8, 5).translate(0, 0.05, 0), STEEL),
  ]);
  const spear = mergeGeometries([
    painted(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 5), WOOD),
    painted(new THREE.ConeGeometry(0.1, 0.34, 5).translate(0, 1.1, 0), STEEL),
  ]);
  const helmet = painted(new THREE.SphereGeometry(0.24, 9, 5, 0, Math.PI * 2, 0, flat), STEEL);
  return mergeGeometries([
    painted(new THREE.CylinderGeometry(0.07, 0.1, 0.6, 6).rotateZ(-0.16).translate(0.12, 0.28, 0), WOOD),
    sword(0.3).rotateZ(0.32).translate(-1.35, 0, 0.35),
    sword(0).rotateX(flat).rotateY(0.7).translate(0.7, 0.06, 1),
    shield.rotateX(0.5).rotateZ(0.35).translate(-0.75, 0.2, -0.85),
    spear.rotateZ(flat).rotateY(-0.35).translate(-0.5, 0.07, 1.35),
    helmet.rotateZ(0.5).translate(1.6, 0.05, 0.1),
  ]);
}

const light = () =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** A flat ring of radius 1, from its far side round: an arc of it starts at the top on screen. */
const circle = (inner: number, parts: number) =>
  new THREE.RingGeometry(inner, 1, parts, 1, Math.PI / 2, -Math.PI * 2).rotateX(-Math.PI / 2);

/**
 * 殘旗 on the field: a torn cloth on a broken pole, leaning among the weapons of those who fell, under
 * a cold beam that a crowd cannot hide. While it is raised an arc runs round the ring to stand in, the
 * pole straightens and the cloth unrolls; once up it flies whole. Reads `Legacy` only. (Its golden
 * moment is in SPECTACLES.)
 */
export class LegacyView {
  readonly group = new THREE.Group();
  private readonly spot = new THREE.Group();
  private readonly staff = new THREE.Group();
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly arc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly beacon: Beacons;
  /** Each hero's cloths, made when first needed. */
  private readonly cloths = new Map<HeroId, { torn: THREE.Texture; whole: THREE.Texture }>();
  /** Where the cloth's points hang when it is still. */
  private readonly still: Float32Array;
  /** How much of the ring shows, by how near the hero is (0..1). */
  private near = 0;
  /** The trees and rocks left out of sight for this run's banner. */
  private hidden: { scenery: THREE.BatchedMesh; pieces: number[] } | null = null;

  constructor(private readonly legacy: Legacy) {
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a6238 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, POLE, 6), wood);
    pole.position.y = POLE / 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, CLOTH_W + 0.2, 5), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, POLE - 0.12, 0.07);

    const sheet = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 6, 8).translate(0, -CLOTH_H / 2, 0);
    const { count } = sheet.attributes.position;
    sheet.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    this.still = Float32Array.from(sheet.attributes.position.array);
    this.cloth = new THREE.Mesh(
      sheet,
      new THREE.MeshBasicMaterial({
        map: this.clothsOf("commander").torn,
        vertexColors: true,
        side: THREE.DoubleSide,
        alphaTest: 0.5,
      }),
    );
    this.cloth.position.set(0, POLE - 0.12, 0.12);
    this.cloth.frustumCulled = false;
    this.staff.add(pole, bar, this.cloth);

    const things = new THREE.Mesh(
      remains(),
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    this.ring = new THREE.Mesh(circle(0.975, 64), light());
    this.arc = new THREE.Mesh(circle(0.93, ARC_PARTS), light());
    for (const [mesh, y] of [
      [this.ring, 0.03],
      [this.arc, 0.035],
    ] as const) {
      mesh.scale.setScalar(LEGACY.radius);
      mesh.position.y = y;
    }
    this.spot.add(this.staff, things, this.ring, this.arc);

    this.beacon = new Beacons(
      {
        get count() {
          return legacy.banner && !legacy.raised ? 1 : 0;
        },
        x: () => legacy.x,
        z: () => legacy.z,
        serial: () => 1,
        level: () => 1 - (1 - BEAM_NEAR) * this.near,
      },
      { capacity: 1, beam: 0x5aa8f0, ring: 0xbfe4ff, radius: 0.3 },
    );
    this.group.add(this.spot, this.beacon.group);
  }

  /** A new run begins on `scenery`: nothing of it hides the banner. */
  clear(scenery: THREE.Object3D | undefined): void {
    for (const i of this.hidden?.pieces ?? []) this.hidden!.scenery.setVisibleAt(i, true);
    this.hidden = null;
    const { banner, x, z } = this.legacy;
    if (!banner || !(scenery instanceof THREE.BatchedMesh)) return;
    const m = new THREE.Matrix4();
    const pieces: number[] = [];
    for (let i = 0; i < scenery.instanceCount; i++) {
      const at = scenery.getMatrixAt(i, m).elements;
      if (Math.hypot(at[12] - x, at[14] - z - CLEARING_AHEAD) > CLEARING) continue;
      scenery.setVisibleAt(i, false);
      pieces.push(i);
    }
    this.hidden = { scenery, pieces };
  }

  private clothsOf(hero: HeroId): { torn: THREE.Texture; whole: THREE.Texture } {
    let cloths = this.cloths.get(hero);
    if (!cloths) {
      const color = BANNER_CLOTH[hero];
      cloths = { torn: clothTexture(color, true), whole: clothTexture(color, false) };
      this.cloths.set(hero, cloths);
    }
    return cloths;
  }

  update(hx: number, hz: number, now: number): void {
    const { banner, x, z, progress, raised, raising } = this.legacy;
    this.group.visible = banner !== null;
    if (!banner) return;
    this.spot.position.set(x, 0, z);
    const far = Math.hypot(hx - x, hz - z);
    this.near = Math.min(1, Math.max(0, (2 * (RING_SEEN - far)) / RING_SEEN));
    this.beacon.update(now);

    // It comes up slowly at first, as something heavy does.
    const up = progress * progress * (3 - 2 * progress);
    const strain = raising ? 0.02 * Math.sin(now * 23) : 0;
    this.staff.rotation.z = -LEAN * (1 - up) + strain;
    const plain = this.clothsOf(banner.hero);
    this.cloth.material.map = bannerTexture(banner.cloth, !raised) ?? (raised ? plain.whole : plain.torn);
    this.wave(now, FURLED + (1 - FURLED) * up);

    const ring = raised ? 0 : this.near * (raising ? 0.75 : 0.3 + 0.08 * Math.sin(now * 3));
    this.ring.visible = ring > 0;
    this.ring.material.color.copy(COLD).multiplyScalar(ring);
    this.arc.visible = !raised && progress > 0;
    // Cold for as long as it is a struggle, warm toward the end.
    this.arc.material.color.copy(COLD).lerp(WARM, progress ** 3);
    this.arc.geometry.setDrawRange(0, 6 * Math.ceil(progress * ARC_PARTS));
  }

  /** Let the cloth hang `length` (0..1) of its height, waving more the farther down; folds are darker. */
  private wave(now: number, length: number): void {
    const { position, color } = this.cloth.geometry.attributes;
    const still = this.still;
    for (let v = 0; v < position.count; v++) {
      const px = still[v * 3];
      const py = still[v * 3 + 1];
      const down = -py / CLOTH_H;
      const phase = now * 2.6 - down * 4.2 + px * 2.4;
      const sway = Math.sin(phase) * down;
      position.setXYZ(v, px + 0.07 * Math.sin(now * 1.7) * down, py * length, 0.16 * sway);
      const fold = 0.86 + 0.2 * Math.cos(phase) * (0.35 + 0.65 * down);
      color.setXYZ(v, fold, fold, fold);
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  }
}
