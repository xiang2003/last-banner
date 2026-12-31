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
  /** 苦行: a crown of thorns; its value is how much of it glows (0–1). */
  thorns: 3,
  /** 血戰: blood that beats round him; its value is how deep he is in (1–3). */
  blood: 4,
  /** 輪盤: a ring of fire; its value is how high it burns (0–1). */
  flames: 5,
  /** 滾雷: how far the blast will reach; its value is how near it is (0–1). */
  fuse: 6,
  /** 縫屍: how long it holds yet; its value is the share of it (0–1). */
  holds: 7,
  /** 影舞: where the two would turn together; its value is whether they would (0 or 1). */
  meet: 8,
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
      const vec4 NONE = vec4(0.0);
      /** What goes round him: thorns, blood, fire. */
      vec4 hoop(float r, float turn) {
        if (vLook.y > 4.5) {
          // Tongues of flame that lick outward and flicker.
          float lick = noise(vec2(turn * 34.0, uTime * 5.0)) * 0.6 + noise(vec2(turn * 80.0 + 7.0, uTime * 9.0)) * 0.4;
          float f = (r - 0.8) / (0.05 + 0.15 * lick * vLook.z);
          float inner = smoothstep(0.55, 0.8, r) * step(r, 0.8);
          if (f > 1.0 || (f < 0.0 && inner <= 0.0)) return NONE;
          vec3 fire = mix(vec3(1.0, 0.94, 0.55), vec3(0.95, 0.3, 0.08), bands(clamp(f, 0.0, 1.0), 4.0));
          return f < 0.0 ? vec4(0.95, 0.4, 0.1, 0.32 * inner * vLook.z) : vec4(fire, 0.95 * vLook.z);
        }
        if (vLook.y > 3.5) {
          // It beats, the harder the deeper he is in; and runs out in points.
          float deep = vLook.z;
          float beat = pow(max(0.0, sin(uTime * (3.0 + 2.2 * deep))), 6.0);
          float points = abs(fract(turn * 9.0 + uTime * 0.05 * deep) - 0.5) * 2.0;
          float edge = 0.66 + 0.06 * beat + (0.06 + 0.07 * deep) * pow(points, 3.0);
          float line = 0.05 + 0.03 * deep;
          if (r > edge || r < edge - line - 0.16) return NONE;
          float lit = step(edge - line, r);
          // (Rose, as all blood that is not the enemy's doing: their warnings alone are crimson.)
          vec3 rose = mix(vec3(0.58, 0.19, 0.36), vec3(1.0, 0.4, 0.53), lit);
          return vec4(mix(rose, vec3(1.0, 0.71, 0.75), beat * lit * 0.8), mix(0.22, 0.9, lit) * (0.5 + 0.17 * deep));
        }
        // A twisted band with thorns to both sides, lit from the top on.
        float at = fract(turn + 0.25);
        float wind = 0.035 * sin(turn * TAU * 9.0);
        float thorn = 1.0 - abs(fract(turn * 14.0) - 0.5) * 2.0;
        float out1 = 0.8 + wind + 0.06 + 0.13 * step(0.72, thorn) * (thorn - 0.72) / 0.28;
        float in1 = 0.8 + wind - 0.06;
        if (r > out1 || r < in1) return NONE;
        float lit = step(at, vLook.z);
        float full = step(0.999, vLook.z) * (0.5 + 0.5 * sin(uTime * 14.0));
        vec3 wood = vec3(0.32, 0.17, 0.11);
        vec3 glow = mix(vec3(0.9, 0.5, 0.2), vec3(1.0, 0.9, 0.52), max(vLook.z * 0.75, full));
        return vec4(mix(wood, glow, lit), mix(0.55, 0.96, lit));
      }
      /** What tells how long something lasts, or how far it will reach. */
      vec4 warning(float r, float turn) {
        if (vLook.y > 7.5) {
          float lit = vLook.z;
          float petal = 0.84 + 0.12 * cos(turn * TAU * 5.0 + uTime * 2.2);
          float line = step(petal - 0.12, r) * step(r, petal);
          float glow = lit * 0.24 * step(r, petal);
          if (line + glow <= 0.0) return NONE;
          return vec4(mix(vec3(0.5, 0.34, 0.86), vec3(1.0, 0.62, 0.86), lit), max(line * mix(0.4, 0.95, lit), glow));
        }
        if (vLook.y > 6.5) {
          if (r < 0.82) return NONE;
          float lit = step(fract(turn + 0.25), vLook.z);
          // (Stitches across it.)
          float stitch = step(fract(turn * 26.0), 0.3) * step(0.88, r) * step(r, 0.95);
          return vec4(mix(mix(vec3(0.1, 0.16, 0.08), vec3(0.62, 0.92, 0.42), lit), vec3(0.95, 0.92, 0.8), stitch), mix(0.34, 0.92, lit));
        }
        // The blast's edge in dashes, and a front that runs out to it as the fuse burns down.
        float near = vLook.z;
        float dash = step(fract(turn * 22.0 + uTime * 0.12), 0.62) * step(0.95, r);
        float front = step(near - 0.05, r) * step(r, near);
        float fill = step(r, near) * (0.1 + 0.1 * step(0.5, fract(uTime * (2.0 + 7.0 * near))));
        float a = max(max(dash * 0.85, front * 0.8), fill);
        if (a <= 0.0) return NONE;
        return vec4(mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.86, 0.42), max(dash * 0.4, front)), a);
      }
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float turn = atan(vP.y, vP.x) / TAU;
        if (vLook.y > 2.5) {
          gl_FragColor = vLook.y > 5.5 ? warning(r, turn) : hoop(r, turn);
          return;
        }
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
