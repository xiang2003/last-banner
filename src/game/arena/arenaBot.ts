import { GIFT, type PrizeId } from "../../content/arena";
import type { EnemySwarm } from "../EnemySwarm";
import type { Session } from "../Session";
import type { Gate } from "./Arena";

/** What the bot would rather win, best first; hurt it wants the feast. */
const LIKES: readonly PrizeId[] = ["star", "chest", "skill", "recruit", "fame", "feast"];
const HURT = 0.55;
/** It leaves a gift that lies beside one of them until there is more room (m). */
const ROOM = 1.2;

const rank = (gate: Gate, hurt: boolean) =>
  hurt && gate.prize === "feast" ? -1 : LIKES.indexOf(gate.prize!);

/** 鏡中擂台: the way to whoever the bot will fight next, or to something thrown in for it (null: neither). */
export function towardRing(
  { arena, hero, time }: Session,
  swarm: EnemySwarm,
): readonly [number, number] | null {
  if (!arena.inside) return null;
  const { x, z } = hero.position;
  if (arena.gates.length > 0) {
    const hurt = hero.hp < hero.maxHp * HURT;
    const gate = arena.gates.reduce((a, b) => (rank(b, hurt) < rank(a, hurt) ? b : a));
    return [gate.plateX - x, gate.plateZ - z];
  }
  let way: readonly [number, number] | null = null;
  let nearest = Infinity;
  for (const g of arena.crowd.gifts) {
    const d = Math.hypot(g.x - x, g.z - z);
    if (d >= nearest || g.lands - time > GIFT.flies / 2) continue;
    let crowded = false;
    swarm.forEachAliveInRadius(g.x, g.z, ROOM, () => (crowded = true));
    if (crowded) continue;
    nearest = d;
    way = [g.x - x, g.z - z];
  }
  return way;
}
