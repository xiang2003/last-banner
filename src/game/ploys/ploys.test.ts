import { describe, expect, it } from "vitest";
import {
  BAG,
  BAGS,
  BAG_IDS,
  BAG_RULES,
  CICADA,
  FORT,
  GATE,
  LURE,
  PASSAGE,
  PLOY,
  PLOYS,
  PLOY_IDS,
  SHORE,
  SNAKE,
  type PloyId,
} from "../../content/ploys";
import { STAGES } from "../../content/stages";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { DT, makeRun, slay, STILL, type Run } from "../../test-support/towerRun";
import type { MoveVector } from "../Input";
import { answerTo } from "./answer";
import { Chain } from "./chain";
import { Cicada } from "./cicada";
import { Feint } from "./feint";
import { Fort } from "./fort";
import { Gate } from "./gate";
import { Knife } from "./knife";
import { Lure } from "./lure";
import { Passage } from "./passage";
import { Shore } from "./shore";
import { Snake } from "./snake";
import { castOf } from "./Ploy";

/** What the traps have taken of the hero's health, as a share of all of it. */
const bites = new WeakMap<Run, number>();

/** A step in which nobody but the stratagem's trap hurts the hero. */
function tick(run: Run, move: MoveVector = STILL): void {
  const { session, hero, swarm, cues } = run;
  if (session.state === "levelup") session.choose(0);
  for (let i = 0; i < swarm.count; i++) if (swarm.common(i) && !ofPloy(run, i)) swarm.dismiss(i);
  const { hp } = hero;
  const traps = cues.count("ployTrap");
  session.update(DT, move);
  if (cues.count("ployTrap") > traps) bites.set(run, lost(run) + (hp - hero.hp) / hero.maxHp);
  else hero.hp = hp;
}

/** Whether the stratagem brought enemy `i` (they came after it began). */
const first = new WeakMap<Run, number>();
const ofPloy = (run: Run, i: number) => run.swarm.uid[i] >= (first.get(run) ?? 0);

/** Stratagem `id` has begun. */
function begin<T>(id: PloyId, kind: new () => T, seed = 3): { run: Run; rule: T } {
  const run = makeRun("graveyard", false, seed);
  for (let t = 0; t < 1; t += DT) run.session.update(DT, STILL);
  run.session["stillWeapons"]();
  first.set(run, run.swarm["nextUid"]);
  run.session.ploys.summon(id);
  while (run.session.ploys.phase !== "playing") tick(run);
  const { rule } = run.session.ploys;
  if (!(rule instanceof kind)) throw new Error("another stratagem");
  return { run, rule };
}

/** On until it is over (or `seconds` have passed), `move` told anew each step. */
function until(run: Run, seconds: number, move: () => MoveVector = () => STILL): void {
  for (let t = 0; t < seconds && run.session.ploys.phase === "playing"; t += DT) tick(run, move());
}

const outcome = ({ session }: Run) => session.ploys.record.at(-1)?.outcome;
const put = ({ hero }: Run, x: number, z: number) => hero.position.set(x, hero.position.y, z);
const lost = (run: Run) => bites.get(run) ?? 0;

const spot = (run: Run, uid: number) => {
  const i = run.swarm.indexOf(uid);
  return [run.swarm.x[i], run.swarm.z[i]] as const;
};

const field = () => {
  const run = makeRun("graveyard", false, 6);
  for (let t = 0; t < 1; t += DT) run.session.update(DT, STILL);
  run.session["stillWeapons"]();
  return run;
};

const carry = (run: Run, ...ids: (typeof BAG_IDS)[number][]) =>
  void run.session.ploys.bags.carried.push(...ids);

/** A fort that is empty, or not. */
const fort = (empty: boolean) => {
  for (let seed = 1; seed < 20; seed++) {
    const met = begin("fort", Fort, seed);
    if (met.rule.empty === empty) return met;
  }
  throw new Error("always the same");
};

const enter = ({ run, rule }: ReturnType<typeof fort>) => {
  put(run, rule.door.x, rule.door.z);
  until(run, 1);
};

