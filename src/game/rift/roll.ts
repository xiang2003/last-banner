/** What rolls over a table: where it is and how fast (m, m/s). */
export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** A straight edge, solid from both sides. */
export interface Rail {
  readonly ax: number;
  readonly az: number;
  readonly bx: number;
  readonly bz: number;
}

/** Something round. */
export interface Round {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

/** How far along `rail` (0–1) is the place next to (x, z). */
export function along({ ax, az, bx, bz }: Rail, x: number, z: number): number {
  const [dx, dz] = [bx - ax, bz - az];
  return Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
}

/** How far (x, z) is from `rail`. */
export function gap(rail: Rail, x: number, z: number): number {
  const u = along(rail, x, z);
  return Math.hypot(x - rail.ax - (rail.bx - rail.ax) * u, z - rail.az - (rail.bz - rail.az) * u);
}

/**
 * Ball `b`, whose middle is not to be nearer than `reach` to (x, z), comes off there: it gives back `springs` of the
 * speed it came with, and at least `kick` (m/s). How hard it came (m/s); below 0: it does not touch it.
 */
export function off(b: Ball, x: number, z: number, reach: number, springs: number, kick = 0): number {
  const dx = b.x - x;
  const dz = b.z - z;
  const d = Math.hypot(dx, dz);
  if (d >= reach) return -1;
  // (Right on top of it: down the table.)
  const nx = d > 1e-6 ? dx / d : 0;
  const nz = d > 1e-6 ? dz / d : 1;
  b.x = x + nx * reach;
  b.z = z + nz * reach;
  const into = -(b.vx * nx + b.vz * nz);
  const out = Math.max(kick, into * springs);
  if (into <= 0 && kick === 0) return 0;
  b.vx += (into + out) * nx;
  b.vz += (into + out) * nz;
  return Math.max(0, into);
}

/** The same, off a rail. */
export function offRail(b: Ball, rail: Rail, r: number, springs: number, kick = 0): number {
  const u = along(rail, b.x, b.z);
  return off(b, rail.ax + (rail.bx - rail.ax) * u, rail.az + (rail.bz - rail.az) * u, r, springs, kick);
}

/** Never faster than `most` (m/s). */
export function bridle(b: Ball, most: number): void {
  const speed = Math.hypot(b.vx, b.vz);
  if (speed <= most) return;
  b.vx *= most / speed;
  b.vz *= most / speed;
}
