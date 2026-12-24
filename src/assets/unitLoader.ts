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
    // It starts downloading now, along with the first model instead of after it.
    loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().preload());
  }
  return loader;
}

// Chunks of one body and tries of one download follow each other.
/* oxlint-disable no-await-in-loop */
/** Downloads tried again after a network error, and the wait before each (ms). */
const RETRY_WAITS = [500, 2000];

/** A response's body, reporting the share received so far when the server says how long it is. */
async function readBody(res: Response, report: (fraction: number) => void): Promise<ArrayBuffer> {
  // A compressed response's length is not that of the bytes read here: no share to report.
  const total = res.headers.has("content-encoding") ? 0 : Number(res.headers.get("content-length"));
  if (!res.body || !(total > 0)) return res.arrayBuffer();
  const chunks: Uint8Array[] = [];
  let received = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    report(received / total);
  }
  const out = new Uint8Array(received);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out.buffer;
}

/**
 * Download a file, or null when the server does not have it (it may answer unknown paths with its
 * HTML fallback page). A network error is tried again: one dropped request must not leave a
 * stand-in on the field for the rest of the visit.
 */
async function download(url: string, report: (fraction: number) => void): Promise<ArrayBuffer | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404 || (res.headers.get("content-type") ?? "").includes("text/html")) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await readBody(res, report);
    } catch (err) {
      if (attempt >= RETRY_WAITS.length) throw err;
      await new Promise((next) => setTimeout(next, RETRY_WAITS[attempt]));
    }
  }
}

/* oxlint-enable no-await-in-loop */

/**
 * Load a unit's model from public/units (put there by scripts/sync-units.mjs), or null when it is
 * not there (the pack is not installed) or cannot be read; the caller then uses a procedural
 * stand-in that follows the same conventions. Never rejects.
 */
export async function fetchUnit(
  id: UnitId,
  report: (fraction: number) => void = () => {},
): Promise<UnitSource | null> {
  const url = `${CONFIG.unitsBasePath}${UNITS[id].file}`;
  try {
    const data = await download(url, report);
    if (data) {
      const gltf = await gltfLoader().parseAsync(data, CONFIG.unitsBasePath);
      gltf.scene.scale.setScalar(UNITS[id].scale ?? 1);
      return { name: id, scene: gltf.scene, animations: gltf.animations, source: "glb" };
    }
    console.info(`[units] ${url} not found, using placeholder (see docs/ASSETS.md)`);
  } catch (err) {
    console.warn(`[units] ${url} failed to load, using placeholder`, err);
  }
  return null;
}

export function requireClip(unit: UnitSource, name: string): THREE.AnimationClip {
  const clip = THREE.AnimationClip.findByName(unit.animations, name);
  if (!clip) {
    const have = unit.animations.map((c) => c.name).join(", ");
    throw new Error(`${unit.name} has no "${name}" clip (has: ${have})`);
  }
  return clip;
}
