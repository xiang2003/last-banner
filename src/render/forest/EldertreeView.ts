import * as THREE from "three";
import type { Eldertree, Eldertrees } from "../../game/forest/Eldertrees";
import { castMaterial } from "../castShadow";
import { drawArc, groundRing, lightMaterial, type GroundRing } from "../groundLight";
import { seeThrough } from "../seeThrough";
import { oldTree, RING_RADIUS, TREE_HEIGHT } from "./oldTree";

/** Trees are drawn within this distance of the hero (past the edge of the view, crowns and shadows included). */
const DRAW_RADIUS = 34;
const REFRESH = 3;
const MAX_TREES = 32;
/** Rings and crowns shown at once: only what is near the hero is ever walked round. */
const SHOWN = 4;
/** Tufts of leaves in the crown of a tree that is awake. */
const TUFTS = 14;
/** Seconds its leaves take to come, and to fall. */
const LEAFING = 0.7;
/** Its arms are seen through where they hide ground this near to the hero (m). */
const SIGHT = 3;

const FILLING = 0xffd070;
const AWAKE = 0x7cf08c;
const FOE = 0xa060ff;
const LEAF = new THREE.Color(0xa4d858);
const LEAF_GOLD = new THREE.Color(0xffe07a);
const LEAF_FOE = new THREE.Color(0xb080ff);

/** What a tree's bark is tinted with: as it is, spent, golden, and awake against the hero. */
const PLAIN = new THREE.Color(1, 1, 1);
const SPENT = new THREE.Color(0.5, 0.52, 0.58);
const GOLDEN = new THREE.Color(1.75, 1.35, 0.5);
const TURNED = new THREE.Color(0.85, 0.6, 1.3);

