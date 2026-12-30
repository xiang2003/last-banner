import * as THREE from "three";
import type { SecretDef, Spot } from "../content/secrets";
import { secretSites } from "../content/secrets";
import type { Secrets } from "../game/Secrets";
import { cryingStone, type CryingStone } from "./forest/cryingStones";
import { CarriedFlame, flameSite } from "./frost/carriedFlame";
import { cinder } from "./frost/shapes";

const FIREFLIES = 8;
const GLINTS = 4;
const BEAM_HEIGHT = 5;
const STONE = 0x6f6878;
const IRON = 0x2a2426;
const MOSS = 0x4a5a40;
const GOLD = 0xd8b050;

const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
const solid = (color: number) => new THREE.MeshLambertMaterial({ color });
const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);

/** A faded gold cloth with a torn edge on a wooden pole. */
function tatteredFlag(): THREE.Group {
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), solid(0x7a5a34));
  pole.position.y = 1.15;
  const shape = new THREE.Shape();
  const outline: Spot[] = [
    [0, 0],
    [1.1, 0],
    [0.95, -0.2],
    [1.1, -0.35],
    [0.85, -0.5],
    [0.95, -0.7],
    [0.4, -0.65],
    [0, -0.75],
  ];
  outline.forEach(([x, y], k) => (k === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  const cloth = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: 0xc89a3c, side: THREE.DoubleSide }),
  );
  cloth.position.set(0.05, 2.25, 0);
  flag.add(pole, cloth);
  return flag;
}

/** One site's parts: what stays, what glows while waiting, what shows once lit. */
interface Site {
  x: number;
  z: number;
  /** A faint glow that flickers until the site is lit. */
  ember: THREE.Mesh;
  /** Shown once lit. */
  lit: THREE.Object3D;
  /** Hidden once lit (the reliquary's chains). */
  sealed?: THREE.Object3D;
  /** A stone that cries. */
  stone?: CryingStone;
}

/**
 * Draws the stage's secret (game/Secrets): its sites (stone altars, braziers growing taller in the
 * order to light them, a rune stone, a chained reliquary), the clue near the start (a compass ring,
 * a trail of embers, fireflies), the key, the key's glints, and 冥燈's lantern beside the hero.
 * Reads `Secrets` only; rebuilt when the stage changes.
 */
export class SecretView {
  readonly group = new THREE.Group();
  private built: SecretDef | null | undefined;
  private sites: Site[] = [];
  private spokes: THREE.Mesh[] = [];
  private specks: THREE.Mesh[] = [];
  private motes: THREE.Mesh[] = [];
  private glints: THREE.Mesh[] = [];
  private progress: THREE.Mesh | null = null;
  private readonly key: THREE.Group;
  /** The old banner of 淪陷王城, lying in wait or on the hero's back. */
  private readonly flag: THREE.Group;
  /** The flame of 霜嶺雪原, wherever it is. */
  private readonly flame = new CarriedFlame();
  private readonly lantern: THREE.Mesh;

