import * as THREE from "three";
import { CONFIG } from "./config";
import { Mood, trackFor } from "./audio/music/mood";
import { Music } from "./audio/music/Music";
import { Sfx } from "./audio/Sfx";
import { bakeEnemyVats, loadEnemySources } from "./assets/enemyKit";
import { placeholderHero } from "./assets/placeholderUnit";
import { createSoldierKit, loadSoldierSources } from "./assets/soldierKit";
import { loadUnit } from "./assets/unitLoader";
import { ARMY } from "./content/army";
import { BALANCE, enemyHpAt } from "./content/balance";
import { ENEMIES } from "./content/enemies";
import { HERO_IDS, heroDef, type HeroId } from "./content/heroes";
import { secretClearings } from "./content/secrets";
import { DEFAULT_STAGE, STAGES, type StageId } from "./content/stages";
import { FrameProfile, type ProfileSummary } from "./debug/FrameProfile";
import { Hud } from "./debug/Hud";
import { Feel } from "./feel/Feel";
import { HitStop } from "./feel/HitStop";
import { Shake } from "./feel/Shake";
import { Army } from "./game/army/Army";
import { Bot, BOT_STEP } from "./game/Bot";
import { Chests } from "./game/Chests";
import { SoulCrystals } from "./game/SoulCrystals";
import { enemyKinds, gameSwarmOptions } from "./game/enemies/kinds";
import { EnemySwarm } from "./game/EnemySwarm";
import { Gems } from "./game/Gems";
import { Hazards } from "./game/Hazards";
import { Hero } from "./game/Hero";
import { Input, type MoveVector } from "./game/Input";
import { Session } from "./game/Session";
import { Progress } from "./meta/Progress";
import { BlobShadows } from "./render/BlobShadows";
import { ChestBeacons } from "./render/ChestBeacons";
import { Effects } from "./render/Effects";
import { EnemyModels } from "./render/EnemyModels";
import { FollowCamera } from "./render/FollowCamera";
import { FxPool } from "./render/FxPool";
import { FramePacer } from "./render/framePacer";
import { HazardView } from "./render/HazardView";
import { PixelFxLayer } from "./render/PixelFxLayer";
import { PixelView } from "./render/PixelView";
import { PillarView } from "./render/PillarView";
import { PoolView } from "./render/PoolView";
import { SecretView } from "./render/SecretView";
import { VentView } from "./render/VentView";
import { CampScreen } from "./ui/CampScreen";
import { watchTouch } from "./ui/dom";
import { GameUi } from "./ui/GameUi";
import { HeroSelect } from "./ui/HeroSelect";
import { PauseMenu } from "./ui/PauseMenu";
import { Settings, type SettingsData } from "./ui/Settings";
import { StageSelect } from "./ui/StageSelect";
import { TitleScreen } from "./ui/TitleScreen";
import { createGround, SCATTER_EXTENT } from "./world/Ground";
import { buildScenery, loadSceneryModels, planScenery } from "./world/Scenery";
import { seededRng } from "./util/rng";

const STILL: MoveVector = { x: 0, z: 0 };
/** Power saver: the most frames drawn a second, and the share of the pixel-effect budget kept. */
const SAVER_FPS = 60;
const SAVER_FX = 0.5;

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
      swarm: EnemySwarm;
      army: Army;
      /** Cues go here: `__game.feel.emit("eliteDeath", x, z)` plays a moment by hand. */
      feel: Feel;
      /** Background music: `__game.music.stats()`. */
      music: Music;
      fx: FxPool;
      /** Spawn `n` extra enemies around the hero (stress testing). */
      spawn(n: number): void;
      stats(): { fps: number; draws: number; triangles: number; enemies: number };
      /** Let the bot play (and optionally keep the hero alive). */
      autoplay(on: boolean, god?: boolean): void;
      /** Fast-forward the current run by `seconds` without drawing (the bot plays). */
      skip(seconds: number): void;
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
        keep?: boolean;
      }): Promise<BenchResult>;
      scene: THREE.Scene;
      /**
       * GPU cost of drawing the current scene once (ms): `n` renders into an offscreen target, then a
       * pixel read waits for all of them. Unlike a timer query it never includes waiting for the
       * display, so it can compare settings on the same frozen scene.
       */
      gpuProbe(n?: number): number;
    };
  }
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

