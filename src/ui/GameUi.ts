import { DANCE, BLOOM } from "../content/dancer";
import { linesAbout } from "../content/affixes";
import { FORMATIONS, STAR_TRAITS, type SoldierId } from "../content/army";
import { CORRUPTION } from "../content/endless";
import { FLAME_ICON, type PixelArt } from "../content/icons";
import { TORN_FLAG } from "../content/legacy";
import { RIVAL_ICON } from "../content/rivals";
import { COPY_ICON, LETTER_ICON } from "../content/letterIcons";
import { chapterName, NOVEL_NAME } from "../content/novel";
import { BOOK_ICON } from "../content/novelIcons";
import type { Chapter } from "../meta/novel";
import { MENU_ICONS } from "../content/menuIcons";
import { generalName, GENERALS, WHITE_FLAG, type GeneralId } from "../content/generals";
import { HORSESHOE } from "../content/mounts";
import { RELICS, type RelicId } from "../content/relics";
import { REPLAY_ICONS } from "../content/replayIcons";
import { RIFT_ICON } from "../content/riftIcons";
import { SCHOOLS } from "../content/schools";
import { STABLE } from "../content/stable";
import { WATCH_NAMES } from "../content/throne";
import type { Army } from "../game/army/Army";
import type { Soldier } from "../game/army/Soldier";
import type { Offer } from "../game/progression";
import type { Session } from "../game/Session";
import type { SoundSink } from "../feel/Feel";
import type { Sight } from "../render/FollowCamera";
import type { RunOutcome } from "../meta/Progress";
import { CHEST_ICON, drawPixelArt } from "../render/markers";
import type { Letter } from "../meta/letter";
import type { PortraitSource } from "../render/Portraits";
import { RELIC_ART } from "../render/RelicView";
import { shortNumber } from "../util/format";
import { newParts } from "./bannerUi";
import { button, clock, el, keyLabel } from "./dom";
import { artImage, portrait } from "./art";
import { draftCard, evolveTitle, turnedCard, turnedStake } from "./draftCard";
import { bannerLeft, legacyTitle } from "./legacyUi";
import { rivalNews } from "./rivalUi";
import { LoadoutBar } from "./LoadoutBar";
import { MarchHud } from "./MarchHud";
import { MarchMap, marchTitle } from "./MarchMap";
import { marchTrail } from "./marchTrail";
import { version } from "../../package.json";
import { stamped } from "./bountyUi";
import { lootLine } from "./gearUi";
import { meterTable } from "./meterTable";
import { endTitle, modeName, riftText, runRecord, summaryLine, towerText } from "./runRecord";
import { ringNews, ringTrail } from "./arenaUi";
import { lineupOf, sandNews } from "./sandUi";
import { harmTable, nightNews } from "./throneUi";
import { GeneralCard } from "./GeneralCard";
import { edgePoint, type PointerBox } from "./edgePointer";
import { hudIcon } from "./hudIcon";
import { SynergyPanel } from "./SynergyPanel";
import { TowerHud, towerTitle } from "./TowerHud";
import { ArenaHud } from "./ArenaHud";
import { RaidHud } from "./raid/RaidHud";
import { raidNews } from "./raidUi";
import { SandHud } from "./sand/SandHud";
import { ThroneHud } from "./throne/ThroneHud";
import { ColossusButton } from "./ColossusButton";
import { OmenHud } from "./OmenHud";
import { FrostHud } from "./FrostHud";
import { BRAZIER } from "../content/lands/frost/icon";
import { PloyHud } from "./PloyHud";
import { RiftHud } from "./RiftHud";
import { LetterHud } from "./LetterHud";
import { letterNews } from "./letterUi";
import { TaleHud } from "./TaleHud";
import { lastPage, taleNews } from "./taleUi";

/** Seconds the death animation plays before the game-over panel appears. */
export const GAME_OVER_DELAY = 1.4;
/** Below this share of HP the screen edge pulses red. */
const LOW_HP = 0.3;
/** The kill counter pops every this many kills. */
const KILL_POP = 100;
/** The end panel button that copies the run as text. */
const COPY_LABEL = "複製本局紀錄";
const LETTER_LABEL = "下戰書";
const ANSWER_LABEL = "回信";
/** Seconds between card entrances. */
const CARD_STAGGER = 0.06;
/** A chest's upgrades come out one by one. */
const GIFT_STAGGER = 0.2;
/** 蓋牌: milliseconds until the card has turned its back away, and that one has to read it. */
const TURN = { edge: 170, read: 1100 };
/** 加注: how long one has to see the card that joins the others, and to see them all go to the joker. */
const RAISED = { read: 420, robbed: 1900 };
/** Card taps this soon (ms) after a draft opens are ignored. */
const TAP_GUARD_MS = 350;
/** A boss pointer shows only when the enemy is further out than this share of the half-screen. */
const POINTER_SHOW = 0.92;
/** Closer than this many half-screens, a pointer pulses fast: it is about to walk in. */
const POINTER_NEAR = 1.45;
/** How far (CSS px) the label sits inward from the arrow, toward the screen centre. */
const POINTER_LABEL = 34;
/** At most this many pointers at once (bosses first). */
const MAX_POINTERS = 4;
/** Seconds before a boss from which the countdown says who it is. */
const BOSS_SOON = 45;
/** On a march it says so this long before a stop is over. */
const CAMP_BREAKS = 10;
/** Below this share of its HP a soldier's bar turns red. */
const SOLDIER_LOW = 0.35;
/** A pointer closer than this (CSS px) to one already placed gives way: they point the same way. */
const POINTER_CROWD = 56;
/** At most this many pointers toward relics and chests at once, after the boss pointers. */
const MAX_DROP_POINTERS = 3;
/** Of those, at most this many toward chests (the nearest ones). */
const MAX_CHEST_POINTERS = 2;
/** How far (CSS px) a drop's icon sits inward from its arrow. */
const DROP_ICON_INSET = 20;

/** The picture in the page's pixels: its middle on the ground, a metre across and away, and half its size. */
export interface Lens {
  x: number;
  z: number;
  across: number;
  away: number;
  halfW: number;
  halfH: number;
}

/** Restart a one-shot CSS animation by removing and re-adding its class. */
function replay(e: HTMLElement, className: string): void {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}

/** One edge arrow and the enemy it points at (-1 while hidden). */
interface BossPointer {
  root: HTMLDivElement;
  arrow: HTMLDivElement;
  label: HTMLDivElement;
  uid: number;
}

/** One small edge arrow toward a relic or a chest off screen, and which one it shows (empty: none). */
interface DropPointer {
  root: HTMLDivElement;
  arrow: HTMLDivElement;
  icon: HTMLImageElement;
  key: string;
}

/** A relic (or, with none, a chest) off screen: `dx`, `dy` CSS px from the screen centre, `d` away. */
interface OffScreenDrop {
  key: string;
  relic: RelicId | "gate" | "banner" | "rival" | "mount" | "general" | "rift" | "fire" | null;
  dx: number;
  dy: number;
  d: number;
}

const dropIcons = new Map<OffScreenDrop["relic"], string>();

/** What else than a relic (or a chest) such an arrow points at: its icon and its name. */
const SPOTS: Readonly<
  Record<"gate" | "banner" | "rival" | "mount" | "general" | "rift" | "fire", { art: PixelArt; name: string }>
> = {
  gate: { art: MENU_ICONS.tower, name: "通天塔" },
  banner: { art: TORN_FLAG, name: "殘旗" },
  rival: { art: RIVAL_ICON, name: "宿敵" },
  mount: { art: HORSESHOE, name: "坐騎" },
  general: { art: WHITE_FLAG, name: "降將" },
  rift: { art: RIFT_ICON, name: "異界裂縫" },
  fire: { art: BRAZIER, name: "火盆" },
};
const isSpot = (relic: OffScreenDrop["relic"]): relic is keyof typeof SPOTS =>
  relic !== null && relic in SPOTS;

