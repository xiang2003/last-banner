import * as THREE from "three";
import type { Fire, Fires } from "../../game/frost/Fires";
import { Flames, flicker, type Fire as Flame } from "../camp/fires";
import { castMaterial } from "../castShadow";
import { drawArc, groundRing, type GroundRing } from "../groundLight";
import { cinder, dyed, flat, joined, pool } from "./shapes";

type Paint = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** Braziers are drawn within this distance of the hero (past the edge of the view). */
const DRAW_RADIUS = 36;
const MOST = 20;
/** So many burn at once in the picture, and so many embers fly from each. */
const BURNING = 7;
const EMBERS = 6;
/** Height of the bowl's rim (m). */
const RIM = 0.92;
/** A fire shrinks in its last seconds, and leaps up in its first. */
const DYING = 6;
const LEAP = 0.5;

const IRON = 0x45414a;
const EDGE = 0x726c78;
const RUST = 0x7a4c34;
const ASH = new THREE.Color(0x6c6a70);
const PLAIN = new THREE.Color(1, 1, 1);
const FIRELIGHT = 0xffa850;
const KINDLING = 0xf08428;
const KINDLED = 0xffc040;
const EMBER = [new THREE.Color(0xffe090), new THREE.Color(0xff9a38)] as const;

/** Three legs, a bowl with a rim, a hoop that holds the legs together. */
function brazier(): THREE.BufferGeometry {
  const parts = [
    dyed(new THREE.CylinderGeometry(0.44, 0.22, 0.34, 8, 1).translate(0, RIM - 0.2, 0), IRON),
    dyed(flat(new THREE.TorusGeometry(0.44, 0.055, 4, 8)).translate(0, RIM - 0.02, 0), EDGE),
    dyed(flat(new THREE.TorusGeometry(0.27, 0.03, 4, 6)).translate(0, 0.3, 0), RUST),
  ];
  for (let k = 0; k < 3; k++) {
    const leg = new THREE.BoxGeometry(0.075, 0.86, 0.075).translate(0, 0.41, 0);
    parts.push(
      dyed(
        leg
          .rotateX(-0.28)
          .translate(0, 0, 0.4)
          .rotateY((k * Math.PI * 2) / 3 + 0.5),
        IRON,
      ),
    );
  }
  return joined(parts);
}

/** The snow that has settled in a bowl nobody has lit. */
const snowcap = () =>
  joined([
    dyed(new THREE.ConeGeometry(0.4, 0.2, 7).translate(0, RIM + 0.05, 0), 0xe4eefa),
    dyed(new THREE.ConeGeometry(0.2, 0.14, 6).translate(0.12, RIM + 0.12, 0.05), 0xf6fbff),
  ]);

/** How strongly each of the rings the firelight falls off in is lit, from the fire outward. */
const FALLOFF = [1, 0.74, 0.52, 0.34, 0.2];

/** Light on the snow round a fire, in steps as a brush would lay them. */
function glowDisc(): THREE.BufferGeometry {
  const rings = FALLOFF.map((a, k) => {
    const ring = flat(
      new THREE.RingGeometry(k / FALLOFF.length, (k + 1) / FALLOFF.length, 40),
    ).toNonIndexed();
    ring.deleteAttribute("uv");
    const count = ring.getAttribute("position").count;
    const rgba = new Float32Array(count * 4).fill(1);
    for (let j = 3; j < rgba.length; j += 4) rgba[j] = a;
    return ring.setAttribute("color", new THREE.BufferAttribute(rgba, 4));
  });
  return joined(rings);
}

/** How large the fire of a brazier burns: it leaps up when it catches, and is low before it goes out. */
export function blaze({ left }: Pick<Fire, "left">, burns: number): number {
  if (left <= 0) return 0;
  const since = burns - left;
  const leap = since < LEAP ? 0.3 + 1.1 * (since / LEAP) : 1 + 0.4 * Math.max(0, 1 - (since - LEAP) / LEAP);
  return leap * (0.45 + 0.55 * Math.min(1, left / DYING));
}

/**
 * The braziers of 霜嶺雪原: snow in the bowl as long as nobody has lit them, fire over a circle of warm light
 * while they burn, ash afterwards. The light's rim burns down with the time they have left; a thin ring
 * shows where to stand to light one. Reads `Fires` only.
 */
export class FireView {
  readonly group = new THREE.Group();
  private readonly bowls: THREE.InstancedMesh;
  private readonly shadows: THREE.InstancedMesh;
  private readonly snow: THREE.InstancedMesh;
  /** Warm light, and the ring to stand in. */
  private readonly lights: Paint;
  private readonly stands: Paint;
  /** The one being kindled: how far, as an arc and as light that spreads. */
  private readonly arc = groundRing(0.9, 1);
  private readonly fill = new THREE.Mesh(flat(new THREE.CircleGeometry(1, 32)), cinder(KINDLING, 0.22));
  private readonly embers: THREE.InstancedMesh;
  private readonly rims: GroundRing[] = [];
  private readonly flames: Flame[] = [];
  private readonly tongues: Flames;
  private readonly m = new THREE.Matrix4();
  private n = 0;
  private cold = 0;
  private lit = 0;
  private open = 0;
  private now = 0;
  /** How far the wind carries the embers (m). */
  private windX = 0;
  private windZ = 0;
  /** Those whose places are written anew every frame. */
  private readonly placed: readonly THREE.InstancedMesh[];

