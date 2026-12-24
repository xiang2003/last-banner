import { isMet, type Bounty, type BountyArt } from "../content/bounties";
import type { Cost } from "../content/gear";
import { MATERIAL_ICONS } from "../content/gearIcons";
import { MENU_ICONS } from "../content/menuIcons";
import type { RunReport, Session } from "../game/Session";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { el } from "./dom";

/** 懸賞, wherever its posters are shown: on the board, in the pause menu and at the end of a run. */

/** Whom or what a bounty is about. */
export function likeness(face: HTMLElement, art: BountyArt, portraits: PortraitSource): void {
  if ("kind" in art) portrait(face, portraits, art);
  else face.append(artImage(art, "bounty-art"));
}

/** What it pays: materials first, they are harder to come by. */
export function payChips(parent: HTMLElement, { merit, iron, core }: Cost): void {
  if (core > 0) chip(parent, MATERIAL_ICONS.core, String(core), "塔心");
  if (iron > 0) chip(parent, MATERIAL_ICONS.iron, String(iron), "天鐵");
  if (merit > 0) chip(parent, MENU_ICONS.medal, String(merit), "戰功");
}

/** One poster: as many stars as it is hard, whom or what it is about, what to do and what that pays. */
export function poster(parent: HTMLElement, bounty: Bounty, portraits: PortraitSource): HTMLElement {
  const { tier, name, text, art, pay } = bounty;
  const paper = el(parent, "div", `bounty tier-${tier}`);
  likeness(el(paper, "span", "bounty-face"), art, portraits);
  const words = el(paper, "div", "bounty-words");
  el(words, "div", "bounty-stars", "★".repeat(tier + 1));
  el(words, "div", "bounty-name", name);
  el(words, "div", "bounty-text", text);
  payChips(el(words, "div", "bounty-pay"), pay);
  return paper;
}

/** The posters fulfilled in the run that just ended, stamped. */
export function stamped(parent: HTMLElement, bounties: readonly Bounty[], portraits: PortraitSource): void {
  if (bounties.length === 0) return;
  const row = el(parent, "div", "ui-bounties");
  for (const { name, text, art, pay } of bounties) {
    const paper = el(row, "div", "bounty met");
    paper.title = text;
    likeness(el(paper, "span", "bounty-face"), art, portraits);
    const words = el(paper, "div", "bounty-words");
    el(words, "div", "bounty-name", name);
    payChips(el(words, "div", "bounty-pay"), { ...pay, merit: 0 });
    el(paper, "span", "bounty-stamp", "達成");
  }
}

/** Notices the moment a poster is fulfilled while a run goes on. */
export class BountyWatch {
  private open: readonly Bounty[] = [];
  private nextAt = 0;

  constructor(
    private readonly session: Session,
    private readonly tell: (bounty: Bounty, run: RunReport) => void,
  ) {}

  /** A run begins that can fulfil these. */
  begin(wanted: readonly Bounty[]): void {
    this.open = wanted;
    this.nextAt = 0;
  }

  update(): void {
    const { session } = this;
    if (this.open.length === 0 || session.state !== "playing" || session.time < this.nextAt) return;
    this.nextAt = session.time + 0.5;
    const run = session.report();
    const met = this.open.filter((bounty) => isMet(bounty, run));
    if (met.length === 0) return;
    this.open = this.open.filter((bounty) => !met.includes(bounty));
    for (const bounty of met) this.tell(bounty, run);
  }
}
