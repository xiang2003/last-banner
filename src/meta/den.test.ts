import { afterEach, describe, expect, it, vi } from "vitest";
import { ACHIEVEMENT_IDS } from "../content/achievements";
import { DOLL_IDS, TIERS } from "../content/claw";
import { DEN, DEN_TOP, DICE_BETS } from "../content/den";
import { seededRng } from "../util/rng";
import { bookWin, newDen, readDen, unpack } from "./den";
import { Progress } from "./Progress";

const NONE = new Set<never>();

/** A camp with so much 戰功 in which the masked man has put up his tent. */
function camp(merit = 1000): Progress {
  const progress = new Progress(undefined);
  progress.data.merit = merit;
  progress.data.cleared = ["graveyard"];
  // (Whatever that win brought has been paid already.)
  progress.data.achievements = ACHIEVEMENT_IDS.filter((id) => !id.startsWith("den"));
  return progress;
}

describe("the den's book", () => {
  it.each([undefined, null, 7, "x", [], { level: -3, chest: "much", stake: 7, prize: "souls", played: 4 }])(
    "is read from any save (%o)",
    (raw) => {
      expect(readDen(raw)).toEqual(newDen());
    },
  );

  it("comes back as it was written", () => {
    const book = newDen();
    book.level = 2;
    book.played.dice = 3;
    book.stake = 500;
    book.prize = "gear";
    book.treated = "2027-01-01";
    bookWin(book, "iron", 100, 450, { triples: 1 });
    expect(readDen(JSON.parse(JSON.stringify(book)))).toEqual(book);
    expect(readDen({ level: 99 }).level).toBe(DEN_TOP);
    expect(readDen({ played: { dice: 2, poker: 9 } }).played).toEqual({ dice: 2 });
  });

  it("pays a win in what was asked for, and loses nothing on the way", () => {
    const book = newDen();
    expect(bookWin(book, "merit", 50, 100)).toEqual({ merit: 100, iron: 0, core: 0, chest: 0 });
    expect(bookWin(book, "gear", 50, 115)).toEqual({ merit: 0, iron: 0, core: 0, chest: 115 });
    expect(book.chest).toBe(115);
    let iron = 0;
    for (let k = 0; k < 10; k++) iron += bookWin(book, "iron", 50, 115).iron;
    expect(iron * DEN.iron + book.change).toBe(1150);
    expect(bookWin(book, "iron", 1000, 34_000)).toMatchObject({ core: 17 });
  });

  it("counts a round as won only when more came out than went in", () => {
    const book = newDen();
    bookWin(book, "merit", 100, 60);
    expect([book.wins, book.best, book.won]).toEqual([0, 0, 60]);
    bookWin(book, "merit", 100, 230, { gates: 2 });
    expect([book.wins, book.best, book.won, book.gates]).toEqual([1, 230, 290, 2]);
  });

  it("gives a piece out of the chest, and leaves the rest in it", () => {
    const book = newDen();
    book.chest = DEN.chest[0] - 1;
    expect(unpack(book, seededRng(1), NONE)).toBeNull();
    book.chest = DEN.chest[2] + 333;
    const piece = unpack(book, seededRng(1), NONE)!;
    expect(piece.quality).toBe(2);
    expect(piece.affixes!.length).toBeGreaterThan(0);
    expect(book.chest).toBe(333);
  });
});

describe("賭坊 in the camp", () => {
  afterEach(() => vi.useRealTimers());

  it("opens with the first battlefield won, and grows for 戰功", () => {
    expect(new Progress(undefined).denOpen).toBe(false);
    const progress = camp(DEN.levels[0]);
    expect(progress.denOpen).toBe(true);
    expect(progress.raiseDen()).toBe(true);
    expect([progress.data.den.level, progress.data.merit]).toEqual([2, 0]);
    expect(progress.raiseDen()).toBe(false);
    for (const cost of DEN.levels.slice(1)) {
      progress.data.merit = cost;
      expect(progress.raiseDen()).toBe(true);
    }
    expect(progress.data.den.level).toBe(DEN_TOP);
    expect(progress.denCost).toBeNull();
  });

  it("puts every doll on the shelf once, and pays for the first of a kind", () => {
    const progress = camp(0);
    const [plain, gold] = [DOLL_IDS[0], DOLL_IDS[DOLL_IDS.length - 1]];
    expect(progress.keepDoll(gold)).toBe(TIERS[3].fresh);
    expect(progress.keepDoll(plain)).toBe(TIERS[0].fresh);
    expect(progress.keepDoll(gold)).toBe(0);
    expect(progress.data.merit).toBe(TIERS[3].fresh + TIERS[0].fresh);
    // (In the order they stand in, and nobody who does not exist.)
    expect(readDen({ dolls: [gold, "enemy:nobody", plain, gold] }).dolls).toEqual([plain, gold]);
    expect(progress.data.den.dolls).toEqual([plain, gold]);
  });

  it("takes the stake at once, and none it cannot have", () => {
    const progress = camp(700);
    expect(progress.stakeDen("dice", 1000, "merit")).toBe(false);
    expect(progress.stakeDen("dice", 500, "iron")).toBe(true);
    expect(progress.data.merit).toBe(200);
    expect(progress.data.den).toMatchObject({ stake: 500, prize: "iron", staked: 500, played: { dice: 1 } });
  });

  it("gives the first small round of the day away", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 12) });
    const progress = camp(0);
    expect(progress.denTreats(200)).toBe(false);
    expect(progress.stakeDen("dice", 100, "merit")).toBe(true);
    expect(progress.data.merit).toBe(0);
    expect(progress.stakeDen("dice", 50, "merit")).toBe(false);
    vi.setSystemTime(new Date(2027, 0, 2, 0, 5));
    expect(progress.denTreats(50)).toBe(true);
  });

  it("pays into the wallet, the smithy or the chest, and opens it", () => {
    const progress = camp(0);
    expect(progress.payDen("merit", 50, 100).merit).toBe(100);
    expect(progress.data.merit).toBe(100);
    const { iron, core } = progress.payDen("iron", 500, 4000);
    expect(progress.data.forge).toMatchObject({ iron, core });
    expect(core).toBe(2);
    expect(progress.openDenChest()).toBeNull();
    progress.payDen("gear", 500, DEN.chest[3]);
    const got = progress.openDenChest(seededRng(3))!;
    expect([got.piece.quality, got.kept]).toEqual([3, true]);
    expect(progress.data.forge.pieces).toHaveLength(1);
    expect(progress.data.den.chest).toBe(0);
  });

  it("tells of a feat at once, and pays for it once", () => {
    const progress = camp(0);
    const { feats } = progress.payDen("iron", 100, 100 * DICE_BETS.triple.pays, { triples: 1 });
    expect(feats.map(({ id }) => id)).toContain("denTriple");
    expect(progress.data.merit).toBe(feats.reduce((sum, { merit }) => sum + merit, 0));
    expect(progress.payDen("iron", 100, 0).feats).toEqual([]);
  });
});
