import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../../assets/unitLoader";
import type { Lake } from "../../content/lands/frost/terrain";
import { shoreAt } from "../../game/frost/Ice";
import { makeUnitMaterial } from "../materials";
import { ICE_METERS } from "./icePaint";

/** Whose model he has: one of those who still walk these mountains. */
export const GIANT = "mountainBrute";
/** From his soles to whatever he holds highest, and from hand to hand, at most (m); how askew he lies. */
const LONG = 9.4;
const WIDE = 8;
const ASKEW = -0.3;
/** Deep blue: he lies far down. Round him the dark of the hole his shape has melted, a little larger. */
const DROWNED = 0x5c84a8;
const DARK = { color: 0x1c3a56, opacity: 0.8, larger: 1.045 } as const;
/** How much of the ice over him one sees. */
const FILM = 0.36;
/** Just over the lake's own ice, under every shadow and mark. */
const LIES = 0.011;
const CORNERS = 40;

/**
 * Whoever `source` is, standing still, seen from the front and pressed flat: on his back, his head to the
 * north, `long` metres from top to bottom and `wide` from side to side at most. His far side is left out and
 * the rest sorted from the back to the front, so that he can be painted without any depth.
 */
export function pressed(source: UnitSource, long: number, wide: number): THREE.BufferGeometry | null {
  const object = cloneSkinned(source.scene);
  let mesh: THREE.SkinnedMesh | undefined;
  object.traverse((o) => {
    if (!mesh && (o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
  });
  if (!mesh) return null;
  const mixer = new THREE.AnimationMixer(object);
  mixer.clipAction(requireClip(source, CLIPS.idle)).play();
  mixer.setTime(0);
  object.updateMatrixWorld(true);

  const count = mesh.geometry.getAttribute("position").count;
  const at = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let v = 0; v < count; v++) {
    mesh.getVertexPosition(v, p).applyMatrix4(mesh.matrixWorld);
    // (Models look toward −Z: that way is up now.)
    p.set(-p.x, -p.z, -p.y).toArray(at, v * 3);
    box.expandByPoint(p);
  }
  mixer.uncacheRoot(object);

  const index = mesh.geometry.getIndex();
  const corner = (k: number) => (index ? index.getX(k) : k);
  const faces: { depth: number; abc: [number, number, number] }[] = [];
  for (let k = 0; k + 2 < (index ? index.count : count); k += 3) {
    const [a, b, c] = [corner(k) * 3, corner(k + 1) * 3, corner(k + 2) * 3];
    // Up, if it goes round against the clock as seen from above.
    const up = (at[b + 2] - at[a + 2]) * (at[c] - at[a]) - (at[b] - at[a]) * (at[c + 2] - at[a + 2]);
    if (up > 0) faces.push({ depth: at[a + 1] + at[b + 1] + at[c + 1], abc: [a / 3, b / 3, c / 3] });
  }
  faces.sort((one, other) => one.depth - other.depth);

  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  const scale = Math.min(long / size.z, wide / size.x);
  const up = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    at[v * 3] = (at[v * 3] - middle.x) * scale;
    at[v * 3 + 1] = 0;
    at[v * 3 + 2] = (at[v * 3 + 2] - middle.z) * scale;
    up[v * 3 + 1] = 1;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(at, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  for (const name of ["uv", "color"]) {
    const own = mesh.geometry.getAttribute(name);
    if (own) out.setAttribute(name, own.clone());
  }
  out.setIndex(faces.flatMap((f) => f.abc));
  return out;
}

/** The lake's face, for whatever lies over the giant: its texture goes on where the ice's does. */
function face([x, z, r, turn]: Lake): THREE.BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const corner = (cx: number, cz: number) => {
    at.push(cx, LIES, cz);
    uv.push(cx / ICE_METERS, cz / ICE_METERS);
  };
  const shore = (k: number) => {
    const a = (k / CORNERS) * Math.PI * 2;
    corner(x + Math.cos(a) * r * shoreAt(a, turn), z + Math.sin(a) * r * shoreAt(a, turn));
  };
  for (let k = 0; k < CORNERS; k++) {
    corner(x, z);
    shore(k + 1);
    shore(k);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  out.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/**
 * A giant frozen in the ice near the start: the real figure, pressed flat, with the lake's own ice and its
 * cracks thinly over him. Nothing of him moves; he costs three draws while his lake is in sight.
 */
export class GiantView {
  readonly group = new THREE.Group();
  private body: THREE.Mesh | null = null;

  /** `ice`: the lakes' painted ice. */
  constructor(
    private readonly lake: Lake,
    ice: THREE.Texture,
  ) {
    const film = new THREE.Mesh(
      face(lake),
      new THREE.MeshLambertMaterial({ map: ice, transparent: true, opacity: FILM, depthWrite: false }),
    );
    film.renderOrder = -2.1;
    this.group.add(film);
    this.group.visible = false;
  }

  /** His model has arrived. */
  add(source: UnitSource): void {
    if (this.body) return;
    const shape = pressed(source, LONG, WIDE);
    if (!shape) return;
    let worn: THREE.Material | undefined;
    source.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!worn && mesh.isMesh) worn = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    });
    const { map, vertexColors } = makeUnitMaterial(worn);
    this.body = new THREE.Mesh(
      shape,
      new THREE.MeshLambertMaterial({
        map,
        vertexColors,
        color: DROWNED,
        transparent: true,
        depthWrite: false,
      }),
    );
    const { color, opacity, larger } = DARK;
    const hollow = new THREE.Mesh(
      shape,
      new THREE.MeshLambertMaterial({ color, opacity, transparent: true, depthWrite: false }),
    );
    hollow.scale.setScalar(larger);
    for (const [k, mesh] of [hollow, this.body].entries()) {
      mesh.position.set(this.lake[0], LIES, this.lake[1]);
      mesh.rotation.y = ASKEW;
      mesh.renderOrder = -2.3 + k * 0.1;
      this.group.add(mesh);
    }
  }

  /** Seen from (hx, hz), as far as `reach`. */
  update(hx: number, hz: number, reach: number): void {
    const [x, z] = this.lake;
    this.group.visible = this.body !== null && (hx - x) ** 2 + (hz - z) ** 2 < reach * reach;
  }
}
