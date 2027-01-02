import * as THREE from "three";
import type { Someone } from "../../assets/GameAssets";
import type { UnitSource } from "../../assets/unitLoader";
import { CAMP, CLUTTER, SPOTS, type SpotId } from "../../content/campGround";
import type { HeroId } from "../../content/heroes";
import { FOREST_CAMP_COLOR } from "../../content/lands/forest/land";
import { FROST_CAMP_COLOR } from "../../content/lands/frost/land";
import type { StageId } from "../../content/stages";
import { FESTIVALS, type FestivalId } from "../../content/festivals";
import type { CampWalk } from "../../game/camp/CampWalk";
import type { CampGrowth } from "../../game/camp/growth";
import { bannerTexture } from "../bannerCloth";
import { dropBones } from "../bones";
import { clothTexture } from "../LegacyView";
import { airsOf, Cheer, type Bits } from "./airs";
import { COMMON_FIRE, firelight, Flames, flicker, ring, Rising, trodden } from "./fires";
import { Person, type Role } from "./Person";
import { campGeometry, GATE, WALL } from "./props";

const FIRE = { x: 0, z: 0 };
const MAN = { size: 1, shadow: 0.9, tall: 2.35 };
const GIANT = { size: 1.12, shadow: 2.3, tall: 3.3 };

/** Whoever keeps a place, and what they do there. */
const KEEPERS: readonly { spot: SpotId; who: Someone; role: Role }[] = [
  {
    spot: "armory",
    who: { kind: "soldier", id: "footman" },
    role: { ...MAN, x: SPOTS.armory.x, z: SPOTS.armory.z, toward: FIRE, act: "Attack2" },
  },
  {
    spot: "smithy",
    who: { kind: "soldier", id: "engineer" },
    role: {
      ...MAN,
      x: SPOTS.smithy.x,
      z: SPOTS.smithy.z,
      toward: CLUTTER.anvil,
      act: "Repair",
      busy: true,
    },
  },
  {
    spot: "stable",
    who: { kind: "soldier", id: "runnerRider" },
    role: { ...MAN, shadow: 1.5, x: SPOTS.stable.x, z: SPOTS.stable.z, toward: { x: 10, z: 1 }, act: "Rear" },
  },
  {
    spot: "unlocks",
    who: { kind: "soldier", id: "drummer" },
    role: { ...MAN, x: SPOTS.unlocks.x, z: SPOTS.unlocks.z, toward: { x: 2, z: 9 }, act: "Drum", busy: true },
  },
  {
    spot: "codex",
    who: { kind: "soldier", id: "mage" },
    role: { ...MAN, x: SPOTS.codex.x, z: SPOTS.codex.z, toward: CLUTTER.desk, act: "Cast1" },
  },
  {
    spot: "records",
    who: { kind: "soldier", id: "archer" },
    role: { ...MAN, x: SPOTS.records.x, z: SPOTS.records.z, toward: { x: 5, z: -20 }, act: "Attack1" },
  },
  {
    spot: "gate",
    who: { kind: "soldier", id: "halberdier" },
    role: { ...MAN, x: -GATE.wide + 0.1, z: GATE.z + 1.1, toward: { x: -1, z: 9 }, act: "Brace" },
  },
  {
    spot: "banner",
    who: { kind: "soldier", id: "druid" },
    role: { ...MAN, x: SPOTS.banner.x, z: SPOTS.banner.z, toward: CLUTTER.frame, act: "Cast1" },
  },
  {
    spot: "den",
    who: { kind: "enemy", id: "plagueDoctor" },
    role: { ...MAN, x: SPOTS.den.x, z: SPOTS.den.z, toward: { x: 0, z: 7 }, act: "Cast2" },
  },
];

/** Where the tamed giants stand, the one that goes along first. */
const PEN: readonly { x: number; z: number }[] = [
  { x: 10.1, z: 0.4 },
  { x: 10.8, z: -2.7 },
  { x: 11, z: 3.1 },
  { x: 12.7, z: -0.9 },
  { x: 13, z: 1.9 },
  { x: 13.2, z: -3.6 },
  { x: 13.4, z: 4.6 },
];

