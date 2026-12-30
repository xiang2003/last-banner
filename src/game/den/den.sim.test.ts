import { expect, it } from "vitest";
import { PACHINKO } from "../../content/pachinko";
import { RACERS } from "../../content/racers";
import { seededRng } from "../../util/rng";
import { playOut } from "./pachinko";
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

it("群魔賽跑 pays back a little less than it takes from whoever throws the bone well", () => {
  const rng = seededRng(21);
  const seed = () => Math.floor(rng() * 2 ** 31);
  const all = RACERS.map(({ id }) => id);
  let plain = 0;
  let helped = 0;
  let bets = 0;
  for (let n = 0; n < 420; n++) {
    const field = lineUp(all, rng);
    const { odds } = new Bookmaker(field, rng).work();
    for (let mine = 0; mine < field.length; mine++, bets++) {
      if (runOut(field, seed(), null) === mine) plain += odds[mine];
      if (runOut(field, seed(), mine) === mine) helped += odds[mine];
    }
  }
  console.info(
    `without the bone ${share(plain, bets).toFixed(3)}, with it ${share(helped, bets).toFixed(3)}`,
  );
  expect(share(plain, bets)).toBeGreaterThan(0.72);
  expect(share(helped, bets)).toBeLessThan(1.06);
}, 90_000);
