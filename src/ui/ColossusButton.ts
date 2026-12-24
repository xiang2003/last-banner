import { COLOSSI, COLOSSUS, colossusText } from "../content/colossi";
import type { Session } from "../game/Session";
import { el } from "./dom";
import { synergyIcon } from "./SynergyPanel";

/**
 * 萬軍化身 on the HUD: a dial whose rim is its gauge, with the emblem of the army it would become. The rim
 * fills as 軍勢 grows, the dial glows when the army may be called together, and counts down while it
 * stands. What it does in words is its tooltip.
 */
export class ColossusButton {
  readonly root: HTMLButtonElement;
  private readonly label: HTMLSpanElement;
  private readonly count: HTMLSpanElement;
  private icon: HTMLImageElement;
  private readonly was: Record<string, unknown> = {};

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
  ) {
    this.root = el(parent, "button", "ui-dial ui-colossus");
    this.icon = this.root.appendChild(synergyIcon("kingdom", "ui-dial-icon"));
    this.count = el(this.root, "span", "ui-dial-count");
    el(this.root, "span", "ui-dial-key key", "F").dataset.pad = "X";
    this.label = el(this.root, "span", "ui-dial-label");
    this.root.addEventListener("click", () => session.colossus.call());
    // As with the formation button: a focused button would answer to Space as well.
    this.root.tabIndex = -1;
    this.root.addEventListener("mousedown", (e) => e.preventDefault());
  }

  update(): void {
    const { colossus, state } = this.session;
    const shown = colossus.possible && (state === "playing" || state === "levelup");
    if (this.changed("shown", shown)) this.root.style.display = shown ? "" : "none";
    if (!shown) return;
    const { stands, ready, gauge } = colossus;
    // Its time begins once it has risen.
    const left = colossus.phase === "rising" ? COLOSSUS.seconds : colossus.left;
    const whose = stands ? colossus.faction : colossus.next;
    const share = stands ? Math.max(0, left / COLOSSUS.seconds) : gauge;
    // Whole percents: the page is only touched when there is something to see.
    const fill = Math.floor(share * 100);
    if (this.changed("fill", fill)) this.root.style.setProperty("--fill", `${fill}%`);
    if (this.changed("ready", ready)) this.root.classList.toggle("ready", ready);
    if (this.changed("stands", stands)) this.root.classList.toggle("stands", stands);
    const count = stands ? String(Math.max(0, Math.ceil(left))) : "";
    if (this.changed("count", count)) this.count.textContent = count;
    const label = stands || ready ? "化身" : `${fill}%`;
    if (this.changed("label", label)) this.label.textContent = label;
    if (!this.changed("whose", whose)) return;
    const icon = synergyIcon(whose, "ui-dial-icon");
    this.icon.replaceWith(icon);
    this.icon = icon;
    this.root.setAttribute("aria-label", `萬軍化身：${COLOSSI[whose].name}`);
    this.root.title = `軍勢滿時，全軍合為一體 ${COLOSSUS.seconds} 秒，士兵在裡面不會受傷。\n${colossusText(whose)}`;
  }

  private changed(what: string, value: unknown): boolean {
    if (this.was[what] === value) return false;
    this.was[what] = value;
    return true;
  }
}
