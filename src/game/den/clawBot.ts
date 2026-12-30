import { CLAW, dollDef, TIERS } from "../../content/claw";
import { seededRng } from "../../util/rng";
import type { Claw, Doll } from "./claw";

/** What a bot's rounds came to: how often it got something, and what all of it paid (times the stake). */
export interface Tally {
  tries: number;
  won: number;
  paid: number;
  /** Aimed at and got, by tier. */
  aimed: number[];
  got: number[];
}

/** Where to let the claw down. */
export type Eye = (claw: Claw) => { x: number; z: number };

/**
 * Plays 夾娃娃機: picks a spot, stops over it give or take `sigma` metres, waits until the claw hangs still,
 * and lets it down. For the numbers of content/claw.ts.
 */
export function playClaw(claw: Claw, seed: number, sigma: number, tries: number, eye: Eye = plain): Tally {
  const rng = seededRng(seed);
  const off = () => (rng() + rng() + rng() + rng() - 2) * 1.73 * sigma;
  const tally: Tally = { tries, won: 0, paid: 0, aimed: [0, 0, 0, 0], got: [0, 0, 0, 0] };
  for (let k = 0; k < tries; k++) {
    const spot = eye(claw);
    const under = claw.under(spot.x, spot.z);
    if (under) tally.aimed[dollDef(under.id).tier]++;
    const [x, z] = [spot.x + off(), spot.z + off()];
    claw.start();
    while (claw.busy) {
      if (claw.phase === "aim") {
        const [dx, dz] = [x - claw.x, z - claw.z];
        claw.steer(within(dx * 4), within(dz * 4));
        if (Math.hypot(dx, dz) < 0.03 && Math.abs(claw.tiltX) + Math.abs(claw.tiltZ) < 0.03) claw.drop();
      }
      claw.update(0.02);
    }
    for (const { id } of claw.won) {
      const { tier } = dollDef(id);
      tally.won++;
      tally.got[tier]++;
      tally.paid += TIERS[tier].pays;
    }
  }
  return tally;
}

const within = (v: number) => Math.max(-1, Math.min(1, v));

/** The middle of whoever pays most, if nobody lies on them and the claw gets there. */
export function plain(claw: Claw): Doll {
  const worth = (doll: Doll) =>
    TIERS[dollDef(doll.id).tier].pays *
    (claw.under(doll.x, doll.z) === doll ? 1 : 0.15) *
    (Math.abs(doll.x) > 1.5 || Math.abs(doll.z) > 0.95 ? 0.3 : 1);
  return claw.dolls.reduce((best, doll) => (worth(doll) > worth(best) ? doll : best));
}

/** Better than anybody can: the spot, of all there are, from which the claw would hold the most worth. */
export function keen(claw: Claw): { x: number; z: number } {
  let best = { x: 0, z: 0 };
  let most = -1;
  for (let x = -CLAW.wide + 0.2; x <= CLAW.wide - 0.2; x += 0.07)
    for (let z = -CLAW.deep + 0.2; z <= CLAW.deep - 0.2; z += 0.07) {
      const hub = Math.max(claw.top(x, z) + 0.13, CLAW.below.tip + 0.05);
      let worth = 0;
      for (const doll of claw.dolls) {
        const tier = TIERS[dollDef(doll.id).tier];
        let holds = 0;
        for (let k = 0; k < doll.n; k++) {
          const near = Math.hypot(doll.p[k * 3] - x, doll.p[k * 3 + 2] - z) / CLAW.reach;
          const under = doll.p[k * 3 + 1] - hub;
          if (near < 1 && under > -CLAW.below.tip - 0.08) holds += (1 - near * near) * doll.m[k];
        }
        const firm = holds / doll.weight / tier.needs;
        worth += tier.pays / (1 + Math.exp((0.82 - firm) * 14));
      }
      if (worth > most) {
        most = worth;
        best = { x, z };
      }
    }
  return best;
}
