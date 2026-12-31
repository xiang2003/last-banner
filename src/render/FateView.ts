import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Someone } from "../assets/GameAssets";
import type { UnitSource } from "../assets/unitLoader";
import { ENEMIES, type EnemyId } from "../content/enemies";
import type { SceneId } from "../content/fates";
import { firelight, Flames, flicker, Rising } from "./camp/fires";
import { Person } from "./camp/Person";
import type { Parts } from "./camp/solids";
import { SCENE_LOOKS, type Figure, type SceneLook, type Water } from "./fateScenes";

/** How near the camera comes while one talks: the height of the picture and the least it shows across (m). */
export const MEET_SHOT = { tall: 8.4, across: 7 } as const;
/** Seconds the camera takes to draw back once it has come to blows. */
const DRAWS_BACK = 0.7;
/** What was built there is gone so soon after that (s). */
const GOES = 0.4;
/** The middle of a scene (m), and where in the picture it is (shares from the left and from the top). */
const HEART = { x: 0.25, z: -1.1 };
const SEEN = {
  /** The cards lie below it… */
  above: { across: 0.5, down: 0.39 },
  /** …or, where the picture is low, to its right. */
  beside: { across: 0.27, down: 0.56 },
} as const;
/** Bits of smoke over one place. */
const PUFFS = 9;

const NOBODY = new THREE.Color(0);

/** A window this low has its cards beside the scene. */
export const besideOf = (width: number, height: number): boolean => height < 520 && width > height;

