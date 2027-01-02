/**
 * One balance-sim game: a headless run with the bot, from a camp (`Picks`) on a stage. Shared by
 * the sim tests and the worker threads that play games for them in parallel (./pool.ts).
 */
import type { PrizeId } from "../../content/arena";
import { SOLDIERS, type SoldierDef } from "../../content/army";
import { ARMORY, ARMORY_IDS, UNLOCK_IDS, boostsFor, NO_BOOSTS, type RunBoosts } from "../../content/armory";
import { BALANCE } from "../../content/balance";
import { ENEMY_IDS, type EnemyId } from "../../content/enemies";
import { DEFAULT_HERO, type HeroId } from "../../content/heroes";
import type { WornGear } from "../../content/gear";
import type { FallenBanner } from "../../content/legacy";
import type { Rival } from "../../content/rivals";
import type { Steed } from "../../content/stable";
import type { GeneralId } from "../../content/generals";
import type { DuelEnd } from "../generals/Challenge";
import type { MountId } from "../../content/mounts";
import { STAGE_IDS, type StageId } from "../../content/stages";
import { OMEN, OMEN_IDS, type OmenId } from "../../content/omens";
import type { LawId } from "../../content/tower";
import { CARD_IDS, preyBoosts } from "../../content/throne";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import type { ArenaCard } from "../arena/Arena";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { MoveVector } from "../Input";
import { Bot, BOT_STEP } from "../Bot";
import type { RiftRecord } from "../rift/Rift";
import type { PlayJob } from "./pool";
import { Session, type RunReport } from "../Session";
import { ThronePlayer } from "../throne/throneBot";
import { flaws } from "./sound";
import { tryOut } from "./tuning";

// SIM_FACTION=horde builds the "demon" runs around another faction; SIM_TRACE=1 logs boss fights
// every 20 s; SIM_OMENS=none plays without 天降異象, SIM_OMENS=twins with that one every time;
// SIM_PLOYS=none plays without 三十六計 (fool: the bot sees through none, sage: through all);
// SIM_COLOSSUS=none plays without 萬軍化身, SIM_MOUNTS=none without 坐騎, SIM_GENERALS=all has the bot take 降將 into service,
// SIM_RIFTS=all has 異界裂縫 open; SIM_TRY tries other numbers
// (./tuning.ts). The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

tryOut(process.env.SIM_TRY);

/**
 * Keep recruited soldiers (army), disband them as soon as they join (solo), army with a maxed camp,
 * a maxed camp that has cleared the abyss and builds around the demons it can now recruit (demon),
 * or a maxed camp that has won both earlier stages and picks freely (veteran: the swamp's camp).
 * "royal" is the citadel's camp: maxed, the first four stages won, free picks. "seasoned" has won every
 * land there is, and "wild" builds around the soldiers that the forest and the frost sent it.
 */
export type Picks =
  | "solo"
  | "army"
  | "maxed"
  | "demon"
  | "veteran"
  | "lizard"
  | "conqueror"
  | "celestial"
  | "royal"
  | "seasoned"
  | "wild";

const MAXED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
);

const DEMON_BOOSTS: RunBoosts = { ...MAXED_BOOSTS, factions: ["demon"] };

/**
 * A maxed camp that has won the graveyard and the abyss: the camp that reaches the swamp, and
 * endless mode's (its rotation draws on those stages' four bosses).
 */
const VETERAN_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss"],
);

/** A veteran camp that has won the swamp too: the lizardfolk join its recruits (M12b's "lizard" runs). */
const SWAMP_CLEARED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss", "swamp"],
);

/** A camp that has won the first four stages: the heavenly host joins its recruits ("celestial", "royal"). */
const HEAVEN_CLEARED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss", "swamp", "heaven"],
);

/** A camp that has won them all: every soldier there is can join it. */
const ALL_CLEARED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  STAGE_IDS,
);

