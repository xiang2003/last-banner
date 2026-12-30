import { CARD_IDS, CARDS, STRATAGEMS, STRATAGEMS_A_NIGHT, THRONE, type CardId } from "../../content/throne";
import { defaultRng, shuffled, type Rng } from "../../util/rng";

const PLOYS: ReadonlySet<CardId> = new Set(STRATAGEMS);
/** A card of which so many are in the hand already waits for its turn. */
const TWINS = 2;

/**
 * 換你當魔王: the cards of a night. Whatever is played makes room for the next one of the deck; what has been
 * played is shuffled in again once the deck is through. New cards come with the watches.
 */
export class Hand {
  /** What lies in the hand, place by place (null: the next card is on its way). */
  readonly slots: (CardId | null)[] = [];
  /** Seconds until an empty place is filled. */
  private readonly waits: number[] = [];
  private deck: CardId[] = [];
  private spent: CardId[] = [];
  private rng: Rng = defaultRng;
  /** The stratagems of this night. */
  private ploys: ReadonlySet<CardId> = new Set();

  /** A new night. */
  reset(rng: Rng): void {
    this.rng = rng;
    this.deck = [];
    this.spent = [];
    this.ploys = new Set(shuffled(STRATAGEMS, rng).slice(0, STRATAGEMS_A_NIGHT));
    this.slots.length = this.waits.length = 0;
    this.open(0);
    for (let k = 0; k < THRONE.hand; k++) {
      this.waits.push(0);
      this.slots.push(null);
      this.slots[k] = this.draw();
    }
  }

  /** Watch `n` begins: its cards are shuffled in, and one of them is the next to be drawn. */
  open(n: number): void {
    const fresh = CARD_IDS.filter((id) => CARDS[id].from === n && this.knows(id));
    if (fresh.length === 0) return;
    const [first, ...rest] = shuffled(
      fresh.flatMap((id) => Array.from({ length: CARDS[id].copies }, () => id)),
      this.rng,
    );
    this.deck = [first, ...shuffled([...rest, ...this.deck], this.rng)];
  }

  update(dt: number): void {
    for (let k = 0; k < this.slots.length; k++) {
      if (this.slots[k] !== null) continue;
      this.waits[k] -= dt;
      if (this.waits[k] <= 0) this.slots[k] = this.draw();
    }
  }

  /** The card in `slot` has been played. */
  spend(slot: number): void {
    const id = this.slots[slot];
    if (id === null || id === undefined) return;
    if (!CARDS[id].once) this.spent.push(id);
    this.slots[slot] = null;
    this.waits[slot] = THRONE.redraw;
  }

  /** How far the next card for an empty `slot` is on its way (0–1; 1: it lies there). */
  arrives(slot: number): number {
    return this.slots[slot] === null ? 1 - Math.max(0, this.waits[slot]) / THRONE.redraw : 1;
  }

  /** All there are, wherever they lie. */
  get size(): number {
    return this.deck.length + this.spent.length + this.slots.filter((id) => id !== null).length;
  }

  /** Whether `id` is among the cards of this night (some of the stratagems are not). */
  knows(id: CardId): boolean {
    return !PLOYS.has(id) || this.ploys.has(id);
  }

  /** The next of the deck, but no third one of a kind as long as there is another. */
  private draw(): CardId | null {
    const held = (id: CardId) => this.slots.filter((other) => other === id).length;
    const next = () => this.deck.findIndex((id) => held(id) < TWINS);
    let at = next();
    if (at < 0) {
      this.deck.push(...shuffled(this.spent, this.rng));
      this.spent = [];
      at = Math.max(0, next());
    }
    return this.deck.splice(at, 1)[0] ?? null;
  }
}
