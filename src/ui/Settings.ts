/** Player preferences kept between visits. */
export interface SettingsData {
  /** Everything, 0–1. */
  volume: number;
  /** The background music, on top of `volume`, 0–1. */
  music: number;
  muted: boolean;
  /** Camera shake on/off (some players get motion sick). */
  shake: boolean;
  /** How strongly the skills' effects show, 0.3–1. */
  effects: number;
  /** Power saver: at most 60 frames a second and half the pixel-effect budget (phones). */
  saver: boolean;
  /** 倍速: how fast battles go, among the speeds bought in the camp (see Pace). */
  speed: number;
}

export const DEFAULT_SETTINGS: SettingsData = {
  volume: 0.8,
  music: 0.7,
  muted: false,
  shake: true,
  effects: 1,
  saver: false,
  speed: 1,
};

/** Fainter than this, one would no longer see what one's skills do. */
const FAINTEST = 0.3;

/** Sliders move in tenths between 0 and 1. */
const tenths = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 10) / 10));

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
      // Absent from settings saved before there was music: the default stands.
      if (typeof saved.music === "number" && Number.isFinite(saved.music)) {
        this.data.music = Math.max(0, Math.min(1, saved.music));
      }
      if (typeof saved.effects === "number" && Number.isFinite(saved.effects)) {
        this.data.effects = Math.max(FAINTEST, Math.min(1, saved.effects));
      }
      if (typeof saved.muted === "boolean") this.data.muted = saved.muted;
      if (typeof saved.shake === "boolean") this.data.shake = saved.shake;
      if (typeof saved.saver === "boolean") this.data.saver = saved.saver;
      if (typeof saved.speed === "number" && Number.isFinite(saved.speed)) this.data.speed = saved.speed;
    } catch {
      // Unreadable storage (private mode, bad JSON): keep the defaults.
    }
  }

  update(patch: Partial<SettingsData>): void {
    this.data = { ...this.data, ...patch };
    this.data.volume = tenths(this.data.volume);
    this.data.music = tenths(this.data.music);
    this.data.effects = Math.max(FAINTEST, tenths(this.data.effects));
    try {
      this.store?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Storage full or blocked: the setting still applies for this visit.
    }
  }
}