  constructor(private readonly fires: Fires) {
    const iron = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const shape = brazier();
    this.bowls = pool(shape, iron, MOST, true);
    this.shadows = pool(shape, castMaterial, MOST);
    this.shadows.instanceMatrix = this.bowls.instanceMatrix;
    this.shadows.renderOrder = -1;
    this.snow = pool(snowcap(), iron, MOST);
    const light = cinder(FIRELIGHT, 0.55);
    light.vertexColors = true;
    this.lights = pool(glowDisc(), light, BURNING);
    this.stands = pool(flat(new THREE.RingGeometry(0.94, 1, 40)), cinder(KINDLING, 0.4), MOST);
    this.lights.renderOrder = -0.8;
    this.embers = pool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), BURNING * EMBERS, true);
    for (let k = 0; k < BURNING * EMBERS; k++) this.embers.setColorAt(k, EMBER[k % 2]);
    for (let k = 0; k < BURNING; k++) {
      this.flames.push({ x: 0, y: RIM - 0.08, z: 0, size: 0 });
      const rim = groundRing(0.975, 1);
      rim.material = cinder(KINDLING, 0.75);
      rim.visible = false;
      this.rims.push(rim);
    }
    this.arc.material = cinder(KINDLED, 0.95);
    this.tongues = new Flames(this.flames);
    this.group.add(this.shadows, this.bowls, this.snow, this.lights, this.stands, this.fill, this.arc);
    this.group.add(...this.rims, this.tongues.mesh, this.embers);
    this.placed = [this.bowls, this.snow, this.lights, this.stands, this.embers];
  }

  /**
   * `wanted`: a blizzard is on its way, or here: the places to light one show brighter. `blows` (0–1) into
   * `wind` (radians): the embers fly along.
   */
  update(hx: number, hz: number, now: number, wanted: boolean, blows = 0, wind = 0): void {
    const { fires } = this;
    this.group.visible = fires.def !== null;
    if (!fires.def) return;
    this.now = now;
    this.windX = 2.6 * blows * Math.cos(wind);
    this.windZ = 2.6 * blows * Math.sin(wind);
    this.n = this.cold = this.lit = this.open = 0;
    this.fill.visible = this.arc.visible = false;
    this.stands.material.opacity = wanted ? 0.6 + 0.3 * Math.sin(now * 5) : 0.32;
    this.lights.material.opacity = 0.55 * flicker(now);
    fires.forEachFire(hx, hz, DRAW_RADIUS, this.show);
    this.bowls.count = this.shadows.count = this.n;
    this.snow.count = this.cold;
    this.lights.count = this.lit;
    this.embers.count = this.lit * EMBERS;
    this.stands.count = this.open;
    for (let k = this.lit; k < BURNING; k++) {
      this.flames[k].size = 0;
      this.rims[k].visible = false;
    }
    this.tongues.update(now);
    for (const mesh of this.placed) mesh.instanceMatrix.needsUpdate = true;
    this.bowls.instanceColor!.needsUpdate = true;
  }

  private readonly show = (x: number, z: number, state: Fire | undefined): void => {
    if (this.n >= MOST) return;
    const def = this.fires.def!;
    this.m.makeRotationY((x * 12.9898 + z * 78.233) % (Math.PI * 2)).setPosition(x, 0, z);
    this.bowls.setMatrixAt(this.n, this.m);
    const spent = state !== undefined && state.ashes > 0;
    this.bowls.setColorAt(this.n++, spent ? ASH : PLAIN);
    if (state && state.left > 0) {
      this.burn(x, z, blaze(state, def.burns), state.left / def.burns, def.warm);
      return;
    }
    if (spent) return;
    this.snow.setMatrixAt(this.cold++, this.m);
    this.disc(this.stands, this.open++, x, z, def.reach);
    if (!state) return;
    this.fill.visible = this.arc.visible = true;
    const r = def.reach * 0.94 * state.progress;
    this.fill.position.set(x, 0.03, z);
    this.fill.scale.set(r, 1, r);
    this.arc.position.set(x, 0.036, z);
    this.arc.scale.set(def.reach, 1, def.reach);
    drawArc(this.arc, state.progress);
  };

  /** Fire in the bowl at (x, z), `large` (about 1), its `share` of time still to burn. */
  private burn(x: number, z: number, large: number, share: number, warm: number): void {
    const k = this.lit;
    if (k >= BURNING) return;
    this.lit++;
    const { now } = this;
    const flame = this.flames[k];
    flame.x = x;
    flame.z = z;
    flame.size = 0.82 * large;
    // (Its light draws in as it burns low; the rim keeps to where its warmth ends.)
    this.disc(this.lights, k, x, z, warm * Math.min(1, 0.4 + 0.6 * large));
    const rim = this.rims[k];
    rim.visible = true;
    rim.position.set(x, 0.035, z);
    rim.scale.set(warm, 1, warm);
    drawArc(rim, share);
    for (let j = 0; j < EMBERS; j++) {
      const age = (now * 0.55 + j / EMBERS + x * 0.37) % 1;
      const turn = j * 2.4 + age * 3 + z;
      const size = 0.075 * large * Math.sin(Math.PI * Math.min(1, age + 0.12));
      this.m.makeScale(size, size, size);
      const drift = 0.14 + 0.5 * age;
      this.m.setPosition(
        x + Math.sin(turn) * drift + this.windX * age,
        RIM + 0.5 + age * 1.9,
        z + Math.cos(turn * 1.3) * drift + this.windZ * age,
      );
      this.embers.setMatrixAt(k * EMBERS + j, this.m);
    }
  }

  private disc(mesh: THREE.InstancedMesh, k: number, x: number, z: number, radius: number): void {
    mesh.setMatrixAt(k, this.m.makeScale(radius, 1, radius).setPosition(x, 0.028, z));
  }
}
