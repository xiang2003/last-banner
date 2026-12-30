import { expect, it } from "vitest";
import { PACHINKO } from "../../content/pachinko";
import { RACERS } from "../../content/racers";
import { DOLL_IDS } from "../../content/claw";
import { TOKENS } from "../../content/pusher";
import { seededRng } from "../../util/rng";
import { Claw, stockOf } from "./claw";
import { keen, plain, playClaw, type Eye } from "./clawBot";
import { playOut } from "./pachinko";
import { Pusher } from "./pusher";
import { Bookmaker, lineUp, runOut } from "./race";

// What the tables pay back in the long run (npm run sim -- den).
const share = (won: number, of: number) => won / of;

it.each([0.1, 0.35, 0.6, 0.85])(
  "小鋼珠 with the handle at %s pays back less than it takes, and not much less",
  (power) => {
    const rounds = 420;
    let won = 0;
    for (let seed = 1; seed <= rounds; seed++) won += playOut(seed * 31 + power * 1000, power).won;
    const back = share(won, rounds * PACHINKO.balls);
    console.info(`handle ${power}: ${back.toFixed(3)}`);
    expect(back).toBeGreaterThan(0.74);
    expect(back).toBeLessThan(1.04);
  },
  60_000,
);

const HANDS: readonly (readonly [string, Eye, number])[] = [
  ["whoever goes for the best with a steady hand", plain, 0.05],
  ["whoever goes for the best without one", plain, 0.12],
  ["somebody who sees more than one can", keen, 0.03],
];

it.each(HANDS)(
  "夾娃娃機 pays back less than it takes from %s",
  (who, eye, sigma) => {
    const [cases, tries] = [8, 22];
    let [paid, won] = [0, 0];
    const [aimed, got] = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    for (let seed = 1; seed <= cases; seed++) {
      const tally = playClaw(new Claw(seed * 77, stockOf(seed, DOLL_IDS)), seed * 13, sigma, tries, eye);
      paid += tally.paid;
      won += tally.won;
      tally.aimed.forEach((n, k) => (aimed[k] += n));
      tally.got.forEach((n, k) => (got[k] += n));
    }
    const back = share(paid, cases * tries);
    console.info(`${who}: ${back.toFixed(3)}, ${won} dolls, got ${got.join("/")} aimed ${aimed.join("/")}`);
    expect(back).toBeGreaterThan(0.55);
    expect(back).toBeLessThan(1.15);
  },
  120_000,
);

/** Where one keeps the spout of 推金山, from the clock and what lies there. */
const SPOUTS: readonly (readonly [string, (game: Pusher, t: number) => number])[] = [
  ["the middle", () => 0],
  ["wherever", (_, t) => Math.sin(t * 0.9) * 1.4],
  ["one side", () => 1.5],
  [
    "behind whatever is worth most",
    ({ pieces }) =>
      pieces
        .filter(({ id, z, out }) => id !== "coin" && !out && z > 0)
        .toSorted((a, b) => TOKENS[b.id].pays * (b.z + 1) - TOKENS[a.id].pays * (a.z + 1))[0]?.x ?? 0,
  ],
];

it.each(SPOUTS)(
  "推金山 pays back less than it takes from whoever pours over %s",
  (where, aim) => {
    const [tables, rounds] = [9, 14];
    let [paid, first, coins, house] = [0, 0, 0, 0];
    for (let seed = 1; seed <= tables; seed++) {
      const game = new Pusher(seed * 91, DOLL_IDS);
      for (let k = 0; k < rounds; k++) {
        game.start();
        for (let t = 0; game.busy; t += 1 / 60) {
          game.steer((aim(game, t) - game.spout) * 5);
          game.update(1 / 60);
          for (const news of game.news.splice(0))
            if (news.kind === "fell" && news.piece.id === "coin") {
              coins += news.mine ? 1 : 0;
              house += news.mine ? 0 : 1;
            }
        }
        paid += game.worth;
        if (k < 4) first += game.worth;
      }
    }
    const back = share(paid, tables * rounds);
    console.info(
      `${where}: ${back.toFixed(3)}, the first rounds ${share(first, tables * 4).toFixed(3)}, coins ${share(coins, tables * rounds).toFixed(1)}, the house's ${share(house, tables * rounds).toFixed(1)}`,
    );
    expect(back).toBeGreaterThan(0.35);
    expect(back).toBeLessThan(1.08);
  },
  90_000,
);

it("群魔賽跑 pays back a little less than it takes from whoever throws the bone well", () => {
  const rng = seededRng(21);
  const seed = () => Math.floor(rng() * 2 ** 31);
  const all = RACERS.map(({ id }) => id);
  let alone = 0;
  let helped = 0;
  let bets = 0;
  for (let n = 0; n < 420; n++) {
    const field = lineUp(all, rng);
    const { odds } = new Bookmaker(field, rng).work();
    for (let mine = 0; mine < field.length; mine++, bets++) {
      if (runOut(field, seed(), null) === mine) alone += odds[mine];
      if (runOut(field, seed(), mine) === mine) helped += odds[mine];
    }
  }
  console.info(
    `without the bone ${share(alone, bets).toFixed(3)}, with it ${share(helped, bets).toFixed(3)}`,
  );
  expect(share(alone, bets)).toBeGreaterThan(0.72);
  expect(share(helped, bets)).toBeLessThan(1.06);
}, 90_000);