/** Soldier types of a faction. */
function typesOf(faction: string): Set<string> {
  return new Set(
    Object.keys(SOLDIERS).filter((id) => SOLDIERS[id as keyof typeof SOLDIERS].faction === faction),
  );
}

/** The soldiers that come with `stages` rather than with a faction. */
function sentBy(...stages: StageId[]): Set<string> {
  return new Set(
    Object.entries(SOLDIERS as Record<string, SoldierDef>)
      .filter(([, def]) => def.opensAfter && stages.includes(def.opensAfter))
      .map(([id]) => id),
  );
}

/**
 * Whom a "demon", "lizard", "celestial" or "wild" run builds around: its own, or SIM_FACTION=horde etc. to
 * compare another faction. (SIM_WILD=stagRider,boarRider: around those alone.)
 */
export const BUILT_TYPES = {
  demon: typesOf(process.env.SIM_FACTION ?? "demon"),
  lizard: typesOf(process.env.SIM_FACTION ?? "lizard"),
  celestial: typesOf(process.env.SIM_FACTION ?? "heaven"),
  wild: process.env.SIM_WILD ? new Set(process.env.SIM_WILD.split(",")) : sentBy("forest", "frost"),
};

/** The runs that build around somebody. */
function builtAround(picks: Picks): Set<string> | null {
  return picks in BUILT_TYPES ? BUILT_TYPES[picks as keyof typeof BUILT_TYPES] : null;
}

const STEP = BOT_STEP;
const GIVE_UP_AT = 900;
/** Endless runs are cut off here (45 minutes). */
const ENDLESS_GIVE_UP_AT = 2700;

export interface RunResult {
  /** What the camp would be told of it. */
  report: RunReport;
  seconds: number;
  won: boolean;
  level: number;
  kills: number;
  armyKills: number;
  soldiers: string;
  weapons: string;
  /** Per weapon (by id): the damage it dealt and the seconds it was held. */
  weaponDamage: Record<string, { damage: number; time: number }>;
  /** What ended it: "won", "time" or the kind of enemy nearest at death. */
  end: string;
  /** Living enemies when the run ended. */
  alive: number;
  /** Chests opened. */
  chests: number;
  /** How often its soldiers fell, all together, and the most any one of them did. */
  falls: number;
  mostFalls: number;
  /** Damage the hero took from enemy bodies, telegraphed attacks and shots, and burning. */
  taken: { contact: number; hazard: number; burn: number };
  /** 通天塔: every floor it fought on, the last one being where it fell (if it did). */
  floors: FloorResult[];
  /** 天降異象: every one it lived through, or died in. */
  omens: OmenResult[];
  /** 殘旗遺志, for a run on a field with a fallen banner. */
  legacy?: LegacyResult;
  /** 馴獸師: how often the hero's own giant came. */
  rescues: number;
  /** 宿敵, for a run on a field where one waits. */
  rival?: RivalResult;
  /** 萬軍化身: every one the army was called into (SIM_COLOSSUS=none: a run without). */
  colossi: ColossusResult[];
  /** Their share of all damage dealt. */
  colossusShare: number;
  /** 坐騎: every giant that knelt; and the share of all damage the ridden ones dealt. */
  mounts: MountResult[];
  mountShare: number;
  /** 降將: every mini-boss who went down on his knee; and the share of all damage they dealt in service. */
  generals: GeneralResult[];
  generalShare: number;
  /** 亡者大軍: the share of all damage the risen dealt (the lich king's runs). */
  risenShare: number;
  /** 步步生花: the share of all damage her figures dealt, and how many there were (the dancer's runs). */
  traitShare: number;
  figures: number;
  /** 連環引信: how many kegs went off, and the most in one chain (the sapper's; `traitShare` is his too). */
  kegs: number;
  longestChain: number;
  /** 五音: how many chords she played, and how many of them were 大和. */
  chords: number;
  grandChords: number;
  /** 異界裂縫 it went through (SIM_RIFTS=all). */
  rifts: RiftRecord[];
  /** 叫陣: who called the hero out, and how it went (null: the hero fell in it, or nobody came). */
  duel: { id: GeneralId; end: DuelEnd | null; seconds: number; lost: number } | null;
  /** 鏡中擂台: every round it fought, the last one being where it fell (if it did). */
  rounds: RoundResult[];
}

