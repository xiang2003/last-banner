import type { PixelArt } from "../content/icons";
import { CAMERA_ICON } from "../content/photoIcons";
import type { SoundSink } from "../feel/Feel";
import type { Pose, Sight } from "../render/FollowCamera";
import { artImage } from "./art";
import { button, el } from "./dom";

/** The nearest the camera comes (share of what is seen otherwise). It draws back no further than ever. */
const NEAREST = 0.3;
/** So far from the hero its middle may go (m): a picture of the fight, and no look at what lies ahead. */
const REACH = 5;
/** A step of the buttons. */
const STEP = 0.8;
/** So fast the stick moves it, at its widest (m/s), and so much of a second a key is worth. */
const PAN = 7;
const KEY = 0.09;
const WAYS: Readonly<Record<string, { x: number; z: number }>> = {
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
};
/** The print lies so long in the corner (ms). */
const SHOWN = 2600;

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

type Spot = Readonly<{ x: number; z: number }>;

/** `pose`, drawn by (`right`, `down`) metres of the picture, around `hero`. */
export function panned(pose: Pose, right: number, down: number, flat: number, hero: Spot): Pose {
  return {
    ...pose,
    x: clamp(pose.x - right, hero.x - REACH, hero.x + REACH),
    z: clamp(pose.z - down / flat, hero.z - REACH, hero.z + REACH),
  };
}

/** `pose`, with `by` times as much in the picture. */
export function zoomed(pose: Pose, by: number): Pose {
  return { ...pose, zoom: clamp(pose.zoom * by, NEAREST, 1) };
}

/** 留影: the world stands still, the camera is the player's, and what they see becomes a picture. */
export class PhotoMode {
  private readonly bar: HTMLDivElement;
  private readonly letters: HTMLButtonElement;
  private pose: Pose | null = null;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** Whether the line with the names is to be on it. */
  titled = true;
  /** The next picture drawn is the one. */
  due = false;

  constructor(
    private readonly app: HTMLElement,
    private readonly camera: {
      sight(): Sight;
      hero(): Spot;
      perMetre(): number;
      hold(pose: Pose | null): void;
    },
    private readonly sound?: SoundSink,
  ) {
    this.bar = el(app, "div", "photo");
    const field = el(this.bar, "div", "photo-field");
    const tools = el(this.bar, "div", "photo-tools");
    button(tools, "photo-tool", "返回", () => this.leave(), "Esc");
    this.tool(tools, "−", "拉遠", () => this.nearer(1 / STEP));
    button(tools, "photo-shutter", "", () => this.shoot()).append(
      artImage(CAMERA_ICON satisfies PixelArt, "photo-icon", "拍下來"),
    );
    this.tool(tools, "+", "拉近", () => this.nearer(STEP));
    this.letters = this.tool(tools, "字", "圖上要不要有名字與戰況", () => this.title());
    this.letters.classList.add("on");
    this.bar.style.display = "none";

    field.addEventListener("pointerdown", (e) => {
      field.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    field.addEventListener("pointermove", (e) => this.drag(e));
    for (const over of ["pointerup", "pointercancel"] as const)
      field.addEventListener(over, (e) => this.fingers.delete(e.pointerId));
    field.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.nearer(Math.exp(e.deltaY * 0.0012));
      },
      { passive: false },
    );
    // (Before anybody else hears of it: Esc leads back to the pause panel, not into the fight.)
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.on) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (e.code in WAYS) this.steer(KEY, WAYS[e.code]);
        else if (e.code === "Equal" || e.code === "NumpadAdd") this.nearer(STEP);
        else if (e.code === "Minus" || e.code === "NumpadSubtract") this.nearer(1 / STEP);
        else if (e.repeat) return;
        else if (e.code === "Escape") this.leave();
        else if (e.code === "Enter" || e.code === "Space") this.shoot();
        else if (e.code === "KeyC") this.title();
      },
      true,
    );
  }

  get on(): boolean {
    return this.pose !== null;
  }

  enter(): void {
    const { x, z } = this.camera.sight();
    this.bar.style.display = "";
    this.app.classList.add("posing");
    this.turn({ x, z, zoom: 1 });
  }

  leave(): void {
    this.sound?.play("uiMove");
    this.pose = null;
    this.due = false;
    this.fingers.clear();
    this.camera.hold(null);
    this.app.classList.remove("posing");
    this.bar.style.display = "none";
  }

  /** `dt` seconds of a stick pushed like this. */
  steer(dt: number, { x, z }: Spot): void {
    const { pose, camera } = this;
    if (!pose || (x === 0 && z === 0)) return;
    const { flat } = camera.sight();
    const by = PAN * pose.zoom * dt;
    this.turn(panned(pose, -x * by, -z * by * flat, flat, camera.hero()));
  }

  /** The picture that was asked for, laid in the corner for a moment. */
  show(picture: HTMLCanvasElement): void {
    this.due = false;
    this.bar.querySelector(".photo-print")?.remove();
    const print = el(this.bar, "div", "photo-print");
    print.append(picture);
    setTimeout(() => print.remove(), SHOWN);
  }

  private tool(parent: HTMLElement, sign: string, title: string, onClick: () => void): HTMLButtonElement {
    const made = button(parent, "photo-tool", sign, onClick);
    made.title = title;
    return made;
  }

  private nearer(by: number): void {
    if (this.pose) this.turn(zoomed(this.pose, by));
  }

  private title(): void {
    this.titled = !this.titled;
    this.letters.classList.toggle("on", this.titled);
    this.sound?.play("uiMove");
  }

  private shoot(): void {
    this.sound?.play("scrollSeal");
    this.due = true;
  }

  private turn(pose: Pose): void {
    this.pose = pose;
    this.camera.hold(pose);
  }

  private drag(e: PointerEvent): void {
    const { fingers, pose, camera } = this;
    const was = fingers.get(e.pointerId);
    if (!was || !pose) return;
    const others = [...fingers].filter(([id]) => id !== e.pointerId).map(([, at]) => at);
    const now = { x: e.clientX, y: e.clientY };
    fingers.set(e.pointerId, now);
    const per = camera.perMetre() * fingers.size;
    const next = panned(
      pose,
      (now.x - was.x) / per,
      (now.y - was.y) / per,
      camera.sight().flat,
      camera.hero(),
    );
    const [other] = others;
    const apart = (at: { x: number; y: number }) => Math.max(1, Math.hypot(at.x - other.x, at.y - other.y));
    this.turn(other ? zoomed(next, apart(was) / apart(now)) : next);
  }
}
