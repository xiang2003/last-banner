import { describe, expect, it } from "vitest";
import { find } from "../../../test-support/landRun";
import { makeRun, wait, type Run } from "../../../test-support/towerRun";
import { ENEMIES, ENEMY_IDS, type EnemyDef, type EnemyId } from "../../enemies";
import { STAGES, type StageId, type Wave } from "../../stages";
import { FOREST_CROWD, FOREST_WAVES } from "./crowd";
import { STAG, TREELING } from "./ways";

const CROWD = Object.keys(FOREST_CROWD) as (keyof typeof FOREST_CROWD)[];

/** What one arrival of `wave` is worth in HP, next to a common enemy of the first battlefield. */
function toughness(land: StageId, { weights }: Wave): number {
  let [sum, all] = [0, 0];
  for (const [id, weight] of Object.entries(weights) as [EnemyId, number][]) {
    // One rider brings the others of its three.
    sum += weight * (ENEMIES[id] as EnemyDef).hpMul * (id === "stagRider" ? STAG.riders : 1);
    all += weight;
  }
  return (sum / all) * STAGES[land].hpMul;
}

/** When enemy `id` comes for the first time. */
const first = (id: EnemyId) => FOREST_WAVES.find((w) => id in w.weights)!.from;

/** From `from` seconds on for `seconds`, with nobody but the hero there. */
function play(from: number, seconds: number, each?: (run: Run) => void): Run {
  const run = makeRun("forest", false, 5);
  run.session.elapsed = from;
  for (let t = 0; t < seconds; t += 0.5) {
    wait(run, 0.5);
    each?.(run);
  }
  return run;
}

describe("the crowd of 千年古森", () => {
  it("comes bit by bit: scouts first, seers behind saplings, the herd after four minutes", () => {
    expect(CROWD.map(first)).toEqual([0, 0, 120, 180, 240]);
    const { weights } = FOREST_WAVES.find((w) => w.from === 180)!;
    expect(weights.treeling).toBeGreaterThan(weights.forester!);
  });

  it("is about as tough as the citadel's at the same minute", () => {
    for (const wave of FOREST_WAVES) {
      const there = STAGES.citadel.waves.find((w) => w.from === wave.from)!;
      expect(there.rateMul).toBe(wave.rateMul);
      const share = toughness("forest", wave) / toughness("citadel", there);
      expect({ from: wave.from, fair: share > 0.9 && share < 1.4 }).toEqual({ from: wave.from, fair: true });
    }
  });

  it("everybody does what is theirs in a real run", { timeout: 60_000 }, () => {
    let [trees, warded] = [0, 0];
    const run = play(301, 45, ({ swarm }) => {
      let now = 0;
      for (let i = 0; i < swarm.count; i++) {
        const tree = ENEMY_IDS[swarm.kind[i]] === "treeling" && swarm.scale[i] > ENEMIES.treeling.scale * 1.5;
        if (tree && swarm.isAlive(i)) now++;
        warded = Math.max(warded, swarm.leaves[i]);
      }
      trees = Math.max(trees, now);
    });
    const { cues, swarm, session } = run;
    for (const id of CROWD) expect({ id, here: find(run, id) >= 0 }).toEqual({ id, here: true });
    for (const cue of ["treelingRoots", "treelingGrown", "leavesGiven", "stagLeap", "strike"] as const)
      expect({ cue, heard: cues.count(cue) > 0 }).toEqual({ cue, heard: true });
    expect(trees).toBeGreaterThan(0);
    expect(trees).toBeLessThanOrEqual(TREELING.most);
    expect(warded).toBe(3);
    // Everybody is somewhere, and nobody's place is lost.
    const lost = [...swarm.x.subarray(0, swarm.count), ...swarm.z.subarray(0, swarm.count)];
    expect(lost.filter((v) => !Number.isFinite(v))).toEqual([]);
    expect(session.state).not.toBe("dead");
  });
});
