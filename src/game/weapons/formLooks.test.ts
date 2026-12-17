import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { makeSwarm } from "../../test-support/fixtures";
import { CueLog, type CueName } from "../cues";
import { AxeStorm, GreatAxe, TwinAxes } from "./evolved/axe";
import { Afterimage, FrenzyEdge } from "./evolved/gale";
import { CrossLances, DragonLance, LanceFlurry } from "./evolved/lance";
import { Corrosion, Miasma, Plague } from "./evolved/poison";
import { HolyRing, SpikedShield } from "./evolved/shield";
import { Scorched } from "./evolved/trail";
import { BladeStorm } from "./evolved/whirl";
import { BreakerLance } from "./Lance";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;

/**
 * Run `w` for `seconds` with the hero at (0, 0) among rings of enemies of `hp` (and an elite), and
 * return the cues it sent.
 */
function cuesOf(w: Weapon, seconds: number, hp = 1e6): CueLog {
  const { swarm, time } = makeSwarm({ knockback: 0, capacity: 400 });
  for (const r of [1, 1.6, 2.2, 3, 4, 5.5, 7]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + r;
      swarm.spawnAt(Math.cos(a) * r, Math.sin(a) * r, hp, ENEMY_INDEX.skeleton);
    }
  }
  swarm.spawnAt(0, -4.5, 1e6, ENEMY_INDEX.boneGolem);
  const cues = new CueLog();
  const ctx: CombatContext = { swarm, cues, heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 1 };
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    time.value = ctx.now;
    w.update(STEP, ctx);
    swarm.update(0, 0, 0, 0.5, 0.25);
  }
  return cues;
}

const forms: [string, () => Weapon, CueName[], number?][] = [
  ["破陣長槍", () => new BreakerLance(), ["lanceThrust", "lanceHit", "lancePierce"]],
  ["龍槍", () => new DragonLance(), ["dragonThrust", "dragonTip"]],
  ["連環槍", () => new LanceFlurry(), ["flurryThrust"]],
  ["十字槍陣", () => new CrossLances(), ["crossLances"]],
  ["雙刃迴旋", () => new TwinAxes(), ["twinThrow"]],
  ["巨斧", () => new GreatAxe(), ["greatAxeHit"]],
  ["斧刃風暴", () => new AxeStorm(), ["axeCircle"]],
  ["聖盾環", () => new HolyRing(), ["holyShieldHit"]],
  ["尖刺盾", () => new SpikedShield(), ["spikeHit"]],
  ["瘟疫", () => new Plague(), ["plagueSpread"], 40],
  ["腐蝕", () => new Corrosion(), ["corrode"]],
  ["毒沼", () => new Miasma(), ["bogBurst"]],
  ["焦土", () => new Scorched(), ["scorch"]],
  ["殘影連斬", () => new Afterimage(), ["afterimageSlash"]],
  ["狂刃亂舞", () => new FrenzyEdge(), ["frenzyStack"]],
  ["劍刃風暴", () => new BladeStorm(), ["bladeStorm"]],
];

describe("evolved forms' own looks", () => {
  it.each(forms)("%s sends its own cues", (_, make, names, hp) => {
    const cues = cuesOf(make(), 8, hp);
    for (const name of names) expect({ name, count: cues.count(name) }).not.toMatchObject({ count: 0 });
  });

  it("a directed cue carries the heading it was sent along", () => {
    const cues = cuesOf(new DragonLance(), 1);
    const thrust = cues.list.find((c) => c.name === "dragonThrust")!;
    // 龍槍 goes for the elite first, straight down -z from the hero.
    expect(thrust.value).toBeCloseTo(-Math.PI / 2, 1);
    expect(thrust.size).toBe(13);
  });

  it("the forms that changed their look no longer send the base weapon's", () => {
    expect(cuesOf(new HolyRing(), 4).count("shieldHit")).toBe(0);
    expect(cuesOf(new Miasma(), 4).count("flask")).toBe(0);
    expect(cuesOf(new Scorched(), 4).count("flame")).toBe(0);
    expect(cuesOf(new CrossLances(), 4).count("lanceThrust")).toBe(0);
  });
});
