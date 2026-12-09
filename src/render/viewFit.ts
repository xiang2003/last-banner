/**
 * How much of the world the screen shows, by its shape. A 16:9 window shows `baseHeight` metres
 * from top to bottom, and enemies spawn just beyond its corners. Any other shape sees out to the
 * same corner distance (so enemies still walk in from off-screen) but never less than `baseHeight`
 * from top to bottom: a portrait phone sees about 9 m across and 20 m up and down instead of a
 * 5 m sliver, and 16:9 or wider stays as it was.
 */
const REFERENCE_ASPECT = 16 / 9;

/** Screen metres from the top to the bottom of a window of `aspect` (width / height). */
export function viewHeightFor(aspect: number, baseHeight: number, pitchDeg: number): number {
  // The ground is foreshortened up and down: a screen metre is 1/sin(pitch) metres of ground.
  const stretch = 1 / Math.sin((pitchDeg * Math.PI) / 180);
  const corner = (baseHeight / 2) * Math.hypot(REFERENCE_ASPECT, stretch);
  return Math.max(baseHeight, (2 * corner) / Math.hypot(aspect, stretch));
}
