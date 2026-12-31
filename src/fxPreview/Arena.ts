import * as THREE from "three";
import type { createSoldierKit } from "../assets/soldierKit";
import type { Someone } from "../assets/GameAssets";
import type { UnitSource } from "../assets/unitLoader";
import { FATE, sceneDef, type SceneId } from "../content/fates";
import { STAGES } from "../content/stages";
import { FateView } from "../render/FateView";
import { CONFIG } from "../config";
import type { FactionId } from "../content/army";
import { bonusOf } from "../content/affixes";
import { BALANCE, enemyHpAt } from "../content/balance";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { GEAR_SLOTS } from "../content/gear";
import type { GeneralId } from "../content/generals";
import { heroDef, type HeroId } from "../content/heroes";
import type { MountId } from "../content/mounts";
import { LILLIPUT } from "../content/rifts";
import { CRIT, PASSIVES } from "../content/upgrades";
import { Feel } from "../feel/Feel";
import { Army } from "../game/army/Army";
import { Roster } from "../game/army/Roster";
import type { CueName, Cues } from "../game/cues";
import { DamageMeter } from "../game/DamageMeter";
import { enemyKinds, gameSwarmOptions } from "../game/enemies/kinds";
import { EnemySwarm } from "../game/EnemySwarm";
import { Hero } from "../game/Hero";
import { Risen } from "../game/Risen";
import { GearView } from "../render/GearView";
import type { MoveVector } from "../game/Input";
import { HonedSkill } from "../game/HonedSkill";
import type { TurnContext } from "../game/turns";
import { createWeapon, type Weapon } from "../game/weapons";
import { createEvolved } from "../game/weapons/evolved";
import { createFused } from "../game/weapons/fused";
import { BlobShadows } from "../render/BlobShadows";
import { Effects } from "../render/Effects";
import { FollowCamera } from "../render/FollowCamera";
import { FxPool } from "../render/FxPool";
import { LeafView } from "../render/LeafView";
import { PixelFxLayer } from "../render/PixelFxLayer";
import { RisenView } from "../render/RisenView";
import { SCHOOLS } from "../content/schools";
import { Dance } from "../game/heroes/dancer";
import { DancerView } from "../render/DancerView";
import { Spectacles } from "../render/spectacles";
import type { VatData } from "../render/vat";
import { viewHeightFor } from "../render/viewFit";
import { GeneralShow } from "./GeneralShow";
import { HarpShow } from "./HarpShow";
import { KegShow } from "./KegShow";
import { ColossusShow, MountShow, type GiantShow } from "./GiantShows";
import { OmenShow } from "./OmenShow";
import type { StageLight, WorldLight } from "../render/OmenView";
import { RiftShow } from "./RiftShow";
import { RivalShow } from "./RivalShow";
import { SchoolShow } from "./SchoolShow";
import { SkyShow } from "./SkyShow";
import { FrostShow } from "./FrostShow";
import { PLOY_CAST, PloyShow } from "./PloyShow";
import { throneCast, ThroneShow } from "./ThroneShow";
import type { Beat, Show } from "./shows";
import { BossShow, isLed } from "./BossShow";
import { FoeShow, type FoeLook } from "./FoeShow";

/** The giant of the first land where one can meet `scene`. */
export const giantBy = (scene: SceneId) => STAGES[sceneDef(scene).lands?.[0] ?? "graveyard"].events[0].enemy;

/** What the ground all battlefields of the page share is called in the scene. */
export const FIELD = "field";
/** Game pixels per metre, as in a run. */
const PPM = CONFIG.pixelHeight / CONFIG.viewHeightMeters;
const SIN_PITCH = Math.sin((CONFIG.cameraPitchDeg * Math.PI) / 180);
/** The enemies are as tough as this far into a run (seconds). */
const HP_AT = 420;
/** Most enemies walking in at once (per frame), so that a cleared field refills as a stream. */
const INFLOW = 1;
/** Drawing time (≈ ms a frame) one arena's pixel effects may cost. */
const FX_BUDGET = 1.6;
/** The running hero's circle (m). */
const LAP = 3.4;
/** A giant the soldiers become stands behind the hero: the camera looks this far past the hero (m). */
const LOOKS_PAST = 2.6;
/** Whoever is there to be hit takes a blow this often (s), worth such a share of their HP. */
const BRUISES = { every: 0.6, share: 0.09 };
/** Seconds a show may take to get going before the curtain rises. */
const WARM_UP = 6;
/** What goes on all the time, and is not what a show is about. */
const COMMON: ReadonlySet<CueName> = new Set(["enemyDeath", "soldierHit", "shotHit"]);
/** Three of a kind make the next star: nine recruits are one soldier at ★3. */
const RECRUITS_FOR_THREE_STARS = 9;

