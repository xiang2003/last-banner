import * as THREE from "three";
import type { PixelArt } from "../content/icons";
import { asSign } from "./signLayer";
import { HOSTILE_FX } from "./teamColor";

export type { PixelArt } from "../content/icons";

/**
 * Overhead markers for elites and bosses, drawn as pixel art so they stay legible at the game's
 * low resolution (a 3D crown's spikes shrink to a pixel or two). Each art pixel is drawn
 * `PIXELS_PER_DOT` game pixels wide at the default internal resolution, so edges stay crisp.
 */

/** A gold crown with three ball-tipped points and a jewelled band, outlined in dark brown. */
export const BOSS_CROWN: PixelArt = {
  rows: [
    ".k......k......k.",
    "khk....khk....khk",
    "kgk....kgk....kgk",
    "kggk..kgggk..kggk",
    "kgggk.kgggk.kgggk",
    "kggggkkgggkkggggk",
    "kgggggggggggggggk",
    "khhhhhhhhhhhhhhhk",
    "kgggggggggggggggk",
    "kggrgggrrrgggrggk",
    "kgggggggrgggggggk",
    "kdddddddddddddddk",
    ".kkkkkkkkkkkkkkk.",
  ],
  palette: { k: 0x2a1600, g: 0xffc830, h: 0xfff3a8, d: 0xc8820e, r: HOSTILE_FX },
};

/** A crimson arrow pointing down at the elite, outlined in near-black. */
export const ELITE_ARROW: PixelArt = {
  rows: [
    "kkkkkkkkkkk",
    "kpppppppppk",
    ".krrrrrrrk.",
    "..krrrrrk..",
    "...krrrk...",
    "....krk....",
    ".....k.....",
  ],
  palette: { k: 0x1a0008, r: HOSTILE_FX, p: 0xff9ab0 },
};

/** Over a giant on its knees: the elites' arrow, in the player's blue and gold (it may be ridden). */
export const MOUNT_ARROW: PixelArt = {
  rows: [
    "kkkkkkkkkkkkk",
    "kwwwwwwwwwwwk",
    "kgggggggggggk",
    ".kbbbbbbbbbk.",
    "..kbbbbbbbk..",
    "...kbbbbbk...",
    "....kbbbk....",
    ".....kbk.....",
    "......k......",
  ],
  palette: { k: 0x08102c, w: 0xfff6c0, g: 0xffc830, b: 0x4a8cff },
};

/**
 * A four-point sparkle over a chest, in pale gold and white so it reads as treasure, not threat
 * (elites are crimson, bosses gold-crowned). It twinkles by swapping with `CHEST_STAR_SMALL`.
 */
export const CHEST_STAR: PixelArt = {
  rows: [
    ".....k.....",
    "....kwk....",
    "....kwk....",
    "...kywyk...",
    ".kkyywyykk.",
    "kwwwwwwwwwk",
    ".kkyywyykk.",
    "...kywyk...",
    "....kwk....",
    "....kwk....",
    ".....k.....",
  ],
  palette: { k: 0x2a1600, w: 0xfffbe0, y: 0xffd84a },
};

/** The sparkle's dim frame. */
export const CHEST_STAR_SMALL: PixelArt = {
  rows: ["...k...", "..kwk..", ".kywyk.", "kwwwwwk", ".kywyk.", "..kwk..", "...k..."],
  palette: CHEST_STAR.palette,
};

/** 將星: a gold five-pointed star, fatter than the chests' sparkle. Also its off-screen pointer. */
export const GENERAL_STAR: PixelArt = {
  rows: [
    ".......k.......",
    "......kyk......",
    "......kyk......",
    ".....kywyk.....",
    ".....kywyk.....",
    "kkkkkywwwykkkkk",
    "kyyyywwwwwyyyyk",
    ".kyywwwwwwwyyk.",
    "..kyywwwwwyyk..",
    "...kywwwwwyk...",
    "...kyywwwyyk...",
    "..kydyywyydyk..",
    "..kyddkkkddyk..",
    ".kydkk...kkdyk.",
    ".kkk.......kkk.",
  ],
  palette: { k: 0x3a1c00, y: 0xffc830, w: 0xfff6c0, d: 0xe08a10 },
};

/** 融合之核: an orb of two colours swirling into one another round a white star. */
export const FUSION_CORE: PixelArt = {
  rows: [
    ".....kkkkk.....",
    "...kkoooookk...",
    "..koooooooobk..",
    ".kooowwooobbbk.",
    ".koowwooobbbbk.",
    "kooowooowbbbbbk",
    "kooooooowobbbbk",
    "koooowwwwwbbbbk",
    "kooooowwwbbbbbk",
    "koooobbwbbbbbbk",
    ".koobbbbbbwbbk.",
    ".kobbbbbbwwbbk.",
    "..kbbbbbbbbbk..",
    "...kkbbbbbkk...",
    ".....kkkkk.....",
  ],
  palette: { k: 0x1c1030, o: 0xff8a34, b: 0x3fb4ff, w: 0xffffff },
};

/** A small chest, for the off-screen chest pointers. */
export const CHEST_ICON: PixelArt = {
  rows: [
    ".kkkkkkkkk.",
    "kbbbbbbbbbk",
    "kbbbbybbbbk",
    "kkkkkykkkkk",
    "kggggyggggk",
    "kgggggggggk",
    "kdddddddddk",
    "kkkkkkkkkkk",
  ],
  palette: { k: 0x2a1600, b: 0x9a5a28, y: 0xfff3a8, g: 0xffc84a, d: 0xc8820e },
};

/** Game pixels per art pixel, at the default 270-pixel-high view of 12 m. */
const PIXELS_PER_DOT = 2;
const METRES_PER_GAME_PIXEL = 12 / 270;

/** Width and height in metres that `art` is drawn at. */
export function artSize(art: PixelArt): { width: number; height: number } {
  const dot = PIXELS_PER_DOT * METRES_PER_GAME_PIXEL;
  return { width: art.rows[0].length * dot, height: art.rows.length * dot };
}

/** `art` painted at one canvas pixel per art pixel (scale it up with nearest filtering). */
export function drawPixelArt(art: PixelArt): HTMLCanvasElement {
  const w = art.rows[0].length;
  const h = art.rows.length;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(w, h);
  art.rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const color = art.palette[row[x]];
      if (color === undefined) continue;
      const o = (y * w + x) * 4;
      image.data[o] = (color >> 16) & 0xff;
      image.data[o + 1] = (color >> 8) & 0xff;
      image.data[o + 2] = color & 0xff;
      image.data[o + 3] = 255;
    }
  });
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function toTexture(art: PixelArt): THREE.Texture {
  const texture = new THREE.CanvasTexture(drawPixelArt(art));
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const materials = new Map<PixelArt, THREE.SpriteMaterial>();

/**
 * A camera-facing sprite of `art`, drawn over everything, at its true size in metres divided by
 * `parentScale` (the model it hangs on is scaled by that).
 */
export function markerSprite(art: PixelArt, parentScale: number): THREE.Sprite {
  let material = materials.get(art);
  if (!material) {
    material = new THREE.SpriteMaterial({ map: toTexture(art), depthTest: false, transparent: true });
    materials.set(art, material);
  }
  const sprite = asSign(new THREE.Sprite(material));
  const { width, height } = artSize(art);
  sprite.scale.set(width / parentScale, height / parentScale, 1);
  sprite.renderOrder = 30;
  return sprite;
}
