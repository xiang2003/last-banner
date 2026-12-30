import * as THREE from "three";
import { CAMP_FIRE } from "../content/riftIcons";
import { SNOW } from "../content/rifts";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import { Snowball } from "../game/rift/Snowball";
import type { World } from "../game/rift/world";
import { GhostCrowd } from "./GhostCrowd";
import { markerSprite } from "./markers";

const UP = new THREE.Vector3(0, 1, 0);
const SCALE = new THREE.Vector3();
/** How deep it lies in the snow, and how deep they are in the ball (shares of its radius). */
const SUNK = 0.08;
const DEEP = 0.12;
/** Toward the top they are trodden into the snow by the hero's feet: from here on, and gone from here. */
const TRODDEN = [0.55, 0.86] as const;
/** The snow's own colours, in light. */
// (Colder than snow is: the low sun of its land is warm.)
const WHITE = new THREE.Color(0xe0eeff);
const BLUE = new THREE.Color(0x9cbce2);

/** A ball with patches of packed snow, so that one sees it roll. */
export function ballMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> {
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  const color = new THREE.Color();
  for (let k = 0; k < position.count; k += 3) {
    // One colour a face, by where its middle is.
    p.set(0, 0, 0);
    for (let v = k; v < k + 3; v++)
      p.add(new THREE.Vector3(position.getX(v), position.getY(v), position.getZ(v)));
    p.divideScalar(3);
    const patch = Math.sin(p.x * 5 + 1) * Math.sin(p.y * 6 + 2) * Math.sin(p.z * 5 + 3);
    color.copy(patch > 0.18 ? BLUE : WHITE).multiplyScalar(0.94 + 0.06 * Math.sin(k * 12.9898));
    for (let v = k; v < k + 3; v++) color.toArray(colors, v * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

/** 滾雪球: the ball with whoever sticks to it, the hero running on top, and the fires. */
export class SnowballView {
  readonly group = new THREE.Group();
  /** The ball's shadow (size 0: there is no ball). */
  readonly shadow = { x: 0, z: 0, size: 0 };
  private readonly ball = ballMesh();
  private readonly crowd: GhostCrowd;
  private readonly fires: { sprite: THREE.Sprite; glow: THREE.Mesh }[] = [];
  /** The ball as one sees it: it does not jump from size to size. */
  private r = 0;
  private readonly dir = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();

  constructor(
    swarm: EnemySwarm,
    private readonly hero: Hero,
  ) {
    this.crowd = new GhostCrowd(swarm, SNOW.shown, true);
    this.group.add(this.ball, this.crowd.group);
    // (Light added to snow is only whiter snow: the glow lies over it as colour.)
    const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    const warm = new THREE.MeshBasicMaterial({
      color: 0xe88a44,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let k = 0; k < SNOW.camps; k++) {
      const glow = new THREE.Mesh(disc, warm);
      const sprite = markerSprite(CAMP_FIRE, 0.8);
      this.fires.push({ sprite, glow });
      this.group.add(sprite, glow);
    }
    this.group.visible = false;
  }

  update(world: World | null, now: number, dt: number): void {
    const { group, hero, shadow } = this;
    const rolls = world instanceof Snowball;
    if (!rolls) {
      if (!group.visible) return;
      group.visible = false;
      shadow.size = this.r = 0;
      hero.seat(0, 0, 0);
      return;
    }
    group.visible = true;
    this.r += (world.r - this.r) * Math.min(1, dt * 9);
    this.draw(world, now);
  }

  private draw(world: Snowball, now: number): void {
    const { ball, crowd, shadow, r, dir, m, q, twist, hero } = this;
    const { x, z, turn } = world;
    const y = r * (1 - SUNK);
    ball.position.set(x, y, z);
    ball.scale.setScalar(Math.max(0.01, r));
    ball.quaternion.copy(turn);
    shadow.x = x;
    shadow.z = z;
    shadow.size = r * 2.3;
    hero.seat(0, y + r * 0.97, 0);
    crowd.begin();
    for (const s of world.stuck) {
      dir.set(s.x, s.y, s.z).applyQuaternion(turn);
      // (Under the ball there is nothing to see.)
      if (y + dir.y * r < -0.3) continue;
      // Feet in the snow, heads out, each turned its own way.
      const whole = 1 - THREE.MathUtils.smoothstep(dir.y, ...TRODDEN);
      if (whole < 0.05) continue;
      q.setFromUnitVectors(UP, dir).multiply(twist.setFromAxisAngle(UP, s.seed * 2.4));
      m.makeRotationFromQuaternion(q).scale(SCALE.setScalar(whole));
      dir.multiplyScalar(r * (1 - DEEP));
      crowd.place(s.kind, m.setPosition(x + dir.x, y + dir.y, z + dir.z), s.seed * 0.37);
    }
    crowd.commit();
    this.fires.forEach(({ sprite, glow }, k) => {
      const camp = world.camps[k];
      sprite.visible = glow.visible = camp?.lit === true;
      if (!camp?.lit) return;
      const flicker = Math.sin(now * 11 + k * 2) * Math.sin(now * 17 + k);
      sprite.position.set(camp.x, 0.62 + 0.03 * flicker, camp.z);
      glow.position.set(camp.x, 0.03, camp.z);
      glow.scale.setScalar(SNOW.fire * (1.9 + 0.14 * flicker));
    });
  }
}
