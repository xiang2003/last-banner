/** Playing without a network, and from a phone's home screen. The worker itself: scripts/lib/offline.mjs. */

/** The browser's offer to install the page, which it makes once and keeps to itself (not in lib.dom). */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

/** After the game is up this long, the rest of its models may be fetched (ms). */
const PATIENCE = 8000;

/** Whether it was opened from the home screen, and not in a browser's tab. */
export const installed = (): boolean =>
  matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;

/** Let the browser keep the game (built versions only: a development server's files change all the time). */
export async function keepOffline(): Promise<void> {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    const { active } = await navigator.serviceWorker.ready;
    // Whoever put it on their home screen wants all of it, unless they count their data.
    const { connection } = navigator as { connection?: { saveData?: boolean; type?: string } };
    const counts = connection?.saveData || connection?.type === "cellular";
    if (installed() && !counts) setTimeout(() => active?.postMessage("everything", []), PATIENCE);
  } catch {
    // Private windows and some settings forbid it: the game needs a network then, as ever.
  }
}

/** Puts the game on the home screen, or says how one does it oneself. */
export type Install = () => string | null;

/** Tell `offer` when the game can be put on the home screen, and when it cannot any more. */
export function onInstallable(offer: (install: Install | null) => void): void {
  // An iPhone's browser never offers it; it alone knows this word.
  if ((navigator as { standalone?: boolean }).standalone === false) offer(() => "分享 → 加入主畫面");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer(() => {
      void (e as InstallOffer).prompt().then(() => offer(null));
      return null;
    });
  });
  window.addEventListener("appinstalled", () => offer(null));
}
