import * as THREE from "three";
import { numberArt } from "../../content/digits";
import { LEDGES, PACHINKO, PINS, POCKETS, REELS, WHEELS, WINDOW, WINGS } from "../../content/pachinko";
import { stopsOf, type BoardNews, type Pachinko, type Turn } from "../../game/den/pachinko";
import { ball, box, DARK_WOOD, GOLD, painted, type Parts } from "../camp/solids";
import { Bits } from "./Bits";
import { paintBoard, paintReel } from "./boardPaint";
import { Figure, type Load } from "./Figure";
import { clamp01, crisp, eased, own, sign, standing, type DenSet, type Shot } from "./kit";
import { Pops } from "./Pops";

/** Where the machine stands in the tent; everything on it is in metres of the board, which is this much smaller. */
export const MACHINE = { x: 10, z: 0, scale: 0.8 } as const;
/** How high the foot of the board is over the floor (m of the board). */
const FOOT = 0.94;
const LACQUER = 0x9a2436;
const LACQUER_DARK = 0x661a2a;
const BRASS = 0xd8a848;
const STEEL = 0xd4dcec;
const HOUSE = 0xffc834;
const RED = 0xd03a48;
const GREEN = 0x3aa878;
const CONFETTI = [0xffd23a, 0xe04a5a, 0x5ac8f0, 0x8ae06a, 0xf6f0e0, 0xc07af0];

/** Balls that can be seen at once, and that lie in the tray before it begins anew in gold. */
const BALLS = 96;
const TRAY = { left: -1.5, foot: -0.66, row: 22, rows: 5, step: 0.102, high: 0.09 } as const;
const HEAP = TRAY.row * TRAY.rows - Math.floor(TRAY.rows / 2);
/** How fast balls won come down into the tray (per second). */
const POURS = 26;

/** The knob under the board: the balls fly the harder the further it is turned. */
const KNOB = { x: 1.3, y: -0.44, z: 0.6, from: 2.1, to: -2.1 } as const;
/** Lamps all round the board: every so far (m). */
const LAMPS = 0.31;
const LAMP_ON = [0xffe27a, 0xff6a5a, 0x7ad8ff] as const;

/** How far up his imps are when they come (m), how many there are and where they stand. */
const IMPS = [-1.28, 1.28] as const;
const HIDE = -1.7;

const lineAngle = ([ax, ay, bx, by]: readonly [number, number, number, number]) =>
  Math.atan2(by - ay, bx - ax);
const lineLong = ([ax, ay, bx, by]: readonly [number, number, number, number]) =>
  Math.hypot(bx - ax, by - ay);

/** A bar along a line of the board. */
function bar(line: readonly [number, number, number, number], thick: number, deep: number, color: number) {
  const [ax, ay, bx, by] = line;
  return painted(
    new THREE.BoxGeometry(lineLong(line) + thick, thick, deep)
      .rotateZ(lineAngle(line))
      .translate((ax + bx) / 2, (ay + by) / 2, deep / 2),
    color,
  );
}

/** One of the two horns over the machine: out to the side, up, and in again at the tip. */
function horn(side: 1 | -1): Parts {
  const parts: Parts = [];
  const n = 7;
  const long = 0.21;
  let [x, y] = [side * 0.72, PACHINKO.high + 0.42];
  for (let k = 0; k < n; k++) {
    // (From the horizontal: a little up at first, beyond the upright at the end.)
    const turn = 0.25 + (k / (n - 1)) * 1.75;
    const [dx, dy] = [Math.cos(turn) * long * side, Math.sin(turn) * long];
    const thick = 0.145 * (1 - k / (n + 0.6));
    parts.push(
      painted(
        new THREE.CylinderGeometry(thick * 0.86, thick, long * 1.25, 7)
          .rotateZ(-(Math.PI / 2 - turn) * side)
          .translate(x + dx / 2, y + dy / 2, 0),
        k % 2 ? 0xe8d8b0 : 0xcdb988,
      ),
    );
    x += dx;
    y += dy;
  }
  return parts;
}

