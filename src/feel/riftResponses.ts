import type { RiftCue } from "../game/rift/riftCues";
import type { CueResponse } from "./responses";

/** 宮商角徵羽, in semitones; and which of them each drum has: the middle, north, east, south and west. */
const FIVE_TONES = [0, 2, 4, 7, 9];
const DRUM_TONES = [0, 4, 2, 3, 1];
/** The flute climbs from tone to tone as the row grows, and stays up there. */
const rung = (k: number) => FIVE_TONES[k % 5] + (k < 5 ? 0 : 12);

/** The bells of 彈珠台: a tone higher with every hit in a row, for two octaves, and then they shake up there. */
const ladder = (row: number) => {
  const k = Math.max(0, Math.round(row) - 1);
  return k < 10 ? FIVE_TONES[k % 5] + 12 * Math.floor(k / 5) : FIVE_TONES[3 + (k % 2)] + 12;
};

/** How the moments of 異界裂縫 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const RIFT_RESPONSES: Partial<Record<RiftCue, CueResponse>> = {
  riftOpen: { sound: "riftTear" },
  riftClose: { sound: "omenEnd" },
  riftEnter: { sound: "riftThrough" },
  riftLeave: { sound: "riftThrough" },
  riftStar: { sound: "starLit" },
  riftTread: { sound: "omenThud" },
  riftCatch: { sound: "omenGulp" },
  riftGold: { sound: "soulDrop" },
  riftFlame: { sound: "soulPickup" },
  riftLeap: { sound: "omenGlass" },
  riftBlow: { sound: "quake" },
  riftStick: { sound: "omenGulp" },
  riftMelt: { sound: "omenGlass" },
  riftHop: { sound: "riftClack" },
  riftTake: { sound: "riftPiece" },
  riftKing: { sound: "starLit" },
  riftCaught: { sound: "quake" },
  riftDot: { sound: "riftBlip" },
  riftBeacon: { sound: "riftGlow" },
  riftBite: { sound: "riftPiece" },
  riftCrash: { sound: "omenThud" },
  riftFelled: { sound: "riftPiece" },
  riftSting: { sound: "riftClack" },
  riftSlide: { sound: "riftClack" },
  riftGong: { sound: "riftGlow" },
  riftBreak: { sound: "riftPiece" },
  riftShut: { sound: "quake" },
  riftSpring: { sound: "puppetHop" },
  riftHead: { sound: "puppetKnock" },
  riftLantern: { sound: "riftBlip" },
  riftCheer: { sound: "puppetGong" },
  drumBeat: { sound: "drumLow", tune: (beat) => [0, 5, 3, 5][beat] },
  drumRim: { sound: "drumRim" },
  drumTone: { sound: "drumTone", tune: (drum) => FIVE_TONES[DRUM_TONES[drum]] },
  drumHit: { sound: "drumBoom" },
  drumCheer: { sound: "drumFlute", tune: (row) => rung(row - 4) },
  drumEnd: { sound: "drumGong" },
  drumMiss: { sound: "drumDull" },
  drumHold: { sound: "drumHum" },
  drumRoll: { sound: "drumRumble" },
  scrollStroke: { sound: "scrollBrush" },
  scrollFill: {
    sound: "scrollFill",
    tune: (cells) => (cells > 420 ? 7 : cells > 180 ? 4 : cells > 60 ? 2 : 0),
  },
  scrollBloom: { sound: "scrollBloom", tune: (hue) => FIVE_TONES[hue % 5] },
  scrollSpill: { sound: "scrollSpill" },
  scrollGone: { sound: "scrollDrip" },
  scrollCranes: { sound: "scrollCrane" },
  scrollDragon: { sound: "scrollDragon" },
  scrollSun: { sound: "scrollSun" },
  scrollSeal: { sound: "scrollSeal" },
  pinShoot: { sound: "pinTwang" },
  pinRail: { sound: "pinRim" },
  pinDrum: { sound: "pinDrum", tune: ladder },
  pinLion: { sound: "pinLion", tune: ladder },
  pinShield: { sound: "pinShield", tune: ladder },
  pinKnock: { sound: "pinWood", tune: ladder },
  pinWave: { sound: "pinWave" },
  pinRise: { sound: "pinRise" },
  pinArrow: { sound: "pinRush" },
  pinFlip: { sound: "pinSwing" },
  pinLit: { sound: "pinWake" },
  pinJackpot: { sound: "pinJackpot" },
  pinDrain: { sound: "pinDrain" },
};
