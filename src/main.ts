import * as THREE from "three";
import { CONFIG } from "./config";
import { bakeEnemyVats, loadEnemySources } from "./assets/enemyKit";
import { placeholderHero } from "./assets/placeholderUnit";
import { createSoldierKit, loadSoldierSources } from "./assets/soldierKit";
import { loadUnit } from "./assets/unitLoader";
import { ARMY } from "./content/army";
import { BALANCE, enemyHpAt } from "./content/balance";
import { ENEMIES } from "./content/enemies";
import { HERO_UNIT } from "./content/units";
import { Hud } from "./debug/Hud";
import { Army } from "./game/army/Army";
import { Chests } from "./game/Chests";
import { enemyKinds, gameSwarmOptions } from "./game/enemies/kinds";
import { EnemySwarm } from "./game/EnemySwarm";
import { Gems } from "./game/Gems";
import { Hazards } from "./game/Hazards";
import { Hero } from "./game/Hero";
import { Input, type MoveVector } from "./game/Input";
import { Session } from "./game/Session";
import { BlobShadows } from "./render/BlobShadows";
import { Effects } from "./render/Effects";
import { EnemyModels } from "./render/EnemyModels";
import { FollowCamera } from "./render/FollowCamera";
import { HazardView } from "./render/HazardView";
import { PixelView } from "./render/PixelView";
import { GameUi } from "./ui/GameUi";
import { createGround } from "./world/Ground";

/** Debug handle for playtests and the console. */
declare global {
  interface Window {
    __game?: {
      session: Session;
      swarm: EnemySwarm;
      army: Army;
      /** Spawn `n` extra enemies around the hero (stress testing). */
      spawn(n: number): void;
      stats(): { fps: number; draws: number; triangles: number; enemies: number };
    };
  }
}

async function main(): Promise<void> {
  const app = document.getElementById("app")!;
  const loading = app.appendChild(document.createElement("div"));
  loading.className = "loading";
  loading.textContent = "LOADING…";

  const view = new PixelView(app, CONFIG.pixelHeight);
  const renderer = view.renderer;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b1720);
  scene.add(new THREE.HemisphereLight(0xc9c2ff, 0x2a2230, 1.4));
  const sun = new THREE.DirectionalLight(0xffe0b8, 2.2);
  sun.position.set(-4, 10, 6);
  scene.add(sun);
  scene.add(createGround());

  const follow = new FollowCamera(
    CONFIG.viewHeightMeters,
    CONFIG.cameraPitchDeg,
    CONFIG.cameraDistance,
    CONFIG.cameraFollowRate,
  );
  view.onResize = (w, h) => follow.setViewport(w, h);
  follow.setViewport(view.width, view.height);

  const [heroAsset, enemyAssets, soldierAssets] = await Promise.all([
    loadUnit(HERO_UNIT, placeholderHero),
    loadEnemySources(),
    loadSoldierSources(),
  ]);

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

  const session = new Session({ hero, army, swarm, gems, hazards, chests, effects, time });
  const spawn = (n: number) => {
    const hp = enemyHpAt(session.elapsed);
    for (let k = 0; k < n; k++) swarm.spawn(hero.position.x, hero.position.z, hp);
  };
  spawn(CONFIG.stressEnemies);

  const ui = new GameUi(app, session);
  const hud = new Hud(app, CONFIG.showHud);
  const hint = app.appendChild(document.createElement("div"));
  hint.className = "hint";
  hint.textContent = "WASD／方向鍵／左側拖曳 移動　空白鍵 切換陣形";

  const input = new Input(renderer.domElement, app);
  input.onPress("KeyH", () => hud.toggle());
  input.onPress("Space", () => session.toggleFormation());

  let lastFps = 0;
  let frames = 0;
  let fpsClock = 0;
  window.__game = {
    session,
    swarm,
    army,
    spawn,
    stats: () => ({
      fps: lastFps,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      enemies: swarm.count,
    }),
  };

  follow.snapTo(hero.position);
  // Compile every shader before the first frame so the game does not start with a hitch.
  await renderer.compileAsync(scene, follow.camera);
  loading.remove();

  const move: MoveVector = { x: 0, z: 0 };
  const timer = new THREE.Timer();
  timer.connect(document);
  renderer.setAnimationLoop((timestamp) => {
    timer.update(timestamp);
    const realDt = timer.getDelta();
    // Clamp the simulation step so a stalled tab does not teleport the swarm on resume.
    const dt = Math.min(realDt, 0.05);
    const t0 = performance.now();

    session.update(dt, input.read(move));
    models.update(swarm, session.state === "levelup" ? 0 : dt, time.value);
    hazardView.update(time.value);

    let shadow = 0;
    shadows.set(shadow++, hero.position.x, hero.position.z, 1.0);
    for (const s of army.list) shadows.set(shadow++, s.position.x, s.position.z, 0.85);
    for (let i = 0; i < swarm.count; i++) {
      shadows.set(shadow++, swarm.x[i], swarm.z[i], swarm.kinds[swarm.kind[i]].radius * 1.9);
    }
    shadows.commit(shadow);
    follow.update(hero.position, dt);
    renderer.render(scene, follow.camera);
    ui.update();

    const cpu = performance.now() - t0;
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
      vatTexels: Object.values(vats).reduce(
        (n, v) => n + v.positions.image.width * v.positions.image.height,
        0,
      ),
    });
  });
}

main().catch((err) => {
  console.error(err);
  const app = document.getElementById("app");
  if (app) app.textContent = `啟動失敗：${err instanceof Error ? err.message : String(err)}`;
});
