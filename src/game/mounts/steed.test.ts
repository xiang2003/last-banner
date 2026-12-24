import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { ENEMY_INDEX } from "../../content/enemies";
import { MOUNT } from "../../content/mounts";
import { STABLE } from "../../content/stable";
import { DT, makeRun, STILL, wait, type Run } from "../../test-support/towerRun";

/** A quiet run on the graveyard that a giant of another field goes along on. */
function along(level = 1): Run {
  const run = makeRun("graveyard", false);
  const { session } = run;
  session.restart({ ...NO_BOOSTS, steed: { id: "magmaColossus", level } }, "commander", "graveyard");
  session["director"].update = () => undefined;
  session["weapons"].clear();
  run.swarm.clear();
  run.cues.clear();
  return run;
}

/** Let `seconds` pass, the hero standing still. */
function pass({ session }: Run, seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    if (session.state === "levelup") session.choose(0);
    else session.update(DT, STILL);
  }
}

/** Bring the hero down to this share of their HP. */
const weaken = ({ hero }: Run, share: number) => (hero.hp = hero.maxHp * share);
/** How long it is on its way (s). */
const WAY = STABLE.from / STABLE.pace;

describe("馴獸師: the hero's own giant", () => {
  it("stays away until the hero is nearly down, then carries them", () => {
    const run = along();
    const { mounts } = run.session;
    weaken(run, STABLE.below[0] + 0.05);
    pass(run, 1);
    expect([mounts.coming, mounts.riding]).toEqual([null, null]);
    weaken(run, STABLE.below[0] - 0.05);
    pass(run, 2 * DT);
    expect(mounts.coming?.id).toBe("magmaColossus");
    expect(run.cues.count("steedCall")).toBe(1);
    pass(run, WAY + 0.2);
    expect(mounts.riding).toBe("magmaColossus");
    pass(run, STABLE.seconds[0] - 1);
    expect(mounts.riding).toBe("magmaColossus");
    pass(run, 1.5);
    expect(mounts.riding).toBeNull();
  });

  it("nothing hurts the hero while it is on its way", () => {
    const run = along();
    weaken(run, 0.1);
    pass(run, 2 * DT);
    const before = run.hero.hp;
    for (let t = 0; t < WAY - 0.3; t += DT) {
      run.hero.takeDamage(1e6, run.time.value);
      pass(run, DT);
    }
    expect(run.hero.hp).toBeGreaterThanOrEqual(before);
    expect(run.session.mounts.coming).not.toBeNull();
  });

  it("comes from where most of the enemies are, right over them", () => {
    const run = along();
    const { x, z } = run.hero.position;
    for (let k = 0; k < 6; k++) run.swarm.spawnAt(x - 5 - k, z, 1e6, ENEMY_INDEX.skeleton);
    pass(run, DT);
    weaken(run, 0.1);
    pass(run, 2 * DT);
    const { coming } = run.session.mounts;
    expect(coming!.x).toBeLessThan(run.hero.position.x - 10);
    const hp = () => run.swarm.hp.slice(0, 6).reduce((sum, v) => sum + v, 0);
    const before = hp();
    pass(run, WAY);
    expect(hp()).toBeLessThan(before);
  });

  it("comes once a run, and twice at the highest level, after a rest", () => {
    for (const level of [1, 5]) {
      const run = along(level);
      const { mounts } = run.session;
      const rescue = () => {
        weaken(run, 0.1);
        pass(run, WAY + 0.3);
        const came = mounts.riding !== null;
        pass(run, STABLE.seconds[level - 1] + 1);
        run.hero.hp = run.hero.maxHp;
        return came;
      };
      expect(rescue()).toBe(true);
      weaken(run, 0.1);
      pass(run, 0.2);
      expect(mounts.coming).toBeNull();
      wait(run, STABLE.rest);
      expect(rescue()).toBe(level === 5);
      expect(run.session.report().rescues).toBe(level === 5 ? 2 : 1);
    }
  });

  it("is no giant that was beaten: it does not count among those ridden, and rides are as long as ever", () => {
    const run = along();
    weaken(run, 0.1);
    pass(run, WAY + 0.3);
    expect(run.session.mounts.riding).not.toBeNull();
    expect(run.session.report().mounts).toEqual([]);
    pass(run, STABLE.seconds[0] + MOUNT.rest + 1);
    run.hero.hp = run.hero.maxHp;
    const { x, z } = run.hero.position;
    expect(run.session.mounts.fell("boneGolem", x, z)).toBe(true);
    pass(run, MOUNT.kneels + MOUNT.seconds - 1);
    expect(run.session.mounts.riding).toBe("boneGolem");
  });

  it("does not come into a duel, nor without having been taken along", () => {
    const run = along();
    const { session } = run;
    const duel = { phase: "fight" };
    weaken(run, 0.1);
    const { phase } = session.challenge;
    Object.assign(session.challenge, duel);
    session.mounts.update(DT, run.time.value);
    expect(session.mounts.coming).toBeNull();
    Object.assign(session.challenge, { phase });
    session.mounts.update(DT, run.time.value);
    expect(session.mounts.coming).not.toBeNull();

    session.restart(NO_BOOSTS, "commander", "graveyard");
    expect(session.mounts.steed).toBeNull();
    expect(session.mounts.calls).toBe(0);
  });
});
