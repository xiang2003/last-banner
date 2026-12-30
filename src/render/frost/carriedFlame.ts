import * as THREE from "three";
import type { Secrets } from "../../game/Secrets";
import { firelight, Flames, flicker, type Fire } from "../camp/fires";
import { drawArc, groundRing } from "../groundLight";
import { cinder, dyed, flat, joined } from "./shapes";

/** Older than every other fire here, and brighter. */
const FLAMES = [0xff8a2c, 0xffc24a, 0xffe894, 0xffffff] as const;
const STONE = 0x6c7686;
const STEP = 0x59626f;
const SNOW = 0xe6f0fa;
/** Height of the altar's bowl, and of the one it burns in out there (m). */
const ALTAR = 0.86;
const BOWL = 0.42;

const solid = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** Two steps and a bowl, snowed in: nobody has been here for a thousand years. */
const altar = () =>
  joined([
    dyed(new THREE.CylinderGeometry(1, 1.12, 0.2, 8).translate(0, 0.1, 0), STEP),
    dyed(new THREE.CylinderGeometry(0.66, 0.76, 0.24, 8).translate(0, 0.32, 0), STONE),
    dyed(new THREE.CylinderGeometry(0.52, 0.28, 0.42, 8).translate(0, 0.65, 0), STONE),
    dyed(flat(new THREE.TorusGeometry(0.5, 0.06, 4, 8)).translate(0, ALTAR, 0), STEP),
    dyed(new THREE.ConeGeometry(0.42, 0.12, 7).translate(0, ALTAR + 0.02, 0), SNOW),
    dyed(new THREE.CylinderGeometry(0.3, 0.42, 0.06, 6).translate(-0.72, 0.22, 0.28), SNOW),
    dyed(new THREE.CylinderGeometry(0.2, 0.34, 0.06, 6).translate(0.66, 0.22, -0.42), SNOW),
  ]);

/** A bowl of stones in the middle of ground that has not seen snow for as long. */
function hearth(): THREE.BufferGeometry {
  const parts = [dyed(new THREE.CylinderGeometry(0.46, 0.3, BOWL, 7).translate(0, BOWL / 2, 0), STEP)];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const size = 0.2 + 0.07 * Math.sin(k * 2.7);
    const stone = new THREE.DodecahedronGeometry(size).rotateY(k);
    parts.push(dyed(stone.translate(Math.cos(a) * 1.05, size * 0.5, Math.sin(a) * 1.05), STONE));
  }
  return joined(parts);
}

/** One of the flame's two places: its altar (`home`), and where it has burnt all the time. */
export function flameSite(
  root: THREE.Group,
  home: boolean,
  color: number,
): { ember: THREE.Mesh; lit: THREE.Object3D } {
  const place = new THREE.Mesh(home ? altar() : hearth(), solid());
  const ember = new THREE.Mesh(flat(new THREE.RingGeometry(1.3, 1.4, 36)), cinder(color, 0.5));
  ember.position.y = 0.03;
  const lit = new THREE.Group();
  if (!home) {
    const bare = new THREE.Mesh(flat(new THREE.CircleGeometry(2.1, 13)), cinder(0x4d463e, 0.55));
    bare.position.y = 0.012;
    bare.renderOrder = -2;
    root.add(bare);
  }
  if (home) {
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(1.24, 1.42, 40)), cinder(color, 0.9));
    ring.position.y = 0.03;
    lit.add(ring);
  }
  root.add(place, ember, lit);
  return { ember, lit };
}

/**
 * 千年不滅火: it burns far out in the snow, then over the shoulder of whoever carries it, smaller the longer
 * he is out in the cold, and at last on its altar.
 */
export class CarriedFlame {
  readonly object = new THREE.Group();
  private readonly fire: Fire = { x: 0, y: 0, z: 0, size: 0 };
  private readonly flames = new Flames([this.fire]);
  private readonly light = firelight(0, 0, 1, 0xffa040, 0.3);
  /** What is left of it, round the hero's feet. */
  private readonly left = groundRing(0.88, 1);

  constructor() {
    this.flames.burn(FLAMES);
    this.left.material = cinder(0xffb43c, 0.9);
    this.object.add(this.flames.mesh, this.light, this.left);
    this.object.visible = false;
  }

  /** `home`: where its altar is; null: this secret is no flame. */
  show(s: Secrets, home: readonly [number, number] | null, hx: number, hz: number, now: number): void {
    this.object.visible = home !== null;
    if (!home) return;
    const { fire } = this;
    if (s.hasKey) {
      fire.x = hx - 0.5;
      fire.y = 1.45 + 0.07 * Math.sin(now * 3);
      fire.z = hz - 0.1;
      fire.size = 0.2 + 0.3 * s.glow;
    } else if (s.solved) {
      [fire.x, fire.z] = home;
      fire.y = ALTAR - 0.02;
      fire.size = 1;
    } else {
      fire.x = s.keyX;
      fire.y = BOWL - 0.04;
      fire.z = s.keyZ;
      fire.size = 0.95;
    }
    const reach = (s.hasKey ? 1.6 : 3.4) * flicker(now);
    this.light.position.set(fire.x, 0.034, fire.z);
    this.light.scale.setScalar(reach);
    this.left.visible = s.hasKey && s.glow < 1;
    if (this.left.visible) {
      this.left.position.set(hx, 0.05, hz);
      this.left.scale.set(0.95, 1, 0.95);
      drawArc(this.left, s.glow);
    }
    this.flames.update(now);
  }
}
