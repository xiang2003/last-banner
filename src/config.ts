// URL parameters tune debug options in the browser; elsewhere (tests, tools) the defaults apply.
const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);

function numberParam(name: string, fallback: number, min: number, max: number): number {
  const raw = params.get(name);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export const CONFIG = {
  /**
   * Internal render height in game pixels for a 16:9 window; other shapes keep the same pixels per
   * metre (see render/viewFit.ts).
   */
  pixelHeight: numberParam("px", 270, 135, 540),
  /** Screen metres visible from the top to the bottom of a 16:9 window (other shapes: viewFit.ts). */
  viewHeightMeters: 12,
  cameraPitchDeg: 55,
  cameraDistance: 40,
  cameraFollowRate: 8,

  /** Debug: enemies spawned at once at the start of a run (`?enemies=N`), on top of the director's. */
  stressEnemies: numberParam("enemies", 0, 0, 3000),
  enemyCapacity: 3000,
  /** Just beyond the screen's corners at the default zoom, so enemies walk in from off-screen. */
  spawnRadiusMin: 13.5,
  spawnRadiusMax: 17,
  despawnRadius: 30,

  /** Baked animation sample rate; pixel art reads better on stepped frames. */
  vatFps: 15,

  /**
   * Pixel effects: the most drawing time (≈ ms per frame) live effects may cost together
   * (`?fx=0` turns them off). See src/render/fxLibrary.ts for each effect's cost.
   */
  fxBudget: numberParam("fx", 3, 0, 20),

  /**
   * Where scripts/sync-units.mjs puts the models the game uses (public/units). Follows Vite's
   * `base`, so the build also works under a sub-path such as GitHub Pages' /<repo>/.
   */
  unitsBasePath: `${import.meta.env.BASE_URL}units/`,
  /** Nature models built by scripts/build-scenery.mjs (committed, unlike the units). */
  sceneryUrl: `${import.meta.env.BASE_URL}scenery/nature.glb`,

  /** Debug: the balance sim's bot plays every run (`?bot=1`), for playtests and benchmarks. */
  bot: params.get("bot") === "1",

  /** Debug: the day the camp goes by (`?day=2027-02-06`), for its festivals. */
  day: params.get("day"),

  /** Debug performance overlay (`?hud=1`, or press H). */
  showHud: params.get("hud") === "1",
} as const;
