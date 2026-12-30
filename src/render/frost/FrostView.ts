import * as THREE from "three";
import type { UnitSource } from "../../assets/unitLoader";
import type { EnemyId } from "../../content/enemies";
import { FROST_AURORA } from "../../content/lands/frost/land";
import type { Frost } from "../../game/frost/Frost";
import { AuroraView } from "./AuroraView";
import { FireView } from "./FireView";
import { GIANT } from "./GiantView";
import { IceView } from "./IceView";
import { StormView } from "./StormView";
import { TrackView } from "./TrackView";

/** The longest step of the picture (s): after a pause nothing leaps on. */
const LONGEST = 0.1;

/** How much of the aurora there is at an hour of the day (skies.ts): it comes and goes softly. */
export function auroraAt(hour: number): number {
  const { from, full, fades, gone } = FROST_AURORA;
  return Math.max(0, Math.min(1, (hour - from) / (full - from), (gone - hour) / (gone - fades)));
}

/** Everything 霜嶺雪原 has standing, lying and blowing about on its field. Reads `Frost` only. */
export class FrostView {
  readonly group = new THREE.Group();
  private readonly fires: FireView;
  private readonly ice: IceView;
  private readonly storm: StormView;
  private readonly tracks: TrackView;
  private readonly aurora = new AuroraView();
  private last = 0;

  constructor(private readonly frost: Frost) {
    this.fires = new FireView(frost.fires);
    this.ice = new IceView(frost.ice);
    this.storm = new StormView(frost.blizzard);
    this.tracks = new TrackView(frost.ice);
    this.group.add(this.ice.group, this.tracks.mesh, this.aurora.group, this.fires.group, this.storm.group);
  }

  /** An enemy's model has arrived: one of them lies in the ice, too. */
  add(id: EnemyId, source: UnitSource): void {
    if (id === GIANT) this.ice.add(source);
  }

  /** The hero stands at (hx, hz) at this `hour`; `size`: how large his feet are, or his beast's. */
  update(hx: number, hz: number, now: number, size = 1, hour = 0): void {
    const { frost } = this;
    this.group.visible = frost.def !== null;
    const dt = Math.max(0, Math.min(LONGEST, now - this.last));
    this.last = now;
    if (!frost.def) return;
    const aurora = auroraAt(hour);
    this.ice.update(hx, hz, now, aurora);
    this.aurora.update(hx, hz, now, aurora);
    this.storm.update(dt, hx, hz);
    this.fires.update(hx, hz, now, frost.blizzard.phase !== "calm", this.storm.blows, frost.blizzard.wind);
    this.tracks.update(dt, hx, hz, size, this.storm.blows);
  }
}
