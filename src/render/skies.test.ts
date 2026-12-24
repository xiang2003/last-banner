import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { STAGE_IDS, STAGES } from "../content/stages";
import { LONGEST, PLAIN_LIGHT, thrown } from "./castShadow";
import { between, DAY, hourOf, lightAt, SKIES, weatherAt, type Light } from "./skies";
import { HOSTILE_FX } from "./teamColor";

const EVERY = STAGE_IDS.flatMap((stage) =>
  Array.from({ length: Math.ceil(DAY * 100) }, (_, k) => ({ stage, hour: k / 100 })),
);
const DAWNS = STAGE_IDS.map((stage) => ({ stage, light: SKIES[stage].dawn as Light }));

const c = new THREE.Color();
const lum = (hex: number) => {
  c.setHex(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
/** What the ground gets from a light above it and one that stands somewhere (as in main.ts). */
const onGround = (above: number, sun: number, [x, y, z]: readonly number[], bright: number) =>
  bright * (1.4 * lum(above) + 2.2 * lum(sun) * (y / Math.hypot(x, y, z)));
/** The same, as a share of what the stage's plain daylight gives. */
const share = (stage: (typeof STAGE_IDS)[number], light: Light) => {
  const { ambient, sun } = STAGES[stage].look;
  return (
    onGround(light.above, light.sun, light.stands, light.bright) /
    onGround(ambient[0], sun, PLAIN_LIGHT.stands, 1)
  );
};

const hue = (hex: number) => c.setHex(hex).getHSL({ h: 0, s: 0, l: 0 }).h;
/** (Pale tints of a colour are not taken for it.) */
const strong = (hex: number) => {
  const rgb = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  return Math.max(...rgb) - Math.min(...rgb) > 90;
};

describe("天色", () => {
  it("goes from the evening on in order, up to the master's coming", () => {
    for (const { hours } of Object.values(SKIES)) {
      expect(hours[0].at).toBe(0);
      const times = hours.map((h) => h.at);
      expect(times).toEqual(times.toSorted((a, b) => a - b));
      expect(times.at(-1)).toBeLessThan(1);
    }
  });

  it("never gets too dark to fight in, nor glaring", () => {
    const shares = [
      ...EVERY.map(({ stage, hour }) => share(stage, lightAt(stage, hour))),
      ...DAWNS.map(({ stage, light }) => share(stage, light)),
    ];
    expect(Math.min(...shares)).toBeGreaterThan(0.6);
    expect(Math.max(...shares)).toBeLessThan(1.25);
    const lights = [...EVERY.map(({ stage, hour }) => lightAt(stage, hour)), ...DAWNS.map((d) => d.light)];
    expect(Math.max(...lights.map((l) => l.dark))).toBeLessThanOrEqual(0.25);
    expect(Math.max(...lights.map((l) => l.clouds))).toBeLessThanOrEqual(0.3);
  });

  it("changes softly, all the way round", () => {
    const jumps = EVERY.map(({ stage, hour }) => {
      const now = lightAt(stage, hour);
      const next = lightAt(stage, (hour + 0.01) % DAY);
      return Math.max(
        Math.abs(share(stage, now) - share(stage, next)),
        thrown(...now.stands).distanceTo(thrown(...next.stands)) / LONGEST,
      );
    });
    expect(Math.max(...jumps)).toBeLessThan(0.12);
  });

  it("keeps the enemies' crimson for what must be dodged", () => {
    const danger = hue(HOSTILE_FX);
    const near = (hex: number) => {
      const d = Math.abs(hue(hex) - danger);
      return strong(hex) && Math.min(d, 1 - d) < 0.045;
    };
    const lights = Object.values(SKIES).flatMap((s) => [...s.hours, s.dawn]);
    const colors = lights.flatMap((l) => [l.above, l.sun]);
    const motes = Object.values(SKIES).flatMap((s) => s.weather.map((w) => w.motes.color));
    expect([...colors, ...motes].filter(near)).toEqual([]);
  });

  it("stays night until the master falls, and goes round in an endless run", () => {
    expect(hourOf(300, 600, false)).toBe(0.5);
    expect(hourOf(900, 600, false)).toBe(1);
    expect(hourOf(900, 600, true)).toBe(1.5);
    expect(hourOf(600 * DAY + 60, 600, true)).toBeCloseTo(0.1);
    // The evening again, as it was.
    expect(lightAt("abyss", DAY - 1e-9).sun).toBe(lightAt("abyss", 0).sun);
  });

  it("lets the weather come and go", () => {
    const rain = SKIES.graveyard.weather[0];
    expect(weatherAt("graveyard", rain.from - 0.01)).toBeNull();
    const first = weatherAt("graveyard", rain.from + 0.01);
    expect(first?.weather).toBe(rain);
    expect(first!.share).toBeLessThan(0.5);
    expect(weatherAt("graveyard", (rain.from + rain.to) / 2)?.share).toBe(1);
    for (const { weather } of Object.values(SKIES))
      for (const [k, next] of weather.slice(1).entries()) expect(next.from).toBeGreaterThan(weather[k].to);
  });

  it("mixes two lights in every part", () => {
    const { hours, dawn } = SKIES.citadel;
    expect(between(hours[0], dawn, 0)).toMatchObject({ sky: hours[0].sky, stands: [...hours[0].stands] });
    expect(between(hours[0], dawn, 1)).toMatchObject({ sun: dawn.sun, bright: dawn.bright });
    expect(between({ ...dawn, sky: 0x204060 }, { ...dawn, sky: 0x406080 }, 0.5).sky).toBe(0x305070);
  });
});

describe("shadows", () => {
  it("fall away from the light, longer the lower it stands, but never without end", () => {
    const noon = thrown(-1, 12, 1);
    const evening = thrown(-9, 5, 3);
    expect(noon.x).toBeGreaterThan(0);
    expect(noon.y).toBeLessThan(0);
    expect(evening.length()).toBeGreaterThan(3 * noon.length());
    expect(thrown(-9, 0.01, 3).length()).toBeLessThanOrEqual(LONGEST + 1e-9);
  });
});
