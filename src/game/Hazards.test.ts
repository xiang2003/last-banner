import { describe, expect, it } from "vitest";
import { makeArmy, makeHero } from "../test-support/fixtures";
import { Hazards, type Hazard } from "./Hazards";
import { Roster } from "./army/Roster";

function shape(spec: Parameters<Hazards["strike"]>[3]): Hazard {
  return new Hazards().strike(0, 1, 0, spec);
}

describe("Hazard shapes", () => {
  it("circle and line", () => {
    const c = shape({ shape: "circle", x: 0, z: 0, radius: 2 });
    expect(Hazards.contains(c, 1.9, 0, 0)).toBe(true);
    expect(Hazards.contains(c, 2.4, 0, 0)).toBe(false);
    expect(Hazards.contains(c, 2.4, 0, 0.5)).toBe(true);

    const l = shape({ shape: "line", x: 0, z: 0, dirX: 0, dirZ: 1, length: 5, width: 0.5 });
    expect(Hazards.contains(l, 0.3, 4, 0)).toBe(true);
    expect(Hazards.contains(l, 0.8, 4, 0)).toBe(false);
    expect(Hazards.contains(l, 0, 6, 0)).toBe(false);
    expect(Hazards.contains(l, 0, -1, 0)).toBe(false);
  });

  it("arc covers a cone in front only", () => {
    const a = shape({ shape: "arc", x: 0, z: 0, dirX: 1, dirZ: 0, radius: 4, halfAngle: Math.PI / 4 });
    expect(Hazards.contains(a, 3, 0.5, 0)).toBe(true);
    expect(Hazards.contains(a, 1, 3, 0)).toBe(false);
    expect(Hazards.contains(a, -2, 0, 0)).toBe(false);
  });

  it("ring hits its band except in the gap", () => {
    const r = shape({ shape: "ring", x: 0, z: 0, inner: 2, radius: 6, dirX: 0, dirZ: 1, halfAngle: 0.4 });
    expect(Hazards.contains(r, 4, 0, 0)).toBe(true);
    expect(Hazards.contains(r, 0, 4, 0)).toBe(false); // in the gap
    expect(Hazards.contains(r, 0.5, 0.5, 0)).toBe(false); // inside the band
    expect(Hazards.contains(r, 8, 0, 0)).toBe(false); // beyond it
  });

  it("storm hits everywhere but the safe circles", () => {
    const st = shape({ shape: "storm", x: 0, z: 0, radius: 10, safe: [3, 0, -3, 2], safeRadius: 1.5 });
    expect(Hazards.contains(st, 0, 0, 0)).toBe(true);
    expect(Hazards.contains(st, 3, 0.5, 0.4)).toBe(false);
    expect(Hazards.contains(st, -3, 2, 0.4)).toBe(false);
    expect(Hazards.contains(st, 12, 0, 0)).toBe(false);
  });
});

