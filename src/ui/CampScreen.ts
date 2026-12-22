import { ACHIEVEMENTS } from "../content/achievements";
import { SOLDIERS, type SoldierId } from "../content/army";
import {
  ARMORY_IDS,
  UNLOCK_IDS,
  armoryDef,
  unlockDef,
  type ArmoryId,
  type UnlockId,
} from "../content/armory";
import { ENEMIES, ENEMY_IDS } from "../content/enemies";
import { HERO_IDS, heroDef } from "../content/heroes";
import { BOONS, SECRETS } from "../content/secrets";
import { STAGE_IDS, stageDef } from "../content/stages";
import { EVOLUTIONS, formInfo, formsOf } from "../content/evolutions";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import type { SoundSink } from "../feel/Feel";
import { endlessKey, type Progress } from "../meta/Progress";
import { shortNumber } from "../util/format";
import { button, clock, el } from "./dom";

type Tab = "armory" | "unlocks" | "achievements" | "codex";
const TABS: { id: Tab; name: string }[] = [
  { id: "armory", name: "軍備" },
  { id: "unlocks", name: "解鎖" },
  { id: "achievements", name: "成就" },
  { id: "codex", name: "圖鑑與戰績" },
];
/** Seconds the reset button waits for its second press. */
const RESET_CONFIRM = 3;

/**
 * The camp between runs: spend war merit on armory levels and unlocks, browse the codex and
 * records, and carry the save to another browser. Enter sets out on a run, Esc goes back.
 */
