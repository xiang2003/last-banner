import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DIG } from "../../content/lands/frost/ways";
import { CueLog } from "../../game/cues";
import { EnemyAI } from "../../game/enemies/EnemyAI";
import { Hazards } from "../../game/Hazards";
import { ENEMY_INDEX } from "../../content/enemies";
import { makeGameSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { BallView } from "./BallView";
import { DazeView } from "./DazeView";
import { IceWallView } from "./IceWallView";
import { MoundView } from "./MoundView";
import { PennantView } from "./PennantView";
import { VapourView } from "./VapourView";

const DT = 1 / 30;

/** A miner eight metres off who goes for the hero, and the view of him. */
function dug() {
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const hazards = new Hazards();
  const cues = new CueLog();
  hazards.cues = cues;
  const ai = new EnemyAI(swarm, hazards);
  const view = new MoundView(swarm);
  swarm.spawnAt(-8, 1, 1e6, ENEMY_INDEX.frostGrunt, 0, 0);
  const uid = swarm.uid[swarm.spawnAt(8, 0, 1e6, ENEMY_INDEX.dwarfMiner, 0, 0)];
  const play = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ai.update(DT, time.value, 0, 0, 10);
      swarm.update(DT, 0, 0, 0.5, 0.25);
      view.update(time.value);
      each?.();
    }
  };
  /** Where the first heap lies, and how high it is. */
  const heap = () => {
    const [m, at, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
    view.mesh.getMatrixAt(0, m);
    m.decompose(at, new THREE.Quaternion(), size);
    return { x: at.x, z: at.z, high: size.y };
  };
  return { swarm, view, play, heap, cues, uid };
}

describe("MoundView", () => {
  it("whoever is under the snow has a heap over him, and nobody else has", () => {
    const { swarm, view, play, heap, uid } = dug();
    play(0.1);
    expect(view.mesh.visible).toBe(false);
    let [under, wrong, off] = [0, 0, 0];
    play(DIG.takes + DIG.longest + 2, () => {
      const i = swarm.indexOf(uid);
      if (view.mesh.count !== swarm.away[i]) wrong++;
      if (swarm.away[i] === 0) return;
      under++;
      off = Math.max(off, Math.hypot(heap().x - swarm.x[i], heap().z - swarm.z[i]));
    });
    expect(under).toBeGreaterThan(30);
    expect(wrong).toBe(0);
    expect(off).toBeLessThan(0.1);
  });

  it("whoever is gone for another reason has none", () => {
    const { swarm, view, uid } = dug();
    // (As a snowball does that has swallowed him.)
    const i = swarm.indexOf(uid);
    swarm.away[i] = 1;
    swarm.phase[i] = 0;
    view.update(0.1);
    expect(view.mesh.count).toBe(0);
  });

  it("swells before he breaks out of it, and he leaves a trail on his way", () => {
    const { swarm, play, heap, cues, uid } = dug();
    let [runs, last] = [0, 0];
    play(DIG.takes + DIG.longest + 2, () => {
      if (swarm.away[swarm.indexOf(uid)] === 0) return;
      last = heap().high;
      if (runs === 0 && cues.count("minerTunnels") === 3) runs = last;
    });
    expect(cues.count("minerTunnels")).toBeGreaterThan(4);
    expect(last).toBeGreaterThan(runs * 1.2);
    expect(cues.count("minerUp")).toBeGreaterThan(0);
  });
});

describe("DazeView", () => {
  it("stars go round the head of whoever is dazed, and of nobody else", () => {
    const { swarm, play, cues, uid } = dug();
    const view = new DazeView(swarm, { dizzy: [] });
    let [starry, early] = [0, 0];
    play(DIG.takes + DIG.longest + DIG.dazed + 2, () => {
      view.update(swarm.uid.length);
      if (view.mesh.count === 0) return;
      starry += DT;
      if (cues.count("minerUp") === 0) early++;
    });
    expect(early).toBe(0);
    expect(starry).toBeCloseTo(DIG.dazed, 0);
    swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    view.update(1);
    expect(view.mesh.visible).toBe(false);
  });
});

