import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TOWER } from "../content/tower";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Legion, STAR_RING, StarRing, TIDE, Tide } from "../game/tower/laws";
import type { Tower } from "../game/tower/Tower";

/** Seconds the tower takes to rise, and from how far below. */
const RISE = 2.5;
const DEPTH = 8;
/** Who walks behind the tower is seen through it: this far behind, and to either side (m). */
const BEHIND = 5;
const BESIDE = 1.9;

/** What lies around the arena. */
export const VOID = new THREE.Color(0x0a0c18);
const EDGE = new THREE.Color(0xffd36a);
const SLOW = new THREE.Color(0x7fc4ff);
const FAST = new THREE.Color(0xff9a4a);
const DOOR = new THREE.Color(0x6fb8ff);
const DOOR_BRIGHT = new THREE.Color(0xe6f6ff);

const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
const glow = (color: number | THREE.Color, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
const film = (color: number | THREE.Color, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false });

/** `geometry` in one colour, `y` metres up. */
function part(geometry: THREE.BufferGeometry, color: number, y: number, z = 0): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geometry.getAttribute("position").count;
  const colors = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) c.toArray(colors, k * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry.translate(0, y, z);
}

const STONE = 0xbfb6d2;
const SHADE = 0x8d84a6;
const GOLD = 0xe2b04a;
const ROOF = 0x5f49a8;

const drum = (top: number, bottom: number, height: number) =>
  new THREE.CylinderGeometry(top, bottom, height, 8);

/** Three storeys on a stepped base, gold between them, under a pointed roof. */
function towerGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    part(drum(1.5, 1.7, 0.2), SHADE, 0.1),
    part(drum(1.25, 1.4, 0.2), STONE, 0.3),
    part(drum(0.92, 1.05, 2.3), STONE, 1.55),
    part(drum(1.12, 0.98, 0.2), GOLD, 2.8),
    part(drum(0.66, 0.78, 1.6), STONE, 3.7),
    part(drum(0.84, 0.72, 0.18), GOLD, 4.59),
    part(drum(0.46, 0.56, 1.2), STONE, 5.28),
    part(drum(0.64, 0.52, 0.16), GOLD, 5.96),
    part(new THREE.ConeGeometry(0.62, 1.3, 8), ROOF, 6.69),
    // The frame of the door.
    part(new THREE.BoxGeometry(1.3, 0.2, 0.4), GOLD, 2.35, 1.02),
    part(new THREE.BoxGeometry(0.2, 1.9, 0.4).translate(-0.55, 0, 0), GOLD, 1.35, 1.02),
    part(new THREE.BoxGeometry(0.2, 1.9, 0.4).translate(0.55, 0, 0), GOLD, 1.35, 1.02),
  ])!;
}

