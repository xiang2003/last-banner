import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { TOWER, type LawId, type TowerBossId } from "../../content/tower";
import { fusionDef } from "../../content/fusions";
import {
  DT,
  STILL,
  goIn,
  makeRun,
  rise,
  slay,
  step,
  wait,
  type Run,
  complete,
} from "../../test-support/towerRun";
import type { MoveVector } from "../Input";

/** A run on a floor of the tower that `boss` holds under `laws`, at the moment they set in. */
function under(laws: LawId[], bosses: TowerBossId[] = ["ogreMercenary"], n = 2): Run {
  const run = makeRun();
  rise(run);
  Reflect.set(run.session.tower, "plan", { at: () => ({ n, bosses, laws }) });
  goIn(run);
  wait(run, TOWER.overture + 0.1);
  return run;
}

const boss = (run: Run, k = 0) => run.swarm.indexOf(run.session.tower.bosses[k]);
const fromMiddle = ({ hero, session }: Run) =>
  Math.hypot(hero.position.x - session.tower.x, hero.position.z - session.tower.z);

/** Put the hero `dx` metres right and `dz` metres down of the middle. */
function put(run: Run, dx: number, dz: number): void {
  run.hero.position.set(run.session.tower.x + dx, 0, run.session.tower.z + dz);
}

/** The HP the hero loses in `seconds`, kept from falling. */
function pain(run: Run, seconds: number, move: MoveVector = STILL): number {
  let lost = 0;
  for (let t = 0; t < seconds; t += DT) {
    run.hero.hp = run.hero.maxHp;
    run.session.update(DT, move);
    lost += run.hero.maxHp - run.hero.hp;
  }
  return lost;
}

/** Nobody fights: only the law is left on the floor. */
function peace(run: Run): void {
  const { swarm, session } = run;
  for (const uid of session.tower.bosses) {
    Reflect.get(session.tower, "rebrain").call(session.tower, uid, null);
    swarm.invulnerable[swarm.indexOf(uid)] = 1;
    swarm.mode[swarm.indexOf(uid)] = 1;
  }
  session.hazards.clear();
}

/** Hurt the boss down to under half of its HP. */
function split(): Run {
  const run = under(["mirror"]);
  run.swarm.hp[boss(run)] = run.swarm.maxHp[boss(run)] * 0.4;
  step(run);
  return run;
}

describe("before the laws set in", () => {
  it("nothing hurts a boss that waits", () => {
    const run = makeRun();
    rise(run);
    goIn(run);
    const i = boss(run);
    run.swarm.damage(i, 1e9, 0, 0);
    expect(run.swarm.hp[i]).toBe(run.swarm.maxHp[i]);
    wait(run, TOWER.overture + 0.1);
    expect(run.swarm.invulnerable[boss(run)]).toBe(0);
  });
});

describe("鏡影", () => {
  it("splits the boss at half its HP", () => {
    const run = split();
    expect(run.session.tower.bosses).toHaveLength(2);
    expect(run.swarm.kind[boss(run, 1)]).toBe(run.swarm.kind[boss(run, 0)]);
    expect(run.swarm.hp[boss(run, 1)]).toBeCloseTo(run.swarm.hp[boss(run, 0)], 0);
    expect(run.session.bossBars()).toHaveLength(2);
  });

  it("clears the floor when both fall in time", () => {
    const run = split();
    slay(run, run.session.tower.bosses[1]);
    wait(run, 5);
    expect(run.session.tower.phase).toBe("fight");
    slay(run, run.session.tower.bosses[0]);
    step(run);
    expect(run.session.tower.phase).toBe("rest");
  });

  it("heals the one left standing for too long, once", () => {
    const run = split();
    slay(run, run.session.tower.bosses[1]);
    const i = boss(run);
    run.swarm.hp[i] = 10;
    run.swarm.invulnerable[i] = 1;
    wait(run, 7);
    expect(run.swarm.hp[boss(run)]).toBe(10);
    wait(run, 1.5);
    expect(run.swarm.hp[boss(run)]).toBe(run.swarm.maxHp[boss(run)]);
    run.swarm.hp[boss(run)] = 10;
    wait(run, 9);
    expect(run.swarm.hp[boss(run)]).toBe(10);
  });
});

