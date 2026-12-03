// URL parameters tune debug options in the browser; elsewhere (tests, tools) the defaults apply.
const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);

function numberParam(name: string, fallback: number, min: number, max: number): number {
  const raw = params.get(name);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export const CONFIG = {
  /** Internal render height in game pixels; the width follows the window's aspect ratio. */
  pixelHeight: numberParam("px", 270, 135, 540),
  /** World metres visible from the top to the bottom of the screen. */
  viewHeightMeters: 12,
  cameraPitchDeg: 55,
  cameraDistance: 40,
  cameraFollowRate: 8,

  /** Debug: enemies spawned at once at the start of a run (`?enemies=N`), on top of the director's. */
  stressEnemies: numberParam("enemies", 0, 0, 3000),
  enemyCapacity: 3000,
  enemyRadius: 0.42,
  enemySpeedMin: 1.4,
  enemySpeedMax: 2.4,
  /** Just beyond the screen's corners at the default zoom, so enemies walk in from off-screen. */
  spawnRadiusMin: 13.5,
  spawnRadiusMax: 17,
  despawnRadius: 30,

  /** Baked animation sample rate; pixel art reads better on stepped frames. */
  vatFps: 15,

  /** Where scripts/sync-units.mjs puts the models the game uses (public/units). */
  unitsBasePath: "/units/",

  /** Debug performance overlay (`?hud=1`, or press H). */
  showHud: params.get("hud") === "1",
} as const;
