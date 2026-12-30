import { ENEMY_INDEX } from "../content/enemies";
import { FROST_SECRET } from "../content/lands/frost/land";
import { place } from "./fixtures";
import { DT, makeRun, STILL } from "./towerRun";

/**
 * A run on 霜嶺雪原, with the hero put wherever a test wants them. Its secret is there whether or not the
 * land is shown to players yet.
 */
export function snow(seed = 4) {
  const run = makeRun("frost", false, seed);
  const { session, hero, swarm } = run;
  const { frost, secrets } = session;
  secrets.use(FROST_SECRET);
  /** Stand at (x, z) for `seconds`, held there. */
  const stand = (x: number, z: number, seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      if (session.state === "levelup") session.choose(0);
      hero.position.set(x, 0, z);
      session.update(DT, STILL);
    }
  };
  /** Straight into a blizzard. */
  const blow = () => {
    frost.blizzard.phase = "coming";
    frost.blizzard.left = 0;
  };
  const enemy = (x: number, z: number, kind = ENEMY_INDEX.skeleton) => {
    const i = swarm.spawnAt(x, z, 1000, kind);
    place(swarm, i, x, z);
    return swarm.uid[i];
  };
  return { ...run, frost, secrets, stand, blow, enemy };
}
