import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import {
  FATE,
  FATE_WAYS,
  GROWS,
  liesIn,
  SCENE_IDS,
  sceneDef,
  vowDef,
  VOWS,
  type Boon,
  type SceneId,
  type VowId,
} from "../../content/fates";
import { MARCH } from "../../content/march";
import { ENEMIES } from "../../content/enemies";
import { STAGE_IDS, STAGES } from "../../content/stages";
import { DT, makeRun, STILL, type Run } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { PLAIN_RUN } from "../Session";
import { drawn } from "./Fates";
import { drawRiddle } from "./riddle";
import { drawRoute, type Stop } from "./Route";

function march(seed = 3): Run {
  const run = makeRun("graveyard", false, seed);
  run.session.restart(NO_BOOSTS, "commander", "graveyard", false, { ...PLAIN_RUN, march: STAGE_IDS });
  return run;
}

/** Go to `stop`, wherever the hero is. */
function goTo({ session }: Run, stop: Stop): void {
  session.offers = [{ kind: "road", stop }];
  session.draft = "road";
  session.state = "levelup";
  session.elapsed = Math.max(session.elapsed, stop.layer * MARCH.seconds);
  session.choose(0);
}

/** The first stop of `layer`, as one of this kind. */
const stopAt = ({ session }: Run, layer: number, more: Partial<Stop>): Stop => ({
  ...session.march.route!.stops.find((s) => s.layer === layer)!,
  omen: undefined,
  rift: undefined,
  duel: undefined,
  scene: undefined,
  ...more,
});

/** The hero stands before `scene`. */
function meet(scene: SceneId, layer = 2, seed = 3): Run {
  const run = march(seed);
  const lands = sceneDef(scene).lands ?? ["graveyard"];
  goTo(run, stopAt(run, layer, { kind: "chance", scene, stage: lands[0] }));
  return run;
}

/** Do the `k`th thing, and see to everything until the map opens or somebody comes to blows. */
function through(run: Run, k: number): "map" | "clash" {
  const { session } = run;
  session.choose(k);
  for (let n = 0; n < 60 && session.state === "levelup"; n++) {
    if (session.draft === "road") return "map";
    session.choose(0);
  }
  return "clash";
}

/** Fight on for so long, whatever is offered. */
function fight(run: Run, seconds: number): void {
  const { session, hero } = run;
  for (let t = 0; t < seconds; t += DT) {
    while (session.state === "levelup" && session.draft !== "road") session.choose(0);
    hero.hp = hero.maxHp;
    session.update(DT, STILL);
  }
}

const boonsOf = (id: SceneId, choice: string): readonly Boon[] =>
  sceneDef(id)
    .choices.find((c) => c.id === choice)!
    .ends.flatMap((e) => e.boons);
const standing = ({ swarm }: Run) =>
  Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.isAlive(i) && !swarm.common(i));

describe("whom one can meet on a march", () => {
  it("lies on every map, where the land is theirs, never twice and never twice in a row", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const { stops } = drawRoute(seed, STAGE_IDS);
      const met = stops.filter((s) => s.kind === "chance");
      expect(met.length).toBeGreaterThanOrEqual(2);
      expect(met.length).toBeLessThanOrEqual(FATE.stops);
      expect(new Set(met.map((s) => s.scene)).size).toBe(met.length);
      expect(new Set(met.map((s) => s.layer)).size).toBe(met.length);
      for (const { scene, stage, layer, next } of met) {
        expect(liesIn(scene!, stage)).toBe(true);
        expect(FATE.layers).toContain(layer);
        expect(next.map((id) => stops[id].kind)).not.toContain("chance");
      }
      expect(stops.filter((s) => s.scene && s.kind !== "chance")).toEqual([]);
    }
  });

  it("can all be met, wherever the land is open", () => {
    const met = new Set<string>();
    for (let seed = 1; seed <= 300; seed++)
      for (const { scene } of drawRoute(seed, STAGE_IDS).stops) if (scene) met.add(scene);
    expect(met.size).toBe(SCENE_IDS.length);
    const stops = Array.from({ length: 60 }, (_, k) => drawRoute(k + 1, ["graveyard"]).stops).flat();
    expect(stops.filter(({ scene }) => scene && !liesIn(scene, "graveyard"))).toEqual([]);
  });

  it("is told in a few words", () => {
    expect(new Set(FATE_WAYS).size).toBe(FATE_WAYS.length);
    for (const id of SCENE_IDS) {
      const { name, text, choices } = sceneDef(id);
      expect(name.length).toBeLessThanOrEqual(6);
      expect(text.length).toBeLessThanOrEqual(30);
      expect(choices.length).toBeGreaterThanOrEqual(2);
      expect(choices.length).toBeLessThanOrEqual(3);
      for (const choice of choices) {
        expect(choice.name.length).toBeLessThanOrEqual(6);
        expect(choice.text.length).toBeLessThanOrEqual(16);
        for (const { words, boons } of choice.ends) {
          expect(words.length).toBeLessThanOrEqual(26);
          expect(boons.length).toBeGreaterThan(0);
          expect(boons.length).toBeLessThanOrEqual(4);
        }
      }
    }
    for (const { hint, ends } of Object.values(VOWS)) {
      expect(hint.length).toBeLessThanOrEqual(13);
      for (const { says } of ends) expect(says.length).toBeLessThanOrEqual(22);
    }
  });

  it("makes no promise nobody could have been given", () => {
    const given = new Set(
      SCENE_IDS.flatMap((id) => sceneDef(id).choices.flatMap((c) => c.ends.flatMap((e) => e.boons))).flatMap(
        (b) => (b.kind === "vow" ? [b.id] : []),
      ),
    );
    // (三尊石像: what comes of it is only known once they have spoken.)
    given.add("stones");
    expect([...given].toSorted()).toEqual(Object.keys(VOWS).toSorted());
  });
});

