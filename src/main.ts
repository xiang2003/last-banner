import * as THREE from "three";
import { CONFIG } from "./config";
import { tuneHarp } from "./audio/harpKey";
import { Mood, trackFor } from "./audio/music/mood";
import type { Heat, SongId } from "./content/music";
import { Music } from "./audio/music/Music";
import { Sfx } from "./audio/Sfx";
import { GameAssets, type RunNeeds } from "./assets/GameAssets";
import { createSoldierKit } from "./assets/soldierKit";
import {
  ARMY,
  BASE_FACTIONS,
  SOLDIERS,
  type FactionId,
  type SoldierDef,
  type SoldierId,
} from "./content/army";
import { bonusOf } from "./content/affixes";
import { ARENA } from "./content/arena";
import { comersOf, RAID_NAME } from "./content/raid";
import { foesAt, SAND_NAME, tableBoosts } from "./content/sand";
import { HOSTS, preyBoosts, THRONE_NAME } from "./content/throne";
import { taleBoosts, TALES } from "./content/tales";
import { TaleView } from "./render/TaleView";
import { HUSHED, TALE_SHOTS, taleHour } from "./render/tale/staging";
import { bannerTexture } from "./render/bannerCloth";
import { NO_BOOSTS, type RunBoosts } from "./content/armory";
import { BALANCE, enemyHpAt } from "./content/balance";
import { dailyBoosts, dayKey } from "./content/daily";
import { CAMP } from "./content/campGround";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "./content/enemies";
import { DYES, readBlazon } from "./content/heraldry";
import { HERO_IDS, heroDef, type HeroId } from "./content/heroes";
import { secretClearings } from "./content/secrets";
import { BOSS_SUMMONS, stageEnemies, withCalled } from "./content/stageEnemies";
import type { TowerBossId } from "./content/tower";
import { RIFT, RIFTS, type RiftId } from "./content/rifts";
import type { SceneId } from "./content/fates";
import { DEFAULT_STAGE, STAGES, type StageId, type StageLook } from "./content/stages";
import { YARD_NAME } from "./content/yard";
import { FrameProfile, type ProfileSummary } from "./debug/FrameProfile";
import { Hud } from "./debug/Hud";
import { Feel } from "./feel/Feel";
import { HitStop } from "./feel/HitStop";
import { Shake } from "./feel/Shake";
import { Army } from "./game/army/Army";
import { Bot, BOT_STEP } from "./game/Bot";
import { Chests } from "./game/Chests";
import { Chronicle, type Spot } from "./game/Chronicle";
import type { Cues } from "./game/cues";
import { SoulCrystals } from "./game/SoulCrystals";
import { enemyKinds, gameSwarmOptions } from "./game/enemies/kinds";
import { EnemySwarm } from "./game/EnemySwarm";
import { Gems } from "./game/Gems";
import { Hazards } from "./game/Hazards";
import { Hero } from "./game/Hero";
import { Input, type MoveVector } from "./game/Input";
import type { Offer } from "./game/progression";
import { Recorder } from "./game/replay/Recorder";
import { RULES } from "./game/replay/rules";
import type { Beginning, Tape } from "./game/replay/tape";
import { PLAIN_RUN, Session, type RunMode } from "./game/Session";
import type { Tale as OwnTale } from "./game/tale/Tale";
import { SandBot } from "./game/sand/sandBot";
import type { Raid } from "./game/raid/Raid";
import type { SandTable } from "./game/sand/SandTable";
import { ThronePlayer } from "./game/throne/throneBot";
import { Tutorial } from "./game/Tutorial";
import { wornPieces } from "./meta/forge";
import { History } from "./meta/history";
import { against, letterOf, type Letter } from "./meta/letter";
import { Letterbox } from "./meta/Letterbox";
import { Progress } from "./meta/Progress";
import { ScrollShelf } from "./meta/ScrollShelf";
import { NovelShelf, tellRun, type Chapter } from "./meta/novel";
import { TELLINGS } from "./content/novel";
import { TapeShelf } from "./meta/TapeShelf";
import { BannerView } from "./render/BannerView";
import { BrambleView } from "./render/forest/BrambleView";
import { BirdsView } from "./render/forest/BirdsView";
import { EldertreeView } from "./render/forest/EldertreeView";
import { StagView } from "./render/forest/StagView";
import { keepInSight } from "./render/seeThrough";
import { groundTaken } from "./game/forest/taken";
import { frostTaken } from "./game/frost/taken";
import { FrostView } from "./render/frost/FrostView";
import { TowerView, VOID } from "./render/TowerView";
import { ARENA_LIGHT, ArenaView, NIGHT, RING_GATES, RING_LEAN, RING_SHOT } from "./render/ArenaView";
import { drawMirrored } from "./render/arena/mirrorPass";
import { RAID_LEAN, RAID_SHOT, RaidView } from "./render/RaidView";
import { SAND_LIGHT, SAND_NEAR, SAND_SHOT, SandView } from "./render/SandView";
import { THRONE_SHOT, ThroneView } from "./render/ThroneView";
import { OmenView } from "./render/OmenView";
import { ColossusView } from "./render/ColossusView";
import { Campground } from "./render/camp/Campground";
import { ChallengeView } from "./render/ChallengeView";
import { GearView } from "./render/GearView";
import { GeneralView } from "./render/GeneralView";
import { MountView } from "./render/MountView";
import { RisenView } from "./render/RisenView";
import { DancerView } from "./render/DancerView";
import { HarpView } from "./render/HarpView";
import { KegView } from "./render/KegView";
import { SchoolView } from "./render/SchoolView";
import { BlobShadows } from "./render/BlobShadows";
import { SkyView } from "./render/SkyView";
import { ChestBeacons } from "./render/ChestBeacons";
import { LegacyView } from "./render/LegacyView";
import { GuardView } from "./render/GuardView";
import { RivalView } from "./render/RivalView";
import { LeafView } from "./render/LeafView";
import { FrostCrowdView } from "./render/FrostCrowdView";
import { RelicView } from "./render/RelicView";
import { FateView, MEET_SHOT, peopleOf, type FateSight } from "./render/FateView";
import { RiftView } from "./render/RiftView";
import { Effects } from "./render/Effects";
import { EnemyModels } from "./render/EnemyModels";
import { FollowCamera } from "./render/FollowCamera";
import { MENU_LAYER, MenuCamera, menuPose } from "./render/MenuCamera";
import { Portraits } from "./render/Portraits";
import { FxPool } from "./render/FxPool";
import { Film, LONGEST, snapshot } from "./render/Film";
import { placeOnlyShown } from "./render/placeShown";
import { FramePacer } from "./render/framePacer";
import { HazardView } from "./render/HazardView";
import { PloyView } from "./render/PloyView";
import { PixelFxLayer } from "./render/PixelFxLayer";
import { PixelView } from "./render/PixelView";
import { PillarView } from "./render/PillarView";
import { ForestBossView } from "./render/ForestBossView";
import { FrostWorksView } from "./render/FrostWorksView";
import { PoolView } from "./render/PoolView";
import { packTale, unpackTale } from "./render/scrollFile";
import { paintChart } from "./render/mapPaint";
import { epiloguesOf, paintScroll, sceneFrame, wholeFrame, type Tale } from "./render/scrollPaint";
import { woodcut } from "./render/woodcut";
import { SecretView } from "./render/SecretView";
import { Spectacles } from "./render/spectacles";
import { VentView } from "./render/VentView";
import { scrollRow } from "./ui/camp/scrolls";
import { CampScreen } from "./ui/CampScreen";
import { DenScreen } from "./ui/den/DenScreen";
import { DenView } from "./render/den/DenView";
import { clock, watchTouch } from "./ui/dom";
import { saveFile } from "./ui/saveFile";
import { EndingScreen } from "./ui/EndingScreen";
import { GAME_OVER_DELAY, GameUi, recruitsIn } from "./ui/GameUi";
import { PhotoMode } from "./ui/PhotoMode";
import { YardPanel } from "./ui/YardPanel";
import { letterText } from "./ui/letterUi";
import { HeroSelect } from "./ui/HeroSelect";
import { LoadingScreen } from "./ui/LoadingScreen";
import { Pace } from "./ui/Pace";
import { padInHand, PadControl, rumble } from "./ui/PadControl";
import { ScrollView } from "./ui/ScrollView";
import { novelCover } from "./ui/novel/cover";
import { NovelView } from "./ui/novel/NovelView";
import { novelRun } from "./ui/novel/novelRun";
import { Scribe } from "./ui/novel/Scribe";
import { keepOffline } from "./offline";
import { PauseMenu } from "./ui/PauseMenu";
import { ReplayBar } from "./ui/replay/ReplayBar";
import { Theatre } from "./ui/replay/Theatre";
import { Settings, type SettingsData } from "./ui/Settings";
import { StageSelect } from "./ui/StageSelect";
import { arenaMode, ringCard } from "./ui/arenaMode";
import { marchMode } from "./ui/marchMode";
import { raidMode } from "./ui/raidMode";
import { sandMode } from "./ui/sandMode";
import { throneMode } from "./ui/throneMode";
import { taleMode } from "./ui/taleMode";
import { TitleScreen } from "./ui/TitleScreen";
import { BountyBoard } from "./ui/BountyBoard";
import { BountyWatch } from "./ui/bountyUi";
import type { Bounty } from "./content/bounties";
import { TutorialView } from "./ui/TutorialView";
import { createGround, SCATTER_EXTENT } from "./world/Ground";
import { buildScenery, loadSceneryModels, planScenery } from "./world/Scenery";
import { seededRng } from "./util/rng";

const STILL: MoveVector = { x: 0, z: 0 };
/** How much more of the picture the hero takes up on a giant's back. */
const RIDER = 1.8;
/** Power saver: the most frames drawn a second, and the share of the effects kept. */
const SAVER_FPS = 60;
const SAVER_FX = 0.5;
/** Seconds into a run from which on the model of the one who will come to 叫陣 is fetched (the soldiers' come first). */
const CHALLENGER_FROM = 45;
/** Seconds between enemies baked ahead of a run while the menus are up. */
const BAKE_EVERY = 0.15;
/** How far the scenery of another world reaches from its middle (m). */
const RIFT_EXTENT = 80;
/** The soldier already standing on the title screen (the default hero's own). */
const TITLE_SOLDIERS: readonly SoldierId[] = ["footman"];

interface BenchResult extends ProfileSummary {
  at: number;
  enemies: number;
  soldiers: number;
  draws: number;
  triangles: number;
  fx: number;
  /** GPU cost of drawing the final scene once (ms), from `gpuProbe`. */
  gpu: number;
}