describe("the strategist", () => {
  it("plays three different stratagems in a run, each in a quiet moment", () => {
    const run = makeRun("graveyard", false, 5);
    const { session, hero, cues } = run;
    const at: number[] = [];
    const alone: boolean[] = [];
    while (session.elapsed < 478) {
      const before = cues.count("ployComing");
      if (session.state === "levelup") session.choose(0);
      hero.hp = hero.maxHp;
      session.update(1 / 20, STILL);
      if (cues.count("ployComing") > before) at.push(session.elapsed);
      if (session.ploys.phase !== "idle")
        alone.push(session.omens.phase === "idle" && session.challenge.phase === "none");
    }
    expect(at.length).toBeGreaterThanOrEqual(2);
    expect(at[0]).toBeGreaterThan(PLOY.at[0] - PLOY.jitter - 0.1);
    expect(at.at(-1)).toBeLessThan(PLOY.at[2] + PLOY.jitter + PLOY.patience + 0.1);
    expect(alone.every(Boolean)).toBe(true);
    const ids = session.ploys.record.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stays at home while the lessons show", () => {
    const run = makeRun("graveyard");
    run.session.restart(undefined, "commander", "graveyard", false, { rank: 0, daily: null, calm: true });
    for (let t = 0; t < 110; t += 1 / 20) {
      if (run.session.state === "levelup") run.session.choose(0);
      run.hero.hp = run.hero.maxHp;
      run.session.update(1 / 20, STILL);
    }
    expect(run.cues.count("ployComing")).toBe(0);
  });

  it("casts his parts with the people of the battlefield, none of whom hides", () => {
    for (const stage of Object.values(STAGES)) {
      const cast = castOf(stage);
      expect(Object.values(cast).filter((id) => "stealth" in ENEMIES[id as EnemyId])).toEqual([]);
      expect(ENEMIES[cast.rider].speedMax).toBeGreaterThanOrEqual(ENEMIES[cast.foot].speedMax);
    }
  });

  it("leaves nothing behind when he is stopped in the middle", () => {
    for (const id of PLOY_IDS) {
      const { run } = begin(id, Object as unknown as new () => object);
      until(run, 2);
      run.session.ploys.stop();
      expect(run.swarm.guard).toBeUndefined();
      expect(run.session.ploys.phase).toBe("idle");
      expect(run.session.ploys.record).toEqual([]);
    }
  });
});

describe("聲東擊西", () => {
  it("rides down who waits for the drums", () => {
    const { run } = begin("feint", Feint);
    until(run, PLOYS.feint.seconds);
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeGreaterThan(0.1);
    expect(lost(run)).toBeLessThanOrEqual(PLOY.hurt + 0.01);
  });

  it("misses who steps aside when the birds rise", () => {
    const { run, rule } = begin("feint", Feint);
    const aside = () => {
      const { hero } = run;
      const out = Math.hypot(hero.position.x - from.x, hero.position.z - from.z);
      if (!rule.birds.up || out > 7) return STILL;
      return { x: -Math.sin(rule.side), z: Math.cos(rule.side) };
    };
    const from = { x: run.hero.position.x, z: run.hero.position.z };
    until(run, PLOYS.feint.seconds, aside);
    expect(outcome(run)).toBe("seen");
    expect(lost(run)).toBeLessThan(0.05);
    expect(run.session.ploys.bags.carried).toHaveLength(1);
  });

  it("wins nothing by men of straw", () => {
    const { run, rule } = begin("feint", Feint);
    const { count } = run.gems;
    const uid = rule.men[0];
    expect(run.session.ploys.straw(run.swarm.indexOf(uid))).toBe(true);
    slay(run, uid);
    expect(run.gems.count).toBe(count);
  });
});

describe("笑裡藏刀", () => {
  it("has one real chest", () => {
    const { run, rule } = begin("knife", Knife);
    const { x, z } = rule.chests[rule.truth];
    put(run, x, z);
    until(run, 1);
    expect(outcome(run)).toBe("seen");
    expect(lost(run)).toBe(0);
  });

  it("bites with the others, and goes away if nobody comes", () => {
    const { run, rule } = begin("knife", Knife);
    const { x, z } = rule.chests[(rule.truth + 1) % 3];
    put(run, x, z);
    until(run, 1);
    expect(outcome(run)).toBe("fallen");
    expect(run.cues.count("ployBite")).toBe(1);
    const other = begin("knife", Knife, 4).run;
    until(other, PLOYS.knife.seconds + 1);
    expect(outcome(other)).toBe("ignored");
    expect(other.session.ploys.bags.carried).toEqual([]);
  });
});

