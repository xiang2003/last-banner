import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { UnitSource } from "../assets/unitLoader";
import { KNIFE, LURE, SHORE } from "../content/ploys";
import { chestMeshes } from "../game/Chests";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Chain } from "../game/ploys/chain";
import { Feint } from "../game/ploys/feint";
import { Fort } from "../game/ploys/fort";
import { Gate } from "../game/ploys/gate";
import { Knife } from "../game/ploys/knife";
import { Lure } from "../game/ploys/lure";
import { Passage } from "../game/ploys/passage";
import { Shore } from "../game/ploys/shore";
import type { Ploys } from "../game/ploys/Ploys";
import { painted } from "./camp/solids";
import { lightMaterial } from "./groundLight";
import { HeroDouble } from "./HeroDouble";

const TAU = Math.PI * 2;
const POLE = 1.9;
/** How many of each there are at most. */
const FLAGS = 40;
const BIRDS = 12;
const LINKS = 16;
const FIRES = 18;
/** The wall's top (m), how long it takes to stand there (s), and how big it is built: its roof is in view. */
const WALL = 2.2;
const RISES = 0.5;
const BUILT = 0.88;

const STONE = 0x8c8478;
const LIGHTER = 0xa49a8a;
const WOOD = 0x7a3c28;
const TILES = 0x3e5a6c;

/** Width, height, depth; where its middle is; its colour. */
type Block = readonly [number, number, number, number, number, number, number];
/** A piece of city wall with its gate open, and a roof over whoever sits above it. */
const WALLS: readonly Block[] = [
  [2.6, WALL, 0.9, -2.2, WALL / 2, 0, STONE],
  [2.6, WALL, 0.9, 2.2, WALL / 2, 0, STONE],
  [1.8, 0.6, 0.9, 0, WALL - 0.3, 0, STONE],
  [1.8, 1.6, 0.1, 0, 0.8, -0.35, 0x0c0a12],
  [0.12, 1.5, 0.85, -0.96, 0.75, 0.8, WOOD],
  [0.12, 1.5, 0.85, 0.96, 0.75, 0.8, WOOD],
  ...[-3.25, -2.45, -1.65, 1.65, 2.45, 3.25].map((x): Block => [0.42, 0.34, 0.9, x, WALL + 0.17, 0, LIGHTER]),
  [0.14, 1.9, 0.14, -1.15, WALL + 0.95, -0.7, WOOD],
  [0.14, 1.9, 0.14, 1.15, WALL + 0.95, -0.7, WOOD],
  [3, 0.2, 1.2, 0, WALL + 1.95, -0.7, TILES],
  [2.1, 0.2, 0.8, 0, WALL + 2.13, -0.7, TILES],
  [0.34, 0.2, 1.2, -1.55, WALL + 2.07, -0.7, TILES],
  [0.34, 0.2, 1.2, 1.55, WALL + 2.07, -0.7, TILES],
];

/** A swallow-tailed flag, its left edge on the pole's top. */
function flagGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.85, -0.04);
  s.lineTo(0.6, -0.3);
  s.lineTo(0.85, -0.58);
  s.lineTo(0, -0.6);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

const wing = (side: number) => [0, 0, 0.16, 0, 0, -0.14, 0.46 * side, 0.3, 0];

/** Two wings, their tips up (turned over by a scale of −1: down). */
function birdGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  return g.setAttribute("position", new THREE.Float32BufferAttribute([...wing(1), ...wing(-1)], 3));
}

