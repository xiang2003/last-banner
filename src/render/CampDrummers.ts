import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { UnitSource } from "../assets/unitLoader";
import { yawToward } from "../game/angles";
import type { Drums } from "../game/rift/Drums";
import { lyingMaterial } from "./castShadow";
import { applyUnitMaterials } from "./materials";

/** The clip 戰鼓手 beats his own drum in, and how long one stroke of it should take (s). */
const CLIP = "Drum";
const STROKE = 0.6;
/** So many looks at the clip tell when his stick comes down. */
const LOOKS = 24;

/**
 * Where in `clip` (0–1) the stick is on the skin: when the bone that goes up and down the most is lowest.
 * (Whatever it is called: that is the hand with the stick.)
 */
function strikeOf(model: THREE.Object3D, clip: THREE.AnimationClip): number {
  const bones: { bone: THREE.Object3D; low: number; high: number; when: number }[] = [];
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push({ bone: o, low: Infinity, high: -Infinity, when: 0 });
  });
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  const at = new THREE.Vector3();
  for (let k = 0; k < LOOKS; k++) {
    mixer.setTime((k / LOOKS) * clip.duration);
    model.updateMatrixWorld(true);
    for (const track of bones) {
      const { y } = track.bone.getWorldPosition(at);
      track.high = Math.max(track.high, y);
      if (y >= track.low) continue;
      track.low = y;
      track.when = k / LOOKS;
    }
  }
  mixer.stopAllAction();
  let best = { low: 0, high: 0, when: 0 };
  for (const track of bones) if (track.high - track.low > best.high - best.low) best = track;
  return best.when;
}

/** 鼓陣: four 戰鼓手 at the edge of the camp, who beat the time (nobody, until their model is in). */
export class CampDrummers {
  readonly group = new THREE.Group();
  private readonly players: { mixer: THREE.AnimationMixer; action: THREE.AnimationAction }[] = [];
  /** Where in the clip the stick comes down, how long it is (s), and how many beats it is played over. */
  private strike = 0;
  private seconds = 1;
  private beats = 1;

  /** They stand at `spots` and look toward the middle. */
  constructor(private readonly spots: readonly Readonly<{ x: number; z: number }>[]) {}

  hire(source: UnitSource): void {
    if (this.players.length > 0) return;
    const clip =
      THREE.AnimationClip.findByName(source.animations, CLIP) ??
      THREE.AnimationClip.findByName(source.animations, "Attack1");
    if (!clip) return;
    this.seconds = clip.duration;
    this.beats = Math.max(1, Math.round(clip.duration / STROKE));
    const shade = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
    for (const { x, z } of this.spots) {
      const model = cloneSkinned(source.scene);
      applyUnitMaterials(model);
      model.traverse((o) => (o.frustumCulled = false));
      if (this.players.length === 0) this.strike = strikeOf(model, clip);
      model.position.set(x, 0, z);
      model.rotation.y = yawToward(-x, -z);
      const shadow = new THREE.Mesh(shade, lyingMaterial);
      shadow.position.set(x, 0.02, z);
      shadow.renderOrder = -1;
      const mixer = new THREE.AnimationMixer(model);
      const action = mixer.clipAction(clip).play();
      this.players.push({ mixer, action });
      this.group.add(model, shadow);
    }
  }

  /** On every beat their sticks are down. */
  update({ chart, beat, t }: Drums): void {
    const { beats } = chart;
    const last = Math.min(beats.length - 2, Math.max(0, beat - 1));
    const u = Math.min(1, Math.max(0, (t - beats[last]) / (beats[last + 1] - beats[last])));
    this.players.forEach(({ mixer, action }, k) => {
      // (Two of them begin with the other hand, if there is one: another stroke of the same clip.)
      const share = (last + u + (k % 3 === 0 ? 0 : Math.floor(this.beats / 2))) / this.beats + this.strike;
      action.time = (share % 1) * this.seconds;
      mixer.update(0);
    });
  }
}