describe("what one does about them", () => {
  it.each(SCENE_IDS)("%s: everything one can do leads on, early and late", (id) => {
    for (const layer of [1, 5])
      for (const k of sceneDef(id).choices.keys())
        for (const seed of [1, 2, 3, 4]) {
          const run = meet(id, layer, seed);
          const { session, swarm, hero } = run;
          expect([session.state, session.draft]).toEqual(["levelup", "chance"]);
          expect(session.offers.map((o) => o.kind)).toEqual(sceneDef(id).choices.map(() => "fate"));
          expect(swarm.count).toBe(0);
          expect(session.canReroll).toBe(false);
          const before = session.elapsed;
          session.choose(k);
          // What came of it is told before anything is given.
          expect(session.offers.map((o) => o.kind)).toEqual(["onward"]);
          const how = through(run, 0);
          expect(hero.hp).toBeGreaterThan(0);
          expect(hero.hp).toBeLessThanOrEqual(hero.maxHp);
          expect([...session.march.fates.taken.values()]).toEqual([`${id}/${sceneDef(id).choices[k].id}`]);
          const clashes = boonsOf(id, sceneDef(id).choices[k].id).some((b) => b.kind === "fight");
          expect(how).toBe(clashes ? "clash" : "map");
          expect(session.elapsed - before).toBe(clashes ? 0 : MARCH.seconds);
          if (!clashes) continue;
          fight(run, 20);
          expect(swarm.alive).toBeGreaterThan(3);
          expect(standing(run).length).toBeGreaterThan(0);
        }
  });

  it("goes on to the next stop as from any other, and tells of it in the end", () => {
    const run = meet("inn", 1);
    const { session } = run;
    expect(through(run, 1)).toBe("map");
    goTo(run, stopAt(run, 2, { kind: "battle" }));
    expect(session.state).toBe("playing");
    expect(session.met).toBe(false);
    expect(session.march.fates.now).toBeNull();
    const { path, stops } = session.march.record(false)!;
    expect(stops).toBe(1);
    expect(path[0]).toMatchObject({ kind: "chance", way: "inn/tale" });
    expect(path[1].way).toBeUndefined();
  });

  it("costs what it says and never the last of one's life", () => {
    const run = meet("bridge");
    const { hero } = run;
    hero.hp = hero.maxHp;
    run.session.choose(0);
    expect(hero.hp / hero.maxHp).toBeCloseTo(0.75, 1);
    const weak = meet("bridge");
    weak.hero.hp = weak.hero.maxHp * 0.2;
    weak.session.choose(0);
    expect(weak.hero.hp / weak.hero.maxHp).toBeCloseTo(FATE.spares, 1);
    const dying = meet("bridge");
    dying.hero.hp = 3;
    dying.session.choose(0);
    expect(dying.hero.hp).toBe(3);
  });

  it("gives and takes for the rest of the march, and turns a life round", () => {
    const smith = meet("forge");
    const { maxHp } = smith.hero;
    smith.session.choose(1);
    expect(smith.hero.maxHp / maxHp).toBeCloseTo(1.2, 1);
    const old = meet("ferry");
    old.session.choose(0);
    expect(old.hero.maxHp / maxHp).toBeCloseTo(0.88, 1);
    const twin = meet("twin");
    twin.hero.hp = twin.hero.maxHp * 0.3;
    twin.session.choose(0);
    expect(twin.hero.hp / twin.hero.maxHp).toBeCloseTo(0.7, 5);
  });

  it("brings iron home", () => {
    const run = meet("forge");
    through(run, 2);
    expect(run.session.march.record(false)!.iron).toBe(4);
    expect(march().session.march.record(false)!.iron).toBeUndefined();
  });

  it("deals 塔之恩賜 without the one that counts floors", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { session } = meet("shrine", 2, seed);
      session.choose(1);
      session.choose(0);
      expect(session.draft).toBe("blessing");
      expect(session.offers).toHaveLength(3);
      expect(session.offers.map((o) => o.kind === "blessing" && o.id)).not.toContain("skyward");
    }
  });

  it("is the same again from the same seed", () => {
    expect(thrown(5)).toBe(thrown(5));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(thrown)).size).toBe(2);
  });
});

