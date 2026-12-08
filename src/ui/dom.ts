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

/** A button that never takes focus (Space and Enter are game keys) and runs `onClick`. */
export function button(
  parent: HTMLElement,
  className: string,
  text: string,
  onClick: () => void,
): HTMLButtonElement {
  const b = el(parent, "button", className, text);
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