/** The models every arena shares. */
export interface ArenaKit {
  /** The commander, who shows whatever is not another hero's own. */
  hero: UnitSource;
  /** The others loaded so far. */
  heroes: ReadonlyMap<HeroId, UnitSource>;
  enemy: VatData;
  soldiers: ReturnType<typeof createSoldierKit>;
  /** The giants loaded so far: a show's own is, before its curtain rises. */
  giants: ReadonlyMap<MountId | GeneralId | FactionId, UnitSource>;
  /** So are the enemies who show their attacks. */
  foes: ReadonlyMap<EnemyId, FoeLook>;
  /** The light all battlefields share, and what it is when nobody turns it. */
  world: WorldLight;
  plain: StageLight;
  /** Anybody's model. */
  unitOf: (who: Someone) => Promise<UnitSource>;
  /** Whoever plays the lute over the open gate, once that has been asked for. */
  lutist?: UnitSource;
  /** The trees and rocks, once a show has asked for them. */
  scenery: Map<string, THREE.BufferGeometry> | null;
}

/**
 * One show's own small battlefield: the game's hero, enemies, weapons, soldiers and effects, without
 * the run around them (no experience, no damage taken, no director). It draws itself at the game's
 * own pixel size, so a look here is the look in a run.
 */
export class Arena {
  readonly group = new THREE.Group();
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly effects = new Effects();
  private readonly pool = new FxPool(FX_BUDGET);
  private readonly feel = new Feel({ fx: this.pool, pixelsPerMeter: PPM });
  private readonly cues: Cues;
  private readonly hero: Hero;
  private readonly swarm: EnemySwarm;
  private readonly shadows: BlobShadows;
  private readonly army?: Army;
  private readonly leaves?: LeafView;
  private readonly weapon?: Weapon;
  private readonly honed?: HonedSkill;
  private readonly omen?: OmenShow;
  private readonly ploy?: PloyShow;
  private readonly throne?: ThroneShow;
  private readonly giant?: GiantShow;
  private readonly foe?: FoeShow | BossShow | RivalShow;
  private readonly rift?: RiftShow;
  /** Somebody by the road, whom the hero stands before. */
  private readonly fate?: FateView;
  private readonly sky?: SkyShow;
  private readonly frost?: FrostShow;
  private readonly risen?: Risen;
  private readonly dead?: RisenView;
  private readonly dance?: Dance;
  private readonly petals?: DancerView;
  private readonly kegs?: KegShow;
  private readonly harp?: HarpShow;
  private readonly school?: SchoolShow;
  private readonly ctx: TurnContext;
  private readonly move: MoveVector = { x: 0, z: 0 };
  private gear?: GearView;
  private follow!: FollowCamera;
  private readonly seen = new THREE.Vector3();
  private layer!: PixelFxLayer;
  private width = 0;
  private height = 0;
  /** Where in the show's loop we are (seconds). */
  private beat = 0;
  /** Something of the show's own has been seen. */
  private begun = false;

