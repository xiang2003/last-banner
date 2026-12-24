import { stopArt } from "../content/marchIcons";
import { STOPS } from "../content/march";
import type { Stop } from "../game/march/Route";
import type { Session } from "../game/Session";
import { artImage } from "./art";
import { el } from "./dom";
import { hudIcon } from "./hudIcon";

/** 遠征 on the field: what this stop is, beside the countdown, and how far along the way it lies. */
export class MarchHud {
  private readonly way: HTMLDivElement;
  private icon: HTMLImageElement;
  private shown: Stop | null = null;

  /** `icon`: the countdown's own, which gives way to the mark of the stop. */
  constructor(
    countdown: HTMLElement,
    icon: HTMLImageElement,
    private readonly session: Session,
  ) {
    this.icon = icon;
    this.way = el(countdown.parentElement!, "div", "ui-way");
    countdown.after(this.way);
  }

  update(): void {
    const { march, rift } = this.session;
    const { at, route } = march;
    this.way.style.display = at && !rift.inside ? "" : "none";
    if (at === this.shown) return;
    this.shown = at;
    const fresh =
      at && at.kind !== "boss" ? artImage(stopArt(at), "ui-countdown-icon", STOPS[at.kind].name) : crown();
    this.icon.replaceWith(fresh);
    this.icon = fresh;
    if (!at) return;
    const last = Math.max(...route!.stops.map(({ layer }) => layer));
    this.way.title = at.layer < last ? `第 ${at.layer + 1} 站，共 ${last} 站` : STOPS.boss.name;
    this.way.replaceChildren();
    for (let k = 0; k <= last; k++) {
      const pip = el(this.way, "i", k < at.layer ? "done" : k === at.layer ? "on" : "");
      pip.classList.toggle("end", k === last);
    }
  }
}

const crown = (): HTMLImageElement => hudIcon("crown", "ui-countdown-icon", "首領");
