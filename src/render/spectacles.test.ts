import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import type { CueName } from "../game/cues";
import { Effects } from "./Effects";
import { SPECTACLES, Spectacles } from "./spectacles";
import { HOSTILE_FX } from "./teamColor";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";

const NAMES = Object.keys(SPECTACLES) as CueName[];
/** Every file that adds looks to the one table, or answers to that of the sounds. */
const PARTS = {
  ...import.meta.glob<Record<string, object>>("./**/*pectacles.ts", { eager: true }),
  ...import.meta.glob<Record<string, object>>("../feel/*Responses.ts", { eager: true }),
};

/** Stands in for Effects and notes every call, so a look can be read back. */
function recorder() {
  const calls: { kind: string; args: unknown[] }[] = [];
  const clock = { now: 0 };
  const fx = new Proxy(clock, {
    get: (t, kind: string) =>
      kind === "now" ? t.now : (...args: unknown[]) => void calls.push({ kind, args }),
  }) as unknown as Effects;
  return { fx, calls, clock };
}

/** Hue (degrees), saturation and value of 0xRRGGBB. */
function hsv(hex: number): [number, number, number] {
  const [r, g, b] = [16, 8, 0].map((s) => ((hex >> s) & 255) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return [0, 0, max];
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, d / max, max];
}

/** Whether a colour could be taken for the enemy's crimson (dying embers are nearer orange). */
function deepRed(hex: number): boolean {
  const [h, s, v] = hsv(hex);
  return (h >= 335 || h <= 10) && s > 0.7 && v > 0.3;
}

/** Every colour in a call's arguments: a tone's or a spark's. */
function coloursOf(args: unknown[]): number[] {
  return args.flatMap((a) =>
    a && typeof a === "object"
      ? Object.entries(a).flatMap(([k, v]) =>
          ["base", "bright", "color", "endColor"].includes(k) ? [v as number] : [],
        )
      : [],
  );
}

/** What warns of the enemy. */
const THEIRS: ReadonlySet<string> = new Set(["strike", "raidSign"]);

