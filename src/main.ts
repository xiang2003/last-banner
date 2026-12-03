import * as THREE from "three";
import { CONFIG } from "./config";
import { placeholderHero, placeholderSkeletonWarrior } from "./assets/placeholderUnit";
import { CLIPS, loadUnit, requireClip } from "./assets/unitLoader";
import { HERO_UNIT, STAGE1_ENEMY } from "./content/units";
import { Hud } from "./debug/Hud";
import { EnemySwarm } from "./game/EnemySwarm";
import { Hero } from "./game/Hero";
import { Input, type MoveVector } from "./game/Input";
import { BlobShadows } from "./render/BlobShadows";
import { FollowCamera } from "./render/FollowCamera";
import { PixelView } from "./render/PixelView";
import { TEAM_HUES } from "./render/teamColor";
import { bakeVat } from "./render/vat";
import { createGround } from "./world/Ground";

/** Debug handle for playtests and the console: read state, change the swarm. */
declare global {
  interface Window {
    __game?: {
      hero: THREE.Vector3;
      swarm: EnemySwarm;
      setEnemies(n: number): void;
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

  const [heroAsset, enemyAsset] = await Promise.all([
    loadUnit(HERO_UNIT, placeholderHero),
    loadUnit(STAGE1_ENEMY, placeholderSkeletonWarrior),
  ]);

  const hero = new Hero(heroAsset, CONFIG.heroSpeed);
  scene.add(hero.object);

  const walkClip = requireClip(enemyAsset, CLIPS.walk);
  const vat = bakeVat(enemyAsset.scene, [walkClip], CONFIG.vatFps);
  const time: THREE.IUniform<number> = { value: 0 };
  const swarm = new EnemySwarm(vat, walkClip.name, time, {
    capacity: CONFIG.enemyCapacity,
    radius: CONFIG.enemyRadius,
    speedMin: CONFIG.enemySpeedMin,
    speedMax: CONFIG.enemySpeedMax,
    spawnRadiusMin: CONFIG.spawnRadiusMin,
    spawnRadiusMax: CONFIG.spawnRadiusMax,
    despawnRadius: CONFIG.despawnRadius,
    clipSpeed: 1.8,
    teamHue: TEAM_HUES.hostile,
  });
  scene.add(swarm.mesh);
  swarm.setCount(CONFIG.enemyCount, 0, 0);

  const shadows = new BlobShadows(CONFIG.enemyCapacity + 1);
  scene.add(shadows.mesh);

  const hud = new Hud(app, CONFIG.showHud);
  const hint = app.appendChild(document.createElement("div"));
  hint.className = "hint";
  hint.textContent = "WASD / 方向鍵 / 左側拖曳 移動　＋／－ 敵人數量 ±100　H 切換數據";

  const input = new Input(renderer.domElement, app);
  const setEnemies = (n: number) => swarm.setCount(n, hero.position.x, hero.position.z);
  input.onPress("Equal", () => setEnemies(swarm.count + 100));
  input.onPress("NumpadAdd", () => setEnemies(swarm.count + 100));
  input.onPress("Minus", () => setEnemies(swarm.count - 100));
  input.onPress("NumpadSubtract", () => setEnemies(swarm.count - 100));
  input.onPress("KeyH", () => hud.toggle());

  let lastFps = 0;
  let frames = 0;
  let fpsClock = 0;
  window.__game = {
    hero: hero.position,
    swarm,
    setEnemies,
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

    time.value += dt;
    hero.update(dt, input.read(move));
    swarm.update(dt, hero.position.x, hero.position.z, CONFIG.heroRadius);
    shadows.set(0, hero.position.x, hero.position.z, 1.0);
    for (let i = 0; i < swarm.count; i++) shadows.set(i + 1, swarm.x[i], swarm.z[i], 0.8);
    shadows.commit(swarm.count + 1);
    follow.update(hero.position, dt);
    renderer.render(scene, follow.camera);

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
      enemySource: enemyAsset.source,
      vatTexels: vat.positions.image.width * vat.positions.image.height,
    });
  });
}

main().catch((err) => {
  console.error(err);
  const app = document.getElementById("app");
  if (app) app.textContent = `啟動失敗：${err instanceof Error ? err.message : String(err)}`;
});