/** The flags along the wall beside the gate: the battlefields' own colours. */
const COLOURS: Readonly<Record<StageId, number>> = {
  graveyard: 0x5a68b0,
  abyss: 0xc8482a,
  swamp: 0x55923c,
  heaven: 0xe0b848,
  citadel: 0x8a92a8,
  forest: FOREST_CAMP_COLOR,
  frost: FROST_CAMP_COLOR,
};
const BLACK_CLOTH = 0x2a2036;
const LINEN = 0xb8a888;
const POLE = 3.1;
const flagAt = (k: number, black: boolean) => ({
  x: 3 + k * 1.35,
  z: -9.7 + k * k * 0.1 - (black ? 1.1 : 0),
});

/** Whoever arrives within this many seconds of the player has been here all along. */
const SETTLED = 0.25;

const EARTH = 0x5a4a38;

const CHIMNEY = { x: -8.95, y: 3.6, z: 1.05 };

interface Flag {
  object: THREE.Object3D;
  cloth: THREE.Object3D;
}

/** Turned toward the fire from the forge's place and back: the light in its mouth. */
const FORGE_MOUTH = { x: -8.6, z: 2.1 };

/**
 * The camp as one sees it: what has been built so far, the fire with the heroes round it, the people at their
 * work and the giants in the pen; whoever's model comes late pops up when it arrives. Stands far off from
 * the battlefields. Reads the camp's growth and the walk only.
 */
