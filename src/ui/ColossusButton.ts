import type { FactionId } from "../content/army";
import { COLOSSI, COLOSSUS } from "../content/colossi";
import type { Session } from "../game/Session";
import { el } from "./dom";

/** What the giant of a faction does, in words (the button's tooltip and the synergy's tip). */
export function colossusText(id: FactionId): string {
  const { name, move, text } = COLOSSI[id];
  return `化身・${name}：每第三擊「${move}」，${text}`;
}

/**
 * 萬軍化身 on the HUD: a button that is its own gauge. It fills from below as 軍勢 grows, glows when the
 * army may be called together (it says whose giant that will be), and counts down while it stands.
 */
export class ColossusButton {
  private readonly root: HTMLButtonElement;
  private readonly label: HTMLSpanElement;
  private readonly key: HTMLSpanElement;
  private readonly was: Record<string, unknown> = {};

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
  ) {
    this.root = el(parent, "button", "ui-colossus");
    this.label = el(this.root, "span", "");
    this.key = el(this.root, "span", "key", "（F）");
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
    if (this.changed("key", ready)) this.key.style.display = ready ? "" : "none";
    const { name } = COLOSSI[whose];
    const text = stands
      ? `${name}　${Math.max(0, Math.ceil(left))} 秒`
      : ready
        ? `化身・${name}`
        : `軍勢 ${fill}%`;
    if (this.changed("text", text)) this.label.textContent = text;
    if (this.changed("whose", whose))
      this.root.title = `軍勢滿時，全軍合為一體 ${COLOSSUS.seconds} 秒，士兵在裡面不會受傷。\n${colossusText(whose)}`;
  }

  private changed(what: string, value: unknown): boolean {
    if (this.was[what] === value) return false;
    this.was[what] = value;
    return true;
  }
}
