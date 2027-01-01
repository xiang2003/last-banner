import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { GameAssets } from "../assets/GameAssets";
import { starHue } from "../assets/soldierKit";
import { CLIPS, type UnitSource } from "../assets/unitLoader";
import type { FactionId, SoldierId } from "../content/army";
import type { EnemyId } from "../content/enemies";
import type { HeroId } from "../content/heroes";
import type { GeneralId } from "../content/generals";
import type { MountId } from "../content/mounts";
import { dropBones } from "./bones";
import { applyUnitMaterials } from "./materials";
import { TEAM_HUES } from "./teamColor";

/** Who a portrait is of. Soldiers wear the colours of their star, as on the field; giants and 降將 the player's. */
export type Sitter =
  | { kind: "hero"; id: HeroId }
  | { kind: "soldier"; id: SoldierId; star?: number }
  | { kind: "enemy"; id: EnemyId }
  | { kind: "mount"; id: MountId }
  | { kind: "general"; id: GeneralId }
  | { kind: "colossus"; id: FactionId };

/** What the menus and cards ask for a picture: it is put into `img`, at once or when the model is in. */
export interface PortraitSource {
  paint: (img: HTMLImageElement, sitter: Sitter) => void;
}

/** A portrait's side in game pixels; shown at a whole multiple of it, like everything else. */
export const PORTRAIT_SIZE = 48;
/** Rendered this many times larger and averaged down, or thin parts (blades, bows) come out in crumbs. */
const SAMPLES = 4;
/**
 * What the picture shows: from this share of the head's height above the ground up to the top of whatever
 * the unit wears there (a crown, a halo, feathers), with a little air. `reach` is how far to the sides of
 * the head that is looked for, in head heights: a raised spear may be cut off.
 */
const FRAME = { from: 0.46, air: 0.05, reach: 0.22 };
/** Where the camera stands: turned from the front, and raised (radians). */
const YAW = 0.5;
const PITCH = 0.2;
const OUTLINE = [20, 13, 8] as const;

/** The outline, and nothing of the background: the tile behind a portrait brings its own colour. */
export function outlined(rgba: Uint8ClampedArray, size: number): Uint8ClampedArray {
  const out = rgba.slice();
  const solid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && rgba[(y * size + x) * 4 + 3] > 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (solid(x, y)) continue;
      if (!solid(x - 1, y) && !solid(x + 1, y) && !solid(x, y - 1) && !solid(x, y + 1)) continue;
      out.set([...OUTLINE, 255], (y * size + x) * 4);
    }
  }
  return out;
}

/**
 * Average `samples` × `samples` blocks of a picture read from the GPU (its first row is the lowest) into
 * one pixel each. A pixel is either there or not: a block that is mostly background stays empty.
 */
export function averaged(rgba: Uint8Array, size: number, samples: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const wide = size * samples;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let sy = 0; sy < samples; sy++) {
        const row = wide - 1 - (y * samples + sy);
        for (let sx = 0; sx < samples; sx++) {
          const at = (row * wide + x * samples + sx) * 4;
          if (rgba[at + 3] < 128) continue;
          r += rgba[at];
          g += rgba[at + 1];
          b += rgba[at + 2];
          n++;
        }
      }
      if (n * 2 < samples * samples) continue;
      out.set([r / n, g / n, b / n, 255], (y * size + x) * 4);
    }
  }
  return out;
}

/**
 * Pictures of the units, taken of the very models the game plays with: head and shoulders, drawn in
 * pixels with a dark outline like the icons. Each is taken once and kept as an image URL. A model that
 * is not loaded yet is asked for, and its picture follows when it is in.
 */
