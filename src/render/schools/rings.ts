import * as THREE from "three";
import { COMMON } from "../vfx/shaders";

/** What a ring on the ground stands for. */
export const RING = {
  /** 守誓: a holy ground; its value is how plain it is (0–1). */
  holy: 0,
  /** 居合: three strokes round his feet; its value is how many of them are filled. */
  notches: 1,
  /** 酒宴: the time he has left; its value is the share of it (0–1). */
  time: 2,
} as const;

/** Rings of light on the ground, drawn in one go. */
export class Rings {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;

  constructor(most: number) {
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2);
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index;
    shape.setAttribute("position", flat.getAttribute("position"));
    shape.setAttribute("aAt", this.at);
    shape.setAttribute("aLook", this.look);
    shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, ringMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 0.3;
  }

  begin(now: number): void {
    this.mesh.geometry.instanceCount = 0;
    this.mesh.material.uniforms.uTime.value = now;
  }

  add(x: number, z: number, r: number, kind: number, value: number): void {
    const n = this.mesh.geometry.instanceCount++;
    this.at.setXYZW(n, x, z, r, kind);
    this.look.setXY(n, value, n * 1.7);
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}

function ringMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uCrowd: { value: 0 },
      uFloor: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aAt;    // x, z, radius (m), which ring (RING)
      attribute vec2 aLook;  // its value, seed
      varying vec2 vP;
      varying vec4 vLook;
      void main() {
        vP = position.xz;
        vLook = vec4(aAt.zw, aLook);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.x + vP.x * aAt.z, 0.034, aAt.y + vP.y * aAt.z, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP;
      varying vec4 vLook;
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float turn = atan(vP.y, vP.x) / TAU;
        if (vLook.y > 1.5) {
          // It runs out from the top, the way a clock does; its end foams.
          float at = fract(turn + 0.25);
          float left = vLook.z - at;
          if (r < 0.84) discard;
          float foam = step(0.0, left) * step(left, 0.035);
          float lit = step(0.0, left);
          vec3 ale = mix(vec3(0.2, 0.12, 0.05), vec3(1.0, 0.72, 0.22), lit);
          gl_FragColor = vec4(mix(ale, vec3(1.0, 0.97, 0.88), foam), mix(0.34, 0.95, lit));
          return;
        }
        if (vLook.y > 0.5) {
          // Three strokes round his feet, filled one after the other.
          float at = fract(turn + 0.25) * 3.0;
          float f = (fract(at) - 0.09) / 0.82;
          if (r < 0.8 || f < 0.0 || f > 1.0) discard;
          float lit = step(floor(at) + f, vLook.z);
          gl_FragColor = vec4(mix(vec3(0.13, 0.2, 0.26), vec3(0.62, 0.97, 1.0), lit), mix(0.4, 0.95, lit));
          return;
        }
        float edge = (1.0 - r) * vLook.x;
        float rim = step(edge, 0.15);
        float inner = step(abs(edge - 0.62), 0.05);
        // Signs between the two lines, going slowly round.
        float sign = step(0.24, edge) * step(edge, 0.5) * step(fract(turn * 20.0 + uTime * 0.12), 0.42);
        // Light wells up from the middle and runs out.
        float wave = smoothstep(0.82, 1.0, 1.0 - abs(fract(r * 1.4 - uTime * 0.5 + vLook.w) - 0.5) * 2.0);
        float a = max(max(rim * 0.9, inner * 0.55), max(sign * 0.6, 0.12 + 0.16 * r * r + 0.12 * wave));
        gl_FragColor = vec4(mix(vec3(0.98, 0.78, 0.34), vec3(1.0, 0.95, 0.72), max(rim, wave * 0.6)), a * vLook.z);
      }`,
  });
}