export interface RoundResult {
  foes: readonly EnemyId[];
  prize: PrizeId | null;
  seconds: number;
  /** Of the hero's max HP. */
  lost: number;
  level: number;
  /** How often the shades cheered, and booed. */
  cheers: number;
  boos: number;
  won: boolean;
}

export interface GeneralResult {
  id: GeneralId;
  /** When he knelt (seconds of the run), how long he then served, and how often he was beaten down. */
  at: number;
  seconds: number;
  downs: number;
}

export interface MountResult {
  id: MountId;
  /** When it knelt (seconds of the run), and how long it was ridden (0: it was left waiting). */
  at: number;
  seconds: number;
  /** What the hero slew on it, and what they lost of their max HP. */
  kills: number;
  lost: number;
}

export interface ColossusResult {
  faction: string;
  /** When 軍勢 was full, and when it was called (seconds of the run). */
  full: number;
  at: number;
  /** HP the hero lost while it stood (share of max HP), and whether they fell then. */
  lost: number;
  died: boolean;
}

/** One omen of a run: what the hero lost and slew while it ruled. */
export interface OmenResult {
  /** "none": a run without omens (SIM_OMENS=none), over the same half minutes. */
  id: OmenId | "none";
  /** HP lost, as a share of its max HP. */
  lost: number;
  kills: number;
  died: boolean;
  /** How long it ruled (鏡中之我 is over once the reflection is broken). */
  seconds: number;
}

/** How a run went about its 宿敵: seconds of its clock, or null if it never came to it. */
export interface RivalResult {
  wokeAt: number | null;
  beatenAt: number | null;
  /** The hero fell while he was after them. */
  won: boolean;
}

/** How a run went about the fallen banner it found: seconds of its clock, or null if it never did. */
export interface LegacyResult {
  begunAt: number | null;
  raisedAt: number | null;
  /** The hero fell between the two. */
  fell: boolean;
}

/** One floor of 通天塔 as a run fought it. */
export interface FloorResult {
  n: number;
  /** The run's clock (it stands still in the tower). */
  at: number;
  bosses: readonly string[];
  laws: readonly LawId[];
  seconds: number;
  /** HP the hero lost, as a share of its max HP. */
  lost: number;
  cleared: boolean;
}

/** Wrap the hero and hazards so every point of damage is booked to bodies or to hazards. */
export function trackDamage(session: Session): RunResult["taken"] {
  const taken = { contact: 0, hazard: 0, burn: 0 };
  let source: "contact" | "hazard" = "contact";
  const hero = session.hero;
  const updateBurn = hero.updateBurn.bind(hero);
  hero.updateBurn = (now) => {
    const before = hero.hp;
    updateBurn(now);
    taken.burn += before - hero.hp;
  };
  const takeDamage = hero.takeDamage.bind(hero);
  hero.takeDamage = (amount, now) => {
    const before = hero.hp;
    const landed = takeDamage(amount, now);
    taken[source] += before - hero.hp;
    return landed;
  };
  const hazards = session.hazards;
  const update = hazards.update.bind(hazards);
  hazards.update = (...args) => {
    source = "hazard";
    update(...args);
    source = "contact";
  };
  return taken;
}

/** True on the step where `clock` passes a multiple of `every` seconds. */
function crossed(clock: number, every: number): boolean {
  return Math.floor(clock / every) !== Math.floor((clock - STEP) / every);
}

