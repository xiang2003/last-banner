import * as THREE from "three";
import type { FrostCrowd } from "../game/enemies/frost/FrostCrowd";
import type { EnemySwarm } from "../game/EnemySwarm";
import { BallView } from "./frost/BallView";
import { DazeView } from "./frost/DazeView";
import { IceWallView } from "./frost/IceWallView";
import { MoundView } from "./frost/MoundView";
import { PennantView } from "./frost/PennantView";
import { VapourView } from "./frost/VapourView";

/** What 霜嶺雪原's crowd leaves standing on the field (besides its marks and sparks). Reads the rules only. */
export class FrostCrowdView {
  readonly group = new THREE.Group();
  private readonly mounds: MoundView;
  private readonly dazed: DazeView;
  private readonly ice: IceWallView;
  private readonly balls: BallView;
  private readonly pennants: PennantView;
  private readonly breath: VapourView;

  constructor(swarm: EnemySwarm, crowd: FrostCrowd) {
    this.mounds = new MoundView(swarm);
    this.dazed = new DazeView(swarm, crowd);
    this.ice = new IceWallView(crowd);
    this.balls = new BallView(swarm, crowd);
    this.pennants = new PennantView(swarm, crowd);
    this.breath = new VapourView(swarm);
    this.group.add(this.mounds.mesh, this.dazed.mesh, this.ice.mesh, this.balls.group);
    this.group.add(this.pennants.mesh, this.breath.mesh);
  }

  /** Of whatever of it throws one (size 0: none). */
  get shadows(): readonly { x: number; z: number; size: number }[] {
    return this.balls.shadows;
  }

  update(now: number): void {
    this.mounds.update(now);
    this.dazed.update(now);
    this.ice.update(now);
    this.balls.update();
    this.pennants.update(now);
    this.breath.update(now);
  }
}
