import * as THREE from "three";
import type { UnitSource } from "../../assets/unitLoader";
import { FROST_FIELD } from "../../content/lands/frost/terrain";
import { shoreAt, type Ice } from "../../game/frost/Ice";
import { seededRng } from "../../util/rng";
import { GiantView } from "./GiantView";
import { ICE_METERS, ICE_SIDE, paintIce, paintSheen, SHEEN_SIDE } from "./icePaint";

/** Lakes are drawn within this distance of the hero (past the edge of the view), and looked up again after. */
const DRAW_RADIUS = 30;
const REFRESH = 5;
const MOST = 14;
/** Corners of a lake's outline. */
const CORNERS = 56;
/** The sheen's tile (m), and how far it lags behind the hero's way: the sky is far off. */
const SHEEN_METERS = 11;
const LAG = 0.82;
/** The sky on the ice by day, and under the aurora: its colour, and how much of it one sees. */
const DAY = { color: new THREE.Color(0xd8f0ff), opacity: 0.2 } as const;
const AURORA = { color: new THREE.Color(0x62f0b4), opacity: 0.42 } as const;

/**
 * Rings of a lake's bank, from the ice outward: from where to where (m from the shore), and how thickly snow
 * lies there. Steps, as a brush would lay them.
 */
const BANK = [
  { from: -0.36, to: -0.1, alpha: 0.32 },
  { from: -0.1, to: 0.26, alpha: 1 },
  { from: 0.26, to: 0.46, alpha: 0.45 },
] as const;
/** The far bank's side, seen from here: dark over the ice. */
const FACE = [0.3, 0.42, 0.55] as const;
const FACE_FROM = -0.2;

function texture(data: Uint8ClampedArray<ArrayBuffer>, side: number): THREE.DataTexture {
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), side, side);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.needsUpdate = true;
  return map;
}

const WHITE = [1, 1, 1] as const;

/** Triangles that are written anew whenever the hero has gone some way. */
class Sheet {
  readonly geometry = new THREE.BufferGeometry();
  readonly at: Float32Array;
  readonly uv: Float32Array;
  readonly rgba: Float32Array;
  corners = 0;

  constructor(triangles: number) {
    this.at = new Float32Array(triangles * 9);
    this.uv = new Float32Array(triangles * 6);
    this.rgba = new Float32Array(triangles * 12).fill(1);
    const up = new Float32Array(triangles * 9);
    for (let k = 1; k < up.length; k += 3) up[k] = 1;
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.at, 3));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.rgba, 4));
    this.geometry.setDrawRange(0, 0);
  }

  corner(x: number, y: number, z: number, alpha = 1, tint: readonly [number, number, number] = WHITE): void {
    const k = this.corners++;
    this.at[k * 3] = x;
    this.at[k * 3 + 1] = y;
    this.at[k * 3 + 2] = z;
    this.uv[k * 2] = x / ICE_METERS;
    this.uv[k * 2 + 1] = z / ICE_METERS;
    this.rgba.set(tint, k * 4);
    this.rgba[k * 4 + 3] = alpha;
  }

  send(): void {
    this.geometry.setDrawRange(0, this.corners);
    for (const name of ["position", "uv", "color"]) this.geometry.getAttribute(name).needsUpdate = true;
  }
}

/**
 * The frozen lakes: clear blue ice with cracks in it, snow heaped along the shore, and a pale sheen that
 * moves over them as the hero goes by. Reads `Ice` only.
 */
export class IceView {
  readonly group = new THREE.Group();
  private readonly body = new Sheet(MOST * CORNERS);
  private readonly bank = new Sheet(MOST * CORNERS * 2 * BANK.length);
  private readonly sheen: THREE.MeshBasicMaterial;
  private readonly giant: GiantView;
  private lastX = Infinity;
  private lastZ = Infinity;
  private def: Ice["def"] = null;
  private lakes = 0;

