import * as THREE from "three";
import type { Shot } from "../content/rifts";
import { THRONE, TRICKS, type CardId } from "../content/throne";
import { FANGS, PREY_ARROW } from "../content/throneIcons";
import { MAX_CHESTS } from "../game/Chests";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import type { Aim } from "../game/throne/Aim";
import { cracks } from "../game/throne/arts";
import type { Rising, Throne } from "../game/throne/Throne";
import { castMaterial } from "./castShadow";
import { tangle } from "./forest/BrambleView";
import { drawArc, groundRing, type GroundRing } from "./groundLight";
import { markerSprite } from "./markers";

/** From the throne one sees more of the field than the hero does. */
export const THRONE_SHOT: Shot = { pitch: 55, tall: 16, across: 13, lift: 0 };
/** The eye goes after him so fast (per second), and stays so far below him (m): the hand lies over the bottom. */
const EYE_RATE = 5;
const LOWER = 0.9;
/** Farther than this from him it does not travel there, it is there (m). */
const JUMP = 9;
/** How thick the line round a place is (m), whatever its size. */
const LINE = 0.13;

/** How many pools, bodies' places and traps are drawn at most. */
const POOLS = 14;
const DOTS = 24;
const TRAPS = TRICKS.snare.most;
/** So many cages of thorns, of so many bushes each; how fast they grow, and wither (s). */
const CAGES = 3;
const BUSHES = 44;
const GROWS = 0.22;
const WITHERS = 0.5;
/** The pool opens in this share of the warning, and closes in so many seconds after the leap. */
const OPENS = 0.55;
const CLOSES = 0.4;

const VIOLET = 0xb060ff;
const PALE = 0xe6c8ff;
const RED = 0xff4a66;
const DULL = 0x8a8494;

/** Marks for the player's eye: over the bodies, so that a crowd does not hide them. */
const marks = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

const UP = new THREE.Vector3(0, 1, 0);
const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);

