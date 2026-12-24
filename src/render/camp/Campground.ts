import * as THREE from "three";
import type { GameAssets } from "../../assets/GameAssets";
import { CAMP, CAMP_SCENERY, SPOTS, type SpotId } from "../../content/campGround";
import type { HeroId } from "../../content/heroes";
import { CampWalk } from "../../game/camp/CampWalk";
import { campOf } from "../../game/camp/growth";
import { Talk } from "../../game/camp/talk";
import type { Hero } from "../../game/Hero";
import type { MoveVector } from "../../game/Input";
import type { Progress } from "../../meta/Progress";
import { seededRng } from "../../util/rng";
import { buildScenery, planScenery, type Placement } from "../../world/Scenery";
import { menuPose, strollPose, type MenuCamera } from "../MenuCamera";
import { CampView } from "./CampView";
import { flicker } from "./fires";
import { warmth } from "./props";

/** How far the woods round it reach (m). */
const WOODS = 34;
/** How fast the picture follows (per second), and how near one looks at whoever one is talking to (m). */
const FOLLOWS = 5;
const CLOSE = 3.2;
const STILL: MoveVector = { x: 0, z: 0 };
/** How much of the hero's way the picture goes along, when `seen` metres of the camp's `whole` are in it. */
const follows = (seen: number, whole: number) => THREE.MathUtils.clamp(1.35 - seen / whole, 0.18, 1);
/** Whether a piece of the woods stands low enough to look over it at the camp behind. */
const clear = ({ x, z, height }: Placement) => z < 0 || Math.abs(x) > 24 || height < (z - 10) / 1.3;

interface World {
  scene: THREE.Scene;
  hero: Hero;
  assets: GameAssets;
  camera: MenuCamera;
  progress: Progress;
  sceneryModels: Map<string, THREE.BufferGeometry> | null;
  /** Put the floor and the light where the camp is, or back to the battlefield. */
  move: (toCamp: boolean) => void;
  /** Something new stands in the camp: let the menus see it, and have its shaders ready. */
  fresh: (object: THREE.Object3D) => void;
}

/** Words or a sign in the picture: where (in shares of it), and over whom. */
export interface Mark<Who> {
  who: Who;
  x: number;
  y: number;
}

/**
 * The camp while the hero is in it: puts the place where the hero is, has them walk about, and turns the
 * picture after them. The pages of the camp are the CampScreen's.
 */
export class Campground {
  readonly walk = new CampWalk();
  readonly view: CampView;
  readonly talk: Talk;
  inside = false;
  private woods: THREE.Object3D | null = null;
  /** The point looked at, on the camp's ground. */
  private readonly focus = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly head = new THREE.Vector3();
  private cut = true;
  private clock = 0;
  /** A page was open in the last frame. */
  private asked = false;

  constructor(private readonly world: World) {
    this.view = new CampView((who) => world.assets.unitOf(who), world.fresh);
    this.talk = new Talk(world.progress);
    world.scene.add(this.view.group);
    world.fresh(this.view.group);
  }

  enter(from: "title" | "field" | "menu"): void {
    // (From the title the picture glides out over the camp: it was taken here already.)
    const glides = this.inside && from === "title";
    this.inside = true;
    this.walk.enter(campOf(this.world.progress.data), from);
    this.view.staffed = true;
    this.view.begin();
    this.grow();
    if (!glides) this.arrive();
  }

  /** The title: one's hero before the fire, the others round it, and nobody walks. */
  front(): void {
    this.inside = true;
    this.walk.enter(campOf(this.world.progress.data), "title");
    this.talk.turnTo(null);
    this.view.begin();
    this.grow();
    this.arrive();
  }

  private arrive(): void {
    this.cut = true;
    this.plant();
    this.view.group.visible = true;
    this.world.move(true);
    this.world.camera.cut();
  }

  leave(): void {
    if (!this.inside) return;
    this.inside = false;
    this.talk.turnTo(null);
    this.view.group.visible = false;
    if (this.woods) this.woods.visible = false;
    this.world.hero.position.set(0, 0, 0);
    this.world.move(false);
    this.world.camera.cut();
  }

  /** The save has changed: show what has come of it. */
  grow(): void {
    const camp = campOf(this.world.progress.data);
    this.walk.furnish(camp);
    this.view.grow(camp);
    this.view.seat(this.walk);
    this.talk.renew();
  }

