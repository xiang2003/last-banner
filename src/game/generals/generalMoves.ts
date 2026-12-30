import { MOVES, type GeneralId } from "../../content/generals";
import type { Giant } from "../colossus/greatMoves";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import { biggest, densest, segmentDistance } from "../weapons/evolved/targeting";
import { starDance } from "./bladeDancer";
import { chain } from "./demolitionMaster";

/** A general as his great moves see him. */
export interface Captain extends Omit<Giant, "leap"> {
  /**
   * Be at (x, z), or as near to it as he may go, in `seconds`, `high` metres up on the way; `end` when
   * he is there. Says where that will be.
   */
  rush(x: number, z: number, seconds: number, high: number, end?: () => void): { x: number; z: number };
  /** Where what he sets up on the field stands. */
  readonly field: Pick<Hazards, "frost">;
}

const heading = (dx: number, dz: number) => Math.atan2(dz, dx);

/** 幽冥衝鋒: rides through the crowd; the rift behind him bursts open a moment later. */
function ride(g: Captain): void {
  const { damage, far, half, air, shove, bursts, rift, root } = MOVES.deathKnight;
  const { swarm, x, z, aim } = g;
  const end = g.rush(x + Math.cos(aim) * far, z + Math.sin(aim) * far, air, 0);
  const [dx, dz] = [end.x - x, end.z - z];
  const long = Math.hypot(dx, dz);
  const along = (act: (i: number) => void) =>
    swarm.forEachAliveInRadius((x + end.x) / 2, (z + end.z) / 2, long / 2 + half + 1, (i) => {
      const wide = half + swarm.kinds[swarm.kind[i]].radius * 0.5;
      if (segmentDistance(swarm.x[i], swarm.z[i], x, z, end.x, end.z) <= wide) act(i);
    });
  along((i) => g.hit(i, damage, shove));
  g.cues?.emit("generalRide", x, z, long, heading(dx, dz));
  g.later(bursts, () => {
    along((i) => {
      swarm.root(i, g.now + root);
      g.hit(i, rift);
    });
    g.cues?.emit("generalRift", x, z, long, heading(dx, dz));
  });
}

/** 斷頭斬: leaps on the strongest in sight; the axe is for them, its fire for everybody. */
function axe(g: Captain): void {
  const { damage, head, sight, air, radius, shove, fire, seconds } = MOVES.abyssExecutioner;
  const { swarm, hero } = g;
  const { x: hx, z: hz } = hero.position;
  let to = biggest(swarm, hx, hz, sight);
  if (to < 0) to = densest(swarm, hx, hz, sight);
  if (to < 0) return;
  const [fromX, fromZ] = [g.x, g.z];
  const end = g.rush(swarm.x[to], swarm.z[to], air, 2.6, () => {
    const { x, z } = g;
    const main = biggest(swarm, x, z, radius);
    swarm.forEachAliveInRadius(x, z, radius, (i) => g.hit(i, i === main ? head : damage, shove, x, z));
    g.cues?.emit("generalAxe", x, z, radius);
    g.burn(x, z, fire, seconds);
  });
  const [dx, dz] = [end.x - fromX, end.z - fromZ];
  g.cues?.emit("generalLeap", fromX, fromZ, Math.hypot(dx, dz), heading(dx, dz));
}

/** 羽刃迴旋: a ring of blades flies out and strikes whoever it passes, and once more on its way back. */
function feathers(g: Captain): void {
  const { damage, far, runs, shove, back } = MOVES.featheredChief;
  const { swarm, x, z } = g;
  g.ring(x, z, far, runs, damage, shove);
  g.cues?.emit("generalFeathers", x, z, far, runs);
  g.later(runs, () => g.cues?.emit("generalReturn", x, z, far, runs));
  g.later(runs * 1.5, () => swarm.forEachAliveInRadius(x, z, far, (i) => g.hit(i, back)));
}

/** The `n` with the most HP within `range` of (x, z). */
function strongest(swarm: EnemySwarm, x: number, z: number, range: number, n: number): number[] {
  const all: number[] = [];
  swarm.forEachAliveInRadius(x, z, range, (i) => all.push(i));
  return all.toSorted((a, b) => swarm.hp[b] - swarm.hp[a]).slice(0, n);
}

/** 天罰之劍: swords of light come down on the strongest in sight, one after another. */
function swords(g: Captain): void {
  const { damage, swords: n, every, sight, radius, shove } = MOVES.avenger;
  const { swarm, hero } = g;
  const marks = strongest(swarm, hero.position.x, hero.position.z, sight, n).map((i) => ({
    uid: swarm.uid[i],
    x: swarm.x[i],
    z: swarm.z[i],
  }));
  if (marks.length === 0) return;
  for (let k = 0; k < n; k++) {
    g.later(k * every, () => {
      const mark = marks[k % marks.length];
      const i = swarm.indexOf(mark.uid);
      if (i >= 0) [mark.x, mark.z] = [swarm.x[i], swarm.z[i]];
      swarm.forEachAliveInRadius(mark.x, mark.z, radius, (j) => g.hit(j, damage, shove, mark.x, mark.z));
      g.cues?.emit("generalSword", mark.x, mark.z, radius, k);
    });
  }
}

/** 三連踏: three stamps, each wider than the last. */
function stamps(g: Captain): void {
  const { damage, radii, at, roots, shove } = MOVES.ogreMercenary;
  const { swarm } = g;
  radii.forEach((radius, k) =>
    g.later(at[k], () => {
      swarm.forEachAliveInRadius(g.x, g.z, radius, (i) => {
        g.hit(i, damage, k === radii.length - 1 ? shove : 0, g.x, g.z);
        swarm.root(i, g.now + roots[k]);
      });
      g.cues?.emit("generalStamp", g.x, g.z, radius, k);
    }),
  );
}

export const GENERAL_MOVES: Readonly<Record<GeneralId, (g: Captain) => void>> = {
  deathKnight: ride,
  abyssExecutioner: axe,
  featheredChief: feathers,
  avenger: swords,
  ogreMercenary: stamps,
  bladeDancer: starDance,
  demolitionMaster: chain,
};