function many(geometry: THREE.BufferGeometry, material: THREE.Material, most: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/**
 * What stands on the field while the strategist plays: the flags of the straw men and of the shield wall,
 * the birds that give an ambush away, chests of which two breathe, the open gate with a man at his lute, and
 * the chain with its torch. Reads `Ploys` and the enemies only.
 */
export class PloyView {
  readonly group = new THREE.Group();
  private readonly poles = many(
    new THREE.CylinderGeometry(0.04, 0.04, POLE, 5).translate(0, POLE / 2, 0),
    new THREE.MeshLambertMaterial({ color: 0x5a3c24 }),
    FLAGS,
  );
  private readonly flags = many(
    flagGeometry(),
    new THREE.MeshLambertMaterial({ color: 0xe8d8a4, side: THREE.DoubleSide }),
    FLAGS,
  );
  private readonly birds = many(
    birdGeometry(),
    new THREE.MeshBasicMaterial({ color: 0xe4ebf2, side: THREE.DoubleSide }),
    BIRDS,
  );
  private readonly links = many(
    new THREE.BoxGeometry(1, 0.1, 0.1),
    new THREE.MeshLambertMaterial({ color: 0xaab4c0 }),
    LINKS,
  );
  private readonly fires = many(
    new THREE.ConeGeometry(0.24, 0.8, 5).translate(0, 0.4, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb040 }),
    FIRES,
  );
  private readonly torchlight = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2).translate(0, 0.04, 0),
    lightMaterial(0.35),
  );
  private readonly chests = chestMeshes(KNIFE.chests);
  /** A line round a place (a circle one metre wide, to be scaled). */
  private readonly line = new THREE.Mesh(
    new THREE.RingGeometry(0.985, 1.005, 72).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }),
  );
  private readonly fort = new THREE.Group();
  /** Whoever he is, nobody has seen his face. */
  private readonly lutist = new HeroDouble({ dress: (m) => void m.color.setHex(0x5a5078) });
  /** 0–1: how far the wall stands. */
  private stands = 0;
  private seen: Fort | null = null;
  private last = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(
    private readonly ploys: Ploys,
    private readonly swarm: EnemySwarm,
  ) {
    const wall = mergeGeometries(
      WALLS.map(([w, h, d, x, y, z, color]) =>
        painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color),
      ),
    );
    this.fort.add(new THREE.Mesh(wall, new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.fort.add(this.lutist.object);
    this.fort.scale.setScalar(BUILT);
    this.torchlight.material.color.setHex(0xff9040);
    const { poles, flags, birds, links, fires, torchlight, chests, fort } = this;
    this.group.add(poles, flags, birds, links, fires, torchlight, ...chests, this.line, fort);
    this.group.visible = false;
  }

  /** The figure at the lute looks like `source` (as far as one can see). */
  wear(source: UnitSource): void {
    this.lutist.wear(source);
    if (this.seen) this.sit(this.seen);
  }

  /** Nothing is left of the last run. */
  reset(): void {
    this.stands = 0;
    this.seen = null;
    this.group.visible = false;
  }

  /** `now`: the shared clock. */
  update(now: number, hx: number, hz: number): void {
    const { rule } = this.ploys;
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    this.group.visible = rule !== null || this.stands > 0;
    if (!this.group.visible) return;
    this.drawFlags(rule, now);
    this.drawBirds(rule, now);
    this.drawChests(rule instanceof Knife ? rule : null, now);
    this.drawBait(rule, now);
    this.drawChain(rule instanceof Chain ? rule : null, now);
    this.drawFort(rule instanceof Fort ? rule : null, dt, hx, hz);
  }

  private drawFlags(rule: Ploys["rule"], now: number): void {
    let n = 0;
    /**
     * `size`: of the cloth, and `high` its pole; `wide`: how much of it the wind has; `lean`: how far it goes
     * from side to side (rad).
     */
    const flag = (uid: number, k: number, size: number, high: number, wide: number, lean: number) => {
      const i = this.indexOf(uid);
      if (i < 0 || n >= FLAGS) return;
      const { x, z } = this.swarm;
      const roll = Math.sin(now * 7 + k * 2.1) * lean;
      const wave = Math.sin(now * (lean > 0 ? 13 : 3) + k * 1.9) * 0.45;
      const [fx, fz] = [x[i] + 0.3, z[i]];
      this.put(this.poles, n, fx, 0, fz, 0, size, high / POLE, size, roll);
      const top = [fx - Math.sin(roll) * high, Math.cos(roll) * high] as const;
      const cloth = size * wide * (1 - Math.abs(wave) * 0.2);
      this.put(this.flags, n++, top[0], top[1], fz, wave, cloth, size, 1, roll);
    };
    if (rule instanceof Feint || rule instanceof Passage)
      for (const [k, uid] of rule.men.entries()) flag(uid, k, 1, POLE, 1, 0);
    // Where they are in disorder the flags cannot keep still; the others hang down.
    if (rule instanceof Gate)
      for (const [k, { uid, a }] of rule.men.entries())
        if (rule.loose(a)) flag(uid, k, 1.6, 3.2, 1.1, 0.42);
        else flag(uid, k, 1.3, 2.7, 0.35, 0);
    this.show(this.poles, n);
    this.show(this.flags, n);
  }

  private drawBirds(rule: Ploys["rule"], now: number): void {
    let n = 0;
    const flap = (k: number) => Math.sin(now * 16 + k * 2.4);
    if (rule instanceof Feint && rule.birds.up)
      for (let k = 0; k < BIRDS; k++) {
        const t = rule.birds.since - k * 0.06;
        if (t < 0 || t > 3.4) continue;
        const a = k * 2.4;
        const out = 0.6 + t * (1.6 + (k % 3) * 0.5);
        const x = rule.birds.x + Math.cos(a) * out;
        const z = rule.birds.z + Math.sin(a) * out;
        const size = 1.25 * Math.min(1, (3.4 - t) / 0.6);
        this.put(
          this.birds,
          n++,
          x,
          0.3 + t * 2.2,
          z,
          Math.atan2(Math.cos(a), Math.sin(a)),
          size,
          size * flap(k),
          size,
        );
      }
    if (rule instanceof Fort)
      for (let k = 0; k < 8; k++) {
        if (rule.empty) {
          // They sit on the wall, and nothing startles them; now and then one hops.
          const x = rule.x + [-3.2, -2.8, -2, -1.45, 1.5, 2.1, 2.6, 3.3][k] * BUILT;
          const hop = Math.max(0, Math.sin(now * 5 + k * 1.7) - 0.93) * 3;
          const y = (WALL + 0.45) * BUILT + hop;
          this.put(this.birds, n++, x, y, rule.z + 0.1, k, 0.75, hop > 0 ? 1 : -0.7, 1.1);
          continue;
        }
        const a = now * 1.7 + (k / 8) * TAU;
        const wide = 2.4 + (k % 3) * 0.6;
        const x = rule.x + Math.cos(a) * wide;
        const z = rule.z + Math.sin(a) * wide;
        this.put(this.birds, n++, x, 4.2 + (k % 2) * 0.5, z, -a, 1.25, 1.25 * flap(k), 1.25);
      }
    this.show(this.birds, n);
  }

  /** What breathes is no chest. */
  private drawChests(rule: Knife | null, now: number): void {
    for (const [k, chest] of this.chests.entries()) {
      chest.visible = rule !== null;
      if (!rule) continue;
      const { x, z } = rule.chests[k];
      const breath = k === rule.truth ? 0 : Math.sin((now / KNIFE.breath) * TAU + k);
      chest.position.set(x, 0, z);
      chest.scale.set(1.6 - breath * 0.08, 1.6 + breath * 0.3, 1.6);
    }
  }

  /** The one chest that everybody is after, and the line on the ground that says how far to go for it. */
  private drawBait(rule: Ploys["rule"], now: number): void {
    const { line } = this;
    line.visible = rule instanceof Lure || rule instanceof Shore;
    const [chest] = this.chests;
    if (rule instanceof Lure) {
      const i = this.indexOf(rule.bearer);
      chest.visible = i >= 0;
      // On his back, and swung to and fro to be seen.
      if (i >= 0) chest.position.set(this.swarm.x[i], 1.75 + 0.12 * Math.sin(now * 6), this.swarm.z[i]);
      chest.scale.setScalar(1.25);
      line.position.set(rule.x, 0.03, rule.z);
      line.scale.setScalar(LURE.leash);
      line.material.color.setHex(0xffe08a);
    } else if (rule instanceof Shore) {
      chest.visible = true;
      chest.position.set(rule.x, 0, rule.z);
      chest.scale.setScalar(1.5 + (rule.spent ? 0.12 * Math.sin(now * 5) : 0));
      line.position.set(rule.x, 0.03, rule.z);
      line.scale.setScalar(SHORE.keep);
      line.material.color.setHex(rule.spent ? 0x9affb4 : 0xffa050);
      line.visible = !rule.spent;
    }
  }

  private drawChain(rule: Chain | null, now: number): void {
    let links = 0;
    let fires = 0;
    this.torchlight.visible = rule !== null;
    if (rule) {
      const { x, z } = this.swarm;
      const at = rule.men.map((uid) => this.indexOf(uid));
      for (let k = 0; k + 1 < at.length && links < LINKS; k++) {
        const [a, b] = [at[k], at[k + 1]];
        if (a < 0 || b < 0) continue;
        const [dx, dz] = [x[b] - x[a], z[b] - z[a]];
        const y = 0.85 + Math.sin(now * 6 + k) * 0.06;
        this.put(
          this.links,
          links++,
          x[a] + dx / 2,
          y,
          z[a] + dz / 2,
          -Math.atan2(dz, dx),
          Math.hypot(dx, dz),
          1,
          1,
        );
      }
      const flicker = (k: number) => 1 + Math.sin(now * 23 + k * 5) * 0.22;
      const torch = at[rule.bearer];
      this.torchlight.visible = torch >= 0;
      if (torch >= 0) {
        this.torchlight.position.set(x[torch], 0, z[torch]);
        this.torchlight.scale.setScalar(flicker(0));
        this.put(this.fires, fires++, x[torch] + 0.34, 1.35, z[torch], 0, 1, 1.15 * flicker(0), 1);
      }
      for (const [k, i] of at.entries()) {
        if (i < 0 || Math.abs(k - rule.bearer) > rule.lit || fires >= FIRES) continue;
        this.put(this.fires, fires++, x[i], 0.3, z[i] + 0.1, k, 1.7, 1.9 * flicker(k), 1.7);
      }
    }
    this.show(this.links, links);
    this.show(this.fires, fires);
  }

  private drawFort(rule: Fort | null, dt: number, hx: number, hz: number): void {
    if (rule && rule !== this.seen) {
      this.seen = rule;
      this.sit(rule);
    }
    this.stands = Math.min(1, Math.max(0, this.stands + (rule ? dt : -dt) / RISES));
    const { fort, seen, stands, lutist } = this;
    fort.visible = seen !== null && stands > 0;
    if (!seen || !fort.visible) return;
    fort.position.set(seen.x, -(WALL + 2.4) * (1 - stands) ** 2, seen.z);
    lutist.moveTo(0, 0.1, dt, { x: hx - seen.x, z: hz - seen.z });
  }

  private sit(rule: Fort): void {
    this.lutist.appear(0, 0.1, rule.front.x, rule.front.z);
    this.lutist.object.position.y = WALL;
  }

  /** Where `uid` is among the living (-1: nowhere). */
  private indexOf(uid: number): number {
    const i = uid < 0 ? -1 : this.swarm.indexOf(uid);
    return i >= 0 && this.swarm.isAlive(i) ? i : -1;
  }

  private put(
    mesh: THREE.InstancedMesh,
    k: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    sx: number,
    sy: number,
    sz: number,
    roll = 0,
  ): void {
    const { m, q, e, p, s } = this;
    m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, yaw, roll)), s.set(sx, sy, sz));
    mesh.setMatrixAt(k, m);
  }

  private show(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
