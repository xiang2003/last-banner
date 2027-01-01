import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Hero } from "../game/Hero";
import { Bridge } from "../game/tale/stories/bridge";
import { Duels } from "../game/tale/stories/duels";
import { Forge } from "../game/tale/stories/forge";
import { Fuse } from "../game/tale/stories/fuse";
import { Petals } from "../game/tale/stories/petals";
import { Road } from "../game/tale/stories/road";
import { Sleepless } from "../game/tale/stories/sleepless";
import { Strings } from "../game/tale/stories/strings";
import { Vigil } from "../game/tale/stories/vigil";
import { Wager } from "../game/tale/stories/wager";
import type { Story } from "../game/tale/story";
import type { Tale } from "../game/tale/Tale";
import { BridgeScene } from "./tale/bridgeScene";
import { DuelScene } from "./tale/duelScene";
import { ForgeScene } from "./tale/forgeScene";
import { FuseScene } from "./tale/fuseScene";
import { throwAway, type SceneContext, type TaleScene } from "./tale/kit";
import { PetalsScene } from "./tale/petalsScene";
import { RoadScene } from "./tale/roadScene";
import { SleeplessScene } from "./tale/sleeplessScene";
import { StringsScene } from "./tale/stringsScene";
import { VigilScene } from "./tale/vigilScene";
import { WagerScene } from "./tale/wagerScene";

/** The picture that goes with a story. */
function sceneOf(story: Story, c: SceneContext): TaleScene | null {
  if (story instanceof Bridge) return new BridgeScene(story);
  if (story instanceof Vigil) return new VigilScene(story, c);
  if (story instanceof Duels) return new DuelScene(story, c);
  if (story instanceof Forge) return new ForgeScene(story, c);
  if (story instanceof Road) return new RoadScene(story, c);
  if (story instanceof Sleepless) return new SleeplessScene(story, c);
  if (story instanceof Wager) return new WagerScene(story, c);
  if (story instanceof Fuse) return new FuseScene(story, c);
  if (story instanceof Petals) return new PetalsScene(story, c);
  return story instanceof Strings ? new StringsScene(story) : null;
}

/**
 * 英雄外傳 on the field: every story has a set of its own (./tale), built when it begins and thrown away
 * when it is over. The land's own scenery is not to be seen meanwhile (main.ts puts it away).
 */
export class TaleView {
  readonly group = new THREE.Group();
  /** The hero's banner, for whoever carries it. */
  cloth: () => THREE.Texture | null = () => null;
  private story: Story | null = null;
  private scene: TaleScene | null = null;
  private source: UnitSource | null = null;

  constructor(
    private readonly tale: Tale,
    private readonly swarm: EnemySwarm,
    private readonly hero: Hero,
  ) {}

  wear(source: UnitSource): void {
    this.source = source;
  }

  update(t: number, dt: number): void {
    const { tale } = this;
    if (tale.story !== this.story) this.change(tale.story);
    this.scene?.update(t, dt);
  }

  private change(story: Story | null): void {
    if (this.scene) {
      this.scene.drop?.();
      throwAway(this.scene.group);
    }
    this.story = story;
    this.scene = null;
    if (!story) return;
    const { tale, swarm, hero, source } = this;
    this.scene = sceneOf(story, { tale, swarm, hero, source, cloth: this.cloth() });
    if (this.scene) this.group.add(this.scene.group);
  }
}
