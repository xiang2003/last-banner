import * as THREE from "three";

/** So high they lie over the ground (m). */
const LIES = 0.055;

/**
 * Rings lying on the ground, each dark all the way round and bright for a share of it (how much is left of
 * something, or how near). One draw call for all of them; what is not laid in a frame is not drawn.
 */
export class Rings {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** Place (x, z), radius (m), share; colour and strength. */
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly ink: THREE.InstancedBufferAttribute;
  private readonly color = new THREE.Color();
  private n = 0;

  constructor(private readonly most: number) {
    const square = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = square.index;
    geometry.setAttribute("position", square.getAttribute("position"));
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.ink = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    geometry.setAttribute("aPlace", this.place);
    geometry.setAttribute("aInk", this.ink);
    geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          attribute vec4 aPlace, aInk;
          varying vec2 vAt;
          varying vec4 vInk;
          varying float vRadius, vShare;
          void main() {
            vAt = position.xz * aPlace.z;
            vInk = aInk;
            vRadius = aPlace.z;
            vShare = aPlace.w;
            vec3 at = vec3(aPlace.x + vAt.x, ${LIES.toFixed(3)}, aPlace.y + vAt.y);
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt;
          varying vec4 vInk;
          varying float vRadius, vShare;
          void main() {
            float d = vRadius - length(vAt);
            if (d < 0.0 || d > 0.11) discard;
            // From the far side round, as a clock goes; what is gone of it stays dark.
            float turn = fract(atan(vAt.x, -vAt.y) / 6.28318 + 1.0);
            gl_FragColor = turn < vShare ? vInk : vec4(0.05, 0.04, 0.08, 0.45 * vInk.a);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.n = 0;
  }

  put(x: number, z: number, radius: number, share: number, color: number, strength = 0.9): void {
    if (this.n >= this.most) return;
    this.place.setXYZW(this.n, x, z, radius, share);
    // (As it is to be seen: nothing is done to it on its way to the screen.)
    const { r, g, b } = this.color.setHex(color, THREE.LinearSRGBColorSpace);
    this.ink.setXYZW(this.n++, r, g, b, strength);
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.place.needsUpdate = this.ink.needsUpdate = true;
  }
}
