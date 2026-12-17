import { clearFrame, composite, createFrame } from "pixelfx";
import { Feel } from "../feel/Feel";
import type { CueName } from "../game/cues";
import { FxPool } from "../render/FxPool";

/**
 * A page that plays the evolved forms' pixel effects side by side, before and after decision 55,
 * through the game's own Feel, RESPONSES and FxPool: what a cue looks like here is what it looks
 * like in a run (without the 3D scene). Dev and review only; the game does not load it.
 */

/** Game pixels per metre and the camera's foreshortening, as in a run (270 px tall, 12 m, 55°). */
const PPM = 270 / 12;
const TILT = Math.sin((55 * Math.PI) / 180);
const W = 240;
const H = 150;
const BG = 0x2a2430;

/** One cue played at `t` seconds into a loop; x, z in metres from the hero. */
interface Ev {
  t: number;
  cue: CueName;
  x?: number;
  z?: number;
  size?: number;
  value?: number;
}

interface Card {
  title: string;
  when: string;
  /** Seconds per loop. */
  period: number;
  /** The cues of loop `k`, before and after. */
  before: (k: number) => Ev[];
  after: (k: number) => Ev[];
  /** Enemies to mark in loop `k` (x, z, elite). */
  dots?: (k: number) => [number, number, boolean?][];
  /** The new effects it uses, for the caption. */
  fx: string;
}

interface Section {
  weapon: string;
  cards: Card[];
}

/** A turn per loop, so directional effects show every way round. */
const heading = (k: number) => -0.4 + k * 0.9;
const along = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d];
const ring = (n: number, r: number, turn = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => along(turn + (i / n) * Math.PI * 2, r));
const hits = (cue: CueName, at: [number, number][], t = 0, gap = 0): Ev[] =>
  at.map(([x, z], i) => ({ t: t + i * gap, cue, x, z }));

const LINE = [1.4, 2.4, 3.4];

