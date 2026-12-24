import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX } from "../../content/enemies";
import {
  CHESS,
  DREAM,
  GATES,
  HUNT,
  LILLIPUT,
  MAZE,
  OVERLORD,
  PUPPETS,
  RIFT,
  RIFT_IDS,
  RIFTS,
  SNOW,
  type RiftId,
} from "../../content/rifts";
import { DT, makeRun, step, STILL, type Run } from "../../test-support/towerRun";
import { CHESS_HALF, type Chess } from "./Chess";
import type { Gates } from "./Gates";
import type { Maze } from "./Maze";
import type { Overlord } from "./Overlord";
import type { Puppets } from "./Puppets";
import type { Snowball } from "./Snowball";
import { Dream, type Hunt } from "./worlds";

const UP = { x: 0, z: -1 };

/** A run whose hero does no harm of its own, with a few enemies about. */
function quiet(seed = 3, endless = false): Run {
  const run = makeRun("graveyard", endless, seed);
  const { session, swarm } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  session["seen"].add("skeleton");
  for (let k = 0; k < 5; k++) swarm.spawnAt(12 + k, 9, 40, ENEMY_INDEX.skeleton);
  return run;
}

function play(run: Run, seconds: number, move: () => { x: number; z: number } = () => STILL): void {
  for (let t = 0; t < seconds; t += DT) {
    step(run, move());
    if (run.session.state === "levelup") run.session.choose(0);
  }
}

/** The hero stands in the rift to `id`; whatever is there may begin to count. */
function through(id: RiftId, run = quiet()): Run {
  const { session, hero } = run;
  session.rift.summon(id);
  hero.position.x = session.rift.x;
  hero.position.z = session.rift.z;
  step(run, STILL);
  return run;
}

/** Wait until the gates of 八陣圖 are in `phase`. */
const until = (run: Run, gates: Gates, phase: Gates["phase"]) => {
  for (let t = 0; t < 6 && gates.phase !== phase; t += DT) step(run, STILL);
  expect(gates.phase).toBe(phase);
};
/** Before the lit cloth, the curtain up and nobody else on the boards. */
const onStage = () => {
  const run = through("puppets");
  const world = run.session.rift.world as Puppets;
  play(run, RIFT.overture + 0.1);
  run.swarm.clear();
  return { run, world };
};
/** The hero comes down on somebody's head. */
const stomp = (run: Run, world: Puppets) => {
  const { swarm, hero } = run;
  swarm.clear();
  const i = swarm.spawnAt(hero.position.x, hero.position.z, 1, ENEMY_INDEX.skeleton);
  swarm.mark[i] = 1;
  world.y = world.headOf(i) + 0.05;
  world["vy"] = -4;
  step(run, STILL);
};
/** In the middle of the first formation, or on until its gates are in `phase`. */
const gatesIn = (phase: Gates["phase"] = "show") => {
  const run = through("gates");
  const gates = run.session.rift.world as Gates;
  until(run, gates, phase);
  return { run, gates };
};
/** Run at gate `k` until something comes of it. */
const enter = (run: Run, gates: Gates, k: number) => {
  const { position } = run.hero;
  for (let t = 0; t < 2 && gates.phase === "open"; t += DT) {
    const dx = gates.gates[k].x - position.x;
    const dz = gates.gates[k].z - position.z;
    const d = Math.hypot(dx, dz);
    step(run, { x: dx / d, z: dz / d });
  }
};
/** Which places on the oval the gates have, in eighths of a turn. */
const places = ({ gates }: Gates) =>
  gates.map(({ a }) => ((Math.round((a / Math.PI) * 4 - 0.5) % 8) + 8) % 8);

/** Run to where a player would. */
const chase = ({ session, hero }: Run) => {
  const spot = session.rift.lure();
  if (!spot) return UP;
  const dx = spot.x - hero.position.x;
  const dz = spot.z - hero.position.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: dx / d, z: dz / d };
};

