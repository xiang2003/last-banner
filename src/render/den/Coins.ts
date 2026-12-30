import * as THREE from "three";
import type { Prize } from "../../content/den";
import { clamp01, own } from "./kit";

/** What a win looks like as it comes: gold, 天鐵, or what glitters on its way into the chest. */
const LOOKS: Readonly<Record<Prize, readonly number[]>> = {
  merit: [0xffd23a, 0xf0b428, 0xffe27a],
  iron: [0x8fb4e8, 0x6e90c8, 0xb8d4f8],
  gear: [0xc07af0, 0x9a56d8, 0xf2c84a],
};
const MOST = 72;
const FLIES = 0.55;

interface Coin {
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** When it sets out, how long it flies and how high. */
  at: number;
  flies: number;
  high: number;
  /** When it goes again (Infinity: it stays), and where to. */
  leaves: number;
  away: THREE.Vector3 | null;
  spin: number;
}

/** Coins that fly onto a table, lie there in heaps, and are swept away again. One draw call. */
export class Coins {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
  private coins: Coin[] = [];
  private readonly o = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private now = 0;

  constructor(size = 0.13) {
    const coin = new THREE.CylinderGeometry(size, size, size * 0.42, 9);
    this.mesh = new THREE.InstancedMesh(coin, new THREE.MeshToonMaterial(), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.thick = size * 0.42;
    this.wide = size;
  }

  private readonly thick: number;
  private readonly wide: number;

  /** So many of them lie about or are on their way. */
  get count(): number {
    return this.coins.length;
  }

  clear(): void {
    this.coins = [];
    this.mesh.count = 0;
  }

  /** `n` more fly from `from` to a heap round `to`, the last of them `over` seconds after the first. */
  pour(prize: Prize, n: number, from: THREE.Vector3, to: THREE.Vector3, over: number, high = 0.9): void {
    const looks = LOOKS[prize];
    const first = this.coins.length;
    const heaps = Math.max(1, Math.ceil(n / 9));
    for (let k = 0; k < n && this.coins.length < MOST; k++) {
      const id = this.coins.length;
      const heap = k % heaps;
      const turn = heap * 2.4 + 0.5;
      const out = heap === 0 ? 0 : this.wide * (1.5 + Math.sqrt(heap) * 1.15);
      const lies = new THREE.Vector3(
        to.x + Math.cos(turn) * out + (own(id, 1) - 0.5) * this.wide * 0.5,
        to.y + this.thick * (Math.floor(k / heaps) + 0.5),
        to.z + Math.sin(turn) * out * 0.8 + (own(id, 2) - 0.5) * this.wide * 0.5,
      );
      this.coins.push({
        from: from.clone().add(new THREE.Vector3((own(id, 3) - 0.5) * 0.3, 0, (own(id, 4) - 0.5) * 0.3)),
        to: lies,
        at: this.now + (over * (k + own(id, 5))) / Math.max(1, n),
        flies: FLIES * (0.85 + own(id, 6) * 0.3),
        high: high * (0.7 + own(id, 7) * 0.6),
        leaves: Infinity,
        away: null,
        spin: 6 + own(id, 8) * 10,
      });
      this.mesh.setColorAt(id, this.color.setHex(looks[id % looks.length]));
    }
    if (this.coins.length > first && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = this.coins.length;
  }

  /** All of them fly on to `to`, within `over` seconds. */
  sweep(to: THREE.Vector3, over: number, wait = 0): void {
    this.coins.forEach((coin, k) => {
      if (coin.leaves < Infinity) return;
      coin.leaves = Math.max(this.now + wait, coin.at + coin.flies) + (over * k) / this.coins.length;
      coin.away = to;
    });
  }

  update(dt: number): void {
    this.now += dt;
    if (this.coins.length === 0) return;
    const { o, mesh, now } = this;
    let there = 0;
    this.coins.forEach((coin, k) => {
      const { from, to, at, flies, high, leaves, away, spin } = coin;
      const [a, b, since] = away && now > leaves ? [to, away, now - leaves] : [from, to, now - at];
      const u = clamp01(since / flies);
      o.position.lerpVectors(a, b, u);
      o.position.y += 4 * high * u * (1 - u);
      const flying = u > 0 && u < 1;
      o.rotation.set(flying ? spin * u * 1.7 : 0, k, flying ? spin * u : 0);
      const gone = since < 0 && a === from;
      const went = away !== null && now > leaves + flies;
      if (!went) there++;
      o.scale.setScalar(gone || went ? 1e-4 : 1);
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (there === 0) this.clear();
  }
}
