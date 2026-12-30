import type * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SOLDIERS, type SoldierDef, type SoldierId } from "../content/army";
import { applyUnitMaterials } from "../render/materials";
import { TEAM_HUES } from "../render/teamColor";
import { placeholderSoldier, type PlaceholderSoldierLook } from "./placeholderUnit";
import { requireClip, type UnitSource } from "./unitLoader";

/** Team trim per star: the pack's blue, then gold, then violet, so a merge is visible at a glance. */
const STAR_HUES = [TEAM_HUES.kingdom, 45, 285];

/** The hue of the team trim at `star` (none at ★1: the pack's own blue). */
export function starHue(star: number): number | undefined {
  return star > 1 ? STAR_HUES[star - 1] : undefined;
}

const PLACEHOLDER_LOOKS: Record<SoldierId, PlaceholderSoldierLook> = {
  footman: { body: 0x2f5fb3, skin: 0xe0b48a, weapon: "blade" },
  archer: { body: 0x3d7f4a, skin: 0xe0b48a, weapon: "bow" },
  grunt: { body: 0x7a5a32, skin: 0x6f9a3c, weapon: "blade" },
  axe: { body: 0x8a4630, skin: 0x6f9a3c, weapon: "bow" },
  priest: { body: 0xe8e2cf, skin: 0xe0b48a, weapon: "bow" },
  mage: { body: 0x5a3fa8, skin: 0xe0b48a, weapon: "bow" },
  shaman: { body: 0x4a6a8a, skin: 0x6f9a3c, weapon: "bow" },
  drummer: { body: 0x9a3a2a, skin: 0x6f9a3c, weapon: "blade" },
  shieldbearer: { body: 0x8a6a4a, skin: 0xd8a07a, weapon: "blade" },
  musketeer: { body: 0x6a4a3a, skin: 0xd8a07a, weapon: "bow" },
  engineer: { body: 0xa06a2a, skin: 0xd8a07a, weapon: "bow" },
  runePriest: { body: 0x4a5a8a, skin: 0xd8a07a, weapon: "bow" },
  warden: { body: 0x3a7a5a, skin: 0xf0d0b0, weapon: "blade" },
  ranger: { body: 0x4a8a3a, skin: 0xf0d0b0, weapon: "bow" },
  treant: { body: 0x6a4a2a, skin: 0x5a8a3a, weapon: "blade" },
  druid: { body: 0x7aa05a, skin: 0xf0d0b0, weapon: "bow" },
  legionary: { body: 0x8a2a24, skin: 0xc0583a, weapon: "blade" },
  imp: { body: 0x5a2a1a, skin: 0xd06a3a, weapon: "blade" },
  spineHurler: { body: 0x6a3a2a, skin: 0xc0583a, weapon: "bow" },
  whisperMatron: { body: 0x3a1a3a, skin: 0xc0a0b0, weapon: "bow" },
  scaleWarrior: { body: 0x3a6a3a, skin: 0x6aa04a, weapon: "blade" },
  runnerRider: { body: 0x7a6a3a, skin: 0x6aa04a, weapon: "blade" },
  dartThrower: { body: 0x4a5a2a, skin: 0x6aa04a, weapon: "bow" },
  chameleonShaman: { body: 0x2a7a6a, skin: 0x8ac05a, weapon: "bow" },
  gateWarden: { body: 0xd8d0b8, skin: 0xf0d8b0, weapon: "blade" },
  pegasusKnight: { body: 0xe8e0d0, skin: 0xf0d8b0, weapon: "blade" },
  ringThrower: { body: 0xc8b870, skin: 0xf0d8b0, weapon: "bow" },
  lightbearer: { body: 0xf0e8c8, skin: 0xf0d8b0, weapon: "bow" },
  halberdier: { body: 0x3a5a9a, skin: 0xe0b48a, weapon: "blade" },
  crossbowman: { body: 0x4a4a6a, skin: 0xe0b48a, weapon: "bow" },
  antlerArcher: { body: 0x5a4a2a, skin: 0xf0d0b0, weapon: "bow" },
  stagRider: { body: 0x9a6a3a, skin: 0xf0d0b0, weapon: "blade" },
  leafSeer: { body: 0x6a9a4a, skin: 0xf0d0b0, weapon: "bow" },
  windHarpist: { body: 0x4a9a8a, skin: 0xf0d0b0, weapon: "bow" },
  orcBrute: { body: 0x6a5a3a, skin: 0x6f9a3c, weapon: "blade" },
  boarRider: { body: 0x6a5040, skin: 0x6f9a3c, weapon: "blade" },
  dwarfMiner: { body: 0x6a5a44, skin: 0xd8a07a, weapon: "blade" },
  ramRider: { body: 0xc8c0b0, skin: 0xd8a07a, weapon: "blade" },
};

const SOLDIER_IDS = Object.keys(SOLDIERS) as SoldierId[];

export function placeholderSoldiers(): Record<SoldierId, UnitSource> {
  const out = {} as Record<SoldierId, UnitSource>;
  for (const id of SOLDIER_IDS) out[id] = placeholderSoldier(id, PLACEHOLDER_LOOKS[id]);
  return out;
}

/** The stand-in for a soldier the pack does not provide. */
export function placeholderSoldierFor(id: SoldierId): UnitSource {
  return placeholderSoldier(id, PLACEHOLDER_LOOKS[id]);
}

function clipsOf(unit: UnitSource, { attackClip, artClip }: SoldierDef) {
  // (A stand-in has the common ones only.)
  const own = (name?: string) => unit.animations.find((clip) => clip.name === name);
  return {
    idle: requireClip(unit, "Idle1"),
    run: requireClip(unit, "Run"),
    attack: own(attackClip) ?? requireClip(unit, "Attack1"),
    death: requireClip(unit, "Death1"),
    art: own(artClip),
  };
}

/**
 * Bodies and clips for soldiers (matches game/army's SoldierKit). One recoloured template per type
 * and star is prepared on first use; each body is a clone with its own materials, so one soldier's
 * hit flash does not light up the others. `sourceOf` gives a type's model when a soldier of it first
 * joins (the game loads them as they are needed).
 */
export function createSoldierKit(sourceOf: (type: SoldierId) => UnitSource) {
  const templates = new Map<string, THREE.Object3D>();
  const clips = new Map<UnitSource, ReturnType<typeof clipsOf>>();

  return {
    body(type: SoldierId, star: number): THREE.Object3D {
      const source = sourceOf(type);
      const key = `${type}:${star}:${source.source}`;
      let template = templates.get(key);
      if (!template) {
        template = cloneSkinned(source.scene);
        applyUnitMaterials(template, { teamHue: starHue(star) });
        templates.set(key, template);
      }
      const body = cloneSkinned(template);
      body.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.material = (mesh.material as THREE.Material).clone();
      });
      return body;
    },
    clips(type: SoldierId) {
      const source = sourceOf(type);
      let c = clips.get(source);
      if (!c) {
        c = clipsOf(source, SOLDIERS[type]);
        clips.set(source, c);
      }
      return c;
    },
  };
}
