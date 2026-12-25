import type { EnemySwarm } from "../EnemySwarm";

const MOST = 5;
/** Whom one volley remembers having cut. */
const MOST_CUT = 256;

/**
 * The blade that flies on from the end of a figure (./dancer.ts): one crescent, or several fanned out.
 * Whoever it comes past is cut once, however many of them do.
 */
export class Crescents {
  count = 0;
  readonly x = new Float32Array(MOST);
  readonly z = new Float32Array(MOST);
  private readonly dx = new Float32Array(MOST);
  private readonly dz = new Float32Array(MOST);
  /** Metres it still has to go. */
  private readonly left = new Float32Array(MOST);
  private half = 0;
  private readonly cut = new Uint32Array(MOST_CUT);
  private cuts = 0;
  private readonly found = new Int32Array(MOST_CUT);
  private hits = 0;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly strike: (i: number) => void,
  ) {}

  clear(): void {
    this.count = this.cuts = 0;
  }

  /** `n` of them set out from (x, z), `spread` (radians) from one to the next around `way`, `half` to each side. */
  launch(x: number, z: number, way: number, half: number, range: number, n: number, spread: number): void {
    this.count = Math.min(MOST, n);
    this.cuts = 0;
    this.half = half;
    for (let k = 0; k < this.count; k++) {
      const a = way + (k - (this.count - 1) / 2) * spread;
      this.x[k] = x;
      this.z[k] = z;
      this.dx[k] = Math.cos(a);
      this.dz[k] = Math.sin(a);
      this.left[k] = range;
    }
  }

  update(dt: number, speed: number): void {
    for (let k = this.count - 1; k >= 0; k--) {
      const go = Math.min(this.left[k], speed * dt);
      this.x[k] += this.dx[k] * go;
      this.z[k] += this.dz[k] * go;
      this.left[k] -= go;
      this.hits = 0;
      this.swarm.forEachAliveInRadius(this.x[k], this.z[k], this.half, this.find);
      // (Struck only now: what a blow sets off may search the crowd itself.)
      for (let h = 0; h < this.hits; h++) if (this.swarm.isAlive(this.found[h])) this.strike(this.found[h]);
      if (this.left[k] <= 0) this.drop(k);
    }
  }

  private readonly find = (i: number): void => {
    const uid = this.swarm.uid[i];
    if (this.cuts >= MOST_CUT || this.hits >= MOST_CUT) return;
    for (let k = 0; k < this.cuts; k++) if (this.cut[k] === uid) return;
    this.cut[this.cuts++] = uid;
    this.found[this.hits++] = i;
  };

  private drop(k: number): void {
    const last = --this.count;
    this.x[k] = this.x[last];
    this.z[k] = this.z[last];
    this.dx[k] = this.dx[last];
    this.dz[k] = this.dz[last];
    this.left[k] = this.left[last];
  }
}