describe("what was promised", () => {
  it("comes once, on the next field that is fought over", () => {
    const run = promised("owner");
    const { session } = run;
    field(run, 3);
    expect(session.march.fates.waiting).toEqual([]);
    const giant = STAGES.graveyard.events[0].enemy;
    const guests = () => session.stage.events.filter((ev) => ev.announce === VOWS.owner.ends[0].says);
    expect(guests()).toMatchObject([{ enemy: giant, count: 1 }]);
    fight(run, FATE.guestAt + 2);
    expect(standing(run).map((i) => run.swarm.kinds[run.swarm.kind[i]].name)).toContain(ENEMIES[giant].name);
    field(run, 4);
    expect(guests()).toEqual([]);
  });

  it("waits with an omen until there is a field without anything of its own", () => {
    const run = promised("stars");
    const { session } = run;
    field(run, 3, { kind: "duel", duel: "deathKnight", stage: "abyss" });
    expect(session.march.fates.waiting).toEqual(["stars"]);
    field(run, 4);
    expect(session.march.fates.waiting).toEqual([]);
    fight(run, FATE.omenAt + 1);
    expect(session.omens.phase).not.toBe("idle");
  });

  it("grows for some stops: a tree with chests under it", () => {
    const run = promised("tree", 2);
    const { session } = run;
    for (let layer = 3; layer < 2 + GROWS; layer++) {
      field(run, layer);
      expect(session.march.fates.waiting).toEqual(["tree"]);
    }
    field(run, 2 + GROWS);
    expect(session.march.fates.waiting).toEqual([]);
    const drafts: string[] = [];
    for (let t = 0; t < 6; t += DT) {
      while (session.state === "levelup") {
        drafts.push(session.draft);
        session.choose(0);
      }
      session.update(DT, { x: Math.sin(t * 4), z: Math.cos(t * 4) });
    }
    expect(drafts.filter((d) => d === "chest").length).toBeGreaterThan(0);
  });

  it.each(["torches", "foretold", "plan"] as const)("%s: makes the last battle easier", (id) => {
    const run = promised(id);
    const { session } = run;
    field(run, 5);
    expect([session.stage.hpMul, session.stage.hurtMul]).toEqual([MARCH.hp[5], MARCH.hurt[5]]);
    const boss = session.march.route!.stops.at(-1)!;
    goTo(run, boss);
    const { hp = 1, hurt = 1 } = vowDef(id).ends[0].deeds[0] as { hp?: number; hurt?: number };
    expect(session.stage.hpMul).toBeCloseTo(MARCH.hp[8] * hp);
    expect(session.stage.hurtMul).toBeCloseTo(MARCH.hurt[8] * hurt);
  });

  it("lets a giant that was freed come back when the master is there", () => {
    const run = meet("beast");
    const { session } = run;
    through(run, 0);
    const boss = session.march.route!.stops.at(-1)!;
    expect(session.march.comers(boss)).toContain(STAGES.graveyard.events[0].enemy);
    goTo(run, boss);
    fight(run, MARCH.masterAfter + FATE.lastAt - 1);
    expect(session.mounts.riding).toBeNull();
    fight(run, 6);
    expect(session.mounts.riding).toBe(STAGES.graveyard.events[0].enemy);
    // (It is not the one from their stable.)
    expect(session.mounts.came).toBe(0);
  });

  it("lights the way back once", () => {
    const run = promised("light");
    const { session, hero } = run;
    goTo(run, session.march.route!.stops.at(-1)!);
    expect(hero.wings).toBeNull();
    fight(run, FATE.toldAt + 1);
    expect(hero.wings).not.toBeNull();
    hero.hp = 1;
    hero.takeDamage(5000, 1e6);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBeGreaterThan(1);
  });

  it("leaves it open whose side a deserter is on", () => {
    const sides = Array.from({ length: 40 }, (_, k) => {
      const run = march(k + 1);
      run.session.march.fates.vow("turncoat", 3);
      goTo(run, run.session.march.route!.stops.at(-1)!);
      return run.session.stage.hpMul < MARCH.hp[8] ? "friend" : "foe";
    });
    const friends = sides.filter((s) => s === "friend").length;
    expect(friends).toBeGreaterThan(12);
    expect(friends).toBeLessThan(36);
  });

  it("weakens those of the next stops for as many as it says, and of no camp", () => {
    const run = meet("courier");
    const { session } = run;
    through(run, 1);
    field(run, 3, { kind: "camp" });
    session.choose(0);
    field(run, 4);
    expect(session.stage.hpMul).toBeCloseTo(MARCH.hp[4] * 0.85);
    expect(session.stage.hurtMul).toBeCloseTo(MARCH.hurt[4] * 0.85);
    field(run, 5);
    expect(session.stage.hpMul).toBeCloseTo(MARCH.hp[5] * 0.85);
    field(run, 6);
    expect(session.stage.hpMul).toBe(MARCH.hp[6]);
  });

  it("brings more of them where a flag is carried", () => {
    const run = meet("flag");
    through(run, 0);
    field(run, 3);
    expect(run.session.stage.waves[0].rateMul).toBeCloseTo(1.4 * 1.25);
  });
});