describe("異界裂縫", () => {
  it("tears open once a run, beside the hero, and closes if nobody comes", () => {
    const run = quiet();
    const { session, hero } = run;
    session.elapsed = RIFT.at - RIFT.jitter - 1;
    const distances: number[] = [];
    let before = "none";
    for (let t = 0; t < 2 * RIFT.jitter + RIFT.waits + 60; t += DT) {
      hero.hp = hero.maxHp;
      step(run, STILL);
      const { phase, x, z } = session.rift;
      if (phase === "open" && before === "none")
        distances.push(Math.hypot(x - hero.position.x, z - hero.position.z));
      before = phase;
    }
    expect(distances).toHaveLength(1);
    expect(distances[0]).toBeCloseTo(RIFT.away, 3);
    expect(before).toBe("none");
  });

  it("none opens in a calm run, nor while the hero rides", () => {
    const calm = quiet();
    calm.session.rift.reset(1, false, true);
    calm.session.elapsed = RIFT.at + RIFT.jitter + 1;
    play(calm, 5);
    expect(calm.session.rift.phase).toBe("none");

    const riding = quiet();
    riding.session.rift.summon("hunt");
    Object.defineProperty(riding.session.mounts, "riding", {
      value: { id: "boneGolem" },
      configurable: true,
    });
    const { rift } = riding.session;
    rift["watch"](riding.time.value, 400, rift.x, rift.z);
    expect(rift.phase).toBe("open");
  });

  it("the battlefield stands still meanwhile, and is laid out again as it was", () => {
    const run = quiet();
    const { session, swarm, gems, hero } = run;
    session.chests.drop(30, 30);
    gems.drop(-30, 30, 1);
    const uids = () => Array.from({ length: swarm.count }, (_, i) => swarm.uid[i]).toSorted((a, b) => a - b);
    const before = uids();
    const { elapsed, kills } = session;
    through("lilliput", run);
    const { rift } = session;
    const { x, z } = rift;
    expect(rift.inside).toBe(true);
    expect(hero.position.x).toBeGreaterThan(RIFT.place.x - 10);
    expect(session.chests.count + gems.count).toBe(0);
    play(run, RIFT.seconds / 2, () => UP);
    expect(uids().some((uid) => before.includes(uid))).toBe(false);
    while (rift.inside) step(run, UP);
    expect(rift.phase).toBe("none");
    // (The one that lay there, and what whoever only tried comes home with.)
    expect(gems.count).toBe(1 + RIFT.gems);
    expect(Math.hypot(hero.position.x - x, hero.position.z - z)).toBeLessThan(3);
    expect(session.elapsed - elapsed).toBeLessThan(0.5);
    // Whoever was flattened there is nobody's kill here.
    expect(session.kills).toBe(kills);
    expect(uids()).toEqual(before);
    expect(swarm.girth).toBe(1);
    expect(swarm.heading).toBeUndefined();
  });

  it("the soldiers wait outside, and nobody gets up for it", () => {
    const run = quiet();
    const { session, army } = run;
    session.loadout.roster.recruit("footman");
    army.sync(session.loadout.roster, 0, 0);
    const [soldier] = army.list;
    army.hurt(soldier, 1e6, run.time.value);
    expect(soldier.alive).toBe(false);
    session.rift.summon("hunt");
    run.hero.position.x = session.rift.x;
    run.hero.position.z = session.rift.z;
    step(run, STILL);
    expect(soldier.alive).toBe(false);
    expect(soldier.object.visible).toBe(false);
    expect(Math.abs(soldier.position.x - run.hero.position.x)).toBeGreaterThan(1000);
  });

  it.each(RIFT_IDS)("%s: the army can be neither called nor ordered about from in there", (id) => {
    const run = quiet();
    const { session } = run;
    for (const soldier of ["footman", "archer", "grunt"] as const) session.loadout.roster.recruit(soldier);
    session.army.sync(session.loadout.roster, 0, 0);
    const { formation } = session.army;
    through(id, run);
    session.colossus.gauge = 1;
    expect(session.colossus.ready).toBe(true);
    expect(session.colossus.call()).toBe(false);
    session.toggleFormation();
    expect(session.colossus).toMatchObject({ gauge: 1, phase: "none" });
    expect(session.army.formation).toBe(formation);

    // Back on the battlefield both work as ever.
    play(run, RIFT.seconds + 2);
    expect(session.rift.inside).toBe(false);
    session.toggleFormation();
    expect(session.army.formation).not.toBe(formation);
    expect(session.colossus.call()).toBe(true);
  });

  it("an omen that rules lets go in there, and takes hold again afterwards", () => {
    const run = quiet();
    const { session, swarm } = run;
    session.omens.summon("echo");
    play(run, 1);
    const held = swarm.heading;
    expect(held).toBeDefined();
    const { left } = session.omens;
    through("dream", run);
    play(run, 2);
    expect(session.omens.showing).toBe(false);
    expect(swarm.heading).toBeUndefined();
    expect(session.omens.left).toBeCloseTo(left, 0);
    play(run, RIFT.seconds);
    expect(session.omens.ruling).toBe("echo");
    expect(swarm.heading).toBe(held);
  });

  it("小人國: they gather round the giant, run from its feet, and are flat after them", () => {
    const run = through("lilliput");
    const { session, swarm, hero } = run;
    const { rift } = session;
    expect(swarm.alive).toBe(LILLIPUT.crowd);
    expect(swarm.scale[0]).toBeLessThan(0.7);
    play(run, 5);
    // Standing still flattens nobody, and nobody comes too close.
    expect(rift.score).toBe(0);
    let near = Infinity;
    for (let i = 0; i < swarm.count; i++)
      near = Math.min(near, Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z));
    expect(near).toBeGreaterThan(LILLIPUT.foot);
    play(run, 6, () => UP);
    expect(rift.score).toBeGreaterThan(15);
    expect(session["meter"].total).toBe(0);
  });

  it("倒轉獵場: they flee, tire, and are caught by a touch; gold counts for more", () => {
    const run = through("hunt");
    const { session, swarm } = run;
    const { rift } = session;
    play(run, RIFT.overture + 0.1);
    const world = rift.world as Hunt;
    let gold = 0;
    for (let t = 0; t < RIFT.seconds - RIFT.overture - 1; t += DT) {
      const { size } = world.golden;
      const { score } = rift;
      step(run, chase(run));
      if (world.golden.size < size && rift.score - score >= HUNT.gold) gold++;
    }
    expect(rift.score).toBeGreaterThanOrEqual(RIFTS.hunt.marks[0]);
    expect(gold).toBeGreaterThan(0);
    // Nobody in there does any harm.
    expect(swarm.alive).toBeGreaterThan(0);
  });

  it("王的夢境: nothing hurts him, three blows wake the hero, and nobody dies of it", () => {
    const run = through("dream");
    const { session, swarm, hero } = run;
    const { rift } = session;
    const world = rift.world as Dream;
    const i = swarm.indexOf(world.uid);
    expect(swarm.kind[i]).toBe(ENEMY_INDEX.lichKing);
    swarm.damage(i, 1e12, 0, 0);
    expect(swarm.isAlive(i)).toBe(true);
    let low = hero.hp;
    let t = 0;
    for (; rift.inside && t < RIFT.seconds + 1; t += DT) {
      session.update(DT, STILL);
      low = Math.min(low, hero.hp);
    }
    expect(world.blows).toBe(DREAM.wakes);
    expect(t).toBeLessThan(RIFT.seconds - 3);
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(hero.maxHp * 0.7);
  });

  it("滾雪球: whoever it meets sticks to it, and it grows; a fire takes some of it, not of the count", () => {
    const run = through("snowball");
    const { session, swarm, hero } = run;
    const { rift } = session;
    const ball = rift.world as Snowball;
    expect(ball.camps).toHaveLength(SNOW.camps);
    expect(ball.r).toBeCloseTo(SNOW.start, 5);
    for (let t = 0; t < 8; t += DT) step(run, chase(run));
    expect(rift.score).toBeGreaterThan(8);
    expect(ball.stuck.length).toBeGreaterThan(0);
    expect(ball.stuck.length).toBeLessThanOrEqual(rift.score);
    expect(ball.r).toBeGreaterThan(SNOW.start);
    expect(ball.r).toBeLessThanOrEqual(SNOW.most);
    expect(ball.turn.length()).toBeCloseTo(1, 6);
    // Nobody is left where the ball is.
    for (let i = 0; i < swarm.count; i++)
      expect(Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z)).toBeGreaterThan(ball.r);
    const { r } = ball;
    const { score } = rift;
    ball.camps[0].x = hero.position.x;
    ball.camps[0].z = hero.position.z;
    ball.camps[0].lit = true;
    step(run, STILL);
    expect(ball.camps[0].lit).toBe(false);
    expect(ball.r).toBeLessThan(r);
    expect(rift.score).toBeGreaterThanOrEqual(score);
  });

  it("棋盤王國: whoever the hero steps on is taken off the board, and the king counts for more", () => {
    const run = through("chess");
    const { session, swarm, hero } = run;
    const { rift } = session;
    const board = rift.world as Chess;
    expect(board.pieces).toHaveLength(CHESS.pieces);
    expect(new Set(board.pieces.map((p) => p.on)).size).toBe(CHESS.pieces);
    play(run, RIFT.overture + 0.05);
    const [first] = board.pieces;
    const spot = board.middle(first.on);
    hero.position.x = spot.x;
    hero.position.z = spot.z;
    step(run, STILL);
    expect(rift.score).toBe(1);
    expect(board.pieces.some((p) => p.uid === first.uid)).toBe(false);
    play(run, CHESS.fling + 0.1);
    // It stands beside the board now.
    const i = swarm.indexOf(first.uid);
    expect(Math.abs(swarm.x[i] - board.x)).toBeGreaterThan(CHESS_HALF);
    board["kingAt"] = 0;
    for (let t = 0; t < 4 && !board.pieces.some((p) => p.rank === "king"); t += DT) step(run, STILL);
    const king = board.pieces.find((p) => p.rank === "king")!;
    const { score } = rift;
    play(run, CHESS.fling);
    king.to = -1;
    const throne = board.middle(king.on);
    hero.position.x = throne.x;
    hero.position.z = throne.z;
    board.thrown = null;
    step(run, STILL);
    expect(rift.score).toBeGreaterThanOrEqual(score + CHESS.king.worth);
  });

  it("棋盤王國: whoever stands where a piece lands goes back to the rim, and nobody leaves the board", () => {
    const run = through("chess");
    const { session, hero } = run;
    const { rift } = session;
    const board = rift.world as Chess;
    for (let t = 0; t < 12 && !board.thrown; t += DT) step(run, STILL);
    expect(board.thrown).not.toBeNull();
    const { score } = rift;
    const from = { ...board.thrown!.from };
    play(run, CHESS.fling + 0.05);
    expect(board.thrown).toBeNull();
    expect(rift.score).toBeGreaterThanOrEqual(score);
    expect(Math.hypot(hero.position.x - from.x, hero.position.z - from.z)).toBeGreaterThan(CHESS.cell);
    for (let t = 0; t < 5; t += DT) step(run, { x: 1, z: 0 });
    expect(hero.position.x - board.x).toBeLessThan(CHESS_HALF);
  });

  it("棋盤王國: every piece moves by its own rules, and only to squares that lit up before", () => {
    const run = through("chess");
    const board = run.session.rift.world as Chess;
    const was = new Map<number, { on: number; to: number }>();
    const wrong: string[] = [];
    let moved = 0;
    for (let t = 0; t < 9; t += DT) {
      step(run, STILL);
      for (const { uid, on, to, rank } of board.pieces) {
        const last = was.get(uid);
        was.set(uid, { on, to });
        if (!last || last.on === on) continue;
        moved++;
        const wide = Math.abs((on % CHESS.side) - (last.on % CHESS.side));
        const deep = Math.abs(Math.floor(on / CHESS.side) - Math.floor(last.on / CHESS.side));
        const fair = {
          pawn: wide + deep === 1,
          rook: wide === 0 || deep === 0,
          bishop: wide === deep,
          knight: wide * deep === 2,
          king: Math.max(wide, deep) === 1,
        }[rank];
        if (last.to !== on || !fair) wrong.push(`${rank} ${wide} ${deep}`);
      }
    }
    expect(moved).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  });

  it("鬼影迷宮: there is a way to everywhere and no dead end, and nobody walks through a wall", () => {
    const run = through("maze");
    const { session, hero } = run;
    const maze = session.rift.world as Maze;
    maze["measure"]([0], maze["far"]);
    expect(Math.min(...maze["far"])).toBe(0);
    const ends = [...maze.open].filter((ways) => ways.toString(2).replaceAll("0", "").length < 2);
    expect(ends).toHaveLength(0);
    const wrong: number[] = [];
    let was = maze.cellAt(hero.position.x, hero.position.z);
    let crossed = 0;
    for (let t = 0; t < 12; t += DT) {
      // Straight at the walls, one way after another.
      const a = Math.floor(t / 0.7) * 2.4;
      maze.thrown = null;
      step(run, { x: Math.cos(a), z: Math.sin(a) });
      const cell = maze.cellAt(hero.position.x, hero.position.z);
      if (cell === was) continue;
      crossed++;
      const way = [1, MAZE.wide, -1, -MAZE.wide].indexOf(cell - was);
      if (way < 0 || !(maze.open[was] & (1 << way))) wrong.push(cell - was);
      was = cell;
    }
    expect(crossed).toBeGreaterThan(3);
    expect(wrong).toEqual([]);
  });

  it("鬼影迷宮: a ghost throws the hero far off, and after a big light it is the ghost who is eaten", () => {
    const run = through("maze");
    const { session, hero } = run;
    const { rift } = session;
    const maze = rift.world as Maze;
    play(run, RIFT.overture + 0.1);
    const [ghost] = maze.ghosts;
    const meet = () => {
      ghost.x = hero.position.x;
      ghost.z = hero.position.z;
      ghost.from = ghost.to = maze.cellAt(ghost.x, ghost.z);
    };
    meet();
    const { score } = rift;
    step(run, STILL);
    expect(maze.thrown).not.toBeNull();
    const { from, to } = maze.thrown!;
    expect(Math.hypot(from.x - to.x, from.z - to.z)).toBeGreaterThan(2 * MAZE.cell);
    play(run, MAZE.fling + 0.1);
    expect(maze.thrown).toBeNull();
    expect(rift.score).toBeGreaterThanOrEqual(score);
    const beacon = maze.dots.find((dot) => dot.big)!;
    hero.position.x = beacon.x;
    hero.position.z = beacon.z;
    step(run, STILL);
    expect(maze.feared).toBe(true);
    const before = rift.score;
    meet();
    step(run, STILL);
    expect(rift.score).toBeGreaterThanOrEqual(before + MAZE.worth);
    expect(maze.there(ghost)).toBe(false);
    play(run, MAZE.gone + 0.1);
    expect(maze.there(ghost)).toBe(true);
  });

  it("on his throne the hero strikes the many who are the hero: they see it coming, and one caught flies", () => {
    const run = through("overlord");
    const { session, swarm, hero } = run;
    const { rift } = session;
    const lord = rift.world as Overlord;
    play(run, RIFT.overture + 0.1);
    expect(lord.foes).toHaveLength(OVERLORD.foes);
    // The master is wherever the hero goes.
    for (let t = 0; t < 1; t += DT) step(run, { x: 1, z: 0 });
    const i = swarm.indexOf(lord.uid);
    expect(Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z)).toBeLessThan(0.2);
    // One stands at the edge of a blow, one in the middle of it, the others far off.
    const [edge, middle, ...others] = lord.foes;
    for (const foe of others) foe.x += 500;
    lord["blows"].length = 0;
    const { x, z } = hero.position;
    lord["next"] = Infinity;
    const now = run.time.value;
    lord["blows"].push({ x: x + 6, z, wide: 2.5, seenAt: now, landsAt: now + 0.6 });
    Object.assign(edge, { x: x + 8.2, z, vx: 0, vz: 0, dares: Infinity, slow: 0.1 });
    Object.assign(middle, { x: x + 6, z: z + 0.1, vx: 0, vz: 0, dares: Infinity, slow: 0.34 });
    const { score } = rift;
    const { id } = middle;
    play(run, 0.65);
    expect(edge.hitAt).toBe(0);
    expect(middle.hitAt).toBeGreaterThan(0);
    expect(rift.score).toBe(score + 1);
    // He leaves a banner where he came down, and another comes for him.
    play(run, OVERLORD.flies + 0.1);
    expect(lord.flags).toHaveLength(1);
    play(run, OVERLORD.again + 0.1);
    expect(middle.hitAt).toBe(0);
    expect(middle.id).not.toBe(id);
  });

  it("whoever dares to come up to him puts his next blow off", () => {
    const run = through("overlord");
    const { session, hero } = run;
    const lord = session.rift.world as Overlord;
    play(run, RIFT.overture + 0.1);
    for (const foe of lord.foes.slice(1)) foe.dares = Infinity;
    const [foe] = lord.foes;
    const { x, z } = hero.position;
    Object.assign(foe, { x: x + 2, z, dares: 0 });
    lord["blows"].length = 0;
    const next = (lord["next"] = run.time.value + 5);
    const { stung } = lord;
    play(run, 0.4);
    expect(lord.stung).toBe(stung + 1);
    expect(lord["next"]).toBeCloseTo(next + OVERLORD.shaken, 5);
    expect(foe.dares).toBeGreaterThan(run.time.value + 1);
  });

  describe("八陣圖", () => {
    it("behind the one gate of life the formation falls, and another rises round the hero", () => {
      const { run, gates } = gatesIn("open");
      const { swarm, hero, session } = run;
      const soldiers = GATES.rows * GATES.row;
      expect(swarm.alive).toBe(soldiers);
      enter(run, gates, gates.right);
      expect(gates.phase).toBe("broken");
      expect(session.rift.score).toBe(1);
      play(run, GATES.breaks - 0.05, () => ({ x: 0, z: 1 }));
      expect(swarm.alive).toBeLessThan(soldiers / 2);
      until(run, gates, "show");
      expect(swarm.alive).toBe(soldiers);
      expect(Math.hypot(gates.x - hero.position.x, gates.z - hero.position.z)).toBeLessThan(GATES.held + 0.1);
      expect(gates.moves).toBeGreaterThanOrEqual(GATES.moves.first);
    });

    it("the wrong gate throws the hero back to the middle, and so does waiting", () => {
      const { run, gates } = gatesIn("open");
      const { hero, session, swarm } = run;
      const { x, z } = gates;
      enter(run, gates, (gates.right + 3) % GATES.count);
      expect(gates.phase).toBe("told");
      play(run, GATES.told - 0.1);
      expect(Math.hypot(hero.position.x - x, hero.position.z - z)).toBeLessThan(GATES.held + 0.01);
      until(run, gates, "open");
      expect([gates.x, gates.z, gates.broken]).toEqual([x, z, 0]);
      expect(swarm.alive).toBe(GATES.rows * GATES.row);
      const { hp } = hero;
      play(run, GATES.closes + 0.05);
      expect(gates.phase).toBe("told");
      expect(gates.chosen).toBe(-1);
      expect(hero.hp).toBeGreaterThanOrEqual(hp);
      expect(session.rift.score).toBe(0);
    });

    it("the gates change places, the gate of life first of all, and end up one in every place", () => {
      const { run, gates } = gatesIn();
      const before = places(gates);
      expect(new Set(before).size).toBe(GATES.count);
      until(run, gates, "move");
      expect(gates.gates[gates.right].side).not.toBe(0);
      gates.broken = GATES.pairs + 2;
      until(run, gates, "open");
      const after = places(gates);
      expect(new Set(after).size).toBe(GATES.count);
      expect(after).not.toEqual(before);
      for (const { x, z } of gates.gates)
        expect(Math.hypot((x - gates.x) / GATES.across, (z - gates.z) / GATES.along)).toBeCloseTo(1, 5);
    });

    it("nobody leaves the middle before they open, nor the formation but through a gate", () => {
      const { run, gates } = gatesIn("move");
      const { hero } = run;
      const out = () =>
        Math.hypot((hero.position.x - gates.x) / GATES.across, (hero.position.z - gates.z) / GATES.along);
      play(run, 0.4, () => ({ x: 1, z: 0 }));
      expect(hero.position.x - gates.x).toBeLessThanOrEqual(GATES.held + 1e-6);
      until(run, gates, "open");
      // Straight at the wall between two gates.
      let most = 0;
      for (let t = 0; t < 1.6 && gates.phase === "open"; t += DT) {
        step(run, { x: 1, z: 0 });
        most = Math.max(most, out());
      }
      expect(gates.phase).toBe("open");
      expect(most).toBeLessThanOrEqual(GATES.wall + 0.05);
    });

    it("every formation moves more often than the last, and faster, up to a point", () => {
      const { run, gates } = gatesIn();
      const seen: number[][] = [];
      for (const broken of [0, 2, 4, 40]) {
        gates.broken = broken;
        gates["raise"](run.session.rift["c"], gates.x, gates.z);
        seen.push([gates.moves, -gates["lasts"]]);
      }
      for (let k = 1; k < seen.length; k++) {
        expect(seen[k][0]).toBeGreaterThanOrEqual(seen[k - 1][0]);
        expect(seen[k][1]).toBeGreaterThan(seen[k - 1][1]);
      }
      expect(seen[3]).toEqual([GATES.moves.most, -GATES.move.least]);
    });
  });

  describe("皮影戲", () => {
    it("the hero keeps to its line; pushed up it hops, and so it does by its button", () => {
      const { run, world } = onStage();
      const { position } = run.hero;
      const line = position.z;
      play(run, 0.2, () => UP);
      expect(world.y).toBeGreaterThan(1);
      expect(position.z).toBe(line);
      // Pulled down it drops at once; let go of, it would have risen on.
      play(run, 0.4, () => ({ x: 0, z: 1 }));
      expect(world.y).toBe(0);
      const from = position.x;
      play(run, 0.5, () => ({ x: 1, z: 0 }));
      expect(position.x).toBeGreaterThan(from + 1);
      expect(world.y).toBe(0);
      run.session.rift.press();
      play(run, 0.1);
      expect(world.y).toBeGreaterThan(0.5);
    });

    it("every head in a row counts one more, up to so many, and the boards end the row", () => {
      const { run, world } = onStage();
      const { rift } = run.session;
      const counted = Array.from({ length: PUPPETS.most + 2 }, () => {
        const before = rift.score;
        stomp(run, world);
        return rift.score - before;
      });
      expect(counted).toEqual([1, 2, 3, 4, 5, 5, 5]);
      expect(world.row).toBe(counted.length);
      run.swarm.clear();
      play(run, 1.2);
      expect(world).toMatchObject({ y: 0, row: 0, best: counted.length });
      stomp(run, world);
      expect(world.row).toBe(1);
    });

    it("a lantern throws the hero up once, burns out, and hangs there again", () => {
      const { run, world } = onStage();
      const [lantern] = world.lanterns;
      const knock = () => {
        run.hero.position.x = world["x"] = lantern.x;
        world.y = lantern.y - PUPPETS.lantern.waist;
        world["vy"] = 1;
        step(run, STILL);
      };
      knock();
      expect(world.row).toBe(1);
      expect(world["vy"]).toBeGreaterThan(5);
      expect(lantern.litAt).toBeCloseTo(world.t);
      knock();
      expect(world.row).toBe(1);
      play(run, PUPPETS.lantern.burns + 0.1);
      expect(lantern.litAt).toBe(-1);
      knock();
      expect(world.row).toBeGreaterThan(0);
    });

    it("whoever walks into the hero on the boards knocks it over, and nobody does again at once", () => {
      const { run } = onStage();
      const { swarm, hero, cues } = run;
      const caught = () => cues.list.filter(({ name }) => name === "riftCaught");
      const walkIn = () => {
        const i = swarm.spawnAt(hero.position.x + 0.3, hero.position.z, 1, ENEMY_INDEX.skeleton);
        swarm.mark[i] = -1;
      };
      walkIn();
      const from = hero.position.x;
      step(run, STILL);
      expect(caught()).toHaveLength(1);
      play(run, 0.3);
      // Thrown the way it was pushed, and in no state to hop off somebody's head.
      expect(hero.position.x).toBeLessThan(from - 0.5);
      swarm.clear();
      play(run, 0.4);
      walkIn();
      step(run, STILL);
      expect(caught()).toHaveLength(1);
    });

    it("even the stoutest of them pass each other", () => {
      const stoutest = Math.max(...Object.values(ENEMIES).map(({ radius }) => radius));
      expect(2 * stoutest * PUPPETS.girth).toBeLessThan(2 * PUPPETS.lane);
    });

    it("they pass each other on two sides of the line, and more of them come", () => {
      const { run, world } = onStage();
      const { swarm } = run;
      play(run, 6);
      const alive = Array.from({ length: swarm.count }, (_, i) => i).filter((i) => swarm.isAlive(i));
      expect(alive.length).toBeGreaterThan(8);
      expect(new Set(alive.map((i) => swarm.mark[i]))).toEqual(new Set([1, -1]));
      for (const i of alive)
        expect(Math.abs(swarm.z[i] - world.z - swarm.mark[i] * PUPPETS.lane)).toBeLessThan(0.2);
    });
  });

  it("a world the battlefield's master is in says so, for he has to be loaded first", () => {
    const met = RIFT_IDS.filter((id) => {
      const run = through(id);
      const { session, swarm } = run;
      const { master } = session.rift["c"];
      let there = false;
      for (let t = 0; t < 8; t += DT) {
        step(run, chase(run));
        for (let i = 0; i < swarm.count; i++) there ||= swarm.kind[i] === master;
      }
      return there;
    });
    expect(met).toEqual(RIFT_IDS.filter((id) => RIFTS[id].master));
  });

  it("every flame stolen in his dream weakens the battlefield's master when he comes", () => {
    const run = through("dream");
    const { session, swarm } = run;
    for (let t = 0; t < RIFT.seconds + 1 && session.rift.inside; t += DT) step(run, chase(run));
    const { score } = session.rift.past[0];
    expect(score).toBeGreaterThan(2);
    const share = 1 - Math.min(DREAM.most, score * DREAM.weakens);
    expect(session.rift.weakened).toBeCloseTo(share, 6);
    swarm.clear();
    session["arrive"]({ at: 600, enemy: "lichKing", count: 1, announce: "" }, 1000);
    expect(swarm.hp[0]).toBeCloseTo(1000 * share, 0);
  });

  it.each([0, 1, 2, 3])("%i stars are worth so much", (stars) => {
    const run = through("hunt");
    const { session, gems } = run;
    const { rift } = session;
    play(run, RIFT.overture + 0.1);
    if (stars > 0) rift["count"](RIFTS.hunt.marks[stars - 1] - rift.score);
    expect(rift.stars).toBe(stars);
    rift.clock = RIFT.seconds;
    step(run, STILL);
    expect(session.chests.count).toBe([0, 1, 1, 2][stars]);
    expect(session.relics.count).toBe(stars > 1 ? 1 : 0);
    expect(gems.count).toBeGreaterThanOrEqual(RIFT.gems + RIFT.gemsPerStar * stars - 4);
    expect(session["report"]().rifts).toEqual([{ id: "hunt", score: rift.score, stars }]);
  });

  it("whoever gives the run up in there is back on the field, and what was done counts", () => {
    const run = through("hunt");
    const { session, hero } = run;
    play(run, RIFT.overture + 0.1);
    session.rift["count"](RIFTS.hunt.marks[0]);
    const said = session.announcement;
    session.retreat();
    expect(session.rift.inside).toBe(false);
    // The record says how it went; nothing is written across it.
    expect(session.announcement).toBe(said);
    expect(hero.position.x).toBeLessThan(RIFT.place.x / 2);
    expect(session["report"]().rifts).toHaveLength(1);
    expect(session["report"]().rifts![0].stars).toBeGreaterThan(0);
  });

  it("every world comes once before one comes again, and none that cannot be drawn yet", () => {
    const run = quiet();
    const { rift } = run.session;
    rift.ready = (id) => id !== "dream";
    const others = RIFT_IDS.slice(1).map(() => rift["draw"]());
    expect(others).not.toContain("dream");
    rift.ready = () => true;
    expect(rift["draw"]()).toBe("dream");
    const next = RIFT_IDS.map(() => rift["draw"]());
    expect(new Set(next).size).toBe(RIFT_IDS.length);
  });
});