describe("the looks (SPECTACLES)", () => {
  it("no cue is in two of the tables: one would silently stand over the other", () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const [file, module] of Object.entries(PARTS))
      for (const [name, table] of Object.entries(module)) {
        if (!/_(SPECTACLES|RESPONSES)$/.test(name)) continue;
        for (const cue of Object.keys(table)) {
          const kind = name.endsWith("RESPONSES") ? "sound" : "look";
          const first = seen.get(`${kind} ${cue}`);
          if (first) twice.push(`${kind} of ${cue}: ${first} and ${file}`);
          seen.set(`${kind} ${cue}`, file);
        }
      }
    expect(seen.size).toBeGreaterThan(200);
    expect(twice).toEqual([]);
  });

  it("only the enemy's blow, and the sign of where they will come in, wear the enemy's red", () => {
    expect(deepRed(HOSTILE_FX)).toBe(true);
    for (const [element, tone] of Object.entries(TONES))
      for (const hex of [tone.base, tone.bright])
        expect({ element, red: deepRed(hex) }).toEqual({ element, red: false });
    for (const name of NAMES) {
      const { fx, calls } = recorder();
      SPECTACLES[name]!.play(fx, 1, 2, 3, 0.8);
      const red = calls.some((c) => coloursOf(c.args).some(deepRed));
      expect({ name, red }).toEqual({ name, red: THEIRS.has(name) });
    }
  });

  it("draws what a skill hits at its real size", () => {
    const sized: [CueName, number, number][] = [
      ["frostNova", MARK.frost, 1],
      ["blizzard", MARK.frost, 1],
      ["sanctuary", MARK.rune, 1],
      ["holyMark", MARK.rune, 1],
      ["meteorFall", MARK.target, 1],
      ["starMark", MARK.target, 1],
      ["cloudLaid", MARK.bog, 1.06],
      ["plagueLaid", MARK.bog, 1.06],
      ["acidLaid", MARK.bog, 1.06],
      ["bogLaid", MARK.bog, 1.06],
      ["fireLaid", MARK.fire, 1.08],
      ["burningGround", MARK.fire, 1.08],
      ["quake", MARK.cracks, 1.12],
      ["singularity", MARK.swirl, 1],
      ["warDrum", MARK.shock, 1],
    ];
    for (const [name, shape, share] of sized) {
      const { fx, calls } = recorder();
      SPECTACLES[name]!.play(fx, 0, 0, 4, 2);
      const mark = calls.find((c) => c.kind === "mark" && c.args[0] === shape);
      expect({ name, radius: mark?.args[3] }).toEqual({ name, radius: 4 * share });
    }
  });

  it("keeps what comes many times a second no bigger than the enemy it struck", () => {
    // Late in a run these land all over the crowd at once: any wider and they hide the fight.
    for (const name of ["crit", "deadlyCrit", "drillStrike"] as const) {
      const { fx, calls } = recorder();
      SPECTACLES[name]!.play(fx, 0, 0, 0, 0);
      const wide = calls.flatMap(({ kind, args }) => {
        const n = args as number[];
        if (kind === "thrust") return [Math.hypot(n[2] - n[0], n[3] - n[1])];
        if (kind === "spark" || kind === "burst") return [(args[0] as { size: number }).size];
        return [Infinity]; // marks on the ground, sweeps, pillars: none of those
      });
      expect({ name, wide: Math.max(...wide) <= 1.6 }).toEqual({ name, wide: true });
      expect(SPECTACLES[name]!.most).toBeLessThanOrEqual(3);
    }
  });

  it("plays every look for real, at any size and heading, without a bad number", () => {
    const effects = new Effects();
    const spectacles = new Spectacles(effects);
    for (const name of NAMES)
      // The value is a heading or a length of time.
      for (const [size, value] of [
        [0, 0.4],
        [3, 2.4],
        [8, 3.1],
      ]) {
        effects.update(0.2, 5, -3);
        spectacles.emit(name, 5, -3, size, value);
        const bad = effects.group.children.some((mesh) => {
          const a0 = (mesh as THREE.Mesh).geometry?.getAttribute("a0") as
            THREE.InterleavedBufferAttribute | undefined;
          return a0 !== undefined && a0.data.array.some((v) => !Number.isFinite(v));
        });
        expect({ name, size, bad }).toEqual({ name, size, bad: false });
      }
  });
});

describe("Spectacles", () => {
  it("shows no more of a crowded moment than the table allows, and all of the next one", () => {
    const { fx, calls, clock } = recorder();
    const s = new Spectacles(fx);
    const pops = () => calls.splice(0).filter((c) => c.kind === "spark").length;
    for (let k = 0; k < 200; k++) s.emit("enemyDeath", k, 0);
    expect(pops()).toBe(24);
    clock.now += 0.2;
    s.emit("enemyDeath", 0, 0);
    expect(pops()).toBe(1);
  });

  it("waits between two looks that ask for it", () => {
    const { fx, calls, clock } = recorder();
    const s = new Spectacles(fx);
    s.emit("bladeStorm", 0, 0, 2);
    const once = calls.length;
    clock.now += 0.1;
    s.emit("bladeStorm", 0, 0, 2);
    expect(calls).toHaveLength(once);
    clock.now += 0.25;
    s.emit("bladeStorm", 0, 0, 2);
    expect(calls).toHaveLength(once * 2);
  });

  it("starts afresh when a new run turns the clock back", () => {
    const { fx, calls, clock } = recorder();
    const s = new Spectacles(fx);
    clock.now = 900;
    s.emit("bladeStorm", 0, 0, 2);
    const once = calls.length;
    clock.now = 0;
    s.emit("bladeStorm", 0, 0, 2);
    expect(calls).toHaveLength(once * 2);
  });

  it("says nothing to cues without a look", () => {
    const { fx, calls } = recorder();
    new Spectacles(fx).emit("gemPickup", 0, 0);
    expect(calls).toEqual([]);
  });
});
