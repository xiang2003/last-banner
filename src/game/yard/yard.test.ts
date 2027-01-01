import { describe, expect, it } from "vitest";
import { SOLDIERS, type SoldierId } from "../../content/army";
import { NO_BOOSTS } from "../../content/armory";
import type { EnemyId } from "../../content/enemies";
import { formsOf } from "../../content/evolutions";
import { FUSION_IDS } from "../../content/fusions";
import { HERO_IDS, HEROES } from "../../content/heroes";
import { PASSIVES, WEAPONS, type WeaponId } from "../../content/upgrades";
import { YARD } from "../../content/yard";
import { makeRun, wait } from "../../test-support/towerRun";
import { Loadout, MAX_PASSIVES, MAX_WEAPONS } from "../progression";
import { PLAIN_RUN, type Session } from "../Session";
import { fits, put, racksOf, stepAt, stepsOf, type Piece } from "./racks";
import { crowdOf } from "./Yard";

const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
/** Everything for everybody. */
const PIECES: Piece[] = [
  ...new Map(
    HERO_IDS.flatMap((id) => racksOf(HEROES[id].weapon)).map((piece) => [`${piece.kind}:${piece.id}`, piece]),
  ).values(),
];

const inYard = (seed = 3) => {
  const field = makeRun("graveyard", false, seed);
  field.session.restart(NO_BOOSTS, "thane", "graveyard", false, { ...PLAIN_RUN, yard: true, seed });
  return field;
};
type Field = ReturnType<typeof inYard>;
const standing = ({ swarm }: Field) =>
  Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.isAlive(i));
const spots = (field: Field) =>
  standing(field).map((i) => [field.swarm.x[i], field.swarm.z[i]].map((v) => Math.round(v * 2) / 2));
const dealt = ({ meter }: Session) => meter.total;

describe("the racks of 練武場", () => {
  it("has every piece go as far as it goes, and back to where it lay", () => {
    for (const piece of PIECES) {
      const loadout = new Loadout();
      const seen = [stepAt(loadout, piece)];
      for (let step = 1; step <= stepsOf(piece); step++) {
        put(loadout, piece, step);
        seen.push(stepAt(loadout, piece));
      }
      put(loadout, piece, 0);
      seen.push(stepAt(loadout, piece));
      const way = Array.from({ length: stepsOf(piece) + 1 }, (_, k) => k);
      expect({ piece, seen }).toEqual({ piece, seen: [...way, 0] });
    }
  });

  it("has everything there is, and for each hero all but what belongs to another", () => {
    const most = WEAPON_IDS.length + FUSION_IDS.length;
    const all = most + Object.keys(PASSIVES).length + Object.keys(SOLDIERS).length;
    expect(PIECES).toHaveLength(all);
    for (const id of HERO_IDS) {
      const racks = racksOf(HEROES[id].weapon);
      expect(racks).toContainEqual({ kind: "weapon", id: HEROES[id].weapon });
      const others = racks.filter((p) => p.kind === "weapon" && "exclusive" in WEAPONS[p.id]);
      expect(others.every((p) => p.id === HEROES[id].weapon)).toBe(true);
    }
  });

  it("has a weapon at its last level in each of its forms", () => {
    for (const id of WEAPON_IDS) {
      const loadout = new Loadout();
      const forms = formsOf(id).map((_, k) => {
        put(loadout, { kind: "weapon", id }, 3 + k);
        return [loadout.evolved.get(id), loadout.weapons.get(id)];
      });
      expect(forms).toEqual(formsOf(id).map((form) => [form, WEAPONS[id].levels.length]));
    }
  });

  it("lets nobody carry more than on a battlefield", () => {
    const loadout = new Loadout();
    const take = (fused: boolean) => {
      for (const piece of PIECES)
        if ((piece.kind === "fusion") === fused && fits(loadout, piece)) put(loadout, piece, 1);
    };
    take(false);
    expect([loadout.weapons.size, loadout.passives.size]).toEqual([MAX_WEAPONS, MAX_PASSIVES]);
    expect(loadout.roster.room).toBe(false);
    take(true);
    expect(loadout.weapons.size).toBeLessThanOrEqual(MAX_WEAPONS);
    // What is worn can always be changed.
    const worn = PIECES.filter((piece) => stepAt(loadout, piece) > 0);
    expect(worn.every((piece) => fits(loadout, piece))).toBe(true);
  });
});

describe("練武場", () => {
  it("has men of straw that take everything and go nowhere", () => {
    const field = inYard();
    const { session } = field;
    wait(field, 1);
    const at = spots(field);
    expect(at).toHaveLength(12);
    session.outfit({ kind: "weapon", id: session.heroDef.weapon }, 2);
    wait(field, 20);
    expect(dealt(session)).toBeGreaterThan(300);
    wait(field, 1);
    expect(spots(field)).toHaveLength(12);
    expect([session.kills, session.state, session.xp.level]).toEqual([0, "playing", 1]);
  });

  it("sends live ones one after the other, who do the hero no harm and leave nothing behind", () => {
    const field = inYard();
    const { session, hero, swarm } = field;
    session.yard.call({ foe: "skeleton", crowd: 40, straw: false });
    session.outfit({ kind: "weapon", id: session.heroDef.weapon }, 3);
    wait(field, 30);
    expect(session.kills).toBeGreaterThan(40);
    expect(swarm.alive).toBeGreaterThan(10);
    // (Wounds are felt, and close again.)
    expect(hero.hp).toBeGreaterThan(hero.maxHp * 0.5);
    expect([session.state, session.xp.level, session.xp.progress]).toEqual(["playing", 1, 0]);
  });

  it("goes on when a master falls, and another comes", () => {
    const field = inYard();
    const { session, swarm } = field;
    const foe: EnemyId = session.stage.finalBoss;
    session.yard.call({ foe, crowd: 40, straw: false });
    wait(field, 2);
    expect(swarm.alive).toBe(1);
    const [boss] = standing(field);
    swarm.damage(boss, 1e9, 0, 0);
    wait(field, 3);
    expect([session.state, swarm.alive]).toEqual(["playing", 1]);
  });

  it("calls a great one alone, and no crowd of elites", () => {
    expect(crowdOf("skeleton", 40)).toBe(40);
    expect(crowdOf("necromancer", 1)).toBe(1);
    expect(crowdOf("necromancer", 40)).toBeLessThanOrEqual(40);
    expect(YARD.elites).toBeLessThan(YARD.crowds[1]);
  });

  it("has whom one takes along in the field, and sends them home again", () => {
    const field = inYard();
    const { session, army } = field;
    const piece = { kind: "soldier", id: Object.keys(SOLDIERS)[0] as SoldierId } as const;
    session.outfit(piece, 3);
    expect(army.list.map(({ star }) => star)).toEqual([3]);
    session.outfit(piece, 0);
    expect(army.list).toHaveLength(0);
  });

  it("changes nothing in the runs after it, and nowhere else can one help oneself", () => {
    const field = inYard();
    const { session, hero } = field;
    wait(field, 5);
    expect(hero.immortal).toBe(true);
    session.restart(NO_BOOSTS, "thane", "graveyard", false, { ...PLAIN_RUN, seed: 4 });
    expect([session.yard.on, session.yard.tame, hero.immortal]).toEqual([false, false, false]);
    session.outfit({ kind: "weapon", id: "fireball" as WeaponId }, 3);
    expect(session.loadout.weapons.size).toBe(1);
  });
});