/** One line on the boss fight in progress: boss HP and ward, distance to the hero, crowd size. */
function traceBoss(session: Session, swarm: EnemySwarm, hero: Hero): void {
  const bar = session.bossBar();
  if (!bar?.boss) return;
  let d = -1;
  for (let i = 0; i < swarm.count; i++) {
    if (swarm.isAlive(i) && swarm.kinds[swarm.kind[i]].name === bar.name) {
      d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
    }
  }
  console.info(
    `  ${Math.round(session.time)}s hero ${Math.round(hero.hp)} | ${bar.name} ${Math.round(bar.hp)}/${Math.round(bar.maxHp)}` +
      ` ${bar.invulnerable ? "warded " : ""}${bar.status} | ${d.toFixed(1)} m | alive ${swarm.alive}`,
  );
}

function nearestEnemy(swarm: EnemySwarm, hero: Hero): string {
  let best = Infinity;
  let name = "?";
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
    if (d < best) {
      best = d;
      name = swarm.kinds[swarm.kind[i]].name;
    }
  }
  return name;
}

export function play(
  picks: Picks,
  seed: number,
  heroId: HeroId = DEFAULT_HERO,
  stageId: StageId = "graveyard",
  endless = false,
  rank = 0,
  towerAt = Infinity,
  banner: FallenBanner | null = null,
  onFoot = false,
  generals = false,
  rifts = false,
  gear: readonly WornGear[] = [],
  rival: Rival | null = null,
  steed?: Steed,
  ploys = process.env.SIM_PLOYS as PlayJob["ploys"],
  march?: PlayJob["march"],
  arena?: ArenaCard,
  throne?: PlayJob["throne"],
  school?: PlayJob["school"],
): RunResult {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const hero = makeHero();
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({ hero, army: makeArmy(seed), swarm, gems, time, rng: seededRng(seed + 100) });
  // Whoever climbs 通天塔 has won the citadel, and the four stages before it.
  const climbs = towerAt < Infinity;
  const boosts = climbs
    ? HEAVEN_CLEARED_BOOSTS
    : endless
      ? VETERAN_BOOSTS
      : picks === "veteran"
        ? VETERAN_BOOSTS
        : picks === "maxed"
          ? MAXED_BOOSTS
          : picks === "demon"
            ? DEMON_BOOSTS
            : picks === "lizard" || picks === "conqueror"
              ? SWAMP_CLEARED_BOOSTS
              : picks === "celestial" || picks === "royal"
                ? HEAVEN_CLEARED_BOOSTS
                : picks === "seasoned" || picks === "wild"
                  ? ALL_CLEARED_BOOSTS
                  : NO_BOOSTS;
  const wanted = process.env.SIM_OMENS;
  const calm = wanted === "none";
  if (wanted && !calm) session.omens.ids = OMEN_IDS.filter((id) => wanted.split(",").includes(id));
  if (ploys === "none") session.ploys.ids = [];
  if (ploys === "none") session.march.ploys = [];
  const mode = { rank, daily: null, calm, march: march?.over, arena, throne, school };
  const player = throne && new ThronePlayer(throne.player, seed);
  // SIM_CARD=mob: a whole night of nothing else, to weigh one card.
  const only = CARD_IDS.find((id) => id === process.env.SIM_CARD);
  const prey = throne && preyBoosts(picks === "seasoned" ? STAGE_IDS : ["graveyard"]);
  session.restart(prey ?? { ...boosts, gear, steed }, heroId, stageId, endless, mode, banner, rival);
  const { colossus, mounts } = session;
  colossus.enabled = process.env.SIM_COLOSSUS !== "none";
  mounts.enabled = !onFoot && process.env.SIM_MOUNTS !== "none";
  session.challenge.enabled = session.generals.enabled = generals || process.env.SIM_GENERALS === "all";
  session.rift.enabled = rifts || process.env.SIM_RIFTS === "all";
  const knelt: GeneralResult[] = [];
  let offered: typeof session.generals.offer = null;
  let serving: GeneralResult | null = null;
  let accepted = 0;
  let phaseBefore = session.generals.phase;
  let duel: RunResult["duel"] = null;
  let duelLost = 0;
  const beasts: MountResult[] = [];
  let rescues = 0;
  const falls = new Map<number, number>();
  let chests = 0;
  const lift = session.chests.update.bind(session.chests);
  session.chests.update = (...at) => {
    const opened = lift(...at);
    chests += opened;
    return opened;
  };
  let mountLost = 0;
  let mountKills = 0;
  const colossi: ColossusResult[] = [];
  let fullAt = 0;
  let colossusLost = 0;
  const giveUpAt = endless ? ENDLESS_GIVE_UP_AT : GIVE_UP_AT;
  const taken = trackDamage(session);
  const move: MoveVector = { x: 0, z: 0 };
  // SIM_STRICT=1: look once a second whether everything is still sound.
  const strict = process.env.SIM_STRICT === "1";
  let lookAt = 0;
  const bot = new Bot(seed);
  if (ploys) bot.wits = ploys === "sage" ? "all" : "none";
  bot.likes = march?.likes ?? [];
  /** When each fused skill was made (seconds), by the weapon whose slot it took. */
  const fusedAt = new Map<string, number>();
  bot.towerAt = towerAt;
  const floors: FloorResult[] = [];
  const rounds: RoundResult[] = [];
  const { crowd } = session.arena;
  const { onBoo } = crowd;
  crowd.onBoo = () => {
    onBoo?.();
    rounds.at(-1)!.boos++;
  };
  let cheersBefore = 0;
  let wokeAt: number | null = null;
  let beatenAt: number | null = null;
  const { tower, legacy, vendetta } = session;
  let begunAt: number | null = null;
  let raisedAt: number | null = null;
  /** When the hero last stood at it. */
  let lastAt = -Infinity;
  const lostSoFar = () => taken.contact + taken.hazard + taken.burn;
  let lostBefore = 0;
  const omens: OmenResult[] = [];
  let omen: OmenResult | null = null;
  let omenLost = 0;
  let omenKills = 0;
  const calmSpell = () => OMEN.at.some((at) => session.elapsed >= at && session.elapsed < at + OMEN.seconds);
  // The run's clock stands still in the tower, so a climb is cut off by the time played.
  while (
    (session.state === "playing" || session.state === "levelup") &&
    session.elapsed < giveUpAt &&
    session.time < giveUpAt + 3600
  ) {
    if (player && session.state === "levelup") {
      session.choose(player.decree(session));
      continue;
    }
    if (session.state === "levelup") {
      // A demon (lizard, celestial, wild) run takes one of its own whenever one is offered.
      const around = builtAround(picks);
      const built = around ? session.offers.findIndex((o) => o.kind === "recruit" && around.has(o.id)) : -1;
      session.choose(built >= 0 ? built : bot.pick(session));
      for (const id of session.loadout.fused.keys())
        if (!fusedAt.has(id)) fusedAt.set(id, Math.round(session.elapsed));
      if (picks === "solo" && session.loadout.roster.size > 0) {
        session.loadout.roster.reset();
        session.army.sync(session.loadout.roster, hero.position.x, hero.position.z);
      }
      continue;
    }
    if (only) session.throne.hand.slots.fill(only);
    if (player) player.act(session);
    else bot.steer(session, swarm, gems, move);
    // 衝鋒旗: whoever wears it changes the formation, and back, as often as that sounds the charge.
    if (session.chargeShare === 1) {
      session.toggleFormation();
      session.toggleFormation();
    }
    // What is measured is the climb: nobody falls on the way to it, or finds no tower there.
    hero.immortal = climbs && floors.length === 0;
    if (session.elapsed >= towerAt) tower.rise();
    // A player goes in when they are well.
    if (hero.immortal && session.elapsed >= towerAt) hero.hp = hero.maxHp;
    if (colossus.stands && colossi.length < colossus.called.length) {
      colossi.push({ faction: colossus.faction, full: fullAt, at: session.elapsed, lost: 0, died: false });
      colossusLost = lostSoFar();
    }
    const stood = colossus.stands;
    const { kneeling, riding } = mounts;
    session.update(STEP, player?.stick ?? move);
    const { offer, id, phase, served } = session.generals;
    if (offer && offer !== offered)
      knelt.push({ id: offer.id, at: Math.round(session.elapsed), seconds: 0, downs: 0 });
    offered = offer;
    if (served.length > accepted) {
      accepted = served.length;
      serving = knelt.findLast((g) => g.id === id)!;
    }
    if (serving) {
      serving.seconds += STEP;
      if (phase === "down" && phaseBefore !== "down") serving.downs++;
    }
    phaseBefore = phase;
    if (session.challenge.rages) {
      if (!duel) duelLost = lostSoFar();
      duel ??= { id: session.challenge.id, end: null, seconds: 0, lost: 0 };
      duel.seconds += STEP;
      duel.lost = (lostSoFar() - duelLost) / hero.maxHp;
    }
    if (mounts.kneeling && mounts.kneeling !== kneeling)
      beasts.push({ id: mounts.kneeling.id, at: Math.round(session.elapsed), seconds: 0, kills: 0, lost: 0 });
    if (mounts.riding && !riding) {
      mountLost = lostSoFar();
      mountKills = session.kills;
      // (The hero's own giant, and one they once let go, come without having knelt.)
      if (mounts.came > rescues || !kneeling)
        beasts.push({ id: mounts.riding, at: Math.round(session.elapsed), seconds: 0, kills: 0, lost: 0 });
      rescues = mounts.came;
    }
    for (const s of session.army.list) if (s.falls > 0) falls.set(s.uid, s.falls);
    if (mounts.riding) {
      const beast = beasts.at(-1)!;
      beast.seconds = mounts.rode;
      beast.kills = session.kills - mountKills;
      beast.lost = (lostSoFar() - mountLost) / hero.maxHp;
    }
    if (strict && session.time >= lookAt) {
      lookAt = session.time + 1;
      const found = flaws(session);
      if (found.length > 0)
        throw new Error(`at ${session.elapsed.toFixed(1)}s of seed ${seed}: ${found.slice(0, 4).join("; ")}`);
    }
    // A hero who is nowhere cannot be hurt, and hurts nobody: such a run must not count as one.
    if (!Number.isFinite(hero.position.x + hero.position.z))
      throw new Error(`the hero is nowhere at ${session.elapsed}s (${heroId}, ${stageId}, seed ${seed})`);
    if (stood) {
      const giant = colossi.at(-1)!;
      giant.lost = (lostSoFar() - colossusLost) / hero.maxHp;
      giant.died = !hero.alive;
    }
    if (colossus.gauge < 1) fullAt = session.elapsed;
    if (legacy.woken) begunAt ??= Math.round(session.elapsed);
    if (legacy.raising) lastAt = session.elapsed;
    if (legacy.raised) raisedAt ??= Math.round(session.elapsed);
    if (vendetta.phase === "fights") wokeAt ??= Math.round(session.elapsed);
    if (vendetta.phase === "beaten") beatenAt ??= Math.round(session.elapsed);
    if (climbs && tower.phase === "fight") {
      let floor = floors.at(-1);
      if (floor?.n !== tower.floor) {
        const { n, bosses, laws } = tower.ahead;
        floors.push((floor = { n, at: session.elapsed, bosses, laws, seconds: 0, lost: 0, cleared: false }));
        lostBefore = lostSoFar();
      }
      floor.seconds += STEP;
      floor.lost = (lostSoFar() - lostBefore) / hero.maxHp;
    } else if (tower.phase === "rest" && floors.length > 0) floors.at(-1)!.cleared = true;
    if (session.arena.fighting) {
      if (rounds.length < session.arena.round) {
        const foes = session.arena.bosses.map((uid) => ENEMY_IDS[swarm.kind[swarm.indexOf(uid)]]);
        const { prize } = session.arena;
        const { level } = session.xp;
        rounds.push({ foes, prize, seconds: 0, lost: 0, level, cheers: 0, boos: 0, won: false });
        lostBefore = lostSoFar();
        cheersBefore = crowd.cheers;
      }
      const round = rounds.at(-1)!;
      round.seconds += STEP;
      round.lost = (lostSoFar() - lostBefore) / hero.maxHp;
      round.cheers = crowd.cheers - cheersBefore;
    } else if (rounds.length > 0) rounds.at(-1)!.won = true;
    const ruling = calm ? (calmSpell() ? "none" : null) : session.omens.ruling;
    if (!ruling) omen = null;
    else if (!omen) {
      omens.push((omen = { id: ruling, lost: 0, kills: 0, died: false, seconds: 0 }));
      omenLost = lostSoFar();
      omenKills = session.kills;
    }
    if (omen) {
      omen.lost = (lostSoFar() - omenLost) / hero.maxHp;
      omen.kills = session.kills - omenKills;
      omen.died = !hero.alive;
      omen.seconds += STEP;
    }
    if (process.env.SIM_TRACE && crossed(session.time, 20)) traceBoss(session, swarm, hero);
  }
  const won = session.state === "won";
  return {
    report: session.report(),
    seconds: Math.round(session.elapsed),
    won,
    level: session.xp.level,
    kills: session.kills,
    armyKills: session.army.kills,
    soldiers: session.army.list.map((s) => `${s.type}${s.star}`).join(" "),
    weapons: [...session.weaponLevels()]
      .map(([id, l]) => {
        const fusion = session.fusedSkill(id);
        return fusion ? `◆${fusion}@${fusedAt.get(id)}` : (session.evolvedForm(id) ?? `${id} ${l}`);
      })
      .join(", "),
    weaponDamage: Object.fromEntries(
      session.meter.list("weapon").map((r) => [r.id, { damage: r.damage, time: r.time }]),
    ),
    end: won && !throne ? "won" : session.state === "playing" ? "time" : nearestEnemy(swarm, hero),
    taken,
    alive: swarm.alive,
    chests,
    falls: [...falls.values()].reduce((a, b) => a + b, 0),
    mostFalls: Math.max(0, ...falls.values()),
    floors,
    omens,
    colossi,
    colossusShare:
      session.meter.list("colossus").reduce((sum, r) => sum + r.damage, 0) / Math.max(1, session.meter.total),
    mounts: beasts,
    mountShare:
      session.meter.list("mount").reduce((sum, r) => sum + r.damage, 0) / Math.max(1, session.meter.total),
    generals: knelt,
    rifts: [...session.rift.past],
    duel: duel && { ...duel, end: session.challenge.end },
    rounds,
    generalShare:
      session.meter.list("general").reduce((sum, row) => sum + row.damage, 0) /
      Math.max(1, session.meter.total),
    risenShare:
      session.meter.list("risen").reduce((sum, row) => sum + row.damage, 0) /
      Math.max(1, session.meter.total),
    traitShare:
      session.meter.list("trait").reduce((sum, row) => sum + row.damage, 0) /
      Math.max(1, session.meter.total),
    figures: session.dance.figures,
    kegs: session.kegs.bursts,
    longestChain: session.kegs.longest,
    chords: session.harp.played,
    grandChords: session.harp.grand,
    legacy: banner
      ? {
          begunAt,
          raisedAt,
          fell: session.state === "dead" && raisedAt === null && session.elapsed - lastAt <= 15,
        }
      : undefined,
    rescues,
    rival: rival ? { wokeAt, beatenAt, won: session.report().rival?.won === true } : undefined,
  };
}

/** The same, for a job of the pool: the one place that knows the order of `play`'s many arguments. */
export function playJob(job: PlayJob): RunResult {
  return play(
    job.picks,
    job.seed,
    job.hero,
    job.stage,
    job.endless,
    job.rank,
    job.towerAt,
    job.banner,
    job.onFoot,
    job.generals,
    job.rifts,
    job.gear,
    job.rival,
    job.steed,
    job.ploys,
    job.march,
    job.arena,
    job.throne,
    job.school,
  );
}