const SECTIONS: Section[] = [
  {
    weapon: "破陣長槍",
    cards: [
      {
        title: "破陣長槍（基本型）",
        when: "每次刺出一槍；刺中精英與首領時另有金色爆擊",
        period: 1.4,
        before: (k) => hits("lanceHit", [...LINE.map((d) => along(heading(k), d)), along(heading(k), 4)]),
        after: (k) => [
          { t: 0, cue: "lanceThrust", size: 4.2, value: heading(k) },
          ...hits(
            "lanceHit",
            LINE.map((d) => along(heading(k), d)),
          ),
          { t: 0, cue: "lancePierce", x: along(heading(k), 4)[0], z: along(heading(k), 4)[1] },
        ],
        dots: (k) => [...LINE.map((d) => along(heading(k), d)), [...along(heading(k), 4), true]],
        fx: "melee/thrust（鋼色，會轉向）＋ impacts/crit-hit（金色）",
      },
      {
        title: "龍槍",
        when: "一槍又長又寬，槍尖炸開",
        period: 1.8,
        before: (k) =>
          hits(
            "lanceHit",
            [1.5, 2.6, 3.7, 4.6].map((d) => along(heading(k), d)),
          ),
        after: (k) => [
          { t: 0, cue: "dragonThrust", size: 4.8, value: heading(k) },
          { t: 0.12, cue: "dragonTip", x: along(heading(k), 4.8)[0], z: along(heading(k), 4.8)[1] },
          ...hits(
            "lanceHit",
            [1.5, 2.6, 3.7].map((d) => along(heading(k), d)),
          ),
        ],
        dots: (k) => [1.5, 2.6, 3.7, 4.6].map((d) => along(heading(k), d)),
        fx: "melee/thrust（金色，會轉向）＋ explosions/small-explosion（1.2 秒）",
      },
      {
        title: "連環槍",
        when: "連刺 4 下，每下兩槍、重新瞄準",
        period: 1.6,
        before: (k) =>
          [0, 0.14, 0.28, 0.42].flatMap((t, i) =>
            hits("lanceHit", [along(heading(k) + i * 0.5, 2.6), along(heading(k) + i * 0.5 + 0.3, 2.6)], t),
          ),
        after: (k) =>
          [0, 0.14, 0.28, 0.42].flatMap((t, i) => [
            { t, cue: "flurryThrust", size: 3.4, value: heading(k) + i * 0.5 },
            { t, cue: "flurryThrust", size: 3.4, value: heading(k) + i * 0.5 + 0.3 },
            ...hits("lanceHit", [along(heading(k) + i * 0.5, 2.6)], t),
          ]),
        dots: (k) => [0, 1, 2, 3].map((i) => along(heading(k) + i * 0.5, 2.6)),
        fx: "melee/thrust（藍白，會轉向）",
      },
      {
        title: "十字槍陣",
        when: "四面同時刺出",
        period: 1.4,
        before: (k) => hits("lanceHit", ring(4, 2.6, (k * Math.PI) / 4)),
        after: (k) => [{ t: 0, cue: "crossLances" }, ...hits("lanceHit", ring(4, 2.6, (k * Math.PI) / 4))],
        dots: (k) => ring(4, 2.6, (k * Math.PI) / 4),
        fx: "holy/sunburst（金色，0.8 秒）",
      },
    ],
  },
  {
    weapon: "迴旋飛斧",
    cards: [
      {
        title: "雙刃迴旋",
        when: "每次朝四面丟出飛斧",
        period: 1.4,
        before: (k) => hits("axeHit", ring(4, 2.4, (k * Math.PI) / 4), 0.25, 0.04),
        after: (k) => [
          { t: 0, cue: "twinThrow", size: 1.4 },
          ...hits("axeHit", ring(4, 2.4, (k * Math.PI) / 4), 0.25, 0.04),
        ],
        dots: (k) => ring(4, 2.4, (k * Math.PI) / 4),
        fx: "melee/spin-slash（金色，小號）",
      },
      {
        title: "巨斧",
        when: "巨斧砍中敵人（沿著飛行方向）",
        period: 1.6,
        before: (k) =>
          hits(
            "axeHit",
            [1.6, 2.8, 4].map((d) => along(heading(k), d)),
            0.1,
            0.12,
          ),
        after: (k) =>
          [1.6, 2.8, 4].map((d, i) => ({
            t: 0.1 + i * 0.12,
            cue: "greatAxeHit" as const,
            x: along(heading(k), d)[0],
            z: along(heading(k), d)[1],
            value: heading(k),
          })),
        dots: (k) => [1.6, 2.8, 4].map((d) => along(heading(k), d)),
        fx: "melee/heavy-cleave（會轉向，最多 0.25 秒一次）",
      },
      {
        title: "斧刃風暴",
        when: "飛斧回來後繞著英雄轉 3 秒",
        period: 3,
        before: () => hits("axeHit", ring(6, 2.4), 0, 0.4),
        after: () => [
          ...[0, 0.5, 1, 1.5, 2, 2.5].map((t) => ({ t, cue: "axeCircle" as const, size: 2.4 })),
          ...hits("axeHit", ring(6, 2.4), 0, 0.4),
        ],
        dots: () => ring(6, 2.4),
        fx: "melee/spin-slash（青色，每 0.5 秒）",
      },
    ],
  },
  {
    weapon: "守護飛盾",
    cards: [
      {
        title: "聖盾環",
        when: "8 面盾撞到敵人",
        period: 1.6,
        before: () => hits("shieldHit", ring(8, 2.5), 0, 0.18),
        after: () => hits("holyShieldHit", ring(8, 2.5), 0, 0.18),
        dots: () => ring(8, 2.5),
        fx: "impacts/shield-block（金色，最多 0.25 秒一次）",
      },
      {
        title: "尖刺盾",
        when: "轉得很快的尖刺盾砍中敵人",
        period: 1.2,
        before: () => hits("shieldHit", ring(8, 2.2), 0, 0.1),
        after: () => hits("spikeHit", ring(8, 2.2), 0, 0.1),
        dots: () => ring(8, 2.2),
        fx: "impacts/crit-hit（血紅）",
      },
    ],
  },
  {
    weapon: "毒霧瓶",
    cards: [
      {
        title: "瘟疫",
        when: "死在毒霧裡的敵人原地冒出新的毒霧",
        period: 2.6,
        before: () => [{ t: 0, cue: "flask", x: -2, z: 0 }],
        after: () => [
          { t: 0, cue: "flask", x: -2, z: 0 },
          { t: 0.8, cue: "plagueSpread", x: 0.2, z: -0.6 },
          { t: 1.4, cue: "plagueSpread", x: 2.4, z: 0.6 },
        ],
        dots: () => [
          [-2, 0],
          [0.2, -0.6],
          [2.4, 0.6],
        ],
        fx: "nature/spore-burst（毒綠，1.4 秒）",
      },
      {
        title: "腐蝕",
        when: "毒霧裡受到 +25% 傷害的敵人",
        period: 2,
        before: () => [{ t: 0, cue: "flask" }],
        after: () => [
          { t: 0, cue: "flask" },
          ...hits("corrode", ring(3, 0.9, 0.5), 0.3, 0.3),
          ...hits("corrode", ring(3, 0.9, 1.5), 1.2, 0.25),
        ],
        dots: () => [...ring(3, 0.9, 0.5), ...ring(3, 0.9, 1.5)],
        fx: "nature/acid-splash（1.2 秒，最多 0.2 秒一次）",
      },
      {
        title: "毒沼",
        when: "毒瓶落地變成大片毒沼",
        period: 3,
        before: () => [{ t: 0, cue: "flask", size: 3 }],
        after: () => [{ t: 0, cue: "bogBurst", size: 3 }],
        dots: () => ring(5, 1.6, 0.3),
        fx: "nature/toxic-puddle（2.5 秒後淡出）",
      },
    ],
  },
  {
    weapon: "烈焰足跡",
    cards: [
      {
        title: "焦土",
        when: "火痕上有敵人在燒",
        period: 2.4,
        before: () =>
          hits(
            "flame",
            [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
            0,
            0.3,
          ),
        after: () => [
          ...hits(
            "flame",
            [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
            0,
            0.3,
          ),
          { t: 0, cue: "scorch", x: -1.6, z: 0.3 },
          { t: 0.9, cue: "scorch", x: 1.6, z: 0.3 },
        ],
        dots: () => [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 0.3] as [number, number]),
        fx: "fire/flame-pillar（1.2 秒，最多 0.8 秒一次）",
      },
    ],
  },
  {
    weapon: "疾風連斬",
    cards: [
      {
        title: "殘影連斬",
        when: "殘影在同一處再斬一次",
        period: 1.4,
        before: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          { t: 0.3, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
        ],
        after: (k) => [
          { t: 0, cue: "galeSlash", x: along(heading(k), 1.4)[0], z: along(heading(k), 1.4)[1], size: 2.4 },
          {
            t: 0.3,
            cue: "afterimageSlash",
            x: along(heading(k), 1.4)[0],
            z: along(heading(k), 1.4)[1],
            size: 2.4,
            value: heading(k),
          },
        ],
        dots: (k) => [along(heading(k), 1.6), along(heading(k) + 0.4, 2)],
        fx: "melee/double-slash（風綠，會轉向）",
      },
      {
        title: "狂刃亂舞",
        when: "狂刃疊到 5、10…層",
        period: 3,
        before: (k) =>
          [0, 0.4, 0.8, 1.2, 1.6].map((t, i) => ({
            t,
            cue: "galeSlash" as const,
            x: along(heading(k) + i, 1.4)[0],
            z: along(heading(k) + i, 1.4)[1],
            size: 2.4,
          })),
        after: (k) => [
          ...[0, 0.4, 0.8, 1.2, 1.6].map((t, i) => ({
            t,
            cue: "galeSlash" as const,
            x: along(heading(k) + i, 1.4)[0],
            z: along(heading(k) + i, 1.4)[1],
            size: 2.4,
          })),
          { t: 1.6, cue: "frenzyStack" },
        ],
        dots: (k) => [0, 1, 2, 3, 4].map((i) => along(heading(k) + i, 1.8)),
        fx: "status/rage（英雄身上，1.5 秒）",
      },
    ],
  },
  {
    weapon: "旋風劍斬",
    cards: [
      {
        title: "劍刃風暴",
        when: "繞身的劍刃砍中敵人",
        period: 1.8,
        before: () => hits("bladeHit", ring(4, 2.2), 0, 0.2),
        after: () => [
          { t: 0, cue: "bladeStorm", size: 2.2 },
          { t: 0.9, cue: "bladeStorm", size: 2.2 },
          ...hits("bladeHit", ring(4, 2.2), 0, 0.2),
        ],
        dots: () => ring(4, 2.2),
        fx: "melee/spin-slash（鋼色，最多 0.6 秒一次）",
      },
    ],
  },
];

/** One looping canvas: a pool, the game's Feel, and the cues of one side of a card. */
class Stage {
  private readonly pool = new FxPool(2.5);
  private readonly feel = new Feel({ fx: this.pool, pixelsPerMeter: PPM });
  private readonly frame = createFrame(W, H);
  private readonly image = new ImageData(W, H);
  private readonly ctx: CanvasRenderingContext2D;
  private readonly at = { x: 0, y: 0 };
  private t = 0;
  private loop = 0;
  private events: Ev[] = [];
  private bg = new Uint32Array(W * H);

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly card: Card,
    private readonly script: (k: number) => Ev[],
  ) {
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d")!;
    this.startLoop();
  }

  update(dt: number): void {
    const from = this.t;
    this.t += dt;
    for (const e of this.events) {
      if (e.t >= from && e.t < this.t) this.feel.emit(e.cue, e.x ?? 0, e.z ?? 0, e.size ?? 0, e.value ?? 0);
    }
    this.feel.update(dt, 0, 0);
    this.pool.update(dt);
    if (this.t >= this.card.period) {
      this.t -= this.card.period;
      this.loop++;
      this.startLoop();
    }
  }

  /** Back to the start of the first loop, with nothing playing. */
  restart(): void {
    this.pool.clear();
    this.feel.clear();
    this.t = 0;
    this.loop = 0;
    this.startLoop();
  }

  draw(): void {
    clearFrame(this.frame);
    this.pool.draw(this.frame, this.project);
    composite(this.frame, this.image.data, this.bg);
    this.ctx.putImageData(this.image, 0, 0);
  }

  private readonly project = (x: number, z: number, out: { x: number; y: number }): void => {
    out.x = Math.round(W / 2 + x * PPM);
    out.y = Math.round(H / 2 + z * PPM * TILT);
  };

  /** Next loop: its cues, and a background with the hero and the enemies marked. */
  private startLoop(): void {
    this.events = this.script(this.loop);
    this.bg = this.paintBackground(this.card.dots?.(this.loop) ?? []);
  }

  private paintBackground(dots: [number, number, boolean?][]): Uint32Array<ArrayBuffer> {
    const out = new Uint32Array(W * H).fill(abgr(BG));
    const put = (px: number, py: number, color: number) => {
      if (px >= 0 && py >= 0 && px < W && py < H) out[py * W + px] = abgr(color);
    };
    // A faint metre grid on the ground.
    for (let m = -6; m <= 6; m++) {
      for (let py = 0; py < H; py += 2) put(Math.round(W / 2 + m * PPM), py, 0x312a38);
      const gy = Math.round(H / 2 + m * PPM * TILT);
      for (let px = 0; px < W; px += 2) put(px, gy, 0x312a38);
    }
    for (const [x, z, elite] of dots) {
      this.project(x, z, this.at);
      const r = elite ? 3 : 2;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++)
          if (dx * dx + dy * dy <= r * r) put(this.at.x + dx, this.at.y + dy, elite ? 0xd84a4a : 0x8a8494);
    }
    // The hero: a gold diamond.
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= 4) put(W / 2 + dx, H / 2 + dy, 0xf2c84a);
    return out;
  }
}

