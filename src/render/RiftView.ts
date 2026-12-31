import * as THREE from "three";
import { HEART_FLAME, RIFT_COIN } from "../content/riftIcons";
import { DREAM, RIFT, RIFTS, type RiftId } from "../content/rifts";
import type { UnitSource } from "../assets/unitLoader";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Rift } from "../game/rift/Rift";
import type { Hero } from "../game/Hero";
import { Dream, Hunt } from "../game/rift/worlds";
import { ChessView } from "./ChessView";
import { DrumsView } from "./DrumsView";
import { GatesView } from "./GatesView";
import { drawArc, groundRing } from "./groundLight";
import { InkView } from "./InkView";
import { markerSprite } from "./markers";
import { MazeView } from "./MazeView";
import { OverlordView } from "./OverlordView";
import { PinballView } from "./PinballView";
import { PuppetView } from "./PuppetView";
import { SnowballView } from "./SnowballView";

/** The rift: half its width and height (m), how far its middle is above the ground, how far it leans back. */
const WIDE = 1.15;
const HIGH = 1.7;
const MIDDLE = 1.55;
const LEAN = -0.42;
/** Seconds: it tears open, and closes. */
const TEARS = 0.55;
/** The light at its rim, for each world behind it. */
const RIMS: Readonly<Record<RiftId, number>> = {
  lilliput: 0x9cf07a,
  hunt: 0xffb040,
  dream: 0xa864ff,
  snowball: 0x7cc8f4,
  chess: 0xff9cc8,
  maze: 0x5a7cff,
  overlord: 0xff5a4a,
  gates: 0x58e0b0,
  puppets: 0xffc860,
  drums: 0xff9a3c,
  ink: 0xf4e4c0,
  pinball: 0x4af0e0,
};
const GOLDEN = 4;

/** A torn oval with the other world's light swirling in it. */
const VEIL = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uOpen;
    uniform vec3 uDeep;
    uniform vec3 uRim;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      // Pulled open sideways, as a curtain is.
      p.x /= max(0.02, uOpen);
      float a = atan(p.y, p.x);
      float r = length(p);
      float torn = 0.84 + 0.07 * sin(a * 5.0 + uTime * 2.3) + 0.05 * sin(a * 11.0 - uTime * 3.7);
      float k = r / torn;
      if (k > 1.0) discard;
      float swirl = 0.5 + 0.5 * sin(a * 3.0 + 9.0 * k - uTime * 4.0);
      vec3 c = mix(uDeep, uRim, step(0.66, swirl * 0.4 + k * 0.62));
      c = mix(c, vec3(1.0), step(0.9, k));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

/** What there is to see of a rift (the gallery has one that leads nowhere). */
export type RiftSight = Pick<Rift, "phase" | "inside" | "id" | "x" | "z" | "waits" | "world">;

/**
 * 異界裂縫: the rift on the field with a ring that runs out at its foot, and in the other world whatever
 * is not one of the crowd: the flames of the dream, the shine over the ones of gold. Reads `Rift` only.
 */
export class RiftView {
  readonly group = new THREE.Group();
  private readonly snow: SnowballView;
  private readonly chess: ChessView;
  private readonly maze: MazeView;
  private readonly lord: OverlordView;
  private readonly gates = new GatesView();
  private readonly puppets: PuppetView;
  private readonly drums: DrumsView;
  private readonly ink = new InkView();
  private readonly pinball: PinballView;
  private readonly portal = new THREE.Group();
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly ring = groundRing(0.9, 0.35);
  private readonly arc = groundRing(0.86, 1);
  private readonly flames: { sprite: THREE.Sprite; ring: ReturnType<typeof groundRing> }[] = [];
  private readonly coins: THREE.Sprite[] = [];
  private open = 0;
  private last = 0;
  private x = 0;
  private z = 0;

