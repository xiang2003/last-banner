import { affixText, affixWords, type Affix } from "../content/affixes";
import { affixArt, TURN_ICONS } from "../content/affixIcons";
import { mainColour } from "../content/menuIcons";
import { artImage } from "./art";
import { el } from "./dom";

/** 詞墜 as pictures and words, wherever a piece of equipment is described. */

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** A 質變 has a colour of its own, the one its skill takes on. */
export function wearTone(target: HTMLElement, a: Affix): void {
  if (a.kind === "turn") target.style.setProperty("--tone", hex(mainColour(TURN_ICONS[a.id])));
}

/** The picture of a line: what it does, and in the corner the skill or the soldier it is about. */
function affixFace(parent: HTMLElement, a: Affix): HTMLElement {
  const { art, sign } = affixArt(a);
  const face = el(parent, "span", "affix-face");
  face.dataset.kind = a.kind;
  wearTone(face, a);
  face.append(artImage(art, "affix-icon"));
  if (sign) face.append(artImage(sign, "affix-sign"));
  return face;
}

/** Puts a line into `row`: its picture, what it is about, and what it does. */
export function fillAffix(row: HTMLElement, a: Affix): void {
  row.classList.add("affix");
  row.dataset.kind = a.kind;
  wearTone(row, a);
  affixFace(row, a);
  const { about, text } = affixWords(a);
  const words = el(row, "span", "affix-words");
  if (about) el(words, "b", "", about);
  el(words, "span", "", text);
}

/** All the lines of a piece, to read. */
export function affixList(parent: HTMLElement, affixes: readonly Affix[] = []): void {
  const list = el(parent, "div", "affixes");
  for (const a of affixes) fillAffix(el(list, "div", ""), a);
}

/** The pictures alone; the words show on pointing at one. */
export function affixFaces(parent: HTMLElement, affixes: readonly Affix[] = []): void {
  const row = el(parent, "span", "affix-faces");
  for (const a of affixes) affixFace(row, a).title = affixText(a);
}