describe("金蟬脫殼", () => {
  it("gives a shadow to one of six, whom no blow can touch", () => {
    const { run, rule } = begin("cicada", Cicada);
    const { swarm, session } = run;
    const all = rule.men.map(({ uid }) => swarm.indexOf(uid));
    expect(all.filter((i) => session.ploys.shadows(i) === 0)).toHaveLength(CICADA.shells);
    expect(session.ploys.shadows(all[rule.real])).toBe(CICADA.shadows);
    swarm.damage(all[rule.real], 1e6, 0, 0);
    expect(swarm.isAlive(all[rule.real])).toBe(true);
  });

  it("is over when the true one is caught, and he can be struck again", () => {
    const { run, rule } = begin("cicada", Cicada);
    until(run, CICADA.changes[0] - 1);
    const { uid } = rule.men[rule.real];
    put(run, ...spot(run, uid));
    until(run, 1);
    expect(outcome(run)).toBe("seen");
    const i = run.swarm.indexOf(uid);
    expect(run.swarm.isExposed(i)).toBe(true);
    expect(
      rule.men.filter((m) => run.swarm.indexOf(m.uid) >= 0 && run.swarm.isAlive(run.swarm.indexOf(m.uid))),
    ).toHaveLength(1);
    const hp = run.swarm.hp[i];
    run.swarm.damage(i, 1, 0, 0);
    expect(run.swarm.hp[i]).toBeLessThan(hp);
  });

  it("bursts in the hand of who takes a shell", () => {
    const { run, rule } = begin("cicada", Cicada);
    until(run, CICADA.forms);
    put(run, ...spot(run, rule.men[(rule.real + 2) % 6].uid));
    until(run, 1);
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeGreaterThan(0.1);
  });

  it("goes along with the hero until the ring is closed, and nobody is caught while they change places", () => {
    const { run, rule } = begin("cicada", Cicada);
    until(run, CICADA.forms - 0.2, () => ({ x: 1, z: 0 }));
    expect(outcome(run)).toBeUndefined();
    for (const { uid } of rule.men) {
      const [x, z] = spot(run, uid);
      const { position } = run.hero;
      expect(Math.hypot(x - position.x, z - position.z)).toBeCloseTo(CICADA.ring, 0);
    }
    until(run, CICADA.changes[0] - CICADA.forms + 0.3);
    put(run, ...spot(run, rule.men[(rule.real + 1) % 6].uid));
    until(run, 0.2);
    expect(outcome(run)).toBeUndefined();
  });

  it("is seen through by whoever goes for the one with a shadow", () => {
    const { run, rule } = begin("cicada", Cicada);
    until(run, CICADA.forms);
    until(run, 4, () => {
      const { x, z } = run.hero.position;
      const to = answerTo(rule, run.swarm, x, z)!;
      const d = Math.hypot(to.x - x, to.z - z) || 1;
      return { x: (to.x - x) / d, z: (to.z - z) / d };
    });
    expect(outcome(run)).toBe("seen");
  });
});