/** 0xRRGGBB as the frame's ABGR word, opaque. */
function abgr(rgb: number): number {
  return (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
}

function build(): Stage[] {
  const root = document.getElementById("cards")!;
  const stages: Stage[] = [];
  for (const section of SECTIONS) {
    const h2 = document.createElement("h2");
    h2.textContent = section.weapon;
    const grid = document.createElement("div");
    grid.className = "grid";
    root.append(h2, grid);
    for (const card of section.cards) {
      const el = document.createElement("article");
      el.className = "card";
      el.innerHTML = `<h3></h3><p class="when"></p><div class="pair">
        <figure class="before"><figcaption><b>之前</b>：目前正式版</figcaption><canvas></canvas></figure>
        <figure class="after"><figcaption><b>之後</b>：這次的設計</figcaption><canvas></canvas></figure>
      </div><p class="fx"></p>`;
      el.querySelector("h3")!.textContent = card.title;
      el.querySelector(".when")!.textContent = card.when;
      el.querySelector(".fx")!.textContent = `新特效：${card.fx}`;
      const [before, after] = el.querySelectorAll("canvas");
      stages.push(new Stage(before, card, card.before), new Stage(after, card, card.after));
      grid.append(el);
    }
  }
  return stages;
}

const stages = build();
let paused = false;
let speed = 1;
const pauseButton = document.getElementById("pause")!;
const slowButton = document.getElementById("slow")!;
pauseButton.addEventListener("click", () => {
  paused = !paused;
  pauseButton.setAttribute("aria-pressed", String(paused));
  pauseButton.textContent = paused ? "繼續" : "暫停";
});
slowButton.addEventListener("click", () => {
  speed = speed === 1 ? 0.5 : 1;
  slowButton.setAttribute("aria-pressed", String(speed !== 1));
});

/** For checking frames by hand from the console: restart every loop, then step it. */
(window as unknown as { preview: object }).preview = {
  pause: () => {
    paused = true;
  },
  restart: () => {
    for (const s of stages) s.restart();
  },
  step: (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) for (const s of stages) s.update(1 / 60);
    for (const s of stages) s.draw();
  },
};

let last = performance.now();
function tick(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000) * speed;
  last = now;
  for (const s of stages) {
    if (!paused) s.update(dt);
    s.draw();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
