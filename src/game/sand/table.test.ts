import { describe, expect, it } from "vitest";
import { CLASS_IDS, SOLDIERS, type SoldierId } from "../../content/army";
import { DANCE } from "../../content/dancer";
import { ENEMY_IDS, ENEMY_INDEX } from "../../content/enemies";
import { HERO_IDS, type HeroId } from "../../content/heroes";
import { ARRAYS, SAND, SAND_GRADES, SAND_LANDS, SEATS, TACTIC, type TacticId } from "../../content/sand";
import { HOSTS } from "../../content/throne";
import { atTable, sweepTheTable, wait, type SandRun } from "../../test-support/sandRun";
import { DT, STILL } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { HERO, MIDDLE, spotOf, type Piece } from "./Board";
import { SandBot } from "./sandBot";

/** Buy one of `type` for nothing. */
function enlist({ sand }: SandRun, type: SoldierId): Piece {
  sand.board.gold += SAND.price;
  sand.board.shop[0] = type;
  expect(sand.act("buy", 0)).toBe(true);
  return sand.board.pieces.findLast((p) => p.type === type)!;
}
const soldierOf = ({ army }: SandRun, { uid }: Piece) => army.list.find((s) => s.uid === uid)!;
/** Every formation up to `wave` is broken, each card answered with the first one, and one plans for `wave`. */
function goTo(run: SandRun, wave: number): void {
  const { session, sand } = run;
  while (sand.wave < wave) {
    if (session.draft === "plan") sand.act("begin");
    else if (session.state === "levelup") session.choose(0);
    sweepTheTable(run);
  }
  while (session.state === "levelup" && session.draft !== "plan") session.choose(0);
}
const foes = ({ swarm }: SandRun) =>
  Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.isAlive(i));
/** The life of the weakest of them. */
const common = (run: SandRun) => Math.min(...foes(run).map((i) => run.swarm.maxHp[i]));
/** A table as the bot plays it to its end. */
function played() {
  const run = atTable({}, "lich", 5);
  const bot = new SandBot(seededRng(7));
  while (run.session.state === "playing" || run.session.state === "levelup") {
    if (run.session.state === "levelup") bot.play(run.session);
    else run.session.update(DT, STILL);
  }
  return run.session.report().sand!;
}
/** A table for which stratagem `id` has been chosen. */
function planned(id: TacticId, hero: HeroId = "commander"): SandRun {
  const run = atTable({}, hero);
  run.sand.take(id);
  return run;
}
const fall = (run: SandRun) => {
  // (Later than any moment of grace.)
  run.hero.takeDamage(run.hero.maxHp * 50, run.time.value + 5);
};

