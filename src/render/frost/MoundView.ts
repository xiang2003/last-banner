import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ENEMY_INDEX } from "../../content/enemies";
import { DIG } from "../../content/lands/frost/ways";
import { comingUp, digging } from "../../game/enemies/frost/dwarfMiner";
import type { EnemySwarm } from "../../game/EnemySwarm";

/** Mounds drawn at most: those who dig, and those on their way up. */
const MOST = 16;
const MINER = ENEMY_INDEX.dwarfMiner;
/** Half the width and half the length of the heap, and its height (m). */
const WIDE = 0.6;
const LONG = 0.84;
const HIGH = 0.52;
/** It is thrown up in so long (s), and grows by so much before he breaks out of it. */
const RISES = 0.25;
const HEAVES = 0.45;
/** Clods lying on it; one in three is bare earth, so that the heap shows on snow. */
const CLODS = 8;

const WHITE = new THREE.Color(0xf4f9ff);
const BLUE = new THREE.Color(0x6d8fc0);
const EARTH = new THREE.Color(0x54402f);
const IRON = new THREE.Color(0x39424f);
const WOOD = new THREE.Color(0x8a6238);

const iron = (c: THREE.Color): THREE.Color => c.copy(IRON);
const wood = (c: THREE.Color): THREE.Color => c.copy(WOOD);

/** The part in one colour a face, without what a plain surface has no use for. */
function painted(
  g: THREE.BufferGeometry,
  at: (color: THREE.Color, y: number) => THREE.Color,
): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const { position } = flat.attributes;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let v = 0; v < position.count; v += 3) {
    const y = (position.getY(v) + position.getY(v + 1) + position.getY(v + 2)) / 3;
    at(color, y);
    for (let k = v; k < v + 3; k++) color.toArray(colors, k * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.deleteAttribute("uv");
  return flat;
}

/** Snow thrown up in clods, white on top and blue at its foot; the head of his pick looks out like a fin. */
function heap(): THREE.BufferGeometry {
  const dome = new THREE.SphereGeometry(1, 11, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const { position } = dome.attributes;
  for (let v = 0; v < position.count; v++) {
    const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)];
    const lump = 1 + 0.14 * Math.sin(6 * x + 1) * Math.sin(5 * z + 2);
    // Steep before him (−z), drawn out behind.
    position.setXYZ(v, x * lump * WIDE, y * lump * HIGH, z * lump * LONG + (1 - y) * z * z * 0.18);
  }
  const parts = [painted(dome, (c, y) => c.copy(BLUE).lerp(WHITE, Math.min(1, y / (HIGH * 0.7))))];
  for (let k = 0; k < CLODS; k++) {
    const a = k * 2.399963;
    const d = 0.45 + 0.5 * ((k * 0.618) % 1);
    const clod = new THREE.IcosahedronGeometry(0.11 + 0.035 * (k % 3), 0);
    clod.rotateY(k).translate(Math.cos(a) * d * WIDE, Math.sqrt(1 - d * d) * HIGH, Math.sin(a) * d * LONG);
    parts.push(painted(clod, (c) => (k % 3 === 0 ? c.copy(EARTH) : c.copy(WHITE).lerp(BLUE, 0.3))));
  }
  for (const way of [-1, 1])
    parts.push(
      painted(
        new THREE.ConeGeometry(0.065, 0.42, 5)
          .rotateX((way * Math.PI) / 2)
          .rotateX(way * 0.28)
          .translate(0, HIGH + 0.2, way * 0.2 - 0.06),
        iron,
      ),
    );
  parts.push(
    painted(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 5).translate(0, HIGH + 0.04, -0.06), wood),
  );
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("mound: could not merge the heap");
  merged.computeVertexNormals();
  return merged;
}

/**
 * 矮人礦工 under the snow: a heap runs over whoever digs, so that nobody is gone without a sign, and swells
 * before he breaks out of it. Reads the swarm only.
 */
export class MoundView {
  readonly mesh = new THREE.InstancedMesh(
    heap(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    MOST,
  );
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly size = new THREE.Vector3();

  constructor(private readonly swarm: EnemySwarm) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(now: number): void {
    const { swarm: s, mesh } = this;
    let n = 0;
    for (let i = 0; i < s.count && n < MOST; i++) {
      // (Who is inside a snowball is gone too, but does not dig.)
      if (s.away[i] === 0 || s.kind[i] !== MINER || !digging(s.phase[i])) continue;
      const heaves = comingUp(s.phase[i]);
      const age = Math.max(0, (heaves ? DIG.warn : DIG.longest) - s.timer[i]);
      const up = heaves ? 1 : Math.min(1, age / RISES);
      const swell = heaves ? 1 + HEAVES * Math.min(1, age / DIG.warn) : 1;
      // It jolts along as he digs, and shakes where it stays.
      const beat = now * (heaves ? 34 : 15) + s.uid[i] * 1.7;
      const shake = heaves ? 0.035 : 0;
      this.at.set(s.x[i] + shake * Math.sin(beat * 1.3), -0.04, s.z[i] + shake * Math.cos(beat));
      this.turn.setFromEuler(this.euler.set(0.07 * Math.sin(beat), s.yaw[i], 0.05 * Math.cos(beat * 0.8)));
      this.size.set(swell, Math.max(0.05, up) * swell * (1 + 0.08 * Math.sin(beat)), swell);
      mesh.setMatrixAt(n++, this.matrix.compose(this.at, this.turn, this.size));
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
