import { SPOTS } from "../../content/campGround";
import { POST_IDS, POSTS, RAID, WATCH_NAMES, WAYS_IN } from "../../content/raid";
import { FIRE_ICON } from "../../content/raidIcons";
import type { Place } from "../../game/raid/Place";
import type { Session } from "../../game/Session";
import { artImage } from "../art";
import { el } from "../dom";
import { edgePoint, type PointerBox } from "../edgePointer";
import type { Lens } from "../GameUi";

/** At most so many arrows at the edge, and how near one another they may stand (px). */
const ARROWS = 5;
const CROWD = 46;
/** Farther out than this share of half the picture something is not in sight. */
const OUT = 0.94;
/** The icon stands so far inward of its arrow (px). */
const INWARD = 22;
/** The fire is as good as out below this. */
const LOW = 0.35;

interface Gauge {
  place: Place;
  root: HTMLElement;
  /** What is written there now. */
  shown: string;
}

/** What one wants to know of a night: which watch it is, how the fire burns, and how every place stands. */
export class RaidHud {
  private readonly root: HTMLDivElement;
  private readonly watches: HTMLElement[];
  private readonly fire: HTMLElement;
  private readonly posts: Gauge[];
  private readonly arrows: { root: HTMLElement; head: HTMLElement; icons: HTMLElement[]; shown: number }[];
  private burns = "";
  private night = "";

  constructor(
    parent: HTMLElement,
    under: HTMLElement,
    private readonly session: Session,
  ) {
    this.root = el(parent, "div", "raid-hud");
    under.after(this.root);
    const night = el(this.root, "div", "raid-night");
    this.watches = WATCH_NAMES.map((name) => {
      const one = el(night, "span", "raid-watch");
      one.title = name;
      return one;
    });
    const row = el(this.root, "div", "raid-row");
    this.fire = el(row, "span", "raid-fire");
    this.fire.append(artImage(FIRE_ICON, "raid-fire-art", "營火"));
    el(el(this.fire, "span", "raid-bar"), "span", "raid-bar-fill");
    this.posts = session.raid.posts.map((place) => {
      const { place: name, name: who, does } = POSTS[place.id!];
      const root = el(row, "span", "raid-post");
      root.title = `${name}　${who}・${does}`;
      root.append(artImage(SPOTS[place.id!].art, "raid-post-art", name));
      el(el(root, "span", "raid-bar"), "span", "raid-bar-fill");
      return { place, root, shown: "" };
    });
    this.arrows = Array.from({ length: ARROWS }, () => {
      const root = el(parent, "div", "raid-arrow");
      const head = el(root, "div", "raid-arrow-head");
      // (One of them is shown: a place's, the fire's, or none: then they are about to come in there.)
      const icons = [...POST_IDS.map((id) => SPOTS[id].art), FIRE_ICON].map((art) => {
        const icon = artImage(art, "raid-arrow-icon");
        icon.style.display = "none";
        root.append(icon);
        return icon;
      });
      return { root, head, icons, shown: -1 };
    });
  }

  update(): void {
    const { raid } = this.session;
    if (!raid.on) return;
    const { watch, fire } = raid;
    const gone = Math.round((100 * (raid.t - watch * RAID.watch)) / RAID.watch);
    const night = `${watch}:${gone}`;
    if (night !== this.night) {
      this.night = night;
      this.watches.forEach((one, k) => {
        one.style.setProperty("--gone", `${k < watch ? 100 : k > watch ? 0 : gone}%`);
        one.classList.toggle("now", k === watch);
      });
    }
    const burns = `${Math.ceil(fire.hp * 100)}:${raid.alarmed(fire)}`;
    if (burns !== this.burns) {
      this.burns = burns;
      this.fire.style.setProperty("--hp", `${Math.ceil(fire.hp * 100)}%`);
      this.fire.classList.toggle("low", fire.hp < LOW);
      this.fire.classList.toggle("alarm", raid.alarmed(fire));
      this.fire.title = `營火還剩 ${Math.ceil(fire.hp * 100)}%`;
    }
    for (const gauge of this.posts) {
      const { place, root } = gauge;
      const shown = `${place.there}:${Math.ceil(place.hp * 100)}:${raid.alarmed(place)}:${place.beside}`;
      if (shown === gauge.shown) continue;
      gauge.shown = shown;
      root.style.display = place.there ? "" : "none";
      root.style.setProperty("--hp", `${Math.ceil(place.hp * 100)}%`);
      root.classList.toggle("worn", place.hp < 0.66);
      root.classList.toggle("bad", place.hp < 0.33);
      root.classList.toggle("lost", !place.stands);
      root.classList.toggle("alarm", raid.alarmed(place));
      root.classList.toggle("beside", place.beside);
    }
  }

  /** Arrows at the edge: to whatever is being torn at out of sight, and to where they will come in. */
  point(box: PointerBox | null, placed: { x: number; y: number }[], lens: Lens): void {
    const { raid } = this.session;
    let used = 0;
    if (box && raid.phase === "night") {
      const needs = raid.places
        .map((place, k) => ({ x: place.x, z: place.z, icon: k, hp: place.hp, on: raid.alarmed(place) }))
        .filter(({ on }) => on)
        .toSorted((a, b) => a.hp - b.hp);
      const ways = raid.signs.map((way) => ({ ...WAYS_IN[way].to, icon: -1 }));
      for (const { x, z, icon } of [...needs, ...ways]) {
        if (used === ARROWS) break;
        const dx = (x - lens.x) * lens.across;
        const dy = (z - lens.z) * lens.away;
        if (Math.max(Math.abs(dx) / lens.halfW, Math.abs(dy) / lens.halfH) <= OUT) continue;
        const at = edgePoint(box, lens.halfW, lens.halfH, dx, dy);
        if (placed.some((q) => Math.hypot(q.x - at.x, q.y - at.y) < CROWD)) continue;
        placed.push(at);
        const arrow = this.arrows[used++];
        const far = Math.hypot(dx, dy) || 1;
        arrow.root.style.display = "block";
        arrow.root.style.transform = `translate(${at.x}px, ${at.y}px)`;
        arrow.head.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dx, -dy)}rad)`;
        if (icon >= 0)
          arrow.icons[icon].style.transform =
            `translate(-50%, -50%) translate(${(-dx / far) * INWARD}px, ${(-dy / far) * INWARD}px)`;
        if (icon === arrow.shown) continue;
        arrow.shown = icon;
        arrow.root.classList.toggle("sign", icon < 0);
        arrow.icons.forEach((one, k) => (one.style.display = k === icon ? "" : "none"));
      }
    }
    for (const { root } of this.arrows.slice(used))
      if (root.style.display !== "none") root.style.display = "none";
  }
}
