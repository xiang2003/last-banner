import * as THREE from "three";
import type { TableId } from "../../content/den";
import type { HeroId } from "../../content/heroes";
import { atLeastOne } from "../viewFit";
import { CASE, ClawMachine } from "./ClawMachine";
import { DiceTable } from "./DiceTable";
import { Figure, type Load } from "./Figure";
import type { DenSet, Shot } from "./kit";
import { MACHINE, PachinkoBoard } from "./PachinkoBoard";
import { PlushShop } from "./Plush";
import { PusherTable, STAND } from "./PusherTable";
import { PLACE, RaceTrack } from "./RaceTrack";
import { Room } from "./room";

/** The part of the picture nothing lies over, in shares of it from its top left corner. */
export interface Free {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DISTANCE = 60;
/** How fast the picture glides from one table to the next (per second), and from how far off it jumps (m). */
const GLIDES = 5;
const FAR = 25;
/** How fast he and the hero walk over to another table (m/s). */
const WALKS = 9;

/** Where the two of them stand at each table, and at the race's finish: x, z, and where they look (radians). */
const PLACES: Readonly<
  Record<TableId | "finish", Record<"dealer" | "hero", readonly [number, number, number]>>
> = {
  dice: { dealer: [0.35, -2.6, 0], hero: [-2.75, 0.75, 1.9] },
  pachinko: { dealer: [MACHINE.x + 2.15, 0.2, -0.5], hero: [MACHINE.x - 2.15, 0.7, 1.1] },
  race: { dealer: [PLACE.x - 2.1, PLACE.z - 3.4, 0.9], hero: [PLACE.x - 2.1, PLACE.z + 3.2, 1.3] },
  pusher: { dealer: [STAND.x + 2.5, 0.4, -0.5], hero: [STAND.x - 2.5, 0.9, 0.9] },
  claw: { dealer: [CASE.x + 2.34, 0.5, -0.5], hero: [CASE.x - 2.34, 1, 0.9] },
  finish: { dealer: [PLACE.x + 40.6, PLACE.z - 3.6, -0.9], hero: [PLACE.x + 40.8, PLACE.z + 2.6, -1.2] },
};

/**
 * 賭坊 as one sees it: a world of its own with its own light, drawn in place of the camp while it is open.
 * Whoever plays is told of by the screen (ui/den).
 */
export class DenView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private room: Room | null = null;
  private readonly sets: Partial<Record<TableId, DenSet>> = {};
  private readonly shop: PlushShop;
  private table: TableId = "dice";
  private dealer: Figure | null = null;
  private hero: Figure | null = null;
  private heroId: HeroId | null = null;
  private readonly shot: Shot = { x: 0, y: 0, z: 0, wide: 1, tall: 1, pitch: 40 };
  private cut = true;
  private free: Free = { x: 0, y: 0, w: 1, h: 1 };
  private now = 0;
  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly centre = new THREE.Vector3();
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly load: Load,
    private readonly fresh: (object: THREE.Object3D) => void,
  ) {
    this.shop = new PlushShop(load, fresh);
    this.scene.background = new THREE.Color(0x120a14);
    const sun = new THREE.DirectionalLight(0xffdcb0, 2.1);
    sun.position.set(-3, 7, 6);
    this.scene.add(new THREE.HemisphereLight(0xe0c8ff, 0x5a3440, 1.5), sun);
  }

  // (Each is built when it is first wanted.)
  get dice(): DiceTable {
    return this.built("dice", () => new DiceTable());
  }

  get pachinko(): PachinkoBoard {
    return this.built("pachinko", () => new PachinkoBoard(this.load, this.fresh));
  }

  get race(): RaceTrack {
    return this.built("race", () => new RaceTrack(this.load, this.fresh));
  }

  get claw(): ClawMachine {
    return this.built("claw", () => new ClawMachine(this.shop));
  }

  get pusher(): PusherTable {
    return this.built("pusher", () => new PusherTable(this.load, this.shop, this.fresh));
  }

  /** How far the pachinko's knob is turned. */
  set power(power: number) {
    if (this.sets.pachinko) this.pachinko.power = power;
  }

  /** The hero comes in; he is there already. */
  enter(hero: HeroId): void {
    if (!this.room) this.scene.add((this.room = new Room()).group);
    this.dealer ??= this.call({ kind: "enemy", id: "plagueDoctor" }, 1.18);
    if (this.heroId !== hero) {
      this.hero?.dispose();
      this.hero = this.call({ kind: "hero", id: hero });
      this.heroId = hero;
    }
    this.cut = true;
    this.stand();
  }

  show(table: TableId): void {
    this.table = table;
  }

  /** He does something of his own (a clip of his). */
  deals(clip: string, speed = 1): void {
    this.dealer?.act(clip, speed);
  }

  /** The hero is glad, or not. */
  hears(won: boolean): void {
    this.hero?.act(won ? "Victory" : "Hit");
    this.dealer?.act(won ? "Hit" : "Victory");
  }

  /** `free`: what the screen leaves of the picture. */
  update(dt: number, width: number, height: number, free: Free): void {
    this.now += dt;
    this.free = free;
    this.room?.update(this.now);
    const set = this[this.table];
    set.update(dt, this.now);
    this.stroll(dt);
    this.look(set.shot, dt, width, height, free);
  }

  /** Where a point of the den is in the picture, in shares of it from its top left corner. */
  onScreen(x: number, y: number, z: number): { x: number; y: number } {
    const p = this.point.set(x, y, z).project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  /** Where on a level `y` metres over the floor a point of the picture is (which is given in shares of it). */
  onLevel(sx: number, sy: number, y: number): { x: number; z: number } {
    // (Seen from so far off, a step is as long everywhere.)
    const o = this.onScreen(0, y, 0);
    const x = this.onScreen(1, y, 0).x - o.x;
    const z = this.onScreen(0, y, 1).y - o.y;
    return { x: (sx - o.x) / x, z: (sy - o.y) / z };
  }

  /** Over his head, where his words belong. */
  get mouth(): { x: number; y: number } {
    const at = this.dealer?.object.position;
    const over = this.onScreen(at?.x ?? 0, 2.45, at?.z ?? 0);
    // (Out on the course one may hear him, but not see him.)
    const seen = this.table !== "race" || (over.x > 0.04 && over.x < this.free.x + this.free.w - 0.04);
    return seen ? over : { x: this.free.x + this.free.w / 2, y: this.free.y + 0.16 };
  }

  private built<T extends DenSet>(id: TableId, make: () => T): T {
    const { sets } = this;
    if (!sets[id]) {
      sets[id] = make();
      this.scene.add(sets[id].group);
      this.fresh(sets[id].group);
    }
    return sets[id] as T;
  }

  private call(who: Parameters<Load>[0], size = 1): Figure {
    const figure = new Figure(this.load, who, size, undefined, this.fresh);
    this.scene.add(figure.object);
    return figure;
  }

  private get people(): readonly (readonly [Figure | null, readonly [number, number, number]])[] {
    const { dealer, hero } = PLACES[this.table === "race" && this.race.ends ? "finish" : this.table];
    return [
      [this.dealer, dealer],
      [this.hero, hero],
    ];
  }

  private stand(): void {
    for (const [figure, [x, z, yaw]] of this.people) {
      if (!figure) continue;
      figure.at(x, z).yaw = yaw;
    }
  }

  /** On their way to where they belong, if they are not there. */
  private stroll(dt: number): void {
    for (const [figure, [x, z, yaw]] of this.people) {
      if (!figure) continue;
      const at = figure.object.position;
      const [dx, dz] = [x - at.x, z - at.z];
      const left = Math.hypot(dx, dz);
      const step = WALKS * dt;
      if (left > step && left < FAR) {
        at.x += (dx / left) * step;
        at.z += (dz / left) * step;
        figure.yaw = Math.atan2(dx, dz);
        figure.keep("Run", 1.3);
      } else {
        at.set(x, 0, z);
        figure.yaw = yaw;
        figure.keep("Idle1");
      }
      figure.update(dt);
    }
  }

  private look(to: Shot, dt: number, width: number, height: number, free: Free): void {
    const { shot, camera, forward, up, centre } = this;
    const far = Math.hypot(to.x - shot.x, to.z - shot.z) > FAR;
    const k = this.cut || far ? 1 : 1 - Math.exp(-dt * GLIDES);
    this.cut = false;
    for (const key of ["x", "y", "z", "tall", "pitch"] as const) shot[key] += (to[key] - shot[key]) * k;
    const upright = free.w * width < free.h * height;
    shot.wide += ((upright ? (to.must ?? to.wide) : to.wide) - shot.wide) * k;
    const pitch = THREE.MathUtils.degToRad(shot.pitch);
    forward.set(0, -Math.sin(pitch), -Math.cos(pitch));
    up.set(0, Math.cos(pitch), -Math.sin(pitch));
    // As near as it all still fits into what is free.
    const aspect = atLeastOne(width) / atLeastOne(height);
    const wide = Math.max(shot.wide / Math.max(free.w, 0.05), (shot.tall / Math.max(free.h, 0.05)) * aspect);
    const tall = wide / aspect;
    camera.left = -wide / 2;
    camera.right = wide / 2;
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.updateProjectionMatrix();
    centre.set(shot.x, shot.y, shot.z).addScaledVector(up, (free.y + free.h / 2 - 0.5) * tall);
    centre.x += (0.5 - free.x - free.w / 2) * wide;
    camera.position.copy(centre).addScaledVector(forward, -DISTANCE);
    camera.up.copy(up);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
  }
}