function cabinet(): Parts {
  const { wide, high } = PACHINKO;
  const parts: Parts = [
    box(3.66, high + 0.5, 0.66, 0, high / 2 + 0.05, -0.36, LACQUER_DARK),
    // Posts and beams round the board.
    box(0.22, high + 0.26, 0.4, -wide - 0.13, high / 2, 0, LACQUER),
    box(0.22, high + 0.26, 0.4, wide + 0.13, high / 2, 0, LACQUER),
    box(3.6, 0.24, 0.44, 0, high + 0.13, 0, LACQUER),
    box(3.6, 0.12, 0.44, 0, -0.06, 0, LACQUER),
    box(3.74, 0.07, 0.5, 0, high + 0.28, 0, BRASS),
    box(3.74, 0.06, 0.5, 0, -0.14, 0, BRASS),
    // What is over it: a mask of brass between two horns.
    box(1.5, 0.22, 0.3, 0, high + 0.4, 0, LACQUER),
    box(0.9, 0.14, 0.3, 0, high + 0.56, 0, BRASS),
    ball(0.25, 0, high + 0.8, 0, BRASS, 1),
    box(0.1, 0.07, 0.1, -0.1, high + 0.83, 0.2, 0x2a0c10),
    box(0.1, 0.07, 0.1, 0.1, high + 0.83, 0.2, 0x2a0c10),
    box(0.24, 0.05, 0.1, 0, high + 0.68, 0.2, 0x2a0c10),
    ...horn(1),
    ...horn(-1),
    // The console: the tray behind its glass, and where the knob sits.
    box(3.66, 0.72, 0.86, 0, -0.46, 0.1, LACQUER),
    box(2.44, 0.56, 0.04, -0.36, -0.43, 0.54, BRASS),
    box(2.34, 0.48, 0.04, -0.36, -0.43, 0.55, 0x1a0c16),
    painted(
      new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16).rotateX(Math.PI / 2).translate(KNOB.x, KNOB.y, 0.54),
      BRASS,
    ),
    box(3.9, 0.16, 1.06, 0, -0.86, 0.1, DARK_WOOD),
  ];
  // The window's frame and roof, what leads the balls, and the brackets of the gate.
  const { x, y, half, tall, roof } = WINDOW;
  const top = y + tall;
  parts.push(
    box(half * 2 + 0.12, 0.07, 0.14, x, y - tall, 0.07, GOLD),
    box(0.07, tall * 2, 0.14, x - half, y, 0.07, GOLD),
    box(0.07, tall * 2, 0.14, x + half, y, 0.07, GOLD),
    box(half * 2, 0.05, 0.1, x, top, 0.05, BRASS),
    box(0.03, tall * 2, 0.1, x - half / 3, y, 0.06, BRASS),
    box(0.03, tall * 2, 0.1, x + half / 3, y, 0.06, BRASS),
    bar([x - half - 0.06, top - 0.03, x, top + roof], 0.07, 0.16, RED),
    bar([x, top + roof, x + half + 0.06, top - 0.03], 0.07, 0.16, RED),
    ball(0.075, x, top + roof + 0.02, 0.1, GOLD, 1),
    ...LEDGES.map((line) => bar(line, 0.05, 0.14, GOLD)),
  );
  return parts;
}

/** The front of a cup: a bowl with a lip. */
function cup(half: number, color: number): Parts {
  return [
    painted(new THREE.CylinderGeometry(half + 0.02, half * 0.55, 0.16, 8).translate(0, -0.1, 0.09), color),
    painted(
      new THREE.CylinderGeometry(half + 0.045, half + 0.045, 0.035, 8).translate(0, -0.012, 0.09),
      GOLD,
    ),
  ];
}

/** Wrapped into −half … +half of `n`. */
const nearest = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

