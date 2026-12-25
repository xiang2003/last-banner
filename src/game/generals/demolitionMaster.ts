import { MOVES } from "../../content/generals";
import { densest } from "../weapons/evolved/targeting";
import type { Captain } from "./generalMoves";

/** 連環炸藥: one charge after another, each into the thick of the enemies as they stand by then. */
export function charges(g: Captain): void {
  const { damage, bombs, every, sight, radius, shove } = MOVES.demolitionMaster;
  const { swarm, hero } = g;
  for (let k = 0; k < bombs; k++) {
    g.later(k * every, () => {
      const to = densest(swarm, hero.position.x, hero.position.z, sight);
      if (to < 0) return;
      const [x, z] = [swarm.x[to], swarm.z[to]];
      swarm.forEachAliveInRadius(x, z, radius, (i) => g.hit(i, damage, shove, x, z));
      g.cues?.emit("generalStamp", x, z, radius, k % 3);
    });
  }
}
