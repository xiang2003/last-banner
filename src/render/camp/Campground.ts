import * as THREE from "three";
import type { GameAssets } from "../../assets/GameAssets";
import { CAMP, CAMP_SCENERY, SPOT_IDS, SPOTS, type SpotId } from "../../content/campGround";
import { campLook, FESTIVALS, type FestivalId } from "../../content/festivals";
import type { HeroId } from "../../content/heroes";
import type { StageLook } from "../../content/stages";
import { festivalOn, firstDay, today } from "../../game/camp/calendar";
import { CampWalk } from "../../game/camp/CampWalk";
import { campOf, type CampGrowth } from "../../game/camp/growth";
import { Talk } from "../../game/camp/talk";
import type { Hero } from "../../game/Hero";
import type { MoveVector } from "../../game/Input";
import type { Progress } from "../../meta/Progress";
import { seededRng } from "../../util/rng";
import { buildScenery, planScenery, type Placement } from "../../world/Scenery";
import { menuPose, strollPose, type MenuCamera } from "../MenuCamera";
import { CampView } from "./CampView";
import { warmth } from "./props";

/** How far the woods round it reach (m). */
const WOODS = 34;
/** How fast the picture follows (per second), and how near one looks at whoever one is talking to (m). */
const FOLLOWS = 5;
const CLOSE = 3.2;
const STILL: MoveVector = { x: 0, z: 0 };
/** Where the battlefields lie. */
const FIELD = { x: 0, z: 0 };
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
  /** Put the floor and the light where the camp is, as it looks tonight; null: back to the battlefield. */
  move: (camp: StageLook | null) => void;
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
  /** 夜襲營地: a run is fought in it. */
  besieged = false;
  private woods: THREE.BatchedMesh | null = null;
  /** The festival the woods and the light are dressed for (undefined: not at all yet). */
  private dressed: FestivalId | null | undefined;
  /** The point looked at, on the camp's ground. */
  private readonly focus = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly head = new THREE.Vector3();
  private readonly light = new THREE.Color();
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
    this.look();
    this.walk.enter(this.camp, from);
    this.view.staffed = true;
    this.view.begin();
    this.grow();
    if (!glides) this.arrive();
  }

  /** The title: one's hero before the fire, the others round it, and nobody walks. */
  front(): void {
    this.inside = true;
    this.look();
    this.walk.enter(this.camp, "title");
    this.talk.turnTo(null);
    this.view.begin();
    this.grow();
    this.arrive();
  }

  /**
   * 夜襲營地: a run goes on in the camp, which lies where the battlefields are. Nobody sits by the fire, and
   * nobody walks about in it by the camp's own rules.
   */
  besiege(): void {
    this.inside = false;
    this.besieged = true;
    this.look();
    const { view } = this;
    view.staffed = true;
    view.begin();
    view.settle(FIELD);
    view.burns = 1;
    view.grow({ ...this.camp, heroes: [], gift: false });
    this.plant(this.camp.festival);
    this.woods?.position.set(FIELD.x, 0, FIELD.z);
    view.group.visible = true;
  }

  /** How the camp looks tonight. */
  get tonight(): StageLook {
    return campLook(this.camp.festival);
  }

  private arrive(): void {
    this.cut = true;
    this.view.settle(CAMP.place);
    this.view.burns = 1;
    for (const id of SPOT_IDS) this.view.tend(id, true);
    this.besieged = false;
    this.dress();
    this.woods?.position.set(CAMP.place.x, 0, CAMP.place.z);
    this.view.group.visible = true;
    this.world.camera.cut();
  }

  /** What day is it? */
  private look(): void {
    const { talk, world } = this;
    talk.date = today();
    const id = festivalOn(talk.date);
    talk.feast = id && { id, since: firstDay(id, talk.date) };
    if (id) world.progress.keepFestival(id);
  }

  private get camp(): CampGrowth {
    return campOf(this.world.progress.data, this.talk.feast);
  }

  /** The woods, the ground and the light of tonight. */
  private dress(): void {
    const { festival } = this.camp;
    this.plant(festival);
    this.world.move(campLook(festival));
  }

  /** Take the gift that waits beside the fire: what it was, in words (null: there is none). */
  takeGift(): string | null {
    const { feast } = this.talk;
    if (!feast || !this.world.progress.takeGift(feast)) return null;
    this.view.cheer(this.clock);
    return FESTIVALS[feast.id].gift;
  }

  leave(): void {
    if (!this.inside && !this.besieged) return;
    this.inside = this.besieged = false;
    this.talk.turnTo(null);
    this.view.group.visible = false;
    if (this.woods) this.woods.visible = false;
    this.world.hero.position.set(0, 0, 0);
    this.world.move(null);
    this.world.camera.cut();
  }

  /** The save has changed: show what has come of it. */
  grow(): void {
    const { camp } = this;
    this.walk.furnish(camp);
    this.view.grow(camp);
    this.view.seat(this.walk);
    this.talk.renew();
    // (Another dress was chosen for it.)
    if (this.inside && this.dressed !== undefined && this.dressed !== camp.festival) this.dress();
  }

  /** The title's frame: the hero stands and looks out of the picture. */
  rest(dt: number, width: number, height: number): void {
    const { walk, view, world, focus, target } = this;
    this.clock += dt;
    walk.update(0, STILL, CAMP.speed);
    view.update(dt, this.clock, walk, false);
    const place = { x: CAMP.place.x + walk.x, z: CAMP.place.z + walk.z };
    const viewer = { x: place.x, z: place.z + 9 };
    this.light.copy(view.light).multiplyScalar(warmth(Math.hypot(walk.x, walk.z)));
    world.hero.stroll(dt, place, STILL, viewer, this.light, 1);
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
    this.light.copy(view.light).multiplyScalar(warmth(Math.hypot(x, z)));
    world.hero.stroll(dt, place, walk.way, at, this.light, 1.15);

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

  private plant(festival: FestivalId | null): void {
    const { sceneryModels, scene, fresh } = this.world;
    if (this.woods && this.dressed !== festival) {
      scene.remove(this.woods);
      this.woods.dispose();
      this.woods = null;
    }
    this.dressed = festival;
    if (!this.woods && sceneryModels) {
      const { grade } = CAMP_SCENERY;
      const set = { ...CAMP_SCENERY, grade: { ...grade, ...(festival && FESTIVALS[festival].dress.woods) } };
      const plan = planScenery(set, seededRng(31), WOODS).filter(clear);
      this.woods = buildScenery(sceneryModels, plan, set);
      this.woods.position.set(CAMP.place.x, 0, CAMP.place.z);
      scene.add(this.woods);
      fresh(this.woods);
    }
    if (this.woods) this.woods.visible = true;
  }
}
