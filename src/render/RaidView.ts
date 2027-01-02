import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import type { HeroId } from "../content/heroes";
import type { Shot } from "../content/rifts";
import { POST_IDS, WAYS_IN } from "../content/raid";
import { GUARD_WAYS } from "../game/raid/arts";
import type { Place } from "../game/raid/Place";
import type { Raid } from "../game/raid/Raid";
import type { CampView } from "./camp/CampView";
import { firelight, Flames, Rising, trodden, type Fire } from "./camp/fires";
import { warmth } from "./camp/props";
import { GuardFigure } from "./raid/GuardFigure";
import { Rings } from "./raid/Rings";
import { HOSTILE_FX } from "./teamColor";
import { Many } from "./tale/kit";

/** More of the camp in the picture than of a battlefield: one wants to see who is in need. */
export const RAID_SHOT: Shot = { pitch: 55, tall: 14, across: 11.5, lift: 0 };
/** The picture goes along with the hero only so far: it stays with the camp. */
export const RAID_LEAN = { x: 0.8, z: 0.84 } as const;

/** The rings round what is hurt, and at the feet of whoever fights along. */
const COLORS = { well: 0x58c878, worn: 0xf0b030, bad: 0xff7420, help: 0x70b8ff, guard: 0x9cc4ff } as const;
/** So much of a place is well, and so little is bad. */
const WELL = 0.66;
const BAD = 0.33;
/** A lost place burns: this big (m), and for so long as if it had just been set on fire (s). */
const RUIN = { fire: 0.72, flares: 6, smoke: 9 } as const;
/** So many arrowheads show one way in, and how fast they run along it (per second). */
const HEADS = 4;
const RUNS = 1.5;

const chevron = (): THREE.BufferGeometry => {
  // (Its tip toward −z, where yaw 0 looks away from the viewer.)
  const shape = new THREE.Shape([
    new THREE.Vector2(0, 0.55),
    new THREE.Vector2(0.62, -0.05),
    new THREE.Vector2(0.62, -0.5),
    new THREE.Vector2(0, 0.1),
    new THREE.Vector2(-0.62, -0.5),
    new THREE.Vector2(-0.62, -0.05),
  ]);
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
};

/**
 * 夜襲營地 on the field. The camp itself is the CampView's, set up where battlefields lie; here is what the night
 * does to it: the heroes who fight along, how the places stand, what is left of the lost ones, and where the next
 * of them will come in. Reads the rules only.
 */