  constructor(private readonly ice: Ice) {
    const map = texture(paintIce(seededRng(909)), ICE_SIDE);
    const body = new THREE.Mesh(this.body.geometry, new THREE.MeshLambertMaterial({ map }));
    const light = texture(paintSheen(), SHEEN_SIDE);
    light.repeat.setScalar(ICE_METERS / SHEEN_METERS);
    this.sheen = new THREE.MeshBasicMaterial({
      map: light,
      transparent: true,
      depthWrite: false,
    });
    this.giant = new GiantView(FROST_FIELD.ice.giant, map);
    const sheen = new THREE.Mesh(this.body.geometry, this.sheen);
    const bank = new THREE.Mesh(
      this.bank.geometry,
      new THREE.MeshLambertMaterial({
        color: 0xc6d6e6,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    );
    // Under the shadows, which fall on them.
    sheen.renderOrder = -2;
    bank.renderOrder = -1.9;
    for (const mesh of [body, sheen, bank]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.add(this.giant.group);
  }

  /** The model of whoever lies in the ice has arrived. */
  add(source: UnitSource): void {
    this.giant.add(source);
  }

  /** The hero is at (hx, hz), under `aurora` (0–1) of its light. */
  update(hx: number, hz: number, now: number, aurora: number): void {
    const { ice } = this;
    this.group.visible = ice.def !== null;
    if (!ice.def) return;
    if (ice.def !== this.def || Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH) this.lay(hx, hz);
    this.giant.update(hx, hz, DRAW_RADIUS);
    this.sheen.color.lerpColors(DAY.color, AURORA.color, aurora);
    this.sheen.opacity = DAY.opacity + (AURORA.opacity - DAY.opacity) * aurora;
    this.sheen.map!.offset.set((-hx * LAG + now * 0.12) / SHEEN_METERS, (-hz * LAG) / SHEEN_METERS);
  }

  private lay(hx: number, hz: number): void {
    this.def = this.ice.def;
    this.lastX = hx;
    this.lastZ = hz;
    this.lakes = this.body.corners = this.bank.corners = 0;
    this.ice.forEachLake(hx, hz, DRAW_RADIUS, this.lake);
    this.body.send();
    this.bank.send();
  }

  private readonly lake = (x: number, z: number, r: number, turn: number): void => {
    if (this.lakes >= MOST) return;
    this.lakes++;
    const { body, bank } = this;
    for (let k = 0; k < CORNERS; k++) {
      const a = (k / CORNERS) * Math.PI * 2;
      const b = ((k + 1) / CORNERS) * Math.PI * 2;
      const [ra, rb] = [r * shoreAt(a, turn), r * shoreAt(b, turn)];
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      body.corner(x, 0.01, z);
      body.corner(x + cb * rb, 0.01, z + sb * rb);
      body.corner(x + ca * ra, 0.01, z + sa * ra);
      // Snow lies on the shore in uneven heaps.
      const [wa, wb] = [heaped(a, turn), heaped(b, turn)];
      for (const [j, { from, to, alpha }] of BANK.entries()) {
        const far = j === 0 && sa < FACE_FROM;
        const tint = far ? FACE : WHITE;
        const thick = far ? 0.75 : alpha;
        const [a0, a1] = [ra + from * wa, ra + to * wa];
        const [b0, b1] = [rb + from * wb, rb + to * wb];
        bank.corner(x + ca * a0, 0.013, z + sa * a0, thick, tint);
        bank.corner(x + cb * b0, 0.013, z + sb * b0, thick, tint);
        bank.corner(x + cb * b1, 0.013, z + sb * b1, thick, tint);
        bank.corner(x + ca * a0, 0.013, z + sa * a0, thick, tint);
        bank.corner(x + cb * b1, 0.013, z + sb * b1, thick, tint);
        bank.corner(x + ca * a1, 0.013, z + sa * a1, thick, tint);
      }
    }
  };
}

const heaped = (a: number, turn: number) => 1 + 0.45 * Math.sin(5 * a + turn) + 0.25 * Math.sin(9 * a - turn);
