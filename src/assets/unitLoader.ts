import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { CONFIG } from "../config";
import { UNITS, type UnitId } from "../content/units";

export interface UnitSource {
  name: string;
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  source: "glb" | "placeholder";
}

/** Clip names shared by every RTS Units model (see docs/ASSETS.md); placeholders use them too. */
export const CLIPS = {
  idle: "Idle1",
  walk: "Walk",
  run: "Run",
  death: "Death1",
} as const;

let loader: GLTFLoader | undefined;

function gltfLoader(): GLTFLoader {
  if (!loader) {
    // The pack's web models are Draco-compressed. With no decoder path set, three.js uses the
    // decoder it ships, which Vite bundles with the game: no CDN request at runtime.
    loader = new GLTFLoader().setDRACOLoader(new DRACOLoader());
  }
  return loader;
}

/** True when the server has the file (not its HTML fallback page for unknown paths). */
async function exists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok && !(res.headers.get("content-type") ?? "").includes("text/html");
  } catch {
    return false;
  }
}

/**
 * Load a unit's model from public/units (put there by scripts/sync-units.mjs), or fall back to a
 * procedural stand-in that follows the same conventions when the pack is not installed.
 */
export async function loadUnit(id: UnitId, fallback: () => UnitSource): Promise<UnitSource> {
  const url = `${CONFIG.unitsBasePath}${UNITS[id].file}`;
  if (await exists(url)) {
    try {
      const gltf = await gltfLoader().loadAsync(url);
      return { name: id, scene: gltf.scene, animations: gltf.animations, source: "glb" };
    } catch (err) {
      console.warn(`[units] ${url} failed to load, using placeholder`, err);
    }
  } else {
    console.info(`[units] ${url} not found, using placeholder (see docs/ASSETS.md)`);
  }
  return fallback();
}

export function requireClip(unit: UnitSource, name: string): THREE.AnimationClip {
  const clip = THREE.AnimationClip.findByName(unit.animations, name);
  if (!clip) {
    const have = unit.animations.map((c) => c.name).join(", ");
    throw new Error(`${unit.name} has no "${name}" clip (has: ${have})`);
  }
  return clip;
}