  /** The title's frame: the hero stands and looks out of the picture. */
  rest(dt: number, width: number, height: number): void {
    const { walk, view, world, focus, target } = this;
    this.clock += dt;
    walk.update(0, STILL, CAMP.speed);
    view.update(dt, this.clock, walk, false);
    const place = { x: CAMP.place.x + walk.x, z: CAMP.place.z + walk.z };
    const viewer = { x: place.x, z: place.z + 9 };
    world.hero.stroll(dt, place, STILL, viewer, warmth(Math.hypot(walk.x, walk.z)) * flicker(this.clock), 1);
    focus.set(walk.x, 0, walk.z);
    this.cut = false;
    target.set(place.x, 0, place.z);
    world.camera.update(target, menuPose("title", innerWidth, innerHeight), width, height, dt);
  }

  /** `at`: the page that is open covers part of the picture, and nobody walks (undefined: none is). */
  update(dt: number, move: MoveVector, open: boolean, width: number, height: number): void {
    const { walk, view, talk, world, focus, target } = this;
    this.clock += dt;
    if (open && !this.asked) walk.beside();
    this.asked = open;
    walk.update(dt, open ? STILL : move, CAMP.speed);
    view.update(dt, this.clock, walk);
    const who = walk.near ?? walk.hears;
    talk.turnTo(who);
    const other = walk.near ? SPOTS[walk.near] : walk.seats.find(({ hero }) => hero === walk.hears);
    const { x, z } = walk;
    const place = { x: CAMP.place.x + x, z: CAMP.place.z + z };
    const at = other ? { x: CAMP.place.x + other.x, z: CAMP.place.z + other.z } : null;
    world.hero.stroll(dt, place, walk.way, at, warmth(Math.hypot(x, z)) * flicker(this.clock), 1.15);

    const pose = open ? menuPose("camp", innerWidth, innerHeight) : strollPose(width, height);
    if (open) {
      // The two of them, if somebody is there to talk to.
      const near = other && Math.hypot(other.x - x, other.z - z) < CLOSE;
      target.set(near ? (x + other.x) / 2 : x, 0, near ? (z + other.z) / 2 : z);
    } else {
      // The wider the picture, the less it has to follow.
      const across = THREE.MathUtils.clamp((width / height) * 12.5, 9.2, 22);
      const deep = (across * height) / width / Math.sin(THREE.MathUtils.degToRad(38));
      // (Up by the gate the bar at the top would be in the way: a little further, then.)
      const gate = THREE.MathUtils.smoothstep(-z, 4, 7.5) * 2;
      target.set(x * follows(across, 24), 0, z * follows(deep, 24) - 0.7 - gate);
    }
    focus.lerp(target, this.cut ? 1 : 1 - Math.exp(-dt * FOLLOWS));
    this.cut = false;
    target.set(CAMP.place.x + focus.x, 0, CAMP.place.z + focus.z);
    world.camera.update(target, pose, width, height, dt);
  }

  /** Whose place the hero is at, and where its sign belongs. */
  get sign(): Mark<SpotId> | null {
    const { near } = this.walk;
    if (!near) return null;
    const { x, z } = SPOTS[near];
    // (Over the keeper's head, or where there is none, over the place.)
    if (near === "gate" || !this.view.over(near, this.head))
      this.head.set(CAMP.place.x + x, near === "gate" ? 2.2 : 2.5, CAMP.place.z + z);
    return { who: near, ...this.world.camera.onScreen(this.head) };
  }

  /** What is being said, and where. */
  get words(): (Mark<SpotId | HeroId> & { text: string }) | null {
    const { who, text } = this.talk;
    if (!who || !text || !this.view.over(who, this.head)) return null;
    return { who, text, ...this.world.camera.onScreen(this.head) };
  }

  /** A tap at (x, y) of the picture: go there. */
  tap(x: number, y: number): void {
    const { x: gx, z: gz } = this.world.camera.onGround(x, y);
    this.walk.send(gx - CAMP.place.x, gz - CAMP.place.z);
  }

  private plant(): void {
    const { sceneryModels, scene, fresh } = this.world;
    if (!this.woods && sceneryModels) {
      const plan = planScenery(CAMP_SCENERY, seededRng(31), WOODS).filter(clear);
      this.woods = buildScenery(sceneryModels, plan, CAMP_SCENERY);
      this.woods.position.set(CAMP.place.x, 0, CAMP.place.z);
      scene.add(this.woods);
      fresh(this.woods);
    }
    if (this.woods) this.woods.visible = true;
  }
}
