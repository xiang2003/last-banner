/** Runs of the bot that are written down and played again. Only imported by *.test.ts files. */
import { NO_BOOSTS, type RunBoosts } from "../content/armory";
import { BALANCE } from "../content/balance";
import type { HeroId } from "../content/heroes";
import type { StageId } from "../content/stages";
import { Bot } from "../game/Bot";
import type { MoveVector } from "../game/Input";
import { Player } from "../game/replay/Player";
import { pulse, Recorder } from "../game/replay/Recorder";
import { TICKS, type Tape } from "../game/replay/tape";
import { SandBot } from "../game/sand/sandBot";
import { Session, type RunMode } from "../game/Session";
import { ThronePlayer } from "../game/throne/throneBot";
import { seededRng } from "../util/rng";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "./fixtures";

/** The mark of the rules these are played by. */
const RULES = "these";

export function makeField(seed: number) {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({
    hero: makeHero(),
    army: makeArmy(seed),
    swarm,
    gems,
    time,
    rng: seededRng(seed + 100),
  });
  return { swarm, time, gems, session, recorder: new Recorder(session, swarm, time) };
}
export type Field = ReturnType<typeof makeField>;

export interface Plan {
  hero?: HeroId;
  stage?: StageId;
  endless?: boolean;
  mode?: Partial<RunMode>;
  boosts?: Partial<RunBoosts>;
  seconds?: number;
}

/** A display that is never quite regular, and now and then stalls. */
function frames(seed: number) {
  const rng = seededRng(seed);
  return () => (rng() < 0.01 ? 0.05 : 1 / 60 + (rng() - 0.5) * 0.0004) * (rng() < 0.0005 ? 2 : 1);
}

/** The bot plays it, and it is written down; how things stood after every second. */
export function record(field: Field, plan: Plan, seed = 5): { tape: Tape; states: number[] } {
  const { session, swarm, gems, recorder } = field;
  const { hero = "commander", stage = "graveyard", endless = false, mode, boosts, seconds = 100 } = plan;
  recorder.begin(RULES, () =>
    session.restart({ ...NO_BOOSTS, ...boosts }, hero, stage, endless, { rank: 0, daily: null, ...mode }),
  );
  const bot = new Bot(seed);
  bot.towerAt = 5;
  const master = new ThronePlayer("cunning", seed);
  const planner = new SandBot(seededRng(seed));
  const stick: MoveVector = { x: 0, z: 0 };
  const states: number[] = [];
  const next = frames(seed);
  let clock = 0;
  for (let second = 1; clock < seconds && session.state !== "dead";) {
    if (session.state === "levelup") {
      if (session.sand.on) planner.play(session);
      else if (session.canReroll && clock % 7 < 1) session.reroll();
      else if (session.canBanish(1) && clock % 5 < 1) session.banish(1);
      else session.choose(session.throne.on ? master.decree(session) : bot.pick(session));
      continue;
    }
    const dt = next();
    if (session.throne.on) {
      master.act(session);
      Object.assign(stick, master.stick);
    } else bot.steer(session, swarm, gems, stick, dt);
    if (session.rift.inside && clock % 1 < dt) session.rift.press();
    if (clock % 31 < dt) session.toggleFormation();
    recorder.drive(dt, stick);
    clock += dt;
    if (clock >= second) {
      second++;
      states.push(pulse(session, swarm));
    }
  }
  const tape = recorder.film!;
  states.push(pulse(session, swarm));
  recorder.drop();
  return { tape, states };
}

/** Played again in `field`: how things stand at its end, and whether it was the same all the way. */
export function again({ session, swarm, time }: Field, tape: Tape): { player: Player; state: number } {
  const player = new Player(session, swarm, time, tape);
  player.begin();
  while (!player.over) player.play(TICKS, true);
  return { player, state: pulse(session, swarm) };
}
