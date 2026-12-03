const params = new URLSearchParams(location.search);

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

  heroSpeed: 5,
  heroRadius: 0.5,

  /** Start count for the swarm; `?enemies=N` overrides it, +/- change it live. */
  enemyCount: numberParam("enemies", 400, 0, 3000),
  enemyCapacity: 3000,
  enemyRadius: 0.42,
  enemySpeedMin: 1.4,
  enemySpeedMax: 2.4,
  spawnRadiusMin: 18,
  spawnRadiusMax: 30,
  despawnRadius: 38,

  /** Baked animation sample rate; pixel art reads better on stepped frames. */
  vatFps: 15,

  /** Where scripts/sync-units.mjs puts the models the game uses (public/units). */
  unitsBasePath: "/units/",

  showHud: params.get("hud") !== "0",
} as const;
