/**
 * A number short enough for a damage pop-up or a table cell: 950, 1.2K, 34K, 1.2M. Endless runs
 * push enemy HP (and so hits) past what fits otherwise. Uppercase, as the pixel font only has those.
 */
export function shortNumber(n: number): string {
  const v = Math.round(n);
  const abs = Math.abs(v);
  if (abs < 1000) return String(v);
  // Pick the unit by the rounded value, so 999,600 reads 1M and not 1000K.
  const [div, unit] = abs < 999_500 ? [1e3, "K"] : abs < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const scaled = v / div;
  // One decimal below 10 (1.2K), none above (34K): at most three digits either way.
  const text = Math.abs(scaled) < 10 ? scaled.toFixed(1).replace(/\.0$/, "") : String(Math.round(scaled));
  return `${text}${unit}`;
}
