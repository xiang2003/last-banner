import { ICICLES } from "../content/lands/frost/icon";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import { el } from "./dom";

/**
 * Icicles that grow along the upper edge of the HUD while the hero stands in a blizzard with no fire near
 * him, and melt as soon as one warms him. GameUi owns it.
 */
export class FrostHud {
  private readonly ice: HTMLDivElement;
  private cold = false;

  constructor(
    edge: HTMLElement,
    private readonly session: Session,
  ) {
    this.ice = el(edge, "div", "ui-icicles");
    this.ice.setAttribute("aria-hidden", "true");
    this.ice.style.backgroundImage = `url(${drawPixelArt(ICICLES).toDataURL()})`;
  }

  update(): void {
    const { frost, state } = this.session;
    const cold = frost.cold && (state === "playing" || state === "levelup");
    if (cold === this.cold) return;
    this.cold = cold;
    this.ice.classList.toggle("grown", cold);
  }
}
