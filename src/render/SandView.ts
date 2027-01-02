import * as THREE from "three";
import { ENEMIES, ENEMY_IDS } from "../content/enemies";
import type { Shot } from "../content/rifts";
import { SAND } from "../content/sand";
import type { StageId } from "../content/stages";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { SandTable } from "../game/sand/SandTable";
import type { Army } from "../game/army/Army";
import { Flames } from "./camp/fires";
import { CANDLES, deskSet, landModels, paintDesk, paintSand } from "./sand/tableSet";

/** The whole table, and something of the desk beside it. */
export const SAND_SHOT: Shot = { pitch: 55, tall: 17.6, across: 15.5, lift: 0 };
/** On a small screen: as near as it takes to put a finger on a square while one plans. */
export const SAND_NEAR = { tall: 12.2, across: 10.6 };
/** Candles, in a tent at night. */
export const SAND_LIGHT = { sky: 0x1a0f0c, ambient: [0xffe4c4, 0x5a3a30], sun: 0xffd8a4 } as const;
/** Smaller than this a square is too small for a finger (px). */
const FINGER = 38;
const MIDDLE = { x: 0, z: 0 };

/** Everybody stands on a little plate, as figures do. */
const PLATES = 260;
const PLATE = { own: [0x8a6238, 0xc4ccd8, 0xffce50], hero: 0x4a86d8, foe: 0x3a2a34, strong: 0x9a2c2c };

/**
 * 沙盤推演: the table with its sand, the desk it stands on, and the plates under everybody's feet. Built when one
 * sits down at it for the first time. Reads the rules only.
 */
export class SandView {
  readonly group = new THREE.Group();
  private built = false;
  private sand!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private models!: THREE.Mesh;
  private flames!: Flames;
  private plates!: THREE.InstancedMesh;
  private land: StageId | null = null;
  private clock = 0;
  /** How near the camera has come (0: the whole table). */
  near = 0;
  /** What the camera looks at. */
  readonly eye = { x: 0, z: 0 };
  private readonly at = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  constructor(
    private readonly table: SandTable,
    private readonly swarm: EnemySwarm,
    private readonly army: Army,
    private readonly hero: { readonly position: Readonly<THREE.Vector3> },
  ) {
    this.group.visible = false;
  }

  /** Everything there is, once. */
  build(): void {
    if (this.built) return;
    this.built = true;
    const { group } = this;
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(72, 72).rotateX(-Math.PI / 2).translate(0, -0.9, 0),
      new THREE.MeshLambertMaterial({ map: paintDesk() }),
    );
    desk.material.map!.repeat.set(4.5, 4.5);
    this.sand = new THREE.Mesh(
      new THREE.PlaneGeometry(SAND.half * 2, SAND.half * 2).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial(),
    );
    this.models = new THREE.Mesh(new THREE.BufferGeometry(), solid);
    this.flames = new Flames(CANDLES);
    this.plates = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.47, 0.52, 0.1, 14).translate(0, 0.03, 0),
      new THREE.MeshLambertMaterial(),
      PLATES,
    );
    this.plates.frustumCulled = false;
    group.add(desk, this.sand, new THREE.Mesh(deskSet(), solid), this.models, this.flames.mesh, this.plates);
  }

  /** The sand of `land` is poured onto the table. */
  private pour(land: StageId): void {
    if (land === this.land) return;
    this.land = land;
    const { material } = this.sand;
    material.map?.dispose();
    material.map = paintSand(land);
    material.needsUpdate = true;
    this.models.geometry.dispose();
    this.models.geometry = landModels(land);
  }

  /** One sits down (again). */
  sit(width: number, height: number): void {
    this.near = this.small(width, height) ? 1 : 0;
    Object.assign(this.eye, this.beside(width, height));
  }

  /** So small that one has to come nearer to plan. */
  private small(width: number, height: number): boolean {
    const metres = Math.max(SAND_SHOT.tall, (SAND_SHOT.across * height) / width);
    return (height / metres) * SAND.cell < FINGER;
  }

  update(dt: number, plans: boolean, width: number, height: number): void {
    const { table, group, eye } = this;
    group.visible = table.on;
    if (!table.on) return;
    this.build();
    this.clock += dt;
    this.pour(table.land);
    this.flames.update(this.clock);
    const near = plans && this.small(width, height) ? 1 : 0;
    this.near += Math.sign(near - this.near) * Math.min(Math.abs(near - this.near), dt * 2.2);
    const to = plans ? this.beside(width, height) : MIDDLE;
    const rate = 1 - Math.exp(-dt * 6);
    eye.x += (to.x - eye.x) * rate;
    eye.z += (to.z - eye.z) * rate;
    this.stand();
  }

  /** Where to look while one plans: the market lies over the lower part of the picture, or over its right. */
  private beside(width: number, height: number): { x: number; z: number } {
    if (height > width) return { x: 0, z: 2.9 };
    return height < 500 ? { x: 4.3, z: -0.7 } : { x: 0, z: 0.7 };
  }

  /** A plate for everybody who stands on the sand. */
  private stand(): void {
    const { plates, swarm, army, hero, at, color } = this;
    let n = 0;
    const put = (x: number, z: number, size: number, hex: number) => {
      if (n >= PLATES) return;
      plates.setMatrixAt(n, at.makeScale(size, 1, size).setPosition(x, 0, z));
      plates.setColorAt(n++, color.setHex(hex));
    };
    put(hero.position.x, hero.position.z, 1.2, PLATE.hero);
    for (const s of army.list) if (!s.fallen) put(s.position.x, s.position.z, 1, PLATE.own[s.star - 1]);
    for (let i = 0; i < swarm.capacity; i++) {
      if (!swarm.isAlive(i)) continue;
      const def = ENEMIES[ENEMY_IDS[swarm.kind[i]]] as { radius: number; elite?: boolean; boss?: boolean };
      put(
        swarm.x[i],
        swarm.z[i],
        Math.max(0.7, def.radius * 2),
        def.elite || def.boss ? PLATE.strong : PLATE.foe,
      );
    }
    plates.count = n;
    plates.instanceMatrix.needsUpdate = true;
    plates.instanceColor!.needsUpdate = true;
  }
}