describe("while one plans", () => {
  it("time stands still, and the formation stands there asleep", () => {
    const run = atTable();
    const { session, sand, swarm, time } = run;
    expect([session.state, session.draft, sand.phase, sand.wave]).toEqual(["levelup", "plan", "plan", 1]);
    const all = foes(run);
    expect(all.length).toBe(sand.bands.reduce((n, b) => n + b.spots.length, 0));
    expect(all.every((i) => swarm.asleep(i))).toBe(true);
    const was = all.map((i) => [swarm.x[i], swarm.z[i]]);
    const now = time.value;
    for (let k = 0; k < 60; k++) session.update(DT, { x: 1, z: 0 });
    expect(time.value).toBe(now);
    expect(all.map((i) => [swarm.x[i], swarm.z[i]])).toEqual(was);
  });

  it("whoever is bought, moved or sold is seen at once where they stand", () => {
    const run = atTable();
    const { sand, army } = run;
    const before = army.list.length;
    const one = enlist(run, "shieldbearer");
    expect(army.list).toHaveLength(before + 1);
    const at = (piece: Piece) => {
      const { x, z } = soldierOf(run, piece).position;
      return { x, z };
    };
    expect(at(one)).toEqual(spotOf(one.at));
    sand.act("move", one.uid, 0);
    expect(at(one)).toEqual(spotOf(0));
    sand.act("move", HERO, 8);
    expect([run.hero.position.x, run.hero.position.z]).toEqual([spotOf(8).x, spotOf(8).z]);
    sand.act("sell", one.uid);
    expect(army.list).toHaveLength(before);
  });

  it("nothing can be done that cannot be paid, and nothing under a card", () => {
    const run = atTable();
    const { sand, session } = run;
    sand.board.gold = 0;
    const { turns } = sand;
    expect([sand.act("buy", 0), sand.act("again"), sand.act("grow"), sand.act("sell", 99)]).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(sand.turns).toBe(turns);
    goTo(run, 3);
    // (After the second formation a stratagem is to be chosen first.)
    const other = atTable();
    for (let k = 0; k < 2; k++) {
      other.sand.act("begin");
      sweepTheTable(other);
    }
    expect(other.session.draft).toBe("tactic");
    expect(other.sand.act("begin")).toBe(false);
    other.session.choose(0);
    expect(other.session.draft).toBe("plan");
    expect(other.sand.act("begin")).toBe(true);
    expect(other.sand.act("again")).toBe(false);
    expect(session.state).toBe("levelup");
  });

  it("the hero's weapons grow with the tent, and change their shape in a big one", () => {
    const run = atTable();
    const { sand, session } = run;
    sand.board.gold = 999;
    for (let level = 2; level <= SAND.shaped; level++) {
      expect(sand.act("grow")).toBe(true);
      const [own] = session.weaponLevels().values();
      expect(own).toBe(SAND.arms[level - 1]);
    }
    expect(session.draft).toBe("evolve");
    expect(session.offers.length).toBeGreaterThan(1);
    session.choose(0);
    expect(session.draft).toBe("plan");
    expect(sand.act("grow")).toBe(true);
  });
});

describe("the drum", () => {
  it("wakes them one band after the other, and nobody steps off the table", () => {
    const run = atTable();
    const { sand, swarm, session, hero, cues } = run;
    sand.act("begin");
    expect([session.state, sand.phase, cues.count("sandDrum")]).toEqual(["playing", "fight", 1]);
    wait(run, 0.5);
    const awake = foes(run).filter((i) => !swarm.asleep(i)).length;
    expect(awake).toBeGreaterThan(0);
    expect(awake).toBeLessThan(foes(run).length);
    const { x, z } = hero.position;
    for (let t = 0; t < 8 && session.state === "playing"; t += DT) {
      hero.hp = hero.maxHp;
      session.update(DT, { x: 1, z: 1 });
      for (const i of foes(run))
        expect(Math.max(Math.abs(swarm.x[i]), Math.abs(swarm.z[i]))).toBeLessThan(SAND.half);
      expect([hero.position.x, hero.position.z]).toEqual([x, z]);
    }
  });

  it("is the last thing one does before the formation is broken: then there is pay, a rest, and another", () => {
    const run = atTable();
    const { sand, hero, session, cues } = run;
    sand.board.gold = 0;
    const shop = sand.board.shop.join();
    sand.act("begin");
    hero.hp = 1;
    sweepTheTable(run);
    expect([session.state, session.draft, sand.wave, sand.broken]).toEqual(["levelup", "plan", 2, 1]);
    expect(sand.board.gold).toBe(SAND.pay);
    expect(hero.hp).toBeGreaterThanOrEqual(hero.maxHp * SAND.mends);
    expect(sand.board.shop.join()).not.toBe(shop);
    expect(cues.count("sandBroken")).toBe(1);
    sand.act("begin");
    sweepTheTable(run);
    expect(sand.board.gold).toBe(SAND.pay * 2 + SAND.more);
  });

  it("calls everybody who has fallen back for the next one", () => {
    const run = atTable();
    const one = enlist(run, "shieldbearer");
    run.sand.act("begin");
    wait(run, 0.2);
    const s = soldierOf(run, one);
    run.army.hurt(s, 1e6, run.time.value);
    run.army.hurt(s, 1e6, run.time.value);
    run.army.hurt(s, 1e6, run.time.value);
    expect(s.alive).toBe(false);
    wait(run, 6);
    // (Nobody gets up again while it lasts.)
    expect(s.alive).toBe(false);
    sweepTheTable(run);
    expect(soldierOf(run, one).alive).toBe(true);
  });

  it("leaves nobody waiting for ever: once the provisions are gone it ends", () => {
    const run = atTable();
    const { sand, session, swarm, hero } = run;
    sand.left = 0;
    sand.act("begin");
    let t = 0;
    for (; t < SAND.starves + 60 && session.state === "playing"; t += DT) {
      for (const i of foes(run)) swarm.hp[i] = swarm.maxHp[i];
      if (t < SAND.starves - 1) hero.hp = hero.maxHp;
      session.update(DT, STILL);
    }
    expect(session.state).toBe("dead");
    expect(t).toBeGreaterThan(SAND.starves - 1);
  });
});