/** The icon on a pointer toward `relic`, a chest or one of the SPOTS (painted once). */
function dropIconUrl(relic: OffScreenDrop["relic"]): string {
  let url = dropIcons.get(relic);
  const art = isSpot(relic) ? SPOTS[relic].art : relic ? RELIC_ART[relic] : CHEST_ICON;
  if (!url) dropIcons.set(relic, (url = drawPixelArt(art).toDataURL()));
  return url;
}

/** What the end panel's buttons do. */
export interface EndActions {
  again: () => void;
  camp: () => void;
  /** 繪卷: lay out the scroll of the run. */
  scroll: () => void;
  /** 殘旗演義: open the book at what was written of the run. */
  novel: () => void;
  /** 重演: watch it again. */
  replay: () => void;
  /** 戰書: the run as a message that dares somebody to do better; null if it cannot be sent as one. */
  letter: () => string | null;
}

/** How often a soldier has fallen, and what the next time would cost. */
function fallsText(soldier: Soldier, army: Army): string {
  const { falls, fallen } = soldier;
  if (falls === 0) return "";
  if (fallen) return `第 ${falls} 次倒下`;
  return `倒下過 ${falls} 次，下次要 ${Math.round(army.respawnTime(falls + 1))} 秒才站得起來`;
}

/**
 * The in-game overlay, drawn as DOM at full resolution over the pixel canvas so text stays sharp.
 * It reads the session every frame and only touches the DOM when a shown value changes.
 * Input: 1/2/3 or click picks a card; R rerolls the draft, B arms a banish (the next card picked
 * is banished); after the run ends Enter plays again and C goes to the camp; the formation button
 * (or Space, handled by main) switches formation.
 */
