import { describe, expect, it } from "vitest";
import { ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { ARTS_AT_ONCE, ENEMY_ARTS, type Art, type ArtKind, type ArtOf } from "../../content/enemyArts";
import { makeGameSwarm, makeHero, place } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { MODE } from "../EnemySwarm";
import { Hazards } from "../Hazards";
import { begin, release, type Duel } from "./arts";
import { EnemyAI } from "./EnemyAI";

const DT = 1 / 60;
const KNOWN = Object.entries(ENEMY_ARTS) as [EnemyId, Art][];

/** The art of `kind` that some enemy knows. */
function known<K extends ArtKind>(kind: K): ArtOf<K> {
  return KNOWN.find(([, art]) => art.kind === kind)![1] as ArtOf<K>;
}

/** `art` performed at (x, z) against a hero at the origin, who may walk (m/s). Returns what it lost, by time. */
function perform(art: Art, x: number, z: number, walk: (t: number) => [number, number] = () => [0, 0]) {
  const hazards = new Hazards();
  const hero = makeHero();
  hero.regen = 0;
  const d = Math.hypot(x, z);
  const duel: Duel = { x, z, hx: 0, hz: 0, dirX: -x / d, dirZ: -z / d, might: 1, turn: 0 };
  begin(art, hazards, 0, duel);
  const hits: number[] = [];
  let let_go = false;
  let marked = 0;
  for (let t = 0; t < 8; t += DT) {
    if (!let_go && t >= art.stand) {
      release(art, hazards, t, duel);
      let_go = true;
    }
    marked = Math.max(marked, hazards.list.length + hazards.waves.length);
    const [vx, vz] = walk(t);
    hero.position.x += vx * DT;
    hero.position.z += vz * DT;
    const before = hero.hp;
    hazards.update(DT, t, hero, undefined, true);
    if (hero.hp < before - 1e-6) hits.push(t);
  }
  return { hits, marked, hero, hazards };
}

describe("every attack", () => {
  it.each(KNOWN)("of %s is announced well before it can hurt", (_, art) => {
    const { hits, marked } = perform(art, 2, 0.4);
    expect(marked).toBeGreaterThan(0);
    expect(Math.min(9, ...hits)).toBeGreaterThan(0.65);
  });

  it.each(KNOWN.filter(([, art]) => art.kind !== "prison" && art.kind !== "crescent"))(
    "of %s strikes who does not mind it",
    (_, art) => {
      // Three turns: the way out may happen to be where the hero stands. (A short one is made from close by.)
      const near = art.kind === "sweep" || art.reach < 3 ? 1.6 : 3;
      expect(perform(art, near, 0).hits.length).toBeGreaterThan(0);
    },
  );
});

describe("the answer to", () => {
  it("箭雨: walk on", () => {
    expect(perform(known("rain"), 6, 0, () => [0, 5]).hits).toEqual([]);
  });

  it("迴旋鏢: they meet where the hero stood, and are not there beside it", () => {
    const art = known("cross");
    expect(perform(art, 6, 0).hits.length).toBeGreaterThan(0);
    expect(perform(art, 6, 0, (t) => [t < 0.5 ? -5 : 0, 0]).hits).toEqual([]);
  });

  it("光環: the gap; and it strikes but once", () => {
    const art = known("wave");
    const hazards = new Hazards();
    const spec = { ...art, x: 0, z: 0, dirX: 1, dirZ: 0, color: 0 };
    hazards.wave(0, 5, spec);
    const [inGap, struck] = [makeHero(), makeHero()];
    inGap.position.set(4, 0, 0);
    struck.position.set(-4, 0, 0);
    let hits = 0;
    const other = new Hazards();
    other.wave(0, 5, spec);
    for (let t = 0; t < 3; t += DT) {
      hazards.update(DT, t, inGap, undefined, true);
      const before = struck.hp;
      other.update(DT, t, struck, undefined, true);
      if (struck.hp < before) hits++;
    }
    expect(inGap.hp).toBe(inGap.maxHp);
    expect(hits).toBe(1);
    expect(other.waves).toHaveLength(0);
  });

  it("審判天秤: to the other side, and back", () => {
    const art = known("scales");
    // The thrower stands at +x, so the first half is the one at -z; the hero steps aside in between.
    const steps = (t: number): [number, number] => {
      if (t < 0.25) return [0, 5];
      return t > art.warn + 0.05 && t < art.warn + 0.6 ? [0, -5] : [0, 0];
    };
    const [one, other] = [perform(art, 5, 0, steps), perform(art, 5, 0, (t) => [0, -steps(t)[1]])];
    expect(Math.min(one.hits.length, other.hits.length)).toBe(0);
    expect(perform(art, 5, 0).hits.length).toBeGreaterThan(0);
  });

  it("鐵球迴旋: right beside it", () => {
    expect(perform(known("whirl"), 0.9, 0).hits).toEqual([]);
  });

  it("白骨囚籠: stand still", () => {
    const art = known("prison");
    expect(perform(art, 6, 0).hits).toEqual([]);
    expect(perform(art, 6, 0, (t) => [t < 0.36 ? 5 : 0, 0]).hits.length).toBeGreaterThan(0);
  });
});

function field(id: EnemyId, x: number) {
  const { swarm, time } = makeGameSwarm(seededRng(3));
  const hazards = new Hazards();
  const ai = new EnemyAI(swarm, hazards);
  const put = () => {
    const i = swarm.spawnAt(x, 0, 1e6, ENEMY_INDEX[id], 0, 0);
    place(swarm, i, x, 0);
    return i;
  };
  const modes = new Set<string>();
  const hero = makeHero();
  const wait = (seconds: number, i = 0) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ai.update(DT, time.value, 0, 0, 10);
      for (const h of hazards.list) modes.add(`${h.role} ${h.shape}`);
      if (swarm.mode[i] === MODE.dash) modes.add("dash");
      hazards.update(DT, time.value, hero, undefined, false);
    }
  };
  return { swarm, hazards, put, wait, modes };
}

describe("who performs it", () => {
  it("a charger takes turns between its charge and its art", () => {
    const { put, wait, modes } = field("boneGolem", 5);
    put();
    wait(16);
    expect([...modes]).toEqual(expect.arrayContaining(["dash", "strike circle"]));
  });

  it("a summoner still raises the dead", () => {
    const { swarm, put, wait, modes } = field("necromancer", 6);
    put();
    wait(16);
    expect(modes).toContain("strike ring");
    expect(swarm.count).toBeGreaterThan(1);
  });

  it("no more than so many of a kind at once; the others have their turn after them", () => {
    const { swarm, put, wait } = field("crossbowman", 7);
    const most = ARTS_AT_ONCE.snipe;
    for (let k = 0; k < most * 3; k++) put();
    const seen = new Set<number>();
    let peak = 0;
    for (let k = 0; k < 90; k++) {
      wait(0.1);
      let at = 0;
      for (let i = 0; i < swarm.count; i++)
        if (swarm.phase[i] === 4) {
          at++;
          seen.add(swarm.uid[i]);
        }
      peak = Math.max(peak, at);
    }
    expect(peak).toBe(most);
    expect(seen.size).toBeGreaterThan(most * 2);
  });

  it("of the common crowd only one in so many", () => {
    const { put, hazards, wait } = field("legionary", 1.8);
    for (let k = 0; k < 12; k++) put();
    wait(0.1);
    expect(hazards.list.filter((h) => h.shape === "arc")).toHaveLength(4);
  });
});
