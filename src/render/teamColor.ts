import * as THREE from "three";

/**
 * Team colours. RTS Units paints a unit's team trim into its atlas as saturated blues (hue ≈ 225–240°,
 * e.g. #2030d0). Recolouring those texels to another hue, keeping saturation and lightness, gives
 * the same unit in another team's colours without touching the model.
 */

/** Hues (degrees) treated as team trim, and the saturation below which a texel is left alone. */
const TEAM_HUE_MIN = 205;
const TEAM_HUE_MAX = 260;
const TEAM_SATURATION_MIN = 0.45;

/**
 * The hostile colour for effects. Everything enemies do (telegraph edges, projectile halos) carries
 * it, like their crimson trim; the hero's and the army's effects never use it, so "is that mine or
 * theirs?" reads at a glance.
 */
export const HOSTILE_FX = 0xff1f4f;
/**
 * When it is drawn, among the see-through things: after all that the hero and the army throw about (Effects,
 * up to 7). Whatever goes on, the edge of a marked blow and what flies at the hero are there to be seen.
 */
export const HOSTILE_ORDER = 8;

export const TEAM_HUES = {
  /** The pack's own colour: the player's side. */
  kingdom: 232,
  /** Enemies: crimson, so a crowd reads as hostile at a glance. */
  hostile: 355,
} as const;

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

/**
 * Recolour one texel (0–255 channels). Returns null when the texel is not team trim.
 * Exported for tests.
 */
export function remapTeamTexel(
  r: number,
  g: number,
  b: number,
  hue: number,
): [number, number, number] | null {
  const [h, s, l] = rgbToHsl(r / 255, g / 255, b / 255);
  if (s < TEAM_SATURATION_MIN || h < TEAM_HUE_MIN || h > TEAM_HUE_MAX) return null;
  const [nr, ng, nb] = hslToRgb(hue, s, l);
  return [Math.round(nr * 255), Math.round(ng * 255), Math.round(nb * 255)];
}

/** A copy of `texture` with its team trim moved to `hue`. The source texture is left untouched. */
export function recolorTeam(texture: THREE.Texture, hue: number): THREE.Texture {
  const image = texture.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return texture;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const mapped = remapTeamTexel(d[i], d[i + 1], d[i + 2], hue);
    if (mapped) [d[i], d[i + 1], d[i + 2]] = mapped;
  }
  ctx.putImageData(pixels, 0, 0);

  const out = new THREE.CanvasTexture(canvas);
  out.flipY = texture.flipY;
  out.colorSpace = texture.colorSpace;
  out.wrapS = texture.wrapS;
  out.wrapT = texture.wrapT;
  out.channel = texture.channel;
  return out;
}
