import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { ARENA } from "../content/arena";
import type { Shot } from "../content/rifts";
import type { Arena } from "../game/arena/Arena";
import type { EnemySwarm } from "../game/EnemySwarm";
import { ChampionView } from "./arena/champion";
import { GatesView } from "./arena/gates";
import { GiftsView } from "./arena/gifts";
import { mirrorFloor } from "./arena/mirrorFloor";
import { Stands } from "./arena/stands";
import { groundRing, type GroundRing } from "./groundLight";
import type { EnemyModels } from "./EnemyModels";

/** What lies around the ring, and how it is lit: by torches, under a sky without a star. */
export const NIGHT = new THREE.Color(0x07080f);
export const ARENA_LIGHT = {
  sky: 0x07080f,
  ambient: [0xb9c4e6, 0x3a2f3c],
  sun: 0xffe2b0,
} as const;

/** The ring is looked at from a little lower, and more of it at once; the eye keeps toward its middle. */
export const RING_SHOT: Shot = { pitch: 50, tall: 14, across: 12, lift: 0 };
export const RING_LEAN = 0.72;
/** While two of them wait it looks a little their way (m). */
export const RING_GATES = -1.5;

/** Beyond this there is nothing (m). */
const FAR = 70;

/**
 * 鏡中擂台: the floor that is a mirror, the stands with those who watch, whoever waits at the gates, the last
 * one and his images, and what is thrown in. Built when the first run in the ring begins. Reads `Arena` only.
 */
export class ArenaView {
  /** What throws no reflection: the floor and what lies on it, and the images. */
  readonly group = new THREE.Group();
  /** What is seen in the floor as well. */
  readonly reflected = new THREE.Group();
  private built = false;
  private stands!: Stands;
  private gates!: GatesView;
  private champion!: ChampionView;
  private gifts!: GiftsView;
  /** 縮台: the edge as it is now, and the floor that is given up beyond it. */
  private edge!: GroundRing;
  private lost!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** 熄燈: all that is too far from the hero to be seen. */
  private dark!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private holder: UnitSource | null = null;

  constructor(
    private readonly arena: Arena,
    private readonly swarm: EnemySwarm,
    private readonly models: EnemyModels,
  ) {
    this.group.visible = this.reflected.visible = false;
  }

  /** Whoever comes in the last round looks like this. */
  wear(source: UnitSource): void {
    this.holder = source;
    if (this.built) this.champion.wear(source);
  }

  /** The world is upside down (or not any more) to be drawn as it is seen in the floor. */
  readonly turned = (over: boolean): void => this.champion.inMirror(over);

  /** `sparing`: only the front rows are drawn. */
  update(now: number, hx: number, hz: number, sparing: boolean): void {
    const { arena } = this;
    this.group.visible = this.reflected.visible = arena.inside;
    if (!arena.inside) return;
    this.build();
    const { crowd, gates, gatesAt, last, radius, vows } = arena;
    const dark = vows.has("dark") && arena.fighting;
    this.stands.update(now, crowd, dark, sparing);
    this.gates.update(now, hx, hz);
    const waits = gates.find(({ foes }) => foes.length === 0);
    const up = Math.min(1, Math.max(0, (now - gatesAt) / ARENA.gate.rise));
    this.champion.update(last, waits ? { x: waits.x, z: waits.z, up } : null, now, hx, hz);
    this.gifts.update(crowd.gifts, now);

    const shrunk = radius < ARENA.radius - 0.01;
    this.edge.visible = this.lost.visible = shrunk;
    this.edge.scale.setScalar(radius);
    this.lost.material.uniforms.uFrom.value = radius;
    this.lost.material.uniforms.uTime.value = now;
    this.dark.visible = this.swarm.veil > 0;
    this.dark.position.set(hx, 0.06, hz);
    this.dark.scale.set(this.swarm.veil || 1, 1, this.swarm.veil || 1);
  }

  /** Everything there is, once. */
  build(): void {
    if (this.built) return;
    this.built = true;
    const { group, reflected, arena, swarm, models } = this;
    this.stands = new Stands(ARENA.radius);
    this.gates = new GatesView(arena, models);
    this.champion = new ChampionView(swarm);
    this.gifts = new GiftsView();
    if (this.holder) this.champion.wear(this.holder);
    this.edge = groundRing(0.985, 0.95);
    this.edge.material.color.setHex(0xffc45a);
    this.edge.position.y = 0.05;
    this.lost = lostFloor();
    this.dark = new THREE.Mesh(
      new THREE.RingGeometry(1, FAR / 6, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: NIGHT,
        transparent: true,
        opacity: 0.93,
        depthWrite: false,
        // Whoever stands out there is in the dark from head to foot.
        depthTest: false,
      }),
    );
    this.dark.renderOrder = 0.2;
    group.add(
      mirrorFloor(ARENA.radius),
      this.gates.group,
      this.champion.images,
      this.gifts.group,
      this.lost,
      this.edge,
      this.dark,
    );
    reflected.add(this.stands.group, this.gates.figures, this.champion.true);
  }
}

/** The part of the mirror that has gone blind: black, with cracks that still glimmer near the edge. */
function lostFloor(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA.radius + 0.05, 64).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uFrom: { value: ARENA.radius }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vAt;
        void main() {
          vAt = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uFrom, uTime;
        varying vec2 vAt;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main() {
          float r = length(vAt);
          if (r < uFrom) discard;
          // Shards: the ground nearest to each of a scatter of points, and the gaps between them.
          vec2 p = vAt * 0.9;
          vec2 cell = floor(p);
          float near = 9.0, next = 9.0, own = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 c = cell + vec2(x, y);
            float d = distance(p, c + vec2(hash(c), hash(c + 7.7)));
            if (d < near) { next = near; near = d; own = hash(c + 3.1); } else next = min(next, d);
          }
          float gap = 1.0 - smoothstep(0.02, 0.09, next - near);
          float glow = gap * exp(-(r - uFrom) * 1.6) * (0.75 + 0.25 * sin(uTime * 5.0 + own * 6.0));
          vec3 col = mix(vec3(0.012, 0.015, 0.03) * (0.6 + own), vec3(1.0, 0.72, 0.3), glow);
          gl_FragColor = vec4(col, max(0.86, glow));
        }`,
    }),
  );
  mesh.position.y = 0.03;
  mesh.renderOrder = -1.5;
  return mesh;
}
