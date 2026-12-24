import {
  FORGE,
  FORGE_TOP,
  GEAR_IDS,
  GEAR_SLOTS,
  QUALITIES,
  SLOT_NAMES,
  gearDef,
  gearText,
  pieceCost,
  salvageOf,
  type GearId,
  type GearSlot,
} from "../../content/gear";
import { TURNS, type Affix } from "../../content/affixes";
import { TURN_ICONS } from "../../content/affixIcons";
import { GEAR_ICONS, MATERIAL_ICONS, SLOT_ICONS } from "../../content/gearIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { pieceOf, storedPieces, type GearPiece } from "../../meta/forge";
import { affixList, fillAffix } from "../affixUi";
import { artImage, pips, portrait } from "../art";
import { button, el } from "../dom";
import { gearName } from "../gearUi";
import { dues, finished, heading, need, price } from "./parts";
import type { Shop } from "./shop";
import type { Exhibit, Shelf } from "./Showcase";

/** 重鑄: the line of a piece that lies on the anvil, and once he is paid the others he offers for it. */
export interface Bench {
  no: number;
  line: number;
  others: readonly Affix[] | null;
}

/** What the craftsman's shelves need on top of the shop's. */
export interface Smithy extends Shop {
  /** Has a piece made, and shows it. */
  make: (id: GearId) => void;
  /** The number of the piece that has just been made. */
  fresh: number;
  bench: Bench | null;
  /** Put a line on the anvil (null: take it off). */
  lay: (bench: Bench | null) => void;
  /** Pay for other lines in place of the one on the anvil. */
  reforge: () => void;
  /** That is the one to keep. */
  settle: (affix: Affix) => void;
}

const order = (p: GearPiece) => GEAR_IDS.indexOf(p.id);
const pieceTile = (no: number) => `piece:${no}`;
export { pieceTile as pieceTileId };

/** 工匠: what is worn, what he makes, and the pieces that lie ready. */
export function smithyShelves(smithy: Smithy): Shelf[] {
  const { forge } = smithy.progress.data;
  const stored = storedPieces(forge);
  // The best first; of the same quality, slot by slot.
  const bag = stored.toSorted((a, b) => b.quality - a.quality || order(a) - order(b) || a.no - b.no);
  const recipes = GEAR_IDS.toSorted((a, b) => gearDef(a).level - gearDef(b).level);
  return [
    { title: "穿戴中", look: "gear-worn", exhibits: GEAR_SLOTS.map((slot) => slotExhibit(smithy, slot)) },
    {
      title: `工匠 Lv ${forge.level}`,
      exhibits: [craftsman(smithy), ...recipes.map((id) => recipe(smithy, id))],
    },
    ...(bag.length > 0
      ? [
          {
            title: "倉庫",
            count: `${bag.length} / ${FORGE.room}`,
            exhibits: bag.map((piece, k) => {
              // Taken apart, it leaves the eye on the one beside it.
              const beside = bag[k + 1] ?? bag[k - 1];
              return pieceExhibit(smithy, piece, beside ? pieceTile(beside.no) : "craftsman");
            }),
          },
        ]
      : []),
  ];
}

function slotExhibit(smithy: Smithy, slot: GearSlot): Exhibit {
  const { forge } = smithy.progress.data;
  const piece = pieceOf(forge, forge.worn[slot]);
  if (piece) return { ...pieceExhibit(smithy, piece), id: slot };
  const name = SLOT_NAMES[slot];
  const picture = (face: HTMLElement) => face.append(artImage(SLOT_ICONS[slot], "camp-icon"));
  return {
    id: slot,
    name: `${name}：空著`,
    picture,
    describe: (panel) => {
      heading(panel, name, "空著", picture);
      const ready = storedPieces(forge).some((p) => gearDef(p.id).slot === slot);
      el(panel, "div", "camp-text", ready ? "從倉庫挑一件穿上。" : "請工匠打一件，或到通天塔裡找。");
    },
  };
}

function pieceExhibit(smithy: Smithy, piece: GearPiece, beside = ""): Exhibit {
  const { progress, buy } = smithy;
  const { forge } = progress.data;
  const { no, id, quality } = piece;
  const { slot } = gearDef(id);
  const picture = (face: HTMLElement) => face.append(artImage(GEAR_ICONS[id], "camp-icon"));
  const worn = pieceOf(forge, forge.worn[slot]);
  const turn = piece.affixes.find((a) => a.kind === "turn");
  return {
    id: pieceTile(no),
    name: gearName(piece),
    look: no === smithy.fresh ? "fresh" : "",
    quality,
    picture: (face) => {
      picture(face);
      if (turn) face.append(artImage(TURN_ICONS[turn.id], "camp-corner", TURNS[turn.id].name));
    },
    describe: (panel) => {
      const words = heading(panel, gearDef(id).name, `${QUALITIES[quality]}・${SLOT_NAMES[slot]}`, picture);
      // Beside the name: below the lines nobody would see it on a small screen.
      const wear = (look: string, text: string, done: () => void) =>
        button(words.parentElement!, `menu-button gear-wear${look}`, text, done);
      if (worn === piece) wear("", "卸下", () => buy(() => progress.takeOffGear(slot), pieceTile(no)));
      else wear(" primary", "穿上", () => buy(() => progress.wearGear(no), slot));
      el(panel, "div", "camp-text", gearText(piece));
      pieceLines(panel, smithy, piece);
      if (worn === piece) return;
      if (worn) {
        const old = el(panel, "div", "gear-instead");
        el(old, "span", "gear-name", `換下 ${gearName(worn)}`).dataset.quality = String(worn.quality);
        el(old, "span", "", gearText(worn));
        affixList(old, worn.affixes);
      }
      salvageButton(panel, smithy, piece, beside);
    },
  };
}