describe("縮界", () => {
  it("draws the edge in, and lets it go when the boss has lost a quarter", () => {
    const run = under(["shrink"]);
    const { tower } = run.session;
    run.swarm.invulnerable[boss(run)] = 1;
    put(run, 12, 0);
    wait(run, 10, { x: 1, z: 0 });
    expect(tower.radius).toBeLessThan(TOWER.radius - 1.5);
    expect(fromMiddle(run)).toBeLessThan(tower.radius);
    wait(run, 40);
    expect(tower.radius).toBeCloseTo(7, 1);
    run.swarm.hp[boss(run)] *= 0.7;
    wait(run, 1);
    expect(tower.radius).toBeGreaterThan(12);
  });
});

describe("星環", () => {
  it("hurts who stands in its way, but not in the gap", () => {
    const run = under(["starRing"]);
    peace(run);
    const [law] = run.session.tower.laws;
    const [gap] = Reflect.get(law, "gaps") as number[];
    put(run, gap, 0);
    expect(pain(run, 24)).toBe(0);
    put(run, gap > 7 ? 3 : 11.5, 0);
    expect(pain(run, 24)).toBeGreaterThan(0);
  });

  it("warns the bot before it comes", () => {
    const run = under(["starRing"]);
    peace(run);
    const { tower } = run.session;
    const seen = new Set<boolean>();
    for (let t = 0; t < 24; t += DT) {
      step(run);
      seen.add(tower.danger(tower.x + 2.4, tower.z));
    }
    expect(seen).toEqual(new Set([true, false]));
  });
});

describe("潮汐", () => {
  it("pulls the hero to the middle, then pushes it to the rim, and hurts there", () => {
    const run = under(["tide"]);
    peace(run);
    put(run, 7, 0);
    wait(run, 5);
    expect(fromMiddle(run)).toBeLessThan(2);
    expect(pain(run, 7)).toBeGreaterThan(0);
    expect(fromMiddle(run)).toBeGreaterThan(4);
  });
});

describe("竊技", () => {
  it("takes a weapon that is not the best, uses it, and gives it back", () => {
    const run = under(["theft"]);
    const { session } = run;
    // The commander has one weapon only: it keeps it.
    expect(session.tower.stolen).toBeNull();
    expect(pain(run, 0.1)).toBeGreaterThanOrEqual(0);
    const own = [...session.weaponLevels().keys()];
    const armed = makeRun();
    rise(armed);
    Reflect.set(armed.session.tower, "plan", {
      at: () => ({ n: 2, bosses: ["ogreMercenary"], laws: ["theft"] }),
    });
    armed.session.loadout.apply({ kind: "weapon", id: "frost", level: 1 });
    goIn(armed);
    // The tower asked with a draft, after which the loadout is in the hero's hands.
    wait(armed, TOWER.overture + 0.1);
    expect(armed.session.tower.stolen).toBe("frost");
    expect(own).not.toContain("frost");
    wait(armed, 4);
    expect(armed.session.hazards.list.length).toBeGreaterThan(0);
    slay(armed, armed.session.tower.bosses[0]);
    step(armed);
    expect(armed.session.tower.stolen).toBeNull();
  });
});

describe("軍魂", () => {
  it("stops every blow until soldiers have broken it, and leaves the boss exposed", () => {
    const run = under(["legion"]);
    const { swarm } = run;
    const i = boss(run);
    const full = swarm.hp[i];
    const strength = swarm.maxHp[i] * 0.07;
    swarm.sourceKind = "weapon";
    swarm.damage(i, strength, 0, 0);
    expect(swarm.hp[i]).toBe(full);
    expect(swarm.isExposed(i)).toBe(false);
    swarm.sourceKind = "soldier";
    swarm.damage(i, strength, 0, 0);
    expect(swarm.hp[i]).toBe(full);
    expect(swarm.isExposed(i)).toBe(true);
    swarm.damage(i, 50, 0, 0);
    expect(swarm.hp[i]).toBeLessThan(full);
  });

  it("falls to the hero's own weapons when no soldier stands", () => {
    const run = under(["legion"]);
    const { swarm, army } = run;
    for (const s of army.list) army.hurt(s, 1e6, run.time.value);
    swarm.sourceKind = "weapon";
    swarm.damage(boss(run), swarm.maxHp[boss(run)] * 0.08, 0, 0);
    expect(swarm.isExposed(boss(run))).toBe(true);
  });
});

describe("輪迴", () => {
  it("brings the boss back once, with the attacks of another", () => {
    const run = under(["rebirth"]);
    const { swarm, session } = run;
    const { tower } = session;
    swarm.damage(boss(run), 1e9, 0, 0);
    step(run);
    expect(tower.phase).toBe("fight");
    expect(swarm.isAlive(boss(run))).toBe(true);
    wait(run, 2.2);
    expect(swarm.hp[boss(run)] / swarm.maxHp[boss(run)]).toBeCloseTo(0.45, 1);
    expect(tower.brainOf(tower.bosses[0])?.enemy).not.toBe("ogreMercenary");
    swarm.invulnerable[boss(run)] = 0;
    swarm.damage(boss(run), 1e9, 0, 0);
    step(run);
    expect(tower.phase).toBe("rest");
  });
});