describe("IceWallView", () => {
  it("a block breaks out of the ground, stands, and sinks as it melts", () => {
    const block = { x: 2, z: 1, way: 0, born: 1, until: 6, by: 1, might: 1 };
    const blocks = [block];
    const view = new IceWallView({ blocks });
    const high = (now: number) => {
      view.update(now);
      const m = new THREE.Matrix4();
      view.mesh.getMatrixAt(0, m);
      return new THREE.Vector3().setFromMatrixScale(m).y;
    };
    const [rising, stands, melting] = [high(1.03), high(3), high(5.8)];
    expect(rising).toBeLessThan(stands);
    expect(melting).toBeLessThan(stands);
    blocks.pop();
    view.update(6);
    expect(view.mesh.visible).toBe(false);
  });
});

describe("BallView", () => {
  it("a ball lies on the ground where it is, turns as it rolls, and is gone with the last of them", () => {
    const { swarm } = dug();
    const ball = {
      by: 1,
      might: 1,
      x: 3,
      z: 2,
      dirX: 1,
      dirZ: 0,
      r: 0.8,
      born: 0,
      gone: 0,
      lane: 9,
      rolls: true,
      struck: false,
      shown: false,
      inside: [],
    };
    const balls = [ball];
    const view = new BallView(swarm, { balls });
    view.update();
    const mesh = view.group.children[0];
    expect([mesh.position.x, mesh.position.z]).toEqual([3, 2]);
    expect(mesh.position.y).toBeLessThan(0.8);
    ball.gone = 1;
    view.update();
    // Forward over the top.
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion).x).toBeGreaterThan(0.5);
    balls.pop();
    view.update();
    expect(view.group.visible).toBe(false);
    expect(view.shadows.every((s) => s.size === 0)).toBe(true);
  });
});

describe("PennantView", () => {
  it("whoever leads a wedge carries one, wherever he has got to in the swarm", () => {
    const { swarm } = dug();
    const uids = [swarm.uid[1]];
    const wedges = [{ uids, lead: 0, way: 0, since: 0, waits: false, loose: false }];
    const view = new PennantView(swarm, { wedges });
    view.update(1);
    expect(view.mesh.count).toBe(1);
    const m = new THREE.Matrix4();
    view.mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeCloseTo(swarm.x[1], 5);
    swarm.damage(1, 1e9, 0, 0);
    view.update(1);
    expect(view.mesh.visible).toBe(false);
  });
});

describe("VapourView", () => {
  it("everybody's breath stands before his mouth now and then, and no skeleton's", () => {
    const { swarm } = makeGameSwarm(seededRng(5));
    const view = new VapourView(swarm);
    swarm.spawnAt(3, 0, 10, ENEMY_INDEX.skeleton, 0, 0);
    let seen = 0;
    const look = () => {
      seen = 0;
      for (let t = 0; t < 7; t += 0.1) {
        view.update(t);
        seen += view.mesh.count;
      }
    };
    look();
    expect(seen).toBe(0);
    // He looks at the hero, who stands in the middle: so his breath is nearer to them than he is.
    const i = swarm.spawnAt(6, 0, 10, ENEMY_INDEX.frostGrunt, 0, 0);
    look();
    expect(seen).toBeGreaterThan(8);
    expect(seen).toBeLessThan(35);
    let t = 0;
    do view.update((t += 0.1));
    while (view.mesh.count === 0);
    const m = new THREE.Matrix4();
    view.mesh.getMatrixAt(0, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    expect(swarm.x[i] - at.x).toBeGreaterThan(0.3);
    expect(at.z).toBeCloseTo(swarm.z[i], 1);
    expect(at.y).toBeGreaterThan(1.2);
    swarm.away[i] = 1;
    look();
    expect(seen).toBe(0);
  });
});
