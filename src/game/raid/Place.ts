import { SPOTS } from "../../content/campGround";
import { RAID, type PostId } from "../../content/raid";
import type { Guest } from "../Hazards";

/** A place somebody of the camp keeps, or the fire: it stands there, and is torn at. */
export class Place implements Guest {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  private readonly life: number;
  /** How much of it stands (0–1; 0: it is lost). */
  hp = 1;
  /** How near its next help is (0–1), and when it last came (shared clock). */
  ready = 0;
  helpedAt = -Infinity;
  /** When it was last struck, and lost. */
  struckAt = -Infinity;
  lostAt = -Infinity;
  /** The hero stands beside it. */
  beside = false;
  /** So many of them are round it, and which body in their way it is (−1: none). */
  round = 0;
  body = -1;

  constructor(
    /** null: the fire. */
    readonly id: PostId | null,
    /** Somebody lives there; else it is an empty place nobody asks about. */
    public there: boolean,
    /** What a blow of `amount` does to it. */
    private readonly struck: (place: Place, amount: number) => void,
  ) {
    const spot = id ? SPOTS[id] : { x: 0, z: 0, body: RAID.fire.body };
    this.x = spot.x;
    this.z = spot.z;
    this.radius = spot.body;
    this.life = id ? RAID.post.life : RAID.fire.life;
  }

  get stands(): boolean {
    return this.there && this.hp > 0;
  }

  reset(there: boolean): void {
    this.there = there;
    this.hp = there ? 1 : 0;
    this.ready = RAID.post.ready;
    this.helpedAt = this.struckAt = this.lostAt = -Infinity;
    this.beside = false;
    this.round = 0;
    this.body = -1;
  }

  hurt(amount: number): void {
    if (this.stands) this.struck(this, amount / this.life);
  }

  mend(share: number): void {
    if (this.stands) this.hp = Math.min(1, this.hp + share);
  }
}