describe("墜星", () => {
  it("falls where the hero stood, burns there, and hurts a boss under it", () => {
    const run = under(["meteor"]);
    peace(run);
    const { swarm, session, hero } = run;
    const i = boss(run);
    swarm.invulnerable[i] = 0;
    swarm.x[i] = hero.position.x + 1;
    swarm.z[i] = hero.position.z;
    const before = swarm.hp[i];
    let burning = false;
    for (let t = 0; t < 5; t += DT) {
      swarm.x[boss(run)] = hero.position.x + 1;
      step(run);
      burning ||= session.hazards.list.some((h) => h.burn > 0);
    }
    expect(run.cues.count("starFall")).toBeGreaterThan(0);
    expect(burning).toBe(true);
    expect(before - swarm.hp[boss(run)]).toBeGreaterThan(swarm.maxHp[boss(run)] * 0.03);
  });
});

describe("迷霧", () => {
  it("hides a boss that is far off, and dulls the blows on it", () => {
    const run = under(["mist"]);
    peace(run);
    const { swarm, cues } = run;
    const i = boss(run);
    swarm.invulnerable[i] = 0;
    put(run, -10, 0);
    swarm.x[i] = run.session.tower.x + 8;
    wait(run, 1);
    expect(swarm.hidden(boss(run))).toBe(true);
    expect(cues.count("mistStep")).toBeGreaterThan(0);
    const far = swarm.hp[boss(run)];
    swarm.damage(boss(run), 100, 0, 0);
    const dull = far - swarm.hp[boss(run)];
    swarm.veil = 0;
    const near = swarm.hp[boss(run)];
    swarm.damage(boss(run), 100, 0, 0);
    expect(near - swarm.hp[boss(run)]).toBeCloseTo(dull / 0.4, 1);
    slay(run, run.session.tower.bosses[0]);
    step(run);
    expect(swarm.veil).toBe(0);
  });
});

describe("時砂", () => {
  it("lends time to a hero who stands still, and takes back every bit of it", () => {
    const run = under(["sands"]);
    peace(run);
    const { time, session, hero } = run;
    // Whatever was borrowed while the floor began is paid back first.
    wait(run, 6, { x: 0.1, z: 0 });
    put(run, 0, 0);
    const start = time.value;
    for (let k = 0; k < 60; k++) step(run);
    expect(time.value - start).toBeCloseTo(2 * 0.4, 1);
    expect(session.tower.pace).toBeCloseTo(0.4, 5);
    const x = hero.position.x;
    for (let k = 0; k < 60; k++) step(run, { x: 1, z: 0 });
    // The hero runs at its own speed whatever the world does.
    expect(hero.position.x - x).toBeGreaterThan(8);
    expect(time.value - start).toBeCloseTo(4, 1);
    for (let k = 0; k < 30; k++) step(run, { x: -1, z: 0 });
    expect(session.tower.pace).toBe(1);
  });
});

/** The tower with a hero whose fused skill and frost have both dealt damage, `best` the most. */
const robbed = (best: "frost" | "bloodTornado") => {
  const run = makeRun();
  rise(run);
  complete(run, "bloodTornado");
  const { session, swarm } = run;
  session.loadout.apply({ kind: "fuse", id: "bloodTornado" });
  session.loadout.apply({ kind: "weapon", id: "frost", level: 1 });
  for (const source of ["frost", "bloodTornado"]) {
    swarm.source = source;
    swarm.damage(swarm.spawnAt(9, 9, 5000, ENEMY_INDEX.boneGolem), source === best ? 900 : 90, 0, 0);
  }
  swarm.source = "";
  Reflect.set(session.tower, "plan", {
    at: () => ({ n: 2, bosses: ["ogreMercenary"], laws: ["theft"] }),
  });
  goIn(run);
  wait(run, TOWER.overture + 0.1);
  return session.tower;
};

describe("竊技 and a fused skill", () => {
  it("leaves it alone while it is the best one, under whatever name its damage is counted", () => {
    expect(robbed("bloodTornado").stolen).toBe("frost");
  });

  it("calls it by the name the player knows", () => {
    const tower = robbed("frost");
    expect(tower.stolen).toBe("whirl");
    expect(tower.laws[0].status).toContain(fusionDef("bloodTornado").name);
  });
});