describe("when the hero would fall", () => {
  it("the same formation is set up once more, with something in the purse, as often as the grade allows", () => {
    const run = atTable({ grade: 1 });
    const { sand, session, hero, cues } = run;
    sand.board.gold = 0;
    const stood = sand.bands.map((b) => b.spots);
    for (let k = 1; k <= SAND_GRADES[1].retries; k++) {
      sand.act("begin");
      wait(run, 0.3);
      fall(run);
      expect(session.state).toBe("playing");
      expect(sand.still).toBe(true);
      wait(run, 3);
      expect([session.draft, sand.wave, sand.retried, sand.left]).toEqual([
        "plan",
        1,
        k,
        SAND_GRADES[1].retries - k,
      ]);
      expect(sand.board.gold).toBe(k * SAND.comfort);
      expect(hero.hp).toBe(hero.maxHp);
      expect(sand.bands.map((b) => b.spots)).toEqual(stood);
      expect(foes(run)).toHaveLength(stood.flat().length);
    }
    expect(cues.count("sandLost")).toBe(SAND_GRADES[1].retries);
    sand.act("begin");
    wait(run, 0.3);
    fall(run);
    wait(run, 3);
    expect(session.state).toBe("dead");
    expect(session.report().sand).toMatchObject({ grade: 1, broken: 0, retries: 2 });
  });
});

describe("the ten of them", () => {
  it("come in their order, from the three lands of the card, and the master last", () => {
    const run = atTable({ lands: ["swamp", "forest", "frost"] });
    const { sand, session, swarm } = run;
    const names: string[] = [];
    while (session.state !== "won") {
      if (session.draft !== "plan") {
        session.choose(0);
        continue;
      }
      names.push(sand.array.name);
      const land = (["swamp", "forest", "frost"] as const)[sand.wave <= 3 ? 0 : sand.wave <= 6 ? 1 : 2];
      const people = new Set<string>([...Object.values(HOSTS[land].roles), HOSTS[land].master]);
      for (const i of foes(run)) expect(people.has(ENEMY_IDS[swarm.kind[i]])).toBe(true);
      const master = foes(run).filter((i) => swarm.kind[i] === ENEMY_INDEX[HOSTS[land].master]);
      expect(master).toHaveLength(sand.wave === SAND.waves ? 1 : 0);
      sand.act("begin");
      sweepTheTable(run);
    }
    expect(names).toEqual(ARRAYS.map(({ name }) => name));
    expect(session.report()).toMatchObject({ won: true, sand: { broken: SAND.waves, retries: 0 } });
    expect(sand.tactics.length + session.weaponLevels().size - 1).toBe(SAND.drafts.length);
  });

  it("grow harder with the grade, and weigh the same whichever land they are of", () => {
    const [easy, hard] = [atTable({ grade: 0 }), atTable({ grade: 2 })];
    const { swarm } = easy;
    expect(common(hard) / common(easy)).toBeCloseTo(SAND_GRADES[2].hp);
    expect(hard.army.harm / easy.army.harm).toBeCloseTo(SAND_GRADES[2].hurt);
    expect(swarm.count).toBe(hard.swarm.count);
    const forest = atTable({ lands: ["forest", "forest", "forest"] });
    expect(forest.sand.commonHp / easy.sand.commonHp).toBeCloseTo(
      SAND_LANDS.forest.hp / SAND_LANDS.graveyard.hp,
    );
    // The master's own weight, and what his arts do to somebody who stands still.
    goTo(forest, SAND.waves);
    expect(forest.sand.blows).toBeCloseTo(SAND.blows * SAND_LANDS.forest.wrath);
    expect(easy.sand.blows).toBe(SAND.blows);
  });

  it("take no soldier's life with one blow", () => {
    const run = atTable();
    const one = enlist(run, "shieldbearer");
    run.sand.act("begin");
    const s = soldierOf(run, one);
    run.army.hurt(s, 1e6, run.time.value);
    expect(s.hp / s.maxHp).toBeCloseTo(1 - SAND.most);
  });

  it("are played to the end by the bot, again and again the same way", () => {
    const first = played();
    expect(first.broken).toBeGreaterThan(6);
    expect(first.lineup.length).toBeGreaterThan(3);
    expect(played()).toEqual(first);
  });
});

