import { ENEMIES, type EnemyId } from "../../content/enemies";
import { isGeneral, type GeneralId } from "../../content/generals";
import { FATE, type End } from "../../content/fates";
import { MARCH, REST_IDS, STOPS, type StopKind } from "../../content/march";
import { isMount, type MountId } from "../../content/mounts";
import type { OmenId } from "../../content/omens";
import { PLOY_IDS, type PloyId } from "../../content/ploys";
import type { RiftId } from "../../content/rifts";
import { withCalled } from "../../content/stageEnemies";
import { STAGES, type Stage, type StageEvent, type StageId } from "../../content/stages";
import { deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";
import type { Cues } from "../cues";
import type { Hero } from "../Hero";
import type { Offer } from "../progression";
import { Fates, stopName, type Fallen } from "./Fates";
import { drawRoute, type Route, type Stop } from "./Route";

/** What a march needs of the run; the session hands it over. */
export interface MarchHost {
  hero: Hero;
  cues?: Cues;
  /** What waits at a stop is called up when the hero is there. */
  omen(id: OmenId): void;
  ploy(id: PloyId): void;
  duel(id: GeneralId): void;
  rift(id: RiftId): void;
  /** Something is under way that the hero is not to be torn away from. */
  busy(): boolean;
  /** 天降異象 is neither announced nor holds. */
  clear(): boolean;
  /** Leave a chest beside the hero (the `k`th of several). */
  chest(k?: number): void;
  /** The giant that was let go comes to carry the hero, once nothing keeps it from them. */
  ride(id: MountId): boolean;
  /** Whoever falls once now gets up again. */
  light(): void;
  /** The stop is over: the enemies are gone, and what lies about comes flying. */
  strike(): void;
  announce(text: string): void;
}

/** How a march went, for the camp. */
export interface MarchRecord {
  /** Stops left behind; all of them and the last battle, if it was won. */
  stops: number;
  /** Where the hero went, in order; the last one is where the run ended. */
  path: { kind: StopKind; stage: StageId; name: string; way?: string }[];
  /** 天鐵 that was picked up on the way. */
  iron?: number;
  /** Who waited at the end. */
  master: EnemyId;
}

/** Something that happens so many seconds into a stop. */
interface Due {
  at: number;
  /** False: it cannot be just now, so try again. */
  run: () => boolean | void;
}

/** Elites that keep watch at every stop, layer by layer, and when they come (s). */
const WATCH = { count: [0, 1, 1, 1, 2, 2, 2, 2], at: 32 } as const;
/** 強敵: those who are there already, and from which layer on the field's own mini-boss leads them. */
const LED = { at: 5, chiefFrom: 4 } as const;
/** When each of these begins (s). */
const BEGINS = { omen: 3, ploys: [4, 36], duel: 4, rift: 3 } as const;

const watchText = (enemy: EnemyId, count: number) =>
  count > 1 ? `${ENEMIES[enemy].name} ×${count}！` : `${ENEMIES[enemy].name}出現！`;

/** Who comes to `stop` besides the crowd, held from the run's second `from`. */
function guardsOf({ kind, stage, layer }: Stop, from: number): StageEvent[] {
  const { events } = STAGES[stage];
  // (Every battlefield sends its giant first and then whoever calls or shields the others.)
  const [giant, aide] = events.map((ev) => ev.enemy);
  const watch = layer % 2 === 1 ? giant : aide;
  const out: StageEvent[] = [];
  const add = (after: number, enemy: EnemyId, count: number, announce = watchText(enemy, count)) => {
    if (count > 0) out.push({ at: from + after, enemy, count, announce });
  };
  if (kind === "elite") {
    const chief = events.find((ev) => isGeneral(ev.enemy))!;
    if (layer >= LED.chiefFrom) {
      add(LED.at, chief.enemy, 1, chief.announce);
      add(LED.at, giant, 1, "");
    } else {
      add(LED.at, giant, 1);
      add(LED.at, aide, 1, "");
    }
  }
  add(WATCH.at, watch, WATCH.count[layer]);
  return out;
}

/**
 * The battlefield as `stop` has it, held from the run's second `from`: its looks, ground and crowd are its
 * own, how strong they are is the march's. `end` is the battlefield the march leads to.
 */
export function stageOf(stop: Stop, from: number, end: Stage): Stage {
  const own = STAGES[stop.stage];
  const last = stop.kind === "boss";
  const bossAt = from + (MARCH.stops - stop.layer) * MARCH.seconds + MARCH.masterAfter;
  // (The minutes in which a battlefield thins its own crowd for a duel are not the march's.)
  const waves = own.waves
    .filter((w) => w.rateMul === 1)
    .map((w) => ({ ...w, rateMul: STOPS[stop.kind].crowd }));
  if (last) waves.push({ ...own.waves.at(-1)!, from: bossAt });
  return {
    ...own,
    bossAt,
    finalBoss: end.finalBoss,
    victory: end.victory,
    countdown: end.countdown,
    hpMul: MARCH.hp[stop.layer],
    hurtMul: MARCH.hurt[stop.layer],
    meritMul: MARCH.merit,
    waves,
    events: last ? [{ ...own.events.at(-1)!, at: bossAt }] : guardsOf(stop, from),
  };
}

/** Every enemy that can come to `stop`. */
export function enemiesAt(stop: Stop): EnemyId[] {
  if (stop.kind === "camp") return [];
  // (Whom one meets on the way it can come to blows with.)
  const { waves, events } = stageOf(stop.scene ? { ...stop, kind: "elite" } : stop, 0, STAGES[stop.stage]);
  const crowd = waves.flatMap((w) => Object.keys(w.weights) as EnemyId[]);
  // (The field's own two have a part in a stratagem or two, and a promise can bring either.)
  const [giant, aide] = STAGES[stop.stage].events;
  const others = [giant, aide, ...events].map((ev) => ev.enemy);
  return withCalled([...crowd, ...others, ...(stop.duel ? [stop.duel] : [])]);
}

/**
 * 遠征: a run over a map. It is fought stop by stop; at the end of each the field empties, the map is
 * unrolled and the player picks where to go on. What a stop has in store (./Route) is called up here; the
 * session moves the run to its battlefield. In an ordinary run it is idle, and `stage` null.
 */
export class March {
  route: Route | null = null;
  /** Where the hero has been, in order; the last one is where they are. */
  readonly path: Stop[] = [];
  /** none: on the map; held: the stop is fought over; closing: it is over, and the loot flies in. */
  phase: "none" | "held" | "closing" = "none";
  /** The battlefield as it is at this stop (null: no march). */
  stage: Stage | null = null;
  /** When this stop is over (seconds of the run; Infinity: the last battle). */
  endsAt = Infinity;

  private left = 0;
  private due: Due[] = [];
  private paid = true;
  private rng: Rng = Math.random;
  /** Stratagems not played yet. */
  private bag: PloyId[] = [];
  /** Stratagems that may be played (a test or the balance sim names others). */
  ploys: readonly PloyId[] = PLOY_IDS;
  /** Whom the hero has met, and what is still to come of it. */
  readonly fates = new Fates();
  /** 天鐵 picked up on the way. */
  iron = 0;
  /** The giant that was let go. */
  private freed: MountId | null = null;

  constructor(private readonly host: MarchHost) {}

  /** This run is one. */
  get on(): boolean {
    return this.route !== null;
  }

  /** Where the hero is (null: still in the camp). */
  get at(): Stop | null {
    return this.path.at(-1) ?? null;
  }

  /** The stops that can be picked now. */
  get ahead(): readonly Stop[] {
    const { route, at } = this;
    if (!route) return [];
    return at ? at.next.map((id) => route.stops[id]) : route.stops.filter((s) => s.layer === 0);
  }

  /** Whose seat the road leads to. */
  get end(): Stage {
    return STAGES[this.route!.lands.at(-1)!.stage];
  }

  /** Nobody comes to this field any more. */
  get closing(): boolean {
    return this.phase === "closing";
  }

  /** Seconds until this stop is over, at the run's second `elapsed` (0: it is, or it is the last battle). */
  leftAt(elapsed: number): number {
    return this.phase === "held" && Number.isFinite(this.endsAt) ? Math.max(0, this.endsAt - elapsed) : 0;
  }

  /** A new run: over the `open` battlefields, or an ordinary one (null). */
  reset(seed: number, open: readonly StageId[] | null): void {
    this.path.length = 0;
    this.phase = "none";
    this.due = [];
    this.bag = [];
    this.endsAt = Infinity;
    this.iron = 0;
    this.freed = null;
    this.fates.reset(seed);
    this.route = open && drawRoute(seed, open);
    this.stage = null;
    if (!this.route) return;
    this.rng = seededRng(deriveSeed(seed, "march"));
    // Nothing happens before the first stop is picked; its battlefield is as good as any to wait on.
    this.stage = { ...stageOf(this.route.stops[0], 0, this.end), events: [] };
  }

  /** The cards of the map: a road to each of the stops ahead. */
  roads(): Offer[] {
    return this.ahead.map((stop): Offer => ({ kind: "road", stop }));
  }

  /** What a night in the camp can be spent on. */
  rests(): Offer[] {
    return REST_IDS.map((id): Offer => ({ kind: "rest", id }));
  }

  /** What can be done about whom the hero has met, or how that went. */
  meets(): Offer[] {
    const { done, choices } = this.fates.now!;
    if (done) return [{ kind: "onward", choice: done.choice, end: done.end }];
    return choices.map((choice): Offer => ({ kind: "fate", choice }));
  }

  /** Every enemy that can come to `stop` as this march has gone so far. */
  comers(stop: Stop): EnemyId[] {
    const back = stop.kind === "boss" && this.freed && this.fates.waiting.includes("beast");
    return back ? [...enemiesAt(stop), this.freed!] : enemiesAt(stop);
  }

  /** Set out for `stop`, at the run's second `now`. A camp is no battlefield: there the last one stays. */
  take(stop: Stop, now: number): void {
    this.path.push(stop);
    this.fates.part();
    if (stop.kind === "camp") return;
    if (stop.scene) {
      // Nobody comes as long as one stands there and talks.
      this.stage = { ...stageOf(stop, now, this.end), events: [] };
      this.fates.meet(stop.scene);
    } else this.hold(stop, now);
  }

  /** The hero does the `k`th thing one can do here; what comes of it at once is for the session to give. */
  decide(k: number): End {
    const { layer, stage } = this.at!;
    const end = this.fates.choose(k, this.path.length - 1, layer);
    const [giant] = STAGES[stage].events;
    if (end.boons.some((b) => b.kind === "vow" && b.id === "beast") && isMount(giant.enemy))
      this.freed = giant.enemy;
    return end;
  }

  /** It comes to blows where the hero stands, at the run's second `now`. */
  clash(kind: StopKind, now: number): void {
    this.hold({ ...this.at!, kind }, now);
  }

  /** From the run's second `now` on `stop` is fought over. */
  private hold(stop: Stop, now: number): void {
    const { host, fates } = this;
    const last = stop.kind === "boss";
    const [giant, aide] = STAGES[stop.stage].events.map((ev) => ev.enemy);
    const fallen = fates.fallen(stop, stop.kind);
    this.phase = "held";
    this.paid = stop.kind !== "omen";
    this.stage = fates.bend(stageOf(stop, now, this.end), fallen, now, { giant, aide });
    this.endsAt = last ? Infinity : now + MARCH.seconds;
    this.due = [...this.plans(stop), ...fallen.flatMap((f) => this.comes(f))]
      .map(({ at, run }) => ({ at: now + at, run }))
      .toSorted((a, b) => a.at - b.at);
    host.announce(last ? this.end.name : `${stop.name}　${stopName(stop)}`);
  }

  /** What is done about a promise that falls due (its enemies are the field's by now). */
  private comes({ at, says, deed }: Fallen): Due[] {
    const { host } = this;
    // (It is heard, too, that something has caught up with the hero.)
    const ring = () => host.cues?.emit("fateDue", host.hero.position.x, host.hero.position.z);
    const told: Due = {
      at: Math.min(at, FATE.toldAt),
      run: () => {
        host.announce(says);
        ring();
      },
    };
    switch (deed.kind) {
      case "guest":
        return [{ at, run: ring }];
      case "omen":
        return [told, { at, run: () => host.omen(deed.id) }];
      case "beast":
        return [
          {
            at,
            run: () => {
              const back = host.ride(this.freed ?? "boneGolem");
              if (back) ring();
              return back;
            },
          },
        ];
      case "light":
        return [told, { at, run: () => host.light() }];
      case "chests":
        return [told, ...Array.from({ length: deed.n }, (_, k) => ({ at, run: () => host.chest(k) }))];
      default:
        return [told];
    }
  }

  /** A step of the field, `elapsed` seconds into the run. */
  update(dt: number, elapsed: number): void {
    const { host, at } = this;
    if (!at || this.phase === "none") return;
    if (this.phase === "closing") {
      this.left -= dt;
      return;
    }
    while (this.due.length > 0 && elapsed >= this.due[0].at && this.due[0].run() !== false) this.due.shift();
    // Whoever has lived through an omen finds a chest where it was.
    if (!this.paid && this.due.length === 0 && host.clear()) {
      this.paid = true;
      host.chest();
    }
    if (elapsed < this.endsAt || (host.busy() && elapsed < this.endsAt + MARCH.patience)) return;
    this.phase = "closing";
    this.left = MARCH.closing;
    host.strike();
    host.cues?.emit("marchHorn", host.hero.position.x, host.hero.position.z);
  }

  /** Whether it is time to unroll the map; asked once, it is not any more. */
  unrolls(): boolean {
    if (this.phase !== "closing" || this.left > 0) return false;
    this.phase = "none";
    return true;
  }

  /** How it went so far (undefined: an ordinary run); `won`: the last battle too. */
  record(won: boolean): MarchRecord | undefined {
    if (!this.route) return undefined;
    // (On the map, or in the end: the stop the hero was at last is behind them.)
    const done = won || this.phase !== "held" ? this.path.length : this.path.length - 1;
    return {
      stops: Math.max(0, done),
      path: this.path.map(({ kind, stage, name }, k) => {
        const way = this.fates.taken.get(k);
        return { kind, stage, name, ...(way && { way }) };
      }),
      ...(this.iron > 0 && { iron: this.iron }),
      master: this.end.finalBoss,
    };
  }

  /** What is called up at `stop`, by the seconds since the hero came. */
  private plans({ omen, rift, duel, kind }: Stop): Due[] {
    const { host } = this;
    if (omen) return [{ at: BEGINS.omen, run: () => host.omen(omen) }];
    if (rift) return [{ at: BEGINS.rift, run: () => host.rift(rift) }];
    if (duel) return [{ at: BEGINS.duel, run: () => host.duel(duel) }];
    if (kind !== "ploy" || this.ploys.length === 0) return [];
    return BEGINS.ploys.map((at) => ({ at, run: () => host.ploy(this.nextPloy()) }));
  }

  /** Every stratagem once before one is played again. */
  private nextPloy(): PloyId {
    if (this.bag.length === 0) this.bag = shuffled(this.ploys, this.rng);
    return this.bag.pop()!;
  }

  /** Where on its battlefield the hero comes to the stop (whom they meet stands where nothing grows). */
  spot(): { x: number; z: number } {
    if (this.fates.now) return { ...FATE.hero };
    const a = this.rng() * Math.PI * 2;
    const d = Math.sqrt(this.rng()) * MARCH.spread;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d };
  }
}