describe("關門捉賊", () => {
  it("lets nobody through where the ring is firm, and closes", () => {
    const { run, rule } = begin("gate", Gate);
    const away = () => ({ x: -Math.cos(rule.weak), z: -Math.sin(rule.weak) });
    until(run, 5, away);
    const { hero } = run;
    expect(Math.hypot(hero.position.x - rule.x, hero.position.z - rule.z)).toBeLessThan(rule.radius);
    until(run, GATE.closes, away);
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeLessThanOrEqual(PLOY.hurt + 0.01);
  });

  it("gives way where the banners sway", () => {
    const { run, rule } = begin("gate", Gate);
    const loose = rule.men.filter(({ a }) => rule.loose(a));
    expect(loose.length).toBeGreaterThan(3);
    for (const { uid } of loose) slay(run, uid);
    until(run, GATE.closes, () => ({ x: Math.cos(rule.weak), z: Math.sin(rule.weak) }));
    expect(outcome(run)).toBe("seen");
  });

  it("is made of men who do nothing else until it is over", () => {
    const { run, rule } = begin("gate", Gate);
    const uid = rule.men[0].uid;
    expect(run.session.ploys.acts(run.swarm.indexOf(uid))).toBe(true);
    until(run, GATE.closes + 1);
    expect(run.session.ploys.acts(run.swarm.indexOf(uid))).toBe(false);
  });

  it("is weak there, and strong everywhere else", () => {
    const { run, rule } = begin("gate", Gate);
    const hit = (weak: boolean) => {
      const { uid } = rule.men.find(({ a }) => rule.loose(a) === weak)!;
      const i = run.swarm.indexOf(uid);
      const hp = run.swarm.hp[i];
      run.swarm.damage(i, 1, 0, 0);
      return hp - run.swarm.hp[i];
    };
    expect(hit(true)).toBeCloseTo(GATE.weak, 3);
    expect(hit(false)).toBeCloseTo(GATE.tough, 3);
  });
});

describe("空城計", () => {
  it("is empty where the birds sit: whoever dares goes in", () => {
    const bold = fort(true);
    expect(bold.run.cues.count("ployBirds")).toBe(0);
    enter(bold);
    expect(outcome(bold.run)).toBe("seen");
    expect(lost(bold.run)).toBe(0);
    const shy = fort(true);
    until(shy.run, FORT.waits + 1);
    expect(outcome(shy.run)).toBe("fallen");
    expect(lost(shy.run)).toBe(0);
  });

  it("is an ambush where they have flown up: whoever waits sees them come out", () => {
    const rash = fort(false);
    expect(rash.run.cues.count("ployBirds")).toBe(1);
    enter(rash);
    expect(outcome(rash.run)).toBe("fallen");
    expect(lost(rash.run)).toBeGreaterThan(0.1);
    const wary = fort(false);
    until(wary.run, FORT.waits + 1);
    expect(outcome(wary.run)).toBe("seen");
  });
});

describe("連環計", () => {
  it("burns from end to end once the torch falls", () => {
    const { run, rule } = begin("chain", Chain);
    until(run, 1);
    const i = run.swarm.indexOf(rule.men[(rule.bearer + 3) % rule.men.length]);
    const hp = run.swarm.hp[i];
    run.swarm.damage(i, 10, 0, 0);
    expect(hp - run.swarm.hp[i]).toBeCloseTo(1, 3);
    run.session.ploys.died(run.swarm.indexOf(rule.men[rule.bearer]));
    until(run, 4);
    expect(outcome(run)).toBe("seen");
    const left = rule.men.filter(
      (uid) => run.swarm.indexOf(uid) >= 0 && run.swarm.isAlive(run.swarm.indexOf(uid)),
    );
    expect(left).toEqual([]);
  });

  it("breaks the line of who lets it come", () => {
    const { run } = begin("chain", Chain);
    until(run, PLOYS.chain.seconds);
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeLessThanOrEqual(PLOY.hurt + 0.01);
  });
});

/** Straight for (x, z), and no further. */
const towards = ({ hero }: Run, x: number, z: number): MoveVector => {
  const [dx, dz] = [x - hero.position.x, z - hero.position.z];
  const d = Math.hypot(dx, dz);
  return d < 0.2 ? STILL : { x: dx / d, z: dz / d };
};
const held = ({ swarm }: Run) => swarm.afloat.slice(0, swarm.count).some((a) => a > 0);

describe("調虎離山", () => {
  it("shuts the way back to whoever follows the chest", () => {
    const { run, rule } = begin("lure", Lure);
    const i = () => run.swarm.indexOf(rule.bearer);
    let nearest = Infinity;
    until(run, 10, () => {
      const [x, z] = [run.swarm.x[i()], run.swarm.z[i()]];
      nearest = Math.min(nearest, Math.hypot(x - run.hero.position.x, z - run.hero.position.z));
      return towards(run, x, z);
    });
    expect(outcome(run)).toBe("fallen");
    expect(nearest).toBeGreaterThan(LURE.ahead * 0.6);
    expect(lost(run)).toBeGreaterThan(0.05);
    expect(held(run)).toBe(false);
  });

  it("leaves the chest to whoever stays in the camp", () => {
    const { run, rule } = begin("lure", Lure);
    const { swarm } = run;
    swarm.damage(swarm.indexOf(rule.bearer), 1e9, 0, 0);
    expect(swarm.isAlive(swarm.indexOf(rule.bearer))).toBe(true);
    const chests = run.session.chests.count;
    until(run, 14);
    expect(outcome(run)).toBe("seen");
    expect(lost(run)).toBe(0);
    expect(run.session.chests.count).toBeGreaterThan(chests);
    expect(held(run)).toBe(false);
  });
});