export class GameUi {
  private readonly root: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly level: HTMLSpanElement;
  private readonly timer: HTMLSpanElement;
  private readonly kills: HTMLSpanElement;
  private readonly countdown: HTMLDivElement;
  private readonly pauseButton: HTMLButtonElement;
  /** The pause button was pressed (main opens the pause menu). */
  onPause?: () => void;
  private readonly speedButton: HTMLButtonElement;
  private readonly speedText: HTMLSpanElement;
  /** The speed button was pressed (main goes on to the next speed). */
  onSpeed?: () => void;
  /** 倍速: the speed now, or null while there is none to pick. */
  speed?: () => number | null;
  private readonly bossBar: HTMLDivElement;
  private readonly bossName: HTMLSpanElement;
  private readonly bossFill: HTMLDivElement;
  private readonly bossStatus: HTMLSpanElement;
  /** Edge arrows toward the elites and bosses off screen. */
  private readonly pointers: BossPointer[] = [];
  /** Enemies whose pointer has played its arrival ping (cleared when a new run starts). */
  private readonly pinged = new Set<number>();
  private readonly dropPointers: DropPointer[] = [];
  /** Relics and chests (by key) whose pointer has already popped in. */
  private readonly dropsPinged = new Set<string>();
  private lastTime = 0;
  /** An empty box covering the screen inside the UI's edge margins. */
  private readonly safe: HTMLDivElement;
  /** The top HUD rows and the HP bar: the boss pointers stay between them. */
  private readonly topRows: HTMLDivElement;
  private readonly hpBar: HTMLDivElement;
  private readonly announce: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  /** Where on the bar the hero's own giant would come, as long as it still can. */
  private readonly steed: HTMLImageElement;
  private readonly hpText: HTMLSpanElement;
  /** The burning status beside the HP bar: a flame and the stack count. */
  /** 劍舞者: a flower for every figure in the beat. */
  private readonly beat: HTMLDivElement;
  private readonly petals: HTMLImageElement[] = [];
  private readonly burn: HTMLDivElement;
  private readonly burnCount: HTMLSpanElement;
  private readonly loadout: LoadoutBar;
  private readonly armyList: HTMLDivElement;
  private readonly synergies: SynergyPanel;
  private readonly formation: HTMLButtonElement;
  private readonly tower: TowerHud;
  private readonly ring: ArenaHud;
  /** 換你當魔王: all that is on the screen of a night. */
  readonly night: ThroneHud;
  readonly table: SandHud;
  private readonly watch: RaidHud;
  private readonly omen: OmenHud;
  private readonly ploy: PloyHud;
  private readonly riftHud: RiftHud;
  private readonly taleHud: TaleHud;
  private readonly frostHud: FrostHud;
  private readonly colossus: ColossusButton;
  private readonly offerCard: GeneralCard;
  private generalRow: { tile: HTMLDivElement; fill: HTMLDivElement; status: HTMLSpanElement } | null = null;
  private armyRows: {
    soldier: Soldier;
    tile: HTMLDivElement;
    fill: HTMLDivElement;
    status: HTMLSpanElement;
    falls: HTMLSpanElement;
  }[] = [];
  private armyKey = "";
  private readonly levelUp: HTMLDivElement;
  private readonly map: MarchMap;
  /** Between a draft's title and its cards: the tutorial's hints go here. */
  readonly draftNote: HTMLDivElement;
  private readonly cards: HTMLDivElement;
  private readonly levelUpTitle: HTMLDivElement;
  private readonly levelUpLine: HTMLDivElement;
  private readonly way: MarchHud;
  private readonly trail: HTMLDivElement;
  private readonly countdownText: HTMLSpanElement;
  private readonly formationLabel: HTMLSpanElement;
  private formationIcon: HTMLImageElement;
  private readonly levelUpHint: HTMLDivElement;
  private readonly tools: HTMLDivElement;
  private readonly takeButton: HTMLButtonElement;
  private readonly rerollButton: HTMLButtonElement;
  private readonly banishButton: HTMLButtonElement;
  /** The next card picked is banished instead of taken. */
  private banishing = false;
  /** 蓋牌, 加注: the card being turned over, and whether it lies open. */
  private turning: { index: number; open: boolean } | null = null;
  /** When the current draft's cards appeared (taps right after are ignored). */
  private draftShownAt = 0;
  private readonly gameOver: HTMLDivElement;
  private readonly endTitle: HTMLDivElement;
  private readonly summary: HTMLDivElement;
  /** 殘旗演義: what the run's 回 is called, once it is written. */
  private readonly chapter: HTMLButtonElement;
  private readonly meritBox: HTMLDivElement;
  private readonly statsBox: HTMLDivElement;
  private readonly letterButton: HTMLButtonElement;
  private readonly copyButton: HTMLButtonElement;
  /** 戰書: how one does next to whoever wrote it. */
  readonly letterHud: LetterHud;
  /** The run as text, shown for copying by hand where the clipboard is not available. */
  private readonly recordText: HTMLTextAreaElement;
  private outcome: RunOutcome | null = null;
  /** The run was the answer to a letter. */
  private answers = false;
  /** The damage table is filled once per ended run. */
  private statsShown = false;
  private readonly vignette: HTMLDivElement;
  /**
   * Set by main: a soldier's card, a tower floor's or a road's can come up before the models it needs are in
   * (they load in the background). Fetches them ahead of anything else; null when nothing is missing.
   */
  missing?: (offer: Offer) => Promise<unknown> | null;
  /** Set by main: what the camera shows. */
  sight: () => Sight = () => ({ x: 0, z: 0, metres: 12, flat: 1 });
  /** An arrow on the screen edge points at something. */
  pointing = false;
  /** 重演: it is only looked at, and nothing comes after the end. */
  watching = false;
  private readonly shown = new Map<string, string>();
  private shownOffers: readonly Offer[] | null = null;
  private lastHp = 0;
  private feltAt = 0;
  private lastKillPop = 0;
  private bossShown = false;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    private readonly end: EndActions,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "ui");
    this.vignette = el(this.root, "div", "ui-vignette");

    const top = el(this.root, "div", "ui-top");
    this.topRows = top;
    const xp = el(top, "div", "ui-xp");
    this.xpFill = el(xp, "div", "ui-xp-fill");
    this.level = el(xp, "span", "ui-xp-level");
    const row = el(top, "div", "ui-row");
    const kills = el(row, "span", "ui-kills");
    kills.append(hudIcon("skull", "ui-kills-icon", "擊殺"));
    this.kills = el(kills, "span", "ui-kills-count");
    this.letterHud = new LetterHud(kills);
    this.timer = el(row, "span", "ui-timer");
    // Touch screens have no Esc: the pause menu (and the retreat in it) needs a button.
    const right = el(row, "span", "ui-row-right");
    this.speedButton = button(right, "ui-pause-button ui-speed-button", "", () => this.onSpeed?.());
    this.speedText = el(this.speedButton, "span", "");
    this.speedButton.title = "速度（X）";
    this.pauseButton = button(right, "ui-pause-button", "", () => this.onPause?.());
    // Two bars drawn in CSS, so the icon does not depend on a font having the glyph.
    el(this.pauseButton, "span", "ui-pause-bar");
    el(this.pauseButton, "span", "ui-pause-bar");
    this.pauseButton.title = "暫停";
    this.pauseButton.setAttribute("aria-label", "暫停");
    this.countdown = el(top, "div", "ui-countdown");
    const crown = hudIcon("crown", "ui-countdown-icon", "首領");
    this.countdown.append(crown);
    this.countdownText = el(this.countdown, "span", "");
    this.bossBar = el(top, "div", "ui-bossbar");
    const bossHead = el(this.bossBar, "div", "ui-bossbar-head");
    this.bossName = el(bossHead, "span", "ui-bossbar-name");
    this.bossStatus = el(bossHead, "span", "ui-bossbar-status");
    this.bossFill = el(el(this.bossBar, "div", "ui-bossbar-track"), "div", "ui-bossbar-fill");
    this.safe = el(this.root, "div", "ui-safe");
    for (let k = 0; k < MAX_POINTERS; k++) {
      const root = el(this.root, "div", "ui-boss-pointer");
      el(root, "div", "ui-boss-pointer-glow");
      el(root, "div", "ui-boss-pointer-ring");
      const arrow = el(root, "div", "ui-boss-pointer-arrow");
      el(arrow, "div", "ui-boss-pointer-head");
      const label = el(root, "div", "ui-boss-pointer-label");
      this.pointers.push({ root, arrow, label, uid: -1 });
    }
    for (let k = 0; k < MAX_DROP_POINTERS; k++) {
      const root = el(this.root, "div", "ui-chest-pointer");
      const arrow = el(root, "div", "ui-chest-pointer-arrow");
      const icon = el(root, "img", "ui-chest-pointer-icon");
      this.dropPointers.push({ root, arrow, icon, key: "" });
    }
    this.announce = el(this.root, "div", "ui-announce");

    const hp = el(this.root, "div", "ui-hp");
    this.hpBar = hp;
    this.hpFill = el(hp, "div", "ui-hp-fill");
    this.steed = el(hp, "img", "ui-hp-steed");
    this.steed.src = drawPixelArt(HORSESHOE).toDataURL();
    this.hpText = el(hp, "span", "ui-hp-text");
    hp.append(hudIcon("heart", "ui-hp-icon", "生命"));
    this.beat = el(hp, "div", "ui-beat");
    for (let k = 0; k < DANCE.beats; k++) {
      const petal = el(this.beat, "img", "ui-beat-petal");
      petal.src = drawPixelArt(BLOOM).toDataURL();
      petal.alt = "合拍";
      this.petals.push(petal);
    }
    this.burn = el(hp, "div", "ui-burn");
    const flame = el(this.burn, "img", "ui-burn-icon");
    flame.src = drawPixelArt(FLAME_ICON).toDataURL();
    flame.alt = "燃燒";
    this.burnCount = el(this.burn, "span", "ui-burn-count");
    this.loadout = new LoadoutBar(this.root);

    this.synergies = new SynergyPanel(this.root);
    const army = el(this.root, "div", "ui-army");
    this.armyList = el(army, "div", "ui-army-list");
    this.formation = el(this.root, "button", "ui-dial ui-formation");
    this.formationIcon = this.formation.appendChild(hudIcon("wall", "ui-dial-icon"));
    el(this.formation, "span", "ui-dial-key key", "空白").dataset.pad = "A";
    this.formationLabel = el(this.formation, "span", "ui-dial-label");
    this.formation.addEventListener("click", () => this.session.toggleFormation());
    // Never take focus: Space already switches formation, and a focused button would switch twice.
    this.formation.tabIndex = -1;
    this.formation.addEventListener("mousedown", (e) => e.preventDefault());
    this.tower = new TowerHud(this.root, this.bossBar, this.session);
    this.way = new MarchHud(this.countdown, crown, this.session);
    this.ring = new ArenaHud(this.countdown, this.session);
    this.omen = new OmenHud(this.root, this.countdown, this.session);
    this.ploy = new PloyHud(this.root, this.countdown, this.session);
    this.riftHud = new RiftHud(this.root, this.countdown, this.session);
    this.taleHud = new TaleHud(this.root, this.countdown, this.session);
    this.watch = new RaidHud(this.root, this.countdown, this.session);
    this.frostHud = new FrostHud(xp, this.session);
    this.offerCard = new GeneralCard(this.root, this.portraits);
    this.night = new ThroneHud(this.root, this.session, this.portraits, this.sound);
    this.table = new SandHud(this.root, this.session, this.portraits, this.sound);
    this.colossus = new ColossusButton(this.root, this.session);

    this.levelUp = el(this.root, "div", "ui-modal ui-levelup");
    const draftHead = el(this.levelUp, "div", "ui-draft-head");
    this.levelUpTitle = el(draftHead, "div", "ui-modal-title");
    this.levelUpLine = el(draftHead, "div", "ui-draft-line");
    this.draftNote = el(this.levelUp, "div", "ui-draft-note");
    this.map = new MarchMap(this.levelUp, this.session, this.portraits, {
      light: (index) => this.lightCard(index),
      pick: (index) => this.pick(index),
    });
    this.cards = el(this.levelUp, "div", "ui-cards");
    this.tools = el(this.levelUp, "div", "ui-tools");
    this.takeButton = button(this.tools, "menu-button primary", "收下", () => this.takeAll(), "Enter");
    this.rerollButton = button(this.tools, "menu-button small", "", () => this.reroll());
    this.banishButton = button(this.tools, "menu-button small", "", () => this.toggleBanish());
    this.levelUpHint = el(this.levelUp, "div", "ui-modal-hint");

    this.gameOver = el(this.root, "div", "ui-modal ui-gameover");
    this.endTitle = el(this.gameOver, "div", "ui-modal-title");
    this.summary = el(this.gameOver, "div", "ui-summary");
    this.chapter = button(this.gameOver, "ui-chapter", "", () => this.end.novel());
    this.trail = el(this.gameOver, "div", "ui-trail");
    const endBody = el(this.gameOver, "div", "ui-end-body");
    this.statsBox = el(endBody, "div", "ui-stats");
    this.meritBox = el(endBody, "div", "ui-merit");
    const endButtons = el(this.gameOver, "div", "ui-end-buttons");
    button(endButtons, "menu-button primary", "再戰", () => this.again(), "Enter");
    button(endButtons, "menu-button", "回營地", () => this.toCamp(), "C");
    const scroll = button(endButtons, "menu-button", "繪卷", () => this.end.scroll());
    scroll.prepend(artImage(MENU_ICONS.painting, "chip-icon"));
    const reel = button(endButtons, "menu-button", "重演", () => this.end.replay());
    reel.prepend(artImage(REPLAY_ICONS.reel, "chip-icon"));
    this.letterButton = button(endButtons, "menu-button", "", () => void this.sendLetter());
    this.copyButton = button(endButtons, "menu-button ui-copy", "", () => void this.copyRecord());
    this.copyButton.title = COPY_LABEL;
    this.recordText = el(this.gameOver, "textarea", "ui-record-text");
    this.recordText.readOnly = true;
    this.recordText.tabIndex = -1;

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (this.session.state === "levelup") {
        if (digit) this.pick(Number(digit[1]) - 1);
        else if (e.code === "Space" && this.session.staked.length > 0) this.raise();
        // (Whatever has the focus takes the key itself.)
        else if (e.code === "Enter" || e.code === "Space") {
          if (this.session.draft === "chest" || !this.cards.contains(document.activeElement)) this.takeAll();
        } else if (e.code === "KeyR") this.reroll();
        else if (e.code === "KeyB") this.toggleBanish();
      } else if (this.ended && e.code === "Enter") {
        this.again();
      } else if (this.ended && e.code === "KeyC") {
        this.toCamp();
      }
    });
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  set visible(on: boolean) {
    this.root.style.display = on ? "" : "none";
  }

  /** The merit and records the camp booked for the run that just ended. */
  showOutcome(outcome: RunOutcome | null, letter: Letter | null = null): void {
    this.chapter.style.display = "none";
    this.outcome = outcome;
    this.answers = letter !== null;
    this.meritBox.replaceChildren();
    if (!outcome) return;
    if (letter) letterNews(this.meritBox, letter, this.session.report());
    const lines = el(this.meritBox, "div", "ui-merit-lines");
    for (const l of outcome.lines) {
      const row = el(lines, "div", "ui-merit-line");
      el(row, "span", "", l.label);
      el(row, "span", "", `+${l.amount}`);
    }
    el(this.meritBox, "div", "ui-merit-total", `獲得戰功 ${outcome.merit}`);
    const run = outcome.endless;
    if (run) {
      const now = `本局 ${clock(run.seconds)}・擊殺 ${shortNumber(run.kills)}`;
      const best = run.best
        ? `　最佳 ${clock(run.best.seconds)}・擊殺 ${shortNumber(run.best.kills)}`
        : "　首次紀錄";
      el(this.meritBox, "div", "ui-merit-endless", `${modeName(this.session)}紀錄　${now}${best}`);
    }
    if (outcome.tower) {
      const best = outcome.tower.best > 0 ? `　先前最高 ${outcome.tower.best} 層` : "";
      el(this.meritBox, "div", "ui-merit-endless", `${towerText(outcome.tower)}${best}`);
    }
    if (outcome.arena) ringNews(this.meritBox, outcome.arena);
    if (outcome.throne) nightNews(this.meritBox, outcome.throne);
    if (outcome.tale) taleNews(this.meritBox, outcome.tale);
    if (outcome.sand) sandNews(this.meritBox, outcome.sand);
    if (outcome.raid) {
      const { posts } = this.session.raid;
      raidNews(
        this.meritBox,
        outcome.raid,
        posts.filter((p) => p.there).map((p) => p.id!),
      );
    }
    lootLine(this.meritBox, outcome.loot);
    stamped(this.meritBox, outcome.bounties, this.portraits);
    for (const visit of outcome.rifts) {
      const best = visit.best === 0 ? "" : visit.score > visit.best ? "　新紀錄" : `　最佳 ${visit.best}`;
      el(this.meritBox, "div", "ui-merit-endless", `${riftText(visit)}${best}`);
    }
    const notes = [
      ...(outcome.firstIron ? ["得到天鐵：營地的工匠能把它打成裝備"] : []),
      ...outcome.records.map((r) => `新紀錄：${r}`),
      ...(outcome.discovered > 0 ? [`圖鑑新增 ${outcome.discovered} 項`] : []),
      ...outcome.opened.map((name) => `新戰場開啟：${name}`),
      ...outcome.learnt.map((id) => `學會流派「${SCHOOLS[id].name}」：選擇英雄時可以切換`),
      ...outcome.joined.map((name) => `加入招募：${name}`),
      ...outcome.weapons.map((name) => `新武器：${name}`),
      ...outcome.secrets.map((name) => `發現秘密：${name}`),
      ...(outcome.achievements.length > 0 ? [`達成成就：${outcome.achievements.join("、")}`] : []),
      ...(outcome.rankOpened ? [`戰旗${outcome.rankOpened}開啟`] : []),
    ];
    if (notes.length > 0) el(this.meritBox, "div", "ui-merit-notes", notes.join("　"));
    newParts(this.meritBox, outcome.sewing, outcome.banner);
    rivalNews(this.meritBox, outcome.rival, this.portraits);
    bannerLeft(this.meritBox, outcome.legacy, this.session.stage.name, this.portraits);
  }

  /** `dt`: seconds of the display since the last time. */
  update(dt = 0): void {
    const s = this.session;
    this.night.update(dt);
    this.table.update();
    this.xpFill.style.width = `${Math.min(1, s.xp.progress) * 100}%`;
    this.set(this.level, "level", `Lv ${s.xp.level}`);
    this.set(this.timer, "timer", clock(s.elapsed));
    this.set(this.kills, "kills", String(s.kills));

    const hero = s.hero;
    this.hpFill.style.width = `${(hero.hp / hero.maxHp) * 100}%`;
    const { steed, calls } = s.mounts;
    this.steed.style.display = steed && calls > 0 ? "" : "none";
    if (steed) this.steed.style.left = `${STABLE.below[steed.level - 1] * 100}%`;
    this.updateFeedback();
    // The blademaster's frenzy shows on the bar: its length is the one number worth reading.
    const frenzy = s.frenzyLeft;
    this.hpFill.classList.toggle("frenzy", frenzy > 0);
    const hpLine = `${Math.ceil(hero.hp)} / ${hero.maxHp}`;
    // So does how many of the dead the lich king has about him.
    const more =
      frenzy > 0 ? `　狂暴 ${Math.ceil(frenzy)}` : s.risen.raises ? `　亡者 ${s.risen.pack.count}` : "";
    this.set(this.hpText, "hp", hpLine + more);
    this.hpBar.classList.toggle("dances", s.dance.active);
    for (let k = 0; k < this.petals.length; k++) this.petals[k].classList.toggle("on", s.dance.beat > k);
    const stacks = hero.burnStacks;
    this.burn.style.display = stacks > 0 ? "flex" : "none";
    this.hpFill.classList.toggle("burning", stacks > 0);
    this.set(this.burnCount, "burn", `×${stacks}`);
    this.loadout.update({
      weapons: s.weaponLevels(),
      passives: s.loadout.passives,
      evolved: (id) => s.evolvedForm(id),
      fused: (id) => s.fusedSkill(id),
      remnants: (id) => s.remnantsOf(id),
      lines: (ids) => linesAbout(s.boosts.gear, ids),
      awakened: (id) => s.loadout.isAwakened(id),
      boosts: s.loadout.boostCount,
      curses: s.curses,
      boons: s.boons,
      key: s.secrets.hasKey,
      carried: s.secrets.torch ? "flame" : s.secrets.def?.puzzle.kind === "carry" ? "banner" : "key",
    });

    this.updateArmy();
    const plans = s.state === "levelup" && s.draft === "plan";
    this.pauseButton.style.visibility = s.state === "playing" || plans ? "visible" : "hidden";
    const speed = s.state === "playing" ? (this.speed?.() ?? null) : null;
    this.speedButton.style.display = speed === null ? "none" : "";
    if (speed !== null) {
      this.set(this.speedText, "speed", `${speed}×`);
      this.speedButton.classList.toggle("on", speed > 1);
    }

    // (At the table there are no cards to plan with.)
    const picks = s.state === "levelup" && !plans;
    this.levelUp.style.display = picks ? "flex" : "none";
    if (picks && this.shownOffers !== s.offers) this.renderCards();
    if (s.state !== "levelup") {
      this.banishing = false;
      this.root.classList.remove("mapping");
    } else if (s.draft === "road") {
      this.map.update();
      const marked = [...this.cards.children].findIndex((c) => c.classList.contains("pad-at"));
      if (marked >= 0) this.lightCard(marked);
    }

    this.updateStage();

    const over = this.ended;
    this.gameOver.style.display = over ? "flex" : "none";
    this.root.classList.toggle("ended", over);
    if (over) {
      const won = s.state === "won";
      this.set(this.endTitle, "end", endTitle(s));
      this.gameOver.classList.toggle("won", won);
      this.set(this.summary, "summary", summaryLine(s));
      if (!this.statsShown) {
        this.renderStats();
        if (s.arena.inside) ringTrail(this.trail, s.arena, !won && !s.hasRetreated, this.portraits);
        else marchTrail(this.trail, s.march.path, !won, s.march.fates.taken);
        this.copyButton.replaceChildren(artImage(COPY_ICON, "chip-icon", COPY_LABEL));
        this.letterButton.replaceChildren(
          artImage(LETTER_ICON, "chip-icon"),
          this.answers ? ANSWER_LABEL : LETTER_LABEL,
        );
        this.letterButton.style.display = this.end.letter() === null ? "none" : "";
        this.recordText.style.display = "none";
      }
    }
    this.statsShown = over;
  }

  /** The run has been written down as the `n`th 回 of the book. */
  showChapter({ n, title }: Pick<Chapter, "n" | "title">): void {
    this.chapter.replaceChildren(artImage(BOOK_ICON, "chip-icon", chapterName(n)));
    this.chapter.title = `${NOVEL_NAME}・${chapterName(n)}`;
    for (const half of title) el(this.chapter, "span", "", half);
    this.chapter.style.display = "";
  }

  /** Copy the run as text; without clipboard access, show it selected so it can be copied by hand. */
  private async copyRecord(): Promise<void> {
    const text = runRecord(this.session, this.outcome, {
      version,
      width: window.innerWidth,
      height: window.innerHeight,
      touch: document.documentElement.classList.contains("touch"),
    });
    await this.hand(text, this.copyButton, "已複製");
  }

  /** 下戰書: a phone asks whom to send it to, everywhere else it goes to the clipboard. */
  private async sendLetter(): Promise<void> {
    const text = this.end.letter();
    if (text === null) return;
    if (document.documentElement.classList.contains("touch") && "share" in navigator) {
      const settled = await navigator.share({ text }).then(
        () => true,
        // (Whoever closes the list of friends has changed their mind.)
        (e: unknown) => e instanceof DOMException && e.name === "AbortError",
      );
      if (settled) return;
    }
    await this.hand(text, this.letterButton, "已複製，貼給他吧");
  }

  /** Put `text` on the clipboard and say so on `pressed`, or lay it out to be copied by hand. */
  private async hand(text: string, pressed: HTMLButtonElement, done: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      pressed.textContent = done;
    } catch {
      this.recordText.value = text;
      this.recordText.style.display = "block";
      this.recordText.select();
      pressed.textContent = "請手動複製";
    }
  }

  /** The end-of-run damage table: every weapon, awakening and soldier type, with time in play and DPS. */
  private renderStats(): void {
    const s = this.session;
    const night = s.throne.record(s.xp.level);
    // (On the throne it is the other side's damage that counts.)
    if (night) {
      harmTable(this.statsBox, night, this.portraits);
      return;
    }
    const told = s.tale.record();
    if (told) return lastPage(this.statsBox, told, this.portraits);
    meterTable(this.statsBox, s);
    const table = s.sand.record(s.elapsed);
    if (table) lineupOf(this.statsBox, table, this.portraits);
  }

  /**
   * The run is over and the end panel is up: after the death animation had time to play, or at once
   * on a retreat (nothing to watch).
   */
  private get ended(): boolean {
    const s = this.session;
    return (
      !this.watching &&
      (s.state === "dead" || s.state === "won") &&
      (s.hasRetreated || s.deadFor >= GAME_OVER_DELAY)
    );
  }

  /** Boss countdown, the toughest enemy's health bar and stage announcements. */
  private updateStage(): void {
    const s = this.session;
    const bossIn = s.ring.inside || s.rift.inside || s.tale.on ? 0 : s.bossIn;
    // The army waits outside: there is nothing for its buttons to do.
    this.root.classList.toggle("armyless", s.rift.inside || s.arena.alone || (s.tale.on && !s.tale.led));
    this.root.classList.toggle("taleside", s.tale.on);
    this.root.classList.toggle("yardside", s.yard.on);
    this.root.classList.toggle("ringside", s.arena.inside);
    this.root.classList.toggle("throneside", s.throne.on);
    this.root.classList.toggle("sandside", s.sand.on);
    this.root.classList.toggle("raidside", s.raid.on);
    this.root.classList.toggle("planning", s.sand.on && s.state === "levelup");
    this.countdown.style.display = bossIn > 0 ? "" : "none";
    // Who comes is worth words only once it is near.
    const time = clock(Math.ceil(bossIn));
    const soon = bossIn <= (s.march.leftAt(s.elapsed) > 0 ? CAMP_BREAKS : BOSS_SOON);
    this.countdown.classList.toggle("soon", soon);
    this.countdown.title = s.countdownLabel;
    this.set(this.countdownText, "countdown", soon ? `${s.countdownLabel} ${time}` : time);

    const bar = s.bossBar();
    this.bossBar.style.display = bar ? "block" : "none";
    if (bar && !this.bossShown) replay(this.bossBar, "enter");
    this.bossShown = bar !== null;
    if (bar) {
      this.set(this.bossName, "bossName", bar.name);
      this.set(this.bossStatus, "bossStatus", bar.status);
      this.bossFill.style.width = `${Math.max(0, bar.hp / bar.maxHp) * 100}%`;
      this.bossBar.classList.toggle("boss", bar.boss);
      this.bossBar.classList.toggle("warded", bar.invulnerable);
    }
    this.tower.update();
    this.way.update();
    this.ring.update();
    this.watch.update();
    this.omen.update();
    this.ploy.update();
    this.riftHud.update();
    this.taleHud.update();
    this.letterHud.update(s);
    this.frostHud.update();
    this.colossus.update();
    this.offerCard.update(s.generals, s.challenge, s.state === "playing");
    this.updateBossPointers();

    const showing = s.time < s.announceUntil && s.announcement !== "";
    const text = showing ? s.announcement : "";
    if (text !== "" && this.shown.get("announce") !== text) replay(this.announce, "slam");
    this.set(this.announce, "announce", text);
    // (While one chooses, time stands still: it would shine through behind the title, and comes back after.)
    const clear = showing && s.state !== "levelup";
    this.announce.style.opacity = clear ? String(Math.min(1, (s.announceUntil - s.time) / 0.6)) : "0";
  }

  /**
   * Arrows on the screen edge toward every elite and boss off screen (bosses first): gold and
   * large for bosses, crimson for elites, with a glow behind, the name and distance inward of it,
   * a ping when one first appears and a faster pulse once it is about to walk into view.
   * The camera is a fixed-angle orthographic one: screen-right is world +X and screen-down is world +Z,
   * shortened by how flat it looks at the ground.
   */
  private updateBossPointers(): void {
    const s = this.session;
    if (s.time < this.lastTime) {
      this.pinged.clear();
      this.dropsPinged.clear();
    }
    this.lastTime = s.time;
    const hero = s.hero.position;
    // A window with no size (a background tab) has no edge to point from.
    const sized = window.innerWidth > 0 && window.innerHeight > 0;
    // In another world nothing of the field is anywhere to point at.
    const playing = s.state === "playing" && sized && !s.rift.inside;
    const threats = playing ? s.threats() : [];
    const spots =
      Number(s.tower.phase === "gate") +
      Number(s.legacy.pointed) +
      Number(s.vendetta.pointed) +
      Number(s.mounts.kneeling !== null) +
      Number(s.generals.offer !== null) +
      Number(s.rift.phase === "open") +
      Number(s.frost.refuge !== null);
    const drops = playing ? s.chests.count + s.relics.count + spots : 0;
    const { x, z, metres, flat } = this.sight();
    const across = window.innerHeight / metres;
    const halfW = window.innerWidth / 2;
    const halfH = window.innerHeight / 2;
    const lens: Lens = { x, z, across, away: across * flat, halfW, halfH };
    // Stop at the UI's edge margins (wider on phones), below the timer and boss bar and above
    // the HP bar, measured from the screen centre.
    const box = threats.length > 0 || drops > 0 || (playing && s.raid.on) ? this.pointerBox() : null;
    let used = 0;
    const placed: { x: number; y: number }[] = [];
    for (const t of threats) {
      if (used === MAX_POINTERS || !box) break;
      const dx = (t.x - x) * lens.across;
      const dy = (t.z - z) * lens.away;
      const out = Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH);
      if (out <= POINTER_SHOW) continue;
      const { x: px, y: py } = edgePoint(box, halfW, halfH, dx, dy);
      if (placed.some((q) => Math.hypot(q.x - px, q.y - py) < POINTER_CROWD)) continue;
      placed.push({ x: px, y: py });
      const p = this.pointers[used++];
      const len = Math.hypot(dx, dy) || 1;
      p.root.style.display = "block";
      p.root.style.transform = `translate(${px}px, ${py}px)`;
      p.arrow.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dx, -dy)}rad)`;
      p.label.style.transform = `translate(-50%, -50%) translate(${(-dx / len) * POINTER_LABEL}px, ${(-dy / len) * POINTER_LABEL}px)`;
      p.root.classList.toggle("boss", t.boss);
      p.root.classList.toggle("near", out < POINTER_NEAR);
      if (p.uid !== t.uid) {
        p.uid = t.uid;
        p.root.classList.remove("ping");
        if (!this.pinged.has(t.uid)) {
          this.pinged.add(t.uid);
          replay(p.root, "ping");
        }
      }
      const meters = Math.round(Math.hypot(t.x - hero.x, t.z - hero.z));
      this.set(p.label, `bossPointer${used}`, `${t.name} ${meters}m`);
    }
    for (let k = used; k < MAX_POINTERS; k++) {
      const p = this.pointers[k];
      p.root.style.display = "none";
      p.uid = -1;
    }
    this.watch.point(box, placed, lens);
    this.updateDropPointers(box, placed, lens);
  }

  /**
   * Small, quiet arrows toward what lies off screen to be picked up: every relic, then the nearest
   * chests (decision 59). No label or pulse, and they give way to any boss pointer standing where
   * they would.
   */
  private updateDropPointers(box: PointerBox | null, placed: { x: number; y: number }[], lens: Lens): void {
    const { chests, relics, tower, legacy, vendetta, mounts, generals, rift, frost } = this.session;
    const { halfW, halfH } = lens;
    const off: OffScreenDrop[] = [];
    /** Note thing `k` of `things` if it is off screen; `relic`: which one it is, if it is one. */
    const note = (
      things: Pick<typeof chests, "x" | "z" | "serial">,
      k: number,
      relic: OffScreenDrop["relic"],
    ) => {
      const dx = (things.x(k) - lens.x) * lens.across;
      const dy = (things.z(k) - lens.z) * lens.away;
      if (Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH) <= POINTER_SHOW) return;
      off.push({ key: `${relic ?? "chest"}:${things.serial(k)}`, relic, dx, dy, d: Math.hypot(dx, dy) });
    };
    if (box) {
      for (let k = 0; k < relics.count; k++) note(relics, k, relics.id(k));
      if (tower.phase === "gate") note({ x: () => tower.x, z: () => tower.z, serial: () => 1 }, 0, "gate");
      if (legacy.pointed && !tower.inside)
        note({ x: () => legacy.x, z: () => legacy.z, serial: () => 1 }, 0, "banner");
      if (vendetta.pointed && !tower.inside)
        note({ x: () => vendetta.x, z: () => vendetta.z, serial: () => 1 }, 0, "rival");
      if (rift.phase === "open")
        note({ x: () => rift.x, z: () => rift.z, serial: () => rift.past.length }, 0, "rift");
      const { refuge } = frost;
      if (refuge && !tower.inside)
        note({ x: () => refuge.x, z: () => refuge.z, serial: () => frost.blizzard.blown }, 0, "fire");
      const beast = mounts.kneeling;
      if (beast) note({ x: () => beast.x, z: () => beast.z, serial: () => mounts.ridden.length }, 0, "mount");
      const { offer } = generals;
      if (offer)
        note({ x: () => offer.x, z: () => offer.z, serial: () => generals.served.length }, 0, "general");
      for (let k = 0; k < chests.count; k++) note(chests, k, null);
    }
    off.sort((a, b) => Number(b.relic !== null) - Number(a.relic !== null) || a.d - b.d);
    let used = 0;
    let toChests = 0;
    for (const { key, relic, dx, dy, d } of off) {
      if (used === MAX_DROP_POINTERS || !box) break;
      if (!relic && toChests === MAX_CHEST_POINTERS) break;
      const { x: px, y: py } = edgePoint(box, halfW, halfH, dx, dy);
      if (placed.some((q) => Math.hypot(q.x - px, q.y - py) < POINTER_CROWD)) continue;
      placed.push({ x: px, y: py });
      if (!relic) toChests++;
      const p = this.dropPointers[used++];
      p.root.style.display = "block";
      p.root.style.transform = `translate(${px}px, ${py}px)`;
      p.arrow.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dx, -dy)}rad)`;
      p.icon.style.transform = `translate(-50%, -50%) translate(${(-dx / d) * DROP_ICON_INSET}px, ${(-dy / d) * DROP_ICON_INSET}px)`;
      if (p.key !== key) {
        p.key = key;
        p.root.classList.toggle("relic", relic !== null);
        p.icon.src = dropIconUrl(relic);
        p.icon.alt = isSpot(relic) ? SPOTS[relic].name : relic ? RELICS[relic].name : "寶箱";
        p.root.classList.toggle("banner", relic === "banner");
        p.root.classList.toggle("rival", relic === "rival");
        p.root.classList.remove("ping");
        if (!this.dropsPinged.has(key)) {
          this.dropsPinged.add(key);
          replay(p.root, "ping");
        }
      }
    }
    for (let k = used; k < MAX_DROP_POINTERS; k++) {
      const p = this.dropPointers[k];
      p.root.style.display = "none";
      p.key = "";
    }
    this.pointing = placed.length > 0;
  }

  /** Where the boss pointers may stand: inside the edge margins, between the top rows and the HP bar. */
  private pointerBox(): PointerBox {
    const safe = this.safe.getBoundingClientRect();
    const rows = this.topRows.getBoundingClientRect();
    const hp = this.hpBar.getBoundingClientRect();
    return {
      left: safe.left,
      right: safe.right,
      top: rows.height > 0 ? Math.max(safe.top, rows.bottom) : safe.top,
      bottom: hp.height > 0 ? Math.min(safe.bottom, hp.top) : safe.bottom,
      panels: [this.synergies.root, this.armyList, this.loadout.root, this.formation, this.colossus.root].map(
        (panel) => panel.getBoundingClientRect(),
      ),
    };
  }

  private updateArmy(): void {
    const { army, generals } = this.session;
    const { id, rank } = generals;
    const key = `${id}:${rank},${army.list.map((x) => `${x.uid}:${x.star}`).join(",")}`;
    if (key !== this.armyKey) {
      this.armyKey = key;
      this.armyList.replaceChildren();
      this.generalRow = id ? this.generalTile(id, rank) : null;
      this.armyRows = army.list.map((soldier) => {
        const { def, star } = soldier;
        const tile = el(this.armyList, "div", "ui-soldier");
        tile.dataset.faction = def.faction;
        const likeness = { kind: "soldier", id: soldier.type, star } as const;
        portrait(el(tile, "span", "ui-soldier-face"), this.portraits, likeness, "ui-soldier-icon");
        el(tile, "span", "ui-soldier-stars", "★".repeat(star));
        const fill = el(el(tile, "div", "ui-soldier-hp"), "div", "ui-soldier-hp-fill");
        const status = el(tile, "span", "ui-soldier-status");
        // Its name and the traits its stars have brought, in words: on pointing at it.
        const tip = el(tile, "div", "ui-soldier-tip");
        el(tip, "b", "", def.name);
        for (const trait of STAR_TRAITS[soldier.type].slice(0, star - 1)) el(tip, "span", "", trait.name);
        const falls = el(tip, "span", "ui-soldier-falls");
        return { soldier, tile, fill, status, falls };
      });
    }
    const now = this.session.time;
    for (const r of this.armyRows) {
      const { soldier, tile } = r;
      // While it is down the bar shows how much of the wait is over.
      const wait = soldier.respawnAt - soldier.fallenAt;
      const share = soldier.fallen
        ? 1 - Math.max(0, soldier.respawnAt - now) / Math.max(1e-3, wait)
        : soldier.hp / soldier.maxHp;
      r.fill.style.width = `${share * 100}%`;
      tile.classList.toggle("low", !soldier.fallen && share < SOLDIER_LOW);
      tile.classList.toggle("fallen", soldier.fallen);
      tile.classList.toggle("shielded", !soldier.fallen && soldier.shield > 0);
      // Seconds until it stands again.
      const status = soldier.fallen ? String(Math.max(0, Math.ceil(soldier.respawnAt - now))) : "";
      if (r.status.textContent !== status) r.status.textContent = status;
      const falls = fallsText(soldier, army);
      if (r.falls.textContent !== falls) r.falls.textContent = falls;
    }

    const row = this.generalRow;
    if (row) {
      const down = generals.phase === "down";
      const share = down ? generals.recovered : generals.hp;
      row.fill.style.width = `${share * 100}%`;
      row.tile.classList.toggle("low", !down && share < SOLDIER_LOW);
      row.tile.classList.toggle("fallen", down);
      const status = down ? String(Math.max(0, Math.ceil(generals.left))) : "";
      if (row.status.textContent !== status) row.status.textContent = status;
    }

    this.synergies.update(army.synergies(), army.heroEmblem, army.bonds);
    // 衝鋒旗: the ring around the dial fills until the next change of formation sounds the charge.
    const charge = this.session.chargeShare;
    this.formation.style.setProperty("--fill", charge === null ? "" : `${Math.round(charge * 100)}%`);
    this.formation.classList.toggle("primed", charge === 1);
    const { name } = FORMATIONS[army.formation];
    if (this.shown.get("formation") === name) return;
    this.set(this.formationLabel, "formation", name);
    this.formation.title = `陣形：${name}`;
    this.formation.setAttribute("aria-label", `陣形：${name}`);
    this.formation.classList.toggle("spread", army.formation === "spread");
    const icon = hudIcon(army.formation === "spread" ? "spread" : "wall", "ui-dial-icon");
    this.formationIcon.replaceWith(icon);
    this.formationIcon = icon;
  }

  /** The tile of the one in service: like a soldier's, in gold, his rank on top. */
  private generalTile(id: GeneralId, rank: number): NonNullable<GameUi["generalRow"]> {
    const tile = el(this.armyList, "div", "ui-soldier general");
    portrait(el(tile, "span", "ui-soldier-face"), this.portraits, { kind: "general", id }, "ui-soldier-icon");
    el(tile, "span", "ui-soldier-stars", "◆".repeat(rank));
    const fill = el(el(tile, "div", "ui-soldier-hp"), "div", "ui-soldier-hp-fill");
    const status = el(tile, "span", "ui-soldier-status");
    const tip = el(tile, "div", "ui-soldier-tip");
    const { move, creed, text } = GENERALS[id];
    el(tip, "b", "", generalName(id));
    el(tip, "span", "", move);
    el(tip, "span", "", `${creed}：${text}`);
    return { tile, fill, status };
  }

  private renderCards(): void {
    const s = this.session;
    const before = this.shownOffers ?? [];
    this.shownOffers = s.offers;
    const table = s.staked.length;
    // (A floor's and a road's people are fetched by whoever goes there.)
    for (const offer of s.offers) if (recruitsIn([offer]).length > 0) void this.missing?.(offer);
    const opening = s.draft === "startSoldier" || s.draft === "startSkill";
    const recruit = s.draft === "recruit" || s.draft === "startSoldier";
    const chest = s.draft === "chest";
    const evolve = s.draft === "evolve" && s.evolving !== null;
    const corrupt = s.draft === "corrupt";
    const promote = s.draft === "promote";
    const night = s.draft === "edict";
    const tactic = s.draft === "tactic";
    const title = tactic
      ? "獻策！選一條計"
      : night
        ? `${WATCH_NAMES[s.throne.watch]}！選一道魔令`
        : promote
          ? "將星！選一名兵種，直接升一星"
          : s.draft === "fuse"
            ? "融合之核！把滿級的技能融合成一個"
            : s.draft === "rune"
              ? "符文共鳴！選一個被動，直接升到滿級並覺醒"
              : corrupt
                ? `腐化！每接受一項詛咒，本局功勳 +${Math.round(CORRUPTION.merit * 100)}%`
                : s.draft === "startSoldier"
                  ? "起手兵種！額外多送，選擇一名"
                  : s.draft === "startSkill"
                    ? "起手技能！額外多送，選擇一項"
                    : recruit
                      ? "招募！選擇一名兵種"
                      : chest
                        ? `寶箱！${s.offers.length > 1 ? `${s.offers.length} 項技能一起升級` : "一項技能升級"}`
                        : evolve
                          ? evolveTitle(s, s.evolving!)
                          : table > 0
                            ? `加注！${table < s.offers.length ? "收下桌上全部，或再翻一張" : "桌上的牌全是你的"}`
                            : "升級！選擇一項";
    // A word in large, and what to do in small.
    const [word, line = ""] = (towerTitle(s) ?? legacyTitle(s) ?? marchTitle(s) ?? title).split("！");
    this.levelUpTitle.textContent = word;
    this.levelUpLine.textContent = line;
    this.levelUp.classList.toggle("tower", s.draft === "tower");
    this.levelUp.classList.toggle("blessing", s.draft === "blessing");
    this.levelUp.classList.toggle("recruit", recruit);
    this.levelUp.classList.toggle("chest", chest);
    this.levelUp.classList.toggle("evolve", evolve || s.draft === "rune");
    this.levelUp.classList.toggle("corrupt", corrupt);
    this.levelUp.classList.toggle("opening", opening);
    this.levelUp.classList.toggle("promote", promote);
    this.levelUp.classList.toggle("fuse", s.draft === "fuse");
    this.levelUp.classList.toggle("inherit", s.draft === "inherit");
    this.levelUp.classList.toggle("road", s.draft === "road");
    this.levelUp.classList.toggle("rest", s.draft === "rest");
    this.levelUp.classList.toggle("chance", s.draft === "chance");
    this.levelUp.classList.toggle("edict", night);
    this.levelUp.classList.toggle("tactic", tactic);
    this.levelUp.classList.toggle("stakes", table > 0);
    this.levelUp.classList.remove("robbed");
    // The map covers the field up to the clock.
    this.root.classList.toggle("mapping", s.draft === "road");
    this.draftShownAt = performance.now();
    this.turning = null;
    this.renderTools();
    this.cards.replaceChildren();
    s.offers.forEach((offer, i) => {
      const card = draftCard(this.cards, offer, i, s, this.portraits);
      if (table > 0 && offer.kind !== "stake") card.classList.add("on-table");
      // (What lay open already is not dealt again.)
      const was = before[i];
      if (was === offer || (was?.kind === "stake" && was.card === offer)) card.classList.add("lies");
      card.style.animationDelay = `${i * (chest ? GIFT_STAGGER : CARD_STAGGER)}s`;
      card.addEventListener("mouseenter", () => {
        this.sound?.play("uiMove");
        this.lightCard(i);
      });
      card.addEventListener("focus", () => this.lightCard(i));
      card.addEventListener("click", () => {
        // A finger still on the screen from steering must not pick a card that just appeared under it.
        if (performance.now() - this.draftShownAt < TAP_GUARD_MS) return;
        this.pick(i);
      });
    });
    if (s.draft === "road") this.map.show();
    else this.map.hide();
  }

  /** 重演: this card is the one that was taken (-1: nobody knows yet). */
  mark(index: number): void {
    if (this.session.state !== "levelup") return;
    [...this.cards.children].forEach((c, i) => c.classList.toggle("taken", i === index));
    if (index >= 0) this.lightCard(index);
  }

  /** On the map a card and the road to where it leads light up together. */
  private lightCard(index: number): void {
    if (this.session.draft !== "road") return;
    [...this.cards.children].forEach((c, i) => c.classList.toggle("lit", i === index));
    this.map.light(index);
  }

  private pick(index: number): void {
    if (this.session.state !== "levelup" || !this.session.offers[index]) return;
    if (this.banishing) {
      if (!this.session.banish(index)) return;
      this.banishing = false;
      this.sound?.play("uiPause");
      return;
    }
    if (this.awaitModel(index) || this.turnOver(index)) return;
    if (this.session.draft === "road") {
      // The hero walks there first.
      const { offers } = this.session;
      if (!this.map.walks) this.sound?.play("marchDrum");
      this.map.go(index, () => this.session.offers === offers && this.session.choose(index));
      return;
    }
    if (this.session.offers[index].kind !== "stake") this.sound?.play("uiPick");
    this.session.choose(index);
  }

  /**
   * 蓋牌: the card is turned over and lies open for a moment before it is taken; pressing it again takes it
   * at once. 加注: it joins those on the table, or takes them all. While it turns nothing else can be picked.
   * Returns whether that is what is going on.
   */
  private turnOver(index: number): boolean {
    const { offers } = this.session;
    const offer = offers[index];
    if (this.turning) return !(this.turning.open && this.turning.index === index);
    if (offer.kind !== "gamble" && offer.kind !== "stake") return false;
    const turning = { index, open: false };
    this.turning = turning;
    this.sound?.play("uiMove");
    const card = this.cards.children[index];
    if (offer.kind === "gamble")
      for (const c of this.cards.children) c.classList.toggle("passed", c !== card);
    card.classList.add("turning");
    this.renderTools();
    let { read } = TURN;
    if (offer.kind === "stake") read = offer.card ? RAISED.read : RAISED.robbed;
    setTimeout(() => {
      if (this.turning !== turning) return;
      const focused = document.activeElement === card;
      const turn = [index, this.session, this.portraits] as const;
      const open =
        offer.kind === "stake"
          ? turnedStake(this.cards, offer, ...turn)
          : turnedCard(this.cards, offer, ...turn);
      open.addEventListener("click", () => this.pick(index));
      card.replaceWith(open);
      if (focused) open.focus();
      turning.open = true;
      if (offer.kind === "gamble") this.sound?.play(offer.prize ? "diceSix" : "diceLand");
      else if (offer.card) this.sound?.play("cardTurn");
      else this.robbed();
    }, TURN.edge);
    setTimeout(() => {
      if (this.turning === turning && this.session.offers === offers) this.pick(index);
    }, TURN.edge + read);
    return true;
  }

  /** 加注: it was the joker, and the cards on the table go. */
  private robbed(): void {
    this.levelUp.classList.add("robbed");
    this.levelUpTitle.textContent = "鬼牌";
    this.levelUpLine.textContent = "桌上的牌全部沒收";
    this.sound?.play("jokerLaughs");
  }

  /** 加注: turn the card that lies face down. */
  private raise(): void {
    if (performance.now() - this.draftShownAt < TAP_GUARD_MS) return;
    const index = this.session.offers.findIndex((o) => o.kind === "stake");
    if (index >= 0 && !this.turning) this.pick(index);
  }

  /**
   * A soldier or a tower floor picked before its models have arrived (a slow connection): the card
   * says so and is taken as soon as they are in. The draft has stopped the world, so nothing is missed.
   */
  private awaitModel(index: number): boolean {
    const offers = this.session.offers;
    const offer = offers[index];
    const card = this.cards.children[index];
    if (card.classList.contains("fetching")) return true;
    const loading = this.missing?.(offer);
    if (!loading) return false;
    for (const c of this.cards.children) c.classList.toggle("fetching", c === card);
    void loading.then(() => {
      const waiting = card.classList.contains("fetching");
      card.classList.remove("fetching");
      if (waiting && this.session.offers === offers) this.pick(index);
    });
    return true;
  }

  /** A chest's upgrades leave nothing to choose, nor do the cards on 加注's table: one press takes them all. */
  private takeAll(): void {
    const { draft, staked } = this.session;
    // (Of 奇遇 what came of it is one card, and there is nothing to do but go on.)
    const read = draft === "chance" && this.session.offers.length === 1;
    if (draft !== "chest" && !read && staked.length === 0) return;
    if (this.turning || performance.now() - this.draftShownAt < TAP_GUARD_MS) return;
    this.pick(0);
  }

  private reroll(): void {
    if (this.turning || !this.session.reroll()) return;
    this.banishing = false;
    this.sound?.play("uiMove");
  }

  private toggleBanish(): void {
    const s = this.session;
    if (this.turning || (!this.banishing && !s.offers.some((_, i) => s.canBanish(i)))) return;
    this.banishing = !this.banishing;
    this.sound?.play("uiMove");
    this.renderTools();
  }

  /** Reroll and banish buttons (only once the camp has unlocked them), and the banish mode. */
  private renderTools(): void {
    const s = this.session;
    const { rerolls, banishes } = s.boosts;
    const chest = s.draft === "chest";
    const table = s.staked.length;
    const gift = chest || table > 0;
    // (Neither a road nor a night in the camp comes out of a bag, nor whom one meets or what a master decrees.)
    const drawn = !["road", "rest", "chance", "edict", "tactic"].includes(s.draft);
    this.tools.style.display = gift || (drawn && (rerolls > 0 || banishes > 0)) ? "flex" : "none";
    this.takeButton.style.display = gift ? "" : "none";
    keyLabel(this.takeButton, table > 0 ? `收下 ${table} 張` : "收下", "Enter");
    this.takeButton.disabled = this.turning !== null;
    this.rerollButton.style.display = rerolls > 0 && !chest ? "" : "none";
    toolLabel(this.rerollButton, MENU_ICONS.dice, `重抽 ×${s.rerolls}`, "R", "X");
    this.rerollButton.disabled = !s.canReroll;
    this.banishButton.style.display = banishes > 0 && !chest ? "" : "none";
    toolLabel(
      this.banishButton,
      MENU_ICONS.banish,
      this.banishing ? "取消放逐" : `放逐 ×${s.banishes}`,
      "B",
      "Y",
    );
    this.banishButton.disabled = !this.banishing && !s.offers.some((_, i) => s.canBanish(i));
    this.banishButton.classList.toggle("danger", this.banishing);
    this.levelUp.classList.toggle("banishing", this.banishing);
    this.levelUpHint.textContent = this.banishing ? "選擇要放逐的卡：本局不再出現" : "";
  }

  /** Red flash when the hero is hurt, a pulse while HP is low, a pop every hundred kills. */
  private updateFeedback(): void {
    const s = this.session;
    const hero = s.hero;
    // (Whoever begins a run with less than the last one ended with has not been hurt.)
    const wentOn = this.feltAt > 0 && s.elapsed >= this.feltAt;
    this.feltAt = s.elapsed;
    if (wentOn && hero.hp < this.lastHp - 0.5 && s.state === "playing") replay(this.vignette, "hit");
    this.lastHp = hero.hp;
    this.vignette.classList.toggle("low", hero.alive && hero.hp / hero.maxHp < (s.school?.alarm ?? LOW_HP));
    const pop = Math.floor(s.kills / KILL_POP);
    if (pop > this.lastKillPop) replay(this.kills, "pop");
    this.lastKillPop = pop;
  }

  private again(): void {
    if (!this.ended) return;
    this.sound?.play("uiPick");
    this.end.again();
  }

  private toCamp(): void {
    if (!this.ended) return;
    this.sound?.play("uiMove");
    this.end.camp();
  }

  /** Write text only when it changed, to avoid needless layout work every frame. */
  private set(target: HTMLElement, key: string, text: string): void {
    if (this.shown.get(key) === text) return;
    this.shown.set(key, text);
    target.textContent = text;
  }
}

/** The soldiers `offers` would recruit. */
export function recruitsIn(offers: readonly Offer[]): SoldierId[] {
  return offers.flatMap((o) =>
    o.kind === "recruit" || (o.kind === "inherit" && o.what === "soldier") ? [o.id] : [],
  );
}

/** A draft tool: its picture, what it does and how often, and its key. */
function toolLabel(target: HTMLElement, art: PixelArt, text: string, key: string, pad: string): void {
  keyLabel(target, text, key, pad);
  target.prepend(artImage(art, "chip-icon"));
}
