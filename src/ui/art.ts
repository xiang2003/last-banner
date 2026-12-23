import type { PixelArt } from "../content/icons";
import { MENU_ICONS } from "../content/menuIcons";
import { drawPixelArt } from "../render/markers";
import type { PortraitSource, Sitter } from "../render/Portraits";
import { el } from "./dom";

const urls = new WeakMap<PixelArt, string>();

/** A drawing as an image URL, made once. */
function urlOf(art: PixelArt): string {
  let url = urls.get(art);
  if (!url) urls.set(art, (url = drawPixelArt(art).toDataURL()));
  return url;
}

/** A drawing of the game as an image, crisp at any size; the words it stands for go into `alt`. */
export function artImage(art: PixelArt, className: string, alt = ""): HTMLImageElement {
  const img = document.createElement("img");
  img.className = className;
  img.src = urlOf(art);
  img.alt = alt;
  img.draggable = false;
  return img;
}

/** A unit's likeness: a figure in the dark until its model is in. */
export function portrait(
  parent: HTMLElement,
  from: PortraitSource,
  sitter: Sitter,
  className = "portrait",
): HTMLImageElement {
  const img = el(parent, "img", className);
  img.alt = "";
  img.draggable = false;
  img.src = urlOf(MENU_ICONS.figure);
  from.paint(img, sitter);
  return img;
}

/** `n` of `of` steps done, as small marks. */
export function pips(parent: HTMLElement, n: number, of: number, className = "pips"): HTMLDivElement {
  const row = el(parent, "div", className);
  for (let k = 0; k < of; k++) el(row, "span", k < n ? "pip on" : "pip");
  return row;
}

/** An icon with a short word or number beside it; `title` tells what it is on pointing at it. */
export function chip(
  parent: HTMLElement,
  art: PixelArt,
  text: string,
  title = "",
  className = "",
): HTMLSpanElement {
  const c = el(parent, "span", className ? `chip ${className}` : "chip");
  c.append(artImage(art, "chip-icon", title));
  el(c, "span", "", text);
  if (title) c.title = title;
  return c;
}
