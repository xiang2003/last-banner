import { ARMY, SOLDIERS, type ClassId, type FactionId, type SoldierId } from "../../content/army";
import { GUARDS } from "../../content/schools";

export interface RosterEntry {
  /** Stable identity: the simulation keeps one soldier per uid. */
  readonly uid: number;
  readonly type: SoldierId;
  /** 1-based star level. */
  readonly star: number;
}

/** What taking a recruit card for a type would do. */
export interface RecruitPreview {
  /** No soldier of this type yet. */
  isNew: boolean;
  /** Star of the soldier the card ends up as (> 1 when it completes a merge). */
  star: number;
}

const MAX_STAR = ARMY.starMul.length;

/** A soldier 將星 can raise, and what becomes of it. */
export interface Promotion {
  type: SoldierId;
  /** Its star now. */
  from: number;
  /** The star it ends up at: one more, or two when that completes a merge. */
  star: number;
}

/**
 * Who is in the army: pure bookkeeping, no positions or HP. Recruiting a soldier when two of the
 * same type and star are already there merges the three into one of the next star, and merges
 * cascade (three ★2 make a ★3).
 */
export class Roster {
  /** 親衛: only a few, each of another kind; who is called again raises the one who is there by a star. */
  picked = false;
  private entries: RosterEntry[] = [];
  private nextUid = 1;

  get size(): number {
    return this.entries.length;
  }

  /** Whether somebody new could join. */
  get room(): boolean {
    return this.entries.length < (this.picked ? GUARDS.most : ARMY.maxSoldiers);
  }

  list(): readonly RosterEntry[] {
    return this.entries;
  }

  reset(): void {
    this.entries = [];
    this.nextUid = 1;
  }

  /** What recruiting `type` would produce, or null if there is no room for it. */
  preview(type: SoldierId): RecruitPreview | null {
    const own = this.entries.find((e) => e.type === type);
    if (this.picked) {
      if (own) return own.star < MAX_STAR ? { isNew: false, star: own.star + 1 } : null;
      return this.room ? { isNew: true, star: 1 } : null;
    }
    const isNew = !own;
    // Same cascade as recruit(), counting instead of removing.
    let star = 1;
    let removed = 0;
    while (star < MAX_STAR && this.count(type, star) >= ARMY.mergeCount - 1) {
      removed += ARMY.mergeCount - 1;
      star++;
    }
    const sizeAfter = this.entries.length - removed + 1;
    if (sizeAfter > ARMY.maxSoldiers) return null;
    return { isNew, star };
  }

  /** Add one soldier of `type`, merging as far as it goes. Returns the resulting entry, or null if full. */
  recruit(type: SoldierId): RosterEntry | null {
    return this.preview(type) ? this.enlist(type, 1) : null;
  }

  /** Take in one who has their stars already (殘旗遺志). Returns null when the army is full. */
  welcome(type: SoldierId, star: number): RosterEntry | null {
    return this.room || (this.picked && this.preview(type)) ? this.enlist(type, star) : null;
  }

  /** Every kind of soldier that could still gain a star, the highest first (then as they joined). */
  promotions(): Promotion[] {
    const out: Promotion[] = [];
    for (const { type, star: from } of this.entries) {
      if (from >= MAX_STAR || out.some((p) => p.type === type && p.from === from)) continue;
      // One of three already at the next star: the merge takes it one further.
      let star = from + 1;
      while (star < MAX_STAR && this.count(type, star) >= ARMY.mergeCount - 1) star++;
      out.push({ type, from, star });
    }
    return out.toSorted((a, b) => b.from - a.from);
  }

  /** Raise one soldier of `type` at star `from` by one star, merging if that makes three. */
  promote(type: SoldierId, from: number): RosterEntry | null {
    if (from >= MAX_STAR || this.count(type, from) === 0) return null;
    this.removeSome(type, from, 1);
    return this.enlist(type, from + 1);
  }

  /** Add a soldier at `star`, merging as far as it goes. */
  private enlist(type: SoldierId, star: number): RosterEntry {
    const own = this.picked && this.entries.find((e) => e.type === type);
    if (own) {
      star = Math.min(MAX_STAR, Math.max(own.star, star) + 1);
      this.remove(own.uid);
    }
    while (star < MAX_STAR && this.count(type, star) >= ARMY.mergeCount - 1) {
      this.removeSome(type, star, ARMY.mergeCount - 1);
      star++;
    }
    const entry: RosterEntry = { uid: this.nextUid++, type, star };
    this.entries.push(entry);
    return entry;
  }

  /** 沙盤推演: who is there is decided at the table. */
  assign(entries: readonly RosterEntry[]): void {
    this.entries = entries.map(({ uid, type, star }) => ({ uid, type, star }));
  }

  /** Drop a soldier for good (a banner nobody picked up). */
  remove(uid: number): void {
    this.entries = this.entries.filter((e) => e.uid !== uid);
  }

  /** How many heads each of them counts for in a synergy. */
  get heads(): number {
    return this.picked ? GUARDS.heads : 1;
  }

  /** Soldiers of a faction (for synergies). */
  factionCount(faction: FactionId): number {
    let n = 0;
    for (const e of this.entries) if (SOLDIERS[e.type].faction === faction) n += this.heads;
    return n;
  }

  /** Soldiers of a class (for synergies). */
  classCount(id: ClassId): number {
    let n = 0;
    for (const e of this.entries) if (SOLDIERS[e.type].class === id) n += this.heads;
    return n;
  }

  private count(type: SoldierId, star: number): number {
    let n = 0;
    for (const e of this.entries) if (e.type === type && e.star === star) n++;
    return n;
  }

  private removeSome(type: SoldierId, star: number, n: number): void {
    // Merge the oldest soldiers first; the survivors keep their place in the formation.
    let left = n;
    this.entries = this.entries.filter((e) => {
      if (left > 0 && e.type === type && e.star === star) {
        left--;
        return false;
      }
      return true;
    });
  }
}