/** Debug handle for playtests and the console. */
declare global {
  interface Window {
    __game?: {
      session: Session;
      /** The run's pictures: `__game.chronicle.story`. */
      chronicle: Chronicle<HTMLCanvasElement>;
      swarm: EnemySwarm;
      army: Army;
      /** Plays a moment by hand: `__game.cues.emit("eliteDeath", x, z)`. */
      cues: Cues;
      /** Background music: `__game.music.stats()`. */
      music: Music;
      fx: FxPool;
      /** Spawn `n` extra enemies around the hero (stress testing). */
      spawn(n: number): void;
      stats(): Record<
        "fps" | "draws" | "triangles" | "enemies" | "geometries" | "textures" | "programs",
        number
      >;
      /** Let the bot play (and optionally keep the hero alive). */
      autoplay(on: boolean, god?: boolean): void;
      /** Fast-forward the current run by `seconds` without drawing (the bot plays). */
      skip(seconds: number): void;
      /** Run and draw `n` frames of 1/60 s right now: a moment can be looked at frame by frame. */
      step(n?: number): void;
      /**
       * Benchmark: start a run, let the bot play it to `at` seconds headless (hero kept alive), then
       * drive `frames` fixed 60 Hz frames and time each part, CPU and GPU. Frames are driven here,
       * not by the display, so the numbers hold even when the page is in the background.
       */
      bench(opts?: {
        at?: number;
        frames?: number;
        hero?: HeroId;
        stage?: StageId;
        endless?: boolean;
        /** `{ arena: { vows: [], champion: null } }` for the ring, and so on. */
        run?: Partial<RunMode>;
        keep?: boolean;
      }): Promise<BenchResult>;
      scene: THREE.Scene;
      /**
       * GPU cost of drawing the current scene once (ms): `n` renders into an offscreen target, then a
       * pixel read waits for all of them. Unlike a timer query it never includes waiting for the
       * display, so it can compare settings on the same frozen scene.
       */
      gpuProbe(n?: number): number;
      /** 重演: what was written down of the run so far, and the same played again: `__game.watch(__game.recorder.film)`. */
      recorder: Recorder;
      shows: Theatre;
      watch(tape: Tape): Promise<void>;
      /** Set out at once: `__game.start("lich", "graveyard", false, { rank: 0, daily: null, tale: true })`. */
      start(hero?: HeroId, stage?: StageId, endless?: boolean, mode?: Readonly<RunMode>): Promise<void>;
      effects: Effects;
      camera: THREE.Camera;
      /** 賭坊: `__game.den.open()` in the camp. */
      den: DenScreen;
      /** Draw the scene as it stands. */
      draw(): void;
    };
  }
}

/** A tower floor's bosses and whom they call. */
function callers(ids: readonly TowerBossId[]): EnemyId[] {
  return ids.flatMap((id) => [id, ...BOSS_SUMMONS[id]]);
}

/** Run `step` `n` times, one per trip through the event loop. */
function eachTask(n: number, step: () => void): Promise<void> {
  return new Promise((done) => {
    let left = n;
    const next = () => {
      if (left-- <= 0) return done();
      step();
      setTimeout(next, 0);
    };
    next();
  });
}

/** Where a run was fought. */
function fieldName(
  {
    march,
    arena,
    throne,
    tale,
    yard,
    sand,
    raid,
  }: Partial<Record<"march" | "arena" | "throne" | "tale" | "yard" | "sand" | "raid", unknown>>,
  stage: StageId,
  hero: HeroId,
) {
  if (tale) return TALES[hero].name;
  if (yard) return YARD_NAME;
  if (sand) return SAND_NAME;
  if (raid) return RAID_NAME;
  return march ? "遠征" : arena ? "鏡中擂台" : throne ? THRONE_NAME : STAGES[stage].name;
}

/** How hot it is in a hero's story: warmer and warmer to its end. */
const taleHeat = ({ u, phase }: OwnTale): Heat =>
  phase === "told" ? (Math.min(5, 1 + Math.floor(u * 5)) as Heat) : 0;
/** …in a night at the camp: one far drum while it is quiet; once they are over the wall, more with every watch. */
const raidHeat = ({ phase, watch }: Raid, heat: Heat, about: number): Heat => {
  if (phase !== "night") return 0;
  if (heat > 3) return heat;
  return about < 10 ? 1 : ((2 + Math.floor(watch / 2)) as Heat);
};
/** …and at the sand table: quiet while one plans, and a little hotter from formation to formation. */
const sandHeat = ({ phase, wave }: SandTable): Heat =>
  phase === "plan" ? (wave > 5 ? 1 : 0) : (Math.min(5, 2 + Math.floor((wave - 1) / 3)) as Heat);

/** 曲譜: a song that has played so long has been heard (s); and while one listens it gets warmer every so often (s). */
const HEARD = 4;
/** In the menus, how long a song has to be asked for before it starts (s). */
const SETTLES = 0.3;
const WARMS = 14;

/** How long the line about the keys stays when a run begins (s). */
const HINT_SECONDS = 20;

/** Let the menus' camera see an object and all its parts (the rest of the world is not theirs). */
function inMenus(object: THREE.Object3D): void {
  object.traverse((o) => o.layers.enable(MENU_LAYER));
}