export class CampScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLSpanElement;
  private readonly notice: HTMLDivElement;
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly body: HTMLDivElement;
  private readonly saveBox: HTMLDivElement;
  private readonly saveText: HTMLTextAreaElement;
  private readonly saveConfirm: HTMLButtonElement;
  private readonly saveMessage: HTMLSpanElement;
  private readonly resetButton: HTMLButtonElement;
  private tab: Tab = "armory";
  private saveMode: "export" | "import" | null = null;
  private resetArmedUntil = 0;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly actions: { start: () => void; back: () => void; ending: () => void },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-camp");
    const panel = el(this.root, "div", "camp-panel");

    const head = el(panel, "div", "camp-head");
    el(head, "div", "camp-title", "營地");
    const merit = el(head, "div", "camp-merit");
    el(merit, "span", "camp-merit-label", "戰功");
    this.merit = el(merit, "span", "camp-merit-value");
    el(head, "span", "ui-spacer");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    button(head, "menu-button primary", "出征", () => this.start(), "Enter");

    this.notice = el(panel, "div", "camp-notice");

    const tabs = el(panel, "div", "camp-tabs");
    for (const t of TABS) {
      this.tabs.set(
        t.id,
        button(tabs, "camp-tab", t.name, () => {
          this.tab = t.id;
          this.sound?.play("uiMove");
          this.render();
        }),
      );
    }
    this.body = el(panel, "div", "camp-body");

    const foot = el(panel, "div", "camp-foot");
    el(foot, "span", "camp-foot-label", "存檔");
    button(foot, "menu-button small", "匯出", () => this.openSave("export"));
    button(foot, "menu-button small", "匯入", () => this.openSave("import"));
    this.resetButton = button(foot, "menu-button small danger", "重置", () => this.reset());
    this.saveBox = el(panel, "div", "camp-save");
    this.saveText = el(this.saveBox, "textarea", "camp-save-text");
    this.saveText.spellcheck = false;
    const saveRow = el(this.saveBox, "div", "camp-save-row");
    this.saveMessage = el(saveRow, "span", "camp-save-message");
    el(saveRow, "span", "ui-spacer");
    this.saveConfirm = button(saveRow, "menu-button small", "", () => this.confirmSave());
    button(saveRow, "menu-button small", "關閉", () => this.openSave(null));

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      // Typing in the save box: Esc closes it, other keys are text.
      if (e.target === this.saveText) {
        if (e.code === "Escape") this.openSave(null);
        return;
      }
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Open the camp; `notice` is a line on top (the last run's merit). */
  show(notice = ""): void {
    this.notice.textContent = notice;
    this.notice.style.display = notice ? "block" : "none";
    this.root.style.display = "flex";
    this.openSave(null);
    this.render();
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private start(): void {
    this.sound?.play("uiPick");
    this.actions.start();
  }

  private back(): void {
    this.sound?.play("uiMove");
    this.actions.back();
  }

  private render(): void {
    this.merit.textContent = String(this.progress.data.merit);
    for (const [id, b] of this.tabs) b.classList.toggle("on", id === this.tab);
    this.body.replaceChildren();
    if (this.tab === "armory") this.renderArmory();
    else if (this.tab === "unlocks") this.renderUnlocks();
    else if (this.tab === "achievements") this.renderAchievements();
    else this.renderCodex();
  }

  private renderArmory(): void {
    const grid = el(this.body, "div", "camp-grid");
    for (const id of ARMORY_IDS) this.armoryCard(grid, id);
  }

  private armoryCard(grid: HTMLElement, id: ArmoryId): void {
    const def = armoryDef(id);
    const p = this.progress;
    const level = p.armoryLevel(id);
    const max = def.costs.length;
    const card = el(grid, "div", "camp-card");
    const head = el(card, "div", "camp-card-head");
    el(head, "span", "camp-card-name", def.name);
    el(head, "span", "camp-card-level", `Lv ${level}/${max}`);
    const pips = el(card, "div", "camp-pips");
    for (let k = 0; k < max; k++) el(pips, "span", k < level ? "camp-pip on" : "camp-pip");
    el(card, "div", "camp-card-text", level > 0 ? def.describe(level) : "尚未強化");
    const locked = def.needs && !p.unlocked.has(def.needs);
    if (locked) {
      el(card, "div", "camp-card-note", `需要先解鎖「${unlockDef(def.needs!).name}」`);
      card.classList.add("locked");
      return;
    }
    if (level >= max) {
      el(card, "div", "camp-card-note", "已滿級");
      card.classList.add("maxed");
      return;
    }
    el(card, "div", "camp-card-next", `下一級：${def.describe(level + 1)}`);
    const cost = p.armoryCost(id)!;
    this.buyButton(card, cost, () => p.buyArmory(id));
  }

  private renderUnlocks(): void {
    const grid = el(this.body, "div", "camp-grid");
    for (const id of UNLOCK_IDS) this.unlockCard(grid, id);
    el(this.body, "div", "camp-later", "新戰場與無盡模式完成後，會在這裡解鎖。");
  }

  private unlockCard(grid: HTMLElement, id: UnlockId): void {
    const def = unlockDef(id);
    const p = this.progress;
    const card = el(grid, "div", "camp-card");
    el(el(card, "div", "camp-card-head"), "span", "camp-card-name", def.name);
    el(card, "div", "camp-card-text", def.text);
    if (p.unlocked.has(id)) {
      el(card, "div", "camp-card-note", "已解鎖");
      card.classList.add("maxed");
    } else if (!p.unlockOpen(id)) {
      el(card, "div", "camp-card-note", def.condition!.text);
      card.classList.add("locked");
    } else {
      this.buyButton(card, def.cost, () => p.buyUnlock(id));
    }
  }

  private buyButton(card: HTMLElement, cost: number, buy: () => boolean): void {
    const afford = cost <= this.progress.data.merit;
    const b = button(card, "menu-button buy", `${cost} 戰功`, () => {
      if (!buy()) return;
      this.sound?.play("uiPick");
      this.render();
    });
    b.disabled = !afford;
  }

  private renderAchievements(): void {
    const save = this.progress.data;
    const have = new Set(save.achievements);
    const done = ACHIEVEMENTS.filter((a) => have.has(a.id)).length;
    el(this.body, "div", "camp-codex-title", `已達成　${done}/${ACHIEVEMENTS.length}`);
    const grid = el(this.body, "div", "camp-grid");
    for (const a of ACHIEVEMENTS) {
      const card = el(grid, "div", "camp-card");
      const head = el(card, "div", "camp-card-head");
      el(head, "span", "camp-card-name", a.name);
      el(head, "span", "camp-card-level", `${a.merit} 戰功`);
      el(card, "div", "camp-card-text", a.text);
      if (have.has(a.id)) {
        el(card, "div", "camp-card-note", "已達成");
        card.classList.add("maxed");
      } else if (a.goal > 1) {
        const at = Math.min(a.count(save, null), a.goal);
        el(
          card,
          "div",
          "camp-card-note",
          `${at.toLocaleString("en-US")} / ${a.goal.toLocaleString("en-US")}`,
        );
      }
    }
  }

  private renderCodex(): void {
    const { records: r, codex } = this.progress.data;
    const stats = el(this.body, "div", "camp-records");
    const rows: [string, string][] = [
      ["出征", `${r.runs} 次`],
      ["通關", `${r.wins} 次`],
      ["最長存活", clock(r.bestSeconds)],
      ["最多擊殺", String(r.bestKills)],
      ["最高等級", String(r.bestLevel)],
      ["累計擊殺", String(r.totalKills)],
      ["累計戰功", String(r.meritEarned)],
    ];
    for (const [label, value] of rows) {
      const row = el(stats, "div", "camp-record");
      el(row, "span", "camp-record-label", label);
      el(row, "span", "camp-record-value", value);
    }

    if (this.progress.endingSeen) {
      const row = el(this.body, "div", "camp-ending");
      button(row, "menu-button small", "重看結局", () => {
        this.sound?.play("uiPick");
        this.actions.ending();
      });
    }

    this.endlessRecords();

    const seenEnemies = new Set<string>(codex.enemies);
    this.codexList(
      "敵人",
      ENEMY_IDS.map((id) => (seenEnemies.has(id) ? ENEMIES[id].name : null)),
    );
    const seenSoldiers = new Set<string>(codex.soldiers);
    this.codexList(
      "兵種",
      (Object.keys(SOLDIERS) as SoldierId[]).map((id) => (seenSoldiers.has(id) ? SOLDIERS[id].name : null)),
    );
    const seenForms = new Set<string>(codex.forms);
    const forms = (Object.keys(EVOLUTIONS) as WeaponId[]).flatMap((w) =>
      formsOf(w).map((f) => (seenForms.has(f) ? `${formInfo(w, f).name}（${WEAPONS[w].name}）` : null)),
    );
    this.codexList("進化型態", forms);
    this.secretList();
  }

  /**
   * The battlefield secrets: found ones say how and what they give; hidden ones stay "？？？", with a
   * riddle once their stage is won.
   */
  private secretList(): void {
    const found = new Set<string>(this.progress.data.secrets);
    const section = el(this.body, "div", "camp-codex");
    const n = SECRETS.filter((s) => found.has(s.id)).length;
    el(section, "div", "camp-codex-title", `戰場秘密　${n}/${SECRETS.length}`);
    const list = el(section, "div", "camp-secrets");
    for (const s of SECRETS) {
      const stage = stageDef(s.stage).name;
      if (found.has(s.id)) {
        const item = el(list, "div", "camp-secret found", `${stage}・${s.name}：${BOONS[s.boon].name}`);
        el(item, "span", "camp-secret-text", `${s.how}。${BOONS[s.boon].text}`);
      } else {
        const item = el(list, "div", "camp-secret unknown", `${stage}・？？？`);
        if (this.progress.data.cleared.includes(s.stage)) el(item, "span", "camp-secret-text", s.riddle);
      }
    }
  }

  /** A codex section: names met so far, "？？？" for the rest. */
  /** Endless mode's best run per hero × stage, for those played. */
  private endlessRecords(): void {
    const best = this.progress.data.endlessBest;
    const rows = STAGE_IDS.flatMap((stage) =>
      HERO_IDS.flatMap((hero) => {
        const b = best[endlessKey(hero, stage)];
        return b ? [{ hero, stage, ...b }] : [];
      }),
    );
    if (rows.length === 0) return;
    const section = el(this.body, "div", "camp-codex");
    el(section, "div", "camp-codex-title", "無盡紀錄");
    const list = el(section, "div", "camp-records endless");
    for (const r of rows) {
      const row = el(list, "div", "camp-record");
      el(row, "span", "camp-record-label", `${heroDef(r.hero).name}・${stageDef(r.stage).name}`);
      el(row, "span", "camp-record-value", `${clock(r.seconds)}　擊殺 ${shortNumber(r.kills)}`);
    }
  }

  private codexList(title: string, names: (string | null)[]): void {
    const found = names.filter((n) => n !== null).length;
    const section = el(this.body, "div", "camp-codex");
    el(section, "div", "camp-codex-title", `${title}　${found}/${names.length}`);
    const list = el(section, "div", "camp-codex-list");
    for (const name of names)
      el(list, "span", name ? "camp-codex-item" : "camp-codex-item unknown", name ?? "？？？");
  }

  private openSave(mode: "export" | "import" | null): void {
    this.saveMode = mode;
    this.saveBox.style.display = mode ? "flex" : "none";
    this.saveMessage.textContent = "";
    if (!mode) this.saveText.blur();
    if (mode === "export") {
      this.saveText.value = this.progress.exportCode();
      this.saveText.readOnly = true;
      this.saveConfirm.textContent = "複製";
      this.saveText.select();
    } else if (mode === "import") {
      this.saveText.value = "";
      this.saveText.readOnly = false;
      this.saveConfirm.textContent = "匯入（覆蓋目前存檔）";
      this.saveText.focus();
    }
  }

  private confirmSave(): void {
    if (this.saveMode === "export") {
      this.saveText.select();
      navigator.clipboard?.writeText(this.saveText.value).then(
        () => (this.saveMessage.textContent = "已複製"),
        () => (this.saveMessage.textContent = "請手動複製"),
      );
    } else if (this.saveMode === "import") {
      if (this.progress.importCode(this.saveText.value)) {
        this.render();
        this.saveMessage.textContent = "已匯入";
      } else {
        this.saveMessage.textContent = "存檔碼無效，存檔沒有改變";
      }
    }
  }

  /** Reset needs a second press within a few seconds. */
  private reset(): void {
    const now = performance.now() / 1000;
    if (now > this.resetArmedUntil) {
      this.resetArmedUntil = now + RESET_CONFIRM;
      this.resetButton.textContent = "再按一次確認重置";
      setTimeout(() => {
        if (performance.now() / 1000 >= this.resetArmedUntil) this.resetButton.textContent = "重置";
      }, RESET_CONFIRM * 1000);
      return;
    }
    this.resetArmedUntil = 0;
    this.resetButton.textContent = "重置";
    this.progress.reset();
    this.openSave(null);
    this.render();
  }
}