export class Portraits implements PortraitSource {
  private readonly urls = new Map<string, string>();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private target?: THREE.WebGLRenderTarget;
  /** Pictures to take, one a frame: each may have an atlas to recolour. */
  private readonly due: (() => void)[] = [];

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly assets: GameAssets,
  ) {
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
    sun.position.set(3, 6, -5);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6a6078, 1.5), sun);
  }

  paint(img: HTMLImageElement, sitter: Sitter): void {
    const star = sitter.kind === "soldier" ? (sitter.star ?? 1) : 1;
    const key = `${sitter.kind}:${sitter.id}:${star}`;
    img.dataset.sitter = key;
    const url = this.urls.get(key);
    if (url) {
      img.src = url;
      img.classList.remove("waiting");
      return;
    }
    img.classList.add("waiting");
    void this.assets.unitOf(sitter).then((source) => {
      this.due.push(() => {
        // The same tile may show someone else by now.
        if (img.dataset.sitter !== key) return;
        let made = this.urls.get(key);
        if (!made) {
          const hue = sitter.kind === "enemy" ? TEAM_HUES.hostile : starHue(star);
          this.urls.set(key, (made = this.take(source, hue)));
        }
        img.src = made;
        img.classList.remove("waiting");
      });
    });
  }

  /** Take the next picture that is due; call once a frame. */
  update(): void {
    this.due.shift()?.();
  }

  private take(source: UnitSource, teamHue: number | undefined): string {
    const model = cloneSkinned(source.scene);
    applyUnitMaterials(model, { teamHue });
    const materials: THREE.Material[] = [];
    let head: THREE.Object3D | undefined;
    model.traverse((o) => {
      if (o.name.toLowerCase() === "head") head = o;
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as THREE.Material;
      // A render target keeps linear light in eight bits, which is too coarse for the dark colours.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <colorspace_fragment>",
          "gl_FragColor = sRGBTransferOETF(gl_FragColor);",
        );
      };
      material.customProgramCacheKey = () => "portrait";
      materials.push(material);
    });
    const clip = THREE.AnimationClip.findByName(source.animations, CLIPS.idle);
    const mixer = new THREE.AnimationMixer(model);
    if (clip) {
      mixer.clipAction(clip).play();
      mixer.setTime(0);
    }
    this.scene.add(model);
    model.updateMatrixWorld(true);

    this.aim(model, head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0));
    const pixels = this.shoot();
    mixer.stopAllAction();
    this.scene.remove(model);
    dropBones(model);
    // What the game draws with it as well goes back to the GPU by itself.
    for (const m of materials) {
      (m as THREE.MeshToonMaterial).map?.dispose();
      m.dispose();
    }

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PORTRAIT_SIZE;
    const picture = outlined(averaged(pixels, PORTRAIT_SIZE, SAMPLES), PORTRAIT_SIZE);
    const image = canvas.getContext("2d")!.createImageData(PORTRAIT_SIZE, PORTRAIT_SIZE);
    image.data.set(picture);
    canvas.getContext("2d")!.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  /** Point the camera at the head and shoulders of `model`, whose head is at `head`. */
  private aim(model: THREE.Object3D, head: THREE.Vector3): void {
    const { camera } = this;
    // Units face −Z.
    camera.position
      .set(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH))
      .multiplyScalar(30)
      .add(head);
    camera.lookAt(head);
    camera.updateMatrixWorld(true);
    // Heights as the camera sees them, from the head (which is in the middle of the picture for now).
    const v = new THREE.Vector3();
    let top = 0;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (let i = 0, n = mesh.geometry.attributes.position.count; i < n; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        if (Math.abs(v.x) < FRAME.reach * head.y) top = Math.max(top, v.y);
      }
    });
    const bottom = (FRAME.from - 1) * head.y * Math.cos(PITCH);
    const side = (top - bottom) * (1 + FRAME.air);
    camera.left = -side / 2;
    camera.right = side / 2;
    camera.bottom = bottom;
    camera.top = bottom + side;
    camera.updateProjectionMatrix();
  }

  /** Render the scene beside the game's own picture, which is left as it was. */
  private shoot(): Uint8Array {
    const side = PORTRAIT_SIZE * SAMPLES;
    const { renderer } = this;
    this.target ??= new THREE.WebGLRenderTarget(side, side);
    const before = renderer.getRenderTarget();
    const clear = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const pixels = new Uint8Array(side * side * 4);
    renderer.readRenderTargetPixels(this.target, 0, 0, side, side, pixels);
    renderer.setRenderTarget(before);
    renderer.setClearColor(clear, alpha);
    return pixels;
  }
}