  constructor(
    private readonly kit: ArenaKit,
    readonly show: Show,
  ) {
    const spectacles = new Spectacles(this.effects);
    this.cues = {
      emit: (name, x, z, size, value) => {
        this.begun ||= !this.ploy && !show.throne && !COMMON.has(name);
        spectacles.emit(name, x, z, size, value);
        this.feel.emit(name, x, z, size, value);
      },
    };
    this.hero = new Hero((show.hero && kit.heroes.get(show.hero)) ?? kit.hero, BALANCE.hero);
    const [atX, atZ] = show.at ?? [0, 0];
    this.hero.position.set(atX, 0, atZ);
    const look = show.foe && kit.foes.get(show.foe);
    const vats: Partial<Record<EnemyId, VatData>> = { skeleton: kit.enemy };
    const sent = show.throne ? throneCast(show.throne) : [];
    for (const id of [show.foe, ...(show.scene?.band ?? []), ...(show.ploy ? PLOY_CAST : []), ...sent]) {
      const vat = id && kit.foes.get(id)?.vat;
      if (vat) vats[id] = vat;
    }
    this.swarm = new EnemySwarm(enemyKinds(vats), this.time, {
      ...gameSwarmOptions(),
      capacity: show.rift ? LILLIPUT.crowd : 120,
    });
    this.swarm.onDeath = (x, z, kind, i) => {
      this.omen?.omens.died(x, z, kind, i);
      this.ploy?.ploys.died(i);
      this.throne?.fell(i, x, z);
      this.risen?.fell(x, z, i);
      this.kegs?.fell(x, z, i);
      this.school?.fell(x, z, i);
      this.cues.emit("enemyDeath", x, z, 0, kind);
    };
    this.shadows = new BlobShadows(LILLIPUT.crowd + 40);
    this.group.add(this.hero.object, this.swarm.group, this.shadows.mesh, this.effects.group);

    if (show.gear) {
      this.gear = new GearView(this.hero);
      this.gear.wear(show.gear);
    }
    if (show.weapon) {
      const { id, form } = show.weapon;
      this.weapon = form ? createEvolved(form) : createWeapon(id);
      this.weapon.level = show.level ?? 5;
    }
    if (show.fusion) {
      this.weapon = createFused(show.fusion);
      // 千刃歸巢 lives on critical strikes.
      this.swarm.critChance = PASSIVES.keen.levels[4].critChance;
      this.swarm.critMul = CRIT.mul;
      this.swarm.critRng = Math.random;
    }
    if (show.soldiers) {
      this.army = new Army(kit.soldiers, {
        enemyRadius: ENEMIES.skeleton.radius,
        effects: this.effects,
        cues: this.cues,
      });
      this.army.picked = show.school === "guards";
      const roster = new Roster();
      for (const id of show.soldiers) for (let k = 0; k < RECRUITS_FOR_THREE_STARS; k++) roster.recruit(id);
      this.army.sync(roster, atX, atZ);
      this.group.add(this.army.group);
      if (show.soldiers.includes("leafSeer")) {
        this.leaves = new LeafView(this.swarm, this.army);
        this.group.add(this.leaves.mesh);
      }
      // They were here before the curtain rose.
      this.feel.clear();
      this.pool.clear();
      this.effects.sweep();
    }
    if (show.omen && this.army) {
      const { hero, swarm, army, effects, cues, time } = this;
      this.omen = new OmenShow(show.omen, { hero, swarm, army, effects, cues, time }, kit.hero, 120);
      this.group.add(this.omen.group);
    }
    if ((show.ploy ?? show.bag) && this.army) {
      const { hero, swarm, army, effects, cues, time } = this;
      this.ploy = new PloyShow(show, { hero, swarm, army, effects, cues, time }, kit.foes, kit.lutist);
      this.group.add(this.ploy.group);
    }
    if (show.throne) {
      const { hero, swarm, effects, cues, time } = this;
      this.throne = new ThroneShow(show.throne, { hero, swarm, effects, cues, time }, kit.foes);
      this.group.add(this.throne.group);
    }
    const giant = show.mount ?? show.general ?? show.colossus;
    const source = giant && kit.giants.get(giant);
    if (source && this.army) {
      const { hero, swarm, army, cues } = this;
      const parts = { hero, swarm, army, cues, baseHp: () => enemyHpAt(HP_AT) };
      if (show.mount) this.giant = new MountShow(show.mount, source, parts, show.own);
      else if (show.general) this.giant = new GeneralShow(show.general, source, parts);
      else this.giant = new ColossusShow(source, parts);
      this.group.add(this.giant.group);
    }
    if (show.sky) {
      this.sky = new SkyShow(show.sky, kit.world, kit.scenery);
      this.group.add(this.sky.group);
    }
    if (show.meeting) {
      this.fate = new FateView(kit.unitOf);
      this.fate.wear(kit.hero);
      this.hero.position.set(FATE.hero.x, 0, FATE.hero.z);
      this.hero.look(0, 0);
      this.group.add(this.fate.group);
    }
    if (show.frost) {
      const { hero, swarm, army, cues } = this;
      this.frost = new FrostShow(show.frost, { hero, swarm, army, cues });
      this.group.add(this.frost.group);
    }
    if (show.rift) {
      const { hero, swarm, cues } = this;
      const dreamer = show.foe && look ? { id: show.foe, look } : null;
      this.rift = new RiftShow(show.rift, dreamer, { hero, swarm, cues }, kit.hero);
      this.group.add(this.rift.group);
    } else if (show.foe && look) {
      const { hero, swarm, effects, cues } = this;
      const cast = { hero, swarm, effects, cues };
      this.foe = isLed(show.foe)
        ? new BossShow(show.foe, look, cast, show.scene?.left)
        : new FoeShow(show.foe, look, cast, show.scene);
      this.group.add(this.foe.group);
    } else if (show.rival) {
      const { hero, swarm, effects, cues } = this;
      this.foe = new RivalShow(show.rival, { hero, swarm, effects, cues });
      this.group.add(this.foe.group);
    }
    const def = show.hero && { ...heroDef(show.hero), ...(show.school && SCHOOLS[show.school].def) };
    if (show.school) {
      const { hero, swarm, army, cues, time } = this;
      const baseHp = () => enemyHpAt(HP_AT);
      this.school = new SchoolShow(
        show.school,
        { hero, swarm, army: army!, cues, baseHp, now: () => time.value },
        (show.hero && kit.heroes.get(show.hero)) ?? kit.hero,
      );
      this.group.add(this.school.group);
    }
    if (show.hero && def?.raises) {
      const { hero, swarm, cues } = this;
      const host = { hero, swarm, cues, meter: new DamageMeter(), level: () => 1, open: () => true };
      this.risen = new Risen({ ...host, baseHp: () => enemyHpAt(HP_AT) });
      this.risen.reset(true, show.name);
      this.dead = new RisenView(this.risen, swarm);
      this.group.add(this.dead.group);
    }
    if (show.hero && def?.dances) {
      const { hero, swarm, cues } = this;
      const host = { hero, swarm, cues, meter: new DamageMeter(), level: () => 1, arms: () => 5 };
      this.dance = new Dance({ ...host, baseHp: () => enemyHpAt(HP_AT) });
      this.dance.reset(true, show.hero);
      this.petals = new DancerView(this.dance);
      this.group.add(this.petals.group);
    }
    if (show.hero && def?.kegs) {
      const { hero, swarm, army, cues, effects } = this;
      const baseHp = () => enemyHpAt(HP_AT);
      this.kegs = new KegShow(show.hero, { hero, swarm, army, cues, effects, baseHp });
      this.group.add(this.kegs.group);
    }
    if (show.hero && def?.plays && this.weapon) {
      const { hero, swarm, army, cues, time } = this;
      const baseHp = () => enemyHpAt(HP_AT);
      const parts = { hero, swarm, army, cues, baseHp, now: () => time.value };
      this.harp = new HarpShow(show.hero, this.weapon, parts, def);
      this.group.add(this.harp.group);
    }
    this.ctx = {
      swarm: this.swarm,
      effects: this.effects,
      cues: {
        emit: (...moment) => {
          this.cues.emit(...moment);
          this.omen?.omens.heard(...moment);
          this.kegs?.heard(...moment);
        },
      },
      heroX: 0,
      heroZ: 0,
      now: 0,
      areaMul: 1,
      cooldownMul: PASSIVES.haste.levels[4].cooldownMul,
      commonHp: enemyHpAt(HP_AT),
    };
    if (show.weapon && show.turn && this.weapon) {
      const { id } = show.weapon;
      const { skills } = bonusOf([{ affixes: [{ kind: "turn", id: show.turn, weapon: id }] }]);
      const { swarm, time, effects, army } = this;
      const champion = () => army?.champion ?? null;
      this.honed = new HonedSkill(skills.get(id)!, undefined, { swarm, time, effects, champion });
      this.honed.match([this.weapon], this.ctx);
    }
    this.resize(260, 173);
    // A crowd is already closing in.
    const turn = Math.random() * Math.PI * 2;
    for (let k = 0; k < show.crowd; k++) {
      const a = turn + k * 2.399963;
      const r = 2.4 + 3 * Math.sqrt((k + 0.5) / show.crowd);
      this.swarm.spawnAt(atX + Math.cos(a) * r, atZ + Math.sin(a) * r, this.crowdHp);
    }
  }