async function main(): Promise<void> {
  const app = document.getElementById("app")!;
  const loading = new LoadingScreen(app);
  const storage = typeof localStorage === "undefined" ? undefined : localStorage;
  const progress = new Progress(storage);
  const history = new History(storage, progress.data.records.runs);

  // Only what the title shows is loaded before it; the rest follows as it is needed (GameAssets).
  const assets = new GameAssets(CONFIG.vatFps, (id, source, vat) => {
    if (vat) swarm.dress(ENEMY_INDEX[id], vat);
    else {
      models.add(id, source);
      mountView.add(id, source);
      generalView.add(id, source);
      frostView.add(id, source);
    }
  });
  const titleHero = progress.heroOpen(progress.data.hero) ? progress.data.hero : HERO_IDS[0];
  const titleNeeds: RunNeeds = { hero: titleHero, enemies: [], soldiers: TITLE_SOLDIERS };
  const titleModels = assets.prepare(titleNeeds);
  let sceneryLoaded = 0;
  loading.show("載入中…", () => (assets.progress(titleNeeds) + sceneryLoaded) / 2);

  const view = new PixelView(app, CONFIG.pixelHeight);
  const renderer = view.renderer;
  placeOnlyShown(renderer);

  const scene = new THREE.Scene();
  const sky = new THREE.Color();
  scene.background = sky;
  const ambient = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.4);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  scene.add(sun);
  /** 天色: the light, shadows and weather of the run's hour. Everywhere else `dress` decides. */
  const skyView = new SkyView({ sky, ambient, sun });
  const ground = createGround(STAGES[DEFAULT_STAGE].look);
  scene.add(ground.object);
  const sceneryModels = await loadSceneryModels(
    CONFIG.sceneryUrl,
    (fraction) => (sceneryLoaded = fraction),
  ).catch((err: unknown) => {
    // Scenery is decoration: the battlefield still works on the bare floor and stones.
    console.warn(`[scenery] ${CONFIG.sceneryUrl} failed to load`, err);
    return null;
  });
  /** Each stage's scenery, built the first time it is fought on. */
  const sceneries = new Map<StageId, THREE.Object3D>();
  let dressed: StageId | null = null;
  const light = (look: Pick<StageLook, "sky" | "ambient" | "sun">) => {
    skyView.rest();
    sky.setHex(look.sky);
    ambient.color.setHex(look.ambient[0]);
    ambient.groundColor.setHex(look.ambient[1]);
    sun.color.setHex(look.sun);
  };
  /** Sky, light and floor. */
  const dress = (look: StageLook) => {
    light(look);
    ground.use(look);
  };
  /** Light, floor and scenery for a stage. */
  const birdsView = new BirdsView();
  scene.add(birdsView.group);
  const dressStage = (id: StageId) => {
    if (id === dressed) return;
    dressed = id;
    const stage = STAGES[id];
    dress(stage.look);
    for (const object of sceneries.values()) object.visible = false;
    const taken = groundTaken(stage) ?? frostTaken(stage);
    birdsView.use(taken);
    let scenery = sceneries.get(id);
    if (!scenery && sceneryModels) {
      const placements = planScenery(
        stage.scenery,
        seededRng(2024),
        SCATTER_EXTENT,
        secretClearings(id),
        taken,
      );
      scenery = buildScenery(sceneryModels, placements, stage.scenery);
      sceneries.set(id, scenery);
      scenery.traverse((o) => o.layers.enable(MENU_LAYER));
      scene.add(scenery);
    }
    if (scenery) scenery.visible = true;
  };
  dressStage(DEFAULT_STAGE);

  const follow = new FollowCamera(
    CONFIG.viewHeightMeters,
    CONFIG.cameraPitchDeg,
    CONFIG.cameraDistance,
    CONFIG.cameraFollowRate,
  );
  /** The menus look at the hero from close by, and see nothing of the fight that was left. */
  const menuCamera = new MenuCamera();
  for (const object of [ambient, sun, ground.object, ...sceneries.values()]) inMenus(object);
  const fxPool = new FxPool(CONFIG.fxBudget);
  const fxLayer = new PixelFxLayer(app, fxPool, follow.camera);
  view.layers.push(fxLayer.canvas);
  const fitLayers = (w: number, h: number) => {
    follow.setViewport(w, h);
    const style = renderer.domElement.style;
    fxLayer.resize(w, h, style.width, style.height);
  };
  view.onResize = fitLayers;
  fitLayers(view.width, view.height);

  const sfx = new Sfx();
  const music = new Music();
  const mood = new Mood();
  sfx.onReady = (ctx, master) => music.connect(ctx, master);
  const shake = new Shake();
  const hitStop = new HitStop();
  /** 重演: whoever watches a run again. */
  let theatre: Theatre | null = null;
  const feel = new Feel({
    fx: fxPool,
    // (Played so fast that nobody could follow it, a run is silent.)
    sound: { play: (id, opts) => void (theatre?.hasty || sfx.play(id, opts)) },
    shake,
    hitStop,
    get pixelsPerMeter() {
      return follow.pixelsPerMeter;
    },
  });
  // Browsers allow audio only after a gesture.
  const unlockAudio = () => sfx.unlock();
  window.addEventListener("keydown", unlockAudio);
  window.addEventListener("pointerdown", unlockAudio);
  document.addEventListener("visibilitychange", () => sfx.setHidden(document.hidden));

  await titleModels;
  let heroAsset = assets.hero(titleHero);

  const hero = new Hero(heroAsset, BALANCE.hero);
  scene.add(hero.object);
  const gearView = new GearView(hero);
  scene.add(gearView.trail.mesh);
  inMenus(hero.object);
  inMenus(gearView.trail.mesh);

  const time: THREE.IUniform<number> = { value: 0 };
  const swarm = new EnemySwarm(enemyKinds({}), time, gameSwarmOptions());
  scene.add(swarm.group);
  const models = new EnemyModels();
  scene.add(models.group);

  const gems = new Gems({
    capacity: BALANCE.xp.maxGems,
    magnetSpeed: BALANCE.xp.magnetSpeed,
    collectRadius: BALANCE.xp.collectRadius,
  });
  scene.add(gems.mesh);

  const effects = new Effects();
  scene.add(effects.group);
  const spectacles = new Spectacles(effects);
  /** Who keeps the run's scroll: nobody yet (a session tells of things while it is being made). */
  let remember: Cues["emit"] | null = null;
  /** Every moment of the fight is drawn on the field, and felt (pixel effects, sound, shake). */
  const cues: Cues = {
    emit(name, x, z, size, value) {
      if (theatre?.rushing) return;
      spectacles.emit(name, x, z, size, value);
      feel.emit(name, x, z, size, value);
      if (!theatre?.on) remember?.(name, x, z, size, value);
    },
  };

  const army = new Army(
    createSoldierKit((id) => assets.soldier(id)),
    { enemyRadius: ENEMIES.skeleton.radius, effects },
  );
  scene.add(army.group);

  // (Everybody on the field; the people of the camp and the heroes round the fire on top of them.)
  const shadows = new BlobShadows(CONFIG.enemyCapacity + ARMY.maxSoldiers + 32);
  scene.add(shadows.mesh);
  inMenus(shadows.mesh);

  const hazards = new Hazards();
  const hazardView = new HazardView(hazards);
  scene.add(hazardView.group);
  const chests = new Chests();
  scene.add(chests.group);
  const chestBeacons = new ChestBeacons(chests);
  scene.add(chestBeacons.group);
  const crystals = new SoulCrystals();
  scene.add(crystals.group);

  /** Nothing of what was going on is left hanging on the screen. */
  const sweep = () => {
    feel.clear();
    fxPool.clear();
    effects.sweep();
  };
  const session = new Session({
    hero,
    army,
    swarm,
    gems,
    hazards,
    chests,
    crystals,
    effects,
    time,
    cues,
  });
  /** 重演: every run is written down, and can be watched again by whoever likes. */
  const recorder = new Recorder(session, swarm, time);
  const shows = new Theatre(session, swarm, time, {
    fetch: (k) => missing(session.offers[k]),
    landed: () => {
      sweep();
      const { x, z } = lookAt();
      follow.snapTo(new THREE.Vector3(x, 0, z));
    },
    now: () => performance.now(),
  });
  theatre = shows;
  /** 藏卷: the last runs' scrolls. One too short to tell of is not among them (s). */
  const scrolls = new ScrollShelf();
  const TOLD_FROM = 60;
  const putAway = async () => {
    if (session.elapsed < TOLD_FROM) return;
    scribe.hear();
    await scrolls.keep({ ...(await packTale(tale())), id: Date.now() });
  };
  /** 殘旗演義: what has been written of every run, and the 回 of the last one. */
  const novel = new NovelShelf();
  let chapter: Chapter | null = null;
  const write = async (at: number) => {
    const ending = chronicle.ending ?? "home";
    const run = novelRun(session, ending, chronicle.deeds);
    const { seal } = epiloguesOf(tale().facts)[ending];
    const scenes = chronicle.story.filter(({ id }) => id === "page" || TELLINGS[id]);
    const best = scenes.toSorted((a, b) => b.weight - a.weight)[0] ?? chronicle.story.at(-1);
    const print = best && woodcut(best.picture);
    const picture =
      print && (await new Promise<Blob | null>((done) => print.toBlob(done, "image/webp", 0.85)));
    const plate = picture ? { picture, title: best.title } : undefined;
    chapter = await novel.add((n, used) => ({
      ...tellRun(run, n, used, Math.random),
      id: at,
      seal,
      ...(plate && { plate }),
    }));
    ui.showChapter(chapter);
  };
  /** A run goes by the moment it was booked: on the wall, among the tapes and in the book. */
  const scribe = new Scribe((at) => void write(at));
  const readNovel = async (at: Chapter | null) => {
    const told = await novel.list();
    novelView.open(told.length > 0 || !at ? told : [at], at?.id);
  };
  /** The tapes of the last runs; and when the run was over whose tape is not among them yet. */
  const tapes = new TapeShelf();
  let unshelved: number | null = null;
  const shelve = () => {
    const { film } = recorder;
    if (unshelved !== null && film) void tapes.keep({ ...film, id: unshelved });
    unshelved = null;
  };
  /** What the run will be remembered by: pictures of its great moments, for its 繪卷. */
  const portray = (spot: Spot | null, whole: boolean) => {
    const { panorama } = session.rift;
    const seen = spot && new THREE.Vector3(spot.x, 0, spot.z).project(follow.camera);
    const all = (size: number, flat = 1) => (size - 2 * panorama!.bare) * follow.pixelsPerMeter * flat;
    const { x, y, width, height, to } =
      whole && panorama
        ? wholeFrame(view, all(panorama.wide), all(panorama.deep, follow.sight.flat))
        : { ...sceneFrame(view, seen), to: null };
    const picture = document.createElement("canvas");
    picture.width = to?.width ?? width;
    picture.height = to?.height ?? height;
    for (const layer of [renderer.domElement, fxLayer.canvas])
      picture.getContext("2d")!.drawImage(layer, x, y, width, height, 0, 0, picture.width, picture.height);
    return picture;
  };
  const chronicle = new Chronicle(session, portray, () => void putAway());
  remember = (name, x, z, _size, value) => chronicle.hear(name, x, z, value);
  chronicle.onNote = (id, title) => recorder.mark(id, title);
  const ventView = new VentView(session.eruptions);
  scene.add(ventView.group);
  const poolView = new PoolView(session.pools);
  scene.add(poolView.group);
  const pillarView = new PillarView(session.pillars);
  scene.add(pillarView.group);
  const bannerView = new BannerView(session.banners, () => progress.bannerOf(session.heroId));
  scene.add(bannerView.group);
  const eldertreeView = new EldertreeView(session.eldertrees, sceneryModels);
  scene.add(eldertreeView.group);
  const brambleView = new BrambleView(session.brambles);
  const stagView = new StagView(session.friend);
  scene.add(brambleView.group, stagView.group);
  const frostView = new FrostView(session.frost);
  const secretView = new SecretView(session.secrets);
  scene.add(secretView.group);
  const legacyView = new LegacyView(session.legacy);
  const rivalView = new RivalView(session.vendetta, swarm, (id) => progress.bannerOf(id));
  const guardView = new GuardView(session.blackBanner);
  scene.add(guardView.group);
  const relicView = new RelicView(session.relics);
  scene.add(relicView.group);
  const towerView = new TowerView(session.tower, swarm);
  const omenView = new OmenView(
    session.omens,
    swarm,
    { sky, ambient, sun },
    () => (skyView.open ? skyView.light : (session.rift.inside ? session.rift.def : STAGES[dressed!]).look),
    CONFIG.enemyCapacity,
  );
  omenView.wear(heroAsset);
  const ployView = new PloyView(session.ploys, swarm);
  scene.add(omenView.group, ployView.group, skyView.group);
  let lutist = false;
  let drummers = false;
  const colossusView = new ColossusView(session.colossus, hero, (id) => assets.colossus(id));
  scene.add(colossusView.group);
  let nextColossus: FactionId | null = null;
  /** The giant the army would become now is loaded and drawn once out of sight, before it is called. */
  const foreseeColossus = () => {
    const { next } = session.colossus;
    if (next === nextColossus || army.list.length === 0) return;
    nextColossus = next;
    void assets.unitOf({ kind: "colossus", id: next }).then(() => {
      colossusView.prepare(next);
      return renderer.compileAsync(colossusView.group, follow.camera, scene);
    });
  };
  const mountView = new MountView(session.mounts, hero);
  scene.add(mountView.group);
  const generalView = new GeneralView(session.generals);
  const risenView = new RisenView(session.risen, swarm);
  const dancerView = new DancerView(session.dance);
  const kegView = new KegView(session.kegs, effects);
  const harpView = new HarpView(session.harp);
  const schoolView = new SchoolView(session, swarm, () => progress.bannerOf(session.heroId));
  schoolView.wear(heroAsset);
  scene.add(risenView.group, dancerView.group, kegView.group, harpView.group, schoolView.group);
  const challengeView = new ChallengeView(session.challenge, session.generals);
  scene.add(generalView.group, challengeView.group);
  // Everything that belongs to the battlefield is out of sight inside 通天塔.
  const outside = new THREE.Group();
  /** What is the battlefield's own, and not to be met behind a rift. */
  const landmarks = new THREE.Group();
  landmarks.add(
    ventView.group,
    poolView.group,
    pillarView.group,
    bannerView.group,
    eldertreeView.group,
    brambleView.group,
  );
  landmarks.add(secretView.group, legacyView.group);
  const forestBossView = new ForestBossView(session, swarm, models, {
    trees: sceneryModels,
    effects,
    prepare: (object) => void renderer.compileAsync(object, follow.camera, scene),
  });
  landmarks.add(forestBossView.group, frostView.group);
  const frostWorksView = new FrostWorksView(session.hazards.frost, {
    models,
    effects,
    prepare: (object) => void renderer.compileAsync(object, follow.camera, scene),
  });
  scene.add(frostWorksView.group);
  scene.add(rivalView.group);
  const leafView = new LeafView(swarm, army);
  scene.add(leafView.mesh);
  const frostCrowdView = new FrostCrowdView(swarm, session.ai.frost);
  scene.add(frostCrowdView.group);
  outside.add(ground.object, landmarks);
  scene.add(outside, towerView.group);
  session.tower.onMove = () => {
    const { inside } = session.tower;
    outside.visible = !inside;
    const scenery = sceneries.get(session.stageId);
    if (scenery) scenery.visible = !inside;
    scene.background = inside ? VOID : sky;
    // (Outside, the sky takes over again by itself.)
    if (inside) dress(session.stage.look);
    follow.snapTo(hero.position);
  };
  // 鏡中擂台: the whole run is fought there, and nothing of any battlefield is to be seen.
  const arenaView = new ArenaView(session.arena, swarm, models);
  scene.add(arenaView.group, arenaView.reflected);
  /** The rules ask whether somebody is loaded: of a run that is watched it is known what they were told. */
  const told = (yes: boolean) => (shows.on ? shows.answer() : recorder.answer(yes));
  session.arena.ready = (ids) => told(withCalled(ids).every((id) => assets.hasEnemy(id)));
  /** Whoever may be needed in the ring next. */
  const ringNeeds = () =>
    withCalled([...session.arena.coming, ...(session.risen.raises ? [ARENA.bones] : [])]);
  /** Who is seen in its floor. */
  const mirrored = new Set<THREE.Object3D>([
    arenaView.reflected,
    hero.object,
    swarm.group,
    models.group,
    army.group,
    risenView.group,
    kegView.group,
    dancerView.group,
    colossusView.group,
  ]);
  const eye = { x: 0, z: 0 };
  /** Where the camera looks: at the hero, in the ring a little toward its middle. */
  const gaze = () => {
    const { x, z } = hero.position;
    if (session.throne.on) return throneView.eye;
    if (session.sand.on) return sandView.eye;
    if (session.raid.on) {
      [eye.x, eye.z] = [x * RAID_LEAN.x, z * RAID_LEAN.z];
      return eye;
    }
    if (fateView.near === 1) return fateView.eye(innerWidth, innerHeight, follow.sight.flat);
    if (session.tale.on) return session.tale.sight ?? hero.position;
    if (!session.arena.inside) return session.rift.sight ?? hero.position;
    const there = session.arena.phase === "gates" ? RING_GATES : 0;
    [eye.x, eye.z] = [x * RING_LEAN, z * RING_LEAN + there];
    return eye;
  };
  /** (Whoever watches a run again may look around in it.) */
  const lookAt = () => {
    const { x, z } = gaze();
    [eye.x, eye.z] = [x + shows.look.x, z + shows.look.z];
    return eye;
  };
  /** The fight as it is now. */
  const draw = () => {
    const { arena } = session;
    if (!arena.inside) return renderer.render(scene, follow.camera);
    // (In the last round the hero's own reflection has stepped out of the floor.)
    if (arena.last) mirrored.delete(hero.object);
    else mirrored.add(hero.object);
    drawMirrored(renderer, scene, follow.camera, mirrored, arenaView.turned);
  };
  const stepIntoRing = () => {
    const { arena } = session;
    if (!arena.inside) return;
    outside.visible = false;
    const scenery = sceneries.get(dressed!);
    if (scenery) scenery.visible = false;
    light(ARENA_LIGHT);
    scene.background = NIGHT;
    follow.frame(RING_SHOT);
    follow.snapTo(hero.position);
    // Whoever holds the ring; as long as nobody does, the hero as they are.
    const { hero: holder } = arena.holder;
    arenaView.wear(heroAsset);
    if (holder)
      void assets.loadHero(holder).then(() => {
        if (arena.holder.hero === holder) arenaView.wear(assets.hero(holder));
      });
  };
  // 換你當魔王: the same battlefield from a little higher, and the eye goes after the hero without haste.
  const throneView = new ThroneView(session.throne, hero, swarm);
  scene.add(throneView.group);
  const sitDown = () => {
    if (!session.throne.on) return;
    follow.frame(THRONE_SHOT);
    throneView.begin();
    follow.snapTo(hero.position);
  };
  // 沙盤推演: a table on a desk, and nothing of any battlefield around it.
  const sandView = new SandView(session.sand, swarm, army, hero);
  scene.add(sandView.group);
  const sitAtTable = () => {
    if (!session.sand.on) return;
    outside.visible = landmarks.visible = ground.object.visible = false;
    const scenery = sceneries.get(dressed!);
    if (scenery) scenery.visible = false;
    light(SAND_LIGHT);
    scene.background = sky;
    follow.frame(SAND_SHOT);
    sandView.sit(innerWidth, innerHeight);
    const { x, z } = sandView.eye;
    follow.snapTo(new THREE.Vector3(x, 0, z));
  };
  // 英雄外傳: a battlefield with nothing of its own on it; the story brings what there is to see.
  const taleView = new TaleView(session.tale, swarm, hero);
  taleView.wear(heroAsset);
  taleView.cloth = () => bannerTexture(progress.bannerOf(session.heroId));
  scene.add(taleView.group);
  let paged = false;
  const turnPage = () => {
    const { on, id } = session.tale;
    if (!on && !paged) return;
    paged = on;
    landmarks.visible = !on;
    ground.clear(on);
    const scenery = sceneries.get(dressed!);
    if (scenery) scenery.visible = !on;
    if (!on) return follow.frame(null);
    follow.frame(TALE_SHOTS[id] ?? null);
    follow.snapTo(hero.position);
  };
  // 異界裂縫: another floor, light and scenery, far off from the battlefield.
  // 奇遇: whom the hero meets on a march.
  const fateView = new FateView((who) => assets.unitOf(who));
  fateView.wear(heroAsset);
  scene.add(fateView.group);
  /** What there is to see of whoever the hero has met. */
  const metNow = (): FateSight | null => {
    const { march, stageId, state, draft } = session;
    const met = session.met && mode === "run" ? march.at?.scene : undefined;
    // (What has come of it is read before anybody draws.)
    const reads = state === "levelup" && draft === "chance";
    const talks = reads || march.phase !== "held";
    return met ? { scene: met, giant: STAGES[stageId].events[0].enemy, talks } : null;
  };
  const riftView = new RiftView(session.rift, swarm, hero);
  scene.add(riftView.group);
  riftView.wear(heroAsset);
  const worlds = new Map<RiftId, THREE.Object3D>();
  /** What stands in world `id`; built while the rift to it is open. */
  const worldScenery = (id: RiftId): THREE.Object3D | undefined => {
    let object = worlds.get(id);
    if (!object && sceneryModels) {
      const set = RIFTS[id].scenery;
      object = buildScenery(sceneryModels, planScenery(set, seededRng(77), RIFT_EXTENT), set);
      object.position.set(RIFT.place.x, 0, RIFT.place.z);
      object.visible = false;
      worlds.set(id, object);
      scene.add(object);
      void renderer.compileAsync(object, follow.camera, scene);
    }
    return object;
  };
  session.rift.ready = (id) => told(!RIFTS[id].master || assets.hasEnemy(session.stage.finalBoss));
  let elsewhere = false;
  session.rift.onMove = () => {
    const { inside, id, def } = session.rift;
    if (inside === elsewhere) return;
    elsewhere = inside;
    const scenery = sceneries.get(session.stageId);
    if (scenery) scenery.visible = !inside;
    landmarks.visible = !inside;
    for (const object of worlds.values()) object.visible = false;
    const there = inside ? worldScenery(id) : undefined;
    if (there) there.visible = true;
    ground.object.position.set(inside ? RIFT.place.x : 0, 0, inside ? RIFT.place.z : 0);
    dress(inside ? def.look : session.stage.look);
    // (Seen from the side a floor without an end would hide what stands before it.)
    const shot = (inside && def.shot) || null;
    ground.object.visible = !shot;
    follow.frame(shot);
    omenView.reset();
    ployView.reset();
    follow.snapTo(hero.position);
  };
  /** The battlefield as it is while nobody fights: everything in its place, in its own light. */
  const tidy = () => {
    outside.visible = landmarks.visible = true;
    ground.clear(false);
    scene.background = sky;
    elsewhere = false;
    for (const object of worlds.values()) object.visible = false;
    const scenery = sceneries.get(dressed!);
    if (scenery) scenery.visible = true;
    ground.object.position.set(0, 0, 0);
    ground.object.visible = true;
    follow.frame(null);
    dress(STAGES[dressed!].look);
  };
  const campground = new Campground({
    scene,
    hero,
    assets,
    camera: menuCamera,
    progress,
    sceneryModels,
    move: (camp) => {
      tidy();
      follow.snapTo(hero.position);
      if (!camp) return;
      const scenery = sceneries.get(dressed!);
      if (scenery) scenery.visible = false;
      ground.object.position.set(CAMP.place.x, 0, CAMP.place.z);
      dress(camp);
    },
    fresh: (object) => {
      inMenus(object);
      void renderer.compileAsync(object, menuCamera.camera, scene);
    },
  });
  // 夜襲營地: the camp itself lies where the battlefields do, and nothing of any of those is to be seen.
  const raidView = new RaidView(session.raid, campground.view);
  scene.add(raidView.group);
  const standWatch = () => {
    if (!session.raid.on) return;
    landmarks.visible = false;
    const scenery = sceneries.get(dressed!);
    if (scenery) scenery.visible = false;
    campground.besiege();
    dress(campground.tonight);
    follow.frame(RAID_SHOT);
    raidView.begin(
      (id) => assets.unitOf({ kind: "hero", id }),
      (object) => void renderer.compileAsync(object, follow.camera, scene),
    );
    const { x, z } = gaze();
    follow.snapTo(new THREE.Vector3(x, 0, z));
  };
  session.onRestart = () => {
    ui.letterHud.begin(shows.on ? null : duel);
    forestBossView.reset();
    frostWorksView.reset();
    // (Its bosses set up much at once: that is ready before the first of them comes.)
    if (session.stageId === "frost") frostWorksView.prepare();
    mood.reset();
    omenView.reset();
    ployView.reset();
    feel.clear();
    fxPool.clear();
    shake.clear();
    hitStop.clear();
    // Already in for a run started from the menus; a restart from the console may change stage.
    const away = session.march.on || session.arena.inside || session.tale.on || session.raid.on;
    if (session.raid.on) assets.wantEnemies(withCalled(comersOf(session.raid.card)));
    assets.wantEnemies(needsOf(session.heroId, session.stageId, session.endless, away).enemies);
    if (session.arena.inside) assets.wantEnemies(ringNeeds());
    // (The story's own set is cleared away first: the ring and the throne set up theirs after it.)
    turnPage();
    stepIntoRing();
    sitDown();
    sitAtTable();
    standWatch();
  };
  // 遠征: on to another battlefield. Whoever can come to the stops after this one is fetched meanwhile.
  session.onMarch = () => {
    forestBossView.reset();
    frostWorksView.reset();
    if (session.stageId === "frost") frostWorksView.prepare();
    fxPool.clear();
    effects.sweep();
    omenView.reset();
    ployView.reset();
    dressStage(session.stageId);
    if (fateView.show(metNow())) void renderer.compileAsync(fateView.group, follow.camera, scene);
    follow.closeIn(fateView.near, MEET_SHOT);
    const { x, z } = lookAt();
    follow.snapTo(new THREE.Vector3(x, 0, z));
    assets.wantEnemies([...new Set(session.march.ahead.flatMap((stop) => session.march.comers(stop)))]);
  };
  const spawn = (n: number) => {
    const hp = enemyHpAt(session.elapsed);
    for (let k = 0; k < n; k++) swarm.spawn(hero.position.x, hero.position.z, hp);
  };
  spawn(CONFIG.stressEnemies);

  // Phones start in power-saver mode; the pause menu turns it off.
  const phone = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const settings = new Settings(storage, { saver: phone });
  /** Power saver: draws at most SAVER_FPS frames a second. */
  const pacer = new FramePacer();
  const applySettings = (data: SettingsData) => {
    sfx.setVolume(data.volume);
    sfx.setMuted(data.muted);
    music.setVolume(data.music, !data.muted && data.volume > 0);
    shake.enabled = data.shake;
    fxPool.budget = CONFIG.fxBudget * (data.saver ? SAVER_FX : 1);
    effects.density = data.saver ? SAVER_FX : 1;
    effects.strength = data.effects;
    pacer.minFrameMs = data.saver ? 1000 / SAVER_FPS : 0;
  };
  applySettings(settings.data);

  /** Wear the hero's model (only when it changes: a swap rebuilds the skinned clone). */
  const wearHero = (id: HeroId) => {
    gearView.fly(progress.bannerOf(id));
    const asset = assets.hero(id);
    if (asset === heroAsset) return;
    heroAsset = asset;
    hero.setModel(heroAsset);
    omenView.wear(heroAsset);
    fateView.wear(heroAsset);
    riftView.wear(heroAsset);
    schoolView.wear(heroAsset);
    taleView.wear(heroAsset);
    inMenus(hero.object);
  };

  /** What a run has to have loaded before it starts. `away`: it does not begin on a battlefield. */
  const needsOf = (
    id: HeroId,
    stageId: StageId,
    endless: boolean,
    away = false,
    { cleared, steed }: Pick<RunBoosts, "cleared" | "steed"> = progress.boosts(),
  ): RunNeeds => {
    const own = heroDef(id).startSoldier;
    // (A march begins on its map: every stop asks for its own when a road to it is picked. The ring asks for
    // whoever comes next while the hero is still choosing.)
    const there = away ? [] : stageEnemies(stageId, endless, cleared);
    // The hero's own giant may come from another battlefield.
    const enemies = [...new Set([...there, ...(steed ? [steed.id] : [])])];
    return { hero: id, enemies, soldiers: own ? [own] : [] };
  };
  /** Every soldier the next run could offer, with this hero. */
  const recruitable = (leader: HeroId, boosts: RunBoosts = progress.boosts()): SoldierId[] => {
    const factions = new Set([...BASE_FACTIONS, ...boosts.factions, heroDef(leader).emblem]);
    return (Object.keys(SOLDIERS) as SoldierId[]).filter((id) => {
      const def: SoldierDef = SOLDIERS[id];
      return factions.has(def.faction) && (!def.opensAfter || boosts.soldiers.includes(id));
    });
  };
  /** In the background from the title on: the last battlefield, the soldiers, the other heroes. */
  const loadAhead = () => {
    const { stage, endless } = progress.data;
    assets.wantEnemies(needsOf(titleHero, stage, endless).enemies);
    assets.wantSoldiers(recruitable(titleHero));
    assets.wantHeroes(HERO_IDS.filter((id) => progress.heroOpen(id)));
  };

  // Screens: the menus freeze the world behind them; a run plays it.
  /** How long the hero's banner has been waving (s). */
  let waves = 0;
  let mode: "title" | "camp" | "heroes" | "stages" | "loading" | "run" = "title";
  /** Where Esc on the hero select goes back to. */
  let heroesFrom: "title" | "camp" = "title";
  /** The run just won ends the story: its screen comes up in place of the results, which follow it. */
  let endingDue = false;
  /** The hero picked on the hero select, waiting for a stage. */
  let chosenHero: HeroId = session.heroId;
  /** Start a run: at once when its models are in, else behind a loading screen. */
  /** 懸賞 on the board when the run began, and who tells the player that one is fulfilled. */
  let wanted: readonly Bounty[] = [];
  const bountyWatch = new BountyWatch(session, ({ name }) => {
    session.announce(`懸賞達成：${name}`);
    sfx.play("bounty");
  });
  type Setting = Pick<Beginning, "hero" | "stage" | "endless" | "mode" | "boosts">;
  /**
   * Out of the menus and onto the field: whoever is needed there from the first moment is fetched behind a
   * loading screen that says where one `goes`. `all`: nobody will wait for a soldier's model later on.
   */
  const setOut = async (
    { hero: id, stage: stageId, endless, mode: runMode, boosts }: Setting,
    goes: string,
    all: boolean,
  ) => {
    shelve();
    title.hide();
    camp.hide();
    heroes.hide();
    stages.hide();
    campground.leave();
    const { march, arena, throne, tale, sand, raid } = runMode;
    const away = [march, arena, sand, raid].some((other) => other !== undefined) || tale === true;
    const needs = needsOf(id, stageId, endless, away, boosts);
    // (Those the equipment sends along stand there from the first moment.)
    needs.soldiers = [...needs.soldiers, ...bonusOf(boosts.gear).squires.keys()];
    if (throne) {
      const { roles, master } = HOSTS[stageId];
      needs.enemies = [...new Set([...needs.enemies, ...withCalled([...Object.values(roles), master])])];
    }
    if (tale) {
      const { cast, also = [], troops, joins = [] } = TALES[id];
      needs.enemies = [...new Set([...cast, ...also])];
      needs.soldiers = [...new Set([...troops.map(([soldier]) => soldier), ...joins])];
    } else if (all) needs.soldiers = [...new Set([...needs.soldiers, ...recruitable(id, boosts)])];
    if (sand) needs.enemies = foesAt(sand);
    if (raid) needs.enemies = withCalled(comersOf(raid));
    if (!assets.ready(needs)) {
      mode = "loading";
      loading.show(goes, () => assets.progress(needs));
      await assets.prepare(needs);
      wearHero(id);
      dressStage(stageId);
      if (arena) arenaView.build();
      if (sand) sandView.build();
      // Compile and upload what just arrived behind the loading screen, not in the first fight.
      await renderer.compileAsync(scene, follow.camera);
      renderer.render(scene, follow.camera);
      loading.hide();
    }
    mode = "run";
    wearHero(id);
    dressStage(stageId);
    gearView.wear(boosts.gear);
    const blazon = readBlazon(progress.bannerOf(id));
    session.army.colours = blazon && DYES[blazon.field].color;
    endingDue = false;
    ui.showOutcome(null);
    ui.visible = true;
  };
  /** 戰書: the one that came in, and the one this run is the answer to. */
  const letterbox = new Letterbox(storage);
  let duel: Letter | null = null;
  const answer = (letter: Letter) => {
    const { stage, endless, rank, seed, tale } = letter;
    void startRun(letter.hero, stage, endless, { rank, daily: null, seed, ...(tale && { tale }) }, letter);
  };
  const startRun = async (
    id: HeroId = session.heroId,
    stageId: StageId = session.stageId,
    endless: boolean = session.endless,
    runMode: Readonly<RunMode> = PLAIN_RUN,
    /** The letter it is the answer to: then the hero, the land and a full camp are lent. */
    letter: Letter | null = null,
  ) => {
    const { march, arena, throne, tale, yard, sand, raid } = runMode;
    // The daily challenge brings its own camp: full, whatever the player has.
    // (Whoever rides against the throne has the lands' people behind him, and nothing of the camp's.)
    const boosts =
      runMode.daily || (letter && !tale)
        ? dailyBoosts()
        : throne
          ? preyBoosts(progress.data.cleared)
          : tale
            ? taleBoosts(id)
            : yard
              ? NO_BOOSTS
              : sand
                ? tableBoosts(progress.data.cleared)
                : progress.boosts();
    const goes = march
      ? "整裝待發…"
      : arena
        ? "走進擂台…"
        : throne
          ? "坐上寶座…"
          : tale
            ? `翻到〈${TALES[id].name}〉那一頁…`
            : yard
              ? `走進${YARD_NAME}…`
              : sand
                ? "把沙抹平…"
                : raid
                  ? "營火旁，夜色漸深…"
                  : `前往${STAGES[stageId].name}…`;
    // (He who rides against the throne takes whom he likes at once, and at the table everybody may be for sale.)
    const all = throne !== undefined || sand !== undefined;
    await setOut({ hero: id, stage: stageId, endless, mode: runMode, boosts }, goes, all);
    if (!tale && !yard) assets.wantSoldiers(recruitable(id, boosts));
    tutorial.reset();
    // A new save's first run has the lessons to teach: no 天降異象 yet.
    const calm = !runMode.daily && !letter && progress.data.records.runs === 0;
    const { legacies, rivals } = progress.data;
    const fields = !(march || arena || throne || tale || yard || sand || raid || letter);
    duel = letter;
    recorder.begin(RULES, () =>
      session.restart(
        boosts,
        id,
        stageId,
        endless,
        { ...runMode, calm, school: letter ? (letter.school ?? undefined) : progress.schoolOf(id) },
        // (Where a march will go nobody knows yet; the ring is no battlefield, and a throne nobody's grave.)
        fields ? legacies[stageId] : null,
        fields ? rivals.on[stageId] : null,
      ),
    );
    dressStage(session.stageId);
    chronicle.begin();
    scribe.begin();
    // The day's challenge borrows everything, and so does a letter's: that fulfils nobody's 懸賞.
    wanted = runMode.daily || throne || tale || yard || sand || raid || letter ? [] : progress.bounties;
    bountyWatch.begin(wanted);
    legacyView.clear(sceneries.get(stageId));
    pause.enabled = true;
    // (On the throne the keys stand on the cards.)
    hint.style.display = throne || tale || yard || sand ? "none" : "";
    if (yard) racks.enter();
  };
  /** 重演: watch a run again. `back` is what comes after it. */
  const watch = async (tape: Tape, back: () => void) => {
    const { begin } = tape;
    await setOut(begin, "放映重演…", true);
    pause.enabled = false;
    hint.style.display = "none";
    autoplay = false;
    hero.immortal = false;
    wanted = [];
    bountyWatch.begin(wanted);
    app.classList.add("watching");
    ui.watching = true;
    afterwards = back;
    shows.open(tape);
    dressStage(session.stageId);
    legacyView.clear(sceneries.get(begin.stage));
    reel.open();
  };
  let afterwards: (() => void) | null = null;
  const leaveShow = () => {
    if (!shows.on) return;
    reel.close();
    shows.close();
    ui.watching = false;
    app.classList.remove("watching");
    showMenu("camp");
    afterwards?.();
  };
  const showMenu = (next: "title" | "camp" | "heroes" | "stages", notice = "") => {
    shelve();
    if (next === "heroes" && (mode === "title" || mode === "camp")) heroesFrom = mode;
    const from = mode === "run" ? "field" : mode === "title" ? "title" : "menu";
    if (mode === "run") {
      // Back from the field: on their own feet again, where a run begins.
      racks.leave();
      session.disband();
      hero.position.set(0, 0, 0);
      hero.reset();
      menuCamera.cut();
      sweep();
      omenView.reset();
      ployView.reset();
      throneView.leave();
      tidy();
    }
    mode = next;
    if (next !== "camp" && next !== "title") campground.leave();
    if (next === "camp" || next === "title") {
      // Whoever was looked at on the hero select has gone again.
      const own = progress.heroOpen(progress.data.hero) ? progress.data.hero : HERO_IDS[0];
      if (assets.heroReady(own)) wearHero(own);
      else void assets.loadHero(own).then(() => (mode === "camp" || mode === "title") && wearHero(own));
    }
    pause.enabled = false;
    ui.visible = false;
    hint.style.display = "none";
    title.hide();
    camp.hide();
    heroes.hide();
    stages.hide();
    if (next === "title") {
      campground.front();
      title.show();
    } else if (next === "camp") {
      campground.enter(from);
      camp.show(notice);
    } else if (next === "heroes") heroes.show();
    else stages.show();
  };
  session.onEnd = (report) => {
    // (What is only watched was booked long ago, and nothing counts in the yard.)
    if (shows.on || session.yard.on) return;
    // A retreat shows the same end panel as a death: the damage table and the merit earned.
    const outcome = progress.recordRun(report, Math.random, duel);
    if (duel && against(duel, report) > 0) letterbox.settle(duel);
    const now = Date.now();
    history.book(report, outcome.merit, now);
    recorder.end();
    if (session.elapsed >= TOLD_FROM) unshelved = now;
    ui.showOutcome(outcome, duel);
    chronicle.finish();
    scribe.book(now);
    endingDue = outcome.ending;
    // The controls line would lie over the results on a small screen.
    hint.style.display = "none";
  };

  const portraits = new Portraits(renderer, assets);
  const ui = new GameUi(
    app,
    session,
    portraits,
    {
      // (In the ring somebody else may be waiting in the last round by now.)
      again: () => {
        if (duel) return answer(duel);
        const { heroId, stageId, endless, mode: last } = session;
        // (…and at the table other peoples.)
        const { arena, sand, raid } = last;
        const next = {
          ...last,
          ...(arena && { arena: ringCard(progress) }),
          ...(sand && { sand: progress.nextTable() }),
          ...(raid && { raid: progress.nextRaid(heroId) }),
        };
        void startRun(heroId, (next.sand ?? next.raid)?.lands[0] ?? stageId, endless, next);
      },
      camp: () => showMenu("camp"),
      scroll: () => unroll(tale()),
      novel: () => void readNovel(chapter),
      letter: () => {
        const sealed = { seed: session.runSeed, banner: progress.bannerOf(session.heroId) };
        const letter = letterOf(session.report(), { ...sealed, pace: ui.letterHud.pace });
        return letter && letterText(letter, location.origin + location.pathname);
      },
      replay: () => {
        const { film } = recorder;
        if (film) void watch(film, () => {});
      },
    },
    sfx,
  );
  const scrollView = new ScrollView(app, sfx);
  const novelView = new NovelView(app, () => (sfx.isMuted ? 0 : sfx.level), sfx);
  /** The scroll of the run that is over. */
  const tale = (): Tale<HTMLCanvasElement> => {
    const { heroId, stageId, endless, elapsed, kills, mode: played, arena } = session;
    const ending = chronicle.ending ?? "home";
    const ring = arena.inside && { arena: { rounds: arena.won } };
    const night = played.throne && { throne: played.throne };
    const own = played.tale && { tale: { medals: session.tale.record()?.medals ?? 0 } };
    const table = session.sand.record(elapsed);
    const desk = table && { sand: { grade: table.grade, broken: table.broken } };
    const fire = played.raid && { raid: { grade: played.raid.grade } };
    const facts = {
      hero: heroId,
      stage: stageId,
      rank: played.rank,
      endless,
      ending,
      ...ring,
      ...night,
      ...own,
      ...desk,
      ...fire,
    };
    const banner = progress.bannerOf(heroId);
    const done = { ...facts, seconds: elapsed, kills, date: new Date(), ...(banner && { banner }) };
    const { route, path } = session.march;
    if (!route) return { facts: done, leaves: chronicle.story };
    // A march's begins with the map, and the way they went.
    const { stops } = session.march.record(ending === "won")!;
    const chart = { title: "行軍輿圖", at: 0, picture: paintChart(route, path), drawn: true };
    const goal = route.lands.at(-1)!.stage;
    return { facts: { ...done, march: { goal, stops } }, leaves: [chart, ...chronicle.story] };
  };
  const unroll = (scroll: Tale<HTMLCanvasElement>) => {
    const { facts } = scroll;
    const name = `殘旗繪卷-${fieldName(facts, facts.stage, facts.hero)}-${dayKey(facts.date)}`;
    scrollView.open((scale) => paintScroll(scroll, scale), name);
  };
  ui.sight = () => follow.sight;
  ui.night.sight = () => follow.sight;
  ui.table.sight = () => follow.sight;
  ui.night.novice = () => progress.data.throne.runs === 0;
  ui.table.novice = () => progress.data.sand.runs === 0;
  throneView.aim = ui.night.aim;
  /** Scenes of 奇遇 whose people have arrived. */
  const peopled = new Set<SceneId>();
  /** Whom `offer` would bring and who is not in yet: resolves when they are (null: nobody is missing). */
  const missing = (offer: Offer): Promise<unknown> | null => {
    const there = (enemies: EnemyId[]) => {
      const needs = { hero: session.heroId, soldiers: [], enemies };
      return assets.ready(needs) ? null : assets.prepare(needs);
    };
    if (offer.kind === "tower") return offer.go ? there(callers(offer.floor.bosses)) : null;
    if (offer.kind === "road") {
      const { scene: met, stage } = offer.stop;
      const comers = there(session.march.comers(offer.stop));
      if (!met || peopled.has(met)) return comers;
      // Whoever stands in the scene, too. (Without them it is only a little empty.)
      const people = peopleOf(met, STAGES[stage].events[0].enemy).map((who) => assets.unitOf(who));
      return Promise.all([comers, Promise.allSettled(people)]).then(() => peopled.add(met));
    }
    const ids = recruitsIn([offer]);
    return assets.soldiersReady(ids) ? null : assets.loadSoldiers(ids);
  };
  ui.missing = missing;
  /** 練武場: what lies there, beside the field. */
  const racks = new YardPanel(
    app,
    session,
    portraits,
    (who) => {
      if (typeof who !== "string") return missing(who);
      const needs = { hero: session.heroId, soldiers: [], enemies: withCalled([who]) };
      return assets.ready(needs) ? null : assets.prepare(needs);
    },
    sfx,
  );
  const tutorial = new Tutorial(progress);
  const lessons = new TutorialView(app, ui.draftNote, () => {
    sfx.play("uiMove");
    tutorial.skip();
  });
  const pause = new PauseMenu(
    app,
    session,
    settings,
    (data, changed) => {
      applySettings(data);
      if (changed === "pause" || changed === "volume") sfx.play("uiPause");
    },
    {
      active: () => tutorial.active,
      toggle: () => {
        if (tutorial.active) tutorial.skip();
        else {
          progress.replayLessons();
          tutorial.reset();
        }
      },
    },
    portraits,
    () => wanted,
  );
  pause.onRetreat = () => (session.yard.on ? showMenu("heroes") : session.retreat());
  ui.onPause = () => pause.toggle();
  const pace = new Pace(settings, (id) => progress.data.unlocked.includes(id));
  // (Another world goes at its own pace: one has to keep time with its drums.)
  ui.speed = () => (pace.open && !session.rift.inside && !session.tale.on && !shows.on ? pace.rate : null);
  ui.onSpeed = () => {
    if (mode !== "run" || pause.paused || session.state !== "playing" || ui.speed?.() === null) return;
    pace.next();
    sfx.play("uiMove");
  };
  const board = new BountyBoard(app, progress, portraits, sfx);
  const title = new TitleScreen(
    app,
    progress,
    portraits,
    {
      start: () => showMenu("heroes"),
      camp: () => showMenu("camp"),
      daily: (d) => void startRun(d.hero, d.stage, false, { rank: 0, daily: d }),
      answer,
    },
    board,
    letterbox,
    sfx,
  );
  /** 曲譜: the song somebody in the camp wants to hear, and for how long it has played (s). */
  const jukebox = {
    song: null as SongId | null,
    since: 0,
    play(id: SongId | null) {
      this.song = id;
      this.since = 0;
    },
    reading: () => music.reading(),
  };
  const camp = new CampScreen(
    app,
    progress,
    portraits,
    {
      start: () => showMenu("heroes"),
      back: () => showMenu("title"),
      ending: () => ending.show(),
      board: () => board.open(),
      den: () => {
        camp.hide();
        den.open();
      },
      history,
      tapes: () => tapes.fit(RULES),
      watch: (tape) => void watch(tape, () => camp.open("records")),
      chapters: async () => (await novel.list()).map(({ id }) => id),
      read: (at) => void novel.list().then((chapters) => novelView.open(chapters, at)),
      scrolls: async (row) => {
        const [chapters, kept] = await Promise.all([novel.list(), scrolls.list()]);
        if (chapters.length > 0) novelCover(row, chapters.length, () => novelView.open(chapters));
        scrollRow(row, kept, portraits, (scroll) => void unpackTale(scroll).then(unroll));
        return kept.length > 0 || chapters.length > 0;
      },
      songs: jukebox,
      gift: () => campground.takeGift(),
      changed: () => {
        campground.grow();
        gearView.fly(progress.bannerOf(progress.data.hero));
      },
    },
    sfx,
  );
  campground.walk.onArrive = (spot) => camp.use(spot);
  // 賭坊: a world of its own, drawn in place of the camp while it is open.
  const denView = new DenView(
    (who) => assets.unitOf(who),
    (object) => void renderer.compileAsync(object, denView.camera, denView.scene),
  );
  const den = new DenScreen(
    app,
    progress,
    portraits,
    denView,
    { leave: () => camp.show(), changed: () => campground.grow() },
    sfx,
  );
  const heroes = new HeroSelect(
    app,
    progress,
    portraits,
    {
      start: (id) => {
        chosenHero = id;
        showMenu("stages");
      },
      back: () => showMenu(heroesFrom),
      // (Anybody may be tried there, whoever has joined or not.)
      train: (id) => void startRun(id, DEFAULT_STAGE, false, { ...PLAIN_RUN, yard: true }),
    },
    board,
    sfx,
  );
  const stages = new StageSelect(
    app,
    progress,
    portraits,
    {
      start: (id, endless, rank) => void startRun(chosenHero, id, endless, { rank, daily: null }),
      back: () => showMenu("heroes"),
    },
    [
      marchMode(progress, (over) => startRun(chosenHero, undefined, false, { ...PLAIN_RUN, march: over })),
      arenaMode(
        progress,
        portraits,
        (arena) => startRun(chosenHero, DEFAULT_STAGE, false, { ...PLAIN_RUN, arena }),
        sfx,
      ),
      throneMode(
        progress,
        portraits,
        {
          prey: () => chosenHero,
          start: (throne, land) => void startRun(chosenHero, land, false, { ...PLAIN_RUN, throne }),
          look: (land) => stages.onChoice?.(land, false),
        },
        sfx,
      ),
      taleMode(progress, portraits, {
        hero: () => chosenHero,
        start: () => void startRun(chosenHero, TALES[chosenHero].land, false, { ...PLAIN_RUN, tale: true }),
      }),
      sandMode(
        progress,
        {
          hero: () => chosenHero,
          start: (sand) => void startRun(chosenHero, sand.lands[0], false, { ...PLAIN_RUN, sand }),
        },
        sfx,
      ),
      raidMode(
        progress,
        {
          hero: () => chosenHero,
          start: (raid) => void startRun(chosenHero, raid.lands[0], false, { ...PLAIN_RUN, raid }),
        },
        sfx,
      ),
    ],
    board,
    sfx,
  );
  /** The hero highlighted last on the hero select. */
  let shownHero: HeroId = chosenHero;
  heroes.onChoice = (id) => {
    shownHero = id;
    // Locked heroes are shown too, as a look at what the camp can unlock.
    if (mode !== "heroes") return;
    if (assets.heroReady(id)) return wearHero(id);
    // Until its model is in, the one before stays; then the latest choice is worn.
    void assets.loadHero(id).then(() => {
      if (mode === "heroes" && shownHero === id) wearHero(id);
    });
  };
  stages.onChoice = (id, endless) => {
    // The hero already stands on the battlefield being looked at.
    dressStage(id);
    assets.wantEnemies(needsOf(chosenHero, id, endless).enemies);
  };
  const ending = new EndingScreen(app, progress, sfx);
  /** 存成影片: a stretch of a run that is watched, as a file. */
  const film = Film.possible ? new Film() : null;
  const cut = async () => {
    if (!film) return;
    if (!film.runs) {
      const { width, height } = view.seen;
      film.begin(width, height, sfx.listen());
      if (shows.still) shows.toggle();
      return;
    }
    const { mode: played, stageId, heroId } = session;
    const file = await film.end(`殘旗重演-${fieldName(played, stageId, heroId)}-${dayKey(new Date())}`);
    if (file) await saveFile(file);
  };
  /** What is written on a picture of the fight. */
  const titles = () => {
    const { heroId, stageId, elapsed, kills, mode: played } = session;
    return {
      who: `${heroDef(heroId).name}・${fieldName(played, stageId, heroId)}`,
      tally: `${clock(elapsed)}　${kills.toLocaleString("en-US")} 斬`,
      moment: shows.passing?.title ?? "",
    };
  };
  const layers = [renderer.domElement, fxLayer.canvas];
  /** 留影: the pause panel makes room, and the camera is the player's. */
  const photo = new PhotoMode(
    app,
    {
      sight: () => follow.sight,
      hero: () => hero.position,
      perMetre: () => (follow.pixelsPerMeter * view.scale) / (window.devicePixelRatio || 1),
      hold: (pose) => follow.hold(pose),
    },
    sfx,
  );
  pause.onPhoto = () => photo.enter();
  const develop = () => {
    const picture = snapshot(layers, view.corner, view.seen, photo.titled ? titles() : null);
    photo.show(picture);
    const { mode: played, stageId, heroId } = session;
    const name = `殘旗留影-${fieldName(played, stageId, heroId)}-${dayKey(new Date())}.png`;
    picture.toBlob((blob) => void (blob && saveFile(new File([blob], name, { type: "image/png" }))));
  };
  /** One more picture of it. */
  const shoot = (dt: number) => {
    if (photo.due) develop();
    shows.brisk = film?.runs === true;
    if (!film?.runs) return;
    const { width, height } = view.seen;
    if (!shows.on || !film.fits(width, height)) return void cut();
    film.add(layers, view.corner, titles(), dt, shows.still || shows.rushing);
    if (film.seconds >= LONGEST || shows.over) void cut();
  };
  const reel = new ReplayBar(
    app,
    shows,
    {
      leave: leaveShow,
      film: film ? () => void cut() : undefined,
      photo: () => {
        if (!shows.still) shows.toggle();
        photo.enter();
      },
      filmed: () => (film?.runs ? film.seconds : null),
      scale: () => {
        const { metres, flat } = follow.sight;
        return { x: metres / innerHeight, z: metres / innerHeight / flat };
      },
    },
    sfx,
  );
  const hud = new Hud(app, CONFIG.showHud);
  watchTouch();
  const hint = app.appendChild(document.createElement("div"));
  hint.className = "hint";
  const keysHint = hint.appendChild(document.createElement("span"));
  keysHint.className = "key";
  keysHint.textContent = "WASD／方向鍵／拖曳 移動　空白鍵 切換陣形　Esc 暫停　M 靜音";
  const touchHint = hint.appendChild(document.createElement("span"));
  touchHint.className = "touch-only";
  touchHint.textContent = "按住畫面拖曳移動　點羈絆圖示看效果";
  const padHint = hint.appendChild(document.createElement("span"));
  padHint.className = "pad-only";
  padHint.textContent = "左搖桿 移動　A 切換陣形　X 萬軍化身　Start 暫停";
  // A phone switching apps (or a call coming in) leaves the run paused, not running unseen.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "run") pause.suspend();
  });
  // 戰書: a link that was opened. (The address is swept: a reload is no second letter.)
  const mail = (): boolean => {
    const came = letterbox.take(location.hash);
    if (came) window.history.replaceState(null, "", location.pathname + location.search);
    return came;
  };
  mail();
  window.addEventListener("hashchange", () => {
    if (!mail()) return;
    // (In the middle of a run it waits until the title is up again.)
    if (mode === "title") title.mail();
    else if (mode !== "run" && mode !== "loading") showMenu("title");
  });
  showMenu("title");

  const input = new Input(renderer.domElement, app);
  ui.night.listen(renderer.domElement);
  input.claimed = () => mode === "run" && ui.night.claims();
  input.onTap = (x, y) => {
    if (mode !== "camp" || camp.reading || den.visible) return;
    const { left, top, width, height } = renderer.domElement.getBoundingClientRect();
    campground.tap((x - left) / width, (y - top) / height);
  };
  const padControl = new PadControl({
    root: app,
    read: padInHand,
    scene: () => {
      if (den.visible) return den.steers ? "table" : "den";
      if (mode === "camp" && !camp.reading && !board.visible) return "walk";
      if (mode !== "run") return "menu";
      if (shows.on) return "replay";
      if (photo.on) return "photo";
      if (pause.paused) return "pause";
      if (session.state === "playing") return session.throne.on ? "throne" : "field";
      if (session.state !== "levelup") return "menu";
      return session.draft === "plan" ? "sand" : "draft";
    },
  });
  input.pad = padControl.pad.stick;
  /** The hero's life in the last frame: a pad hums when some of it is lost. */
  let felt = 0;
  input.onPress("KeyH", () => hud.toggle());
  input.onPress("KeyT", () => {
    if (mode === "run" && session.state === "playing" && !session.throne.on && !session.sand.on)
      session.tower.ask();
  });
  input.onPress("KeyX", () => ui.onSpeed?.());
  // (On the throne the army is not the player's, and at the sand table nobody can be told anything any more.)
  input.onPress("KeyF", () => {
    if (mode === "run" && !pause.paused && !session.throne.on && !session.sand.on) session.colossus.call();
  });
  input.onPress("Space", () => {
    if (mode !== "run" || session.throne.on || session.sand.on) return;
    if (session.rift.inside && !pause.paused) session.rift.press();
    else session.toggleFormation();
  });

  let lastFps = 0;
  let frames = 0;
  let fpsClock = 0;
  const profile = new FrameProfile();
  // The balance sim's bot can play in the browser: playtests, and benchmarks that need a real run.
  const bot = new Bot(1);
  let autoplay = CONFIG.bot;
  /** Whether everybody is in whom one of the cards could call. */
  const inReach = (offers: readonly Offer[]) => offers.every((offer) => missing(offer) === null);
  /** 換你當魔王 needs somebody on the throne, too. */
  let master = new ThronePlayer("cunning", 1);
  /** One of the cards, as the bot likes it. */
  const picks = () => (session.throne.on ? master.decree(session) : bot.pick(session));
  /** …and 沙盤推演 somebody at the table. */
  const planner = new SandBot(Math.random);
  let god = false;
  /** Keep the hero alive, if that was asked for. (No tape tells of it.) */
  const cheat = () => {
    hero.immortal = god;
    if (!god) return;
    hero.hp = hero.maxHp;
    recorder.drop();
  };
  const skip = (seconds: number) => {
    if (mode !== "run" || shows.on) return;
    const until = session.elapsed + seconds;
    const step: MoveVector = { x: 0, z: 0 };
    // Nothing of the skipped stretch is seen or heard: no effects, no sounds.
    const muted = sfx.isMuted;
    sfx.setMuted(true);
    // Inside 通天塔 the run's clock stands still.
    const atMost = session.time + seconds + 600;
    while (
      session.elapsed < until &&
      session.time < atMost &&
      (session.state === "playing" || session.state === "levelup")
    ) {
      if (session.state === "levelup") {
        if (session.sand.on) planner.play(session);
        else session.choose(picks());
        continue;
      }
      if (session.throne.on) {
        master.act(session);
        Object.assign(step, master.stick);
      } else bot.steer(session, swarm, gems, step);
      cheat();
      recorder.drive(BOT_STEP, step);
    }
    sfx.setMuted(muted);
    sweep();
    follow.snapTo(hero.position);
  };
  // A browser's GPU timer query also counts waiting for the display (it read 11 ms where the scene
  // took 0.3), so GPU cost is measured by drawing offscreen and waiting for the result instead.
  const gpuProbe = (n = 60) => {
    const target = new THREE.WebGLRenderTarget(view.width, view.height);
    const pixel = new Uint8Array(4);
    renderer.setRenderTarget(target);
    // One render and read first, so compiling and uploads are not timed.
    renderer.render(scene, follow.camera);
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) renderer.render(scene, follow.camera);
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    const ms = (performance.now() - t0) / n;
    renderer.setRenderTarget(null);
    target.dispose();
    return Math.round(ms * 1000) / 1000;
  };
  /** Frames driven by `bench`, not by the display (the rAF loop stands aside meanwhile). */
  let benching = false;
  const bench = async ({
    at = 480,
    frames: count = 600,
    hero: heroId,
    stage: stageId,
    endless,
    run,
    keep = false,
  }: {
    at?: number;
    frames?: number;
    hero?: HeroId;
    stage?: StageId;
    endless?: boolean;
    run?: Partial<RunMode>;
    keep?: boolean;
  } = {}) => {
    // `keep`: measure the run as it is now (to compare settings on the same scene).
    autoplay = true;
    god = true;
    if (!keep || mode !== "run") {
      await assets.loadSoldiers(recruitable(heroId ?? session.heroId));
      await startRun(heroId ?? session.heroId, stageId ?? session.stageId, endless ?? session.endless, {
        ...PLAIN_RUN,
        ...run,
      });
      skip(at);
    }
    benching = true;
    try {
      // Fixed 60 Hz steps, each followed by a trip through the event loop (GPU timer results come
      // back there). Warm-up frames first: effects seen for the first time compile their shaders.
      await eachTask(30, () => tick(1 / 60));
      profile.record();
      let enemies = 0;
      await eachTask(count, () => {
        tick(1 / 60);
        enemies += swarm.alive;
      });
      const summary = profile.stop()!;
      return {
        ...summary,
        at: Math.round(session.elapsed),
        enemies: Math.round(enemies / count),
        soldiers: army.list.length,
        draws: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        fx: fxPool.count,
        gpu: gpuProbe(),
      };
    } finally {
      benching = false;
    }
  };
  window.__game = {
    session,
    chronicle,
    recorder,
    shows,
    watch: (tape: Tape) => watch(tape, () => {}),
    start: startRun,
    swarm,
    army,
    cues,
    music,
    fx: fxPool,
    spawn,
    stats: () => ({
      fps: lastFps,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      enemies: swarm.count,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
    }),
    autoplay: (on: boolean, keepAlive = false) => {
      autoplay = on;
      god = on && keepAlive;
    },
    skip,
    step: (n = 1) => {
      for (let i = 0; i < n; i++) tick(1 / 60);
    },
    bench,
    scene,
    gpuProbe,
    effects,
    draw,
    camera: follow.camera,
    den,
  };

  follow.snapTo(hero.position);
  // Compile every shader before the first frame so the game does not start with a hitch.
  await renderer.compileAsync(scene, follow.camera);
  // The session's first army set off its recruit effect, which would hang frozen over the title.
  sweep();
  loading.hide();
  loadAhead();
  void keepOffline();

  let bakeClock = 0;
  /** Where a run is, as far as the music goes, and how hot it is there. */
  const songOfRun = (simDt: number): [SongId, Heat] => {
    const { rift, tower, arena, throne, march, stageId } = session;
    const playing = session.state === "playing";
    const heat = mood.update(playing ? simDt : 0, {
      elapsed: session.elapsed,
      bossAt: session.stage.bossAt,
      alive: swarm.alive,
      foe: session.foe(),
    });
    if (throne.on) return ["throne", heat];
    if (session.tale.on) return [session.tale.id, taleHeat(session.tale)];
    if (session.sand.on) return ["sand", sandHeat(session.sand)];
    if (session.raid.on) return ["raid", raidHeat(session.raid, heat, swarm.alive)];
    // (Every star brings another voice.)
    if (rift.inside && rift.id !== "drums") return [rift.id, rift.stars as Heat];
    if (arena.inside) return ["arena", heat];
    if (tower.inside) return ["tower", tower.fighting ? heat : 1];
    return march.fates.now ? ["fate", 0] : [stageId, heat];
  };
  /** What is asked for, and for how long (s); and what plays. */
  let asked: { song: SongId; since: number } = { song: "camp", since: 0 };
  let playing: SongId = "camp";
  /** And outside of one: whoever is being looked at has a song, and so has every land on the map. */
  const songOfMenu = (dt: number): [SongId, Heat] => {
    // (What plays on the way there goes on until one has arrived.)
    if (mode === "loading") return [playing, 0];
    if (den.visible) return ["den", den.playing ? 2 : 0];
    if (mode === "heroes") return [shownHero, 0];
    // (遠征 goes through all of them: there the road has one.)
    if (mode === "stages" && stages.place === "tale") return [chosenHero, 0];
    if (mode === "stages") return [stages.place === "march" ? "fate" : (stages.place as SongId), 0];
    if (!jukebox.song) return [progress.tune, 0];
    // (Left playing, it warms up as in a fight.)
    jukebox.since += dt;
    return [jukebox.song, Math.min(5, Math.floor(jukebox.since / WARMS)) as Heat];
  };
  /** Tell the music how things go (cheap: it acts only when something is due). */
  const updateMusic = (simDt: number, dt: number) => {
    const inRun = mode === "run";
    const [song, heat] = inRun ? songOfRun(simDt) : songOfMenu(dt);
    const track = trackFor(inRun, session.state);
    // (At the table one thinks to the music, and not over it.)
    const thinks = session.state === "levelup" && !(session.sand.on && session.draft === "plan");
    const duck = inRun && (pause.paused || shows.still || thinks);
    const hush =
      inRun &&
      ((session.rift.inside && session.rift.def.hush === true) ||
        (session.tale.phase === "told" && HUSHED.has(session.tale.id)));
    // (The night is the boss's: whoever lost it gets no line in his fanfare.)
    music.hero = session.throne.on ? null : session.heroId;
    if (asked.song !== song) asked = { song, since: 0 };
    const before = asked.since;
    asked.since += dt;
    // (Leafing through heroes and lands, none begins before one stays with it.)
    if (inRun || asked.since >= SETTLES) playing = song;
    music.update(track, playing, heat, duck, hush);
    tuneHarp(playing);
    if (before < HEARD && asked.since >= HEARD && !shows.on) progress.hear(song);
  };

  const move: MoveVector = { x: 0, z: 0 };
  const timer = new THREE.Timer();
  timer.connect(document);
  const tutorialScene = () => ({
    playing: session.state === "playing" && !pause.paused,
    draft: session.state === "levelup" ? session.draft : null,
    heroX: hero.position.x,
    heroZ: hero.position.z,
    gems: gems.count,
    level: session.xp.level,
    xp: session.xp.xp,
    soldiers: army.list.length,
    formation: army.formation,
    pointing: ui.pointing,
  });
  /** Seconds of the display, paused or not. */
  let padClock = 0;
  /** One frame: simulate `realDt` seconds, draw, and time every part. */
  const tick = (realDt: number) => {
    padClock += realDt;
    padControl.update(padClock);
    // Clamp the simulation step so a stalled tab does not teleport the swarm on resume.
    const dt = Math.min(realDt, 0.05);

    // A hit-stop freezes the world (and its effects); shake and the camera keep real time.
    const halted = pause.paused || shows.still;
    const frozen = halted || mode !== "run";
    const realStep = frozen ? 0 : shows.hasty ? dt : hitStop.step(dt);
    // 倍速: the battle and what is seen of it go faster; menus, sounds and the hit-stop keep real time.
    const speed = shows.on ? shows.rate : mode === "run" ? (ui.speed?.() ?? 1) : 1;
    const simDt = realStep * speed;
    if (mode === "run" && autoplay && !shows.on) {
      if (session.sand.on) planner.play(session);
      else if (session.state === "levelup" && inReach(session.offers)) session.choose(picks());
      if (session.throne.on) {
        if (session.state === "playing" && simDt > 0) master.act(session);
        Object.assign(move, master.stick);
      } else bot.steer(session, swarm, gems, move, simDt || BOT_STEP);
      cheat();
    }
    ui.night.pad = padControl.active ? padControl.pad.stick : null;
    ui.night.paused = pause.paused;
    // (Whoever watches a table again touches nothing on it.)
    ui.table.paused = pause.paused || shows.on;
    if (mode === "run" && !shows.on && padControl.active && settings.data.shake && hero.hp < felt - 1)
      rumble(0.25 + (2 * (felt - hero.hp)) / hero.maxHp, 140);
    felt = hero.hp;
    profile.begin();
    if (shows.on) {
      shows.update(realStep);
      reel.update(dt);
      ui.mark(shows.taken);
    } else if (mode === "run") {
      const goes = ui.night.steers && !autoplay ? STILL : autoplay ? move : input.read(move);
      recorder.drive(simDt, goes);
      if (recorder.done) shelve();
    }
    // (In the camp the hero goes by the camp's own rules.)
    else if (!campground.inside) session.update(0, STILL);
    profile.mark("sim");
    // The keys are told while a run begins; after that the line is only in the way.
    hint.classList.toggle("told", mode === "run" && session.elapsed > HINT_SECONDS);
    feel.update(session.state === "levelup" ? 0 : realStep, hero.position.x, hero.position.z);
    fxPool.update(hitStop.frozen || frozen ? 0 : dt * speed);
    profile.mark("feel");
    const { ploys } = session;
    models.update(
      swarm,
      session.state === "levelup" ? 0 : simDt * session.omens.pace,
      time.value,
      ploys.acts,
    );
    hazardView.update(time.value);
    ventView.update(hero.position.x, hero.position.z, time.value);
    poolView.update(hero.position.x, hero.position.z, time.value);
    pillarView.update(hero.position.x, hero.position.z, time.value);
    const still = session.state === "levelup";
    forestBossView.update(
      still ? 0 : simDt,
      time.value,
      hero.position.x,
      hero.position.z,
      follow.camera.right,
    );
    frostWorksView.update(still ? 0 : simDt, time.value, hero.position.x, hero.position.z);
    bannerView.update(hero.position.x, hero.position.z, time.value);
    eldertreeView.update(hero.position.x, hero.position.z, time.value);
    brambleView.update(hero.position.x, hero.position.z);
    stagView.update();
    const feet = session.mounts.riding ? 2.2 : 1;
    frostView.update(hero.position.x, hero.position.z, time.value, feet, skyView.hour);
    birdsView.update(hero.position.x, hero.position.z, time.value, session.eldertrees.def !== null);
    keepInSight(hero.position.x, hero.position.z);
    secretView.update(hero.position.x, hero.position.z, time.value, session.boons.includes("soulLantern"));
    chestBeacons.update(time.value);
    relicView.update(time.value);
    legacyView.update(hero.position.x, hero.position.z, time.value);
    rivalView.update(time.value);
    leafView.update(time.value);
    frostCrowdView.update(time.value);
    guardView.update(time.value);
    towerView.update(time.value, hero.position.x, hero.position.z);
    arenaView.update(time.value, hero.position.x, hero.position.z, settings.data.saver);
    if (mode === "run" && !session.ring.inside && !session.rift.inside && !session.sand.on)
      skyView.update(
        halted ? 0 : dt,
        {
          stage: session.stageId,
          elapsed: session.elapsed,
          endless: session.endless,
          // (On the throne it is the hero who sees the morning, or nobody does.)
          won: session.throne.on
            ? session.throne.phase === "dawn"
            : session.tale.on
              ? session.tale.won
              : session.raid.on
                ? session.raid.morning
                : session.state === "won",
          ...(session.throne.on && { hour: session.throne.hour }),
          ...(session.tale.on && { hour: taleHour(session.tale.id, session.tale.u) }),
          ...(session.raid.on && { hour: session.raid.hour, place: "camp" as const }),
        },
        hero.position.x,
        hero.position.z,
      );
    if (mode === "run") {
      omenView.update(halted ? 0 : dt * speed, time.value, hero.position.x, hero.position.z);
      ployView.update(time.value, hero.position.x, hero.position.z);
      const goes = session.state === "playing" || session.state === "levelup";
      throneView.update(halted ? 0 : dt * speed, time.value, goes);
      raidView.update(time.value, halted ? 0 : dt * speed, hero.position);
      if (session.sand.on) {
        const plans = session.sand.phase === "plan";
        sandView.update(halted ? 0 : dt, plans, innerWidth, innerHeight);
        // (Time stands still while one plans; whoever has been bought breathes all the same.)
        if (session.state === "levelup" && !halted) {
          for (const s of army.list) s.animate(dt, time.value, false);
          hero.pose(dt);
        }
      }
      if (session.ploys.id === "fort" && !lutist) {
        lutist = true;
        void assets.unitOf({ kind: "soldier", id: "priest" }).then((source) => ployView.wear(source));
      }
    }
    // In the menus the hero wears what the camp has on now; a run keeps what it set out with.
    if (mode !== "run" && mode !== "loading") gearView.wear(wornPieces(progress.data.forge));
    gearView.bow(mode === "heroes" || mode === "stages");
    if (!halted) waves += dt;
    gearView.update(waves, (slot) => mode === "run" && session.gearAtWork(slot));
    fateView.show(metNow());
    fateView.update(halted ? 0 : dt, waves, hero.position);
    riftView.update(time.value);
    taleView.update(time.value, halted ? 0 : dt * speed);
    foreseeColossus();
    colossusView.update(time.value);
    mountView.update(time.value);
    generalView.update(time.value);
    risenView.update(time.value, session.rift.inside);
    dancerView.update(time.value, session.rift.inside);
    kegView.update(session.rift.inside);
    schoolView.update(time.value, hero.position, mode !== "run" || session.rift.inside);
    harpView.update(hero.position.x, hero.position.z, mode !== "run" || session.rift.inside);
    // (So that the first to rise does not stall a frame.)
    if (risenView.prepare(time.value)) void renderer.compileAsync(risenView.group, follow.camera, scene);
    if (schoolView.prepare()) void renderer.compileAsync(schoolView.group, follow.camera, scene);
    challengeView.update(time.value);

    let shadow = 0;
    shadows.set(shadow++, hero.position.x, hero.position.z, 1.0);
    for (const cast of [
      mountView.shadow,
      riftView.shadow,
      ...fateView.shadows,
      stagView.shadow,
      ...generalView.shadows,
      ...frostCrowdView.shadows,
    ])
      if (cast.size > 0) shadows.set(shadow++, cast.x, cast.z, cast.size);
    const menu = mode === "run" || mode === "loading" ? null : mode;
    const giant = session.colossus;
    if (menu) {
      if (campground.inside)
        for (const { x, z, size } of campground.view.shadows) shadows.set(shadow++, x, z, size);
      shadows.commit(shadow);
    } else {
      if (session.raid.on)
        for (const { x, z, size } of [...campground.view.shadows, ...raidView.shadows])
          shadows.set(shadow++, x, z, size);
      if (giant.stands) shadows.set(shadow++, giant.x, giant.z, giant.radius * 3);
      else for (const s of army.list) if (!s.under) shadows.set(shadow++, s.position.x, s.position.z, 0.85);
      shadows.commit(shadows.crowd(shadow, swarm, time.value, ploys.shadows));
    }
    // Behind the pause menu and the results the picture stands still.
    if (frozen) shake.clear();
    else shake.update(dt);
    follow.setShake(shake.x, shake.y);
    follow.drawBack(session.rift.panorama);
    if (session.sand.on) follow.closeIn(sandView.near, SAND_NEAR);
    else follow.closeIn(fateView.near, MEET_SHOT);
    if (photo.on && padControl.active) photo.steer(realDt, padControl.pad.stick);
    follow.update(lookAt(), dt * speed);
    riftView.stage(follow.camera.position.x);
    const { x: groundX, z: groundZ } = ground.object.position;
    ground.follow(hero.position.x - groundX, hero.position.z - groundZ);
    if (den.visible) {
      den.stick = padControl.active ? padControl.pad.stick : null;
      den.update(dt, view.width, view.height);
      view.shift(0, 0);
    } else if (menu === "camp") {
      const goes = board.visible ? STILL : input.read(move);
      campground.update(dt, goes, camp.reading, view.width, view.height);
      camp.mark(campground.sign, campground.words);
      view.shift(0, 0);
    } else if (menu === "title") {
      campground.rest(dt, view.width, view.height);
      view.shift(0, 0);
    } else if (menu) {
      hero.pose(dt);
      menuCamera.update(hero.position, menuPose(menu, innerWidth, innerHeight), view.width, view.height, dt);
      view.shift(0, 0);
    } else view.shift(follow.subPixel.x, follow.subPixel.y);
    const size = mode !== "run" ? 0 : mountView.shadow.size > 0 ? RIDER : 1;
    effects.keepClear(follow.camera, view.width, view.height, follow.pixelsPerMeter, size);
    profile.mark("world");
    if (den.visible) renderer.render(denView.scene, denView.camera);
    else if (menu) renderer.render(scene, menuCamera.camera);
    else draw();
    profile.mark("render");
    fxLayer.render();
    shoot(dt);
    if (mode === "run" && !shows.on) chronicle.update();
    profile.mark("fx");
    if (endingDue && session.deadFor >= GAME_OVER_DELAY) {
      endingDue = false;
      ending.show();
    }
    portraits.update();
    if (mode === "run" && !shows.on) bountyWatch.update();
    ui.update(frozen ? 0 : dt);
    const { throne, tale: story, yard, sand, raid } = session;
    const learns = ![throne, story, yard, sand, raid].some(({ on }) => on);
    const taught = mode === "run" && !autoplay && learns && !shows.on;
    if (mode === "run") racks.update(performance.now());
    lessons.show(taught ? tutorial.update(dt, tutorialScene()) : null);
    updateMusic(simDt, dt);
    profile.mark("ui");

    bakeClock += realDt;
    if (mode !== "loading" && bakeClock >= BAKE_EVERY) {
      bakeClock = 0;
      // The next floors' bosses long before one stands on them.
      const { tower, challenge, elapsed, rift } = session;
      if (rift.phase === "open") {
        worldScenery(rift.id);
        if (riftView.prepare()) void renderer.compileAsync(riftView.group, follow.camera, scene);
        if (rift.id === "drums" && !drummers) {
          drummers = true;
          void assets.unitOf({ kind: "soldier", id: "drummer" }).then((source) => riftView.hire(source));
        }
      }
      if (session.arena.inside) assets.wantEnemies(ringNeeds());
      else if (tower.phase !== "none") assets.wantEnemies(callers(tower.coming));
      // Whoever will call the hero out is from another battlefield: he does not come before his looks do.
      else if (mode === "run" && elapsed > CHALLENGER_FROM) assets.wantEnemies([challenge.id]);
      assets.bakeAhead();
      if (mode === "run" && !shows.on) challenge.heed(assets.hasEnemy(challenge.id));
    }

    const cpu = profile.end();
    frames++;
    fpsClock += realDt;
    if (fpsClock >= 0.5) {
      lastFps = frames / fpsClock;
      frames = 0;
      fpsClock = 0;
    }
    hud.frame(realDt, cpu, renderer, {
      enemies: swarm.count,
      width: view.width,
      height: view.height,
      scale: view.scale,
      heroSource: heroAsset.source,
      enemySource: assets.enemySource,
      profile,
      vatTexels: assets.vatTexels,
    });
  };
  renderer.setAnimationLoop((timestamp) => {
    // Power saver: a 90 or 120 Hz screen would run the whole game twice as often for little gain.
    if (!pacer.due(timestamp)) return;
    timer.update(timestamp);
    if (!benching) tick(timer.getDelta());
  });
}

main().catch((err) => {
  console.error(err);
  const app = document.getElementById("app");
  if (app) app.textContent = `啟動失敗：${err instanceof Error ? err.message : String(err)}`;
});