/** 小鋼珠: the machine, and whatever rolls, turns and shines on it. */
export class PachinkoBoard implements DenSet {
  readonly group = new THREE.Group();
  readonly shot: Shot = {
    x: MACHINE.x,
    y: (FOOT + 2.03) * MACHINE.scale,
    z: 0,
    wide: 4.9,
    tall: 4.95,
    pitch: 8,
    // (The balls are small: rather the machine alone than the two who stand by it.)
    must: 3.25,
  };
  /** The round that is on, or was last. */
  game: Pachinko | null = null;
  /** How far the knob is turned (0–1), and whether somebody holds it. */
  power = 0.45;
  held = false;
  private readonly body = new THREE.Group();
  private readonly balls: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly tray: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  private readonly waits: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly aim: THREE.InstancedMesh;
  private readonly ticks: THREE.InstancedMesh;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly cups: { mesh: THREE.Mesh; flash: number }[] = [];
  private readonly jaw: THREE.Object3D;
  private readonly wings: THREE.Object3D[] = [];
  private readonly inside: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly knob = new THREE.Group();
  private readonly reels: { map: THREE.Texture; material: THREE.MeshBasicMaterial; at: number }[] = [];
  private readonly rays: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly imps: Figure[] = [];
  private readonly bits = new Bits();
  private readonly pops = new Pops();
  private readonly m = new THREE.Matrix4();
  private readonly tint = new THREE.Color();
  private turn: Turn | null = null;
  private starts: number[] = [0, 1, 2];
  private inTray = 0;
  private chomps = 0;
  private open = 0;
  private jolt = 0;
  private wins = 0;
  private teasing = 0;
  private party = 0;

  constructor(
    private readonly load: Load,
    private readonly fresh: (object: THREE.Object3D) => void,
  ) {
    const { group, body } = this;
    group.position.set(MACHINE.x, FOOT * MACHINE.scale, MACHINE.z);
    group.scale.setScalar(MACHINE.scale);
    group.add(body);
    const { wide, high } = PACHINKO;
    body.add(standing(cabinet()));
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(wide * 2, high).translate(0, high / 2, 0),
      new THREE.MeshBasicMaterial({ map: crisp(paintBoard()) }),
    );
    body.add(face);

    this.balls = this.many(new THREE.IcosahedronGeometry(PACHINKO.ball * 1.12, 1), BALLS);
    this.shades = this.many(new THREE.CircleGeometry(PACHINKO.ball * 1.5, 8), BALLS, 0x0c0820);
    this.tray = this.many(new THREE.IcosahedronGeometry(TRAY.step / 2, 1), HEAP);
    this.pins();
    this.lamps = this.many(new THREE.IcosahedronGeometry(0.055, 1), this.lampsAt().length);
    this.lampsAt().forEach(([x, y], k) => {
      this.lamps.setMatrixAt(k, this.m.makeTranslation(x, y, 0.24));
      this.lamps.setColorAt(k, this.tint.setHex(LAMP_ON[0]));
    });
    this.lamps.count = this.lampsAt().length;

    this.window();
    for (const { x, y, r } of WHEELS) {
      const wheel = standing([
        ...[0, 1, 2, 3, 4, 5].map((k) =>
          painted(
            new THREE.BoxGeometry(0.1, r - 0.01, 0.07).translate(0, r / 2, 0.08).rotateZ((k * Math.PI) / 3),
            k % 2 ? 0xf6ecd8 : RED,
          ),
        ),
        ball(0.055, 0, 0, 0.12, GOLD, 1),
      ]);
      wheel.position.set(x, y, 0);
      this.wheels.push(wheel);
      body.add(wheel);
    }
    for (const p of POCKETS) {
      if (p.kind !== "cup") continue;
      const mesh = standing(cup(p.half, p.pays > 2 ? RED : GREEN));
      mesh.position.set(p.x, p.y, 0);
      const pays = sign(numberArt(`×${p.pays}`), 0.2);
      pays.position.set(p.x, p.y - 0.3, 0.2);
      this.cups.push({ mesh, flash: 0 });
      body.add(mesh, pays);
    }
    const mouth = POCKETS[0];
    this.jaw = standing([
      painted(
        new THREE.CylinderGeometry(mouth.half + 0.04, 0.09, 0.13, 8).translate(0, -0.1, 0.08),
        0x9a2830,
      ),
      ...[-0.13, -0.045, 0.045, 0.13].map((x) => box(0.045, 0.06, 0.05, x, -0.02, 0.17, 0xf8f0dc)),
    ]);
    this.jaw.position.set(mouth.x, mouth.y, 0);
    body.add(this.jaw);