  constructor(
    private readonly rift: RiftSight,
    private readonly swarm: EnemySwarm,
    hero: Hero,
  ) {
    this.snow = new SnowballView(swarm, hero);
    this.chess = new ChessView(hero);
    this.maze = new MazeView(swarm, hero);
    this.lord = new OverlordView(hero);
    this.puppets = new PuppetView(swarm, hero);
    this.group.add(this.snow.group, this.chess.group, this.maze.group, this.lord.group, this.gates.group);
    this.drums = new DrumsView(hero);
    this.pinball = new PinballView(hero);
    this.group.add(this.puppets.group, this.drums.group, this.ink.group, this.pinball.group);
    this.veil = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE * 2, HIGH * 2),
      new THREE.ShaderMaterial({
        ...VEIL,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uOpen: { value: 0 },
          uDeep: { value: new THREE.Color() },
          uRim: { value: new THREE.Color() },
        },
      }),
    );
    this.veil.position.y = MIDDLE;
    this.veil.rotation.x = LEAN;
    this.portal.add(this.veil, this.ring, this.arc);
    this.group.add(this.portal);
    for (let k = 0; k < DREAM.flames; k++) {
      const ring = groundRing(0.7, 0.8);
      ring.material.color.setHex(RIMS.dream);
      const sprite = markerSprite(HEART_FLAME, 1);
      this.flames.push({ sprite, ring });
      this.group.add(sprite, ring);
    }
    for (let k = 0; k < GOLDEN; k++) {
      const sprite = markerSprite(RIFT_COIN, 1.2);
      this.coins.push(sprite);
      this.group.add(sprite);
    }
    this.hide();
  }

  /** What of it casts a shadow (size 0: nothing). */
  get shadow(): Readonly<{ x: number; z: number; size: number }> {
    return this.pinball.shadow.size > 0 ? this.pinball.shadow : this.snow.shadow;
  }

  /** The hero whose model `source` is plays from now on. */
  wear(source: UnitSource): void {
    this.lord.wear(source);
  }

  /** Whoever beats the time in 鼓陣 looks like `source`. */
  hire(source: UnitSource): void {
    this.drums.hire(source);
  }

  private hide(): void {
    this.portal.visible = false;
    for (const { sprite, ring } of this.flames) sprite.visible = ring.visible = false;
    for (const coin of this.coins) coin.visible = false;
  }

  update(now: number): void {
    const { rift } = this;
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const stands = rift.phase === "open";
    if (stands && this.open === 0) this.dress();
    // (Whoever comes back finds it closing behind.)
    this.open = rift.inside ? 0 : Math.min(1, Math.max(0, this.open + (stands ? dt : -dt) / TEARS));
    this.portal.visible = this.open > 0;
    if (this.portal.visible) this.drawPortal(now, stands);
    this.drawDream(now);
    this.drawGold(now);
    this.snow.update(rift.world, now, dt);
    this.chess.update(rift.world, now);
    this.maze.update(rift.world, now);
    this.lord.update(rift.world, now, dt);
    this.gates.update(rift.world, now);
    this.puppets.update(rift.world, now, dt);
    this.drums.update(rift.world, now);
    this.ink.update(rift.world, now, dt);
    this.pinball.update(rift.world, now);
  }

  /** While the rift stands open: make what its world needs. Whether there is something new to compile. */
  prepare(): boolean {
    const { id } = this.rift;
    return (
      (id === "puppets" && this.puppets.prepare()) ||
      (id === "drums" && this.drums.prepare()) ||
      (id === "ink" && this.ink.prepare()) ||
      (id === "pinball" && this.pinball.prepare())
    );
  }

  /** What goes along with the picture: the camera is at `x` now. */
  stage(x: number): void {
    this.puppets.follow(x);
  }

  private dress(): void {
    const { rift, veil, ring, arc } = this;
    this.x = rift.x;
    this.z = rift.z;
    const { uDeep, uRim } = veil.material.uniforms;
    uDeep.value.setHex(RIFTS[rift.id].look.sky);
    uRim.value.setHex(RIMS[rift.id]);
    ring.material.color.setHex(RIMS[rift.id]);
    arc.material.color.setHex(RIMS[rift.id]);
  }

  private drawPortal(now: number, stands: boolean): void {
    const { portal, veil, ring, arc, rift } = this;
    portal.position.set(this.x, 0, this.z);
    const { uTime, uOpen } = veil.material.uniforms;
    uTime.value = now;
    // It overshoots a little as it tears.
    const k = this.open;
    uOpen.value = k < 1 ? k * (1 + 0.5 * Math.sin(k * Math.PI)) : 1 + 0.04 * Math.sin(now * 3);
    veil.position.y = MIDDLE + 0.07 * Math.sin(now * 1.7);
    ring.position.y = 0.04;
    ring.scale.setScalar(RIFT.mouth * k);
    arc.position.y = 0.05;
    arc.scale.setScalar(RIFT.mouth * 1.16 * k);
    drawArc(arc, stands ? rift.waits : 0);
  }

  private drawDream(now: number): void {
    const { world } = this.rift;
    const lit = world instanceof Dream ? world.flames : [];
    this.flames.forEach(({ sprite, ring }, k) => {
      const flame = lit[k];
      sprite.visible = ring.visible = flame !== undefined;
      if (!flame) return;
      sprite.position.set(flame.x, 0.85 + 0.12 * Math.sin(now * 4 + k * 2), flame.z);
      ring.position.set(flame.x, 0.04, flame.z);
      ring.scale.setScalar(0.6 + 0.08 * Math.sin(now * 5 + k));
    });
  }

  private drawGold(now: number): void {
    const { world } = this.rift;
    let used = 0;
    if (world instanceof Hunt)
      for (const uid of world.golden) {
        const i = this.swarm.indexOf(uid);
        if (i < 0 || used === GOLDEN) continue;
        this.coins[used].position.set(
          this.swarm.x[i],
          2.7 + 0.14 * Math.sin(now * 6 + used),
          this.swarm.z[i],
        );
        this.coins[used++].visible = true;
      }
    for (let k = used; k < GOLDEN; k++) this.coins[k].visible = false;
  }
}
