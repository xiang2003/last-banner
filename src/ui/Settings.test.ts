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
    expect(new Settings(store).data).toEqual({ volume: 0.3, muted: true, shake: false, saver: false });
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

  it("ignores broken or foreign entries", () => {
    expect(new Settings(memoryStore({ "lastBanner.settings": "{not json" })).data).toEqual(DEFAULT_SETTINGS);
    const odd = memoryStore({
      "lastBanner.settings": JSON.stringify({ volume: "loud", muted: 1, shake: false }),
    });
    expect(new Settings(odd).data).toEqual({ ...DEFAULT_SETTINGS, shake: false });
  });
});
