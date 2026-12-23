import { ARMY, SOLDIERS, type ClassId, type FactionId, type SoldierId } from "../../content/army";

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
  private entries: RosterEntry[] = [];
  private nextUid = 1;

  get size(): number {
    return this.entries.length;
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
    const isNew = !this.entries.some((e) => e.type === type);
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
    return this.entries.length < ARMY.maxSoldiers ? this.enlist(type, star) : null;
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
    while (star < MAX_STAR && this.count(type, star) >= ARMY.mergeCount - 1) {
      this.removeSome(type, star, ARMY.mergeCount - 1);
      star++;
    }
    const entry: RosterEntry = { uid: this.nextUid++, type, star };
    this.entries.push(entry);
    return entry;
  }

  /** Drop a soldier for good (a banner nobody picked up). */
  remove(uid: number): void {
    this.entries = this.entries.filter((e) => e.uid !== uid);
  }

  /** Soldiers of a faction (for synergies). */
  factionCount(faction: FactionId): number {
    let n = 0;
    for (const e of this.entries) if (SOLDIERS[e.type].faction === faction) n++;
    return n;
  }

  /** Soldiers of a class (for synergies). */
  classCount(id: ClassId): number {
    let n = 0;
    for (const e of this.entries) if (SOLDIERS[e.type].class === id) n++;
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
