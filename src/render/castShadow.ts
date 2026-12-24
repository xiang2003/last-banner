import * as THREE from "three";

/**
 * The shadows the light throws on the ground, without a shadow map: whatever stands still is drawn once
 * more, pressed flat along the light (`castMaterial`), and those who move get an ellipse that points the
 * same way (BlobShadows). `castShadows` turns them all.
 */
const cast = new THREE.Vector2();
const uCast = { value: cast };

/** The longest a shadow gets, in metres for each metre of height. */
export const LONGEST = 1.9;
/** Broad daylight, from the left front: how the world is lit when nothing else is said. */
export const PLAIN_LIGHT = { stands: [-4, 10, 6], shade: 0.32 } as const;

const flat = (parameters: THREE.MeshBasicMaterialParameters) =>
  new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    depthWrite: false,
    // Each dot of the ground is darkened once, however many shadows lie on it.
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    ...parameters,
  });

/** For shapes that lie on the ground already. */
export const lyingMaterial = flat({});
/** For things that stand: pressed onto the ground, away from the light. */
export const castMaterial = flat({ side: THREE.DoubleSide });
castMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uCast = uCast;
  shader.vertexShader = `uniform vec2 uCast;\n${shader.vertexShader}`.replace(
    "#include <project_vertex>",
    /* glsl */ `
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        mvPosition = batchingMatrix * mvPosition;
      #endif
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 lies = modelMatrix * mvPosition;
      lies.xz += max(lies.y, 0.0) * uCast;
      lies.y = 0.015;
      mvPosition = viewMatrix * lies;
      gl_Position = projectionMatrix * mvPosition;`,
  );
};
castMaterial.customProgramCacheKey = () => "cast";

/** Metres along the ground for each metre of height, away from a light standing at (x, y, z). */
export function thrown(x: number, y: number, z: number, into = new THREE.Vector2()): THREE.Vector2 {
  // (Longer than they would be: seen from above, true ones hardly show.)
  into.set(-x, -z).multiplyScalar(1.5 / Math.max(0.1, y));
  return into.clampLength(0, LONGEST);
}

/** Every shadow from now on: thrown by a light standing at (x, y, z), `shade` (0–1) dark. */
export function castShadows(x: number, y: number, z: number, shade: number): void {
  thrown(x, y, z, cast);
  lyingMaterial.opacity = castMaterial.opacity = shade;
}
castShadows(...PLAIN_LIGHT.stands, PLAIN_LIGHT.shade);

/** Which way shadows lie now, for those drawn as ellipses. */
export const castNow = (): Readonly<THREE.Vector2> => cast;