export class CampView {
  readonly group = new THREE.Group();
  /** Everybody's shadow, for whoever draws the shadows. */
  readonly shadows: { x: number; z: number; size: number }[] = [];
  /** Whether those who work here and the giants are sent for (the title gets by without them). */
  staffed = false;
  /** Seconds since one came in. */
  private open = 0;
  private readonly still = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
  );
  private readonly hearth = { x: 0, y: 0.12, z: 0, size: 1 };
  /** How much of the fire burns (1: as it should; 夜襲營地 tears at it). */
  burns = 1;
  private readonly flames = new Flames([
    this.hearth,
    { x: GATE.x - GATE.wide - 0.75, y: 1.62, z: GATE.z + 0.7, size: 0.42 },
    { x: GATE.x + GATE.wide + 0.75, y: 1.62, z: GATE.z + 0.7, size: 0.42 },
  ]);
  private readonly sparks = new Rising(
    18,
    COMMON_FIRE.flames.slice(0, 3),
    { x: 0, y: 0.7, z: 0 },
    { size: 0.075, drift: 0.55, high: 3.6, lasts: 2.6 },
  );
  private readonly smoke = new Rising(9, [0x5a5668, 0x4a465a], CHIMNEY, {
    size: 0.42,
    drift: 0.35,
    high: 3.4,
    lasts: 5,
  });
  private readonly lights: { mesh: THREE.Mesh; strength: number }[] = [];
  /** The fire's light on faces, as bright as it burns now. */
  readonly light = new THREE.Color();
  private readonly faces = new THREE.Color(...COMMON_FIRE.faces);
  private readonly earth = [trodden(0, 0.2, 9.6, 10.2, EARTH), trodden(0, -WALL.z - 1.5, 2.3, 9, EARTH)];
  /** On a festival: what shines by itself, what is in the air, and the ribbons when a gift is opened. */
  private readonly glow = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  private airs: Bits[] = [];
  private readonly ribbons = new Cheer();
  private festival: FestivalId | null = null;
  /** Under one's own hero, and where a tap has sent them. */
  private readonly own = ring(0.62, 0xffce50, 0.75);
  private readonly aim = ring(0.36, 0xffe08a, 0.9);
  private readonly flags = new Map<string, Flag>();
  private readonly pole = new THREE.CylinderGeometry(0.05, 0.07, POLE, 6).translate(0, POLE / 2, 0);
  private readonly wood = new THREE.MeshLambertMaterial({ color: 0x6a4a2c });
  /** Everybody by who they are; null while their model is on its way. */
  private readonly people = new Map<string, Person | null>();
  private built = "";
  /** The banner on the banner-maker's frame: plain linen until one is sewn. */
  private readonly linen = clothTexture(LINEN, false);
  private readonly sewn = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.63).translate(0, -0.815, 0),
    new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }),
  );

  constructor(
    private readonly load: (who: Someone) => Promise<UnitSource>,
    /** Told of everything new, before it is seen. */
    private readonly fresh: (object: THREE.Object3D) => void,
  ) {
    this.group.position.set(CAMP.place.x, 0, CAMP.place.z);
    this.group.add(
      this.still,
      this.flames.mesh,
      this.sparks.mesh,
      this.smoke.mesh,
      this.own,
      this.aim,
      this.glow,
      this.ribbons.mesh,
      ...this.earth,
    );
    this.glow.visible = false;
    this.sewn.position.set(CLUTTER.frame.x, 2.2, CLUTTER.frame.z + 0.07);
    this.group.add(this.sewn);
    const lit = (x: number, z: number, reach: number, color: number, strength: number) => {
      const mesh = firelight(x, z, reach, color, strength);
      this.lights.push({ mesh, strength });
      this.group.add(mesh);
    };
    lit(0, 0, 8.5, 0xff8a3a, 0.62);
    lit(GATE.x - GATE.wide - 0.75, GATE.z + 0.9, 3.4, 0xff8a3a, 0.4);
    lit(GATE.x + GATE.wide + 0.75, GATE.z + 0.9, 3.4, 0xff8a3a, 0.4);
    lit(FORGE_MOUTH.x, FORGE_MOUTH.z, 2.6, 0xff7a2a, 0.5);
    this.group.visible = false;
  }

  /** It lies at (x, z) in the world from now on. */
  settle({ x, z }: Readonly<{ x: number; z: number }>): void {
    this.group.position.set(x, 0, z);
  }

  /** Whoever keeps `spot` does their work at once (`act`), or is not to be seen. */
  tend(spot: SpotId, there: boolean, act = false): void {
    const person = this.people.get(spot);
    if (!person) return;
    person.object.visible = there;
    if (act) person.cheer();
  }

  /** One comes in: whoever can be here right away has been here all along. */
  begin(): void {
    this.open = 0;
  }

  /** Show what the save has made of the camp by now; whatever is new comes up at once. */
  grow(camp: CampGrowth): void {
    const { tents, rack, forge, cups, books, board, den, festival, gift } = camp;
    const now = JSON.stringify([tents, rack, forge, cups, books, board, den, festival, gift]);
    if (now !== this.built) {
      this.built = now;
      const { still, glow } = campGeometry(camp);
      this.still.geometry.dispose();
      this.still.geometry = still;
      this.glow.visible = glow !== null;
      if (glow) {
        this.glow.geometry.dispose();
        this.glow.geometry = glow;
      }
    }
    if (festival !== this.festival) this.dress(festival);
    this.smoke.mesh.visible = forge >= 2;
    this.sewn.material.map = bannerTexture(camp.banner) ?? this.linen;
    this.sewn.material.needsUpdate = true;
    camp.flags.forEach((id, k) => this.raise(id, k, false));
    camp.black.forEach((id, k) => this.raise(id, k, true));
    if (this.staffed) {
      for (const { spot, who, role } of KEEPERS) if (spot !== "den" || den > 0) this.call(spot, who, role);
      camp.giants.forEach((id, k) =>
        this.call(`giant:${id}`, { kind: "mount", id }, { ...GIANT, ...PEN[k], toward: SPOTS.stable }),
      );
    }
    for (const key of this.people.keys())
      if (key.startsWith("hero:") && !camp.heroes.some((id) => key === `hero:${id}`)) this.dismiss(key);
  }

  /** A gift has been opened: ribbons fly, and those round the fire are glad. */
  cheer(now: number): void {
    this.ribbons.start(now);
    for (const [key, person] of this.people) if (key.startsWith("hero:")) person?.cheer();
  }

  /** The fire, the earth round it and the air as they are on a festival (null: on any other night). */
  private dress(festival: FestivalId | null): void {
    this.festival = festival;
    const dress = festival && FESTIVALS[festival].dress;
    const { flames, ground, faces } = (dress && dress.fire) || COMMON_FIRE;
    this.flames.burn(flames);
    this.sparks.tint(flames.slice(0, 3));
    this.faces.setRGB(faces[0], faces[1], faces[2]);
    // (The last of the lights is the forge's: that one burns as always.)
    for (const { mesh } of this.lights.slice(0, -1))
      (mesh.material as THREE.MeshBasicMaterial).color.setHex(ground);
    for (const { material } of this.earth)
      (material as THREE.MeshLambertMaterial).color.setHex((dress && dress.earth) || EARTH);
    for (const { mesh } of this.airs) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.airs = airsOf(festival);
    for (const { mesh } of this.airs) {
      this.group.add(mesh);
      this.fresh(mesh);
    }
  }

  /** The heroes round the fire, each on the seat the walk has given them. */
  seat(walk: CampWalk): void {
    for (const { hero, x, z } of walk.seats) {
      const key = `hero:${hero}`;
      const there = this.people.get(key);
      if (there && (there.role.x !== x || there.role.z !== z)) this.dismiss(key);
      this.call(key, { kind: "hero", id: hero }, { ...MAN, x, z, toward: FIRE, act: "Victory" });
    }
  }

  /** Where words over somebody's head begin (in the world); false: they are not there (yet). */
  over(who: SpotId | HeroId, out: THREE.Vector3): boolean {
    const person = this.people.get(who) ?? this.people.get(`hero:${who}`);
    if (!person) return false;
    const { x, z, tall } = person.role;
    out.set(x, tall, z).add(this.group.position);
    return true;
  }

  update(dt: number, now: number, walk: Pick<CampWalk, "x" | "z" | "aim">, marked = true): void {
    const { burns } = this;
    const bright = flicker(now) * (0.3 + 0.7 * burns);
    this.hearth.size = burns > 0 ? 0.4 + 0.6 * burns : 0;
    this.sparks.mesh.visible = burns > 0;
    this.light.copy(this.faces).multiplyScalar(bright);
    this.open += dt;
    for (const air of this.airs) air.update(now, walk.x, walk.z);
    this.ribbons.update(now);
    this.flames.update(now);
    this.sparks.update(now);
    if (this.smoke.mesh.visible) this.smoke.update(now);
    for (const { mesh, strength } of this.lights)
      (mesh.material as THREE.MeshBasicMaterial).opacity = strength * bright;
    this.own.visible = marked;
    this.own.position.x = walk.x;
    this.own.position.z = walk.z;
    const { aim } = walk;
    this.aim.visible = aim !== null;
    if (aim) {
      this.aim.position.x = aim.x;
      this.aim.position.z = aim.z;
      this.aim.scale.setScalar(1 + 0.18 * Math.sin(now * 9));
    }
    let wave = 0;
    for (const { cloth } of this.flags.values()) {
      cloth.rotation.y = 0.22 * Math.sin(now * 1.9 + wave);
      cloth.rotation.x = 0.07 * Math.sin(now * 2.7 + wave++ * 1.4);
    }
    this.sewn.rotation.x = 0.05 * Math.sin(now * 2.1);
    this.shadows.length = 0;
    const { x: left, z: top } = this.group.position;
    for (const person of this.people.values()) {
      if (!person?.object.visible) continue;
      person.update(dt, walk.x, walk.z, this.light);
      const { x, z, shadow } = person.role;
      this.shadows.push({ x: left + x, z: top + z, size: shadow });
    }
  }

  private call(key: string, who: Someone, role: Role): void {
    if (this.people.has(key)) return;
    this.people.set(key, null);
    void this.load(who).then((source) => {
      // (They may have been sent away again meanwhile, or have found another seat.)
      if (this.people.get(key) !== null) return;
      const person = new Person(source, role, this.people.size + role.x * 3 + 40, this.open < SETTLED);
      this.people.set(key, person);
      this.group.add(person.object);
      this.fresh(person.object);
    });
  }

  private dismiss(key: string): void {
    const person = this.people.get(key);
    if (person) {
      this.group.remove(person.object);
      dropBones(person.object);
    }
    this.people.delete(key);
  }

  private raise(id: StageId, k: number, black: boolean): void {
    const key = `${black ? "black:" : ""}${id}`;
    if (this.flags.has(key)) return;
    const object = new THREE.Group();
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.4).translate(0, -0.7, 0),
      new THREE.MeshBasicMaterial({
        map: clothTexture(black ? BLACK_CLOTH : COLOURS[id], black),
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    cloth.position.set(0, POLE - 0.12, 0.1);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.07, 0.07).translate(0, POLE - 0.1, 0.04),
      this.wood,
    );
    object.add(new THREE.Mesh(this.pole, this.wood), bar, cloth);
    const { x, z } = flagAt(k, black);
    object.position.set(x, 0, z);
    this.flags.set(key, { object, cloth });
    this.group.add(object);
    this.fresh(object);
  }
}