/** A black pool somebody will climb out of: arms that turn, and a rim that glows. */
function poolMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpen, uSeed;
      varying vec2 vP;
      void main() {
        float a = atan(vP.y, vP.x);
        float edge = uOpen * (0.93 + 0.05 * sin(a * 7.0 + uSeed) + 0.02 * sin(a * 13.0 - uTime * 6.0));
        float r = length(vP) / max(edge, 0.001);
        if (r > 1.0) discard;
        float arms = sin(a * 3.0 + r * 8.0 - uTime * 8.0 + uSeed);
        vec3 deep = vec3(0.012, 0.002, 0.03);
        vec3 glow = vec3(0.42, 0.1, 1.0);
        vec3 c = mix(deep, glow * 0.4, step(0.45, arms) * r);
        c = mix(c, glow, smoothstep(0.8, 0.95, r));
        c = mix(c, vec3(0.85, 0.62, 1.0), step(0.96, r));
        gl_FragColor = vec4(c, 0.94);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** 陷坑: jaws lying open on the ground. */
function jaws(): THREE.BufferGeometry {
  const points: number[] = [];
  const teeth = 10;
  for (let k = 0; k < teeth; k++) {
    const a = (k / teeth) * Math.PI * 2;
    const at = (angle: number, r: number) => points.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    at(a - 0.2, 1);
    at(a, 0.52);
    at(a + 0.2, 1);
  }
  const ring = flat(new THREE.RingGeometry(0.94, 1.06, 28)).toNonIndexed();
  points.push(...ring.getAttribute("position").array);
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
}

interface Pool {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  of: Rising | null;
}

/**
 * 換你當魔王 on the field: whom one is after, what is on its way out of the ground, the traps only the player
 * sees, and while a card is held, where it would go. Reads the throne and the aim, changes nothing.
 */
export class ThroneView {
  readonly group = new THREE.Group();
  /** Where the camera looks: at the hero, without haste. */
  readonly eye = { x: 0, z: 0 };
  /** What the player holds out over the field. */
  aim: Aim | null = null;
  private readonly arrow = markerSprite(PREY_ARROW, 1);
  private readonly pools: Pool[] = [];
  private readonly snares: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly fangs: THREE.Sprite[] = [];
  /** 荊棘籠, of the forest's own brambles. */
  private readonly thorns: THREE.InstancedMesh;
  /** 封印 round the hero, and the time the master has left under him. */
  private readonly seals: GroundRing[] = [];
  private readonly stay: GroundRing;
  /** The aim: too near, the place itself, and the shapes that can lie there. */
  private readonly near: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly circle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly cage: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly cracks: readonly THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  private readonly dots: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Circles by their size (m): each is made when it is first asked for. */
  private readonly rounds = new Map<number, THREE.BufferGeometry>();
  private readonly at = new THREE.Matrix4();
  private readonly place = new THREE.Vector3();
  private readonly turned = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  constructor(
    private readonly throne: Throne,
    private readonly hero: Hero,
    private readonly swarm: EnemySwarm,
  ) {
    const { group } = this;
    group.visible = false;
    group.add(this.arrow);
    const disc = flat(new THREE.CircleGeometry(1, 40));
    for (let k = 0; k < POOLS; k++) {
      const mesh = new THREE.Mesh(disc, poolMaterial());
      mesh.position.y = 0.035;
      mesh.renderOrder = -0.5;
      mesh.visible = false;
      this.pools.push({ mesh, of: null });
      group.add(mesh);
    }
    const teeth = jaws();
    for (let k = 0; k < TRAPS; k++) {
      const jaw = new THREE.Mesh(teeth, marks(PALE, 0.6));
      jaw.position.y = 0.05;
      jaw.scale.setScalar(TRICKS.snare.radius);
      jaw.visible = false;
      this.snares.push(jaw);
      group.add(jaw);
    }
    for (let k = 0; k < MAX_CHESTS; k++) {
      const bite = markerSprite(FANGS, 1);
      bite.visible = false;
      this.fangs.push(bite);
      group.add(bite);
    }
    const bush = tangle();
    const leaves = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.thorns = new THREE.InstancedMesh(bush, leaves, CAGES * BUSHES);
    const shade = new THREE.InstancedMesh(bush, castMaterial, CAGES * BUSHES);
    shade.instanceMatrix = this.thorns.instanceMatrix;
    shade.renderOrder = -1;
    this.thorns.add(shade);
    this.thorns.frustumCulled = shade.frustumCulled = false;
    this.thorns.visible = false;
    group.add(this.thorns);
    const lit = (inner: number, opacity: number, color: number) => {
      const ring = groundRing(inner, opacity);
      ring.material.color.setHex(color);
      ring.visible = false;
      group.add(ring);
      return ring;
    };
    this.seals.push(lit(0.9, 0.85, VIOLET), lit(0.84, 0.6, PALE));
    this.stay = lit(0.88, 0.9, VIOLET);
    const over = (geometry: THREE.BufferGeometry, color: number, opacity: number) => {
      const mesh = new THREE.Mesh(geometry, marks(color, opacity));
      mesh.position.y = 0.06;
      mesh.renderOrder = 24;
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    };
    this.near = over(flat(new THREE.RingGeometry(0.965, 1, 72)), RED, 0.75);
    this.circle = over(this.roundOf(1), VIOLET, 0.95);
    const { inner, outer, half } = TRICKS.thorns;
    // (Its gap toward +X; turned the way one points.)
    this.cage = over(
      flat(new THREE.RingGeometry(inner, outer, 48, 1, half, Math.PI * 2 - half * 2)),
      VIOLET,
      0.4,
    );
    // From where one points, along +X.
    const way = flat(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0));
    this.cracks = Array.from({ length: TRICKS.fissure.forks }, () => over(way, VIOLET, 0.4));
    this.dots = new THREE.InstancedMesh(
      flat(new THREE.RingGeometry(0.16, 0.36, 12)),
      marks(VIOLET, 0.95),
      DOTS,
    );
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 24;
    group.add(this.dots);
  }

  private roundOf(radius: number): THREE.BufferGeometry {
    const known = this.rounds.get(radius);
    if (known) return known;
    const made = flat(new THREE.RingGeometry(radius - LINE, radius, 56));
    this.rounds.set(radius, made);
    return made;
  }

  /** Another night: the eye is on the hero at once. */
  begin(): void {
    this.eye.x = this.hero.position.x;
    this.eye.z = this.hero.position.z + LOWER;
    for (const pool of this.pools) {
      pool.of = null;
      pool.mesh.visible = false;
    }
  }

  /** Back to the menus: nothing of the night is left standing there. */
  leave(): void {
    this.group.visible = false;
  }

  /** `dt` seconds of the display later; `now`: the run's clock; `goes`: the night is still going on. */
  update(dt: number, now: number, goes = true): void {
    const { throne, hero, group } = this;
    group.visible = throne.on;
    if (!throne.on) return;
    const { x, z } = hero.position;
    const far = Math.hypot(x - this.eye.x, z + LOWER - this.eye.z) > JUMP;
    const share = far ? 1 : 1 - Math.exp(-dt * EYE_RATE);
    this.eye.x += (x - this.eye.x) * share;
    this.eye.z += (z + LOWER - this.eye.z) * share;
    this.arrow.visible = goes && hero.alive;
    this.arrow.position.set(x, 2.75 + Math.abs(Math.sin(now * 3.2)) * 0.22, z);
    this.drawPools(now);
    this.drawTraps(now);
    this.drawCages(now);
    this.drawSeals(now, x, z);
    this.drawStay(now);
    this.drawAim(x, z, now);
  }

  private drawPools(now: number): void {
    const { rising } = this.throne;
    for (const band of rising) {
      if (this.pools.some(({ of }) => of === band)) continue;
      const free = this.pools.find(({ of }) => of === null);
      if (free) free.of = band;
    }
    for (const pool of this.pools) {
      const { mesh, of } = pool;
      mesh.visible = of !== null;
      if (!of) continue;
      const whole = of.at - of.from;
      const open = now < of.at ? Math.min(1, (now - of.from) / (whole * OPENS)) : 1 - (now - of.at) / CLOSES;
      if (open <= 0 && now >= of.at) {
        pool.of = null;
        mesh.visible = false;
        continue;
      }
      mesh.position.x = of.x;
      mesh.position.z = of.z;
      mesh.scale.setScalar(of.reach + 0.55);
      const { uTime, uOpen, uSeed } = mesh.material.uniforms;
      uTime.value = now;
      uOpen.value = 1 - (1 - open) ** 3;
      uSeed.value = of.from * 5;
    }
  }

  /** Only the player sees what they are: faint, with a slow pulse. */
  private drawTraps(now: number): void {
    const { snares, baits } = this.throne;
    this.snares.forEach((jaw, k) => {
      const trap = snares[k];
      jaw.visible = trap !== undefined;
      if (!trap) return;
      jaw.position.x = trap.x;
      jaw.position.z = trap.z;
      jaw.material.opacity = 0.42 + 0.2 * Math.sin(now * 2.4 + k);
    });
    const lying = [...baits.values()];
    this.fangs.forEach((bite, k) => {
      const trap = lying[k];
      bite.visible = trap !== undefined;
      if (trap) bite.position.set(trap.x, 1.55 + Math.sin(now * 3 + k) * 0.08, trap.z);
    });
  }

  /** They shoot up all round him, and sink back in the end. */
  private drawCages(now: number): void {
    const { thorns, at, turned, place, size } = this;
    const { inner, outer, half } = TRICKS.thorns;
    const open = Math.PI * 2 - half * 2;
    let n = 0;
    for (const { x, z, gap, from, until } of this.throne.cages) {
      if (now < from || n + BUSHES > CAGES * BUSHES) continue;
      const up = Math.min(1, (now - from) / GROWS);
      const high = up * (1 + 0.35 * Math.sin(up * Math.PI)) * Math.min(1, (until - now) / WITHERS);
      for (let k = 0; k < BUSHES; k++) {
        const a = gap + half + (open * (k + 0.5)) / BUSHES;
        // Two rows, each before the other's gaps.
        const r = k % 2 === 0 ? inner + 0.35 : outer - 0.35;
        const uneven = Math.abs(Math.sin(k * 7.3));
        const wide = 0.7 + 0.16 * uneven;
        turned.setFromAxisAngle(UP, k * 1.618);
        place.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
        size.set(wide, Math.max(0.01, high * (1.25 + 0.6 * uneven)), wide);
        thorns.setMatrixAt(n++, at.compose(place, turned, size));
      }
    }
    thorns.visible = n > 0;
    thorns.count = (thorns.children[0] as THREE.InstancedMesh).count = n;
    if (n > 0) thorns.instanceMatrix.needsUpdate = true;
  }

  private drawSeals(now: number, x: number, z: number): void {
    const { sealed } = this.throne;
    this.seals.forEach((ring, k) => {
      ring.visible = sealed;
      ring.position.set(x, 0.35 + k * 0.75, z);
      ring.scale.setScalar(0.95 - k * 0.12);
      ring.rotation.set(0.16 * Math.sin(now * 5 + k * 2), 0, 0.16 * Math.cos(now * 5 + k * 2));
    });
  }

  private drawStay(now: number): void {
    const { master } = this.throne;
    const i = master ? this.swarm.indexOf(master.uid) : -1;
    this.stay.visible = i >= 0;
    if (!master || i < 0) return;
    this.stay.position.set(this.swarm.x[i], 0.05, this.swarm.z[i]);
    this.stay.scale.setScalar(1.7);
    drawArc(this.stay, (master.until - now) / THRONE.master.stays);
  }

  /** What is held, where it would go. */
  private drawAim(hx: number, hz: number, now: number): void {
    const { aim, throne, near, circle, cage, dots } = this;
    near.visible = circle.visible = cage.visible = dots.visible = false;
    for (const line of this.cracks) line.visible = false;
    if (!aim || aim.held === null) return;
    const id: CardId | null = aim.held === "master" ? null : (throne.hand.slots[aim.held] ?? null);
    if (aim.everywhere) return;
    near.visible = true;
    near.position.set(hx, 0.06, hz);
    near.scale.setScalar(throne.near);
    if (!aim.on) return;
    const spot = throne.spot(aim.x, aim.z);
    const color = aim.ready ? VIOLET : DULL;
    const round = (radius: number, scale = 1) => {
      circle.visible = true;
      circle.geometry = this.roundOf(radius);
      circle.position.set(spot.x, 0.06, spot.z);
      circle.scale.setScalar(scale);
      circle.material.color.setHex(color);
    };
    const dot = (spots: readonly number[]) => {
      dots.visible = true;
      dots.count = Math.min(DOTS, spots.length / 2);
      for (let k = 0; k < dots.count; k++)
        dots.setMatrixAt(k, this.at.makeTranslation(spots[k * 2], 0.06, spots[k * 2 + 1]));
      dots.instanceMatrix.needsUpdate = true;
      dots.material.color.setHex(color);
    };
    const { role } = aim;
    if (role) return dot(throne.spots(role, spot.x, spot.z));
    if (id === null) return round(1.2, 1 + 0.07 * Math.sin(now * 6));
    if (id === "snare") return round(TRICKS.snare.radius);
    if (id === "mimic") return round(0.6);
    // The hero, seen from there, and there, seen from the hero.
    const back = Math.atan2(-(hz - spot.z), hx - spot.x);
    switch (throne.realm.art) {
      case "graves":
        // (Whoever lies there and would get up.)
        dot(throne.risers(spot.x, spot.z).flatMap(({ x, z }) => [x, z]));
        return round(TRICKS.graves.radius);
      case "mire":
        return round(TRICKS.mire.radius);
      case "judgement":
        return round(TRICKS.judgement.radius);
      case "siege":
        return round(TRICKS.siege.radius + TRICKS.siege.apart * 0.6);
      case "hail":
        return round(TRICKS.hail.spread + TRICKS.hail.radius);
      case "fissure":
        cracks(spot.x, spot.z, throne.stride).forEach(({ dirX, dirZ }, k) => {
          const line = this.cracks[k];
          line.visible = true;
          line.position.set(spot.x, 0.06, spot.z);
          line.rotation.y = Math.atan2(-dirZ, dirX);
          line.scale.set(TRICKS.fissure.length, 1, TRICKS.fissure.width * 2);
          line.material.color.setHex(color);
        });
        return;
      case "thorns":
        cage.visible = true;
        cage.position.set(hx, 0.06, hz);
        cage.rotation.y = back + Math.PI;
        cage.material.color.setHex(color);
    }
  }
}
