import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { BOON } from "../../content/secrets";
import { makeSwarm } from "../../test-support/fixtures";
import { CueLog } from "../cues";
import { ForestFriend } from "./ForestFriend";

const DT = 1 / 60;
const DEF = BOON.forestFriend;

function clearing(
  crowd: readonly (readonly [number, number])[],
  kind: keyof typeof ENEMY_INDEX = "skeleton",
) {
  const { swarm, time } = makeSwarm();
  const cues = new CueLog();
  const friend = new ForestFriend();
  friend.use(DEF);
  const ids = crowd.map(([x, z]) => swarm.spawnAt(x, z, 1e6, ENEMY_INDEX[kind]));
  swarm.update(DT, 40, 0, 0.5, 0.25);
  const pass = (seconds: number, seen: () => void = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      friend.update(DT, 0, 0, 100, swarm, cues);
      seen();
    }
  };
  return { swarm, friend, cues, ids, pass };
}

const LINE = [-4, -2, 0, 2, 4].map((x) => [x, 4.2] as const);

describe("森林之友", () => {
  it("runs through the thickest of them, meets each once, and comes again after a while", () => {
    const { swarm, cues, ids, pass } = clearing(LINE);
    pass(4);
    expect(cues.count("stagRun")).toBe(1);
    const struck = ids.filter((i) => swarm.hp[i] < 1e6);
    expect(struck.length).toBeGreaterThanOrEqual(2);
    for (const i of struck) expect(1e6 - swarm.hp[i]).toBeCloseTo(100 * DEF.strike, -1);
    pass(DEF.every - 5);
    expect(cues.count("stagRun")).toBe(1);
    pass(3);
    expect(cues.count("stagRun")).toBe(2);
  });

  it("never runs over the hero, and goes its whole way", () => {
    const { friend, pass } = clearing(LINE);
    let nearest = Infinity;
    let far = 0;
    pass(4, () => {
      if (!friend.running) return;
      nearest = Math.min(nearest, Math.hypot(friend.x, friend.z));
      far = DEF.length - friend.left;
    });
    expect(nearest).toBeGreaterThan(1.8);
    expect(far).toBeGreaterThan(DEF.length - 1);
    expect(friend.running).toBe(false);
  });

  it("waits while there is nobody to run through", () => {
    const { cues, pass } = clearing([]);
    pass(10);
    expect(cues.count("stagRun")).toBe(0);
  });

  it("strikes a giant without tossing it", () => {
    const { swarm, ids, pass } = clearing(LINE, "armoredGiant");
    pass(4);
    const struck = ids.filter((i) => swarm.hp[i] < 1e6);
    expect(struck.length).toBeGreaterThan(0);
    expect(struck.some((i) => swarm.isRooted(i))).toBe(false);
  });
});
