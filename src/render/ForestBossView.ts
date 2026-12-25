import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DANCE } from "../content/lands/forest/dance";
import { GROVE, SEASON_DEFS, SEASONS } from "../content/lands/forest/seasons";
import { yawToward } from "../game/angles";
import type { BossBrain } from "../game/enemies/bosses";
import { BladeDancerBrain, type Way } from "../game/enemies/bosses/dancer";
import { GroveLordBrain } from "../game/enemies/bosses/grove";
import type { EnemySwarm } from "../game/EnemySwarm";
import { castMaterial } from "./castShadow";
import type { Effects } from "./Effects";
import type { EnemyModels } from "./EnemyModels";
import { seasonTree, treePlace } from "./forest/seasonTree";
import { SEASON_SPARKS } from "./forestBossSpectacles";
import { onScreen } from "./motes";
import { seeThrough } from "./seeThrough";
import { HOSTILE_FX } from "./teamColor";
import { TONES } from "./vfx/palette";
import { COMMON } from "./vfx/shaders";

/** Half the side of the ground that is painted (m), and how fast a season runs over it (m/s). */
const HALF = 30;
const SPREADS = 11;
/** A step every so many metres, and so far to the side of the line. */
const STRIDE = 0.62;
const FOOT_ASIDE = 0.15;
const MOST_STEPS = 170;
const HERS = new THREE.Color(0xa8f0d8);
const ECHO = new THREE.Color(0xb8a0ff);
const ECHO_LIGHT = 0x7a5cff;
/** The light is on or off within so long (s). */
const FADE = 0.35;
/**
 * The tree he becomes: how long it grows (s), and how fast his roots run there before (m/s). All of it is over
 * before the results come up.
 */
const TREE_GROWS = 0.85;
/** Its crown lets the hero show through within this distance (m). */
const TREE_SIGHT = 2.6;
const ROOTS_RUN = 17;
const ROOT_APART = 0.85;
const CROWNS = SEASONS.map((id) => new THREE.Color(SEASON_DEFS[id].color));

/** What a view needs to know of the run. */
export interface BossField {
  readonly bosses: readonly BossBrain[];
}

/** What it draws with besides, where there is any. */
export interface BossFieldParts {
  /** Those of the land (Scenery.ts). */
  trees?: Map<string, THREE.BufferGeometry> | null;
  effects?: Effects;
  /** Gets something ready that will be shown later, so that the picture does not halt then. */
  prepare?: (object: THREE.Object3D) => void;
}

const painted = (geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const color = new THREE.Color(hex);
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = plain.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) color.toArray(colors, v * 3);
  plain.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return plain;
};
const crown = (r: number, x: number, y: number, z: number, hex: number) =>
  painted(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), hex);
const BARK = 0x6a4a2c;

/** A plain tree with all four seasons in its crown, for when the models of the land are not there (seasonTree). */
function greatTree(): THREE.BufferGeometry {
  const roots = [0, 1, 2, 3, 4].map((k) =>
    painted(
      new THREE.ConeGeometry(0.17, 1.1, 5)
        .rotateZ(-Math.PI / 2.4)
        .translate(0.62, 0.12, 0)
        .rotateY((k / 5) * Math.PI * 2),
      BARK,
    ),
  );
  const [spring, summer, autumn, winter] = SEASONS.map((id) => SEASON_DEFS[id].color);
  return mergeGeometries([
    painted(new THREE.CylinderGeometry(0.2, 0.42, 2, 7).translate(0, 1, 0), BARK),
    ...roots,
    crown(0.85, -0.75, 2.3, 0.1, spring),
    crown(0.85, 0.72, 2.35, 0.2, summer),
    crown(0.8, 0.1, 2.5, -0.75, autumn),
    crown(0.7, 0, 3.15, 0.05, winter),
  ]).scale(1.5, 1.5, 1.5);
}

function groundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Vector3() },
      uHostile: { value: onScreen(HOSTILE_FX) },
      /** Where the season runs out from (x, z), how far it has come, how strong it is. */
      uFrom: { value: new THREE.Vector4() },
      /** Beams of light: x, z, how bright; and how wide. */
      uBeams: { value: Array.from({ length: GROVE.beams.count }, () => new THREE.Vector3()) },
      uBeam: { value: GROVE.beams.radius },
      /** The crown's shadow: x, z, how wide, how much of it is there; and how hard the sun burns round it. */
      uShadow: { value: new THREE.Vector4() },
      uGlare: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec2 vAt;
      uniform vec3 uColor, uHostile;
      uniform vec4 uFrom, uShadow;
      uniform vec3 uBeams[${GROVE.beams.count}];
      uniform float uBeam, uGlare;
      const vec3 GOLD = vec3(1.0, 0.86, 0.42);
      const vec3 SAFE = vec3(0.42, 1.0, 0.61);
      void main() {
        // The season: patches of its colour, and a bright front while it runs out over the field.
        float d = distance(vAt, uFrom.xy);
        float edge = uFrom.z + 1.6 * (noise(vAt * 0.7) - 0.5);
        float there = step(d, edge);
        float front = there * smoothstep(edge - 1.1, edge, d);
        float patches = smoothstep(0.42, 0.72, 0.65 * noise(vAt * 0.5) + 0.35 * noise(vAt * 2.1));
        vec4 c = vec4(uColor, uFrom.w * there * max(dithered(0.08 + 0.3 * patches, 6.0), 0.55 * front));
        // Beams: a pool of light, with the enemy's edge.
        for (int k = 0; k < ${GROVE.beams.count}; k++) {
          float off = distance(vAt, uBeams[k].xy);
          float lit = uBeams[k].z * step(off, uBeam);
          float rim = lit * step(uBeam - 0.14, off);
          c = mix(c, vec4(GOLD, 0.34 + 0.12 * step(off, uBeam * 0.6)), lit);
          c = mix(c, vec4(uHostile, 0.85), rim);
        }
        // Noon: all is gold but the shadow of a crown.
        if (uShadow.w > 0.0) {
          vec2 to = vAt - uShadow.xy;
          float off = length(to);
          float leaves = uShadow.z + 0.1 * sin(atan(to.y, to.x) * 11.0 + uTime * 0.7);
          float shade = uShadow.w * step(off, leaves);
          float rays = 0.5 + 0.5 * sin((vAt.x * 0.9 + vAt.y * 0.5) * 2.2 - uTime * 0.9);
          vec4 sun = vec4(GOLD, dithered(uGlare * (0.24 + 0.12 * rays), 8.0));
          c = mix(c, sun, (1.0 - step(off, leaves)) * step(0.01, uGlare) * step(c.a, 0.6));
          float gaps = step(0.74, noise(to * 2.6 + uTime * 0.25));
          c = mix(c, vec4(0.03, 0.12, 0.07, 0.52 - 0.3 * gaps), shade);
          c = mix(c, vec4(SAFE, 0.9), uShadow.w * step(abs(off - uShadow.z), 0.07));
        }
        if (c.a < 0.01) discard;
        gl_FragColor = c;
      }`,
  });
}

/** An open column of light, fading out toward the top. */
function columnGeometry(): THREE.BufferGeometry {
  const height = 8;
  const g = new THREE.CylinderGeometry(0.62, 0.94, height, 20, 3, true).translate(0, height / 2, 0);
  const at = g.attributes.position;
  const colors = new Float32Array(at.count * 3);
  for (let v = 0; v < at.count; v++) {
    const fade = 0.3 * (1 - at.getY(v) / height) ** 2;
    colors.set([fade, fade * 0.84, fade * 0.42], v * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/** A footprint, its toe along +x. */
const footprint = () =>
  mergeGeometries([
    new THREE.CircleGeometry(0.1, 8).scale(1.5, 0.8, 1).translate(0.08, 0, 0),
    new THREE.CircleGeometry(0.06, 6).translate(-0.14, 0, 0),
  ]).rotateX(-Math.PI / 2);

const flatLight = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

function many(geometry: THREE.BufferGeometry, material: THREE.Material, most: number, order = 0) {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/**
 * What the brains of 千年古森's bosses hold up on the field: the colour of the season, the saplings, the
 * beams of light and the shadow at noon, the footprints of the dance and the dancer's after-image, and the
 * tree that 古森之主 becomes. Reads the brains only.
 */
export class ForestBossView {
  readonly group = new THREE.Group();
  private readonly ground = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2),
    groundMaterial(),
  );
  private readonly columns: THREE.Mesh[] = [];
  private readonly trunks = many(
    new THREE.CylinderGeometry(0.05, 0.09, 0.6, 5).translate(0, 0.3, 0),
    new THREE.MeshLambertMaterial({ color: BARK, flatShading: true }),
    GROVE.saplings.most + 3,
  );
  private readonly crowns = many(
    mergeGeometries([
      new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.78, 0),
      new THREE.IcosahedronGeometry(0.22, 0).translate(0.08, 1.15, 0.04),
    ]),
    new THREE.MeshLambertMaterial({ flatShading: true }),
    GROVE.saplings.most + 3,
  );
  /** Under those that heal him. */
  private readonly rings = many(
    new THREE.RingGeometry(0.62, 0.74, 24).rotateX(-Math.PI / 2),
    flatLight(0xffffff, 0.8),
    GROVE.saplings.most + 3,
    2,
  );
  private readonly steps = many(footprint(), flatLight(0xffffff, 0.95), MOST_STEPS, 5);
  private readonly tree: THREE.Mesh;
  private double: ReturnType<EnemyModels["double"]> = null;
  private lord: GroveLordBrain | null = null;
  private lordX = 0;
  private lordZ = 0;
  private season = -1;
  private spread = 0;
  private strength = 0;
  /** Since when it grows (s; less than nothing: his roots are still on their way), once he has fallen. */
  private treeFor = 0;
  private fallen = false;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly spot = { x: 0, z: 0, dx: 1, dz: 0 };

  constructor(
    private readonly field: BossField,
    private readonly swarm: EnemySwarm,
    private readonly models?: EnemyModels,
    private readonly parts: BossFieldParts = {},
  ) {
    const tree = seasonTree(parts.trees ?? null) ?? greatTree();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    seeThrough(material, TREE_SIGHT);
    this.tree = new THREE.Mesh(tree, material);
    const shadow = new THREE.Mesh(tree, castMaterial);
    shadow.renderOrder = -1;
    shadow.frustumCulled = false;
    this.tree.add(shadow);
    this.ground.position.y = 0.022;
    this.ground.frustumCulled = false;
    const column = columnGeometry();
    const light = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let k = 0; k < GROVE.beams.count; k++) {
      const mesh = new THREE.Mesh(column, light);
      mesh.scale.set(GROVE.beams.radius, 1, GROVE.beams.radius);
      this.columns.push(mesh);
    }
    this.group.add(this.ground, ...this.columns, this.trunks, this.crowns, this.rings, this.steps, this.tree);
    this.reset();
  }

  /** A new run, or another field. */
  reset(): void {
    this.lord = null;
    this.season = -1;
    this.fallen = false;
    this.spread = this.strength = 0;
    this.tree.visible = this.ground.visible = false;
    for (const mesh of this.columns) mesh.visible = false;
    this.trunks.count = this.crowns.count = this.rings.count = this.steps.count = 0;
    if (this.double) this.double.object.visible = false;
  }

  /** `dt` 0: the game stands still. `wide`: half the picture's width (m). */
  update(dt: number, now: number, hx: number, hz: number, wide = 10): void {
    let dancer: BladeDancerBrain | null = null;
    let lord: GroveLordBrain | null = null;
    for (const brain of this.field.bosses) {
      const i = this.swarm.indexOf(brain.uid);
      if (i < 0 || !this.swarm.isAlive(i)) continue;
      if (brain instanceof BladeDancerBrain) dancer = brain;
      if (!(brain instanceof GroveLordBrain)) continue;
      lord = brain;
      this.lordX = this.swarm.x[i];
      this.lordZ = this.swarm.z[i];
    }
    // (Not there at all: the whole field has been put aside for a while.)
    const fallen = this.lord && !lord ? this.swarm.indexOf(this.lord.uid) : -1;
    if (fallen >= 0) this.plant(hx, hz, wide);
    if (lord || fallen >= 0) this.lord = lord;
    if (dancer && !this.double) this.wake();
    this.paint(dt, now, hx, hz);
    this.grow(now);
    this.dance(dancer, dt, now);
    if (this.fallen) this.rise(dt);
  }

  /** He has fallen: his roots break up from there to where a tree will grow, and stay. */
  private plant(hx: number, hz: number, wide: number): void {
    const [x, z] = [this.lordX, this.lordZ];
    const to = treePlace(x, z, hx, hz, wide);
    const far = Math.hypot(to.x - x, to.z - z);
    const way = Math.atan2(to.z - z, to.x - x);
    const [dx, dz] = [Math.cos(way), Math.sin(way)];
    this.fallen = true;
    this.treeFor = -far / ROOTS_RUN;
    this.tree.visible = false;
    this.tree.position.set(to.x, 0, to.z);
    const { effects } = this.parts;
    effects?.rift(x, z, to.x, to.z, TONES.earth, 0.22, 2.6);
    for (let k = 1; k * ROOT_APART < far; k++) {
      const [d, aside] = [k * ROOT_APART, k % 2 === 0 ? 0.3 : -0.3];
      const high = 0.55 + 0.35 * Math.abs(Math.sin(k * 2.3));
      effects?.spike(
        x + dx * d - dz * aside,
        z + dz * d + dx * aside,
        high,
        way,
        TONES.earth,
        1.5,
        true,
        d / ROOTS_RUN,
      );
    }
  }

  /** The tree comes up, and the leaves of all four seasons fly from it. */
  private rise(dt: number): void {
    const { tree } = this;
    this.treeFor = Math.min(TREE_GROWS, this.treeFor + dt);
    if (this.treeFor <= 0) return;
    if (!tree.visible) {
      const { x, z } = tree.position;
      for (const look of SEASON_SPARKS) this.parts.effects?.rim(look, 9, x, z, 1.4, 4, 5, 2);
    }
    tree.visible = true;
    const t = this.treeFor / TREE_GROWS;
    const high = 1 - (1 - t) ** 3;
    tree.scale.set(high * (0.7 + 0.3 * t), high, high * (0.7 + 0.3 * t));
  }

  /** The season's colour, the light and the shadow. */
  private paint(dt: number, now: number, hx: number, hz: number): void {
    const { lord } = this;
    const u = this.ground.material.uniforms;
    this.strength = Math.max(0, Math.min(1, this.strength + (lord ? dt * 2 : -dt * 0.5)));
    this.ground.visible = this.strength > 0;
    if (!this.ground.visible) return;
    this.ground.position.x = hx;
    this.ground.position.z = hz;
    u.uTime.value = now;
    const from = u.uFrom.value as THREE.Vector4;
    if (lord && lord.season !== this.season) {
      this.season = lord.season;
      this.spread = 0;
      onScreen(SEASON_DEFS[lord.now].color, u.uColor.value as THREE.Vector3);
      from.x = this.lordX;
      from.y = this.lordZ;
    }
    this.spread += dt * SPREADS;
    from.z = this.spread;
    from.w = this.strength;
    const beams = u.uBeams.value as THREE.Vector3[];
    for (const [k, mesh] of this.columns.entries()) {
      const beam = lord?.beams[k];
      mesh.visible = beam !== undefined;
      beams[k].set(beam?.x ?? 0, beam?.z ?? 0, beam ? 1 : 0);
      if (beam) mesh.position.set(beam.x, 0, beam.z);
    }
    const noon = lord !== null && lord.shadeAt > 0 && now < lord.glareUntil;
    const shadow = u.uShadow.value as THREE.Vector4;
    if (!noon) {
      shadow.w = u.uGlare.value = 0;
      return;
    }
    const { x, z } = lord.shadow;
    shadow.set(x, z, GROVE.noon.shadow, Math.min(1, (now - lord.shadeAt) / FADE));
    // It grows lighter while the shadow comes, and burns once the light falls.
    const coming = 0.4 * Math.min(1, (now - lord.shadeAt) / GROVE.noon.shade);
    const burning = 0.6 * Math.min(1, Math.max(0, now - lord.glareAt) / FADE);
    u.uGlare.value = (coming + burning) * Math.min(1, (lord.glareUntil - now) / FADE);
  }

  private grow(now: number): void {
    const { lord, trunks, crowns, rings } = this;
    let n = 0;
    let healing = 0;
    for (const p of lord?.saplings ?? []) {
      if (n >= crowns.instanceMatrix.count) break;
      const t = Math.min(1, p.age / GROVE.saplings.grows);
      const size = t * (1 + 0.25 * Math.sin(t * Math.PI)) * (1 + 0.03 * Math.sin(now * 3 + p.x));
      this.put(trunks, n, p.x, p.z, p.x * 3.1, size, 0);
      this.put(crowns, n, p.x, p.z, p.x * 3.1, size, 0);
      crowns.setColorAt(n, CROWNS[lord!.season]);
      n++;
      if (lord!.season > 0 || t < 1 || p.given >= GROVE.saplings.gives) continue;
      const beat = 1 + 0.12 * Math.sin(now * 6 + p.z);
      this.put(rings, healing, p.x, p.z, 0, beat, 0.04);
      rings.setColorAt(healing++, CROWNS[0]);
    }
    trunks.count = crowns.count = n;
    rings.count = healing;
    for (const mesh of [trunks, crowns, rings]) {
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** The steps of the figure, each until the dancer has gone over it, and who dances the other one. */
  private dance(dancer: BladeDancerBrain | null, dt: number, now: number): void {
    this.steps.count = 0;
    const doubled = dancer !== null && dancer.dancing && dancer.doubled;
    if (dancer?.dancing) {
      this.tread(dancer.way, HERS, DANCE.lead, now);
      if (doubled) this.tread(dancer.echo, ECHO, DANCE.lead + DANCE.echo, now);
      this.steps.instanceMatrix.needsUpdate = true;
      this.steps.instanceColor!.needsUpdate = true;
    }
    this.haunt(doubled ? dancer.echo : null, dt, now);
  }

  private tread(way: Way, color: THREE.Color, lead: number, now: number): void {
    const { steps, spot } = this;
    const laid = Math.min(1, (now - way.setsOutAt + lead) / (lead * 0.6)) * way.length;
    const gone = (now - way.setsOutAt) * DANCE.pace;
    let foot = 1;
    for (let d = 0; d <= laid && steps.count < MOST_STEPS; d += STRIDE) {
      foot = -foot;
      if (d < gone) continue;
      way.at(way.setsOutAt + d / DANCE.pace, spot);
      const [x, z] = [spot.x - spot.dz * FOOT_ASIDE * foot, spot.z + spot.dx * FOOT_ASIDE * foot];
      this.put(steps, steps.count, x, z, -Math.atan2(spot.dz, spot.dx), 1, 0.05);
      steps.setColorAt(steps.count++, color);
    }
  }

  /** She has come: her after-image is made ready, long before it dances. */
  private wake(): void {
    this.double = this.models?.double("bladeDancer", ECHO_LIGHT) ?? null;
    if (!this.double) return;
    this.group.add(this.double.object);
    this.parts.prepare?.(this.double.object);
  }

  /** Her after-image: her own figure, see-through, along the mirrored way. */
  private haunt(way: Way | null, dt: number, now: number): void {
    const on = way !== null && now >= way.setsOutAt && now <= way.endsAt;
    const { double, spot } = this;
    if (!double) return;
    if (on && !double.object.visible) double.action.reset().play();
    double.object.visible = on;
    if (!on) return;
    way.at(now, spot);
    double.object.position.set(spot.x, 0, spot.z);
    double.object.rotation.y = yawToward(spot.dx, spot.dz);
    double.mixer.update(dt);
  }

  private put(
    mesh: THREE.InstancedMesh,
    k: number,
    x: number,
    z: number,
    yaw: number,
    size: number,
    y: number,
  ) {
    this.q.setFromAxisAngle(this.up, yaw);
    const s = Math.max(1e-3, size);
    mesh.setMatrixAt(k, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(s, s, s)));
  }
}
