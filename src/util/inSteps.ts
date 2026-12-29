/** The rules never take a longer step than this (s): farther than that, things would pass through each other. */
const LONGEST = 0.05;

/** Do `step` for `dt` seconds altogether, in as few equal steps as that takes (at least one, if only of 0). */
export function inSteps(dt: number, step: (dt: number) => void): void {
  const n = Math.max(1, Math.ceil(dt / LONGEST - 1e-9));
  for (let k = 0; k < n; k++) step(dt / n);
}