describe("a line on the ground", () => {
  it("goes along with the hero until he has seen it", () => {
    const { run, rule } = begin("lure", Lure);
    const { position } = run.hero;
    const from = position.x;
    until(run, LURE.settles - 0.1, () => ({ x: 1, z: 0 }));
    expect(position.x).toBeGreaterThan(from + 3);
    expect(Math.hypot(rule.x - position.x, rule.z - position.z)).toBeLessThan(0.3);
    until(run, 14);
    expect(outcome(run)).toBe("seen");
  });

  it("lets whoever was on his way there turn round", () => {
    const { run, rule } = begin("shore", Shore);
    put(run, rule.x, rule.z);
    until(run, SHORE.settles - 0.1);
    expect(run.session.ploys.phase).toBe("playing");
    until(run, 0.3);
    expect(outcome(run)).toBe("fallen");
  });
});

describe("打草驚蛇", () => {
  it("shows itself to whoever stands still, and bites whoever runs about", () => {
    const calm = begin("snake", Snake);
    until(calm.run, 14);
    expect(outcome(calm.run)).toBe("seen");
    expect(lost(calm.run)).toBe(0);
    const { swarm } = calm.run;
    const open = Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.isExposed(i));
    expect(open).toHaveLength(SNAKE.long);
    const { run } = begin("snake", Snake);
    until(run, 14, () => ({ x: 1, z: 0 }));
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeGreaterThan(0.05);
  });

  it("is heard in the grass, ever nearer", () => {
    const { run } = begin("snake", Snake);
    until(run, SNAKE.warns);
    expect(run.cues.count("ployGrass")).toBeGreaterThan(15);
  });
});

describe("暗度陳倉", () => {
  it("comes out before the blade of whoever waits where the crack ends", () => {
    const { run, rule } = begin("passage", Passage);
    until(run, 12, () => towards(run, rule.x, rule.z));
    expect(outcome(run)).toBe("seen");
    expect(lost(run)).toBe(0);
    expect(run.cues.count("ployCrack")).toBeGreaterThan(30);
  });

  it("turns after the hero for a while, and then no more", () => {
    const { run, rule } = begin("passage", Passage);
    const off = () => Math.hypot(rule.x - run.hero.position.x, rule.z - run.hero.position.z);
    const near = Math.hypot(PASSAGE.away, PASSAGE.off);
    until(run, PASSAGE.settles - 0.1, () => ({ x: 1, z: 0 }));
    expect(off()).toBeCloseTo(near, 0);
    const { x, z } = rule;
    until(run, 2);
    expect([rule.x - x, rule.z - z].every((d) => Math.abs(d) < 0.5)).toBe(true);
  });

  it("is blocked by whoever has stood there long enough, though he had to step aside", () => {
    const { run, rule } = begin("passage", Passage);
    until(run, PASSAGE.digs - 0.2, () => towards(run, rule.x, rule.z));
    until(run, 2, () => ({ x: 1, z: 0 }));
    expect(outcome(run)).toBe("seen");
  });

  it("surrounds whoever watches the drummers", () => {
    const { run } = begin("passage", Passage);
    until(run, 12);
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeGreaterThan(0.05);
    // Where they come out is shown before they do.
    expect(run.cues.count("ployHole")).toBeGreaterThan(2);
    expect(PASSAGE.away).toBeGreaterThan(PASSAGE.near * 1.5);
  });
});