    const gate = POCKETS.find((p) => p.kind === "gate")!;
    this.inside = new THREE.Mesh(
      new THREE.PlaneGeometry(gate.half * 2, gate.y - 0.02).translate(gate.x, gate.y / 2, 0.012),
      new THREE.MeshBasicMaterial({ color: 0x1a0c14 }),
    );
    body.add(this.inside);
    for (const line of WINGS) {
      // (Each hangs on the gate's corner, where its line ends.)
      const wing = standing([
        box(1, 0.06, 0.16, 0.5, 0, 0.08, GOLD),
        box(0.96, 0.02, 0.17, 0.5, 0.02, 0.08, 0xfff0b0),
      ]);
      wing.position.set(line[2], line[3], 0);
      this.wings.push(wing);
      body.add(wing);
    }

    this.knob.position.set(KNOB.x, KNOB.y, KNOB.z);
    this.knob.add(
      standing([
        painted(new THREE.CylinderGeometry(0.2, 0.23, 0.14, 12).rotateX(Math.PI / 2), 0x3a2430),
        painted(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10).rotateX(Math.PI / 2), BRASS),
        box(0.09, 0.2, 0.12, 0, 0.18, 0.05, 0xf6ecd8),
      ]),
    );
    body.add(this.knob);
    this.ticks = this.many(new THREE.BoxGeometry(0.045, 0.045, 0.03), 11);
    this.ticks.count = 11;
    this.aim = this.many(new THREE.BoxGeometry(0.035, 0.035, 0.01), 12, 0xffffff);

    this.rays = this.sunburst();
    group.add(this.rays);
    body.add(this.bits.mesh, this.pops.group);
  }

  /** Something the round has to tell of. */
  hear(news: BoardNews): void {
    const { bits, pops } = this;
    if (news.kind === "ping") {
      if (news.hard > 0.55) bits.burst(2, news.x, news.y, 0.12, [0xffffff, 0xffe27a], SPARK);
    } else if (news.kind === "catch") {
      const { pocket } = news;
      bits.burst(
        pocket.kind === "gate" ? 5 : 7,
        news.x,
        pocket.y,
        0.15,
        [0xffe27a, 0xffb040, 0xffffff],
        BURST,
      );
      const at = new THREE.Vector3(news.x, pocket.y, 0.3);
      if (pocket.kind !== "gate" || this.wins++ % 3 === 0)
        pops.show(numberArt(`+${pocket.pays}`, pocket.kind === "gate" ? 0xffb84a : 0xfff0b0), at, 0.14, 0.26);
      if (pocket.kind === "mouth") this.chomps = 1;
      const cups = POCKETS.filter(({ kind }) => kind === "cup");
      if (pocket.kind === "cup") this.cups[cups.indexOf(pocket)].flash = 1;
    } else if (news.kind === "stop") this.teasing = news.tease ? 1 : 0;
    else if (news.kind === "jackpot") {
      this.party = 1;
      this.cheer();
      for (const x of [-1.3, 1.3]) bits.burst(34, x, PACHINKO.high + 0.4, 0.4, CONFETTI, PAPERS);
    }
  }

  /** Somebody slaps the frame. */
  slapped(): void {
    this.jolt = 1;
  }

  /** A new round: the tray is empty. */
  begin(game: Pachinko): void {
    this.game = game;
    this.inTray = this.wins = this.teasing = 0;
    this.starts = [...this.shows];
    this.turn = null;
  }

  update(dt: number, now: number): void {
    const { game } = this;
    const open = game?.gateOpen ?? false;
    this.open += ((open ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 9));
    this.party = open ? 1 : Math.max(0, this.party - dt * 0.8);
    this.jolt = Math.max(0, this.jolt - dt * 4.5);
    this.body.position.x = Math.sin(this.jolt * 26) * this.jolt * 0.07;
    this.body.rotation.z = Math.sin(this.jolt * 21) * this.jolt * 0.012;

    this.drawBalls(now);
    this.drawTray(dt);
    this.drawReels(dt);
    this.drawGate(now);
    this.drawKnob();
    this.shine(now);
    this.wheels.forEach((wheel, k) => (wheel.rotation.z = now * WHEELS[k].turns * 3));
    for (const { mesh, flash } of this.cups) mesh.scale.setScalar(1 + flash * 0.4);
    for (const one of this.cups) one.flash = Math.max(0, one.flash - dt * 4);
    this.chomps = Math.max(0, this.chomps - dt * 3.4);
    this.jaw.position.y = POCKETS[0].y + Math.sin(this.chomps * Math.PI * 2) ** 2 * 0.07;
    this.bits.update(dt);
    this.pops.update(dt);
    for (const imp of this.imps) {
      const up = this.party > 0 ? 0 : HIDE;
      imp.object.position.y += (PACHINKO.high + 0.32 + up - imp.object.position.y) * (1 - Math.exp(-dt * 8));
      imp.object.visible = this.party > 0 || imp.object.position.y > PACHINKO.high + 0.32 + HIDE + 0.2;
      imp.update(dt);
    }
  }

  /** Two of his imps come up over the machine and are beside themselves. */
  private cheer(): void {
    if (this.imps.length === 0)
      for (const x of IMPS) {
        const imp = new Figure(this.load, { kind: "enemy", id: "imp" }, 1.05, undefined, this.fresh);
        imp.at(x, -0.1, PACHINKO.high + 0.32 + HIDE).yaw = x > 0 ? -0.35 : 0.35;
        imp.keep("Victory", 1.3);
        this.imps.push(imp);
        this.group.add(imp.object);
      }
  }

  private many(geometry: THREE.BufferGeometry, n: number, color = 0xffffff): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color }), n);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.body.add(mesh);
    return mesh;
  }

  private pins(): void {
    // (Each with the shade it throws, or they would be lost among the rays.)
    const shades = this.many(new THREE.BoxGeometry(0.075, 0.075, 0.01), PINS.length, 0x14102e);
    const heads = this.many(new THREE.BoxGeometry(0.05, 0.05, 0.05), PINS.length, 0xffe9a8);
    PINS.forEach(({ x, y }, k) => {
      shades.setMatrixAt(k, this.m.makeTranslation(x + 0.02, y - 0.025, 0.02));
      heads.setMatrixAt(k, this.m.makeTranslation(x, y, 0.05));
    });
    shades.count = heads.count = PINS.length;
  }

  private lampsAt(): [number, number][] {
    const { wide, high } = PACHINKO;
    const out: [number, number][] = [];
    for (let y = 0.1; y < high; y += LAMPS) out.push([-wide - 0.13, y]);
    for (let x = -wide + 0.1; x < wide; x += LAMPS) out.push([x, high + 0.13]);
    for (let y = high - 0.1; y > 0; y -= LAMPS) out.push([wide + 0.13, y]);
    return out;
  }

  private window(): void {
    const { x, y, half, tall } = WINDOW;
    const strip = new THREE.CanvasTexture(paintReel());
    strip.colorSpace = THREE.SRGBColorSpace;
    const wide = (half * 2) / 3 - 0.03;
    for (let k = 0; k < 3; k++) {
      const map = strip.clone();
      map.wrapT = THREE.RepeatWrapping;
      // (So much of the strip as the window is high, its cells as wide as they are high.)
      map.repeat.set(1, (tall * 2) / wide / REELS.length);
      const material = new THREE.MeshBasicMaterial({ map });
      const reel = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall * 2), material);
      reel.position.set(x + (k - 1) * ((half * 2) / 3), y, 0.02);
      this.reels.push({ map, material, at: k });
      this.body.add(reel);
    }
    for (let k = 0; k < PACHINKO.waiting; k++) {
      const lamp = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.04, 1),
        new THREE.MeshBasicMaterial({ color: 0x4a2030 }),
      );
      lamp.position.set(x + (k - (PACHINKO.waiting - 1) / 2) * 0.16, y - tall, 0.17);
      this.waits.push(lamp);
      this.body.add(lamp);
    }
  }

  private sunburst(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const points: number[] = [];
    const n = 14;
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k / n) * Math.PI * 2, ((k + 0.5) / n) * Math.PI * 2];
      points.push(0, 0, 0, Math.cos(a) * 6, Math.sin(a) * 6, 0, Math.cos(b) * 6, Math.sin(b) * 6, 0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0, depthWrite: false }),
    );
    mesh.position.set(0, 2.4, -0.9);
    mesh.visible = false;
    return mesh;
  }

  private drawBalls(now: number): void {
    const { game, balls, shades, m, tint, aim, power } = this;
    const all = game?.balls ?? [];
    const n = Math.min(BALLS, all.length);
    for (let k = 0; k < n; k++) {
      const { x, y, house } = all[k];
      balls.setMatrixAt(k, m.makeTranslation(x, y, 0.1));
      balls.setColorAt(k, tint.setHex(house ? HOUSE : STEEL));
      shades.setMatrixAt(k, m.makeTranslation(x + 0.02, y - 0.03, 0.03));
    }
    balls.count = shades.count = n;
    balls.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    // Where a ball would go now, dot by dot, till it meets the first pins.
    const { shot, gravity, wide } = PACHINKO;
    const v = shot.from + (shot.to - shot.from) * power;
    let dots = 0;
    for (let k = 1; k <= 12; k++) {
      const t = k * 0.055 + ((now * 0.11) % 0.055);
      const [x, y] = [shot.x + v * t, shot.y + 0.15 * t - (gravity / 2) * t * t];
      if (x > wide - 0.05 || y < 3.3) break;
      aim.setMatrixAt(dots++, m.makeTranslation(x, y, 0.05));
    }
    aim.count = dots;
    aim.instanceMatrix.needsUpdate = true;
  }

  private drawTray(dt: number): void {
    const { tray, m, tint, game } = this;
    const won = game?.won ?? 0;
    const before = this.inTray;
    this.inTray = Math.min(won, before + dt * Math.max(POURS, (won - before) * 2));
    const there = Math.floor(this.inTray);
    const layer = Math.floor(Math.max(0, there - 1) / HEAP);
    const lies = there - layer * HEAP;
    const n = layer > 0 ? HEAP : Math.min(HEAP, there + (won > there ? 1 : 0));
    let k = 0;
    for (let row = 0; row < TRAY.rows && k < n; row++) {
      const count = TRAY.row - (row % 2);
      for (let c = 0; c < count && k < n; c++, k++) {
        // The one that comes just now is still falling.
        const falls = k === lies ? (1 - (this.inTray % 1)) * 0.3 : 0;
        const x = TRAY.left + ((row % 2) / 2 + c + 0.5) * TRAY.step;
        tray.setMatrixAt(k, m.makeTranslation(x, TRAY.foot + (row + 0.5) * TRAY.high + falls, 0.62));
        tray.setColorAt(k, tint.setHex(layer > (k < lies ? 0 : 1) ? HOUSE : own(k) > 0.7 ? 0xb8c4dc : STEEL));
      }
    }
    tray.count = n;
    tray.instanceMatrix.needsUpdate = true;
    if (tray.instanceColor) tray.instanceColor.needsUpdate = true;
  }

  private get shows(): readonly number[] {
    return this.reels.map(({ at }) => at);
  }

  private drawReels(dt: number): void {
    const { game, reels } = this;
    const turn = game?.turn ?? null;
    const n = REELS.length;
    if (turn !== this.turn) {
      this.turn = turn;
      this.starts = [...this.shows];
    }
    const blink = this.party > 0 && Math.floor(this.party * 1e3 + performance.now() / 160) % 2 === 0;
    reels.forEach((reel, k) => {
      if (turn) {
        const [seconds, face, from] = [stopsOf(turn)[k], turn.faces[k], this.starts[k]];
        // Round and round, slower and slower, and exactly there at the end.
        const rounds = n * Math.max(1, Math.round(seconds * 1.6)) + ((((face - from) % n) + n) % n);
        const u = clamp01(turn.t / seconds);
        const slow = seconds > PACHINKO.spin ? 2.6 : 1.5;
        reel.at = face - rounds * (1 - u) ** slow;
      } else {
        const to = game?.shown[k] ?? k;
        reel.at += nearest(to - reel.at, n) * (1 - Math.exp(-dt * 20));
      }
      // The strip's first cell is at its top; what is meant sits in the middle of the window.
      const { repeat } = reel.map;
      reel.map.offset.y = 1 - (reel.at + 0.5) / n - repeat.y / 2;
      reel.material.color.setHex(blink ? 0xffc85a : 0xffffff);
    });
    const waiting = game?.waiting.length ?? 0;
    this.waits.forEach(({ material }, k) => material.color.setHex(k < waiting ? 0xff8a3a : 0x4a2030));
  }

  private drawGate(now: number): void {
    const u = eased(this.open);
    this.wings.forEach((wing, k) => {
      const line = WINGS[k];
      const side = k === 0 ? -1 : 1;
      // Shut they lie over the gate like a roof; open they stand out and lead the balls in.
      const shut = side < 0 ? 0.233 : Math.PI - 0.233;
      const out = Math.atan2(line[1] - line[3], line[0] - line[2]);
      wing.rotation.z = shut + (out - shut) * u;
      wing.scale.x = 0.43 + (lineLong(line) - 0.43) * u;
    });
    const glow = 0.75 + 0.25 * Math.sin(now * 9);
    this.inside.material.color.setHex(0x1a0c14).lerp(this.tint.setHex(0xffb84a).multiplyScalar(glow), u);
  }

  private drawKnob(): void {
    const { power, knob, ticks, m, tint } = this;
    knob.rotation.z = KNOB.from + (KNOB.to - KNOB.from) * power;
    for (let k = 0; k < 11; k++) {
      const turn = KNOB.from + (KNOB.to - KNOB.from) * (k / 10);
      ticks.setMatrixAt(
        k,
        m.makeTranslation(KNOB.x - Math.sin(turn) * 0.3, KNOB.y + Math.cos(turn) * 0.3, 0.58),
      );
      ticks.setColorAt(k, tint.setHex(k / 10 <= power + 0.02 ? (this.held ? 0xffe27a : 0xf0a040) : 0x4a2430));
    }
    ticks.instanceMatrix.needsUpdate = true;
    if (ticks.instanceColor) ticks.instanceColor.needsUpdate = true;
  }

  /** The lamps run round, the faster the more is going on, and rays turn behind it all while the gate is open. */
  private shine(now: number): void {
    const { lamps, tint, rays } = this;
    const pace = this.party > 0 ? 14 : this.teasing && this.turn ? 10 : 3;
    const phase = Math.floor(now * pace);
    for (let k = 0; k < lamps.count; k++) {
      const on = (k + phase) % 3 === 0;
      const color = this.party > 0 ? LAMP_ON[(k + phase) % 3] : LAMP_ON[0];
      lamps.setColorAt(k, tint.setHex(on || this.party > 0 ? color : 0x7a4a20));
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    rays.visible = this.party > 0;
    rays.material.opacity = 0.3 * clamp01(this.party);
    rays.rotation.z = now * 0.35;
  }
}

const SPARK = { speed: 0.9, size: 0.035, life: 0.22, gravity: 2 } as const;
const BURST = { speed: 1.3, up: 1, size: 0.05, life: 0.45, gravity: 5 } as const;
const PAPERS = { speed: 2.2, up: 3.4, size: 0.085, life: 1.7, gravity: 4.2, spread: 0.5 } as const;
