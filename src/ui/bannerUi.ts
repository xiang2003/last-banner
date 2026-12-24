import {
  blazonCode,
  DYE_IDS,
  DYES,
  EMBLEM_IDS,
  EMBLEMS,
  FIRST_BLAZON,
  PATTERN_IDS,
  PATTERNS,
  readBlazon,
  SHAPE_IDS,
  SHAPES,
  type Blazon,
  type Part,
} from "../content/heraldry";
import { CLOTH, clothDots, emblemDots, SIGN } from "../render/bannerCloth";
import { el } from "./dom";

/** Put `dots` (RGBA, `wide` of them in a row) into `face` as a picture. */
export function sketch(face: HTMLElement, dots: Uint8ClampedArray, wide: number): void {
  const canvas = el(face, "canvas", "sew-sketch");
  canvas.width = wide;
  canvas.height = dots.length / 4 / wide;
  const picture = new ImageData(canvas.width, canvas.height);
  picture.data.set(dots);
  canvas.getContext("2d")?.putImageData(picture, 0, 0);
}

export const css = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

/** A part by itself: a dye as a fold of cloth, an emblem on `on`'s, a shape or a pattern as the whole banner. */
export function drawPart(face: HTMLElement, part: Part, on: Blazon): void {
  const dye = DYE_IDS.find((id) => DYES[id] === part);
  const emblem = EMBLEM_IDS.find((id) => EMBLEMS[id] === part);
  const pattern = PATTERN_IDS.find((id) => PATTERNS[id] === part);
  const shape = SHAPE_IDS.find((id) => SHAPES[id] === part);
  face.dataset.part = dye ? "dye" : emblem ? "emblem" : "cloth";
  face.style.setProperty("--cloth", css(DYES[dye ?? on.field].color));
  if (emblem) sketch(face, emblemDots(emblem, on.mark, on.field), SIGN);
  else if (pattern) sketch(face, clothDots({ ...on, pattern, emblem: "none" }), CLOTH.width);
  else if (shape) sketch(face, clothDots({ ...on, shape }), CLOTH.width);
}

/** After a run: what it has earned for the banner-maker to sew with, on the colours of `banner`. */
export function newParts(
  parent: HTMLElement,
  parts: readonly Part[] = [],
  banner: string | null = null,
): void {
  if (parts.length === 0) return;
  const on = readBlazon(banner ?? blazonCode(FIRST_BLAZON)) ?? FIRST_BLAZON;
  const row = el(parent, "div", "sew-new");
  el(row, "span", "sew-new-title", "新旗樣");
  for (const part of parts) {
    const chip = el(row, "span", "sew-new-part");
    drawPart(el(chip, "span", "sew-new-face"), part, on);
    el(chip, "span", "", part.name);
  }
}
