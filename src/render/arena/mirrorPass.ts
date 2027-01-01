import type * as THREE from "three";
import { SIGN_LAYER } from "../signLayer";

/**
 * Draw `scene` with a floor (y = 0) that is a mirror: first upside down whatever is seen in it, then
 * everything as it is over that, so that a floor one can look through shows it. `seen`: the scene's own
 * children that throw a reflection (its lights shine in the mirror as well). `turned` is told when the
 * world is upside down, and when it is not any more.
 */
export function drawMirrored(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  seen: ReadonlySet<THREE.Object3D>,
  turned?: (over: boolean) => void,
): void {
  const hidden = scene.children.filter(
    (child) => child.visible && !seen.has(child) && !(child as THREE.Light).isLight,
  );
  for (const child of hidden) child.visible = false;
  // (The world is turned over, not the eye: faces keep their front, and light falls from where it should.)
  scene.scale.y = -1;
  const signs = camera.layers.isEnabled(SIGN_LAYER);
  camera.layers.disable(SIGN_LAYER);
  turned?.(true);
  renderer.render(scene, camera);
  turned?.(false);
  if (signs) camera.layers.enable(SIGN_LAYER);
  scene.scale.y = 1;
  for (const child of hidden) child.visible = true;
  // A background would be painted over what is there already.
  const { background } = scene;
  scene.background = null;
  renderer.autoClear = false;
  renderer.clear(false, true, true);
  renderer.render(scene, camera);
  renderer.autoClear = true;
  scene.background = background;
}
