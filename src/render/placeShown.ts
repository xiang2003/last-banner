import * as THREE from "three";

type Draws = Pick<THREE.WebGLRenderer, "render">;

let drawing = false;
const place = THREE.Object3D.prototype.updateMatrixWorld;

/**
 * Where a thing is in the world is worked out anew for every picture, three does it for what is hidden, too: and
 * most of what has ever been on a battlefield waits hidden to be used again. While a picture is drawn, groups that
 * nobody sees are left out as a whole; when they are shown again all of it is put where it belongs.
 */
THREE.Object3D.prototype.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean): void {
  // (A hidden bone still moves the skin.)
  if (drawing && !this.visible && !(this as THREE.Bone).isBone) this.matrixWorldNeedsUpdate = true;
  else place.call(this, force);
};

/** From now on `renderer` leaves out what is hidden. */
export function placeOnlyShown(renderer: Draws): void {
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => {
    drawing = true;
    try {
      render(scene, camera);
    } finally {
      drawing = false;
    }
  };
}
