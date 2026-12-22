import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { formsOf } from "../../content/evolutions";
import { WEAPONS, type WeaponId } from "../../content/upgrades";
import { Effects } from "../../render/Effects";
import { SPECTACLES } from "../../render/spectacles";
import { makeSwarm } from "../../test-support/fixtures";
import { CueLog, type CueName } from "../cues";
import { ArcaneBeam, SplittingMissiles } from "./evolved/arcane";
import { AxeStorm, GreatAxe, TwinAxes } from "./evolved/axe";
import { BallLightning, Overload, Thunderstorm } from "./evolved/chain";
import { ClusterBomb, Flamethrower, Meteor } from "./evolved/fireball";
import { Blizzard, Permafrost, Shatter } from "./evolved/frost";
import { Afterimage, FrenzyEdge, VacuumBlade } from "./evolved/gale";
import { HolyCross, JudgmentHammer, Sanctuary } from "./evolved/holy";
import { Avalanche, Fissure, ThunderGod } from "./evolved/quake";
import { CrossLances, DragonLance, LanceFlurry } from "./evolved/lance";
import { Corrosion, Miasma, Plague } from "./evolved/poison";
import { createEvolved } from "./evolved";
import { HolyRing, SpikedShield } from "./evolved/shield";
import { Firestorm, Scorched } from "./evolved/trail";
import { BladeStorm, BloodWhirl, RendingWave } from "./evolved/whirl";
import { createWeapon } from "./index";
import { BreakerLance } from "./Lance";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;

/**
 * Run `w` for `seconds` with the hero at (0, 0) among rings of enemies of `hp` (and an elite), and
 * return the cues it sent. With `effects`, what it draws itself (shots in flight) goes there.
 */
function cuesOf(w: Weapon, seconds: number, hp = 1e6, effects?: Effects): CueLog {
  const { swarm, time } = makeSwarm({ knockback: 0, capacity: 400 });
  for (const r of [1, 1.6, 2.2, 3, 4, 5.5, 7]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + r;
      swarm.spawnAt(Math.cos(a) * r, Math.sin(a) * r, hp, ENEMY_INDEX.skeleton);
    }
  }
  swarm.spawnAt(0, -4.5, 1e6, ENEMY_INDEX.boneGolem);
  const cues = new CueLog();
  const ctx: CombatContext = {
    swarm,
    cues,
    effects,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul: 1,
  };
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    time.value = ctx.now;
    w.update(STEP, ctx);
    swarm.update(0, 0, 0, 0.5, 0.25);
    effects?.update(STEP);
  }
  if (effects) w.clear(ctx);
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
  ["瘟疫", () => new Plague(), ["plagueFlask", "plagueLaid", "plagueSpread"], 40],
  ["腐蝕", () => new Corrosion(), ["acidFlask", "acidLaid", "corrode"]],
  ["毒沼", () => new Miasma(), ["bogBurst", "bogLaid"]],
  ["焦土", () => new Scorched(), ["scorch"]],
  ["殘影連斬", () => new Afterimage(), ["afterimageSlash"]],
  ["狂刃亂舞", () => new FrenzyEdge(), ["frenzyStack"]],
  ["劍刃風暴", () => new BladeStorm(), ["bladeStorm"]],
  // The second batch (decision 58).
  ["裂地斬", () => new RendingWave(), ["rendingWave"]],
  ["血之迴旋", () => new BloodWhirl(), ["bloodWhirl"]],
  ["隕石", () => new Meteor(), ["meteorFall", "meteor"]],
  ["連環爆", () => new ClusterBomb(), ["clusterBlast", "fireballBlast"]],
  ["烈焰噴射", () => new Flamethrower(), ["flamethrower"]],
  ["雷暴", () => new Thunderstorm(), ["stormBolt"]],
  ["球狀閃電", () => new BallLightning(), ["ballLightning"]],
  ["超載", () => new Overload(), ["overload"]],
  ["永凍領域", () => new Permafrost(), ["permafrost", "permafrostPulse"]],
  ["碎冰", () => new Shatter(), ["shatter"], 30],
  ["暴風雪", () => new Blizzard(), ["blizzard"]],
  ["分裂飛彈", () => new SplittingMissiles(), ["splitHit", "splinterHit"]],
  ["奧術光束", () => new ArcaneBeam(), ["arcaneBeam"]],
  ["聖光十字", () => new HolyCross(), ["holyCross"]],
  ["聖域", () => new Sanctuary(), ["sanctuary"]],
  ["審判之錘", () => new JudgmentHammer(), ["hammerFall", "hammer"]],
  ["真空刃", () => new VacuumBlade(), ["vacuumBlade"]],
  ["地裂", () => new Fissure(), ["fissure"]],
  ["雷神之錘", () => new ThunderGod(), ["thunderGod"]],
  ["山崩", () => new Avalanche(), ["avalanche"]],
  ["火龍捲", () => new Firestorm(), ["firestorm"]],
];

describe("every weapon on the field", () => {
  const all = (Object.keys(WEAPONS) as WeaponId[]).flatMap((id): [string, () => Weapon][] => [
    [id, () => createWeapon(id)],
    ...formsOf(id).map((form): [string, () => Weapon] => [form, () => createEvolved(form)]),
  ]);

  it.each(all)("%s: whatever it announces has a look, and it takes its shots back", (_, make) => {
    const effects = new Effects();
    // Tough enough to be hit again and again, weak enough that some fall.
    const cues = cuesOf(make(), 8, 400, effects);
    const names = [...new Set(cues.list.map((c) => c.name))];
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !SPECTACLES[name])).toEqual([]);
    for (let free = 0; free < 200; free++) expect(effects.acquireShot("arrow", 0xffffff)).not.toBeNull();
  });
});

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
    expect(cuesOf(new Thunderstorm(), 4).count("thunder")).toBe(0);
    expect(cuesOf(new Overload(), 4).count("thunder")).toBe(0);
    expect(cuesOf(new Flamethrower(), 4).count("flame")).toBe(0);
    expect(cuesOf(new Permafrost(), 4).count("frostNova")).toBe(0);
    expect(cuesOf(new Blizzard(), 4).count("frostNova")).toBe(0);
    expect(cuesOf(new HolyCross(), 4).count("holyStrike")).toBe(0);
    expect(cuesOf(new Sanctuary(), 4).count("holyStrike")).toBe(0);
    expect(cuesOf(new ThunderGod(), 4).count("quake")).toBe(0);
    expect(cuesOf(new Avalanche(), 4).count("quake")).toBe(0);
    expect(cuesOf(new BloodWhirl(), 4).count("whirl")).toBe(0);
    expect(cuesOf(new Firestorm(), 4).count("fireballBlast")).toBe(0);
  });

  it("directed second-batch cues carry their heading and reach", () => {
    const flame = cuesOf(new Flamethrower(), 1).list.find((c) => c.name === "flamethrower")!;
    expect(flame.size).toBeGreaterThan(0);
    expect(Number.isFinite(flame.value)).toBe(true);
    const waves = cuesOf(new RendingWave(), 1).list.filter((c) => c.name === "rendingWave");
    // Four waves a swing, a quarter turn apart.
    const turns = waves.slice(0, 4).map((c) => c.value);
    expect(turns[1] - turns[0]).toBeCloseTo(Math.PI / 2, 5);
    // 地裂 shows every one of its six fissures.
    const fissures = cuesOf(new Fissure(), 0.9).count("fissure");
    expect(fissures).toBe(6);
  });
});
