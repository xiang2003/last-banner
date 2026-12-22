import { NO_BOOSTS } from "../content/armory";
import { ENEMY_INDEX } from "../content/enemies";
import type { StageId } from "../content/stages";
import { fusionDef, type FusionId } from "../content/fusions";
import { PASSIVES, WEAPONS } from "../content/upgrades";
import { CueLog } from "../game/cues";
import type { MoveVector } from "../game/Input";
import { Session } from "../game/Session";
import { seededRng } from "../util/rng";
import { makeArmy, makeGems, makeHero, makeSwarm } from "./fixtures";

/** Runs for the tests of 通天塔: a headless session, and the few steps every one of them needs. */

export const STILL: MoveVector = { x: 0, z: 0 };
export const DT = 1 / 30;

export function makeRun(stage: StageId = "citadel", endless = true, seed = 3) {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const army = makeArmy();
  const gems = makeGems();
  const cues = new CueLog();
  const session = new Session({ hero, army, swarm, gems, time, cues, rng: seededRng(seed) });
  session.restart(NO_BOOSTS, "commander", stage, endless);
  return { session, hero, army, swarm, gems, time, cues };
}
export type Run = ReturnType<typeof makeRun>;

/** One step with a hero that cannot be hurt for long. */
export function step(run: Run, move: MoveVector = STILL): void {
  run.hero.hp = run.hero.maxHp;
  run.session.update(DT, move);
}

/** Let `seconds` pass; any draft but the tower's is answered with its first card. */
export function wait(run: Run, seconds: number, move: MoveVector = STILL): void {
  for (let t = 0; t < seconds; t += DT) {
    if (run.session.state === "levelup" && run.session.draft !== "tower") run.session.choose(0);
    step(run, move);
  }
}

/** The usurper falls, and the tower rises. */
export function rise(run: Run): void {
  run.swarm.onDeath?.(run.hero.position.x, run.hero.position.z, ENEMY_INDEX.archmage, -1);
  wait(run, 0.2);
}

/** Into the tower by the button. */
export function goIn(run: Run): void {
  run.session.tower.ask();
  toPanel(run);
  run.session.choose(0);
}

/** A run that stands on the tower's first floor. */
export function inTower(seed = 3): Run {
  const run = makeRun("citadel", true, seed);
  rise(run);
  goIn(run);
  return run;
}

/** Slay enemy `uid`, whatever keeps it standing. */
export function slay(run: Run, uid: number): void {
  const { swarm } = run;
  const i = swarm.indexOf(uid);
  if (i < 0 || !swarm.isAlive(i)) return;
  swarm.guard = undefined;
  swarm.invulnerable[i] = swarm.undying[i] = 0;
  swarm.damage(i, swarm.maxHp[i] * 1000, 0, 0);
}

/** Every boss of the floor falls at once. */
export function win(run: Run): void {
  for (const uid of run.session.tower.bosses) slay(run, uid);
}

/** On until the panel after a cleared floor is up; returns the drafts that came before it. */
export function toPanel(run: Run): string[] {
  const seen: string[] = [];
  for (let k = 0; k < 400; k++) {
    if (run.session.state === "levelup") {
      if (run.session.draft === "tower") return seen;
      seen.push(run.session.draft!);
      run.session.choose(0);
    }
    step(run);
  }
  throw new Error("the panel did not open");
}

/** Give the hero everything fusion `id` asks for. */
export function complete(run: Run, id: FusionId): void {
  const { weapons, passive } = fusionDef(id).needs;
  const { loadout } = run.session;
  for (const w of weapons) loadout.apply({ kind: "weapon", id: w, level: WEAPONS[w].levels.length });
  loadout.apply({ kind: "passive", id: passive, level: PASSIVES[passive].levels.length });
}
