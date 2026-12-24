import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, Settings, type Store } from "./Settings";

function memoryStore(initial: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe("Settings", () => {
  it("starts from the defaults without storage", () => {
    expect(new Settings(undefined).data).toEqual(DEFAULT_SETTINGS);
  });

  it("saves changes and loads them next time", () => {
    const store = memoryStore();
    new Settings(store).update({ volume: 0.3, muted: true, shake: false });
    expect(new Settings(store).data).toEqual({
      ...DEFAULT_SETTINGS,
      volume: 0.3,
      muted: true,
      shake: false,
    });
  });

  it("takes the device's defaults (power saver on phones) unless the player chose", () => {
    const store = memoryStore();
    expect(new Settings(store, { saver: true }).data.saver).toBe(true);
    new Settings(store, { saver: true }).update({ saver: false });
    expect(new Settings(store, { saver: true }).data.saver).toBe(false);
  });

  it("clamps the volume to 0–1 in tenths", () => {
    const s = new Settings(memoryStore());
    s.update({ volume: 1.26 });
    expect(s.data.volume).toBe(1);
    s.update({ volume: 0.3000000004 });
    expect(s.data.volume).toBe(0.3);
    s.update({ volume: -0.1 });
    expect(s.data.volume).toBe(0);
  });

  it("never lets the skills' effects fade out altogether", () => {
    const store = memoryStore();
    const s = new Settings(store);
    for (let k = 0; k < 12; k++) s.update({ effects: s.data.effects - 0.1 });
    expect(s.data.effects).toBe(0.3);
    expect(new Settings(store).data.effects).toBe(0.3);
    const odd = memoryStore({ "lastBanner.settings": JSON.stringify({ effects: 0 }) });
    expect(new Settings(odd).data.effects).toBe(0.3);
  });

  it("keeps settings saved before there was music, and gives them the default music volume", () => {
    const old = { volume: 0.4, muted: true, shake: false, saver: true };
    const store = memoryStore({ "lastBanner.settings": JSON.stringify(old) });
    expect(new Settings(store).data).toEqual({ ...DEFAULT_SETTINGS, ...old });
  });

  it("saves the music volume apart from the main one, clamped, and ignores a broken one", () => {
    const store = memoryStore();
    new Settings(store).update({ music: -0.1 });
    expect(new Settings(store).data).toEqual({ ...DEFAULT_SETTINGS, music: 0 });
    new Settings(store).update({ music: 0.3000000004 });
    expect(new Settings(store).data.music).toBe(0.3);
    const odd = memoryStore({ "lastBanner.settings": JSON.stringify({ music: "loud" }) });
    expect(new Settings(odd).data.music).toBe(DEFAULT_SETTINGS.music);
  });

  it("ignores broken or foreign entries", () => {
    expect(new Settings(memoryStore({ "lastBanner.settings": "{not json" })).data).toEqual(DEFAULT_SETTINGS);
    const odd = memoryStore({
      "lastBanner.settings": JSON.stringify({ volume: "loud", muted: 1, shake: false }),
    });
    expect(new Settings(odd).data).toEqual({ ...DEFAULT_SETTINGS, shake: false });
  });
});
