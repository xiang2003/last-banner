import * as THREE from "three";
import { WHEEL } from "../../content/schools";
import { WHEEL_ICONS } from "../../content/schoolIcons";
import { FALLS, type Wheel } from "../../game/schools/Wheel";
import { painted } from "../camp/solids";
import { merged } from "../den/kit";
import { COMMON } from "../vfx/shaders";
import { artShape } from "./artShape";
import { RING, Rings } from "./rings";
import { many, show, TAU, type SchoolScene, type Spot } from "./scene";

const FIELDS = WHEEL.fields.length;
/** The wheel's ring lies between these (m), its pictures on this round; one dot of theirs is so large. */
const [INNER, OUTER] = [1.52, 2.66];
const ROUND = 2.1;
const DOT = 0.078;
/** What each field looks like. */
const COLORS: Readonly<Record<(typeof WHEEL.fields)[number], number>> = {
  blades: 0x8094b4,
  heart: 0x3aa868,
  frost: 0x3a8ce0,
  joker: 0x6a3cb0,
  gold: 0xc88a1c,
  haste: 0x1ca89c,
  fire: 0xd8501c,
  jackpot: 0xe8c040,
};
/** Coins come from so high (m). */
const HIGH = 8;

/** 輪盤: the wheel on the ground round him with the needle in it, the ring of fire and the coins. */
export class WheelScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly disc: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly pictures: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly turn = { value: 0 };
  private readonly coins = many(
    merged([
      painted(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 10), 0xe09a1c),
      painted(new THREE.CylinderGeometry(0.22, 0.22, 0.11, 10), 0xffe27a),
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    WHEEL.gold.coins * 2,
  );
  private readonly rings = new Rings(1);
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Wheel) {
    this.disc = new THREE.Mesh(
      new THREE.PlaneGeometry(OUTER * 2, OUTER * 2).rotateX(-Math.PI / 2),
      discMaterial(this.turn),
    );
    this.pictures = new THREE.Mesh(pictureShape(), pictureMaterial(this.turn));
    for (const mesh of [this.disc, this.pictures]) mesh.frustumCulled = false;
    this.disc.renderOrder = 0.28;
    this.group.add(this.disc, this.pictures, this.rings.mesh, this.coins);
  }

  update(now: number, { x, z }: Spot): void {
    const { rule, disc, pictures, rings, coins, dummy } = this;
    this.turn.value = rule.turn;
    disc.position.set(x, 0.032, z);
    pictures.position.set(x, 0, z);
    const { uNeedle, uGiven, uSlow, uTime } = disc.material.uniforms;
    uTime.value = now;
    uNeedle.value = rule.needle;
    uGiven.value = rule.given ? rule.at : -1;
    // (It lights up as it runs down.)
    uSlow.value = Math.min(1, Math.max(0, (rule.clock - WHEEL.runs) / 0.5));
    rings.begin(now);
    if (rule.burns > 0) rings.add(x, z, WHEEL.fire.radius, RING.flames, Math.min(1, rule.burns / 0.7));
    let n = 0;
    for (const coin of rule.coins) {
      if (coin.left > FALLS || n >= WHEEL.gold.coins * 2) continue;
      dummy.position.set(coin.x, 0.1 + (coin.left / FALLS) * HIGH, coin.z);
      dummy.rotation.set(now * 14 + n, n * 2.1, 0.4);
      dummy.updateMatrix();
      coins.setMatrixAt(n++, dummy.matrix);
    }
    show(coins, n);
  }
}

/** All eight pictures in one shape; each corner knows which field it belongs to. */
function pictureShape(): THREE.BufferGeometry {
  return merged(
    WHEEL.fields.map((field, k) => {
      const shape = artShape(WHEEL_ICONS[field], DOT);
      const of = new Float32Array(shape.attributes.position.count).fill(k);
      return shape.setAttribute("aField", new THREE.BufferAttribute(of, 1));
    }),
  );
}

/** They go round with the wheel and stay upright. */
function pictureMaterial(turn: { value: number }): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTurn = turn;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aField;\nuniform float uTurn;")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
float way = uTurn + aField * ${(TAU / FIELDS).toFixed(6)};
transformed += vec3(cos(way) * ${ROUND.toFixed(2)}, 0.3, sin(way) * ${ROUND.toFixed(2)});`,
      );
  };
  material.customProgramCacheKey = () => "wheel pictures";
  return material;
}

function discMaterial(turn: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uCrowd: { value: 0 },
      uFloor: { value: 0 },
      uTurn: turn,
      uNeedle: { value: 0 },
      uGiven: { value: -1 },
      uSlow: { value: 0 },
      // (As they are written, not as light: the picture takes them as they are.)
      uColors: {
        value: WHEEL.fields.map(
          (field) =>
            new THREE.Vector3(
              ...new THREE.Color().setHex(COLORS[field], THREE.LinearSRGBColorSpace).toArray(),
            ),
        ),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP;
      uniform float uTurn, uNeedle, uGiven, uSlow;
      uniform vec3 uColors[${FIELDS}];
      void main() {
        float r = length(vP);
        // The needle: a point of gold inside the ring.
        vec2 n = vec2(cos(uNeedle), sin(uNeedle));
        float along = dot(vP, n);
        float side = abs(dot(vP, vec2(-n.y, n.x)));
        float point = (${(INNER + 0.24).toFixed(2)} - along) * 0.42;
        if (along > 0.86 && side < point) {
          gl_FragColor = vec4(side < point - 0.09 ? vec3(1.0, 0.95, 0.7) : vec3(0.42, 0.2, 0.05), 1.0);
          return;
        }
        if (r > ${OUTER.toFixed(2)} || r < ${INNER.toFixed(2)}) discard;
        float f = fract((atan(vP.y, vP.x) - uTurn) / TAU + ${(0.5 / FIELDS).toFixed(4)}) * ${FIELDS.toFixed(1)};
        float k = floor(f);
        float line = step(1.0 - 0.14 / r, abs(fract(f) - 0.5) * 2.0);
        float rim = max(step(${(OUTER - 0.1).toFixed(2)}, r), step(r, ${(INNER + 0.08).toFixed(2)}));
        // Studs on the outer rim.
        float stud = step(${(OUTER - 0.1).toFixed(2)}, r) * step(fract(f * 2.0), 0.24);
        float mine = 1.0 - step(0.5, abs(k - uGiven));
        float over = step(-0.5, uGiven);
        float beat = 0.5 + 0.5 * sin(uTime * 22.0);
        vec3 color = uColors[int(k)] * (0.72 + 0.28 * smoothstep(${INNER.toFixed(2)}, ${OUTER.toFixed(2)}, r));
        color = mix(color, vec3(1.0, 0.96, 0.72), mine * (0.2 + 0.35 * beat));
        float a = mix(0.42 + 0.26 * uSlow, mix(0.3, 0.95, mine), over);
        vec3 gold = mix(vec3(0.72, 0.46, 0.14), vec3(1.0, 0.92, 0.6), stud);
        gl_FragColor = vec4(mix(color, gold, max(rim, line)), mix(a, 0.86, max(rim, line * 0.6)));
      }`,
  });
}
