import { Pad, type PadButton, type PadState } from "../game/Pad";
import { PadNav } from "./padNav";

/** What is on the screen, as far as a pad's buttons go. */
export type PadScene =
  "field" | "throne" | "walk" | "draft" | "sand" | "pause" | "photo" | "den" | "table" | "replay" | "menu";

/** The key each button stands for, where it is not for the menus' marked button. */
const KEYS: Readonly<Record<PadScene, Partial<Record<PadButton, string>>>> = {
  field: { a: "Space", b: "KeyX", x: "KeyF", y: "KeyT", start: "Escape" },
  // (換你當魔王: the shoulders go along the hand, A puts down what is held, B lays it back.)
  throne: {
    a: "Enter",
    b: "KeyQ",
    x: "KeyX",
    y: "Digit6",
    lb: "BracketLeft",
    rb: "BracketRight",
    start: "Escape",
  },
  walk: { a: "KeyE", b: "Escape", start: "Enter" },
  draft: { x: "KeyR", y: "KeyB", start: "Enter" },
  // (沙盤推演: one goes from square to square; the shoulders sell whoever is held and set everybody up.)
  sand: { b: "KeyQ", x: "KeyD", y: "KeyF", lb: "KeyE", rb: "KeyR", back: "Space", start: "Escape" },
  pause: { b: "Escape", start: "Escape" },
  // (The stick moves the camera, the shoulders bring it closer and back.)
  photo: { a: "Enter", b: "Escape", x: "KeyC", lb: "Minus", rb: "Equal", start: "Escape" },
  // (The shoulders go from table to table; X slaps the pachinko machine, Y asks for another prize.)
  den: { b: "Escape", x: "KeyX", y: "KeyC", lb: "KeyQ", rb: "KeyE", start: "Enter" },
  // (The stick steers what is on the table.)
  table: { a: "Enter", b: "Escape", start: "Enter" },
  // (Back and on by ten seconds with the shoulders; X: how fast, Y: on to the next moment.)
  replay: {
    a: "Space",
    b: "Escape",
    x: "KeyX",
    y: "KeyN",
    lb: "ArrowLeft",
    rb: "ArrowRight",
    start: "Space",
  },
  menu: { b: "Escape", start: "Enter", lb: "ArrowLeft", rb: "ArrowRight" },
};
/** Where the stick steers something, and does not go from button to button. */
const STEERS: ReadonlySet<PadScene> = new Set<PadScene>([
  "field",
  "throne",
  "walk",
  "photo",
  "table",
  "replay",
]);
const BUTTONS = Object.keys({ a: 0, b: 0, x: 0, y: 0, lb: 0, rb: 0, back: 0, start: 0 }) as PadButton[];
/** How far a list goes in a second with the other stick pushed all the way (px). */
const SCROLLS = 900;
/** A button does nothing on a screen that came up less than this ago (s): it was meant for the one before. */
const SETTLES = 0.35;

interface PadHost {
  root: HTMLElement;
  scene(): PadScene;
  /** The pad to listen to now. */
  read(): PadState | null;
}

/** Which of several pads is played with: the one a button was pressed on last. */
let own = -1;

/** The pad to listen to (the browser tells of none until one of its buttons was pressed). */
export function padInHand(): Gamepad | null {
  const pads = (navigator.getGamepads?.() ?? []).filter((p) => p?.connected) as Gamepad[];
  const pressed = pads.find((p) => p.buttons.some((b) => b.pressed));
  if (pressed) own = pressed.index;
  return pads.find((p) => p.index === own) ?? pads.find((p) => p.mapping === "standard") ?? pads[0] ?? null;
}

/** Hum a little: `strength` 0–1, for `ms`. */
export function rumble(strength: number, ms: number): void {
  const motor = padInHand()?.vibrationActuator;
  const strongMagnitude = Math.min(1, strength);
  void motor
    ?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude, weakMagnitude: strongMagnitude / 2 })
    .catch(
      // (A pad that cannot.)
      () => undefined,
    );
}

function tap(code: string): void {
  for (const type of ["keydown", "keyup"])
    window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

/**
 * A gamepad plays the whole game: on the field and in the camp its buttons are the keys that do the same,
 * and everywhere else it walks from button to button. While it is in use the page has the class `pad`.
 */
export class PadControl {
  readonly pad = new Pad();
  private readonly nav: PadNav;
  private scene: PadScene | null = null;
  private since = 0;
  private last = 0;
  private using = false;

  constructor(private readonly host: PadHost) {
    this.nav = new PadNav(host.root);
    const down = (e: Event) => e.isTrusted && this.use(false);
    for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, down, { capture: true });
  }

  /** Whether it was what the player touched last. */
  get active(): boolean {
    return this.using;
  }

  private use(on: boolean): void {
    if (on === this.using) return;
    this.using = on;
    document.documentElement.classList.toggle("pad", on);
    if (!on) this.nav.clear();
  }

  /** Once a frame. */
  update(now: number): void {
    const { pad, nav, host } = this;
    if (pad.poll(host.read(), now)) this.use(true);
    const dt = Math.min(0.1, now - this.last);
    this.last = now;
    if (!this.using) return;
    const scene = host.scene();
    if (scene !== this.scene) {
      this.scene = scene;
      this.since = now;
      pad.rest();
      nav.clear();
    }
    const menus = !STEERS.has(scene);
    if (menus) {
      if (pad.look) nav.scroll(pad.look * SCROLLS * dt);
      nav.keep();
    }
    if (now - this.since < SETTLES) return;
    for (const button of BUTTONS) {
      const key = pad.hit(button) && KEYS[scene][button];
      if (!key) continue;
      tap(key);
      // Another page, or another hero: what one would press there.
      if (key.startsWith("Arrow")) nav.clear();
      return;
    }
    if (!menus) return;
    if (pad.hit("a")) nav.press();
    else if (pad.pushed) nav.move(pad.pushed);
  }
}
