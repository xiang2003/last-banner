/** Player preferences kept between visits. */
export interface SettingsData {
  /** 0–1. */
  volume: number;
  muted: boolean;
  /** Camera shake on/off (some players get motion sick). */
  shake: boolean;
  /** Power saver: at most 60 frames a second and half the pixel-effect budget (phones). */
  saver: boolean;
}

export const DEFAULT_SETTINGS: SettingsData = { volume: 0.8, muted: false, shake: true, saver: false };

const KEY = "lastBanner.settings";

/** The part of `localStorage` used here, so tests can pass a plain object. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Loads and saves settings. Anything missing or malformed in storage falls back to the default,
 * so an old or hand-edited entry never breaks the game.
 */
export class Settings {
  data: SettingsData;

  /** `defaults`: this device's own defaults (power saver on a phone), under anything saved. */
  constructor(
    private readonly store: Store | undefined,
    defaults: Partial<SettingsData> = {},
  ) {
    this.data = { ...DEFAULT_SETTINGS, ...defaults };
    try {
      const raw = store?.getItem(KEY);
      const saved = raw ? (JSON.parse(raw) as Partial<SettingsData>) : {};
      if (typeof saved.volume === "number" && Number.isFinite(saved.volume)) {
        this.data.volume = Math.max(0, Math.min(1, saved.volume));
      }
      if (typeof saved.muted === "boolean") this.data.muted = saved.muted;
      if (typeof saved.shake === "boolean") this.data.shake = saved.shake;
      if (typeof saved.saver === "boolean") this.data.saver = saved.saver;
    } catch {
      // Unreadable storage (private mode, bad JSON): keep the defaults.
    }
  }

  update(patch: Partial<SettingsData>): void {
    this.data = { ...this.data, ...patch };
    this.data.volume = Math.max(0, Math.min(1, Math.round(this.data.volume * 10) / 10));
    try {
      this.store?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Storage full or blocked: the setting still applies for this visit.
    }
  }
}
