import { LAWS } from "../content/tower";
import type { BossBar, Session } from "../game/Session";
import { el } from "./dom";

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

/** So many come at once at most, besides the one whose bar GameUi keeps (a pair, and 雙影 on top of it). */
const OTHERS = 2;

/** The bar of one more boss in a ring. */
class OtherBar {
  readonly root: HTMLDivElement;
  private readonly name: HTMLSpanElement;
  private readonly status: HTMLSpanElement;
  private readonly fill: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = el(parent, "div", "ui-bossbar second");
    const head = el(this.root, "div", "ui-bossbar-head");
    this.name = el(head, "span", "ui-bossbar-name");
    this.status = el(head, "span", "ui-bossbar-status");
    this.fill = el(el(this.root, "div", "ui-bossbar-track"), "div", "ui-bossbar-fill");
  }

  show(of: BossBar | undefined): void {
    this.root.style.display = of ? "block" : "none";
    if (!of) return;
    write(this.name, of.name);
    write(this.status, of.status);
    this.fill.style.width = `${Math.max(0, of.hp / of.maxHp) * 100}%`;
    this.root.classList.toggle("boss", of.boss);
    this.root.classList.toggle("warded", of.invulnerable);
  }
}

/**
 * 通天塔 on the HUD: the button that opens its panel, and while inside the floor and its laws; and in any ring
 * the bars of whoever is there besides the first boss. GameUi owns it and keeps the first one's bar.
 */
export class TowerHud {
  private readonly enter: HTMLButtonElement;
  private readonly enterLabel: HTMLSpanElement;
  private readonly strip: HTMLDivElement;
  private readonly floor: HTMLSpanElement;
  private readonly laws: { root: HTMLElement; name: HTMLElement; status: HTMLElement }[] = [];
  private readonly bars: OtherBar[] = [];

  constructor(
    root: HTMLElement,
    bossBar: HTMLElement,
    private readonly session: Session,
  ) {
    for (let k = 0; k < OTHERS; k++) this.bars.push(new OtherBar(root));
    this.strip = el(root, "div", "ui-tower");
    this.floor = el(this.strip, "span", "ui-tower-floor");
    for (let k = 0; k < 3; k++) {
      const law = el(this.strip, "span", "ui-tower-law");
      this.laws.push({ root: law, name: el(law, "b", ""), status: el(law, "span", "ui-tower-status") });
    }
    bossBar.after(...this.bars.map((bar) => bar.root), this.strip);

    this.enter = el(root, "button", "ui-pill ui-tower-enter");
    this.enterLabel = el(this.enter, "span", "");
    el(this.enter, "span", "key", "　T").dataset.pad = "　Y";
    this.enter.addEventListener("click", () => {
      if (session.state === "playing") session.tower.ask();
    });
    // As with the formation button: a focused button would answer to Space as well.
    this.enter.tabIndex = -1;
    this.enter.addEventListener("mousedown", (e) => e.preventDefault());
  }

  update(): void {
    const { tower, state, ring } = this.session;
    this.enter.style.display = tower.phase === "gate" && state === "playing" ? "" : "none";
    write(this.enterLabel, `登塔・第 ${tower.floor} 層${tower.seals > 0 ? `・塔印 ${tower.seals}` : ""}`);

    this.strip.style.display = tower.inside ? "" : "none";
    const all = ring.inside ? this.session.bossBars() : [];
    this.bars.forEach((bar, k) => bar.show(all[k + 1]));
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
