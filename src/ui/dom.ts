/** Append a new element with a class (and optional text) to `parent`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const e = parent.appendChild(document.createElement(tag));
  e.className = className;
  if (text) e.textContent = text;
  return e;
}

/** What a gamepad has in place of a key, wherever that key means the same (ui/PadControl.ts). */
const PAD_KEYS: Readonly<Record<string, string | undefined>> = { Enter: "Start", Esc: "B" };

/**
 * Set `target`'s text to `text` followed by its keyboard shortcut, e.g. 出征（Enter）. The shortcut
 * sits in a `key` span, which touch screens hide (see the `touch` class in watchTouch), and which shows the
 * gamepad's button instead while one is in use.
 */
export function keyLabel(target: HTMLElement, text: string, key?: string, pad = PAD_KEYS[key ?? ""]): void {
  target.textContent = text;
  if (!key) return;
  const label = el(target, "span", "key", `（${key}）`);
  if (pad) label.dataset.pad = `（${pad}）`;
}

/**
 * Mark the page as played by touch (the `touch` class on <html>) while the last pointer used was a
 * finger, or the device has no fine pointer at all: keyboard hints hide and touch hints show.
 */
export function watchTouch(): void {
  const root = document.documentElement;
  root.classList.toggle("touch", matchMedia("(pointer: coarse)").matches);
  window.addEventListener(
    "pointerdown",
    (e) => root.classList.toggle("touch", e.pointerType === "touch" || e.pointerType === "pen"),
    { capture: true },
  );
}

/** A button that never takes focus (Space and Enter are game keys) and runs `onClick`. */
export function button(
  parent: HTMLElement,
  className: string,
  text: string,
  onClick: () => void,
  key?: string,
): HTMLButtonElement {
  const b = el(parent, "button", className);
  keyLabel(b, text, key);
  b.tabIndex = -1;
  b.addEventListener("mousedown", (e) => e.preventDefault());
  b.addEventListener("click", onClick);
  return b;
}

/** m:ss for a number of seconds. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
