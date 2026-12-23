import * as THREE from "three";
import { MAZE } from "../content/rifts";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import { Maze } from "../game/rift/Maze";
import type { World } from "../game/rift/world";
import { GhostCrowd } from "./GhostCrowd";
import { groundRing } from "./groundLight";

const { wide: W, deep: D, cell: CELL } = MAZE;
/** The walls: how thick and high (m), what they are made of, and the light along their tops. */
const THICK = 0.34;
const HIGH = 0.72;
const BODY = 0x27338c;
const NEON = 0x7c9cff;
/** What each of the four ghosts is made of, and all of them when they are afraid (at its end they flicker). */
const COLORS = [0xff4a4a, 0xff9ad8, 0x58ecff, 0xffa63c].map((hex) => new THREE.Color(hex));
const AFRAID = new THREE.Color(0x4664ff);
const PALE = new THREE.Color(0xf0f4ff);
const FLICKERS = 1.4;
/** How bright the light at their feet is. */
const GLOW = 0.42;
/** At most so many lights: one in every cell and every gap. */
const DOTS = 3 * W * D;

function many(geometry: THREE.BufferGeometry, material: THREE.Material, most: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** 鬼影迷宮: walls edged with light, the lights to pick up, and the ghosts. */
export class MazeView {
  readonly group = new THREE.Group();
  private readonly walls = many(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: BODY }),
    3 * W * D,
  );
  private readonly edges = many(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: NEON }),
    3 * W * D,
  );
  private readonly dots = many(
    new THREE.OctahedronGeometry(0.15),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
    DOTS,
  );
  private readonly beacons = many(
    new THREE.IcosahedronGeometry(0.32, 1),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8 }),
    4,
  );
  private readonly crowd: GhostCrowd;
  private readonly rings = COLORS.map(() => groundRing(0.62, 0.74));
  private readonly m = new THREE.Matrix4();
  private built: Maze | null = null;

  constructor(
    swarm: EnemySwarm,
    private readonly hero: Hero,
  ) {
    this.crowd = new GhostCrowd(swarm, COLORS.length);
    this.group.add(this.walls, this.edges, this.dots, this.beacons, this.crowd.group, ...this.rings);
    this.group.visible = false;
  }

  update(world: World | null, now: number): void {
    const { group, hero } = this;
    if (!(world instanceof Maze)) {
      if (!group.visible) return;
      group.visible = false;
      this.built = null;
      hero.seat(0, 0, 0);
      return;
    }
    group.visible = true;
    if (this.built !== world) this.build(world);
    hero.seat(0, world.height(now), 0);
    this.light(world, now);
    this.haunt(world, now);
  }

  /** Every wall once: right of and below each cell, and round the outside. */
  private build(world: Maze): void {
    const { walls, edges, m } = this;
    this.built = world;
    let n = 0;
    const put = (x: number, z: number, along: boolean) => {
      const w = along ? CELL + THICK : THICK;
      const d = along ? THICK : CELL + THICK;
      walls.setMatrixAt(n, m.makeScale(w, HIGH, d).setPosition(x, HIGH / 2, z));
      edges.setMatrixAt(n, m.makeScale(w * 0.985, 0.05, d * 0.985).setPosition(x, HIGH + 0.02, z));
      n++;
    };
    for (let cell = 0; cell < W * D; cell++) {
      const { x, z } = world.middle(cell);
      if (!(world.open[cell] & 1)) put(x + CELL / 2, z, false);
      if (!(world.open[cell] & 2)) put(x, z + CELL / 2, true);
      if (cell % W === 0) put(x - CELL / 2, z, false);
      if (cell < W) put(x, z - CELL / 2, true);
    }
    for (const mesh of [walls, edges]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private light(world: Maze, now: number): void {
    const { dots, beacons, m } = this;
    let small = 0;
    let big = 0;
    for (const dot of world.dots) {
      if (dot.eaten) continue;
      const size = dot.big ? 1 + 0.18 * Math.sin(now * 6) : 1;
      m.makeScale(size, size, size).setPosition(dot.x, dot.big ? 0.6 : 0.42, dot.z);
      if (dot.big) beacons.setMatrixAt(big++, m);
      else dots.setMatrixAt(small++, m);
    }
    dots.count = small;
    beacons.count = big;
    dots.instanceMatrix.needsUpdate = beacons.instanceMatrix.needsUpdate = true;
  }

  private haunt(world: Maze, now: number): void {
    const { crowd, rings } = this;
    const { fear } = world;
    const flicker = fear < FLICKERS && Math.sin(now * 22) > 0;
    crowd.begin();
    world.ghosts.forEach((ghost, k) => {
      const there = world.there(ghost);
      rings[k].visible = there;
      if (!there) return;
      const afraid = flicker ? PALE : AFRAID;
      const color = fear > 0 ? afraid : COLORS[ghost.id];
      const y = 0.16 + 0.09 * Math.sin(now * 4 + k * 1.7);
      crowd.add(ghost.kind, ghost.x, y, ghost.z, ghost.yaw, 1.25, color, 0.86, k * 0.31);
      rings[k].position.set(ghost.x, 0.03, ghost.z);
      rings[k].material.color.copy(color).multiplyScalar(GLOW);
    });
    crowd.commit();
  }
}
