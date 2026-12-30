import * as THREE from "three";
import { ARENA } from "../../content/arena";
import { CROWN_OF_LAUREL, PRIZE_ICONS } from "../../content/arenaIcons";
import type { ScriptedId } from "../../content/stageEnemies";
import { ENEMIES } from "../../content/enemies";
import { yawToward } from "../../game/angles";
import type { Arena, Gate } from "../../game/arena/Arena";
import type { EnemyModels } from "../EnemyModels";
import { drawArc, groundRing, lightMaterial, type GroundRing } from "../groundLight";
import { markerSprite } from "../markers";

/** The light they stand in. */
const COLD = 0x7fc8dc;
const GLOW = 0x2f6c84;
const GOLD = 0xffcf6a;
/** How far the prize floats over its plate (m). */
const FLOATS = 0.95;

type Figure = NonNullable<ReturnType<EnemyModels["double"]>>;

interface Place {
  /** A plate to stand on, how far one has decided, and what is to be won. */
  plate: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  rim: GroundRing;
  share: GroundRing;
  prizes: Map<string, THREE.Sprite>;
  /** Where they rise: a pool of light each. */
  pools: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  rings: GroundRing[];
}

const disc = () => new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);

function newPlace(): Place {
  const plate = new THREE.Mesh(
    disc(),
    new THREE.MeshBasicMaterial({ color: 0x2c2415, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  plate.renderOrder = -2;
  const rim = groundRing(0.9, 0.55);
  const share = groundRing(0.78, 1);
  rim.material.color.setHex(0xb08a44);
  share.material.color.setHex(0xfff0b0);
  const pools = [0, 1].map(() => {
    const pool = new THREE.Mesh(disc(), lightMaterial(0.2));
    pool.material.color.setHex(COLD);
    pool.renderOrder = -2;
    return pool;
  });
  const rings = [0, 1].map(() => {
    const ring = groundRing(0.92, 0.7);
    ring.material.color.setHex(COLD);
    return ring;
  });
  return { plate, rim, share, prizes: new Map(), pools, rings };
}

/** Whoever may be fought next: dark figures rising out of the mirror, a plate before each, and over it the prize. */
export class GatesView {
  /** The figures are seen in the floor too; the plates are part of it. */
  readonly figures = new THREE.Group();
  readonly group = new THREE.Group();
  private readonly places = [newPlace(), newPlace()];
  private readonly cast = new Map<ScriptedId, Figure>();
  private last = 0;

  constructor(
    private readonly arena: Arena,
    private readonly models: EnemyModels,
  ) {
    for (const { plate, rim, share, pools, rings } of this.places)
      this.group.add(plate, rim, share, ...pools, ...rings);
  }

  private figure(id: ScriptedId): Figure | null {
    const known = this.cast.get(id);
    if (known) return known;
    // (Dark still, with the light of the mirror on them.)
    const made = this.models.double(id, GLOW, "idle", { solid: 0.82, shade: 0x9db2c6 });
    if (!made) return null;
    made.action.play();
    this.cast.set(id, made);
    this.figures.add(made.object);
    return made;
  }

  update(now: number, hx: number, hz: number): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const { gates, gatesAt, faced } = this.arena;
    for (const { object } of this.cast.values()) object.visible = false;
    const up = Math.min(1, Math.max(0, (now - gatesAt) / ARENA.gate.rise));
    this.places.forEach((place, k) => {
      const gate = gates.at(k);
      const { plate, rim, share } = place;
      plate.visible = rim.visible = share.visible = gate !== undefined;
      for (const [n, pool] of place.pools.entries())
        pool.visible = place.rings[n].visible = gate !== undefined && n < Math.max(1, gate.foes.length);
      for (const sprite of place.prizes.values()) sprite.visible = false;
      if (gate) this.draw(place, gate, up, gate === faced, now, dt, hx, hz);
    });
  }

  private draw(
    place: Place,
    gate: Gate,
    up: number,
    faced: boolean,
    now: number,
    dt: number,
    hx: number,
    hz: number,
  ): void {
    const { plate, rim, share, prizes, pools, rings } = place;
    const n = gate.foes.length;
    const size = ARENA.gate.plate * up;
    plate.position.set(gate.plateX, 0.03, gate.plateZ);
    rim.position.set(gate.plateX, 0.05, gate.plateZ);
    share.position.set(gate.plateX, 0.055, gate.plateZ);
    plate.scale.setScalar(size || 1e-3);
    rim.scale.setScalar(size || 1e-3);
    share.scale.setScalar((size || 1e-3) * 0.98);
    rim.material.color.setHex(faced ? GOLD : 0xb08a44);
    rim.material.opacity = faced ? 0.85 + 0.15 * Math.sin(now * 7) : 0.5;
    drawArc(share, gate.share);

    const prize = gate.prize ?? "last";
    let sprite = prizes.get(prize);
    if (!sprite) {
      sprite = markerSprite(gate.prize ? PRIZE_ICONS[gate.prize] : CROWN_OF_LAUREL, 1);
      prizes.set(prize, sprite);
      this.group.add(sprite);
    }
    sprite.visible = up >= 1;
    sprite.position.set(
      gate.plateX,
      FLOATS + Math.sin(now * 2.6 + gate.x) * 0.08 + (faced ? 0.2 : 0),
      gate.plateZ,
    );

    for (let k = 0; k < Math.max(1, n); k++) {
      const x = gate.x + (k - (n - 1) / 2) * 2 * ARENA.gate.pair * (n > 1 ? 1 : 0);
      const wide = n > 0 ? 0.55 + ENEMIES[gate.foes[k]].radius : 1.1;
      pools[k].position.set(x, 0.035, gate.z);
      rings[k].position.set(x, 0.045, gate.z);
      pools[k].scale.setScalar(wide * up || 1e-3);
      rings[k].scale.setScalar(wide * (up + 0.35 * (1 - up)) || 1e-3);
      pools[k].material.opacity = (faced ? 0.34 : 0.2) + 0.04 * Math.sin(now * 3 + x);
      rings[k].material.opacity = faced ? 0.95 : 0.55;
      if (n === 0) continue;
      const id = gate.foes[k];
      const figure = this.figure(id);
      if (!figure) continue;
      const { object, mixer } = figure;
      const { scale } = ENEMIES[id];
      object.visible = true;
      object.position.set(x, 0, gate.z);
      object.rotation.y = yawToward(hx - x, hz - gate.z);
      // Up out of the floor, thin as a line at first.
      object.scale.set(scale * (0.2 + 0.8 * up), scale * up || 1e-3, scale);
      mixer.update(dt);
    }
  }
}