/** What is shown round one tree the run has touched. */
interface Halo {
  ring: GroundRing;
  /** How far the ring reaches when full, faintly. */
  track: GroundRing;
  /** Light under the crown: where soldiers heal. */
  pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

/** A handful of leaves about a metre across. */
function tuft(): THREE.BufferGeometry {
  const at: number[] = [];
  for (let k = 0; k < 15; k++) {
    const a = k * 2.399;
    const r = 0.95 * Math.sqrt((k + 0.5) / 15);
    const [x, y, z] = [Math.cos(a) * r, 0.35 * Math.sin(k * 1.9), Math.sin(a) * r];
    const t = k * 2.1;
    for (const turn of [0, 2.2, 4.1])
      at.push(x + Math.cos(t + turn) * 0.2, y + 0.08 * Math.sin(turn * 2), z + Math.sin(t + turn) * 0.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

/** Which way a tree at (x, z) is turned: each its own, so that they do not line up. */
const turnOf = (x: number, z: number) => (x * 12.9898 + z * 78.233) % (Math.PI * 2);

/**
 * The great old trees: bare and mossy as long as they sleep, with a ring of mushrooms round them that fills
 * with light as the hero walks it; in leaf while awake, grey while they rest. Reads `Eldertrees` only.
 */
export class EldertreeView {
  readonly group = new THREE.Group();
  private readonly trees: THREE.InstancedMesh | null = null;
  private readonly crowns: THREE.InstancedMesh;
  private readonly halos: Halo[] = [];
  /** Keys of the drawn trees, by slot. */
  private readonly drawn: number[] = [];
  private readonly golden: boolean[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private def: Eldertrees["def"] = null;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor(
    private readonly eldertrees: Eldertrees,
    models: Map<string, THREE.BufferGeometry> | null,
  ) {
    const tree = oldTree(models);
    if (tree) {
      const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      seeThrough(material, SIGHT);
      this.trees = new THREE.InstancedMesh(tree, material, MAX_TREES);
      this.trees.setColorAt(0, PLAIN);
      const shadows = new THREE.InstancedMesh(tree, castMaterial, MAX_TREES);
      shadows.instanceMatrix = this.trees.instanceMatrix;
      shadows.renderOrder = -1;
      this.trees.add(shadows);
      for (const mesh of [this.trees, shadows]) {
        mesh.frustumCulled = false;
        mesh.count = 0;
      }
      this.group.add(this.trees);
    }
    // Single leaves with air between them: whoever fights under the crown stays in sight.
    const leaves = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x2c3a10 });
    this.crowns = new THREE.InstancedMesh(tuft(), leaves, SHOWN * TUFTS);
    this.crowns.setColorAt(0, LEAF);
    this.crowns.frustumCulled = false;
    this.crowns.count = 0;
    this.group.add(this.crowns);
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    for (let k = 0; k < SHOWN; k++) {
      const halo = {
        ring: groundRing(0.93, 0.85),
        track: groundRing(0.96, 0.16),
        pool: new THREE.Mesh(disc, lightMaterial(0.1)),
      };
      halo.track.rotation.y = Math.PI;
      for (const mesh of [halo.ring, halo.track, halo.pool]) {
        mesh.visible = false;
        this.group.add(mesh);
      }
      this.halos.push(halo);
    }
  }

  update(hx: number, hz: number, now: number): void {
    const { def } = this.eldertrees;
    this.group.visible = def !== null;
    if (!def) return;
    if (def !== this.def || Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH) this.rebuild(hx, hz);
    let n = 0;
    let tufts = 0;
    for (const t of this.eldertrees.touched.values()) {
      if (n >= SHOWN) break;
      if (Math.hypot(t.x - hx, t.z - hz) > DRAW_RADIUS) continue;
      const awake = this.eldertrees.isAwake(t);
      const walked = Math.abs(t.turn) >= 0.02 || (t.near && t.asleepUntil <= this.eldertrees.t);
      if (!awake && !walked) continue;
      this.light(this.halos[n++], t, awake, now, def.seconds, def.crown);
      if (awake) tufts = this.leaf(t, tufts, now);
    }
    for (; n < SHOWN; n++) for (const mesh of Object.values(this.halos[n])) mesh.visible = false;
    this.crowns.count = tufts;
    this.crowns.instanceMatrix.needsUpdate = true;
    if (this.crowns.instanceColor) this.crowns.instanceColor.needsUpdate = true;
    this.tint();
  }

  /** The ring round `t`: from where the walk began to where the hero is, or the time it still has. */
  private light(halo: Halo, t: Eldertree, awake: boolean, now: number, seconds: number, crown: number): void {
    const { ring, track, pool } = halo;
    const ours = awake && !t.foe;
    ring.visible = true;
    track.visible = !ours;
    pool.visible = awake;
    ring.position.set(t.x, 0.05, t.z);
    track.position.set(t.x, 0.045, t.z);
    pool.position.set(t.x, 0.03, t.z);
    pool.scale.setScalar(crown);
    pool.material.color.setHex(t.foe ? FOE : AWAKE);
    pool.material.opacity = 0.09 + 0.03 * Math.sin(now * 2.4);
    track.scale.setScalar(RING_RADIUS + 0.12);
    track.material.color.setHex(t.foe ? FOE : FILLING);
    ring.material.color.setHex(ours ? AWAKE : FILLING);
    const back = !ours && t.turn < 0;
    const wide = RING_RADIUS + 0.2;
    ring.scale.set(wide, 1, back ? -wide : wide);
    if (ours) {
      ring.rotation.y = 0;
      drawArc(ring, (t.awakeUntil - this.eldertrees.t) / seconds);
      return;
    }
    const began = t.angle - t.turn * Math.PI * 2;
    ring.rotation.y = (back ? Math.PI / 2 : -Math.PI / 2) - began;
    drawArc(ring, Math.abs(t.turn));
  }

  /** The crown of `t`, which is awake: tufts of light that open, sway and close again. */
  private leaf(t: Eldertree, from: number, now: number): number {
    const left = t.awakeUntil - this.eldertrees.t;
    const { def } = this.eldertrees;
    const open = Math.min(1, left / LEAFING, Math.max(0, (def!.seconds - left) / LEAFING));
    const color = t.foe ? LEAF_FOE : t.golden ? LEAF_GOLD : LEAF;
    const turn = turnOf(t.x, t.z);
    for (let k = 0; k < TUFTS && from < SHOWN * TUFTS; k++, from++) {
      const a = turn + k * 2.4;
      const r = 0.6 + 2.2 * Math.sqrt(k / TUFTS);
      const y = TREE_HEIGHT * 0.86 - r * 0.42 + 0.12 * Math.sin(now * 1.7 + k);
      const s = Math.max(0.001, open) * (0.75 + 0.35 * Math.abs(Math.sin(k * 4.3)));
      this.m.makeScale(s, s, s).setPosition(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r);
      this.crowns.setMatrixAt(from, this.m);
      this.crowns.setColorAt(
        from,
        this.c.copy(color).multiplyScalar(0.75 + 0.25 * Math.sin(now * 2 + k * 1.9)),
      );
    }
    return from;
  }

  /** Bark by what each tree is up to: golden, resting, or turned against the hero. */
  private tint(): void {
    const { trees } = this;
    if (!trees) return;
    const { touched, t: at } = this.eldertrees;
    for (const [slot, key] of this.drawn.entries()) {
      const t = touched.get(key);
      const rests = t && t.awakeUntil <= at && t.asleepUntil > at;
      this.c.copy(t?.foe ? TURNED : rests ? SPENT : this.golden[slot] ? GOLDEN : PLAIN);
      trees.setColorAt(slot, this.c);
    }
    trees.instanceColor!.needsUpdate = true;
  }

  private rebuild(hx: number, hz: number): void {
    this.def = this.eldertrees.def;
    this.lastX = hx;
    this.lastZ = hz;
    this.drawn.length = 0;
    const { trees } = this;
    if (!trees) return;
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const at = new THREE.Vector3();
    const size = new THREE.Vector3(1, 1, 1);
    this.eldertrees.forEachTree(hx, hz, DRAW_RADIUS, (x, z, _state, key, golden) => {
      const slot = this.drawn.length;
      if (slot >= MAX_TREES) return;
      q.setFromAxisAngle(up, turnOf(x, z));
      trees.setMatrixAt(slot, this.m.compose(at.set(x, 0, z), q, size));
      this.golden[slot] = golden;
      this.drawn.push(key);
    });
    trees.count = this.drawn.length;
    (trees.children[0] as THREE.InstancedMesh).count = this.drawn.length;
    trees.instanceMatrix.needsUpdate = true;
  }
}
