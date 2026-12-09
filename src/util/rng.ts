/** A random source returning floats in [0, 1). Game logic takes one so tests can be deterministic. */
export type Rng = () => number;

/** Small, fast seeded PRNG (mulberry32). */
export function seededRng(seed: number): Rng {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const defaultRng: Rng = Math.random;

/** Fisher–Yates shuffle of a copy of `items`. */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A random order of `items` in which an item of weight w comes before one of weight 1 more often,
 * as if drawn one by one without replacement with chances in proportion to the weights
 * (Efraimidis–Spirakis: sort by u^(1/w)). Taking the first k gives a weighted draft of k. Every
 * weight must be positive; all weights equal is a plain shuffle.
 */
export function weightedOrder<T>(items: readonly T[], weight: (item: T) => number, rng: Rng): T[] {
  const keyed = items.map((item) => ({ item, key: rng() ** (1 / weight(item)) }));
  keyed.sort((a, b) => b.key - a.key);
  return keyed.map((k) => k.item);
}
