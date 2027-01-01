import * as THREE from "three";
import { WAGER } from "../../content/tales";
import { PLATE_AGAIN, PLATE_TAKE } from "../../content/taleIcons";
import type { Wager } from "../../game/tale/stories/wager";
import { markerSprite } from "../markers";
import { painted } from "../camp/solids";
import { Gauge, ground, Many, type SceneContext, type TaleScene } from "./kit";

const COINS = 150;

/** 再一把: a table of green cloth on a dragon's back, and a heap of gold that grows twofold. */
export class WagerScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly felt;
  private readonly coins = new Many(
    [painted(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 9), 0xffc93c)],
    COINS,
  );
  private readonly plates = [new Gauge(0xffd45a), new Gauge(0xff8a5a)];
  private readonly discs = new Many(
    [painted(new THREE.CylinderGeometry(WAGER.near, WAGER.near * 1.05, 0.12, 20), 0x6a4a26)],
    2,
  );
  private readonly signs = [markerSprite(PLATE_TAKE, 0.62), markerSprite(PLATE_AGAIN, 0.62)];
  private shown = 0;

  constructor(
    private readonly story: Wager,
    private readonly c: SceneContext,
  ) {
    this.felt = ground(
      90,
      90,
      0.018,
      /* glsl */ `
      void main() {
        // Green cloth with a pattern of lozenges in gold thread, and a house's worth of wear.
        vec2 q = vAt / 3.4;
        vec2 f = abs(fract(q) - 0.5);
        float lozenge = abs(f.x + f.y - 0.36);
        float inner = f.x + f.y;
        vec3 c = mix(vec3(0.035, 0.16, 0.105), vec3(0.05, 0.2, 0.13), step(0.5, taleNoise(vAt * 2.2)));
        c = mix(c, vec3(0.03, 0.12, 0.085), step(inner, 0.34) * 0.8);
        c = mix(c, vec3(0.62, 0.46, 0.16), step(lozenge, 0.022));
        c = mix(c, vec3(0.5, 0.1, 0.12), step(inner, 0.07));
        gl_FragColor = vec4(c, 1.0);
      }`,
    );
    this.group.add(
      this.felt,
      this.coins.mesh,
      this.discs.mesh,
      ...this.plates.map((p) => p.group),
      ...this.signs,
    );
  }

  update(t: number, dt: number): void {
    const { story, coins, discs } = this;
    const { x, z } = this.c.hero.position;
    // (The pattern is the world's: only the cloth goes along.)
    this.felt.position.set(x, 0.018, z);
    const wants = story.pot > 0 ? Math.min(COINS, 4 + 13 * Math.log2(1 + story.pot / 5)) : 0;
    this.shown += (wants - this.shown) * Math.min(1, dt * 7);
    coins.begin();
    for (let k = 0; k < Math.round(this.shown); k++) {
      // A heap: the lower layers wide, the upper ones narrow.
      const layer = Math.floor(Math.sqrt(k / 9));
      const r = 1.55 * Math.sqrt(((k * 0.618) % 1) * 0.9 + 0.05) * (1 - layer * 0.17);
      const a = k * 2.4;
      coins.put(
        Math.cos(a) * r,
        0.06 + layer * 0.17,
        -5 + Math.sin(a) * r * 0.8,
        a,
        1,
        0.25 * Math.sin(k * 5),
        0.25 * Math.cos(k * 3),
      );
    }
    coins.end();
    const lies = story.phase === "plates";
    discs.begin();
    story.plates.forEach((plate, k) => {
      this.plates[k].group.visible = this.signs[k].visible = lies;
      if (!lies) return;
      discs.put(plate.x, 0.06, plate.z);
      this.plates[k].at(plate.x, plate.z, WAGER.near * 1.18);
      this.plates[k].show(Math.min(1, plate.stood / 0.55));
      this.signs[k].position.set(plate.x, 1.7 + 0.12 * Math.sin(t * 4 + k * 2), plate.z);
    });
    discs.end();
  }
}
