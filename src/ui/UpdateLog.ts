import { MENU_ICONS } from "../content/menuIcons";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { artImage } from "./art";
import { button, el } from "./dom";
import { UPDATES } from "./updates";

const LATEST = UPDATES[0].version;

/**
 * 更新日誌, over the title screen: what the latest versions brought. After an update it opens by itself,
 * once a visit, until the player asks it not to; that holds until the next update. Enter or Esc closes it.
 */
export class UpdateLog {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly quiet: HTMLInputElement;
  /** It has had its chance to open by itself on this visit. */
  private offered = false;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "news");
    this.root.addEventListener("click", (e) => {
      if (e.target === this.root) this.close();
    });
    const panel = el(this.root, "div", "news-panel");
    const head = el(panel, "div", "news-head");
    head.append(artImage(MENU_ICONS.scroll, "news-icon"));
    el(head, "span", "", "更新日誌");
    this.list = el(panel, "div", "news-list");
    UPDATES.forEach(({ version, date, name, news }, k) => {
      const item = el(this.list, "div", k === 0 ? "news-item latest" : "news-item");
      const title = el(item, "div", "news-title");
      el(title, "span", "news-name", name);
      el(title, "span", "news-version", `${version}・${date}`);
      for (const { art, text } of news) {
        const line = el(item, "div", "news-line");
        el(line, "span", "news-art").append(artImage(art, ""));
        el(line, "span", "", text);
      }
    });
    const foot = el(panel, "div", "news-foot");
    const label = el(foot, "label", "news-quiet");
    this.quiet = el(label, "input", "");
    this.quiet.type = "checkbox";
    el(label, "span", "", "下次更新前不再顯示");
    button(foot, "menu-button primary", "知道了", () => this.close(), "Enter");
    // Ahead of everyone else: Enter on the title screen behind it would set out.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible) return;
        e.stopImmediatePropagation();
        if (e.code === "Enter" || e.code === "Escape") this.close();
      },
      true,
    );
    this.root.style.display = "none";
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** The title screen is up: open by itself if there is an update to tell of. */
  offer(): void {
    if (this.offered) return;
    this.offered = true;
    if (this.progress.newsWaiting(LATEST)) this.open();
  }

  open(): void {
    this.quiet.checked = this.progress.data.news === LATEST;
    this.root.style.display = "flex";
    this.list.scrollTop = 0;
  }

  /** The title screen goes, and it with that. */
  hide(): void {
    this.root.style.display = "none";
  }

  private close(): void {
    this.progress.muteNews(this.quiet.checked ? LATEST : "");
    this.root.style.display = "none";
    this.sound?.play("uiMove");
  }
}
