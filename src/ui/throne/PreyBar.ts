import { HEROES, type HeroId } from "../../content/heroes";
import { THRONE, WATCH_NAMES } from "../../content/throne";
import { SUN_ICON } from "../../content/throneIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { WEAPONS, type WeaponId } from "../../content/upgrades";
import type { Session } from "../../game/Session";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";
import { clock, el } from "../dom";
import { iconImage } from "../LoadoutBar";

/** Below this share of his HP the bar throbs. */
const LOW = 0.3;
/** The sun is near: the clock turns gold (s). */
const DAWN_SOON = 30;

/** The icon weapon `id` has now, by what it has become. */
export function weaponIcon(session: Session, id: WeaponId): string {
  const fused = session.fusedSkill(id);
  if (fused) return `x:${fused}`;
  const form = session.evolvedForm(id);
  return form ? `f:${id}:${form}` : `w:${id}`;
}

/**
 * 換你當魔王, on top: whom one is after, how much life he has left and what he fights with by now, and under it
 * the night, which runs out toward the sun.
 */
export class PreyBar {
  private readonly root: HTMLDivElement;
  private readonly face: HTMLDivElement;
  private readonly name: HTMLElement;
  private readonly level: HTMLElement;
  private readonly fill: HTMLDivElement;
  private readonly late: HTMLDivElement;
  private readonly hp: HTMLSpanElement;
  private readonly arms: HTMLSpanElement;
  private readonly watch: HTMLSpanElement;
  private readonly hours: HTMLElement[];
  private readonly night: HTMLDivElement;
  private readonly left: HTMLSpanElement;
  private who: HeroId | null = null;
  private carried = "";
  private readonly shown = new Map<HTMLElement, string>();

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
  ) {
    this.root = el(parent, "div", "throne-top");
    const prey = el(this.root, "div", "throne-prey");
    this.face = el(prey, "div", "throne-face");
    const body = el(prey, "div", "throne-body");
    const head = el(body, "div", "throne-head");
    this.name = el(head, "b", "throne-name");
    this.level = el(head, "span", "throne-level");
    this.arms = el(head, "span", "throne-arms");
    const life = el(body, "div", "throne-life");
    this.late = el(life, "div", "throne-life-late");
    this.fill = el(life, "div", "throne-life-fill");
    this.hp = el(life, "span", "throne-life-text");
    this.night = el(this.root, "div", "throne-night");
    this.watch = el(this.night, "span", "throne-watch");
    const row = el(this.night, "div", "throne-hours");
    row.append(artImage(MENU_ICONS.moon, "throne-moon", "夜"));
    this.hours = Array.from({ length: THRONE.watches }, () => el(el(row, "i", ""), "b", ""));
    row.append(artImage(SUN_ICON, "throne-sun", "天亮"));
    this.left = el(this.night, "span", "throne-left");
    this.night.title = "撐到天亮，就是他贏了";
  }

  update(): void {
    const { session } = this;
    const { hero, throne, xp, heroId } = session;
    if (this.who !== heroId) {
      this.who = heroId;
      this.face.replaceChildren();
      portrait(this.face, this.portraits, { kind: "hero", id: heroId });
      this.set(this.name, HEROES[heroId].name);
    }
    this.set(this.level, `Lv ${xp.level}`);
    const share = Math.max(0, hero.hp / hero.maxHp);
    this.fill.style.width = this.late.style.width = `${share * 100}%`;
    this.set(this.hp, String(Math.ceil(hero.hp)));
    this.root.classList.toggle("low", share < LOW && share > 0);
    this.root.classList.toggle("sealed", throne.sealed);
    this.carry();
    this.set(this.watch, WATCH_NAMES[throne.watch]);
    this.hours.forEach((bar, k) => {
      const gone = Math.min(1, Math.max(0, throne.hour * THRONE.watches - k));
      bar.style.width = `${gone * 100}%`;
    });
    this.set(this.left, clock(Math.ceil(throne.left)));
    this.night.classList.toggle("soon", throne.left < DAWN_SOON);
  }

  /** What he fights with, as icons. */
  private carry(): void {
    const icons = [...this.session.weaponLevels().keys()].map(
      (id) => [id, weaponIcon(this.session, id)] as const,
    );
    const key = icons.map(([, icon]) => icon).join(" ");
    if (key === this.carried) return;
    this.carried = key;
    this.arms.replaceChildren(...icons.map(([id, icon]) => iconImage(icon, "throne-arm", WEAPONS[id].name)));
  }

  private set(target: HTMLElement, text: string): void {
    if (this.shown.get(target) === text) return;
    this.shown.set(target, text);
    target.textContent = text;
  }
}
