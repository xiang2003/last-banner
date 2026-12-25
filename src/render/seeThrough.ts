import * as THREE from "three";
import { CONFIG } from "../config";

/**
 * Crowns that stand between the camera and the fight round the hero let it through: some of their dots are
 * left out. Which: those that hide ground within `REACH` of the hero (measured along the line of sight).
 */
const REACH = 6.5;
/** Only what is higher than this (m) is ever left out: trunks and bushes stay whole. */
const FROM = 1.1;

const uSight = {
  value: new THREE.Vector3(0, 0, 1 / Math.tan((CONFIG.cameraPitchDeg * Math.PI) / 180)),
};

/** The hero stands at (x, z) now. */
export function keepInSight(x: number, z: number): void {
  uSight.value.x = x;
  uSight.value.y = z;
}

/**
 * Let `material` (of a batch, of instances or of a single mesh) be seen through where it hides ground within
 * `reach` (m) of the hero: a short reach for what is worth looking at itself.
 */
export function seeThrough(material: THREE.Material, reach = REACH): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSight = uSight;
    shader.vertexShader = `varying vec3 vStands;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
      vec4 stands = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        stands = batchingMatrix * stands;
      #endif
      #ifdef USE_INSTANCING
        stands = instanceMatrix * stands;
      #endif
      vStands = (modelMatrix * stands).xyz;`,
    );
    shader.fragmentShader = `uniform vec3 uSight;\nvarying vec3 vStands;\n${shader.fragmentShader}`.replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
      if (vStands.y > ${FROM.toFixed(1)}) {
        float hides = distance(vec2(vStands.x, vStands.z - vStands.y * uSight.z), uSight.xy) / ${reach.toFixed(1)};
        vec2 dot2 = mod(floor(gl_FragCoord.xy), 2.0);
        if (hides < 1.0 && dot2.x == dot2.y) discard;
        if (hides < 0.7 && dot2.x < 0.5) discard;
      }`,
    );
  };
  material.customProgramCacheKey = () => `see-through ${reach}`;
}