describe("Hazards", () => {
  it("takes back what a boss has announced once it fights no more, and nobody else's", () => {
    const h = new Hazards();
    const spec = { shape: "circle", x: 0, z: 0, radius: 2 } as const;
    const ring = {
      x: 0,
      z: 0,
      dirX: 1,
      dirZ: 0,
      half: 0.5,
      radius: 6,
      speed: 4,
      color: 0,
      look: "plain",
    } as const;
    h.actor = 7;
    h.strike(0, 1, 30, spec);
    h.warning(0, 1, spec);
    h.fire(0, 5, spec);
    h.wave(0, 5, ring);
    h.actor = 0;
    h.strike(0, 1, 30, spec);
    h.wave(0, 5, ring);
    h.withdraw(7);
    // The ground he set alight burns on.
    expect(h.list.map((z) => [z.role, z.by])).toEqual(
      expect.arrayContaining([
        ["zone", 7],
        ["strike", 0],
      ]),
    );
    expect(h.list).toHaveLength(2);
    expect(h.waves.map((w) => w.by)).toEqual([0]);
  });

  it("whoever falls while a blow of theirs lands takes back the others once the step is over", () => {
    const h = new Hazards();
    const hero = makeHero();
    const spec = { shape: "circle", x: 0, z: 0, radius: 2 } as const;
    h.actor = 7;
    h.strike(0, 1, 5, spec);
    h.strike(0, 9, 5, spec);
    h.strike(0, 1, 5, spec);
    h.actor = 0;
    const other = h.strike(0, 9, 5, spec);
    // (What it struck burst, say, and that was its end.)
    hero.onHurt = () => h.withdraw(7);
    h.update(1 / 60, 1.01, hero, undefined, true);
    expect(h.list).toEqual([other]);
    h.actor = 7;
    h.strike(1, 1, 5, spec);
    h.withdraw(7);
    expect(h.list).toEqual([other]);
  });

  it("lands a strike only after its warning, hurting whoever is inside", () => {
    const h = new Hazards();
    const hero = makeHero();
    h.strike(0, 1, 30, { shape: "circle", x: 0, z: 0, radius: 2 });
    h.update(0.5, 0.5, hero, undefined, true);
    expect(hero.hp).toBe(hero.maxHp);
    h.update(0.6, 1.1, hero, undefined, true);
    expect(hero.hp).toBe(hero.maxHp - 30);
    expect(h.list).toHaveLength(0);

    h.strike(2, 0.5, 30, { shape: "circle", x: 10, z: 0, radius: 2 });
    h.update(1, 3, hero, undefined, true);
    expect(hero.hp).toBe(hero.maxHp - 30);
  });

  it("hits soldiers too, and nobody once the run is over", () => {
    const h = new Hazards();
    const hero = makeHero();
    const army = makeArmy();
    const roster = new Roster();
    roster.recruit("footman");
    army.sync(roster, 0, 0);
    const s = army.list[0];
    s.position.set(5, 0, 0);
    h.strike(0, 0.1, 40, { shape: "circle", x: 5, z: 0, radius: 1 });
    h.update(0.2, 0.2, hero, army, true);
    expect(s.hp).toBeLessThan(s.maxHp);

    const before = s.hp;
    h.strike(1, 0.1, 40, { shape: "circle", x: 5, z: 0, radius: 1 });
    h.update(0.2, 1.2, hero, army, false);
    expect(s.hp).toBe(before);
  });

  it("a strike with a share takes that share of max HP from the hero and every soldier it catches", () => {
    const h = new Hazards();
    const hero = makeHero();
    const army = makeArmy();
    const roster = new Roster();
    roster.recruit("footman");
    army.sync(roster, 0, 0);
    const s = army.list[0];
    s.position.set(1, 0, 0);
    h.strike(0, 0.1, 0, { shape: "circle", x: 0, z: 0, radius: 3, share: 0.5, ultimate: true });
    h.update(0.2, 0.2, hero, army, true);
    expect(hero.hp).toBeCloseTo(hero.maxHp * 0.5);
    expect(s.hp).toBeLessThan(s.maxHp * 0.75);
  });

  it("slows the hero inside a zone until it ends", () => {
    const h = new Hazards();
    const hero = makeHero();
    h.zone(0, 2, 0.5, { shape: "circle", x: 0, z: 0, radius: 2 });
    h.update(0.1, 0.1, hero, undefined, true);
    expect(h.heroSlow).toBe(0.5);
    hero.position.set(5, 0, 0);
    h.update(0.1, 0.2, hero, undefined, true);
    expect(h.heroSlow).toBe(1);
    hero.position.set(0, 0, 0);
    h.update(2, 2.2, hero, undefined, true);
    expect(h.list).toHaveLength(0);
  });

  it("flies projectiles that hit the hero once and vanish", () => {
    const h = new Hazards();
    const hero = makeHero();
    h.shoot(-6, 0, 1, 0, 10, 12, 20);
    let now = 0;
    for (let k = 0; k < 60; k++) h.update(1 / 60, (now += 1 / 60), hero, undefined, true);
    expect(hero.hp).toBe(hero.maxHp - 12);
    expect(h.shotCount).toBe(0);
  });

  it("whoever is named in the crossfire strikes the crowd too: with strikes, waves and shots", () => {
    const h = new Hazards();
    const hero = makeHero();
    hero.position.set(50, 0, 0);
    /** Which of three bystanders were struck, by whom it was. */
    const struckBy = (actor: number, lay: () => void): number[] => {
      const met = new Set<number>();
      const spots = [0, 2, 9];
      h.crossfire = {
        by: 7,
        strike: (x, z, reach, hits) =>
          spots.forEach((px, k) => {
            if (Math.hypot(px - x, z) <= reach + 0.4 && hits(px, 0, 0.4)) met.add(k);
          }),
      };
      h.actor = actor;
      lay();
      h.actor = 0;
      for (let t = 0; t <= 1; t += 1 / 60) h.update(1 / 60, t, hero, undefined, true);
      h.clear();
      return [...met].toSorted();
    };
    const lance = () => {
      h.strike(0, 0.1, 5, { shape: "line", x: -1, z: 0, dirX: 1, dirZ: 0, length: 4, width: 0.5 });
    };
    expect(struckBy(7, lance)).toEqual([0, 1]);
    expect(struckBy(3, lance)).toEqual([]);
    expect(struckBy(0, lance)).toEqual([]);
    const arrow = () => h.shoot(-2, 0, 1, 0, 8, 5, 20);
    expect(struckBy(7, arrow)).toEqual([0, 1]);
    expect(struckBy(0, arrow)).toEqual([]);
    const ring = () =>
      h.wave(0, 5, {
        x: -1,
        z: 0,
        dirX: -1,
        dirZ: 0,
        half: 1,
        radius: 5,
        speed: 10,
        color: 0,
        look: "steel",
      });
    expect(struckBy(7, ring)).toEqual([0, 1]);
    expect(struckBy(3, ring)).toEqual([]);
  });
});
