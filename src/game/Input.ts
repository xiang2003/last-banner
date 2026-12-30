const UP = ["KeyW", "ArrowUp"];
const DOWN = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
const STICK_RADIUS = 50;
/** A tap is no longer than this (ms), and moves no further (px). */
const TAP_MS = 350;
const TAP_MOVES = 14;

export interface MoveVector {
  /** Screen right, in [-1, 1]. */
  x: number;
  /** Screen down, in [-1, 1] (world +Z for this camera). */
  z: number;
}

/**
 * Keyboard (WASD / arrows) and a floating virtual stick: a finger can start it anywhere on the
 * picture, a mouse on the left of the screen. Produces one movement vector with length ≤ 1.
 */
export class Input {
  private readonly keys = new Set<string>();
  private readonly pressed = new Map<string, () => void>();
  private readonly stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  /** A gamepad's stick, if there is one. */
  pad: Readonly<MoveVector> = { x: 0, z: 0 };
  /** Whether a press on the picture is somebody else's just now: then it starts no stick. */
  claimed: (() => boolean) | null = null;
  /** A short touch or click on the picture that did not pull at the stick (window coordinates). */
  onTap: ((x: number, y: number) => void) | null = null;

  constructor(surface: HTMLElement, overlay: HTMLElement) {
    this.base = overlay.appendChild(document.createElement("div"));
    this.base.className = "stick-base";
    this.knob = overlay.appendChild(document.createElement("div"));
    this.knob.className = "stick-knob";

    window.addEventListener("keydown", (e) => {
      if (!e.repeat) this.pressed.get(e.code)?.();
      this.keys.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.releaseStick();
    });

    surface.addEventListener("pointerdown", (e) => {
      if (this.stick.id !== -1 || this.claimed?.()) return;
      if (e.pointerType === "mouse" && e.clientX > window.innerWidth * 0.6) return;
      // Capture keeps the drag when the finger slides off the canvas; without it the stick still works.
      try {
        surface.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser no longer tracks (it was lifted at once, or was synthesised).
      }
      Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
      this.drawStick();
    });
    surface.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - this.stick.ox;
      let dy = e.clientY - this.stick.oy;
      const len = Math.hypot(dx, dy);
      if (len > STICK_RADIUS) {
        dx = (dx / len) * STICK_RADIUS;
        dy = (dy / len) * STICK_RADIUS;
      }
      this.stick.x = dx / STICK_RADIUS;
      this.stick.y = dy / STICK_RADIUS;
      this.drawStick();
    });
    let press = { id: -1, x: 0, y: 0, at: 0 };
    surface.addEventListener("pointerdown", (e) => {
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    });
    surface.addEventListener("pointerup", (e) => {
      const { id, x, y, at } = press;
      if (id !== e.pointerId || e.timeStamp - at > TAP_MS) return;
      if (Math.hypot(e.clientX - x, e.clientY - y) < TAP_MOVES) this.onTap?.(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.stick.id) this.releaseStick();
    };
    surface.addEventListener("pointerup", end);
    surface.addEventListener("pointercancel", end);
  }

  /** Run `action` once per key press (ignores auto-repeat). */
  onPress(code: string, action: () => void): void {
    this.pressed.set(code, action);
  }

  read(out: MoveVector): MoveVector {
    let x = this.axis(RIGHT) - this.axis(LEFT) + this.pad.x;
    let z = this.axis(DOWN) - this.axis(UP) + this.pad.z;
    if (this.stick.id !== -1) {
      x += this.stick.x;
      z += this.stick.y;
    }
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    } else if (len < 0.12) {
      x = 0;
      z = 0;
    }
    out.x = x;
    out.z = z;
    return out;
  }

  private axis(codes: string[]): number {
    return codes.some((c) => this.keys.has(c)) ? 1 : 0;
  }

  private releaseStick(): void {
    this.stick.id = -1;
    this.stick.x = 0;
    this.stick.y = 0;
    this.base.style.display = "none";
    this.knob.style.display = "none";
  }

  private drawStick(): void {
    const { ox, oy, x, y } = this.stick;
    this.base.style.display = "block";
    this.knob.style.display = "block";
    this.base.style.left = `${ox}px`;
    this.base.style.top = `${oy}px`;
    this.knob.style.left = `${ox + x * STICK_RADIUS}px`;
    this.knob.style.top = `${oy + y * STICK_RADIUS}px`;
  }
}
