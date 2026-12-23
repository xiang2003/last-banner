import { LAWS } from "../content/tower";
import type { Session } from "../game/Session";
import type { PixelArt } from "../render/markers";
import { el } from "./dom";

/** The tower on the pointer toward it. */
export const TOWER_ICON: PixelArt = {
  rows: [
    "....aa....",
    "...abba...",
    "..abbbba..",
    "..gggggg..",
    "...scss...",
    "...scss...",
    "..gggggg..",
    "..sscsss..",
    "..sslsss..",
    "..sllsss..",
    ".sssllsss.",
    "kkkkkkkkkk",
  ],
  palette: {
    a: 0x8f78e0,
    b: 0x5f49a8,
    g: 0xe2b04a,
    s: 0xcfc6e0,
    c: 0xa89fc0,
    l: 0xbfe4ff,
    k: 0x6d6584,
  },
};

/** The title over the tower's own drafts, or null for any other. */
export function towerTitle(s: Session): string | null {
  if (s.draft === "blessing") return "塔之恩賜！選擇一項，持續到本局結束";
  if (s.draft !== "tower") return null;
  const { floor, inside } = s.tower;
  return inside ? `第 ${floor - 1} 層通過！上面是第 ${floor} 層` : `通天塔 第 ${floor} 層`;
}

/** What a tower card says line by line: the laws, and what is won. */
export function towerLines(card: HTMLElement, lines: { name: string; text: string }[]): void {
  for (const { name, text } of lines) {
    const row = el(card, "div", "ui-tower-line");
    el(row, "span", "ui-tower-line-name", name);
    el(row, "span", "", text);
  }
}

/**
 * 通天塔 on the HUD: the button that opens its panel, and while inside the floor, its laws and a bar
 * for the second boss. GameUi owns it and keeps the first boss's bar.
 */
export class TowerHud {
  private readonly enter: HTMLButtonElement;
  private readonly enterLabel: HTMLSpanElement;
  private readonly strip: HTMLDivElement;
  private readonly floor: HTMLSpanElement;
  private readonly laws: { root: HTMLElement; name: HTMLElement; status: HTMLElement }[] = [];
  private readonly bar: HTMLDivElement;
  private readonly barName: HTMLSpanElement;
  private readonly barStatus: HTMLSpanElement;
  private readonly barFill: HTMLDivElement;

  constructor(
    root: HTMLElement,
    bossBar: HTMLElement,
    private readonly session: Session,
  ) {
    this.bar = el(root, "div", "ui-bossbar boss second");
    const head = el(this.bar, "div", "ui-bossbar-head");
    this.barName = el(head, "span", "ui-bossbar-name");
    this.barStatus = el(head, "span", "ui-bossbar-status");
    this.barFill = el(el(this.bar, "div", "ui-bossbar-track"), "div", "ui-bossbar-fill");
    this.strip = el(root, "div", "ui-tower");
    this.floor = el(this.strip, "span", "ui-tower-floor");
    for (let k = 0; k < 3; k++) {
      const law = el(this.strip, "span", "ui-tower-law");
      this.laws.push({ root: law, name: el(law, "b", ""), status: el(law, "span", "ui-tower-status") });
    }
    bossBar.after(this.bar, this.strip);

    this.enter = el(root, "button", "ui-formation ui-tower-enter");
    this.enterLabel = el(this.enter, "span", "");
    el(this.enter, "span", "key", "　T");
    this.enter.addEventListener("click", () => {
      if (session.state === "playing") session.tower.ask();
    });
    // As with the formation button: a focused button would answer to Space as well.
    this.enter.tabIndex = -1;
    this.enter.addEventListener("mousedown", (e) => e.preventDefault());
  }

  update(): void {
    const { tower, state } = this.session;
    this.enter.style.display = tower.phase === "gate" && state === "playing" ? "" : "none";
    write(this.enterLabel, `登塔・第 ${tower.floor} 層${tower.seals > 0 ? `・塔印 ${tower.seals}` : ""}`);

    this.strip.style.display = tower.inside ? "" : "none";
    const second = tower.inside ? this.session.bossBars()[1] : undefined;
    this.bar.style.display = second ? "block" : "none";
    if (second) {
      write(this.barName, second.name);
      write(this.barStatus, second.status);
      this.barFill.style.width = `${Math.max(0, second.hp / second.maxHp) * 100}%`;
      this.bar.classList.toggle("warded", second.invulnerable);
    }
    if (!tower.inside) return;
    const resting = tower.phase === "rest";
    write(this.floor, resting ? `第 ${tower.cleared} 層通過` : `通天塔 第 ${tower.floor} 層`);
    this.laws.forEach(({ root, name, status }, k) => {
      const law = tower.laws[k];
      root.style.display = law ? "" : "none";
      if (!law) return;
      write(name, LAWS[law.id].name);
      write(status, law.status);
    });
  }
}

/** Touch the page only when the text has changed. */
function write(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
