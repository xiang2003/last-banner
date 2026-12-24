import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { STAGES } from "../content/stages";
import { seededRng } from "../util/rng";
import { buildScenery, planScenery, sight } from "./Scenery";

/** The game's camera: looking down at 55°, at (x, z). */
function cameraAt(x: number, z: number): THREE.OrthographicCamera {
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 200);
  const pitch = (55 * Math.PI) / 180;
  camera.position.set(x, 40 * Math.sin(pitch), z + 40 * Math.cos(pitch));
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  return camera;
}

function woods() {
  const { scenery } = STAGES.graveyard;
  const models = new Map<string, THREE.BufferGeometry>();
  for (const model of scenery.kinds.flatMap((k) => k.models)) {
    const g = new THREE.BoxGeometry(0.6, 2, 0.6).translate(0, 1, 0);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(24 * 3).fill(0.5), 3));
    models.set(model, g);
  }
  const plan = planScenery(scenery, seededRng(5), 120);
  const batch = buildScenery(models, plan, scenery);
  batch.updateMatrixWorld(true);
  return { plan, batch, shadows: batch.children[0] as THREE.BatchedMesh };
}

const WebGl = { isWebGPURenderer: false } as unknown as THREE.WebGLRenderer;
const drawn = (batch: THREE.BatchedMesh, camera: THREE.Camera): number => {
  batch.onBeforeRender(WebGl, new THREE.Scene(), camera, batch.geometry, batch.material, null!);
  const drawing = batch as unknown as Record<"_multiDrawCount", number>;
  return drawing["_multiDrawCount"];
};
/** What looking at every single piece would find. */
const inView = (batch: THREE.BatchedMesh, camera: THREE.OrthographicCamera, count: number): number => {
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const m = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  let seen = 0;
  for (let id = 0; id < count; id++) {
    batch.getMatrixAt(id, m);
    batch.getBoundingSphereAt(batch.getGeometryIdAt(id), sphere);
    if (frustum.intersectsSphere(sphere.applyMatrix4(m))) seen++;
  }
  return seen;
};

describe("scenery near the picture", () => {
  it("knows where the camera looks", () => {
    const at = sight(cameraAt(12, -7));
    expect(at.x).toBeCloseTo(12);
    expect(at.z).toBeCloseTo(-7);
    expect(at.r).toBeGreaterThan(12);
    expect(at.r).toBeLessThan(30);
  });

  it("draws exactly what looking at every piece would, wherever the hero goes", () => {
    const { plan, batch, shadows } = woods();
    const casts = plan.filter((p) => p.height >= 0.5 && !p.model.startsWith("Grass")).length;
    const places = Array.from({ length: 40 }, (_, k) => cameraAt(k * 2.7 - 50, 30 * Math.sin(k / 5)));
    const wanted = places.map((camera) => [
      inView(batch, camera, plan.length),
      inView(shadows, camera, casts),
    ]);
    expect(places.map((camera) => [drawn(batch, camera), drawn(shadows, camera)])).toEqual(wanted);
    expect(Math.max(...wanted.map(([pieces]) => pieces))).toBeGreaterThan(5);
  });
});