describe("the three statues", () => {
  it("leave exactly one place where one of them alone is right", () => {
    const at = ["左邊", "中間", "右邊"];
    const answers = [0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) {
      const { words, answer } = drawRiddle(seededRng(seed));
      answers[answer]++;
      const holds = (chest: number) =>
        words.filter((said, self) => {
          const of = said.includes("我") ? self : at.findIndex((place) => said.includes(place));
          expect(of).toBeGreaterThanOrEqual(0);
          return (of === chest) !== said.includes("不在");
        }).length === 1;
      expect([0, 1, 2].filter(holds)).toEqual([answer]);
    }
    expect(Math.min(...answers)).toBeGreaterThan(60);
  });

  it("have the chest behind the one that has it, and mind being wrong", () => {
    let right = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const { session } = meet("statues", 2, seed);
      session.choose(1);
      const [offer] = session.offers;
      const won = offer.kind === "onward" && offer.end.boons.some((b) => b.kind === "chest");
      if (won) right++;
      expect(session.march.fates.waiting).toEqual(won ? [] : ["stones"]);
    }
    expect(right).toBeGreaterThan(3);
    expect(right).toBeLessThan(20);
  });
});

it("draws as often as it says", () => {
  const rng = seededRng(7);
  const count = { a: 0, b: 0 };
  for (let k = 0; k < 4000; k++)
    count[drawn([{ share: 0.6, id: "a" } as const, { share: 0.4, id: "b" } as const], rng).id]++;
  expect(count.a / 4000).toBeCloseTo(0.6, 1);
});

/** How the dice fall for whoever bets on them. */
function thrown(seed: number): string | false {
  const { session } = meet("gamblers", 2, seed);
  session.choose(0);
  const [offer] = session.offers;
  return offer.kind === "onward" && offer.end.words;
}

/** A run that has been given its word on `id`, at the stop `layer`. */
function promised(id: VowId, layer = 2): Run {
  const run = march(4);
  run.session.march.fates.vow(id, layer);
  return run;
}

/** On to a field at the stop `layer`. */
function field(run: Run, layer: number, more: Partial<Stop> = { kind: "battle", stage: "graveyard" }): void {
  goTo(run, stopAt(run, layer, more));
}