export class RaidView {
  readonly group = new THREE.Group();
  /** Whoever fights along throws a shadow. */
  readonly shadows: { x: number; z: number; size: number }[] = [];
  private readonly rings = new Rings(40);
  private readonly fires: Fire[];
  private readonly flames: Flames;
  private readonly ruins: { place: Place; object: THREE.Group; smoke: Rising }[];
  private readonly heads = new Many(
    chevron(),
    HEADS * 8,
    new THREE.MeshBasicMaterial({ color: HOSTILE_FX, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  private readonly figures = new Map<HeroId, GuardFigure>();
  /** When each place's keeper was last seen to help. */
  private readonly helped = new Map<Place, number>();
  private readonly light = new THREE.Color();

  constructor(
    private readonly raid: Raid,
    private readonly camp: CampView,
  ) {
    this.fires = raid.posts.map(({ x, z }) => ({ x, y: 0.05, z, size: 0 }));
    this.flames = new Flames(this.fires);
    this.ruins = raid.posts.map((place) => {
      const { x, z } = place;
      const object = new THREE.Group();
      const smoke = new Rising(
        9,
        [0x4a4450, 0x38333e],
        { x, y: 0.9, z },
        {
          size: 0.4,
          drift: 0.45,
          high: 3.2,
          lasts: 3.6,
        },
      );
      object.add(trodden(x, z, 1.5, 1.4, 0x1c1614), firelight(x, z, 2.8, 0xff7a2a, 0.5), smoke.mesh);
      object.visible = false;
      return { place, object, smoke };
    });
    this.group.add(this.rings.mesh, this.flames.mesh, this.heads.mesh, ...this.ruins.map((r) => r.object));
    this.group.visible = false;
  }

  /** A night begins: those who fight along are there as soon as their looks are. */
  begin(load: (id: HeroId) => Promise<UnitSource>, fresh: (object: THREE.Object3D) => void): void {
    for (const figure of this.figures.values()) figure.drop();
    this.figures.clear();
    this.helped.clear();
    const { card } = this.raid;
    for (const id of card.guards)
      void load(id).then((source) => {
        if (this.raid.card !== card || this.figures.has(id)) return;
        const figure = new GuardFigure(source, GUARD_WAYS[id].clip);
        this.figures.set(id, figure);
        this.group.add(figure.object);
        fresh(figure.object);
      });
  }

  update(t: number, dt: number, hero: Readonly<{ x: number; z: number }>): void {
    const { raid, group, camp, shadows } = this;
    shadows.length = 0;
    group.visible = raid.on;
    if (!raid.on) return;
    camp.burns = raid.fire.hp;
    camp.update(dt, t, { x: hero.x, z: hero.z, aim: null }, false);
    this.stand(t);
    this.guards(dt);
    this.signs(t);
  }

  /** Places and the fire: a ring tells what is left of them, if it is less than all. */
  private stand(t: number): void {
    const { raid, rings, camp, fires } = this;
    rings.begin();
    raid.places.forEach((p, k) => {
      const alarmed = raid.alarmed(p);
      // (One that is being torn at right now beats.)
      const beat = alarmed ? 0.07 * Math.sin(t * 14) : 0;
      if (p.stands && (p.hp < 0.995 || alarmed)) {
        const color = p.hp > WELL ? COLORS.well : p.hp > BAD ? COLORS.worn : COLORS.bad;
        rings.put(p.x, p.z, p.radius + 0.5 + beat, p.hp, color, alarmed ? 1 : 0.75);
      }
      if (p.beside) rings.put(p.x, p.z, p.radius + 0.28, p.ready, COLORS.help, 0.9);
      const id = POST_IDS[k];
      if (!id) return;
      const acts = p.helpedAt > (this.helped.get(p) ?? -Infinity);
      if (acts) this.helped.set(p, p.helpedAt);
      camp.tend(id, p.stands, acts);
      const ruin = this.ruins[k];
      const lost = p.there && !p.stands;
      ruin.object.visible = lost;
      if (lost) ruin.smoke.update(t);
      const since = t - p.lostAt;
      fires[k].size = lost ? RUIN.fire * (1 + 0.9 * Math.max(0, 1 - since / RUIN.flares)) : 0;
    });
    this.flames.mesh.visible = fires.some(({ size }) => size > 0);
    if (this.flames.mesh.visible) this.flames.update(t);
  }

  private guards(dt: number): void {
    const { raid, rings, shadows, light, camp } = this;
    for (const g of raid.guards.list) {
      const figure = this.figures.get(g.id);
      if (!figure) continue;
      light.copy(camp.light).multiplyScalar(warmth(Math.hypot(g.x, g.z)));
      figure.update(dt, g, light);
      shadows.push({ x: g.x, z: g.z, size: 0.9 });
      if (g.up) rings.put(g.x, g.z, 0.56, g.hp, COLORS.guard, 0.7);
      // (Lying there, one sees how long it will be.)
      else rings.put(g.x, g.z, 0.7, 1 - raid.guards.waits(g), COLORS.worn, 0.6);
    }
    rings.end();
  }

  /** Arrowheads on the ground, running inward where the next of them will come. */
  private signs(t: number): void {
    const { heads } = this;
    heads.begin();
    for (const way of new Set(this.raid.signs)) {
      const { from, to } = WAYS_IN[way];
      const yaw = Math.atan2(-to.x, to.z);
      for (let k = 0; k < HEADS; k++) {
        const on = (t * RUNS + k / HEADS) % 1;
        const along = 0.35 + on * 0.95;
        heads.put(
          from.x + (to.x - from.x) * along,
          0.07,
          from.z + (to.z - from.z) * along,
          yaw,
          1.15 * Math.sin(Math.PI * Math.min(1, on + 0.12)),
        );
      }
    }
    heads.end();
  }
}
