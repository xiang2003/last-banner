import { FEINT, SHORE } from "../../content/ploys";
import type { EnemySwarm } from "../EnemySwarm";
import { Chain } from "./chain";
import { Cicada } from "./cicada";
import { Feint } from "./feint";
import { Fort } from "./fort";
import { Gate } from "./gate";
import { Knife } from "./knife";
import { Lure } from "./lure";
import { Passage } from "./passage";
import { Shore } from "./shore";
import { Snake } from "./snake";
import type { Ploy } from "./Ploy";

/** Clear of the riders by so much (m), and so far in front of whoever carries the torch. */
const CLEAR = 1.2;
const BEFORE = 2.1;

/**
 * Where somebody who has seen through the stratagem goes from (x, z); null: nowhere in particular. The bot
 * plays by it now and then, and the gallery shows it.
 */
export function answerTo(
  rule: Ploy | null,
  swarm: EnemySwarm,
  x: number,
  z: number,
): { x: number; z: number } | null {
  const at = (uid: number) => {
    const i = uid < 0 ? -1 : swarm.indexOf(uid);
    return i >= 0 && swarm.isAlive(i) ? { x: swarm.x[i], z: swarm.z[i] } : null;
  };
  if (rule instanceof Snake) return { x, z };
  if (rule instanceof Lure || rule instanceof Passage) return { x: rule.x, z: rule.z };
  if (rule instanceof Shore) {
    if (rule.spent) return { x: rule.x, z: rule.z };
    const [dx, dz] = [x - rule.x, z - rule.z];
    const d = Math.hypot(dx, dz) || 1;
    // Out of it, but not so far that the chest is gone before one is there.
    const [near, far] = [SHORE.keep + CLEAR, SHORE.away + 1.5];
    if (d > near && d < far) return null;
    const r = d < near ? near + 0.5 : SHORE.away;
    return { x: rule.x + (dx / d) * r, z: rule.z + (dz / d) * r };
  }
  if (rule instanceof Knife) return rule.chests[rule.truth] ?? null;
  if (rule instanceof Cicada) return at(rule.men[rule.real]?.uid ?? -1);
  // (Beyond the ring: it lets him through once those who sway are down.)
  if (rule instanceof Gate) {
    const r = rule.radius + 1.5;
    return { x: rule.x + Math.cos(rule.weak) * r, z: rule.z + Math.sin(rule.weak) * r };
  }
  if (rule instanceof Fort) return rule.empty ? rule.door : null;
  if (rule instanceof Feint) {
    if (!rule.birds.up) return null;
    const { x: wx, z: wz, dx, dz } = rule.way;
    const across = (z - wz) * dx - (x - wx) * dz;
    const safe = ((FEINT.lanes - 1) / 2) * FEINT.apart + FEINT.wide / 2 + CLEAR;
    const off = Math.max(0, safe - Math.abs(across)) * (across < 0 ? -1 : 1);
    return off === 0 ? null : { x: x - dz * off, z: z + dx * off };
  }
  if (rule instanceof Chain && rule.blaze < 0) {
    const torch = at(rule.men[rule.bearer]);
    if (!torch) return null;
    // Backing away as the line comes on.
    const [dx, dz] = [Math.cos(rule.heading), Math.sin(rule.heading)];
    return { x: torch.x + dx * BEFORE, z: torch.z + dz * BEFORE };
  }
  return null;
}
