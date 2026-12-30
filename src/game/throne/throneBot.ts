import { THRONE, type CardId, type EdictId } from "../../content/throne";
import { seededRng, type Rng } from "../../util/rng";
import type { MoveVector } from "../Input";
import type { Session } from "../Session";

/** idle: does nothing; hasty: plays whatever it can as soon as it can, anywhere; cunning: with a plan. */
export type Cunning = "idle" | "hasty" | "cunning";

/** What a cunning one likes to have, best first. */
const EDICT_TASTE: readonly EdictId[] = [
  "spring",
  "blades",
  "crowd",
  "vessel",
  "march",
  "blood",
  "famine",
  "close",
  "thrift",
  "hides",
  "burst",
  "quiver",
  "deep",
  "longNight",
];
/** Whom it sends first, once it has saved up. */
const HEAVY: readonly CardId[] = ["captain", "giant", "caster", "gate", "chain", "feint"];
const BANDS: readonly CardId[] = ["riders", "line", "mob", "adept", "archers"];
/** With so many of the horde so near him (m) he is busy. */
const BUSY = 9;
const ROUND = 7;

/** 換你當魔王: somebody to sit on the throne, for the balance sim, the tests and the page's own demonstration. */
export class ThronePlayer {
  /** Where it sends the master. */
  readonly stick: MoveVector = { x: 0, z: 0 };
  private readonly rng: Rng;
  private thinkAt = 0;
  private lastX = 0;
  private lastZ = 0;
  private lastAt = 0;
  /** The way the hero goes (a unit vector), and how fast (m/s). */
  private wayX = 0;
  private wayZ = 1;
  private pace = 0;

  constructor(
    private readonly kind: Cunning,
    seed: number,
  ) {
    this.rng = seededRng(seed);
  }

  /** Which of the improvements offered it takes. */
  decree({ offers }: Session): number {
    if (this.kind !== "cunning") return Math.floor(this.rng() * offers.length);
    const rank = (k: number) => {
      const offer = offers[k];
      return offer.kind === "edict" ? EDICT_TASTE.indexOf(offer.id) : 0;
    };
    return offers.map((_, k) => k).reduce((a, b) => (rank(b) < rank(a) ? b : a));
  }

  /** What it does before a step of the run. */
  act(session: Session): void {
    const { throne, hero, time } = session;
    if (this.kind === "idle" || throne.phase !== "night" || time < this.thinkAt) return;
    const { x, z } = hero.position;
    const d = Math.hypot(x - this.lastX, z - this.lastZ);
    if (d > 0.4) {
      this.wayX = (x - this.lastX) / d;
      this.wayZ = (z - this.lastZ) / d;
    }
    this.pace = time > this.lastAt ? d / (time - this.lastAt) : 0;
    this.lastX = x;
    this.lastZ = z;
    this.lastAt = time;
    this.thinkAt = time + (this.kind === "hasty" ? 0.8 : 0.45) + this.rng() * 0.4;
    if (this.kind === "hasty") this.hasty(session);
    else this.cunning(session);
  }

  private hasty({ throne, hero }: Session): void {
    const a = this.rng() * Math.PI * 2;
    const r = throne.near + 1 + this.rng() * 3.5;
    const x = hero.position.x + Math.cos(a) * r;
    const z = hero.position.z + Math.sin(a) * r;
    if (throne.summon(x, z)) return;
    const open = throne.hand.slots.map((_, k) => k).filter((k) => throne.barred(k) === null);
    if (open.length > 0) throne.play(open[Math.floor(this.rng() * open.length)], x, z);
  }

  /** The place so far ahead of the hero (m; negative: behind him), and so far to the side. */
  private beside({ hero }: Session, ahead: number, side = 0): [number, number] {
    const { x, z } = hero.position;
    return [x + this.wayX * ahead - this.wayZ * side, z + this.wayZ * ahead + this.wayX * side];
  }

  private cunning(session: Session): void {
    const { throne, hero, hazards } = session;
    const { swarm } = throne;
    let round = 0;
    swarm.forEachAliveInRadius(hero.position.x, hero.position.z, ROUND, (i) => {
      round += swarm.common(i) ? 1 : 5;
    });
    const share = hero.hp / hero.maxHp;
    const { near } = throne;
    /** So far ahead he will be when whoever is sent now is out of the ground. */
    const lead = Math.max(near, this.pace * (THRONE.warn + THRONE.leap));
    const has = (id: CardId) => throne.hand.slots.findIndex((c, k) => c === id && throne.barred(k) === null);
    const play = (id: CardId, at: readonly [number, number]) => {
      const k = has(id);
      return k >= 0 && throne.play(k, at[0], at[1]);
    };
    if (throne.watch >= 3 || share < 0.6) if (throne.summon(...this.beside(session, near + 1.5))) return;
    const busy = round >= BUSY;
    if (busy && (play("seal", [0, 0]) || play("drum", [0, 0]))) return;
    if ((busy || hazards.heroSlow < 0.5) && play("art", this.beside(session, lead))) return;
    if (play("snare", this.beside(session, near + 0.8))) return;
    // It saves up for something heavy, but never lets the vessel run over.
    for (const id of HEAVY) if (play(id, this.beside(session, lead + 1.5))) return;
    const waits = throne.hand.slots.some((id) => id !== null && HEAVY.includes(id));
    if (waits && !busy && throne.power < Math.min(throne.vessel, THRONE.vessel) - 1.5) return;
    if (play("mimic", this.beside(session, near + 2, 2))) return;
    for (const id of BANDS) {
      const at =
        id === "archers" || id === "adept"
          ? this.beside(session, lead + 5)
          : this.beside(session, lead + (id === "riders" ? 4 : 1.5));
      if (play(id, at)) return;
    }
    play("art", this.beside(session, lead));
  }
}
