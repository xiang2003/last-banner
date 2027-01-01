import { WEDGE } from "../../../content/lands/frost/ways";
import { angleFrom } from "../../angles";
import { LOST, OWN, find, type FrostStep } from "./step";

/** Beast warriors who walk behind one of them. */
export interface Wedge {
  /** Who is in it (uid), their leader first. */
  readonly uids: number[];
  /** Where in the swarm the leader is now. */
  lead: number;
  /** The way it points (radians). */
  way: number;
  /** When its leader came. */
  readonly since: number;
  /** Does he still wait, out of sight, for the others? */
  waits: boolean;
  /** Is it so near the hero that everybody goes for them himself? */
  loose: boolean;
}

/** Whoever has lost his leader stands there (swarm.phase; see frostGrunt.ts). */
export const FALTERS = OWN;
/** More than there are enemies: two of the same place are told apart by their uid. */
const PLACES = 4096;
/** A wedge that has broken up near the hero comes together again when it is so much farther off (m). */
const AGAIN = 3;

/** The wedges of 霜原獸兵: who follows whom. */
export class Wedges {
  readonly list: Wedge[] = [];
  /** Per uid: which wedge it is in, and which place it has there (0: none). */
  private readonly places = new Int32Array(PLACES);

  forget(): void {
    this.list.length = 0;
    this.places.fill(0);
  }

  /** Before anybody moves: who still walks with whom, and which way. */
  muster(c: FrostStep): void {
    const { list, places } = this;
    const { swarm: s } = c;
    for (let k = list.length - 1; k >= 0; k--) {
      const w = list[k];
      for (let m = w.uids.length - 1; m > 0; m--) {
        const j = find(c, w.uids[m]);
        if (j < 0 || !s.isAlive(j) || s.named[j]) w.uids.splice(m, 1);
      }
      const i = find(c, w.uids[0]);
      if (i < 0 || !s.isAlive(i) || s.named[i]) {
        list.splice(k, 1);
        if (i >= 0) this.scatter(c, w, i);
        continue;
      }
      w.lead = i;
      const dx = c.hx - s.x[i];
      const dz = c.hz - s.z[i];
      const d = Math.hypot(dx, dz);
      w.waits &&= w.uids.length < WEDGE.size && c.now - w.since < WEDGE.waits && d > WEDGE.far;
      // (Where there is nobody to be seen, or the leader is inside a snowball, nobody leads.)
      w.loose = d > LOST || s.away[i] === 1 || d < (w.loose ? WEDGE.breaks + AGAIN : WEDGE.breaks);
      const most = WEDGE.turns * c.dt;
      w.way += Math.max(-most, Math.min(most, angleFrom(w.way, Math.atan2(dz, dx))));
    }
    places.fill(0);
    for (let k = 0; k < list.length; k++) {
      const { uids } = list[k];
      for (let m = 0; m < uids.length; m++) places[uids[m] % PLACES] = k * WEDGE.size + m + 1;
    }
  }

  /** The wedge `uid` walks in, or null. */
  of(uid: number): Wedge | null {
    const place = this.places[uid % PLACES] - 1;
    if (place < 0) return null;
    const w = this.list[Math.floor(place / WEDGE.size)];
    return w && w.uids[place % WEDGE.size] === uid ? w : null;
  }

  /** Enemy `i` has come with the crowd, out of sight: behind a leader who waits, or as the next one. */
  join(c: FrostStep, i: number): void {
    const { swarm: s } = c;
    for (const w of this.list) {
      const lead = find(c, w.uids[0]);
      if (!w.waits || w.uids.length >= WEDGE.size || lead < 0 || !s.isAlive(lead)) continue;
      w.lead = lead;
      const [x, z] = seat(s.x[lead], s.z[lead], w.way, w.uids.length);
      s.moveTo(i, x, z);
      s.yaw[i] = s.yaw[lead];
      w.uids.push(s.uid[i]);
      return;
    }
    s.scale[i] *= WEDGE.size1;
    s.hp[i] *= WEDGE.tougher;
    s.maxHp[i] *= WEDGE.tougher;
    s.hasten(i, WEDGE.haste);
    this.list.push({
      uids: [s.uid[i]],
      lead: i,
      way: Math.atan2(c.hz - s.z[i], c.hx - s.x[i]),
      since: c.now,
      waits: true,
      loose: false,
    });
  }

  /** Enemy `i`, on its own, falls in with a leader who is near and has room. */
  fallIn(c: FrostStep, i: number): void {
    const { swarm: s } = c;
    for (const w of this.list) {
      if (w.uids.length >= WEDGE.size) continue;
      if (Math.hypot(s.x[w.lead] - s.x[i], s.z[w.lead] - s.z[i]) > WEDGE.near) continue;
      w.uids.push(s.uid[i]);
      return;
    }
  }

  /** The leader has fallen: for a moment they do not know what to do. */
  private scatter(c: FrostStep, w: Wedge, lead: number): void {
    const { swarm: s } = c;
    for (let m = 1; m < w.uids.length; m++) {
      const j = find(c, w.uids[m]);
      if (j < 0 || s.away[j]) continue;
      c.hazards.withdraw(s.uid[j]);
      s.phase[j] = FALTERS;
      s.timer[j] = WEDGE.falter;
    }
    c.hazards.cues?.emit("wedgeBreaks", s.x[lead], s.z[lead], s.scale[lead], w.uids.length - 1);
  }
}

/** Where the `n`th behind the leader walks: in two rows that open toward the back. */
export function seat(x: number, z: number, way: number, n: number): [x: number, z: number] {
  const row = Math.ceil(n / 2);
  const back = -row * WEDGE.back;
  const side = (n % 2 === 0 ? 1 : -1) * row * WEDGE.aside;
  const [cos, sin] = [Math.cos(way), Math.sin(way)];
  return [x + cos * back - sin * side, z + sin * back + cos * side];
}