const WATER = {
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    void main() {
      vAt = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    uniform float uTime;
    uniform vec2 uHalf;
    uniform vec3 uDeep;
    uniform vec3 uFoam;
    uniform float uPond;
    void main() {
      vec2 p = floor(vAt * 20.0) / 20.0;
      float bank, wave;
      if (uPond > 0.5) {
        bank = length(p / uHalf) + 0.035 * sin(atan(p.y, p.x) * 5.0);
        wave = sin(length(p * vec2(1.0, 1.3)) * 8.0 - uTime * 1.9);
      } else {
        bank = abs(p.y) / uHalf.y + 0.07 * sin(p.x * 1.7) + 0.05 * sin(p.x * 4.3 + sign(p.y));
        bank += 0.02 * sin(uTime * 1.8 + p.x * 3.0);
        wave = sin(p.x * 2.2 - uTime * 2.6 + 2.0 * sin(p.y * 3.1)) * sin(p.y * 6.0 + 0.8 * sin(p.x * 1.1));
      }
      if (bank > 1.0) discard;
      vec3 c = mix(uDeep, uDeep * 1.7 + 0.03, smoothstep(0.45, 0.95, bank));
      c = mix(c, uFoam, step(0.88, wave) * 0.5);
      c = mix(c, uFoam, step(0.93, bank) * 0.75);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

function waterOf({ x, z, wide, deep, color, foam, pond }: Water) {
  const material = new THREE.ShaderMaterial({
    ...WATER,
    uniforms: {
      uTime: { value: 0 },
      uHalf: { value: new THREE.Vector2(wide / 2, deep / 2) },
      uDeep: { value: new THREE.Color(color) },
      uFoam: { value: new THREE.Color(foam) },
      uPond: { value: pond ? 1 : 0 },
    },
    // (Drawn after the ground it lies on.)
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), material);
  mesh.position.set(x, 0.016, z);
  mesh.renderOrder = -2;
  return mesh;
}

/** Parts as one mesh. (Some have an index and texture coordinates, and none of them needs either.) */
function built(parts: Parts, material: THREE.Material): THREE.Mesh {
  for (const part of parts) part.deleteAttribute("uv");
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  for (const part of parts) part.dispose();
  return mesh;
}

/** A cloth on its pole, blown to one side and torn at its free end. */
class Cloth {
  readonly mesh: THREE.Mesh;
  private readonly rest: Float32Array;

  constructor(private readonly look: NonNullable<SceneLook["cloth"]>) {
    const { x, y, z, wide, tall, color, way } = look;
    const geometry = new THREE.PlaneGeometry(wide, tall, 10, 5).translate(wide / 2, -tall / 2, 0);
    const { position } = geometry.attributes;
    for (let k = 0; k < position.count; k++) {
      const along = position.getX(k) / wide;
      const down = Math.round((-position.getY(k) / tall) * 5);
      // (Every strip of it ends somewhere else.)
      position.setX(k, position.getX(k) * way * (1 - along * [0.04, 0.2, 0.08, 0.3, 0.14, 0.36][down]));
    }
    this.rest = Float32Array.from(position.array);
    const material = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(x, y, z);
    this.mesh.frustumCulled = false;
  }

  update(now: number): void {
    const { rest, look } = this;
    const { position } = this.mesh.geometry.attributes;
    for (let k = 0; k < position.count; k++) {
      const [x, y] = [rest[k * 3], rest[k * 3 + 1]];
      const along = Math.abs(x) / look.wide;
      const wave = Math.sin(along * 7 - now * 6 + y * 1.4);
      position.setXYZ(k, x, y + along * 0.16 * wave - along * along * 0.22, along * 0.42 * wave);
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** What there is to see of a meeting: which it is, and where. */
export interface FateSight {
  scene: SceneId;
  /** The giant this land sends. */
  giant: EnemyId;
  /** They are still talking: nobody has drawn a sword. */
  talks: boolean;
}

/** Everybody whose own model `scene` needs, besides the hero. */
export function peopleOf(scene: SceneId, giant: EnemyId): Someone[] {
  return (SCENE_LOOKS[scene].figures ?? []).flatMap(({ who }) =>
    who === "hero" ? [] : [who === "giant" ? ({ kind: "enemy", id: giant } as const) : who],
  );
}

/**
 * 奇遇: whom one has met, on the battlefield where one met them. As long as they talk the camera is close;
 * once it comes to blows all of it is gone, so that nobody fights through a wall. Reads nothing but `sight`.
 */
export class FateView {
  readonly group = new THREE.Group();
  /** Under whoever stands there. */
  readonly shadows: { x: number; z: number; size: number }[] = [];
  /** How close the camera is (1: as close as it comes). */
  near = 0;
  /** The scene as it was built, and for whom (a new meeting is built anew). */
  private shown: FateSight | null = null;
  private people: Person[] = [];
  private flames: Flames | null = null;
  private rising: Rising[] = [];
  private glows: { mesh: THREE.Mesh; reach: number }[] = [];
  private water: ReturnType<typeof waterOf> | null = null;
  private cloth: Cloth | null = null;
  private hero: UnitSource | null = null;
  private gone = 0;
  private readonly solid = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  private readonly bright = new THREE.MeshBasicMaterial({ vertexColors: true });

  constructor(private readonly unitOf: (who: Someone) => Promise<UnitSource>) {
    this.group.visible = false;
  }

  /** The hero looks like this now. */
  wear(source: UnitSource): void {
    this.hero = source;
  }

  /** Where the camera looks, in a window of this size, so that the cards do not lie over the scene. */
  eye(width: number, height: number, flat: number): { x: number; z: number } {
    const { across, down } = besideOf(width, height) ? SEEN.beside : SEEN.above;
    const tall = Math.max(MEET_SHOT.tall, (MEET_SHOT.across * height) / width);
    const wide = (tall * width) / height;
    return { x: HEART.x + (0.5 - across) * wide, z: HEART.z + ((0.5 - down) * tall) / flat };
  }

  /** What is there now (null: nobody). Returns whether there is something new to compile. */
  show(sight: FateSight | null): boolean {
    const { shown } = this;
    if (shown && sight?.scene === shown.scene && sight.giant === shown.giant) {
      shown.talks = sight.talks;
      return false;
    }
    if (shown) this.clear();
    if (!sight) return false;
    this.shown = { ...sight };
    this.near = sight.talks ? 1 : 0;
    this.gone = 0;
    this.build(SCENE_LOOKS[sight.scene], sight.giant);
    return true;
  }

  private build(look: SceneLook, giant: EnemyId): void {
    const { group, shadows } = this;
    group.visible = true;
    group.add(built(look.things(), this.solid));
    if (look.shining) group.add(built(look.shining(), this.bright));
    if (look.water) group.add((this.water = waterOf(look.water)));
    if (look.cloth) group.add((this.cloth = new Cloth(look.cloth)).mesh);
    if (look.fires) group.add((this.flames = new Flames(look.fires)).mesh);
    for (const { x, z, reach, color, strength } of look.glows ?? []) {
      const mesh = firelight(x, z, reach, color, strength);
      this.glows.push({ mesh, reach });
      group.add(mesh);
    }
    for (const { x, y, z, size, high, colors } of look.smoke ?? []) {
      const smoke = new Rising(PUFFS, colors, { x, y, z }, { size, drift: size, high, lasts: 1 + high });
      this.rising.push(smoke);
      group.add(smoke.mesh);
    }
    const { shown } = this;
    look.figures?.forEach((figure, k) => {
      const { who } = figure;
      const source = who === "hero" ? this.hero : null;
      if (source) this.enter(figure, source, k, 1);
      else if (who !== "hero") {
        const someone: Someone = who === "giant" ? { kind: "enemy", id: giant } : who;
        const size = someone.kind === "enemy" ? ENEMIES[someone.id].scale : 1;
        void this.unitOf(someone).then((asset) => {
          // (Somebody else may be there by now.)
          if (this.shown === shown) this.enter(figure, asset, k, size);
        });
      }
      const wide = figure.size ?? 1;
      if (!figure.y && !figure.pose) shadows.push({ x: figure.x, z: figure.z, size: 0.9 * wide });
    });
  }

  private enter(figure: Figure, source: UnitSource, k: number, scale: number): void {
    const { x, z, y, toward, size = 1, act, busy, pose, stone, tint } = figure;
    const person = new Person(
      source,
      {
        x,
        z,
        y,
        // (Whoever looks at nothing in particular looks at the hero.)
        toward: toward ?? { x: x - 1, z: z + 1.4 },
        size: size * scale,
        shadow: 0.9,
        tall: 2,
        act,
        busy,
        pose,
        stone,
        tint,
        minds: toward && busy ? 0 : undefined,
      },
      k,
    );
    this.people.push(person);
    this.group.add(person.object);
  }

  /** `hero` is where they stand; `dt` goes on while the fight stands still. */
  update(dt: number, now: number, hero: { x: number; z: number }): void {
    const { shown, group } = this;
    if (!shown) return;
    if (!shown.talks) {
      this.near = Math.max(0, this.near - dt / DRAWS_BACK);
      this.gone = Math.min(1, this.gone + dt / GOES);
      group.visible = this.gone < 1;
      group.scale.set(1, Math.max(0.01, 1 - this.gone), 1);
      if (this.gone === 1) this.shadows.length = 0;
      if (!group.visible) return;
    }
    const beat = flicker(now);
    this.flames?.update(now);
    this.cloth?.update(now);
    for (const smoke of this.rising) smoke.update(now);
    for (const { mesh, reach } of this.glows) mesh.scale.setScalar(reach * (0.94 + 0.06 * beat));
    if (this.water) this.water.material.uniforms.uTime.value = now;
    for (const person of this.people) person.update(dt, hero.x, hero.z, NOBODY);
  }

  private clear(): void {
    const { group } = this;
    const people = new Set<THREE.Object3D>(this.people.map((p) => p.object));
    const all = group.children.slice();
    group.clear();
    for (const child of all) {
      if (people.has(child)) continue;
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material & { map?: THREE.Texture | null }>;
      mesh.geometry.dispose();
      if (
        mesh.material === (this.solid as THREE.Material) ||
        mesh.material === (this.bright as THREE.Material)
      )
        continue;
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    for (const person of this.people) person.dispose();
    this.people = [];
    this.rising = [];
    this.glows = [];
    this.flames = this.water = this.cloth = this.shown = null;
    this.shadows.length = 0;
    this.near = 0;
    group.visible = false;
    group.scale.setScalar(1);
  }
}
