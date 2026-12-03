/**
 * Bucketed uniform grid for neighbour queries on the ground plane. Rebuilt every frame: insert is
 * O(1) and the whole structure is three typed arrays, so it allocates nothing per frame.
 * Distinct cells can share a bucket; callers must still distance-check what they visit.
 */
export class SpatialHash {
  readonly head: Int32Array;
  readonly next: Int32Array;
  private readonly mask: number;

  constructor(
    readonly cellSize: number,
    capacity: number,
    tableBits = 12,
  ) {
    this.head = new Int32Array(1 << tableBits);
    this.next = new Int32Array(capacity);
    this.mask = (1 << tableBits) - 1;
    // Start empty: a zero-filled head would point every bucket at index 0, whose next is also 0.
    this.clear();
  }

  clear(): void {
    this.head.fill(-1);
  }

  cell(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  bucket(cx: number, cz: number): number {
    return (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & this.mask;
  }

  insert(index: number, x: number, z: number): void {
    const b = this.bucket(this.cell(x), this.cell(z));
    this.next[index] = this.head[b];
    this.head[b] = index;
  }
}
