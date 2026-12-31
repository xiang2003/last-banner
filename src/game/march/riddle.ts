import type { Rng } from "../../util/rng";

/** What one of three statues says of the chest: that it is (or is not) behind the one named. */
interface Says {
  of: number;
  is: boolean;
}

export interface Riddle {
  /** What each says, from the left. */
  words: readonly [string, string, string];
  /** Behind which it is. */
  answer: number;
}

const PLACES = ["左邊", "中間", "右邊"] as const;

const sentence = ({ of, is }: Says, self: number): string =>
  `「${is ? "" : "不"}在${of === self ? "我" : PLACES[of]}身後。」`;

const holds = ({ of, is }: Says, chest: number): boolean => (of === chest) === is;

/** Everything one of them can say. */
const SAYINGS: readonly Says[] = [0, 1, 2].flatMap((of) => [true, false].map((is) => ({ of, is })));

/** Where the chest can be if exactly one of them tells the truth. */
const places = (said: readonly Says[]): number[] =>
  [0, 1, 2].filter((chest) => said.filter((s) => holds(s, chest)).length === 1);

/** Every three sayings that leave one place only, no two of them the same. */
const RIDDLES: readonly { said: readonly [Says, Says, Says]; answer: number }[] = SAYINGS.flatMap((a) =>
  SAYINGS.flatMap((b) =>
    SAYINGS.flatMap((c) => {
      const said = [a, b, c] as const;
      const [answer, other] = places(said);
      return answer === undefined || other !== undefined || new Set(said).size < 3 ? [] : [{ said, answer }];
    }),
  ),
);

/** 三尊石像: only one of them tells the truth, and that is enough to know. */
export function drawRiddle(rng: Rng): Riddle {
  const { said, answer } = RIDDLES[Math.floor(rng() * RIDDLES.length)];
  return {
    words: [sentence(said[0], 0), sentence(said[1], 1), sentence(said[2], 2)],
    answer,
  };
}
