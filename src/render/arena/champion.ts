import * as THREE from "three";
import type { UnitSource } from "../../assets/unitLoader";
import type { ChampionBrain } from "../../game/arena/ChampionBrain";
import type { EnemySwarm } from "../../game/EnemySwarm";
import { ArmedDouble } from "../ArmedDouble";

/** Seconds until he has sunk into the mirror, or stepped out of it. */
const STEPS = 0.22;
/** Farther than this in one frame (m): he did not walk there. */
const LEAPS = 1.2;
const BURNS = new THREE.Color(1.1, 0.62, 0.14);

interface One {
  double: ArmedDouble;
  uid: number;
  there: number;
  x: number;
  z: number;
}

const newOne = (): One => ({ double: new ArmedDouble(), uid: 0, there: 0, x: 0, z: 0 });

/** The last of the ring, and his images: the true one is seen in the floor, they are not. */
export class ChampionView {
  /** The true one, who has a reflection; and those who have none. */
  readonly true = new THREE.Group();
  readonly images = new THREE.Group();
  private readonly ones = [newOne(), newOne(), newOne()];
  private last = 0;

  constructor(private readonly swarm: EnemySwarm) {
    const [first, ...others] = this.ones;
    this.true.add(first.double.group);
    for (const one of others) this.images.add(one.double.group);
  }

  /** The floor is being painted (or is done): his reflection burns, nobody could miss it. */
  inMirror(over: boolean): void {
    this.ones[0].double.burn(over ? BURNS : null);
  }

  wear(source: UnitSource): void {
    for (const { double } of this.ones) double.wear(source);
  }

  /** `waits`: he stands there already and has not been called yet. */
  update(
    brain: ChampionBrain | null,
    waits: { x: number; z: number; up: number } | null,
    now: number,
    hx: number,
    hz: number,
  ): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const [first] = this.ones;
    const hero = { x: hx, z: hz };
    if (waits) {
      const { x, z, up } = waits;
      if (first.uid !== -1) first.double.appear(x, z, hx, hz);
      [first.uid, first.x, first.z, first.there] = [-1, x, z, up];
      first.double.update(now, dt, { x, z, there: up, arm: null, left: 0, hurt: false, solid: 0.85 }, hero);
    }
    const bodies = brain?.bodies ?? [];
    this.ones.forEach((one, k) => {
      if (waits && k === 0) return;
      // The true one is always the first; an image keeps its figure while others are broken.
      const body = k === 0 ? bodies[0] : bodies.find((b, n) => n > 0 && b.uid === one.uid);
      if (!body && one.uid !== 0) one.uid = 0;
      if (body) this.stand(one, body, k === 0 && brain!.step.at > 0, now, dt, hero);
      else one.there = 0;
      if (one.there === 0 && !body)
        one.double.update(now, dt, { x: one.x, z: one.z, there: 0, arm: null, left: 0, hurt: false });
    });
    for (let n = 1; n < bodies.length; n++) {
      const body = bodies[n];
      if (this.ones.some(({ uid }) => uid === body.uid)) continue;
      const free = this.ones.find(({ uid }, k) => k > 0 && uid === 0);
      if (free) this.stand(free, body, false, now, dt, hero);
    }
  }

  private stand(
    one: One,
    body: ChampionBrain["bodies"][number],
    away: boolean,
    now: number,
    dt: number,
    hero: { x: number; z: number },
  ): void {
    const { swarm } = this;
    const i = swarm.indexOf(body.uid);
    if (i < 0) return;
    const x = swarm.x[i];
    const z = swarm.z[i];
    // (He who was only waiting steps forward as he stands.)
    const leaps = Math.hypot(x - one.x, z - one.z) > LEAPS;
    if ((one.uid !== body.uid && one.uid !== -1) || leaps) {
      one.double.appear(x, z, hero.x, hero.z);
      one.there = 0;
    }
    [one.uid, one.x, one.z] = [body.uid, x, z];
    one.there = Math.min(1, Math.max(0, one.there + (away ? -dt : dt) / STEPS));
    const hurt = swarm.flashUntil[i] > now;
    const left = Math.max(0, body.at - now);
    one.double.update(now, dt, { x, z, there: one.there, arm: body.arm, left, hurt }, hero);
  }
}