/** The lines of a piece. A tap lays one on the anvil; paid for, it can be changed for one of two others. */
function pieceLines(panel: HTMLElement, smithy: Smithy, { no, quality, affixes }: GearPiece): void {
  const { bench, lay, reforge, settle, progress } = smithy;
  const list = el(panel, "div", "affixes");
  const choosing = bench?.no === no && bench.others !== null;
  for (const [line, affix] of affixes.entries()) {
    const laid = bench?.no === no && bench.line === line;
    if (laid && bench.others) {
      const choice = el(list, "div", "affix-choice");
      el(choice, "div", "affix-choice-title", "留下哪一條？");
      for (const [k, option] of [affix, ...bench.others].entries()) {
        const b = button(choice, "affix-line", "", () => settle(option));
        fillAffix(b, option);
        if (k === 0) el(b, "span", "affix-tag", "原本");
      }
      continue;
    }
    const b = button(list, laid ? "affix-line on" : "affix-line", "", () =>
      lay(laid ? null : { no, line, others: null }),
    );
    fillAffix(b, affix);
    b.append(artImage(MENU_ICONS.anvil, "affix-anvil", "重鑄"));
    b.title = "重鑄這一條";
    b.disabled = choosing;
    if (laid) price(list, "重鑄", dues(FORGE.reforge[quality], progress), reforge);
  }
}

/** Takes a piece apart. A good one only when asked twice. */
function salvageButton(
  panel: HTMLElement,
  { progress, buy }: Smithy,
  piece: GearPiece,
  beside: string,
): void {
  const { iron, core } = salvageOf(piece);
  let sure = piece.quality < 2;
  const b = button(panel, "menu-button small gear-salvage", "", () => {
    if (sure) return buy(() => progress.salvageGear(piece.no), beside);
    sure = true;
    word.textContent = "真的分解？";
  });
  const word = el(b, "span", "", "分解");
  b.append(artImage(MATERIAL_ICONS.iron, "chip-icon", "天鐵"));
  el(b, "span", "", `+${iron}`);
  if (core === 0) return;
  b.append(artImage(MATERIAL_ICONS.core, "chip-icon", "塔心"));
  el(b, "span", "", `+${core}`);
}

/** The craftsman himself: what he would learn next, and what he asks for it. */
function craftsman({ progress, portraits, buy }: Smithy): Exhibit {
  const { level } = progress.data.forge;
  const cost = progress.forgeCost;
  const picture = (face: HTMLElement) => {
    portrait(face, portraits, { kind: "soldier", id: "engineer" });
  };
  return {
    id: "craftsman",
    name: "工匠",
    faction: "dwarf",
    look: cost && progress.affords(cost) ? "ready" : "",
    picture: (face) => {
      picture(face);
      pips(face, level, FORGE_TOP);
    },
    describe: (panel) => {
      panel.dataset.faction = "dwarf";
      pips(heading(panel, "工匠", `Lv ${level} / ${FORGE_TOP}`, picture), level, FORGE_TOP);
      el(panel, "div", "camp-text", "用天鐵打造裝備。天鐵與塔心來自通天塔和懸賞，戰場的首領也有一點天鐵。");
      el(panel, "div", "camp-text", "品質越高，隨機詞墜越多。點一條詞墜，就能請他重鑄。");
      odds(panel, "現在", level);
      if (!cost) return finished(panel, "已滿級");
      odds(panel, "下一級", level + 1);
      const lesson = GEAR_IDS.filter((id) => gearDef(id).level === level + 1);
      if (lesson.length > 0)
        el(panel, "div", "camp-text", `學會打 ${lesson.map((id) => gearDef(id).name).join("、")}`);
      price(panel, "升級", dues(cost, progress), () => buy(() => progress.raiseForge()));
    },
  };
}

function recipe(smithy: Smithy, id: GearId): Exhibit {
  const { progress, make } = smithy;
  const { forge } = progress.data;
  const { name, slot, level, values, text } = gearDef(id);
  const cost = pieceCost(id);
  const closed = level > forge.level;
  const full = storedPieces(forge).length >= FORGE.room;
  const picture = (face: HTMLElement) => face.append(artImage(GEAR_ICONS[id], "camp-icon"));
  return {
    id,
    name,
    look: closed ? "locked" : !full && progress.affords(cost) ? "ready" : "",
    picture: (face) => {
      picture(face);
      if (closed) face.append(artImage(MENU_ICONS.lock, "camp-corner", "還不會"));
    },
    describe: (panel) => {
      heading(panel, name, SLOT_NAMES[slot], picture);
      // From the worst to the best he can do.
      const able = FORGE.odds[Math.max(forge.level, level) - 1];
      const reach = values.filter((_, q) => able[q] > 0);
      el(panel, "div", "camp-text", text([...new Set([reach[0], reach.at(-1)!])].join("～")));
      if (closed) return need(panel, `工匠升到 Lv ${level} 才會打`);
      odds(panel, "", forge.level);
      if (full) return need(panel, "倉庫滿了，先分解幾件");
      price(panel, "打造", dues(cost, progress), () => make(id));
    },
  };
}

/** How likely each quality is when he works at `level`. */
function odds(panel: HTMLElement, label: string, level: number): void {
  const row = el(panel, "div", "gear-odds");
  if (label) el(row, "span", "gear-odds-label", label);
  FORGE.odds[level - 1].forEach((chance, q) => {
    if (chance > 0) el(row, "span", "gear-name", `${QUALITIES[q]} ${chance}%`).dataset.quality = String(q);
  });
}
