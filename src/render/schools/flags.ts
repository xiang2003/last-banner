import * as THREE from "three";
import { FLAGS } from "../../content/schools";
import type { Flags } from "../../game/schools/Flags";
import { bannerTexture } from "../bannerCloth";
import { clothGeometry } from "../BannerView";
import { ball, rod } from "../camp/solids";
import { merged } from "../den/kit";
import { COMMON } from "../vfx/shaders";
import { many, plain, popped, show, type SchoolScene } from "./scene";

const POLE = 2.2;
const GOLD = 0xf5b92c;
/** Half as wide as a cord looks on the ground (m); it runs out to the next flag in so long (s). */
const HALF = 0.3;
const RUNS = 0.22;
/** Corners: four for each cord, one at each flag for the ground between them. */
const CORDS = FLAGS.most * 4;
const CORNERS = CORDS + FLAGS.most;

/** 旗陣: the flags (the player's own, once one is sewn), the cords between them, and the ground they close round. */
export class FlagsScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly poles = many(
    merged([
      rod(0.06, POLE, 0, 0, 0, 0x6a4a2c),
      ball(0.1, 0, POLE + 0.05, 0, 0xffe27a, 0),
      rod(0.2, 0.08, 0, 0, 0, 0x5c4a38),
    ]),
    plain(),
    FLAGS.most,
  );
  private readonly cloth = many(
    clothGeometry().scale(0.72, 0.72, 1),
    new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide }),
    FLAGS.most,
  );
  private readonly own = many(
    new THREE.PlaneGeometry(0.92, 1.25).translate(0.46, -0.625, 0),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }),
    FLAGS.most,
  );
  private readonly place = new THREE.BufferAttribute(new Float32Array(CORNERS * 3), 3);
  /** Along the cord (m), across it (-1–1), its length (m), cord (0) or ground (1). */
  private readonly look = new THREE.BufferAttribute(new Float32Array(CORNERS * 4), 4);
  private readonly light: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly dummy = new THREE.Object3D();

  constructor(
    private readonly rule: Flags,
    /** The banner of whoever fights here, or null. */
    private readonly sewn: () => string | null,
  ) {
    const shape = new THREE.BufferGeometry();
    this.place.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute("position", this.place);
    shape.setAttribute("aLook", this.look);
    shape.setIndex(new THREE.BufferAttribute(new Uint16Array(FLAGS.most * 6 + (FLAGS.most - 2) * 3), 1));
    this.light = new THREE.Mesh(shape, cordMaterial());
    this.light.frustumCulled = false;
    this.light.renderOrder = 0.3;
    this.group.add(this.light, this.poles, this.cloth, this.own);
  }

  update(now: number): void {
    const { rule, poles, dummy } = this;
    const { flags } = rule;
    const own = bannerTexture(this.sewn());
    const cloth = own ? this.own : this.cloth;
    if (own) {
      const material = this.own.material as THREE.MeshBasicMaterial;
      if (material.map !== own) {
        material.map = own;
        material.needsUpdate = true;
      }
    }
    flags.forEach(({ x, z, age }, k) => {
      const pop = popped(age);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, pop, 1);
      dummy.position.set(x, 0, z);
      dummy.updateMatrix();
      poles.setMatrixAt(k, dummy.matrix);
      const sway = now * 2.8 + x * 1.3 + z;
      dummy.position.y = (POLE - 0.06) * pop;
      dummy.rotation.set(0, Math.sin(sway) * 0.35, Math.sin(sway * 1.7) * 0.05);
      dummy.scale.setScalar(pop);
      dummy.updateMatrix();
      cloth.setMatrixAt(k, dummy.matrix);
    });
    show(poles, flags.length);
    show(this.cloth, own ? 0 : flags.length);
    show(this.own, own ? flags.length : 0);
    this.span(now);
  }

  /** The cords lie where the flags stand now. */
  private span(now: number): void {
    const { place, look, light } = this;
    const { cords, flags, closed } = this.rule;
    const index = light.geometry.index!;
    let n = 0;
    cords.forEach(({ a, b }, k) => {
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const out = Math.min(1, Math.min(a.age, b.age) / RUNS);
      const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
      const at = k * 4;
      for (let c = 0; c < 4; c++) {
        const far = c > 1 ? long * out : 0;
        const side = c === 0 || c === 3 ? -1 : 1;
        place.setXYZ(at + c, a.x + dx * far - dz * HALF * side, 0.05, a.z + dz * far + dx * HALF * side);
        look.setXYZW(at + c, far, side, long, 0);
      }
      for (const c of [0, 1, 2, 0, 2, 3]) index.setX(n++, at + c);
    });
    if (closed) {
      flags.forEach(({ x, z }, k) => {
        place.setXYZ(CORDS + k, x, 0.03, z);
        look.setXYZW(CORDS + k, x, z, 0, 1);
      });
      const round = flags.map(({ x, z }) => new THREE.Vector2(x, z));
      for (const face of THREE.ShapeUtils.triangulateShape(round, []))
        for (const c of face) index.setX(n++, CORDS + c);
    }
    light.geometry.setDrawRange(0, n);
    light.visible = n > 0;
    light.material.uniforms.uTime.value = now;
    place.needsUpdate = look.needsUpdate = index.needsUpdate = true;
  }
}

function cordMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uCrowd: { value: 0 },
      uFloor: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLook;
      varying vec4 vLook;
      void main() {
        vLook = aLook;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec4 vLook;
      void main() {
        if (vLook.w > 0.5) {
          // Thin lines drift over the ground they hold.
          float drift = fract((vLook.x + vLook.y * 0.6) * 0.42 - uTime * 0.22);
          gl_FragColor = vec4(1.0, 0.86, 0.42, 0.07 + 0.13 * step(drift, 0.16));
          return;
        }
        // Two strands wound round each other, and light that runs along them.
        float wind = sin(vLook.x * 5.2 - uTime * 7.0);
        float strand = min(abs(vLook.y - wind * 0.42), abs(vLook.y + wind * 0.42));
        float lit = step(strand, 0.24);
        float glow = 1.0 - abs(vLook.y);
        float runs = step(fract(vLook.x * 0.22 - uTime * 1.3), 0.14);
        float a = max(lit * 0.95, 0.3 * step(0.35, glow));
        gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.22), vec3(1.0, 0.98, 0.8), max(runs, lit * 0.45)), a);
      }`,
  });
}