/** The arena's floor: dark flagstones, a star in the middle and two gold circles. */
function floorTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#2b2944";
    g.fillRect(0, 0, size, size);
    const shades = ["#302e4c", "#262440", "#343152"];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = shades[(x * 7 + y * 13 + x * y) % 3];
        g.fillRect(x * 16 + (y % 2) * 8, y * 16, 15, 15);
      }
    const middle = size / 2;
    g.strokeStyle = "#7d6a3a";
    g.lineWidth = 2;
    for (const r of [size * 0.47, size * 0.2]) {
      g.beginPath();
      g.arc(middle, middle, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = "#5a5388";
    g.beginPath();
    for (let k = 0; k <= 8; k++) {
      const a = (k * 3 * Math.PI) / 4 - Math.PI / 2;
      const [x, y] = [middle + Math.cos(a) * size * 0.2, middle + Math.sin(a) * size * 0.2];
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Rings of light that run in or out with 潮汐. */
const WAVES = 4;
/** At most this many bosses stand on a floor (two, or one and its image). */
const BUBBLES = 2;

/**
 * 通天塔: the tower on the field, and while the hero is inside the arena with what its laws do to it.
 * Built when the tower first rises. Reads `Tower` only.
 */
export class TowerView {
  readonly group = new THREE.Group();
  private readonly gate = new THREE.Group();
  private readonly arena = new THREE.Group();
  private built = false;

  private readonly stone = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
  /** The doorway and the crystal on the roof are solid light. */
  private readonly door = new THREE.MeshBasicMaterial();
  private readonly halo = glow(0xffd36a, 0.6);
  private readonly rings: THREE.Mesh[] = [];

  /** The edge one can stand up to, and the ground given up beyond it. */
  private edge!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private lost!: THREE.Mesh;
  private arms!: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private waves!: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private eye!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rim!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private fog!: THREE.Group;
  private readonly bubbles: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];

  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(
    private readonly tower: Tower,
    private readonly swarm: EnemySwarm,
  ) {
    this.group.add(this.gate, this.arena);
    this.group.visible = false;
  }

  update(now: number, hx: number, hz: number): void {
    const { tower } = this;
    this.group.visible = tower.phase !== "none";
    if (!this.group.visible) return;
    if (!this.built) this.build();
    this.group.position.set(tower.x, 0, tower.z);
    this.arena.visible = tower.inside;
    this.gate.visible = !tower.inside;
    if (tower.inside) this.updateArena(now, hx - tower.x, hz - tower.z);
    else this.updateGate(now, hx - tower.x, hz - tower.z);
  }

  private updateGate(now: number, dx: number, dz: number): void {
    const t = Math.min(1, Math.max(0, (now - this.tower.risenAt) / RISE));
    this.gate.position.y = -DEPTH * (1 - t) ** 2;
    const hides = dz < -0.3 && dz > -BEHIND && Math.abs(dx) < BESIDE;
    this.stone.opacity += ((hides ? 0.35 : 1) - this.stone.opacity) * 0.15;
    this.stone.depthWrite = !hides;
    this.door.color.copy(DOOR).lerp(DOOR_BRIGHT, 0.5 + Math.sin(now * 3) * 0.5);
    this.rings.forEach((ring, k) => {
      ring.rotation.y = now * (k ? -0.5 : 0.7);
      ring.position.y = 3.6 + k * 1.7 + Math.sin(now * 1.3 + k * 2) * 0.2;
    });
  }

  private updateArena(now: number, dx: number, dz: number): void {
    const { tower, edge } = this;
    edge.scale.setScalar(tower.radius);
    // 時砂: the edge shows whether time is lent or taken back.
    edge.material.color.copy(tower.pace < 1 ? SLOW : tower.pace > 1 ? FAST : EDGE);
    this.lost.scale.setScalar(tower.radius);
    this.lost.visible = tower.radius < TOWER.radius - 0.05;

    this.arms.count = this.waves.count = 0;
    this.eye.visible = this.rim.visible = false;
    for (const b of this.bubbles) b.visible = false;
    for (const law of tower.laws) {
      if (law instanceof StarRing) this.drawArms(law, now);
      else if (law instanceof Tide) this.drawTide(law, now);
      else if (law instanceof Legion) this.drawShields(law, now);
    }
    this.fog.visible = this.swarm.veil > 0;
    this.fog.position.set(dx, 0.05, dz);
    this.fog.scale.set(this.swarm.veil || 1, 1, this.swarm.veil || 1);
  }

  /** 星環: each arm in two pieces, before and after its gap. */
  private drawArms(law: StarRing, now: number): void {
    const { arms } = this;
    const live = now >= law.liveAt;
    arms.material.opacity = live ? 0.75 + Math.sin(now * 12) * 0.1 : 0.22;
    let n = 0;
    law.gaps.forEach((gap, k) => {
      const a = law.angle + (k / law.gaps.length) * Math.PI * 2;
      this.q.setFromAxisAngle(this.up, -a);
      for (const [from, to] of [
        [0, gap - STAR_RING.gap],
        [gap + STAR_RING.gap, TOWER.radius],
      ]) {
        const length = Math.max(0.01, to - from);
        const r = from + length / 2;
        this.p.set(Math.cos(a) * r, 0.07, Math.sin(a) * r);
        arms.setMatrixAt(n++, this.m.compose(this.p, this.q, this.s.set(length, 1, STAR_RING.width * 2)));
      }
    });
    arms.count = n;
    arms.instanceMatrix.needsUpdate = true;
  }

  private drawTide(law: Tide, now: number): void {
    const { waves } = this;
    const pull = law.coming < 0;
    const danger = pull ? this.eye : this.rim;
    danger.visible = true;
    danger.material.opacity = law.flow === 0 ? 0.12 + Math.abs(Math.sin(now * 8)) * 0.25 : 0.42;
    this.eye.rotation.y = now * 2.5;
    if (law.flow === 0) return;
    this.q.identity();
    for (let k = 0; k < WAVES; k++) {
      const t = (k / WAVES + now * 0.22) % 1;
      const r = TOWER.radius * (pull ? 1 - t : t) + 0.01;
      waves.setMatrixAt(k, this.m.compose(this.p.set(0, 0.05, 0), this.q, this.s.set(r, 1, r)));
    }
    waves.count = WAVES;
    waves.instanceMatrix.needsUpdate = true;
  }

  /** 軍魂: a faceted bubble round each boss, thinner as it wears off. */
  private drawShields(law: Legion, now: number): void {
    const { swarm, tower } = this;
    law.shields.forEach((shield, k) => {
      const bubble = this.bubbles[k];
      const i = swarm.indexOf(shield.uid);
      if (!bubble || shield.hp <= 0 || i < 0 || !swarm.isAlive(i) || swarm.hidden(i)) return;
      bubble.visible = true;
      bubble.position.set(swarm.x[i] - tower.x, 1.1, swarm.z[i] - tower.z);
      bubble.rotation.y = now * 0.6;
      bubble.scale.setScalar(1.1 + swarm.kinds[swarm.kind[i]].radius * 0.6);
      bubble.material.opacity = 0.12 + 0.36 * (shield.hp / shield.max);
    });
  }

  private build(): void {
    this.built = true;
    const { gate, arena } = this;
    gate.add(new THREE.Mesh(towerGeometry(), this.stone));
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.85), this.door);
    door.position.set(0, 1.33, 1.2);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), this.door);
    crystal.position.y = 7.6;
    // The light the door throws on the ground marks where to walk in.
    const mat = new THREE.Mesh(flat(new THREE.RingGeometry(1.35, 1.5, 24)), this.halo);
    mat.position.set(0, 0.06, 0);
    mat.scale.setScalar(1.35);
    gate.add(door, crystal, mat);
    for (const r of [1.35, 1]) {
      const ring = new THREE.Mesh(flat(new THREE.RingGeometry(r, r + 0.1, 6)), this.halo);
      this.rings.push(ring);
      gate.add(ring);
    }

    const add = <M extends THREE.Material>(
      geometry: THREE.BufferGeometry,
      material: M,
      y: number,
      order = 0,
    ) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      mesh.renderOrder = order;
      arena.add(mesh);
      return mesh;
    };
    const { radius } = TOWER;
    add(flat(new THREE.CircleGeometry(70, 24)), new THREE.MeshBasicMaterial({ color: VOID }), -0.04);
    add(
      flat(new THREE.CircleGeometry(radius + 0.3, 56)),
      new THREE.MeshBasicMaterial({ map: floorTexture() }),
      0,
    );
    this.lost = add(flat(new THREE.RingGeometry(1, 2.4, 56)), film(VOID, 0.78), 0.02);
    this.edge = add(flat(new THREE.RingGeometry(0.985, 1.005, 64)), glow(EDGE, 0.8), 0.04);
    this.eye = add(flat(new THREE.RingGeometry(TIDE.eye * 0.2, TIDE.eye, 7)), glow(0x5ab8ff, 0.4), 0.05);
    this.rim = add(flat(new THREE.RingGeometry(radius - TIDE.rim, radius, 56)), glow(0x5ab8ff, 0.4), 0.05);

    this.arms = new THREE.InstancedMesh(flat(new THREE.PlaneGeometry(1, 1)), glow(0xffe08a, 0.8), 6);
    this.waves = new THREE.InstancedMesh(
      flat(new THREE.RingGeometry(0.985, 1, 48)),
      glow(0x7fd0ff, 0.5),
      WAVES,
    );
    for (const mesh of [this.arms, this.waves]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      arena.add(mesh);
    }
    for (let k = 0; k < BUBBLES; k++) {
      const material = glow(0xffb83a, 0.4);
      material.wireframe = true;
      this.bubbles.push(add(new THREE.IcosahedronGeometry(1, 0), material, 1));
    }

    this.fog = new THREE.Group();
    this.fog.add(
      new THREE.Mesh(flat(new THREE.RingGeometry(1, 9, 48)), film(0x8f9bb8, 0.6)),
      new THREE.Mesh(flat(new THREE.RingGeometry(0.9, 1, 48)), film(0x8f9bb8, 0.3)),
    );
    arena.add(this.fog);

    // Low posts round the edge.
    const post = mergeGeometries(
      [
        part(new THREE.CylinderGeometry(0.3, 0.42, 1, 6), SHADE, 0.5),
        part(new THREE.OctahedronGeometry(0.26).toNonIndexed(), GOLD, 1.25),
      ].map((g) => (g.index ? g.toNonIndexed() : g)),
    )!;
    const posts = new THREE.InstancedMesh(post, new THREE.MeshLambertMaterial({ vertexColors: true }), 16);
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2;
      const r = radius + 0.75;
      posts.setMatrixAt(k, this.m.makeTranslation(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    posts.frustumCulled = false;
    arena.add(posts);
  }
}