async function main(): Promise<void> {
  const app = document.getElementById("app")!;
  const loading = app.appendChild(document.createElement("div"));
  loading.className = "loading";
  loading.textContent = "LOADING…";

  const view = new PixelView(app, CONFIG.pixelHeight);
  const renderer = view.renderer;

  const scene = new THREE.Scene();
  const sky = new THREE.Color();
  scene.background = sky;
  const ambient = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.4);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 10, 6);
  scene.add(sun);
  const ground = createGround(STAGES[DEFAULT_STAGE].look);
  scene.add(ground.object);
  const sceneryModels = await loadSceneryModels(CONFIG.sceneryUrl).catch((err: unknown) => {
    // Scenery is decoration: the battlefield still works on the bare floor and stones.
    console.warn(`[scenery] ${CONFIG.sceneryUrl} failed to load`, err);
    return null;
  });
  /** Each stage's scenery, built the first time it is fought on. */
  const sceneries = new Map<StageId, THREE.Object3D>();
  let dressed: StageId | null = null;
  /** Light, floor and scenery for a stage. */
  const dressStage = (id: StageId) => {
    if (id === dressed) return;
    dressed = id;
    const stage = STAGES[id];
    sky.setHex(stage.look.sky);
    ambient.color.setHex(stage.look.ambient[0]);
    ambient.groundColor.setHex(stage.look.ambient[1]);
    sun.color.setHex(stage.look.sun);
    ground.use(stage.look);
    for (const object of sceneries.values()) object.visible = false;
    let scenery = sceneries.get(id);
    if (!scenery && sceneryModels) {
      const placements = planScenery(stage.scenery, seededRng(2024), SCATTER_EXTENT, secretClearings(id));
      scenery = buildScenery(sceneryModels, placements, stage.scenery);
      sceneries.set(id, scenery);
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
  const feel = new Feel({
    fx: fxPool,
    sound: sfx,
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

  const [heroList, enemyAssets, soldierAssets] = await Promise.all([
    Promise.all(HERO_IDS.map((id) => loadUnit(heroDef(id).unit, placeholderHero))),
    loadEnemySources(),
    loadSoldierSources(),
  ]);
  const heroAssets = Object.fromEntries(HERO_IDS.map((id, k) => [id, heroList[k]])) as Record<
    HeroId,
    (typeof heroList)[number]
  >;
  let heroAsset = heroAssets[HERO_IDS[0]];

  const hero = new Hero(heroAsset, BALANCE.hero);
  scene.add(hero.object);

  const time: THREE.IUniform<number> = { value: 0 };
  const vats = bakeEnemyVats(enemyAssets, CONFIG.vatFps);
  const swarm = new EnemySwarm(enemyKinds(vats), time, gameSwarmOptions());
  scene.add(swarm.group);
  const models = new EnemyModels(enemyAssets);
  scene.add(models.group);

  const gems = new Gems({
    capacity: BALANCE.xp.maxGems,
    magnetSpeed: BALANCE.xp.magnetSpeed,
    collectRadius: BALANCE.xp.collectRadius,
  });
  scene.add(gems.mesh);

  const effects = new Effects();
  scene.add(effects.group);

  const army = new Army(createSoldierKit(soldierAssets), { enemyRadius: ENEMIES.skeleton.radius, effects });
  scene.add(army.group);

  const shadows = new BlobShadows(CONFIG.enemyCapacity + ARMY.maxSoldiers + 1);
  scene.add(shadows.mesh);

  const hazards = new Hazards();
  const hazardView = new HazardView(hazards);
  scene.add(hazardView.group);
  const chests = new Chests();
  scene.add(chests.group);
  const chestBeacons = new ChestBeacons(chests);
  scene.add(chestBeacons.group);
  const crystals = new SoulCrystals();
  scene.add(crystals.group);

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
    cues: feel,
  });
  const ventView = new VentView(session.eruptions);
  scene.add(ventView.group);
  const poolView = new PoolView(session.pools);
  scene.add(poolView.group);
  const pillarView = new PillarView(session.pillars);
  scene.add(pillarView.group);
  const secretView = new SecretView(session.secrets);
  scene.add(secretView.group);
  session.onRestart = () => {
    mood.reset();
    feel.clear();
    fxPool.clear();
    shake.clear();
    hitStop.clear();
  };
  const spawn = (n: number) => {
    const hp = enemyHpAt(session.elapsed);
    for (let k = 0; k < n; k++) swarm.spawn(hero.position.x, hero.position.z, hp);
  };
  spawn(CONFIG.stressEnemies);

  const storage = typeof localStorage === "undefined" ? undefined : localStorage;
  // Phones start in power-saver mode; the pause menu turns it off.
  const phone = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const settings = new Settings(storage, { saver: phone });
  /** Power saver: draws at most SAVER_FPS frames a second. */
  const pacer = new FramePacer();
  const progress = new Progress(storage);
  const applySettings = (data: SettingsData) => {
    sfx.setVolume(data.volume);
    sfx.setMuted(data.muted);
    music.setVolume(data.music, !data.muted && data.volume > 0);
    shake.enabled = data.shake;
    fxPool.budget = CONFIG.fxBudget * (data.saver ? SAVER_FX : 1);
    pacer.minFrameMs = data.saver ? 1000 / SAVER_FPS : 0;
  };
  applySettings(settings.data);

  /** Wear the hero's model (only when it changes: a swap rebuilds the skinned clone). */
  const wearHero = (id: HeroId) => {
    if (heroAssets[id] === heroAsset) return;
    heroAsset = heroAssets[id];
    hero.setModel(heroAsset);
  };

  // Screens: the menus freeze the world behind them; a run plays it.
  let mode: "title" | "camp" | "heroes" | "stages" | "run" = "title";
  /** Where Esc on the hero select goes back to. */
  let heroesFrom: "title" | "camp" = "title";
  /** The hero picked on the hero select, waiting for a stage. */
  let chosenHero: HeroId = session.heroId;
  const startRun = (
    id: HeroId = session.heroId,
    stageId: StageId = session.stageId,
    endless: boolean = session.endless,
  ) => {
    mode = "run";
    title.hide();
    camp.hide();
    heroes.hide();
    stages.hide();
    wearHero(id);
    dressStage(stageId);
    session.restart(progress.boosts(), id, stageId, endless);
    ui.showOutcome(null);
    ui.visible = true;
    pause.enabled = true;
    hint.style.display = "";
  };
  const showMenu = (next: "title" | "camp" | "heroes" | "stages", notice = "") => {
    if (next === "heroes" && (mode === "title" || mode === "camp")) heroesFrom = mode;
    mode = next;
    pause.enabled = false;
    ui.visible = false;
    hint.style.display = "none";
    title.hide();
    camp.hide();
    heroes.hide();
    stages.hide();
    if (next === "title") title.show();
    else if (next === "camp") camp.show(notice);
    else if (next === "heroes") heroes.show();
    else stages.show();
  };
  session.onEnd = (report) => {
    // A retreat shows the same end panel as a death: the damage table and the merit earned.
    ui.showOutcome(progress.recordRun(report));
  };

  const ui = new GameUi(app, session, { again: () => startRun(), camp: () => showMenu("camp") }, sfx);
  const pause = new PauseMenu(app, session, settings, (data, changed) => {
    applySettings(data);
    if (changed === "pause" || changed === "volume") sfx.play("uiPause");
  });
  pause.onRetreat = () => session.retreat();
  ui.onPause = () => pause.toggle();
  const title = new TitleScreen(
    app,
    progress,
    { start: () => showMenu("heroes"), camp: () => showMenu("camp") },
    sfx,
  );
  const camp = new CampScreen(
    app,
    progress,
    { start: () => showMenu("heroes"), back: () => showMenu("title") },
    sfx,
  );
  const heroes = new HeroSelect(
    app,
    progress,
    {
      start: (id) => {
        chosenHero = id;
        showMenu("stages");
      },
      back: () => showMenu(heroesFrom),
    },
    sfx,
  );
  const stages = new StageSelect(
    app,
    progress,
    { start: (id, endless) => startRun(chosenHero, id, endless), back: () => showMenu("heroes") },
    sfx,
  );
  heroes.onChoice = (id) => {
    // Locked heroes are shown too, as a look at what the camp can unlock.
    if (mode === "heroes") wearHero(id);
  };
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
  // A phone switching apps (or a call coming in) leaves the run paused, not running unseen.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "run") pause.suspend();
  });
  showMenu("title");

  const input = new Input(renderer.domElement, app);
  input.onPress("KeyH", () => hud.toggle());
  input.onPress("Space", () => {
    if (mode === "run") session.toggleFormation();
  });

  let lastFps = 0;
  let frames = 0;
  let fpsClock = 0;
  const profile = new FrameProfile();
  // The balance sim's bot can play in the browser: playtests, and benchmarks that need a real run.
  const bot = new Bot(1);
  let autoplay = CONFIG.bot;
  let god = false;
  const skip = (seconds: number) => {
    if (mode !== "run") return;
    const until = session.elapsed + seconds;
    const step: MoveVector = { x: 0, z: 0 };
    // Nothing of the skipped stretch is seen or heard: no effects, no sounds.
    const muted = sfx.isMuted;
    sfx.setMuted(true);
    while (session.elapsed < until && (session.state === "playing" || session.state === "levelup")) {
      if (session.state === "levelup") {
        session.choose(bot.pick(session));
        continue;
      }
      bot.steer(session, swarm, gems, step);
      if (god) hero.hp = hero.maxHp;
      hero.immortal = god;
      session.update(BOT_STEP, step);
    }
    sfx.setMuted(muted);
    feel.clear();
    fxPool.clear();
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
    keep = false,
  }: {
    at?: number;
    frames?: number;
    hero?: HeroId;
    stage?: StageId;
    endless?: boolean;
    keep?: boolean;
  } = {}) => {
    // `keep`: measure the run as it is now (to compare settings on the same scene).
    autoplay = true;
    god = true;
    if (!keep || mode !== "run") {
      startRun(heroId ?? session.heroId, stageId ?? session.stageId, endless ?? session.endless);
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
    swarm,
    army,
    feel,
    music,
    fx: fxPool,
    spawn,
    stats: () => ({
      fps: lastFps,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      enemies: swarm.count,
    }),
    autoplay: (on: boolean, keepAlive = false) => {
      autoplay = on;
      god = on && keepAlive;
    },
    skip,
    bench,
    scene,
    gpuProbe,
  };

  follow.snapTo(hero.position);
  // Compile every shader before the first frame so the game does not start with a hitch.
  await renderer.compileAsync(scene, follow.camera);
  loading.remove();

  /** Tell the music how the fight goes (cheap: it acts only when something is due). */
  const updateMusic = (simDt: number) => {
    const playing = session.state === "playing";
    const heat = mood.update(playing ? simDt : 0, {
      elapsed: session.elapsed,
      bossAt: session.stage.bossAt,
      alive: swarm.alive,
      foe: session.foe(),
    });
    const duck = mode === "run" && (pause.paused || session.state === "levelup");
    music.update(trackFor(mode === "run", session.state), session.stageId, heat, duck);
  };

  const move: MoveVector = { x: 0, z: 0 };
  const timer = new THREE.Timer();
  timer.connect(document);
  /** One frame: simulate `realDt` seconds, draw, and time every part. */
  const tick = (realDt: number) => {
    // Clamp the simulation step so a stalled tab does not teleport the swarm on resume.
    const dt = Math.min(realDt, 0.05);

    // A hit-stop freezes the world (and its effects); shake and the camera keep real time.
    const frozen = pause.paused || mode !== "run";
    const simDt = frozen ? 0 : hitStop.step(dt);
    if (mode === "run" && autoplay) {
      if (session.state === "levelup") session.choose(bot.pick(session));
      bot.steer(session, swarm, gems, move, simDt || BOT_STEP);
      if (god) hero.hp = hero.maxHp;
      hero.immortal = god;
    }
    profile.begin();
    session.update(simDt, mode !== "run" ? STILL : autoplay ? move : input.read(move));
    profile.mark("sim");
    feel.update(session.state === "levelup" ? 0 : simDt, hero.position.x, hero.position.z);
    fxPool.update(hitStop.frozen || frozen ? 0 : dt);
    profile.mark("feel");
    models.update(swarm, session.state === "levelup" ? 0 : simDt, time.value);
    hazardView.update(time.value);
    ventView.update(hero.position.x, hero.position.z, time.value);
    poolView.update(hero.position.x, hero.position.z, time.value);
    pillarView.update(hero.position.x, hero.position.z, time.value);
    secretView.update(hero.position.x, hero.position.z, time.value, session.boons.includes("soulLantern"));
    chestBeacons.update(time.value);

    let shadow = 0;
    shadows.set(shadow++, hero.position.x, hero.position.z, 1.0);
    for (const s of army.list) shadows.set(shadow++, s.position.x, s.position.z, 0.85);
    for (let i = 0; i < swarm.count; i++) {
      if (swarm.hidden(i)) continue;
      shadows.set(shadow++, swarm.x[i], swarm.z[i], swarm.kinds[swarm.kind[i]].radius * 1.9);
    }
    shadows.commit(shadow);
    shake.update(frozen ? 0 : dt);
    follow.setShake(shake.x, shake.y);
    follow.update(hero.position, dt);
    ground.follow(hero.position.x, hero.position.z);
    view.shift(follow.subPixel.x, follow.subPixel.y);
    profile.mark("world");
    renderer.render(scene, follow.camera);
    profile.mark("render");
    fxLayer.render();
    profile.mark("fx");
    ui.update();
    updateMusic(simDt);
    profile.mark("ui");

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
      enemySource: enemyAssets.skeleton.source,
      profile,
      vatTexels: Object.values(vats).reduce(
        (n, v) => n + v.positions.image.width * v.positions.image.height,
        0,
      ),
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