  get camera(): THREE.Camera {
    return this.follow.camera;
  }

  private get crowdHp(): number {
    return enemyHpAt(HP_AT) * (this.show.tough ?? 1);
  }

  /** Show `width` × `height` game pixels, at a run's scale. */
  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const { cameraPitchDeg, cameraDistance, cameraFollowRate } = CONFIG;
    const base = height / PPM / viewHeightFor(width / height, 1, cameraPitchDeg);
    this.follow = new FollowCamera(base, cameraPitchDeg, cameraDistance, cameraFollowRate);
    this.follow.setViewport(width, height);
    this.follow.frame(this.rift?.shot ?? null);
    this.follow.snapTo(this.sight());
    this.layer = new PixelFxLayer(document.createElement("div"), this.pool, this.follow.camera);
    this.layer.resize(width, height, "", "");
  }

  /** Play on until the show's first moment is in full swing, so that no one sees an empty field. */
  warmUp(): void {
    const step = 1 / 30;
    this.begun = false;
    for (let t = 0; t < WARM_UP && !this.begun; t += step) this.update(step);
    for (let k = 0; k < 4; k++) this.update(step);
  }

  update(dt: number): void {
    const { hero, swarm, army, weapon, omen, ploy, throne, giant, rift, ctx, effects, show } = this;
    const now = (this.time.value += dt);
    if (show.runs) {
      const a = (now * hero.speed) / (show.runs === true ? LAP : show.runs);
      this.move.x = Math.cos(a);
      this.move.z = Math.sin(a);
    }
    const { move, dance } = this;
    // Once round, and she stands still for her figure.
    if (dance && dance.loops.count > 0 && dance.phase !== "breath") move.x = move.z = 0;
    const way =
      omen?.steer(move, dt, now) ??
      ploy?.steer(move) ??
      throne?.steer(move) ??
      giant?.steer(move) ??
      rift?.steer(move) ??
      this.school?.steer(move);
    hero.update(dt, this.frost?.steer() ?? way ?? move, now);
    this.frost?.slide(dt);
    ploy?.update(dt, now, enemyHpAt(HP_AT));
    throne?.update(dt, now);
    const { x, z } = hero.position;
    this.refill(x, z);
    omen?.update(dt, now, enemyHpAt(HP_AT));
    rift?.update(dt, now);
    swarm.update(
      dt * (omen?.omens.pace ?? 1),
      x,
      z,
      rift?.body ?? BALANCE.hero.radius,
      BALANCE.enemy.contactReach,
      army?.blockers,
    );
    ctx.heroX = x;
    ctx.heroZ = z;
    ctx.now = now;
    if (this.harp) this.harp.update(dt, ctx);
    else if (weapon && !throne?.sealed) {
      const { casts } = ctx;
      if (this.honed) this.honed.wield(weapon, dt, ctx);
      else weapon.update(dt, ctx);
      if (ctx.casts !== casts) this.school?.cast();
    }
    giant?.update(dt, now);
    this.foe?.update(dt, now);
    this.risen?.update(dt, false);
    this.dead?.prepare(now);
    this.dead?.update(now, false);
    this.school?.update(dt, way ?? move);
    dance?.update(dt, move);
    this.petals?.update(now, false);
    this.kegs?.update(dt);
    // One piece after the other shines, as it does when it is at work.
    this.gear?.update(
      now,
      (slot) => Math.floor(now) % (2 * GEAR_SLOTS.length) === 2 * GEAR_SLOTS.indexOf(slot),
    );
    this.begun ||= (ploy ?? throne ?? this.foe)?.begun ?? false;
    if (show.bruised && army && Math.floor(now / BRUISES.every) > Math.floor((now - dt) / BRUISES.every))
      for (const s of army.list) {
        // (They do not fall of it.)
        if (s.hp < s.maxHp * 0.5) s.hp = s.maxHp;
        army.hurt(s, s.maxHp * BRUISES.share, now);
      }
    army?.update(dt, now, swarm, hero, true);
    this.leaves?.update(now);
    this.announce(dt);
    this.feel.update(dt, x, z);
    this.pool.update(dt);
    effects.update(dt, x, z);
    this.follow.drawBack(this.rift?.panorama ?? null);
    this.follow.update(this.rift?.eye ?? this.sight(), dt);
    rift?.stage(this.camera.position.x);
    if (this.fate && show.meeting) {
      this.fate.show({ scene: show.meeting, giant: giantBy(show.meeting), talks: true });
      this.fate.update(dt, now, hero.position);
    }
    this.sky?.on(dt, x, z);
    this.frost?.update(dt, now, this.sky?.hour ?? 0);
    this.placeShadows();
    this.sky?.off(this.kit.plain);
  }

  /** Where the camera looks. */
  private sight(): THREE.Vector3 {
    this.seen.copy(this.hero.position);
    if (this.show.colossus) this.seen.z -= LOOKS_PAST;
    if (this.fate) this.seen.set(0.1, 0, -0.6);
    return this.seen;
  }

  /** Draw into the top left corner of `renderer`'s canvas, then onto `out`. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, out: CanvasRenderingContext2D): void {
    // A world behind a rift brings its own ground.
    scene.getObjectByName(FIELD)!.visible = !this.rift && !this.sky;
    this.sky?.on(0, this.hero.position.x, this.hero.position.z);
    const { width: w, height: h } = this;
    const screen = renderer.domElement;
    renderer.setViewport(0, screen.height - h, w, h);
    renderer.setScissor(0, screen.height - h, w, h);
    this.group.visible = true;
    renderer.render(scene, this.camera);
    this.group.visible = false;
    this.sky?.off(this.kit.plain);
    out.drawImage(screen, 0, 0, w, h, 0, 0, w, h);
    this.layer.render();
    out.drawImage(this.layer.canvas, 0, 0);
  }

  /** Free what it holds on the GPU. (Shared models are sent there again if still needed.) */
  dispose(): void {
    this.weapon?.clear(this.ctx);
    this.honed?.clear(this.ctx);
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh && !(o instanceof THREE.Points || o instanceof THREE.LineSegments)) return;
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
  }

  /** Keep the show's crowd on the field: the next ones walk in from just past the picture's edge. */
  private refill(x: number, z: number): void {
    const wide = this.width / PPM / 2 + 1;
    const deep = this.height / PPM / 2 / SIN_PITCH + 1;
    for (let k = 0; k < INFLOW && this.swarm.alive < this.show.crowd; k++) {
      const a = Math.random() * Math.PI * 2;
      this.swarm.spawnAt(x + Math.cos(a) * wide, z + Math.sin(a) * deep, this.crowdHp, 0, x, z);
    }
  }

  private announce(dt: number): void {
    const { beats } = this.show;
    if (!beats) return;
    const from = this.beat;
    this.beat += dt;
    for (const b of beats.list) if (b.t >= from && b.t < this.beat) this.play(b);
    if (this.beat >= beats.every) this.beat -= beats.every;
  }

  private play({ cue, on, x = 0, z = 0, size = 0, value = 0 }: Beat): void {
    const at = (on === "soldier" ? this.army?.list[0]?.position : undefined) ?? this.hero.position;
    // A dodge streams out behind the way the hero runs.
    const heading: Partial<Record<CueName, number>> = { heroDodge: Math.atan2(this.move.z, this.move.x) };
    this.cues.emit(cue, at.x + x, at.z + z, size, heading[cue] ?? value);
  }

  private placeShadows(): void {
    const { shadows, hero, swarm, giant } = this;
    let k = 0;
    shadows.set(k++, hero.position.x, hero.position.z, 1);
    if (giant) k = giant.shade(shadows, k);
    for (const { x, z, size } of this.fate?.shadows ?? []) shadows.set(k++, x, z, size);
    if (!giant?.holdsArmy)
      for (const s of this.army?.list ?? []) if (!s.under) shadows.set(k++, s.position.x, s.position.z, 0.85);
    shadows.commit(shadows.crowd(k, swarm, this.time.value, this.ploy?.ploys.shadows));
  }
}