  constructor(private readonly secrets: Secrets) {
    this.key = new THREE.Group();
    const keyMat = glow(0xffe08a);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 16), keyMat);
    ring.position.y = 0.2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), keyMat);
    shaft.position.y = -0.12;
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), keyMat);
    bit.position.set(0.07, -0.26, 0);
    const halo = new THREE.Mesh(flat(new THREE.CircleGeometry(0.7, 24)), glow(0xffd870, 0.35));
    halo.position.y = -0.55;
    this.key.add(ring, shaft, bit, halo);
    this.key.visible = false;
    this.flag = tatteredFlag();
    this.flag.visible = false;
    this.lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(0x7ad8ff));
    this.lantern.visible = false;
  }

  update(hx: number, hz: number, now: number, lantern: boolean): void {
    const s = this.secrets;
    if (s.def !== this.built) this.build(s.def);
    const def = s.def;
    this.lantern.visible = lantern;
    if (lantern) {
      const a = now * 2.2;
      this.lantern.position.set(
        hx + Math.cos(a) * 0.9,
        1.6 + Math.sin(now * 3) * 0.1,
        hz + Math.sin(a) * 0.9,
      );
    }
    if (!def) return;
    const flicker = (k: number) =>
      0.55 + 0.45 * Math.abs(Math.sin(now * 5.1 + k * 1.7) * Math.sin(now * 2.3 + k));
    this.sites.forEach((site, k) => {
      const on = s.lit[k] ?? s.solved;
      site.lit.visible = on || s.solved;
      if (site.sealed) site.sealed.visible = !s.solved;
      site.stone?.show(s.crying === k ? s.cryAge : null, on, now);
      site.ember.visible = !site.lit.visible;
      (site.ember.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * flicker(k);
      if (site.lit.visible) site.lit.scale.y = 0.9 + 0.15 * flicker(k + 3);
    });
    this.spokes.forEach((spoke, k) => {
      (spoke.material as THREE.MeshBasicMaterial).opacity = s.lit[k] ? 0.9 : 0.15 + 0.15 * flicker(k);
    });
    this.specks.forEach((speck, k) => {
      (speck.material as THREE.MeshBasicMaterial).opacity = s.solved ? 0.15 : 0.25 + 0.6 * flicker(k);
    });
    if (this.progress) {
      const t = s.progress;
      this.progress.visible = t > 0;
      this.progress.scale.setScalar(Math.max(0.01, t));
    }
    const p = def.puzzle;
    if (this.motes.length > 0 && p.kind === "channel") {
      const [sx, sz] = p.site;
      const dist = Math.hypot(sx, sz);
      const dx = sx / dist;
      const dz = sz / dist;
      this.motes.forEach((mote, k) => {
        const t = (now * 0.05 + k / FIREFLIES) % 1;
        const along = 3 + t * (dist - 3);
        const sway = Math.sin(now * 1.3 + k * 2.1) * 1.2;
        mote.position.set(dx * along - dz * sway, 0.8 + Math.sin(now * 2 + k) * 0.3, dz * along + dx * sway);
        (mote.material as THREE.MeshBasicMaterial).opacity = (0.4 + 0.6 * flicker(k)) * Math.min(1, t * 8);
      });
    }
    const carry = p.kind === "carry";
    this.flame.show(s, carry && p.flame ? p.home : null, hx, hz, now);
    this.flag.visible = carry && !p.flame && (s.keyOnGround || s.hasKey);
    if (this.flag.visible) {
      // Leaning in the ground, or upright on the hero's back.
      if (s.hasKey) this.flag.position.set(hx - 0.25, 0.5, hz - 0.25);
      else this.flag.position.set(s.keyX, 0, s.keyZ);
      this.flag.rotation.z = s.hasKey ? 0.05 * Math.sin(now * 6) : 0.3;
    }
    this.key.visible = s.keyOnGround && !carry;
    if (this.key.visible) {
      this.key.position.set(s.keyX, 0.75 + Math.sin(now * 3) * 0.12, s.keyZ);
      this.key.rotation.y = now * 2;
    }
    const goal = p.kind === "key" ? p.site : p.kind === "carry" ? p.home : null;
    const showGlints = s.hasKey && goal !== null;
    for (const [k, g] of this.glints.entries()) {
      g.visible = showGlints;
      if (!showGlints) continue;
      // A spark leaves the hero toward the reliquary every so often and fades on the way.
      const t = (now * 0.45 + k / GLINTS) % 1;
      const [sx, sz]: Spot = goal;
      const d = Math.hypot(sx - hx, sz - hz) || 1;
      const along = 1 + t * Math.min(9, d);
      g.position.set(
        hx + ((sx - hx) / d) * along,
        1 + Math.sin(t * Math.PI) * 0.4,
        hz + ((sz - hz) / d) * along,
      );
      (g.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
    }
  }

  private build(def: SecretDef | null): void {
    this.built = def;
    const old = this.group.children.slice();
    this.group.clear();
    for (const child of old) {
      // The key, the old banner and the lantern are kept for every stage.
      if (child === this.key || child === this.flag || child === this.lantern || child === this.flame.object)
        continue;
      child.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      });
    }
    this.sites = [];
    this.spokes = [];
    this.specks = [];
    this.motes = [];
    this.glints = [];
    this.progress = null;
    this.group.add(this.key, this.flag, this.lantern, this.flame.object);
    this.flame.object.visible = false;
    if (!def) return;
    const p = def.puzzle;
    secretSites(def).forEach(([x, z], k) => {
      const site = this.site(def, x, z, k);
      this.sites.push(site);
    });
    if (def.clue === "compass") this.compass(def);
    if (def.clue === "trail") this.trail(def);
    if (def.clue === "fireflies") {
      for (let k = 0; k < FIREFLIES; k++) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), glow(def.color));
        this.motes.push(mote);
        this.group.add(mote);
      }
    }
    if (p.kind === "key" || p.kind === "carry") {
      for (let k = 0; k < GLINTS; k++) {
        const g = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), glow(0xffb030));
        g.visible = false;
        this.glints.push(g);
        this.group.add(g);
      }
    }
  }

  private site(def: SecretDef, x: number, z: number, k: number): Site {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    this.group.add(root);
    const beam = () => {
      const g = new THREE.CylinderGeometry(0.35, 0.5, BEAM_HEIGHT, 16, 1, true).translate(
        0,
        BEAM_HEIGHT / 2,
        0,
      );
      return new THREE.Mesh(g, glow(def.color, 0.45));
    };
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(1.05, 1.25, 32)), glow(def.color, 0.5));
    ring.position.y = 0.03;
    switch (def.puzzle.kind) {
      case "altars": {
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.9), solid(STONE));
        stone.position.y = 0.22;
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(def.color));
        ember.position.y = 0.6;
        const lit = new THREE.Group();
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.8, 10), glow(def.color, 0.9));
        flame.position.y = 0.85;
        lit.add(flame, beam(), ring);
        root.add(stone, ember, lit);
        return { x, z, ember, lit };
      }
      case "sequence": {
        // Each later brazier stands taller: shortest first is the order to light them.
        const h = 0.45 + 0.45 * k;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 8), solid(IRON));
        stand.position.y = h / 2;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.25, 10), solid(IRON));
        bowl.position.y = h + 0.1;
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glow(def.color));
        ember.position.y = h + 0.25;
        const lit = new THREE.Group();
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.0, 10), glow(def.color, 0.9));
        flame.position.y = h + 0.7;
        lit.add(flame, ring);
        root.add(stand, bowl, ember, lit);
        return { x, z, ember, lit };
      }
      case "cries": {
        const stone = cryingStone(k, def.color);
        const ember = new THREE.Mesh(flat(new THREE.RingGeometry(0.95, 1.05, 24)), glow(def.color, 0.3));
        ember.position.y = 0.03;
        const lit = new THREE.Group();
        root.add(stone.root, ember, lit);
        return { x, z, ember, lit, stone };
      }
      case "channel": {
        const r = def.puzzle.radius;
        const stone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.12, 24), solid(MOSS));
        stone.position.y = 0.06;
        const ember = new THREE.Mesh(
          flat(new THREE.RingGeometry(r * 0.55, r * 0.7, 6)),
          glow(def.color, 0.6),
        );
        ember.position.y = 0.13;
        const fill = new THREE.Mesh(flat(new THREE.CircleGeometry(r * 0.95, 32)), glow(def.color, 0.55));
        fill.position.y = 0.14;
        fill.visible = false;
        this.progress = fill;
        const lit = new THREE.Group();
        const glyph = new THREE.Mesh(flat(new THREE.RingGeometry(r * 0.55, r * 0.7, 6)), glow(def.color, 1));
        glyph.position.y = 0.14;
        lit.add(glyph, beam());
        root.add(stone, ember, fill, lit);
        return { x, z, ember, lit };
      }
      case "key": {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.7), solid(GOLD));
        box.position.y = 0.3;
        const sealed = new THREE.Group();
        for (const a of [-0.5, 0.5]) {
          const chain = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.08), solid(IRON));
          chain.position.y = 0.35;
          chain.rotation.set(0, a, 0.5 * Math.sign(a));
          sealed.add(chain);
        }
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.15, 0.75), solid(GOLD));
        lid.position.y = 0.67;
        sealed.add(lid);
        const ember = new THREE.Mesh(flat(new THREE.CircleGeometry(1.2, 24)), glow(def.color, 0.2));
        ember.position.y = 0.03;
        const lit = new THREE.Group();
        lit.add(beam(), ring);
        // Broken columns around it.
        for (let c = 0; c < 5; c++) {
          const a = (c / 5) * Math.PI * 2 + 0.3;
          const ch = 0.6 + ((c * 37) % 5) * 0.25;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, ch, 8), solid(0xc8c4bc));
          col.position.set(Math.cos(a) * 2.6, ch / 2, Math.sin(a) * 2.6);
          root.add(col);
        }
        root.add(box, sealed, ember, lit);
        return { x, z, ember, lit, sealed };
      }
      case "carry": {
        // First the empty socket near the start, then the mound the old banner stands in.
        const home = k === 0;
        if (def.puzzle.flame) return { x, z, ...flameSite(root, home, def.color) };
        const stone = new THREE.Mesh(
          home
            ? new THREE.CylinderGeometry(0.4, 0.55, 0.35, 8)
            : new THREE.CylinderGeometry(0.3, 0.7, 0.2, 7),
          solid(STONE),
        );
        stone.position.y = home ? 0.17 : 0.1;
        const ember = new THREE.Mesh(
          flat(home ? new THREE.CircleGeometry(0.16, 12) : new THREE.CircleGeometry(1.1, 24)),
          glow(def.color, 0.4),
        );
        ember.position.y = home ? 0.37 : 0.03;
        const lit = new THREE.Group();
        if (home) {
          const planted = tatteredFlag();
          planted.position.y = 0.25;
          lit.add(planted, beam(), ring);
        }
        root.add(stone, ember, lit);
        return { x, z, ember, lit };
      }
    }
  }

  /** A ring under the start, with a spoke toward each site. */
  private compass(def: SecretDef): void {
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(2.0, 2.15, 48)), glow(def.color, 0.22));
    ring.position.y = 0.02;
    this.group.add(ring);
    for (const [x, z] of secretSites(def)) {
      const spoke = new THREE.Mesh(flat(new THREE.PlaneGeometry(0.14, 1.4)), glow(def.color, 0.3));
      const a = Math.atan2(x, z);
      spoke.rotation.y = a;
      spoke.position.set(Math.sin(a) * 3, 0.02, Math.cos(a) * 3);
      this.spokes.push(spoke);
      this.group.add(spoke);
    }
  }

  /** Glowing specks strewn from near the start toward the sites. */
  private trail(def: SecretDef): void {
    // The old banner's embers lead to it alone, not back to its socket.
    const sites = def.puzzle.kind === "carry" ? [def.puzzle.from] : secretSites(def);
    const burns = def.puzzle.kind === "carry" && def.puzzle.flame !== undefined;
    const cx = sites.reduce((s, p) => s + p[0], 0) / sites.length;
    const cz = sites.reduce((s, p) => s + p[1], 0) / sites.length;
    const dist = Math.hypot(cx, cz);
    const dx = cx / dist;
    const dz = cz / dist;
    let k = 0;
    for (let d = 5; d < dist - 4; d += 2.2, k++) {
      const side = Math.sin(k * 2.7) * 0.9;
      const speck = new THREE.Mesh(
        flat(new THREE.CircleGeometry(0.12 + 0.05 * (k % 3), 6)),
        burns ? cinder(def.color, 0.6) : glow(def.color, 0.6),
      );
      speck.position.set(dx * d - dz * side, 0.03, dz * d + dx * side);
      this.specks.push(speck);
      this.group.add(speck);
    }
  }
}