describe("隔岸觀火", () => {
  it("turns both bands on whoever comes too near", () => {
    const { run, rule } = begin("shore", Shore);
    until(run, 10, () => towards(run, rule.x, rule.z));
    expect(outcome(run)).toBe("fallen");
    expect(lost(run)).toBeGreaterThan(0.05);
    const angry = rule.men.filter((uid) => run.swarm.isRoused(run.swarm.indexOf(uid)));
    expect(angry.length).toBeGreaterThan(SHORE.men - 4);
    expect(held(run)).toBe(false);
  });

  it("leaves the chest to whoever waits until they are done, but not for ever", () => {
    const { run, rule } = begin("shore", Shore);
    until(run, 20, () => (rule.spent ? towards(run, rule.x, rule.z) : STILL));
    expect(outcome(run)).toBe("seen");
    expect(lost(run)).toBe(0);
    const idle = begin("shore", Shore);
    until(idle.run, 25);
    expect(outcome(idle.run)).toBe("ignored");
    expect(held(idle.run)).toBe(false);
  });
});

describe("a trap", () => {
  it("never fells the hero", () => {
    const { run } = begin("chain", Chain);
    run.hero.hp = run.hero.maxHp * 0.15;
    until(run, PLOYS.chain.seconds);
    expect(outcome(run)).toBe("fallen");
    expect(run.hero.hp).toBeGreaterThanOrEqual(run.hero.maxHp * PLOY.floor - 1.01);
  });
});

describe("錦囊", () => {
  it("stays shut until it is needed, each kind for a need of its own", () => {
    const run = field();
    carry(run, "flee", "rise", "douse");
    for (let t = 0; t < 2; t += DT) run.session.update(DT, STILL);
    expect(run.session.ploys.bags.carried).toHaveLength(3);
  });

  it("走為上計: carries a hero in need away, heals him and spares him", () => {
    const run = field();
    carry(run, "flee");
    const { hero } = run;
    const from = hero.position.clone();
    hero.hp = hero.maxHp * (BAG_RULES.flee.below - 0.05);
    run.session.update(DT, STILL);
    expect(hero.position.distanceTo(from)).toBeCloseTo(BAG_RULES.flee.leap, 0);
    expect(hero.hp / hero.maxHp).toBeGreaterThan(BAG_RULES.flee.heal + 0.15);
    expect(hero.takeDamage(5, run.time.value + 1)).toBe(false);
  });

  it("擒賊擒王: lays a boss beside him open", () => {
    const run = field();
    carry(run, "king");
    const { x, z } = run.hero.position;
    const i = run.swarm.spawnAt(x + 5, z, 5000, ENEMY_INDEX.deathKnight);
    run.session.update(DT, STILL);
    expect([run.swarm.isExposed(i), run.swarm.isChilled(i)]).toEqual([true, true]);
  });

  it("借屍還魂: three fallen soldiers get up", () => {
    const run = field();
    const { roster } = run.session.loadout;
    for (const id of ["footman", "archer", "axe"] as const) roster.recruit(id);
    run.army.sync(roster, 0, 0);
    carry(run, "rise");
    for (const s of run.army.list) s.takeDamage(1e6, run.time.value);
    expect(run.army.list.filter((s) => s.fallen).length).toBeGreaterThanOrEqual(3);
    run.session.update(DT, STILL);
    expect(run.army.list.some((s) => s.fallen)).toBe(false);
  });

  it("釜底抽薪: strikes and holds the crowd that closes in", () => {
    const run = field();
    carry(run, "douse");
    const { x, z } = run.hero.position;
    for (let k = 0; k < BAG_RULES.douse.many + 4; k++) {
      const a = k * 0.7;
      run.swarm.spawnAt(x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5, 4, ENEMY_INDEX.skeleton);
    }
    const before = run.swarm.alive;
    for (let k = 0; k < 3; k++) run.session.update(DT, STILL);
    expect(run.swarm.alive).toBeLessThan(before - 20);
    expect(run.session.meter.list("ploy").map((r) => r.id)).toEqual(["douse"]);
  });

  it("carries three at most; after that a chest is the prize", () => {
    const run = field();
    const { ploys } = run.session;
    const wins = [1, 2, 3, 4].map(() => ploys.bags.win(ploys["c"]));
    expect(wins).toEqual([true, true, true, false]);
    expect(new Set(ploys.bags.carried).size).toBe(BAG.most);
    expect(Object.keys(BAGS)).toHaveLength(BAG_IDS.length);
  });
});