describe("the stratagems", () => {
  it("屯田 pays three more", () => {
    const run = planned("granary");
    run.sand.board.gold = 0;
    goTo(run, 2);
    expect(run.sand.board.gold).toBe(SAND.pay + TACTIC.granary);
  });

  it("斥候 looks at the market for nothing, before every formation", () => {
    const run = planned("scouts");
    goTo(run, 2);
    expect(run.sand.board.free).toBe(TACTIC.scouts);
    run.sand.board.gold = 0;
    expect([run.sand.act("again"), run.sand.act("again"), run.sand.act("again")]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("首級賞 pays for every elite, and only for them", () => {
    const run = planned("bounty");
    goTo(run, 5);
    const { sand, swarm } = run;
    sand.board.gold = 0;
    const elites = foes(run).filter((i) => !swarm.common(i)).length;
    expect(elites).toBeGreaterThan(0);
    sand.act("begin");
    sweepTheTable(run);
    expect(sand.board.gold).toBe(SAND.pay + 4 * SAND.more + elites);
  });

  it("中軍大帳 has one more place", () => {
    const run = atTable({}, "paladin");
    expect(run.sand.board.places).toBe(SAND.places[0]);
    run.sand.take("tent");
    expect(run.sand.board.places).toBe(SAND.places[0] + TACTIC.tent);
  });

  it("鋼鐵方陣, 協同打擊 and 衝鋒號 are learnt to the full", () => {
    for (const [id, passive] of [
      ["brace", "armory"],
      ["drill", "drill"],
      ["horn", "warhorn"],
    ] as const) {
      const run = planned(id);
      expect(run.session.loadout.passives.get(passive)).toBe(5);
    }
  });

  it("老兵歸隊 sends one of two stars now and then", () => {
    const run = planned("veterans");
    let veterans = 0;
    for (let k = 0; k < 60; k++) {
      const one = enlist(run, "mage");
      if (one.star === 2) veterans++;
      while (run.sand.board.pieces.length > 0) run.sand.act("sell", run.sand.board.pieces[0].uid);
    }
    expect(veterans / 60).toBeGreaterThan(0.15);
    expect(veterans / 60).toBeLessThan(0.45);
  });

  it("混編營 counts one more of every class", () => {
    const run = planned("mixed");
    enlist(run, "mage");
    for (const id of CLASS_IDS) expect(run.army.bonds.get(id)).toBe(TACTIC.mixed);
  });

  it("貼身護衛 and 孤膽 go by where one stands", () => {
    const run = planned("escort", "paladin");
    const { sand } = run;
    const one = enlist(run, "mage");
    sand.act("move", one.uid, MIDDLE + 1);
    expect(soldierOf(run, one).post).toBe(TACTIC.escort);
    sand.act("move", one.uid, 0);
    expect(soldierOf(run, one).post).toBe(1);
    sand.take("lone");
    sand.act("move", one.uid, 1);
    expect([soldierOf(run, one).post, soldierOf(run, one).stout]).toEqual([TACTIC.lone, TACTIC.lone]);
    const two = enlist(run, "shieldbearer");
    sand.act("move", two.uid, 2);
    expect(soldierOf(run, one).post).toBe(1);
  });

  it("金創藥 makes the hero's life longer, and whole", () => {
    const run = atTable();
    const { hero, sand } = run;
    const was = hero.maxHp;
    hero.hp = 1;
    sand.take("salve");
    expect(hero.maxHp).toBeCloseTo(was * (1 + TACTIC.salve));
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("殘旗不倒 gets everybody up again, once in a formation", () => {
    const run = planned("rise");
    const one = enlist(run, "shieldbearer");
    run.sand.act("begin");
    const fell = () => {
      const s = soldierOf(run, one);
      for (let k = 0; k < 4; k++) run.army.hurt(s, 1e6, run.time.value);
      return s;
    };
    const keep = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        run.hero.hp = run.hero.maxHp;
        for (const i of foes(run)) run.swarm.hp[i] = run.swarm.maxHp[i];
        run.session.update(DT, STILL);
      }
    };
    expect(fell().alive).toBe(false);
    keep(TACTIC.rise.after + 0.2);
    expect(soldierOf(run, one).alive).toBe(true);
    expect(fell().alive).toBe(false);
    keep(TACTIC.rise.after + 2);
    expect(soldierOf(run, one).alive).toBe(false);
  });

  it("are three to choose from, and none of them twice; a weapon may be among them, but none for walkers", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = atTable({}, "banner", seed);
      goTo(run, 2);
      run.sand.act("begin");
      sweepTheTable(run);
      const { offers } = run.session;
      expect(offers).toHaveLength(SAND.choices);
      const ids = offers.map((o) => (o.kind === "tactic" || o.kind === "weapon" ? o.id : o.kind));
      expect(new Set(ids).size).toBe(SAND.choices);
      expect(ids).not.toContain("trail");
      run.session.choose(0);
      expect(run.sand.tactics).toEqual(ids.slice(0, offers[0].kind === "tactic" ? 1 : 0));
    }
  });
});

describe("every hero", () => {
  it.each(HERO_IDS)("%s sits down with a weapon, and as many places as they say", (id) => {
    const { sand, session, hero } = atTable({}, id);
    expect(session.weaponLevels().size).toBe(1);
    expect(sand.board.places).toBe(SAND.places[0] + (SEATS[id].places ?? 0));
    expect(hero.hp).toBe(hero.maxHp);
    expect(sand.board.gold).toBe(SAND.purse);
  });

  it("brings no more than four of the fallen over at once", () => {
    const run = atTable({}, "lich");
    goTo(run, 8);
    run.sand.act("begin");
    let most = 0;
    for (let t = 0; t < 20 && run.session.state === "playing"; t += DT) {
      run.hero.hp = run.hero.maxHp;
      run.session.update(DT, STILL);
      for (const i of foes(run).slice(0, 2)) if (run.swarm.common(i)) run.swarm.damage(i, 1e6, 0, 0);
      most = Math.max(most, run.session.risen.pack.count);
    }
    expect(most).toBe(SEATS.lich.risen);
  });

  it("looks at the market for nothing who stakes everything on dice", () => {
    expect(atTable({}, "gambler").sand.board.free).toBe(1);
    expect(atTable({}, "paladin").sand.board.free).toBe(0);
  });

  it("dances without a step: flowers bloom where they fall, and the blade runs along them from her feet", () => {
    const run = atTable({}, "dancer");
    const { session, sand, swarm, hero } = run;
    sand.act("begin");
    wait(run, 0.1);
    const { dance } = session;
    const spot = spotOf(MIDDLE);
    for (const [k, i] of foes(run).slice(0, DANCE.rooted.most).entries()) {
      expect(dance.phase).toBe("steps");
      swarm.x[i] = 2 + k;
      swarm.z[i] = -2;
      swarm.damage(i, 1e6, 0, 0);
    }
    expect(dance.count).toBe(DANCE.rooted.most + 1);
    expect([dance.x[0], dance.z[0]]).toEqual([spot.x, spot.z]);
    // (A blow on her takes none of them: she cannot step aside.)
    hero.takeDamage(1, run.time.value + 5);
    expect(dance.count).toBe(DANCE.rooted.most + 1);
    wait(run, DT);
    expect(dance.phase).toBe("figure");
    expect(dance.figures).toBe(1);
  });

  it("is called by their own people", () => {
    for (const id of HERO_IDS) {
      const { sand, session } = atTable({}, id);
      expect(sand.peoples[0]).toBe(session.heroDef.emblem);
      expect(sand.peoples).toHaveLength(SAND.peoples);
      for (const who of sand.board.shop) expect(sand.peoples).toContain(SOLDIERS[who!].faction);
    }
  });
});
