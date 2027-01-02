import { SOLDIERS, synergyDef, type SoldierDef, type SoldierId, type SynergyId } from "../../content/army";
import { SAND, type TacticId } from "../../content/sand";
import type { Rng } from "../../util/rng";
import type { Session } from "../Session";
import type { Board, Piece } from "./Board";

/**
 * How good a player sits at the table. hasty: buys whoever is there, and never moves, sells or looks again.
 * plain: goes for three of a kind and for bonds, has the tent grow in time, and sets everybody up.
 */
export type SandKind = "hasty" | "plain";

/** How big the tent should be before each formation. */
const TENT = [1, 2, 3, 3, 4, 5, 6, 6, 7, 8];
/** What it likes best of the stratagems. */
const TASTE: readonly TacticId[] = [
  "granary",
  "brace",
  "drill",
  "tent",
  "salve",
  "mixed",
  "horn",
  "rise",
  "escort",
  "veterans",
  "lone",
  "bounty",
  "scouts",
];

const bondsOf = (type: SoldierId): SynergyId[] => [SOLDIERS[type].faction, SOLDIERS[type].class];

/** What a lot of soldiers is worth: their stars, and every step of a bond they make together. */
function strength(types: readonly { type: SoldierId; star: number }[], emblem: SynergyId): number {
  const heads = new Map<SynergyId, number>([[emblem, 1]]);
  let sum = 0;
  let front = 0;
  for (const { type, star } of types) {
    sum += [0, 10, 24, 60][star];
    for (const id of bondsOf(type)) heads.set(id, (heads.get(id) ?? 0) + 1);
    if ((SOLDIERS[type] as SoldierDef).role === "melee") front++;
  }
  for (const [id, n] of heads)
    for (const { count } of synergyDef(id).tiers) if (n >= count) sum += count * 2.2;
  // (Somebody has to hold the line, and somebody to strike from behind it.)
  const share = front / Math.max(1, types.length);
  return sum - Math.abs(share - 0.55) * 12;
}

/** Plays 沙盤推演: for the balance, for the tests, and for whoever lets it play in the browser. */
export class SandBot {
  constructor(
    private readonly rng: Rng,
    readonly kind: SandKind = "plain",
  ) {}

  /** Whatever is open just now: one card, or everything to be done at the table. */
  play(session: Session): void {
    if (session.state !== "levelup") return;
    if (session.draft !== "plan") session.choose(this.pick(session));
    else if (this.kind === "hasty") this.hurry(session);
    else this.plan(session);
  }

  private pick({ offers }: Session): number {
    if (this.kind === "hasty") return Math.floor(this.rng() * offers.length);
    const rank = offers.map((o) =>
      o.kind === "tactic" ? TASTE.indexOf(o.id) : o.kind === "weapon" ? 6.5 : this.rng(),
    );
    return rank.reduce((best, r, k) => (r < rank[best] ? k : best), 0);
  }

  private hurry({ sand }: Session): void {
    const { board } = sand;
    for (const again of [true, false]) {
      for (let k = 0; k < board.shop.length; k++) if (board.room) sand.act("buy", k);
      if (again && !board.room) sand.act("grow");
    }
    sand.act("begin");
  }

  private plan(session: Session): void {
    const { sand } = session;
    const { board } = sand;
    const emblem = session.army.heroEmblem;
    const wanted = TENT[sand.wave - 1];
    // (A weapon may change its shape as the tent grows: that card comes first.)
    for (let round = 0; round < 60 && session.draft === "plan"; round++) {
      const best = this.bargain(board, emblem);
      if (best >= 0) {
        if (!board.room && board.waiting.length >= SAND.bench) this.sellLeast(session, emblem);
        if (sand.act("buy", best)) continue;
      }
      const { growth, gold } = board;
      if (!board.room && growth !== null && gold >= growth && board.level < wanted) {
        sand.act("grow");
        continue;
      }
      // What is left over goes into other faces, as long as the next step of the tent is not in reach.
      const saves = growth !== null && board.level <= wanted && gold + SAND.pay + 2 >= growth ? 2 : 0;
      if (gold - saves >= board.look + SAND.price && sand.act("again")) continue;
      if (!board.room && growth !== null && gold >= growth && sand.act("grow")) continue;
      break;
    }
    if (session.draft !== "plan") return;
    this.field(session, emblem);
    sand.act("begin");
  }

  /** The best of those at the market (-1: nobody worth it). */
  private bargain(board: Board, emblem: SynergyId): number {
    let best = -1;
    let most = board.room ? -Infinity : 6;
    const own = board.pieces;
    board.shop.forEach((id, k) => {
      const star = id ? board.preview(k) : 0;
      if (!id || star === 0) return;
      const twins = own.filter((p) => p.type === id && p.star === 1).length;
      const gain =
        strength([...board.fielded, { type: id, star: 1 }], emblem) - strength(board.fielded, emblem);
      const worth = (star > 1 ? 40 * star : 0) + twins * 9 + gain * (board.room ? 1 : 0.35);
      if (worth > most) {
        most = worth;
        best = k;
      }
    });
    return best;
  }

  /** The best lot of those there are is put on the table, and set up against what comes. */
  private field({ sand }: Session, emblem: SynergyId): void {
    const { board } = sand;
    for (let round = 0; round < 12; round++) {
      let swap: [Piece, Piece] | null = null;
      let most = 1;
      const now = strength(board.fielded, emblem);
      for (const out of board.fielded)
        for (const into of board.waiting) {
          const then = board.fielded.map((p) => (p === out ? into : p));
          const gain = strength(then, emblem) - now;
          if (gain > most) [most, swap] = [gain, [out, into]];
        }
      if (!swap) break;
      sand.act("move", swap[1].uid, swap[0].at);
    }
    sand.act("arrange");
  }

  /** The one who waits and is of the least use goes. */
  private sellLeast({ sand }: Session, emblem: SynergyId): void {
    const { board } = sand;
    const use = (p: Piece) =>
      p.star * 30 +
      board.pieces.filter((q) => q.type === p.type).length * 12 +
      strength([...board.fielded, p], emblem);
    const least = board.waiting.toSorted((a, b) => use(a) - use(b))[0];
    if (least) sand.act("sell", least.uid);
  }
}
