import { DEN, DICE_BET_IDS, DICE_BETS, type Dice, type DiceBet } from "../../content/den";
import { DIE_FACES } from "../../content/denIcons";
import { pointsOf, throwDice } from "../../game/den/dice";
import { artImage } from "../art";
import { button, el } from "../dom";
import type { House, Play } from "./play";

/** What a bet looks like on its tile. */
const FACES: Readonly<Record<DiceBet, Dice>> = {
  small: [1, 2, 3],
  big: [4, 5, 6],
  pair: [4, 4, 2],
  run: [2, 3, 4],
  triple: [6, 6, 6],
};
const COUNT = 216;
const NUMBERS = [1, 2, 3, 4, 5, 6];
/** How often a bet comes in, in a hundred throws. */
const CHANCES = Object.fromEntries(
  DICE_BET_IDS.map((id) => {
    let n = 0;
    for (const a of NUMBERS)
      for (const b of NUMBERS) for (const c of NUMBERS) if (DICE_BETS[id].wins([a, b, c])) n++;
    return [id, (n / COUNT) * 100];
  }),
) as Record<DiceBet, number>;

/** 骰盅: say what will lie under the cup. */
export class DicePlay implements Play {
  readonly id = "dice";
  readonly root: HTMLElement;
  readonly verb = "開盅";
  readonly mid = null;
  readonly ready = true;
  private bet: DiceBet = "big";
  private dice: Dice | null = null;
  private readonly tiles = new Map<DiceBet, HTMLButtonElement>();
  private readonly note: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly house: House,
  ) {
    this.root = el(parent, "div", "den-play den-dice");
    const grid = el(this.root, "div", "den-bets");
    for (const id of DICE_BET_IDS) {
      const { name, pays } = DICE_BETS[id];
      const tile = button(grid, "den-bet", "", () => this.choose(id));
      tile.dataset.bet = id;
      const dice = el(tile, "span", "den-bet-dice");
      for (const face of FACES[id]) dice.append(artImage(DIE_FACES[face - 1], "den-die"));
      el(tile, "span", "den-bet-name", name);
      el(tile, "span", "den-bet-pays", `×${pays}`);
      this.tiles.set(id, tile);
    }
    this.note = el(this.root, "div", "den-note");
    this.choose(this.bet, true);
  }

  get pays(): number {
    return DICE_BETS[this.bet].pays;
  }

  get busy(): boolean {
    return this.dice !== null;
  }

  enter(): void {}

  leave(): void {
    if (this.dice) this.open(true);
  }

  begin(): void {
    const { view, prize, stake, sound } = this.house;
    this.dice = throwDice(Math.random);
    for (const tile of this.tiles.values()) tile.classList.remove("came");
    view.dice.bet(prize, DEN.stakes.indexOf(stake as (typeof DEN.stakes)[number]));
    view.dice.throw(this.dice, this.bet);
    view.deals("Cast1", 1.4);
    sound?.play("denShake");
  }

  push(): void {}

  update(): void {
    const { view, sound } = this.house;
    for (const news of view.dice.news.splice(0)) {
      if (news === "throw") sound?.play("diceRoll");
      else if (news === "hit") sound?.play("denHit");
      else if (news === "spin") {
        sound?.play("denSpin");
        this.house.say("……");
      } else if (news === "still") this.open();
    }
  }

  key(code: string, down: boolean): boolean {
    const by = code === "ArrowLeft" ? -1 : code === "ArrowRight" ? 1 : 0;
    if (!down || by === 0 || this.busy) return false;
    const at = DICE_BET_IDS.indexOf(this.bet);
    this.choose(DICE_BET_IDS[(at + by + DICE_BET_IDS.length) % DICE_BET_IDS.length]);
    return true;
  }

  private choose(id: DiceBet, quietly = false): void {
    if (this.busy) return;
    this.bet = id;
    for (const [other, tile] of this.tiles) tile.classList.toggle("on", other === id);
    this.note.textContent = `${DICE_BETS[id].text}・十次中 ${tenth(CHANCES[id])}`;
    if (quietly) return;
    this.house.sound?.play("uiMove");
    this.house.changed();
  }

  /** The dice lie still. (`quietly`: one has left the table meanwhile.) */
  private open(quietly = false): void {
    const { dice, house } = this;
    if (!dice) return;
    this.dice = null;
    const { view, prize, stake } = house;
    const { wins, pays } = DICE_BETS[this.bet];
    const won = wins(dice);
    const worth = won ? Math.round(stake * pays) : 0;
    for (const [id, tile] of this.tiles) tile.classList.toggle("came", DICE_BETS[id].wins(dice));
    if (!quietly) view.dice.settle(prize, won ? Math.min(54, Math.round(4 + pays * 3)) : 0);
    const points = pointsOf(dice);
    const called = DICE_BETS.triple.wins(dice) ? "豹子" : points <= 10 ? "小" : "大";
    house.done({
      worth,
      luck: { triples: won && this.bet === "triple" ? 1 : 0 },
      title: `${points} 點・${called}`,
      faces: dice.map((face) => artImage(DIE_FACES[face - 1], "den-die")),
    });
  }
}

/** 4.9 次, or 1 次 in so many tens for what hardly ever comes. */
const tenth = (chance: number) =>
  chance >= 10 ? `${(chance / 10).toFixed(1)} 次` : `不到 ${chance > 5 ? 1 : 0.3} 次`;
