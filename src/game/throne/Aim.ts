import { CARDS, type RoleId } from "../../content/throne";
import type { Throne } from "./Throne";

/** What the player holds out over the field: the card in that place of the hand, or the master himself. */
export type Held = number | "master";

/**
 * 換你當魔王: from the hand to the ground. One takes up a card, points somewhere, and lets go. This knows what
 * is held and where it points; who points (mouse, finger, keys, gamepad) is ui/throne's business.
 */
export class Aim {
  held: Held | null = null;
  /** Where on the ground it points, and whether it points anywhere. */
  x = 0;
  z = 0;
  on = false;
  /** Counts the times something could not be played, for whoever shows it. */
  refused = 0;

  constructor(private readonly throne: Throne) {}

  /** The card or the master can be put down just now. */
  get ready(): boolean {
    const { held, throne } = this;
    if (held === null) return false;
    return held === "master" ? throne.ready : throne.barred(held) === null;
  }

  /** Needs no place: it is played by letting go of it anywhere. */
  get everywhere(): boolean {
    const id = typeof this.held === "number" ? this.throne.hand.slots[this.held] : null;
    return id !== null && id !== undefined && CARDS[id].everywhere === true;
  }

  /** The band that is held, if it is one. */
  get role(): RoleId | null {
    const id = typeof this.held === "number" ? this.throne.hand.slots[this.held] : null;
    return id && CARDS[id].band ? (id as RoleId) : null;
  }

  /**
   * One card (or the master) is pressed: it is taken up in the place of whatever was held. Pressed again it
   * is laid down, or played if it needs no place. Returns whether something was played by it.
   */
  press(what: Held): boolean {
    if (this.held === what) {
      if (this.everywhere) return this.play();
      this.drop();
      return false;
    }
    if (typeof what === "number" && !this.throne.hand.slots[what]) return false;
    if (what === "master" && (this.throne.called || this.throne.phase !== "night")) return false;
    this.held = what;
    return false;
  }

  /** It points at (x, z) on the ground. */
  point(x: number, z: number): void {
    this.x = x;
    this.z = z;
    this.on = true;
  }

  /** Nothing is held any more. */
  drop(): void {
    this.held = null;
    this.on = false;
  }

  /** Put down what is held where it points. Whether it was; if not, it stays in the hand. */
  play(): boolean {
    const { held, throne, x, z } = this;
    if (held === null) return false;
    const done = held === "master" ? throne.summon(x, z) : throne.play(held, x, z);
    if (done) this.drop();
    else this.refused++;
    return done;
  }

  /** Once a frame: a card that has gone from under the fingers, or a night that is over, is not held any more. */
  update(): void {
    const { held, throne } = this;
    if (held === null) return;
    const gone = held === "master" ? throne.called : !throne.hand.slots[held];
    if (gone || throne.phase !== "night") this.drop();
  }
}
