import { ENEMY_IDS } from "../../content/enemies";
import type { Session } from "../Session";

/** The run's clock may stand still in a rift, a tower or a duel, but not for longer than this at a time (s). */
const STILL = 1500;

/** What is wrong with the run, if anything: numbers that are none, the living without life, a clock that stands. */
export function flaws(session: Session): string[] {
  const { hero, swarm } = session["parts"];
  const found: string[] = [];
  const numbers = (who: string, values: Record<string, number>) => {
    for (const [name, value] of Object.entries(values))
      if (!Number.isFinite(value)) found.push(`${who}: ${name} is ${value}`);
  };
  const { x, z } = hero.position;
  numbers("the hero", { x, z, hp: hero.hp, maxHp: hero.maxHp, speed: hero.speed, speedMul: hero.speedMul });
  if (hero.hp > hero.maxHp + 1e-3) found.push(`the hero has ${hero.hp} of ${hero.maxHp} HP`);
  let alive = 0;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    alive++;
    const who = `${ENEMY_IDS[swarm.kind[i]]} ${swarm.uid[i]}`;
    numbers(who, { x: swarm.x[i], z: swarm.z[i], hp: swarm.hp[i], speed: swarm.speedOf(i) });
    if (swarm.hp[i] <= 0) found.push(`${who} lives with ${swarm.hp[i]} HP`);
  }
  if (alive !== swarm.alive) found.push(`${alive} enemies live, ${swarm.alive} are counted`);
  for (const s of session.army.list)
    numbers(`${s.type} ${s.uid}`, { x: s.position.x, z: s.position.z, hp: s.hp });
  if (!session.tower.inside && session.time - session.elapsed > STILL)
    found.push(`the clock stands at ${session.elapsed.toFixed(0)}s, after ${session.time.toFixed(0)}s`);
  return found;
}
