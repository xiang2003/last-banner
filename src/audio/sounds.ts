/**
 * Every sound in the game, synthesised with Web Audio at play time: oscillators and filtered noise
 * shaped by short envelopes. No audio files, so nothing to license or download.
 *
 * A recipe schedules nodes on `v.out` starting at `v.t`; frequencies are multiplied by `v.pitch`
 * (random variation and pitch ladders) and levels by `v.gain` (distance falloff).
 */

export interface Voice {
  ctx: BaseAudioContext;
  out: AudioNode;
  t: number;
  pitch: number;
  gain: number;
  noise: AudioBuffer;
}

export type Bus = "sfx" | "ui";

export interface SoundDef {
  /** Seconds until the sound is silent (voice accounting). */
  duration: number;
  /** Copies that may play at once. */
  maxVoices: number;
  /** Minimum seconds between two starts. */
  minGap: number;
  /** Random pitch spread (± fraction). */
  vary: number;
  bus: Bus;
  play(v: Voice): void;
}

type Wave = OscillatorType;

interface ToneSpec {
  type: Wave;
  freq: number;
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  lowpass?: number;
}

interface NoiseSpec {
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
}

/** A gain envelope starting at `t`: quick rise to `peak`, exponential fall over `decay`. */
function envelope(v: Voice, t: number, attack: number, decay: number, peak: number): GainNode {
  const g = v.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak * v.gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(v.out);
  return g;
}

function tone(v: Voice, s: ToneSpec): void {
  const t = v.t + (s.at ?? 0);
  const attack = s.attack ?? 0.005;
  const osc = v.ctx.createOscillator();
  osc.type = s.type;
  osc.frequency.setValueAtTime(s.freq * v.pitch, t);
  if (s.to) osc.frequency.exponentialRampToValueAtTime(s.to * v.pitch, t + attack + s.decay);
  let node: AudioNode = envelope(v, t, attack, s.decay, s.gain);
  if (s.lowpass) {
    const f = v.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = s.lowpass;
    f.connect(node);
    node = f;
  }
  osc.connect(node);
  osc.start(t);
  osc.stop(t + attack + s.decay + 0.05);
}

function noise(v: Voice, s: NoiseSpec): void {
  const t = v.t + (s.at ?? 0);
  const attack = s.attack ?? 0.003;
  const src = v.ctx.createBufferSource();
  src.buffer = v.noise;
  // Start somewhere random in the buffer so repeats do not sound identical.
  const offset = Math.random() * (v.noise.duration - 0.5);
  const f = v.ctx.createBiquadFilter();
  f.type = s.filter;
  f.Q.value = s.q ?? 0.8;
  f.frequency.setValueAtTime(s.freq * v.pitch, t);
  if (s.to) f.frequency.exponentialRampToValueAtTime(s.to * v.pitch, t + attack + s.decay);
  src.connect(f);
  f.connect(envelope(v, t, attack, s.decay, s.gain));
  src.start(t, offset);
  src.stop(t + attack + s.decay + 0.05);
}

/** A plucked string (古琴): the finger, the string, and an octave above it that dies first. */
function pluck(v: Voice, freq: number, at: number, gain: number): void {
  tone(v, { type: "triangle", freq, at, decay: 0.9, gain, lowpass: 2600 });
  tone(v, { type: "sine", freq: freq * 2, at, decay: 0.35, gain: gain * 0.35 });
  noise(v, { filter: "bandpass", freq: freq * 5, q: 2, at, decay: 0.025, gain: gain * 0.7 });
}

/** Notes `freqs` one after another, `step` seconds apart. */
function arpeggio(
  v: Voice,
  type: Wave,
  freqs: readonly number[],
  step: number,
  decay: number,
  gain: number,
): void {
  freqs.forEach((freq, k) => tone(v, { type, freq, at: k * step, decay, gain }));
}

function boom(v: Voice, size: number, gain: number): void {
  noise(v, { filter: "lowpass", freq: 1400, to: 90, decay: 0.3 * size, gain: 0.55 * gain });
  tone(v, { type: "sine", freq: 120, to: 38, decay: 0.28 * size, gain: 0.7 * gain });
}

/** `count` little reports between `from` and `from + over` seconds. */
function crackle(v: Voice, count: number, from: number, over: number, gain: number): void {
  for (let k = 0; k < count; k++) {
    const at = from + ((k + Math.random()) / count) * over;
    const freq = 2600 + Math.random() * 3200;
    noise(v, { filter: "bandpass", freq, q: 3, at, decay: 0.018, gain: gain * (0.5 + Math.random() * 0.5) });
  }
}

/** Many throats at once on about `freq`, sliding to `to`: they swell for so long, and die away. */
function throng(v: Voice, freq: number, to: number, swell: number, dies: number, gain: number): void {
  for (const [k, off] of [0.94, 1, 1.05, 1.12, 1.5].entries())
    tone(v, {
      type: "sawtooth",
      freq: freq * off,
      to: to * off,
      at: k * 0.03,
      attack: swell,
      decay: dies,
      gain: gain * (k === 4 ? 0.3 : 0.5),
      lowpass: freq * 4.5,
    });
  noise(v, {
    filter: "bandpass",
    freq: freq * 5,
    to: to * 5,
    q: 0.7,
    attack: swell,
    decay: dies,
    gain: gain * 1.5,
  });
}

/** A thin pane breaks: `n` splinters within `over` seconds. */
function splinters(v: Voice, n: number, over: number, gain: number): void {
  noise(v, { filter: "highpass", freq: 3200, decay: 0.12, gain });
  for (let k = 0; k < n; k++) {
    const at = (k / n) * over + Math.random() * 0.03;
    tone(v, {
      type: "sine",
      freq: 2100 + Math.random() * 3400,
      at,
      decay: 0.12 + Math.random() * 0.18,
      gain: gain * 0.4 * (1 - (0.6 * k) / n),
    });
  }
}

const sfx = (
  duration: number,
  maxVoices: number,
  minGap: number,
  play: (v: Voice) => void,
  vary = 0.06,
): SoundDef => ({
  duration,
  maxVoices,
  minGap,
  vary,
  bus: "sfx",
  play,
});

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.5;

/** 風琴師's strings (a pentatonic scale), and which of them comes next. */
const HARP = [587.3, 659.3, 784, 880, 1174.7];
let harpNote = 0;
/** Five plucked notes, `step` seconds apart: the song of a season. */
const phrase = (notes: readonly number[], step: number): SoundDef =>
  sfx(notes.length * step + 1, 1, 0.5, (v) => notes.forEach((f, k) => pluck(v, f, k * step, 0.13)), 0);

export const SOUNDS = {
  // Hero weapons.
  whirl: sfx(0.22, 2, 0.08, (v) => {
    noise(v, { filter: "bandpass", freq: 500, to: 2600, q: 1.4, attack: 0.03, decay: 0.17, gain: 0.32 });
  }),
  fireballBlast: sfx(0.4, 3, 0.05, (v) => boom(v, 1, 0.8)),
  // Glass breaking, then a wet hiss as the cloud spills out.
  flask: sfx(0.45, 3, 0.06, (v) => {
    for (const f of [1760, 2349]) tone(v, { type: "triangle", freq: f, decay: 0.06, gain: 0.05 });
    noise(v, { filter: "highpass", freq: 4000, decay: 0.05, gain: 0.1 });
    noise(v, {
      filter: "bandpass",
      freq: 700,
      to: 300,
      q: 0.8,
      at: 0.04,
      attack: 0.05,
      decay: 0.3,
      gain: 0.16,
    });
  }),
  // A quick, sharp hiss of a thrust.
  lanceThrust: sfx(0.18, 3, 0.08, (v) => {
    noise(v, { filter: "bandpass", freq: 1400, to: 3200, q: 4, attack: 0.01, decay: 0.12, gain: 0.22 });
  }),
  // A war horn: a low, swelling blare with a rising fifth.
  warhorn: sfx(
    1.3,
    1,
    1,
    (v) => {
      tone(v, { type: "sawtooth", freq: 196, to: 220, attack: 0.15, decay: 0.9, gain: 0.07 });
      tone(v, { type: "sawtooth", freq: 294, to: 330, at: 0.35, attack: 0.12, decay: 0.8, gain: 0.05 });
    },
    0,
  ),
  // A heavy blade whirring through the air.
  axeThrow: sfx(0.3, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 380, to: 900, q: 3, attack: 0.04, decay: 0.22, gain: 0.26 });
  }),
  // A dull metal clang.
  shieldHit: sfx(
    0.18,
    3,
    0.07,
    (v) => {
      tone(v, { type: "triangle", freq: 620, to: 540, decay: 0.12, gain: 0.08 });
      noise(v, { filter: "bandpass", freq: 1800, q: 3, decay: 0.05, gain: 0.12 });
    },
    0.1,
  ),
  chainHit: sfx(0.1, 4, 0.03, (v) => {
    tone(v, { type: "sawtooth", freq: 1600, to: 320, decay: 0.07, gain: 0.12, lowpass: 5000 });
    noise(v, { filter: "highpass", freq: 3000, decay: 0.05, gain: 0.12 });
  }),
  frostNova: sfx(0.6, 1, 0.2, (v) => {
    for (const f of [1568, 2093, 2637])
      tone(v, { type: "sine", freq: f, attack: 0.02, decay: 0.5, gain: 0.06 });
    noise(v, { filter: "highpass", freq: 5000, attack: 0.02, decay: 0.4, gain: 0.14 });
  }),
  arcaneHit: sfx(0.1, 3, 0.04, (v) => {
    tone(v, { type: "triangle", freq: 1250, to: 560, decay: 0.08, gain: 0.13 });
  }),
  holyStrike: sfx(0.8, 2, 0.08, (v) => {
    tone(v, { type: "sine", freq: 880, decay: 0.7, gain: 0.12 });
    tone(v, { type: "sine", freq: 2200, decay: 0.35, gain: 0.05 });
    noise(v, { filter: "lowpass", freq: 900, to: 120, decay: 0.2, gain: 0.25 });
  }),

  galeSlash: sfx(
    0.12,
    3,
    0.05,
    (v) =>
      noise(v, { filter: "bandpass", freq: 1800, to: 5200, q: 2.2, attack: 0.01, decay: 0.09, gain: 0.2 }),
    0.12,
  ),
  // Bone on stone, and once more as it settles.
  diceLand: sfx(
    0.2,
    3,
    0.05,
    (v) => {
      noise(v, { filter: "bandpass", freq: 1900, q: 3, decay: 0.03, gain: 0.3 });
      tone(v, { type: "triangle", freq: 340, to: 180, decay: 0.07, gain: 0.15 });
      noise(v, { filter: "bandpass", freq: 2400, q: 4, at: 0.08, decay: 0.025, gain: 0.15 });
    },
    0.12,
  ),
  diceSix: sfx(0.35, 2, 0.1, (v) => arpeggio(v, "triangle", [E6, 1567.98], 0.06, 0.18, 0.07)),
  diceTriple: sfx(1.1, 1, 0.3, (v) => {
    boom(v, 1.4, 0.8);
    arpeggio(v, "triangle", [C5, E5, G5, C6, E6], 0.07, 0.34, 0.1);
  }),
  diceRoll: sfx(0.3, 2, 0.12, (v) => {
    noise(v, { filter: "lowpass", freq: 320, to: 70, attack: 0.01, decay: 0.2, gain: 0.3 });
  }),
  // A win: a rising run of bells, and coins pouring out after it.
  /** 賭坊: the cup is shaken, a die falls on the felt and spins on its corner, chips, and how it ends. */
  denShake: sfx(1, 1, 0.3, (v) => {
    for (let k = 0; k < 13; k++) {
      const at = 0.16 + k * 0.058 + Math.random() * 0.02;
      noise(v, { filter: "bandpass", freq: 1500 + Math.random() * 1300, q: 4, at, decay: 0.03, gain: 0.17 });
    }
  }),
  denHit: sfx(0.12, 6, 0.03, (v) => {
    noise(v, { filter: "bandpass", freq: 1900, q: 3, decay: 0.03, gain: 0.22 });
    tone(v, { type: "triangle", freq: 420, to: 220, decay: 0.05, gain: 0.12 });
  }),
  denSpin: sfx(1.9, 1, 0.5, (v) => {
    for (let k = 0, at = 0; k < 17; k++, at += 0.045 + k * 0.0085)
      tone(v, { type: "triangle", freq: 900 - k * 22, at, decay: 0.03, gain: 0.09 });
  }),
  denChip: sfx(0.14, 3, 0.03, (v) => {
    tone(v, { type: "triangle", freq: 2300, decay: 0.05, gain: 0.14 });
    tone(v, { type: "triangle", freq: 3100, at: 0.035, decay: 0.05, gain: 0.1 });
  }),
  denWin: sfx(0.9, 1, 0.2, (v) => {
    arpeggio(v, "triangle", [523, 659, 784, 1047], 0.075, 0.22, 0.14);
    crackle(v, 9, 0.2, 0.55, 0.07);
  }),
  denGreat: sfx(2.2, 1, 0.5, (v) => {
    arpeggio(v, "square", [392, 523, 659, 784, 1047, 1319, 1568], 0.085, 0.3, 0.05);
    arpeggio(v, "triangle", [196, 262, 330, 392], 0.17, 0.6, 0.17);
    crackle(v, 26, 0.3, 1.6, 0.08);
  }),
  denLose: sfx(0.6, 1, 0.2, (v) => {
    tone(v, { type: "triangle", freq: 330, to: 262, decay: 0.22, gain: 0.14 });
    tone(v, { type: "triangle", freq: 247, to: 175, at: 0.2, decay: 0.32, gain: 0.14 });
  }),
  /** 小鋼珠: steel on brass, a ball on its way, into a cup and through the gate; the reels; a slap on the frame. */
  denPing: sfx(
    0.12,
    7,
    0.025,
    (v) => {
      tone(v, { type: "sine", freq: 2900, decay: 0.05, gain: 0.05 });
      tone(v, { type: "triangle", freq: 4700, decay: 0.025, gain: 0.025 });
    },
    0.16,
  ),
  denShot: sfx(0.14, 3, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 1700, q: 2, decay: 0.05, gain: 0.08 });
    tone(v, { type: "sine", freq: 190, to: 300, decay: 0.05, gain: 0.07 });
  }),
  denCatch: sfx(0.3, 3, 0.04, (v) => arpeggio(v, "triangle", [G5, E6], 0.06, 0.14, 0.12), 0),
  denGate: sfx(0.16, 5, 0.03, (v) => arpeggio(v, "triangle", [E6, 1568], 0.03, 0.07, 0.08), 0.03),
  denClick: sfx(0.08, 4, 0.03, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, q: 3, decay: 0.02, gain: 0.14 });
    tone(v, { type: "square", freq: 260, to: 170, decay: 0.03, gain: 0.04 });
  }),
  denTease: sfx(
    2.4,
    1,
    0.5,
    (v) => {
      for (let k = 0, at = 0; at < 2.3; k++, at += 0.14 + k * 0.004)
        tone(v, {
          type: "triangle",
          freq: 440 * 2 ** ((k % 2 ? 1 : 0) / 12 + k / 24),
          at,
          decay: 0.1,
          gain: 0.08,
        });
    },
    0,
  ),
  /** 夾娃娃機: a coin, the motor, down, shut, the jerk at the top, a doll slips, one falls out, more are poured in. */
  clawCoin: sfx(0.4, 1, 0.1, (v) => {
    tone(v, { type: "triangle", freq: 1900, to: 2300, decay: 0.07, gain: 0.12 });
    noise(v, { filter: "bandpass", freq: 3200, q: 4, at: 0.1, decay: 0.03, gain: 0.1 });
    arpeggio(v, "square", [C5, E5, G5], 0.07, 0.09, 0.05);
  }),
  clawRun: sfx(0.14, 3, 0.05, (v) => {
    tone(v, { type: "sawtooth", freq: 92, to: 98, attack: 0.02, decay: 0.12, gain: 0.05, lowpass: 420 });
    noise(v, { filter: "bandpass", freq: 700, q: 3, decay: 0.03, gain: 0.03 });
  }),
  clawDown: sfx(1, 1, 0.3, (v) => {
    tone(v, { type: "sawtooth", freq: 240, to: 120, attack: 0.03, decay: 0.9, gain: 0.06, lowpass: 700 });
    noise(v, { filter: "bandpass", freq: 1300, to: 600, q: 2, decay: 0.8, gain: 0.03 });
  }),
  clawShut: sfx(0.4, 1, 0.1, (v) => {
    for (const at of [0, 0.06, 0.12])
      noise(v, { filter: "bandpass", freq: 1900 + at * 4000, q: 5, at, decay: 0.03, gain: 0.16 });
    tone(v, { type: "square", freq: 180, to: 140, at: 0.16, decay: 0.12, gain: 0.05, lowpass: 900 });
  }),
  clawJerk: sfx(0.4, 1, 0.1, (v) => {
    noise(v, { filter: "lowpass", freq: 480, decay: 0.09, gain: 0.32 });
    tone(v, { type: "sine", freq: 150, to: 90, decay: 0.18, gain: 0.16 });
  }),
  clawSlip: sfx(0.6, 2, 0.1, (v) => {
    tone(v, { type: "triangle", freq: 520, to: 170, decay: 0.32, gain: 0.12 });
    noise(v, { filter: "lowpass", freq: 520, at: 0.34, decay: 0.09, gain: 0.26 });
  }),
  clawWon: sfx(1.1, 2, 0.1, (v) => {
    noise(v, { filter: "lowpass", freq: 420, decay: 0.12, gain: 0.34 });
    arpeggio(v, "triangle", [G5, C5 * 2, E6, 1568], 0.08, 0.26, 0.14);
  }),
  clawRain: sfx(1.2, 1, 0.5, (v) => {
    for (let k = 0; k < 7; k++)
      noise(v, { filter: "lowpass", freq: 380 + k * 30, at: 0.35 + k * 0.1, decay: 0.07, gain: 0.16 });
  }),
  /** 推金山: a coin falls on others, over the edge, the shelf comes forward, something great falls, the bell. */
  coinLand: sfx(0.14, 6, 0.03, (v) => {
    tone(v, { type: "triangle", freq: 2300, to: 2100, decay: 0.05, gain: 0.045 });
    noise(v, { filter: "bandpass", freq: 4200, q: 5, decay: 0.02, gain: 0.05 });
  }),
  coinFall: sfx(
    0.2,
    8,
    0.035,
    (v) => {
      tone(v, { type: "triangle", freq: 1568, decay: 0.06, gain: 0.09 });
      tone(v, { type: "triangle", freq: 2093, at: 0.045, decay: 0.09, gain: 0.08 });
    },
    0.06,
  ),
  coinPush: sfx(0.9, 1, 0.4, (v) => {
    noise(v, { filter: "lowpass", freq: 260, to: 170, decay: 0.55, gain: 0.12 });
    tone(v, { type: "sawtooth", freq: 74, to: 62, attack: 0.05, decay: 0.4, gain: 0.05, lowpass: 240 });
  }),
  coinToken: sfx(0.9, 2, 0.1, (v) => {
    noise(v, { filter: "lowpass", freq: 420, decay: 0.1, gain: 0.3 });
    arpeggio(v, "triangle", [E5, G5, C6, E6], 0.06, 0.2, 0.13);
  }),
  coinBell: sfx(2, 1, 0.5, (v) => {
    for (const [freq, gain] of [
      [880, 0.16],
      [1760, 0.09],
      [2637, 0.05],
    ])
      tone(v, { type: "sine", freq, decay: 1.4, gain });
    tone(v, { type: "sine", freq: 880, at: 0.34, decay: 1.4, gain: 0.14 });
  }),
  /** 群魔賽跑: the horn, many feet, somebody falls or does what only they do, a bone in the air, the first is home. */
  denHorn: sfx(1.1, 1, 0.5, (v) => {
    for (const [freq, at, decay] of [
      [294, 0, 0.16],
      [294, 0.19, 0.12],
      [440, 0.36, 0.6],
    ])
      tone(v, { type: "sawtooth", freq, at, attack: 0.03, decay, gain: 0.09, lowpass: 1500 });
  }),
  denGallop: sfx(0.2, 3, 0.1, (v) => {
    for (const at of [0, 0.07, 0.12]) {
      noise(v, { filter: "lowpass", freq: 420, to: 160, at, decay: 0.045, gain: 0.13 });
      tone(v, { type: "sine", freq: 96, to: 62, at, decay: 0.05, gain: 0.09 });
    }
  }),
  denTrip: sfx(0.4, 3, 0.08, (v) => {
    noise(v, { filter: "lowpass", freq: 900, to: 140, decay: 0.16, gain: 0.26 });
    tone(v, { type: "triangle", freq: 520, to: 130, decay: 0.24, gain: 0.12 });
  }),
  denHabit: sfx(0.4, 3, 0.08, (v) => {
    noise(v, { filter: "bandpass", freq: 500, to: 2300, q: 1.6, attack: 0.03, decay: 0.2, gain: 0.12 });
    tone(v, { type: "triangle", freq: 330, to: 700, decay: 0.16, gain: 0.08 });
  }),
  denBone: sfx(0.5, 1, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 1200, to: 600, q: 2, attack: 0.05, decay: 0.2, gain: 0.13 });
    for (const at of [0.32, 0.4])
      noise(v, { filter: "bandpass", freq: 2100, q: 5, at, decay: 0.03, gain: 0.24 });
  }),
  denFinish: sfx(1.9, 1, 0.6, (v) => {
    throng(v, 240, 310, 0.16, 1.2, 0.08);
    arpeggio(v, "triangle", [G5, C6, E6], 0.08, 0.3, 0.12);
    crackle(v, 14, 0.2, 1.1, 0.05);
  }),
  denSlap: sfx(0.4, 2, 0.1, (v) => {
    boom(v, 0.6, 0.5);
    crackle(v, 7, 0.02, 0.18, 0.08);
  }),
  windfall: sfx(1.3, 1, 0.4, (v) => {
    boom(v, 1.2, 0.6);
    arpeggio(v, "triangle", [C5, G5, C6, E6], 0.06, 0.3, 0.1);
    for (let k = 0; k < 9; k++) {
      const freq = 2300 + ((k * 7) % 5) * 260;
      tone(v, { type: "sine", freq, at: 0.3 + k * 0.075, decay: 0.09, gain: 0.05 });
    }
  }),
  quake: sfx(0.7, 2, 0.15, (v) => {
    boom(v, 1.6, 0.9);
    noise(v, { filter: "lowpass", freq: 400, to: 60, attack: 0.02, decay: 0.45, gain: 0.3 });
  }),
  aftershock: sfx(0.5, 2, 0.15, (v) => {
    noise(v, { filter: "lowpass", freq: 260, to: 50, attack: 0.04, decay: 0.35, gain: 0.25 });
  }),

  // Evolved weapon forms.
  bladeHit: sfx(
    0.08,
    3,
    0.04,
    (v) => noise(v, { filter: "bandpass", freq: 3200, q: 2, decay: 0.06, gain: 0.14 }),
    0.15,
  ),
  meteor: sfx(1.1, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 2400, to: 300, q: 1, attack: 0.2, decay: 0.15, gain: 0.12 });
    boom(v, 3, 1);
  }),
  flame: sfx(
    0.18,
    2,
    0.08,
    (v) => noise(v, { filter: "bandpass", freq: 900, q: 0.7, attack: 0.03, decay: 0.14, gain: 0.12 }),
    0.12,
  ),
  thunder: sfx(0.35, 3, 0.05, (v) => {
    noise(v, { filter: "highpass", freq: 2500, decay: 0.08, gain: 0.2 });
    tone(v, { type: "sawtooth", freq: 900, to: 90, decay: 0.12, gain: 0.1, lowpass: 4000 });
    noise(v, { filter: "lowpass", freq: 500, to: 80, at: 0.03, decay: 0.28, gain: 0.25 });
  }),
  shatter: sfx(
    0.3,
    3,
    0.04,
    (v) => {
      for (const f of [2637, 3520, 4186]) tone(v, { type: "triangle", freq: f, decay: 0.12, gain: 0.04 });
      noise(v, { filter: "highpass", freq: 6000, decay: 0.15, gain: 0.12 });
    },
    0.15,
  ),
  voidBurst: sfx(1, 1, 0.3, (v) => {
    tone(v, { type: "sine", freq: 60, to: 240, attack: 0.25, decay: 0.2, gain: 0.25 });
    boom(v, 2, 0.8);
  }),
  hammer: sfx(1, 2, 0.15, (v) => {
    boom(v, 2, 1);
    tone(v, { type: "sine", freq: 660, at: 0.02, decay: 0.9, gain: 0.1 });
    tone(v, { type: "sine", freq: 1320, at: 0.02, decay: 0.5, gain: 0.05 });
  }),

  // Enemies.
  enemyDeath: sfx(
    0.07,
    4,
    0.035,
    (v) => {
      noise(v, { filter: "bandpass", freq: 1900, q: 2.2, decay: 0.05, gain: 0.22 });
      tone(v, { type: "square", freq: 230, to: 80, decay: 0.04, gain: 0.05 });
    },
    0.18,
  ),
  eliteDeath: sfx(1, 2, 0.15, (v) => {
    boom(v, 2.4, 1);
    noise(v, { filter: "bandpass", freq: 1500, q: 1.5, at: 0.02, decay: 0.25, gain: 0.3 });
  }),
  bossDeath: sfx(2.6, 1, 1, (v) => {
    boom(v, 6, 1.1);
    tone(v, { type: "sawtooth", freq: 110, to: 30, attack: 0.05, decay: 2.2, gain: 0.18, lowpass: 700 });
  }),
  bigHit: sfx(
    0.1,
    2,
    0.07,
    (v) => {
      tone(v, { type: "sine", freq: 170, to: 60, decay: 0.08, gain: 0.35 });
      noise(v, { filter: "lowpass", freq: 900, decay: 0.05, gain: 0.18 });
    },
    0.1,
  ),
  bossArrive: sfx(2, 1, 1, (v) => {
    tone(v, { type: "sawtooth", freq: 98, attack: 0.25, decay: 1.6, gain: 0.25, lowpass: 650 });
    tone(v, { type: "sawtooth", freq: 147, attack: 0.3, decay: 1.5, gain: 0.15, lowpass: 650 });
    boom(v, 2, 0.6);
  }),
  bossPhase: sfx(1.4, 1, 0.5, (v) => {
    boom(v, 3, 0.9);
    noise(v, { filter: "bandpass", freq: 300, to: 3000, q: 2, attack: 0.4, decay: 0.6, gain: 0.2 });
  }),
  summon: sfx(0.8, 2, 0.3, (v) => {
    tone(v, { type: "triangle", freq: 700, to: 210, attack: 0.05, decay: 0.6, gain: 0.1 });
    tone(v, { type: "triangle", freq: 716, to: 214, attack: 0.05, decay: 0.6, gain: 0.08 });
  }),
  strike: sfx(0.5, 3, 0.06, (v) => boom(v, 1.4, 0.75)),
  enemyShot: sfx(0.12, 3, 0.06, (v) => {
    tone(v, { type: "triangle", freq: 540, to: 330, decay: 0.1, gain: 0.08 });
  }),

  // Hero and army.
  heroHurt: sfx(0.2, 1, 0.12, (v) => {
    tone(v, { type: "square", freq: 300, to: 110, decay: 0.14, gain: 0.12, lowpass: 2200 });
    noise(v, { filter: "lowpass", freq: 1600, decay: 0.08, gain: 0.25 });
  }),
  ignite: sfx(0.35, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 700, to: 2600, q: 0.9, attack: 0.02, decay: 0.3, gain: 0.22 });
    tone(v, { type: "sawtooth", freq: 140, to: 90, decay: 0.2, gain: 0.06, lowpass: 900 });
  }),
  burn: sfx(0.18, 1, 0.4, (v) => {
    noise(v, { filter: "highpass", freq: 2400, decay: 0.12, gain: 0.07 });
  }),
  heroDeath: sfx(1.4, 1, 1, (v) => {
    tone(v, { type: "sawtooth", freq: 330, to: 55, attack: 0.02, decay: 1.2, gain: 0.2, lowpass: 1200 });
    boom(v, 2, 0.6);
  }),
  soldierDown: sfx(0.35, 2, 0.15, (v) => {
    tone(v, { type: "sine", freq: 220, to: 100, decay: 0.3, gain: 0.18 });
    noise(v, { filter: "lowpass", freq: 700, decay: 0.12, gain: 0.25 });
  }),
  soldierRevive: sfx(0.5, 2, 0.15, (v) => arpeggio(v, "triangle", [C5, E5, G5], 0.07, 0.25, 0.12)),
  recruit: sfx(0.45, 2, 0.1, (v) => {
    tone(v, { type: "triangle", freq: 392, decay: 0.2, gain: 0.16 });
    tone(v, { type: "triangle", freq: C5, at: 0.1, decay: 0.3, gain: 0.16 });
  }),
  merge: sfx(0.6, 2, 0.1, (v) => {
    arpeggio(v, "triangle", [C5, E5, G5, C6], 0.06, 0.3, 0.12);
    noise(v, { filter: "highpass", freq: 6000, at: 0.18, decay: 0.3, gain: 0.08 });
  }),
  heal: sfx(0.4, 2, 0.35, (v) => {
    tone(v, { type: "sine", freq: 660, to: 990, attack: 0.05, decay: 0.3, gain: 0.07 });
  }),
  frenzy: sfx(0.7, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 110, to: 220, attack: 0.05, decay: 0.5, gain: 0.12, lowpass: 1200 });
    noise(v, { filter: "bandpass", freq: 900, to: 2400, q: 1.2, attack: 0.05, decay: 0.4, gain: 0.15 });
  }),
  // 融合技: a recipe complete, the fusion itself, and each fused skill's own voice.
  fusionReady: sfx(0.9, 1, 0.5, (v) => {
    for (const [k, f] of [523, 784, 1047].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.09, decay: 0.5, gain: 0.1 });
  }),
  fuse: sfx(1.6, 1, 0.5, (v) => {
    noise(v, { filter: "bandpass", freq: 300, to: 3200, q: 1.4, attack: 0.5, decay: 0.2, gain: 0.16 });
    boom(v, 1.6, 0.9);
    for (const [k, f] of [392, 587, 784, 1175].entries())
      tone(v, { type: "sawtooth", freq: f, at: 0.5 + k * 0.03, decay: 0.9, gain: 0.06, lowpass: 2600 });
  }),
  tornado: sfx(1.3, 1, 0.5, (v) => {
    noise(v, { filter: "bandpass", freq: 260, to: 1100, q: 2.2, attack: 0.35, decay: 0.8, gain: 0.26 });
    tone(v, { type: "sawtooth", freq: 70, to: 130, attack: 0.3, decay: 0.8, gain: 0.08, lowpass: 500 });
  }),
  abyssRift: sfx(1.3, 1, 0.4, (v) => {
    boom(v, 0.8, 1);
    tone(v, { type: "sawtooth", freq: 92, to: 34, attack: 0.04, decay: 1, gain: 0.14, lowpass: 420 });
    noise(v, { filter: "lowpass", freq: 700, to: 160, attack: 0.02, decay: 0.8, gain: 0.2 });
  }),
  bladesHome: sfx(0.5, 2, 0.15, (v) => {
    noise(v, { filter: "highpass", freq: 2600, attack: 0.12, decay: 0.16, gain: 0.16 });
    for (const [k, f] of [1318, 1760, 2349].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.05, decay: 0.2, gain: 0.05 });
  }),
  pilgrim: sfx(0.9, 1, 0.6, (v) => {
    for (const f of [659, 988, 1319])
      tone(v, { type: "sine", freq: f, attack: 0.12, decay: 0.7, gain: 0.05 });
  }),
  timeStop: sfx(0.9, 1, 0.5, (v) => {
    // Everything winds down, like a tape brought to a halt.
    tone(v, { type: "sawtooth", freq: 880, to: 55, attack: 0.01, decay: 0.6, gain: 0.1, lowpass: 1800 });
    noise(v, { filter: "highpass", freq: 5200, attack: 0.02, decay: 0.5, gain: 0.08 });
  }),
  serpent: sfx(1, 1, 0.5, (v) => {
    // A long hiss, and the rattle of its tail.
    noise(v, { filter: "highpass", freq: 3400, attack: 0.12, decay: 0.7, gain: 0.15 });
    noise(v, { filter: "bandpass", freq: 1500, to: 700, q: 3, attack: 0.05, decay: 0.5, gain: 0.14 });
    for (let k = 0; k < 6; k++)
      noise(v, { filter: "bandpass", freq: 2600, q: 6, at: 0.3 + k * 0.05, decay: 0.03, gain: 0.16 });
  }),
  bonePop: sfx(0.16, 3, 0.045, (v) => {
    tone(v, { type: "square", freq: 320, to: 110, decay: 0.07, gain: 0.07, lowpass: 1400 });
    noise(v, { filter: "bandpass", freq: 1300, to: 500, q: 1.4, decay: 0.1, gain: 0.16 });
  }),
  phoenix: sfx(1.1, 1, 0.3, (v) => {
    // A cry over the roar of the fire.
    tone(v, { type: "sawtooth", freq: 1100, to: 2100, attack: 0.04, decay: 0.3, gain: 0.06, lowpass: 3600 });
    tone(v, { type: "sawtooth", freq: 1900, to: 900, at: 0.25, decay: 0.4, gain: 0.05, lowpass: 3000 });
    boom(v, 1.2, 0.8);
  }),
  starLit: sfx(0.5, 3, 0.05, (v) => {
    tone(v, { type: "sine", freq: 1568, decay: 0.4, gain: 0.05 });
    tone(v, { type: "sine", freq: 2349, at: 0.03, decay: 0.3, gain: 0.03 });
  }),
  timeTick: sfx(0.06, 2, 0.05, (v) => {
    tone(v, { type: "square", freq: 1900, to: 1300, decay: 0.03, gain: 0.03 });
  }),
  lastStand: sfx(1.2, 1, 1, (v) => {
    for (const f of [220, 277.2, 329.6]) {
      tone(v, { type: "sawtooth", freq: f, attack: 0.02, decay: 1, gain: 0.08, lowpass: 1500 });
    }
  }),

  // Progress.
  gemPickup: sfx(0.09, 3, 0.035, (v) => tone(v, { type: "sine", freq: 1046, decay: 0.07, gain: 0.08 }), 0),
  levelUp: sfx(1, 1, 0.3, (v) => {
    arpeggio(v, "triangle", [C5, E5, G5, C6, E6], 0.06, 0.35, 0.22);
    tone(v, { type: "sine", freq: C6, at: 0.3, attack: 0.02, decay: 0.6, gain: 0.15 });
  }),
  chestDrop: sfx(0.4, 2, 0.2, (v) => {
    tone(v, { type: "sine", freq: 150, to: 70, decay: 0.15, gain: 0.3 });
    tone(v, { type: "sine", freq: 1760, at: 0.08, decay: 0.25, gain: 0.06 });
  }),
  chestOpen: sfx(0.9, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 380, to: 950, q: 4, attack: 0.05, decay: 0.25, gain: 0.4 });
    arpeggio(v, "sine", [1568, 2093, 2637, 3136], 0.07, 0.3, 0.15);
  }),
  soulDrop: sfx(0.7, 2, 0.2, (v) => {
    tone(v, { type: "triangle", freq: 392, to: 784, attack: 0.05, decay: 0.4, gain: 0.12 });
    tone(v, { type: "sine", freq: 1568, at: 0.2, decay: 0.45, gain: 0.06 });
  }),
  soulPickup: sfx(0.7, 1, 0.2, (v) => {
    arpeggio(v, "sine", [784, 1175, 1568, 2349], 0.05, 0.45, 0.1);
  }),
  relicDrop: sfx(1.1, 1, 0.4, (v) => {
    arpeggio(v, "sine", [2637, 2093, 1568, 1046], 0.06, 0.35, 0.12);
    tone(v, { type: "triangle", freq: 523.3, to: 261.6, at: 0.22, decay: 0.7, gain: 0.16 });
  }),
  promote: sfx(1.2, 1, 0.4, (v) => {
    // A short fanfare: two pickups and a held chord.
    tone(v, { type: "sawtooth", freq: 392, decay: 0.12, gain: 0.1, lowpass: 1800 });
    tone(v, { type: "sawtooth", freq: 392, at: 0.12, decay: 0.12, gain: 0.1, lowpass: 1800 });
    for (const f of [523.3, 659.3, 784])
      tone(v, { type: "sawtooth", freq: f, at: 0.24, attack: 0.02, decay: 0.8, gain: 0.07, lowpass: 2200 });
  }),
  evolve: sfx(1.8, 1, 0.5, (v) => {
    arpeggio(v, "triangle", [C5, G5, C6, E6, G5 * 2], 0.07, 0.4, 0.2);
    tone(v, { type: "sawtooth", freq: 130.8, attack: 0.05, decay: 1.6, gain: 0.12, lowpass: 900 });
    boom(v, 2, 0.6);
  }),
  victory: sfx(2.4, 1, 2, (v) => {
    arpeggio(v, "triangle", [C5, E5, G5], 0.16, 0.4, 0.26);
    tone(v, { type: "triangle", freq: C6, at: 0.48, attack: 0.02, decay: 1.6, gain: 0.26 });
    tone(v, { type: "sawtooth", freq: 261.6, at: 0.48, attack: 0.1, decay: 1.6, gain: 0.1, lowpass: 900 });
  }),

  // 天降異象: bells over a swelling drone, the change itself, and bells going down again.
  omenComing: sfx(
    2.4,
    1,
    1,
    (v) => {
      tone(v, { type: "sawtooth", freq: 110, to: 147, attack: 1.1, decay: 1, gain: 0.1, lowpass: 700 });
      for (const [k, f] of [440, 622.3, 932.3].entries()) {
        tone(v, { type: "sine", freq: f, at: k * 0.24, decay: 1.3, gain: 0.13 });
        tone(v, { type: "sine", freq: f * 2.76, at: k * 0.24, decay: 0.5, gain: 0.035 });
      }
    },
    0,
  ),
  omenBegin: sfx(1.3, 1, 1, (v) => {
    boom(v, 1.8, 0.55);
    noise(v, { filter: "bandpass", freq: 2400, to: 500, q: 1.2, attack: 0.08, decay: 0.7, gain: 0.12 });
    tone(v, { type: "triangle", freq: 220, to: 294, attack: 0.05, decay: 1, gain: 0.12 });
  }),
  omenEnd: sfx(
    1.6,
    1,
    1,
    (v) => {
      for (const [k, f] of [932.3, 698.5, 587.3, 466.2].entries())
        tone(v, { type: "sine", freq: f, at: k * 0.13, decay: 0.9, gain: 0.11 });
    },
    0,
  ),
  // 遠征: a long horn over the field, the drum of the march, and a fire that takes.
  marchHorn: sfx(
    2.6,
    1,
    1,
    (v) => {
      for (const [f, at, gain] of [
        [174.6, 0, 0.16],
        [261.6, 0.42, 0.14],
      ]) {
        tone(v, {
          type: "sawtooth",
          freq: f * 0.96,
          to: f,
          at,
          attack: 0.12,
          decay: 1.5,
          gain,
          lowpass: 900,
        });
        tone(v, { type: "triangle", freq: f * 2, at, attack: 0.16, decay: 1.2, gain: gain * 0.35 });
      }
    },
    0,
  ),
  marchDrum: sfx(1.5, 1, 1, (v) => {
    for (const [at, gain] of [
      [0, 0.34],
      [0.3, 0.2],
      [0.45, 0.2],
      [0.6, 0.34],
    ]) {
      tone(v, { type: "sine", freq: 120, to: 58, at, decay: 0.3, gain });
      noise(v, { filter: "lowpass", freq: 500, at, decay: 0.05, gain: gain * 0.5 });
    }
  }),
  marchCamp: sfx(1.9, 1, 1, (v) => {
    noise(v, { filter: "bandpass", freq: 700, to: 380, q: 0.8, attack: 0.3, decay: 1.4, gain: 0.12 });
    for (let k = 0; k < 6; k++)
      noise(v, { filter: "highpass", freq: 2600, at: 0.2 + k * 0.23, decay: 0.02, gain: 0.16 });
    tone(v, { type: "triangle", freq: 196, at: 0.3, attack: 0.2, decay: 1.2, gain: 0.07 });
  }),
  // 奇遇: two notes of a flute over an empty road, a seal under what was done, and stops later its bell.
  fateMeet: sfx(1.8, 1, 1, (v) => {
    for (const [freq, at, gain] of [
      [587.3, 0, 0.1],
      [440, 0.42, 0.12],
    ]) {
      tone(v, { type: "sine", freq: freq * 0.985, to: freq, at, attack: 0.09, decay: 0.75, gain });
      tone(v, { type: "triangle", freq: freq * 2, at, attack: 0.12, decay: 0.4, gain: gain * 0.18 });
      noise(v, { filter: "bandpass", freq: freq * 2, q: 3, at, attack: 0.06, decay: 0.4, gain: 0.025 });
    }
  }),
  fateDone: sfx(1.1, 1, 1, (v) => {
    noise(v, { filter: "lowpass", freq: 900, decay: 0.07, gain: 0.2 });
    for (const [freq, at] of [
      [392, 0.03],
      [587.3, 0.13],
      [784, 0.23],
    ])
      tone(v, { type: "triangle", freq, at, attack: 0.01, decay: 0.55, gain: 0.09 });
  }),
  fateDue: sfx(2.4, 1, 1, (v) => {
    for (const [ratio, gain] of [
      [1, 0.2],
      [2.01, 0.1],
      [2.76, 0.06],
    ])
      tone(v, { type: "sine", freq: 220 * ratio, attack: 0.005, decay: 2 / ratio, gain });
  }),
  // 鏡中擂台: the mirror rings like a bowl, a gong calls the round, and the shades have voices.
  arenaRise: sfx(1.9, 1, 0.5, (v) => {
    for (const [f, gain] of [
      [392, 0.1],
      [588, 0.07],
      [1046, 0.035],
    ])
      tone(v, { type: "sine", freq: f * 0.985, to: f, attack: 0.35, decay: 1.2, gain });
    noise(v, { filter: "bandpass", freq: 500, to: 2400, q: 1.4, attack: 0.4, decay: 0.5, gain: 0.07 });
  }),
  arenaCall: sfx(
    3,
    1,
    0.5,
    (v) => {
      noise(v, { filter: "bandpass", freq: 900, q: 0.8, decay: 0.09, gain: 0.22 });
      for (const [f, decay, gain] of [
        [98, 2.6, 0.3],
        [147.5, 2, 0.15],
        [211, 1.6, 0.12],
        [298, 1.1, 0.08],
        [441, 0.7, 0.05],
      ])
        tone(v, { type: "sine", freq: f * 1.02, to: f, attack: 0.012, decay, gain });
    },
    0,
  ),
  arenaWin: sfx(
    2.6,
    1,
    0.5,
    (v) => {
      throng(v, 230, 285, 0.3, 1.9, 0.09);
      for (const [k, f] of [C5, E5, G5, C6].entries())
        tone(v, { type: "triangle", freq: f, at: 0.05 + k * 0.1, decay: k === 3 ? 1 : 0.32, gain: 0.15 });
      crackle(v, 22, 0.3, 1.6, 0.05);
    },
    0,
  ),
  arenaCheer: sfx(1.9, 1, 0.8, (v) => {
    throng(v, 220, 270, 0.22, 1.3, 0.075);
    crackle(v, 14, 0.2, 1.1, 0.045);
  }),
  arenaGift: sfx(0.8, 2, 0.1, (v) => {
    tone(v, { type: "sine", freq: 210, to: 90, decay: 0.12, gain: 0.22 });
    arpeggio(v, "sine", [E5, C6], 0.08, 0.36, 0.1);
  }),
  arenaTake: sfx(1, 2, 0.1, (v) => arpeggio(v, "triangle", [G5, C6, E6], 0.065, 0.34, 0.14)),
  arenaBoo: sfx(2.3, 1, 1, (v) => throng(v, 150, 104, 0.35, 1.7, 0.12), 0),
  arenaHair: sfx(0.5, 1, 0.9, (v) => {
    noise(v, { filter: "bandpass", freq: 760, to: 1500, q: 1.2, attack: 0.12, decay: 0.26, gain: 0.05 });
  }),
  arenaNet: sfx(0.7, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1800, to: 420, q: 1, attack: 0.04, decay: 0.28, gain: 0.2 });
    tone(v, { type: "sine", freq: 150, to: 60, at: 0.12, decay: 0.2, gain: 0.24 });
  }),
  arenaStep: sfx(1, 2, 0.2, (v) => {
    tone(v, { type: "sine", freq: 1900, to: 520, attack: 0.03, decay: 0.5, gain: 0.1 });
    tone(v, { type: "sine", freq: 2850, to: 790, attack: 0.03, decay: 0.4, gain: 0.045 });
    noise(v, { filter: "bandpass", freq: 2600, to: 600, q: 2, attack: 0.08, decay: 0.4, gain: 0.1 });
  }),
  arenaBreak: sfx(0.9, 3, 0.06, (v) => splinters(v, 9, 0.35, 0.2)),
  // 英雄外傳: a page is turned; ten heroes, each with things of their own to hear.
  taleBegin: sfx(2, 1, 0.5, (v) => {
    for (const at of [0, 0.16])
      noise(v, {
        filter: "bandpass",
        freq: 900,
        to: 3400,
        q: 0.9,
        at,
        attack: 0.07,
        decay: 0.16,
        gain: 0.16,
      });
    for (const [k, f] of [293.7, 440, 587.3].entries()) pluck(v, f, 0.4 + k * 0.17, 0.13);
  }),
  taleMedal: sfx(
    1.3,
    2,
    0.2,
    (v) => {
      arpeggio(v, "triangle", [C5, G5, C6], 0.07, 0.5, 0.13);
      tone(v, { type: "sine", freq: 2 * C6, at: 0.21, decay: 0.8, gain: 0.05 });
    },
    0,
  ),
  taleWon: sfx(
    3.4,
    1,
    1,
    (v) => {
      tone(v, { type: "sine", freq: 98, to: 92, attack: 0.02, decay: 2.6, gain: 0.26 });
      for (const [k, f] of [293.7, 392, 440, 587.3, 440, 587.3, 784].entries())
        pluck(v, f, 0.1 + k * 0.2, 0.15);
      arpeggio(v, "triangle", [587.3, 784, 1174.7], 0.05, 1.3, 0.07);
      crackle(v, 10, 0.3, 1.6, 0.03);
    },
    0,
  ),
  taleLost: sfx(
    2.6,
    1,
    1,
    (v) => {
      for (const [k, f] of [392, 349.2, 293.7, 196].entries()) pluck(v, f, k * 0.34, 0.13);
      tone(v, { type: "sine", freq: 73, to: 55, attack: 0.1, decay: 1.9, gain: 0.2 });
    },
    0,
  ),
  cartAway: sfx(1.1, 2, 0.2, (v) => {
    noise(v, { filter: "highpass", freq: 3200, decay: 0.03, gain: 0.16 });
    for (let k = 0; k < 4; k++)
      noise(v, { filter: "lowpass", freq: 320, at: 0.1 + k * 0.12, decay: 0.08, gain: 0.2 - 0.03 * k });
    arpeggio(v, "sine", [E6, 2 * C6], 0.11, 0.4, 0.06);
  }),
  cartBitten: sfx(0.3, 3, 0.09, (v) => {
    noise(v, { filter: "bandpass", freq: 1100, to: 500, q: 2.4, decay: 0.07, gain: 0.34 });
    tone(v, { type: "triangle", freq: 210, to: 110, decay: 0.09, gain: 0.16 });
  }),
  cartLost: sfx(1.1, 2, 0.2, (v) => {
    boom(v, 1, 0.5);
    for (const [k, at] of [0, 0.07, 0.17, 0.32].entries())
      noise(v, { filter: "bandpass", freq: 1500 - 260 * k, q: 2.6, at, decay: 0.09, gain: 0.34 - 0.05 * k });
  }),
  ropeCut: sfx(0.8, 2, 0.1, (v) => {
    noise(v, { filter: "highpass", freq: 2600, decay: 0.05, gain: 0.26 });
    tone(v, { type: "sawtooth", freq: 340, to: 80, decay: 0.4, gain: 0.16, lowpass: 1500 });
    noise(v, { filter: "bandpass", freq: 1900, to: 700, q: 1.4, at: 0.03, decay: 0.24, gain: 0.13 });
  }),
  bridgeFalls: sfx(2.8, 1, 1, (v) => {
    tone(v, { type: "sawtooth", freq: 96, to: 52, attack: 0.25, decay: 0.7, gain: 0.16, lowpass: 420 });
    for (let k = 0; k < 7; k++)
      noise(v, {
        filter: "bandpass",
        freq: 1700 - k * 150,
        q: 2.4,
        at: 0.16 + k * 0.1,
        decay: 0.1,
        gain: 0.3,
      });
    boom(v, 1.6, 0.7);
    noise(v, { filter: "lowpass", freq: 1500, to: 220, at: 0.7, attack: 0.14, decay: 1.5, gain: 0.42 });
  }),
  lampFull: sfx(1.1, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 300, to: 1300, attack: 0.1, decay: 0.3, gain: 0.24 });
    for (const [k, f] of [G5, 2 * E5].entries())
      tone(v, { type: "sine", freq: f, at: 0.1 + k * 0.12, decay: 0.7, gain: 0.1 });
  }),
  lampLow: sfx(0.7, 1, 0.9, (v) => {
    for (const [k, f] of [392, 311.1].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.16, decay: 0.3, gain: 0.15 });
  }),
  lampBitten: sfx(0.3, 2, 0.16, (v) => {
    noise(v, { filter: "bandpass", freq: 3000, to: 1500, q: 2, decay: 0.1, gain: 0.15 });
    tone(v, { type: "square", freq: 620, to: 410, decay: 0.06, gain: 0.04 });
  }),
  lampOut: sfx(1.5, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 3600, to: 320, q: 0.8, attack: 0.02, decay: 0.9, gain: 0.26 });
    tone(v, { type: "sine", freq: 220, to: 70, decay: 1, gain: 0.2 });
  }),
  duelLine: sfx(0.5, 2, 0.1, (v) => {
    noise(v, { filter: "highpass", freq: 2600, to: 7000, attack: 0.05, decay: 0.16, gain: 0.1 });
    tone(v, { type: "sine", freq: 2400, to: 3500, attack: 0.04, decay: 0.26, gain: 0.05 });
  }),
  duelFlash: sfx(0.5, 3, 0.06, (v) => {
    noise(v, { filter: "bandpass", freq: 2400, to: 420, q: 1, decay: 0.16, gain: 0.34 });
    tone(v, { type: "sine", freq: 3300, to: 2500, decay: 0.3, gain: 0.045 });
  }),
  duelOpen: sfx(0.9, 1, 0.2, (v) => {
    for (const [k, f] of [2 * C6, 3 * C6].entries())
      tone(v, { type: "sine", freq: f, at: k * 0.03, decay: 0.6, gain: 0.08 });
    tone(v, { type: "triangle", freq: C6, decay: 0.3, gain: 0.08 });
  }),
  duelCut: sfx(1.5, 1, 0.2, (v) => {
    noise(v, { filter: "highpass", freq: 1600, to: 5200, decay: 0.12, gain: 0.34 });
    boom(v, 0.9, 0.55);
    for (const f of [1244, 1865, 2960]) tone(v, { type: "sine", freq: f, at: 0.03, decay: 1, gain: 0.05 });
    pluck(v, 146.8, 0.2, 0.16);
  }),
  duelWound: sfx(0.9, 1, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 900, to: 160, decay: 0.16, gain: 0.44 });
    for (const at of [0.06, 0.34]) tone(v, { type: "sine", freq: 92, to: 46, at, decay: 0.2, gain: 0.4 });
  }),
  coalPicked: sfx(0.4, 3, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 2200, q: 3, decay: 0.04, gain: 0.2 });
    tone(v, { type: "triangle", freq: 330, decay: 0.16, gain: 0.13 });
    noise(v, { filter: "highpass", freq: 5200, at: 0.03, attack: 0.03, decay: 0.2, gain: 0.04 });
  }),
  coalThrown: sfx(0.7, 3, 0.07, (v) => {
    noise(v, { filter: "lowpass", freq: 260, to: 1500, at: 0.12, attack: 0.08, decay: 0.28, gain: 0.3 });
    crackle(v, 7, 0.14, 0.4, 0.12);
  }),
  // The hammer on the anvil: partials no string has, and the hall that answers.
  forgeBlow: sfx(
    2.2,
    1,
    0.4,
    (v) => {
      boom(v, 1.5, 0.8);
      for (const [k, f] of [523, 837, 1381, 2094, 3190].entries())
        tone(v, {
          type: k === 0 ? "triangle" : "sine",
          freq: f,
          decay: 1.7 - 0.26 * k,
          gain: 0.15 - 0.022 * k,
        });
      noise(v, { filter: "highpass", freq: 4200, decay: 0.06, gain: 0.26 });
      crackle(v, 16, 0.06, 0.9, 0.1);
    },
    0.02,
  ),
  forgeDoused: sfx(0.8, 2, 0.16, (v) =>
    noise(v, { filter: "highpass", freq: 3000, to: 1400, attack: 0.02, decay: 0.5, gain: 0.15 }),
  ),
  forgeCold: sfx(2.2, 1, 0.5, (v) => {
    noise(v, { filter: "bandpass", freq: 3800, to: 400, q: 0.6, attack: 0.04, decay: 1.5, gain: 0.34 });
    tone(v, { type: "triangle", freq: 196, to: 82, decay: 1.2, gain: 0.2 });
  }),
  fireJoined: sfx(1.9, 1, 0.3, (v) => {
    noise(v, { filter: "lowpass", freq: 240, to: 1700, attack: 0.16, decay: 0.5, gain: 0.34 });
    crackle(v, 14, 0.2, 1, 0.1);
    throng(v, 150, 196, 0.12, 0.5, 0.09);
    for (const [k, f] of [293.7, 440].entries()) pluck(v, f, 0.3 + 0.16 * k, 0.12);
  }),
  graveOpens: sfx(1.4, 3, 0.12, (v) => {
    noise(v, { filter: "lowpass", freq: 420, to: 180, attack: 0.1, decay: 0.34, gain: 0.34 });
    for (const [k, f] of [233, 277.2, 349.2].entries())
      tone(v, {
        type: "sine",
        freq: f,
        to: f * 1.5,
        at: 0.08 + 0.04 * k,
        attack: 0.25,
        decay: 0.7,
        gain: 0.07,
      });
  }),
  gateStruck: sfx(0.5, 2, 0.17, (v) => {
    tone(v, { type: "sine", freq: 116, to: 58, decay: 0.2, gain: 0.34 });
    noise(v, { filter: "bandpass", freq: 620, q: 1.6, decay: 0.08, gain: 0.2 });
  }),
  gateFalls: sfx(2.6, 1, 1, (v) => {
    boom(v, 2.2, 0.9);
    for (let k = 0; k < 6; k++)
      noise(v, { filter: "bandpass", freq: 1500 - 170 * k, q: 2, at: 0.1 * k, decay: 0.13, gain: 0.32 });
    throng(v, 116, 78, 0.5, 1.4, 0.08);
  }),
  wagerWon: sfx(
    1,
    1,
    0.3,
    (v) => {
      for (let k = 0; k < 5; k++)
        tone(v, { type: "sine", freq: 2600 + Math.random() * 1700, at: k * 0.05, decay: 0.12, gain: 0.06 });
      arpeggio(v, "triangle", [392, 493.9, 587.3], 0.08, 0.4, 0.13);
    },
    0.02,
  ),
  wagerLoss: sfx(0.5, 2, 0.14, (v) => {
    for (let k = 0; k < 4; k++)
      tone(v, { type: "sine", freq: 3100 - k * 420, at: k * 0.045, decay: 0.1, gain: 0.06 });
    tone(v, { type: "triangle", freq: 260, to: 150, decay: 0.16, gain: 0.12 });
  }),
  wagerPlates: sfx(1.1, 1, 0.5, (v) => {
    for (let k = 0; k < 8; k++)
      noise(v, {
        filter: "bandpass",
        freq: 1300 + Math.random() * 900,
        q: 4,
        at: k * 0.05 + Math.random() * 0.02,
        decay: 0.03,
        gain: 0.26,
      });
    tone(v, { type: "sine", freq: G5, at: 0.44, decay: 0.5, gain: 0.12 });
  }),
  wagerTaken: sfx(
    1.9,
    1,
    0.5,
    (v) => {
      for (let k = 0; k < 16; k++)
        tone(v, {
          type: "sine",
          freq: 2300 + Math.random() * 2400,
          at: 0.05 * k + Math.random() * 0.03,
          decay: 0.16,
          gain: 0.05,
        });
      arpeggio(v, "triangle", [392, 493.9, 587.3, 784], 0.09, 0.7, 0.13);
    },
    0.02,
  ),
  sparkStamped: sfx(0.24, 1, 0.24, (v) =>
    noise(v, { filter: "bandpass", freq: 900, to: 500, q: 1.2, decay: 0.1, gain: 0.16 }),
  ),
  sparkOut: sfx(1.1, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 4200, to: 1100, decay: 0.55, gain: 0.2 });
    tone(v, { type: "triangle", freq: 330, to: 147, decay: 0.6, gain: 0.16 });
  }),
  sparkLit: sfx(0.9, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 2400, to: 6000, attack: 0.09, decay: 0.4, gain: 0.22 });
    crackle(v, 9, 0.1, 0.5, 0.14);
    tone(v, { type: "triangle", freq: 294, to: 587, attack: 0.05, decay: 0.3, gain: 0.1 });
  }),
  trailKeg: sfx(0.9, 3, 0.08, (v) => {
    boom(v, 1.4, 0.95);
    crackle(v, 8, 0.1, 0.5, 0.12);
  }),
  fuseEnd: sfx(3.2, 1, 1, (v) => {
    boom(v, 3, 1.1);
    for (const at of [0.18, 0.4, 0.66])
      noise(v, { filter: "lowpass", freq: 900, to: 120, at, decay: 0.5, gain: 0.34 });
    crackle(v, 26, 0.3, 2, 0.12);
  }),
  petalStep: sfx(
    1,
    4,
    0.05,
    (v) => {
      pluck(v, 392, 0, 0.17);
      noise(v, { filter: "highpass", freq: 3600, attack: 0.02, decay: 0.09, gain: 0.05 });
    },
    0,
  ),
  petalMissed: sfx(
    0.5,
    1,
    0.1,
    (v) => {
      tone(v, { type: "triangle", freq: 147, to: 131, decay: 0.24, gain: 0.14, lowpass: 700 });
      noise(v, { filter: "lowpass", freq: 700, decay: 0.08, gain: 0.12 });
    },
    0,
  ),
  petalRing: sfx(
    1.2,
    1,
    0.3,
    (v) => {
      noise(v, { filter: "bandpass", freq: 500, to: 2600, q: 1, attack: 0.05, decay: 0.3, gain: 0.26 });
      arpeggio(v, "triangle", [784, 1174.7, 1568], 0.05, 0.6, 0.08);
    },
    0,
  ),
  // Five stones, five notes (feel/taleResponses tunes this one to them).
  stoneTone: sfx(
    1.9,
    4,
    0.08,
    (v) => {
      tone(v, { type: "sine", freq: 392, attack: 0.01, decay: 1.5, gain: 0.2 });
      tone(v, { type: "triangle", freq: 784, attack: 0.01, decay: 0.9, gain: 0.07 });
      tone(v, { type: "sine", freq: 1183, decay: 0.3, gain: 0.05 });
    },
    0,
  ),
  stoneWrong: sfx(
    0.9,
    1,
    0.3,
    (v) => {
      for (const f of [155.6, 164.8])
        tone(v, { type: "sawtooth", freq: f, to: f * 0.84, decay: 0.55, gain: 0.1, lowpass: 900 });
      noise(v, { filter: "lowpass", freq: 500, decay: 0.14, gain: 0.2 });
    },
    0,
  ),
  tuneDone: sfx(
    2.6,
    1,
    0.5,
    (v) => {
      for (const [k, f] of [392, 440, 493.9, 587.3, 659.3, 784].entries()) pluck(v, f, k * 0.09, 0.13);
      for (const f of [392, 587.3, 784])
        tone(v, { type: "sine", freq: f, at: 0.6, attack: 0.08, decay: 1.5, gain: 0.07 });
    },
    0,
  ),
  // 換你當魔王: the ground breathes in and bursts; a watchman's clapper and gong tell the hours of the night.
  thronePool: sfx(0.9, 3, 0.07, (v) => {
    tone(v, { type: "sine", freq: 62, to: 128, attack: 0.25, decay: 0.5, gain: 0.24 });
    noise(v, { filter: "bandpass", freq: 220, to: 620, q: 1.4, attack: 0.3, decay: 0.4, gain: 0.13 });
    tone(v, { type: "triangle", freq: 330, to: 247, decay: 0.16, gain: 0.07 });
  }),
  throneLeap: sfx(0.7, 4, 0.06, (v) => {
    noise(v, { filter: "lowpass", freq: 1100, to: 120, decay: 0.22, gain: 0.34 });
    tone(v, { type: "sine", freq: 150, to: 48, decay: 0.24, gain: 0.32 });
    noise(v, {
      filter: "bandpass",
      freq: 700,
      to: 1700,
      q: 1.1,
      at: 0.05,
      attack: 0.05,
      decay: 0.2,
      gain: 0.1,
    });
  }),
  throneWatch: sfx(
    2.9,
    1,
    1,
    (v) => {
      for (const at of [0, 0.2])
        noise(v, { filter: "bandpass", freq: 1650, q: 6, at, decay: 0.06, gain: 0.42 });
      for (const [f, decay, gain] of [
        [123.5, 2.1, 0.22],
        [186, 1.5, 0.11],
        [262, 1.1, 0.07],
        [371, 0.7, 0.04],
      ])
        tone(v, { type: "sine", freq: f * 1.02, to: f, at: 0.5, attack: 0.012, decay, gain });
    },
    0,
  ),
  throneEdict: sfx(
    1.8,
    1,
    0.5,
    (v) => {
      // A seal comes down on the paper, and it takes hold.
      noise(v, { filter: "lowpass", freq: 600, decay: 0.07, gain: 0.4 });
      tone(v, { type: "sine", freq: 130, to: 62, decay: 0.24, gain: 0.32 });
      for (const [k, f] of [146.8, 174.6, 220].entries())
        tone(v, {
          type: "sawtooth",
          freq: f,
          at: 0.1 + k * 0.03,
          attack: 0.12,
          decay: 1.2,
          gain: 0.055,
          lowpass: 900,
        });
    },
    0,
  ),
  throneDig: sfx(0.5, 2, 0.08, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 320, q: 0.9, decay: 0.12, gain: 0.26 });
    noise(v, { filter: "bandpass", freq: 1200, to: 420, q: 0.9, at: 0.14, decay: 0.14, gain: 0.2 });
    tone(v, { type: "square", freq: 1380, at: 0.27, decay: 0.025, gain: 0.07, lowpass: 3200 });
  }),
  throneSnare: sfx(0.9, 2, 0.1, (v) => {
    tone(v, { type: "square", freq: 1900, to: 720, decay: 0.05, gain: 0.16, lowpass: 5200 });
    noise(v, { filter: "bandpass", freq: 3100, q: 3, decay: 0.05, gain: 0.32 });
    tone(v, { type: "triangle", freq: 990, at: 0.02, decay: 0.45, gain: 0.07 });
    boom(v, 0.5, 0.36);
  }),
  throneBait: sfx(0.9, 2, 0.1, (v) => {
    arpeggio(v, "sine", [E5, G5, E6], 0.07, 0.4, 0.09);
    tone(v, { type: "sine", freq: 170, to: 80, decay: 0.12, gain: 0.2 });
  }),
  throneBite: sfx(0.9, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 480, q: 1.6, decay: 0.1, gain: 0.36 });
    tone(v, { type: "sawtooth", freq: 170, to: 66, at: 0.03, decay: 0.42, gain: 0.2, lowpass: 900 });
    boom(v, 0.6, 0.4);
  }),
  throneDrum: sfx(1.7, 1, 0.5, (v) => {
    for (const [at, gain] of [
      [0, 0.38],
      [0.17, 0.26],
      [0.34, 0.38],
      [0.51, 0.26],
      [0.68, 0.46],
    ]) {
      tone(v, { type: "sine", freq: 108, to: 46, at, decay: 0.34, gain });
      noise(v, { filter: "lowpass", freq: 420, at, decay: 0.06, gain: gain * 0.6 });
    }
    throng(v, 96, 122, 0.5, 0.8, 0.05);
  }),
  throneSeal: sfx(1.5, 1, 0.3, (v) => {
    tone(v, { type: "sine", freq: 880, to: 196, attack: 0.02, decay: 0.5, gain: 0.14 });
    tone(v, { type: "sine", freq: 1320, to: 294, attack: 0.02, decay: 0.42, gain: 0.07 });
    noise(v, { filter: "bandpass", freq: 2400, to: 260, q: 1.4, attack: 0.05, decay: 0.4, gain: 0.14 });
    tone(v, { type: "triangle", freq: 98, at: 0.4, decay: 0.9, gain: 0.24 });
  }),
  throneUnseal: sfx(0.9, 1, 0.3, (v) => {
    splinters(v, 6, 0.24, 0.13);
    tone(v, { type: "triangle", freq: 294, to: 588, attack: 0.02, decay: 0.32, gain: 0.1 });
  }),
  throneArt: sfx(1.3, 2, 0.2, (v) => {
    tone(v, { type: "sawtooth", freq: 82, to: 164, attack: 0.22, decay: 0.6, gain: 0.13, lowpass: 720 });
    noise(v, { filter: "bandpass", freq: 340, to: 1300, q: 1.2, attack: 0.26, decay: 0.4, gain: 0.16 });
    tone(v, { type: "sine", freq: 493.9, to: 466.2, at: 0.1, attack: 0.1, decay: 0.7, gain: 0.05 });
  }),
  throneRise: sfx(0.5, 4, 0.05, (v) => {
    noise(v, { filter: "lowpass", freq: 760, to: 200, attack: 0.02, decay: 0.2, gain: 0.2 });
    tone(v, { type: "sawtooth", freq: 92, to: 130, attack: 0.05, decay: 0.22, gain: 0.06, lowpass: 520 });
  }),
  throneBurst: sfx(0.6, 4, 0.05, (v) => {
    tone(v, { type: "sine", freq: 330, to: 88, decay: 0.16, gain: 0.2 });
    noise(v, { filter: "bandpass", freq: 1200, to: 300, q: 1, decay: 0.2, gain: 0.2 });
  }),
  throneMaster: sfx(
    3,
    1,
    1,
    (v) => {
      boom(v, 1.7, 0.85);
      throng(v, 74, 58, 0.5, 1.9, 0.13);
      for (const [f, decay, gain] of [
        [73.4, 2.5, 0.22],
        [110, 2, 0.12],
        [155.6, 1.5, 0.07],
      ])
        tone(v, { type: "sine", freq: f, at: 0.1, attack: 0.05, decay, gain });
    },
    0,
  ),
  throneLeaves: sfx(1.5, 1, 0.5, (v) => {
    noise(v, { filter: "bandpass", freq: 1400, to: 160, q: 1.2, attack: 0.1, decay: 0.9, gain: 0.18 });
    tone(v, { type: "sine", freq: 220, to: 55, attack: 0.05, decay: 1, gain: 0.18 });
  }),
  throneBlood: sfx(0.7, 1, 0.25, (v) => {
    tone(v, { type: "sine", freq: 294, to: 440, attack: 0.02, decay: 0.18, gain: 0.11 });
    tone(v, { type: "sine", freq: 440, to: 587, at: 0.09, attack: 0.02, decay: 0.28, gain: 0.09 });
  }),
  throneWon: sfx(
    3.8,
    1,
    1,
    (v) => {
      boom(v, 1.5, 0.7);
      throng(v, 98, 82, 0.6, 2.4, 0.13);
      // Down into the dark, and there it stays.
      for (const [k, f] of [293.7, 233.1, 220, 146.8].entries())
        tone(v, {
          type: "sawtooth",
          freq: f,
          at: 0.18 + k * 0.24,
          attack: 0.03,
          decay: k === 3 ? 2 : 0.5,
          gain: 0.09,
          lowpass: 1300,
        });
      for (const f of [73.4, 110])
        tone(v, { type: "sine", freq: f, at: 0.9, attack: 0.06, decay: 2.2, gain: 0.2 });
    },
    0,
  ),
  throneDawn: sfx(
    3.4,
    1,
    1,
    (v) => {
      // A cock far off, and the light.
      for (const [at, f, to] of [
        [0, 660, 880],
        [0.2, 700, 940],
        [0.4, 880, 640],
      ])
        tone(v, {
          type: "triangle",
          freq: f,
          to,
          at,
          attack: 0.03,
          decay: at === 0.4 ? 0.6 : 0.12,
          gain: 0.07,
        });
      for (const [k, f] of [C5, E5, G5, C6].entries())
        tone(v, { type: "sine", freq: f, at: 0.9 + k * 0.13, attack: 0.04, decay: 1.3, gain: 0.1 });
    },
    0,
  ),
  // 三十六計: two strokes of the clapper and a low string; seen through, the strings run up; fallen for, a gong.
  ployComing: sfx(
    1.8,
    1,
    1,
    (v) => {
      for (const at of [0, 0.16])
        noise(v, { filter: "bandpass", freq: 1900, q: 5, at, decay: 0.06, gain: 0.4 });
      pluck(v, 146.8, 0.36, 0.22);
      pluck(v, 220, 0.5, 0.14);
    },
    0,
  ),
  ploySeen: sfx(1.3, 1, 1, (v) => {
    for (const [k, f] of [392, 440, 523.3, 659.3, 784].entries()) pluck(v, f, k * 0.07, 0.16);
    tone(v, { type: "sine", freq: 1568, at: 0.36, decay: 0.7, gain: 0.08 });
  }),
  ployFell: sfx(1.8, 1, 1, (v) => {
    for (const [f, g] of [
      [98, 0.26],
      [147.6, 0.12],
      [231, 0.07],
    ])
      tone(v, { type: "sine", freq: f, to: f * 0.94, decay: 1.6, gain: g });
    noise(v, { filter: "lowpass", freq: 1400, to: 300, decay: 0.5, gain: 0.14 });
  }),
  ployDrums: sfx(1.8, 1, 1, (v) => {
    for (const at of [0, 0.38, 0.76, 0.95, 1.14])
      tone(v, { type: "sine", freq: 105, to: 52, at, decay: 0.26, gain: 0.3 });
  }),
  // Something goes through the grass; a crack runs on; two swords meet a little way off.
  ployGrass: sfx(0.24, 2, 0.16, (v) => {
    noise(v, { filter: "bandpass", freq: 3400, to: 2200, q: 1.2, attack: 0.05, decay: 0.13, gain: 0.07 });
  }),
  ployCrack: sfx(0.3, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 420, to: 160, attack: 0.01, decay: 0.2, gain: 0.26 });
    noise(v, { filter: "bandpass", freq: 1500, q: 4, decay: 0.03, gain: 0.1 });
  }),
  ployClash: sfx(0.3, 2, 0.12, (v) => {
    tone(v, { type: "triangle", freq: 1480, decay: 0.16, gain: 0.05 });
    tone(v, { type: "sine", freq: 2350, decay: 0.1, gain: 0.035 });
    noise(v, { filter: "highpass", freq: 3600, decay: 0.03, gain: 0.05 });
  }),
  ployBirds: sfx(1.1, 1, 0.5, (v) => {
    for (let k = 0; k < 7; k++)
      noise(v, { filter: "bandpass", freq: 1500 - k * 90, q: 1.4, at: k * 0.075, decay: 0.06, gain: 0.2 });
    for (const at of [0.12, 0.3, 0.52])
      tone(v, { type: "triangle", freq: 2300, to: 1500, at, decay: 0.1, gain: 0.06 });
  }),
  ployRide: sfx(1.2, 2, 0.4, (v) => {
    for (let k = 0; k < 9; k++) {
      const at = Math.floor(k / 3) * 0.32 + (k % 3) * 0.085;
      tone(v, { type: "sine", freq: 130, to: 60, at, decay: 0.09, gain: 0.2 });
    }
  }),
  ployBite: sfx(0.4, 1, 0.2, (v) => {
    for (const at of [0, 0.11])
      noise(v, { filter: "bandpass", freq: 900, q: 3, at, decay: 0.07, gain: 0.45 });
    tone(v, { type: "square", freq: 160, to: 90, at: 0.02, decay: 0.2, gain: 0.08, lowpass: 900 });
  }),
  ployShields: sfx(1, 1, 0.5, (v) => {
    for (let k = 0; k < 4; k++) {
      noise(v, { filter: "bandpass", freq: 2100, q: 3, at: k * 0.13, decay: 0.12, gain: 0.16 });
      tone(v, { type: "triangle", freq: 310 - k * 14, at: k * 0.13, decay: 0.2, gain: 0.08 });
    }
    boom(v, 0.9, 0.3);
  }),
  // The five notes, as an old man would play them who has all the time in the world.
  ployLute: sfx(
    3.4,
    1,
    2,
    (v) => {
      for (const [at, f] of [
        [0, 196],
        [0.42, 293.7],
        [0.84, 329.6],
        [1.05, 392],
        [1.5, 329.6],
        [2.1, 220],
      ])
        pluck(v, f, at, 0.2);
    },
    0,
  ),
  ployChain: sfx(0.9, 1, 0.5, (v) => {
    for (let k = 0; k < 8; k++)
      tone(v, {
        type: "square",
        freq: 900 + ((k * 370) % 800),
        at: k * 0.055,
        decay: 0.07,
        gain: 0.05,
        lowpass: 3800,
      });
    boom(v, 0.7, 0.25);
  }),
  // 錦囊: silk, and a small bell on the string; opened, the bell again and what it says.
  bagWon: sfx(1, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 4200, attack: 0.05, decay: 0.2, gain: 0.08 });
    for (const [k, f] of [1318.5, 1975.5].entries())
      tone(v, { type: "sine", freq: f, at: 0.12 + k * 0.1, decay: 0.6, gain: 0.12 });
  }),
  bagOpen: sfx(1.5, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 3600, attack: 0.03, decay: 0.25, gain: 0.12 });
    for (const [k, f] of [523.3, 784, 1046.5, 1568].entries()) pluck(v, f, 0.05 + k * 0.06, 0.18);
    boom(v, 0.9, 0.22);
  }),
  /** 沙盤推演: a figure is set down in the sand, three become one, coins, other faces, a bigger tent, a plan. */
  sandSet: sfx(0.2, 3, 0.04, (v) => {
    tone(v, { type: "triangle", freq: 620, to: 430, decay: 0.05, gain: 0.16 });
    noise(v, { filter: "bandpass", freq: 2600, to: 1500, q: 0.9, at: 0.01, decay: 0.12, gain: 0.12 });
  }),
  sandMerge: sfx(1, 2, 0.1, (v) => {
    for (const [k, f] of [392, 523.3, 659.3, 784, 1046.5].entries()) pluck(v, f, k * 0.055, 0.2);
    noise(v, { filter: "highpass", freq: 6000, at: 0.24, decay: 0.35, gain: 0.07 });
  }),
  sandCoins: sfx(0.4, 2, 0.06, (v) => {
    for (const [k, f] of [1760, 2217, 1976].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.055, decay: 0.1, gain: 0.07 });
  }),
  sandShuffle: sfx(0.35, 2, 0.08, (v) => {
    for (let k = 0; k < 5; k++)
      noise(v, { filter: "bandpass", freq: 2100 + k * 260, q: 2.4, at: k * 0.045, decay: 0.035, gain: 0.13 });
  }),
  sandGrow: sfx(0.9, 1, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 900, to: 300, attack: 0.02, decay: 0.28, gain: 0.16 });
    for (const [k, f] of [293.7, 440, 587.3].entries()) pluck(v, f, 0.1 + k * 0.08, 0.2);
  }),
  sandTactic: sfx(1.1, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 3400, attack: 0.04, decay: 0.24, gain: 0.1 });
    for (const [k, f] of [440, 523.3, 659.3, 880].entries()) pluck(v, f, 0.08 + k * 0.09, 0.19);
  }),
  // The great drum, twice; the horn that sends everybody forward; the gong; and all of it swept away.
  sandDrum: sfx(1.5, 1, 0.4, (v) => {
    for (const [at, gain] of [
      [0, 0.42],
      [0.34, 0.5],
    ]) {
      tone(v, { type: "sine", freq: 118, to: 44, at, decay: 0.5, gain });
      noise(v, { filter: "lowpass", freq: 520, to: 140, at, decay: 0.12, gain: 0.24 });
    }
  }),
  sandCharge: sfx(1.3, 1, 0.6, (v) => {
    for (const [at, f] of [
      [0, 220],
      [0.16, 293.7],
      [0.32, 440],
    ])
      tone(v, {
        type: "sawtooth",
        freq: f,
        at,
        attack: 0.03,
        decay: at > 0.3 ? 0.7 : 0.18,
        gain: 0.09,
        lowpass: 1300,
      });
  }),
  sandBroken: sfx(2.6, 1, 0.5, (v) => {
    tone(v, { type: "sine", freq: 196, to: 185, decay: 2, gain: 0.26 });
    tone(v, { type: "sine", freq: 311, to: 300, decay: 1.5, gain: 0.12 });
    noise(v, { filter: "bandpass", freq: 2400, q: 0.7, decay: 0.5, gain: 0.08 });
    for (const [k, f] of [587.3, 740, 880, 1174.7].entries()) pluck(v, f, 0.3 + k * 0.1, 0.18);
  }),
  sandLost: sfx(1.8, 1, 0.5, (v) => {
    noise(v, { filter: "lowpass", freq: 1400, to: 200, attack: 0.05, decay: 0.9, gain: 0.26 });
    for (const [k, f] of [220, 196, 146.8].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.22, decay: 0.5, gain: 0.14, lowpass: 900 });
  }),
  // 夜襲營地: the watch is called out on a wooden board and a gong; feet behind the wall; over it they come.
  raidWatch: sfx(2.2, 1, 0.5, (v) => {
    for (const at of [0, 0.2, 0.4]) {
      tone(v, { type: "square", freq: 880, to: 760, at, decay: 0.06, gain: 0.09, lowpass: 2400 });
      noise(v, { filter: "bandpass", freq: 1700, q: 3, at, decay: 0.05, gain: 0.16 });
    }
    tone(v, { type: "sine", freq: 174.6, to: 168, at: 0.62, decay: 1.4, gain: 0.26 });
    tone(v, { type: "sine", freq: 277.2, to: 270, at: 0.62, decay: 1, gain: 0.1 });
  }),
  raidSign: sfx(0.9, 1, 0.5, (v) => {
    for (const [k, at] of [0, 0.15, 0.3, 0.45].entries()) {
      tone(v, { type: "sine", freq: 92, to: 58, at, decay: 0.16, gain: 0.16 + k * 0.05 });
      noise(v, { filter: "lowpass", freq: 300, at, decay: 0.07, gain: 0.1 });
    }
  }),
  raidBand: sfx(0.7, 2, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 620, to: 260, q: 0.8, attack: 0.04, decay: 0.4, gain: 0.2 });
    for (const [k, f] of [196, 174.6, 207.7].entries())
      tone(v, { type: "sawtooth", freq: f, to: f * 0.8, at: k * 0.05, decay: 0.3, gain: 0.05, lowpass: 900 });
  }),
  // Somebody of the camp does their part; it strikes.
  raidHelp: sfx(0.6, 2, 0.08, (v) => {
    for (const [k, f] of [440, 659.3].entries()) pluck(v, f, k * 0.07, 0.15);
  }),
  raidStrike: sfx(0.4, 3, 0.07, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 300, q: 0.9, decay: 0.2, gain: 0.2 });
    tone(v, { type: "triangle", freq: 190, to: 90, decay: 0.2, gain: 0.18 });
  }),
  // A place comes down, wood and canvas and fire; and it is put up again, with three blows of a hammer.
  raidFalls: sfx(1.6, 2, 0.3, (v) => {
    boom(v, 0.8, 0.34);
    for (const [k, f] of [1400, 900, 1150, 700].entries())
      noise(v, { filter: "bandpass", freq: f, q: 2.4, at: 0.04 + k * 0.09, decay: 0.07, gain: 0.22 });
    noise(v, { filter: "lowpass", freq: 1600, to: 300, at: 0.2, attack: 0.15, decay: 0.9, gain: 0.16 });
  }),
  raidRises: sfx(1.1, 1, 0.3, (v) => {
    for (const at of [0, 0.16, 0.32]) {
      tone(v, { type: "triangle", freq: 1244.5, at, decay: 0.12, gain: 0.1 });
      noise(v, { filter: "bandpass", freq: 2600, q: 2, at, decay: 0.04, gain: 0.16 });
    }
    for (const [k, f] of [392, 587.3].entries()) pluck(v, f, 0.46 + k * 0.08, 0.17);
  }),
  raidDown: sfx(0.7, 2, 0.15, (v) => {
    for (const [k, f] of [330, 247].entries())
      tone(v, {
        type: "triangle",
        freq: f,
        to: f * 0.9,
        at: k * 0.12,
        decay: 0.3,
        gain: 0.14,
        lowpass: 1200,
      });
    noise(v, { filter: "lowpass", freq: 500, at: 0.16, decay: 0.16, gain: 0.18 });
  }),
  raidUp: sfx(0.6, 2, 0.15, (v) => {
    for (const [k, f] of [330, 440, 587.3].entries()) pluck(v, f, k * 0.06, 0.13);
  }),
  // The fire takes the hero in: it roars up, and one's heart beats again.
  raidCarried: sfx(1.8, 1, 0.6, (v) => {
    noise(v, { filter: "bandpass", freq: 300, to: 1500, q: 0.7, attack: 0.3, decay: 0.7, gain: 0.3 });
    for (const at of [0.35, 0.53]) tone(v, { type: "sine", freq: 84, to: 50, at, decay: 0.2, gain: 0.34 });
    for (const [k, f] of [293.7, 440, 587.3].entries()) pluck(v, f, 0.7 + k * 0.1, 0.16);
  }),
  raidOut: sfx(2.6, 1, 0.6, (v) => {
    noise(v, { filter: "highpass", freq: 3600, to: 1400, attack: 0.03, decay: 1.3, gain: 0.2 });
    noise(v, { filter: "lowpass", freq: 900, to: 160, attack: 0.05, decay: 1.5, gain: 0.24 });
    for (const [k, f] of [196, 174.6, 130.8].entries())
      tone(v, { type: "triangle", freq: f, at: 0.3 + k * 0.34, decay: 0.8, gain: 0.15, lowpass: 800 });
  }),
  omenThud: sfx(0.25, 3, 0.1, (v) => boom(v, 0.7, 0.32)),
  // The reflection raises a weapon: a rim of glass, stroked.
  omenGlass: sfx(0.5, 1, 0.2, (v) => {
    tone(v, { type: "sine", freq: 1864.7, attack: 0.05, decay: 0.35, gain: 0.07 });
    tone(v, { type: "sine", freq: 2793.8, at: 0.05, attack: 0.05, decay: 0.3, gain: 0.04 });
  }),
  // It breaks: the crack, and the pieces coming down.
  omenShatter: sfx(1.3, 1, 0.5, (v) => {
    boom(v, 1.1, 0.4);
    noise(v, { filter: "highpass", freq: 3200, decay: 0.4, gain: 0.2 });
    for (const [k, f] of [3136, 4186, 2637, 3520, 2093, 2794].entries())
      tone(v, { type: "triangle", freq: f, at: 0.03 + k * 0.07, decay: 0.3, gain: 0.05 });
  }),
  // One of the lich king's dead has had its time: a rattle of bones, thrown apart.
  boneBurst: sfx(
    0.35,
    3,
    0.08,
    (v) => {
      noise(v, { filter: "lowpass", freq: 900, to: 260, decay: 0.16, gain: 0.22 });
      for (const [at, freq] of [
        [0, 1250],
        [0.035, 1620],
        [0.08, 1060],
      ] as const)
        noise(v, { at, filter: "bandpass", freq, q: 7, decay: 0.045, gain: 0.2 });
    },
    0.12,
  ),
  // Somebody stands up again: a breath drawn backward.
  omenRise: sfx(0.4, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 500, to: 1500, q: 1.6, attack: 0.24, decay: 0.06, gain: 0.07 });
  }),

  // 木頭人: a beat of the count, wood on wood; and the eye opening, a great bowl struck.
  omenCount: sfx(0.3, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1100, to: 800, q: 5, decay: 0.05, gain: 0.3 });
    tone(v, { type: "triangle", freq: 392, to: 370, decay: 0.16, gain: 0.2 });
  }),
  omenLook: sfx(1.5, 1, 0.5, (v) => {
    boom(v, 1.1, 0.35);
    for (const [k, f] of [196, 293.7, 554.4, 831.6].entries())
      tone(v, { type: "sine", freq: f, attack: 0.01, decay: 1.3 - k * 0.22, gain: 0.13 - k * 0.024 });
  }),
  // 岩漿地板: an island goes under.
  omenSink: sfx(0.5, 2, 0.15, (v) => {
    noise(v, { filter: "lowpass", freq: 900, to: 120, attack: 0.04, decay: 0.4, gain: 0.16 });
    tone(v, { type: "sine", freq: 150, to: 60, decay: 0.35, gain: 0.12 });
  }),
  // 蹴鞠: a boot on tight leather, and the ball against whatever is in its way.
  omenKick: sfx(0.35, 2, 0.08, (v) => {
    tone(v, { type: "sine", freq: 210, to: 70, decay: 0.2, gain: 0.34 });
    noise(v, { filter: "bandpass", freq: 1800, to: 600, q: 1.4, decay: 0.05, gain: 0.22 });
  }),
  omenBounce: sfx(0.16, 3, 0.05, (v) => {
    tone(v, { type: "sine", freq: 260, to: 120, decay: 0.1, gain: 0.2 });
    noise(v, { filter: "bandpass", freq: 1200, q: 1.6, decay: 0.03, gain: 0.1 });
  }),
  // A tile of bone claps down on the next.
  omenTile: sfx(0.22, 6, 0.04, (v) => {
    noise(v, { filter: "bandpass", freq: 1900, q: 6, decay: 0.028, gain: 0.3 });
    tone(v, { type: "triangle", freq: 523.3, decay: 0.12, gain: 0.15 });
    tone(v, { type: "sine", freq: 1310, decay: 0.05, gain: 0.07 });
  }),
  // The great taiji's other half: a soft gong.
  omenHalf: sfx(1.1, 2, 0.25, (v) => {
    for (const [k, f] of [196, 392.6, 541, 789].entries())
      tone(v, { type: "sine", freq: f, attack: 0.012, decay: 0.95 - k * 0.2, gain: 0.13 - k * 0.028 });
  }),
  omenTorn: sfx(0.22, 3, 0.06, (v) => {
    noise(v, { filter: "bandpass", freq: 2600, to: 900, q: 2.4, attack: 0.01, decay: 0.12, gain: 0.2 });
  }),
  // A bubble closes, and one bursts.
  omenBubble: sfx(0.2, 3, 0.08, (v) => {
    tone(v, { type: "sine", freq: 340, to: 760, attack: 0.01, decay: 0.13, gain: 0.13 });
  }),
  omenPop: sfx(0.18, 4, 0.05, (v) => {
    tone(v, { type: "sine", freq: 980, to: 320, decay: 0.07, gain: 0.24 });
    noise(v, { filter: "highpass", freq: 3200, decay: 0.03, gain: 0.14 });
  }),

  // 異界裂縫: the air is torn like cloth; and what one hears on the way through.
  riftTear: sfx(1.6, 1, 1, (v) => {
    noise(v, { filter: "bandpass", freq: 700, to: 3200, q: 2.2, attack: 0.3, decay: 0.45, gain: 0.16 });
    tone(v, { type: "sawtooth", freq: 82.4, to: 123.5, attack: 0.4, decay: 1, gain: 0.1, lowpass: 600 });
    for (const [k, f] of [523.3, 740, 1108.7].entries())
      tone(v, { type: "sine", freq: f, at: 0.35 + k * 0.12, decay: 0.8, gain: 0.08 });
  }),
  riftThrough: sfx(1.1, 1, 0.5, (v) => {
    boom(v, 1, 0.4);
    noise(v, { filter: "bandpass", freq: 3000, to: 300, q: 1.4, attack: 0.05, decay: 0.75, gain: 0.16 });
    tone(v, { type: "sine", freq: 880, to: 220, attack: 0.03, decay: 0.7, gain: 0.1 });
  }),

  // The pieces are set down together, wood on stone; one is picked up and knocked aside.
  riftClack: sfx(0.18, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 700, q: 3, decay: 0.045, gain: 0.2 });
    tone(v, { type: "triangle", freq: 330, to: 190, decay: 0.07, gain: 0.12 });
  }),
  riftPiece: sfx(0.3, 4, 0.06, (v) => {
    noise(v, { filter: "bandpass", freq: 2400, to: 1200, q: 4, decay: 0.035, gain: 0.2 });
    tone(v, { type: "triangle", freq: 620, to: 930, decay: 0.09, gain: 0.13 });
    tone(v, { type: "sine", freq: 1240, at: 0.06, decay: 0.14, gain: 0.06 });
  }),

  // A light picked up in the maze, one after another; a big one, going up.
  riftBlip: sfx(
    0.1,
    3,
    0.05,
    (v) => tone(v, { type: "triangle", freq: 720, to: 960, decay: 0.05, gain: 0.06 }),
    0.12,
  ),
  riftGlow: sfx(0.5, 1, 0.2, (v) => {
    [523.3, 659.3, 784, 1046.5].forEach((freq, k) =>
      tone(v, { type: "triangle", freq, at: k * 0.06, decay: 0.16, gain: 0.09 }),
    );
  }),

  // The puppets' band: a hop, a wooden block for every head, and the little gong the house shouts to.
  puppetHop: sfx(
    0.14,
    2,
    0.05,
    (v) => tone(v, { type: "triangle", freq: 260, to: 520, decay: 0.08, gain: 0.07 }),
    0.12,
  ),
  puppetKnock: sfx(0.2, 4, 0.05, (v) => {
    tone(v, { type: "sine", freq: 1180, to: 980, decay: 0.05, gain: 0.16 });
    tone(v, { type: "triangle", freq: 590, decay: 0.07, gain: 0.12 });
    noise(v, { filter: "bandpass", freq: 2600, q: 5, decay: 0.02, gain: 0.12 });
  }),
  puppetGong: sfx(0.7, 1, 0.3, (v) => {
    tone(v, { type: "square", freq: 620, to: 880, attack: 0.01, decay: 0.32, gain: 0.05 });
    tone(v, { type: "sine", freq: 1310, to: 1720, decay: 0.42, gain: 0.07 });
    noise(v, { filter: "bandpass", freq: 3400, q: 1.2, decay: 0.3, gain: 0.08 });
    noise(v, {
      filter: "bandpass",
      freq: 900,
      to: 1300,
      q: 1,
      at: 0.05,
      attack: 0.08,
      decay: 0.4,
      gain: 0.07,
    });
  }),

  // 鼓陣: big drums, low and dry. The beat; a stick on the rim between two; a drum's own tone (宮商角徵羽) and
  // the boom under it; one that falls dead; one that is held; the last roll; a flute over a long row; the gong.
  drumLow: sfx(
    0.3,
    2,
    0.05,
    (v) => {
      tone(v, { type: "sine", freq: 86, to: 56, decay: 0.15, gain: 0.34 });
      noise(v, { filter: "lowpass", freq: 420, to: 120, decay: 0.045, gain: 0.16 });
    },
    0,
  ),
  drumRim: sfx(
    0.12,
    3,
    0.04,
    (v) => {
      tone(v, { type: "square", freq: 1250, to: 900, decay: 0.022, gain: 0.035 });
      noise(v, { filter: "bandpass", freq: 3200, q: 4, decay: 0.018, gain: 0.1 });
    },
    0,
  ),
  drumTone: sfx(
    0.6,
    4,
    0.04,
    (v) => {
      tone(v, { type: "sine", freq: 150, to: 130.8, decay: 0.36, gain: 0.42 });
      tone(v, { type: "triangle", freq: 300, to: 261.6, decay: 0.12, gain: 0.16 });
      noise(v, { filter: "bandpass", freq: 900, q: 1.2, decay: 0.03, gain: 0.2 });
    },
    0,
  ),
  drumBoom: sfx(
    0.7,
    3,
    0.05,
    (v) => {
      tone(v, { type: "sine", freq: 118, to: 46, decay: 0.4, gain: 0.7 });
      noise(v, { filter: "lowpass", freq: 1500, to: 150, decay: 0.1, gain: 0.42 });
    },
    0,
  ),
  drumDull: sfx(0.2, 2, 0.1, (v) => {
    tone(v, { type: "triangle", freq: 84, to: 60, decay: 0.07, gain: 0.2 });
    noise(v, { filter: "bandpass", freq: 500, q: 1, decay: 0.05, gain: 0.12 });
  }),
  drumHum: sfx(
    1.2,
    1,
    0.4,
    (v) => {
      // Two sticks in turn, and louder and louder.
      for (let k = 0; k < 14; k++) {
        const at = 0.12 + k * 0.066;
        tone(v, { type: "sine", freq: k % 2 ? 128 : 120, to: 96, at, decay: 0.07, gain: 0.05 + 0.012 * k });
        noise(v, { filter: "lowpass", freq: 700, at, decay: 0.03, gain: 0.03 + 0.007 * k });
      }
    },
    0,
  ),
  drumRumble: sfx(
    0.5,
    2,
    0.2,
    (v) => {
      for (let k = 0; k < 6; k++) {
        const at = k * 0.075;
        tone(v, { type: "sine", freq: k % 2 ? 104 : 98, to: 78, at, decay: 0.07, gain: 0.12 });
        noise(v, { filter: "lowpass", freq: 520, at, decay: 0.03, gain: 0.07 });
      }
    },
    0,
  ),
  drumFlute: sfx(
    0.6,
    2,
    0.1,
    (v) => {
      tone(v, {
        type: "triangle",
        freq: 523.3,
        at: 0.02,
        attack: 0.05,
        decay: 0.38,
        gain: 0.1,
        lowpass: 2600,
      });
      tone(v, { type: "sine", freq: 1046.5, at: 0.02, attack: 0.07, decay: 0.26, gain: 0.03 });
      noise(v, { filter: "bandpass", freq: 1900, q: 3, at: 0.01, attack: 0.03, decay: 0.12, gain: 0.04 });
    },
    0,
  ),
  drumGong: sfx(
    2,
    1,
    1,
    (v) => {
      for (const [k, f] of [98, 147.3, 211, 293.7, 392.4].entries())
        tone(v, {
          type: "sine",
          freq: f,
          to: f * 0.985,
          attack: 0.01,
          decay: 1.7 - k * 0.22,
          gain: 0.22 / (1 + k * 0.6),
        });
      noise(v, { filter: "bandpass", freq: 2400, to: 900, q: 0.8, attack: 0.02, decay: 0.8, gain: 0.1 });
    },
    0,
  ),

  // 水墨江山: the brush over paper; strings that run up as a picture fills (the larger, the higher), and one of them
  // for each flower; water spilt, and a drop of it that dries; cranes, a dragon's breath, the sun, and the seal.
  scrollBrush: sfx(0.3, 2, 0.26, (v) =>
    noise(v, { filter: "bandpass", freq: 1300, to: 2600, q: 0.9, attack: 0.05, decay: 0.2, gain: 0.03 }),
  ),
  scrollFill: sfx(1.1, 2, 0.15, (v) => {
    [293.7, 392, 440, 523.3, 587.3, 784].forEach((freq, k) => pluck(v, freq, k * 0.055, 0.12 - k * 0.008));
    noise(v, { filter: "bandpass", freq: 700, to: 2800, q: 0.8, attack: 0.1, decay: 0.45, gain: 0.05 });
  }),
  scrollBloom: sfx(
    0.7,
    3,
    0.05,
    (v) => {
      pluck(v, 523.3, 0, 0.13);
      pluck(v, 1046.5, 0.07, 0.06);
    },
    0,
  ),
  scrollSpill: sfx(0.5, 2, 0.15, (v) => {
    noise(v, { filter: "lowpass", freq: 1700, to: 320, decay: 0.26, gain: 0.2 });
    tone(v, { type: "sine", freq: 460, to: 130, decay: 0.2, gain: 0.14 });
  }),
  scrollDrip: sfx(0.14, 3, 0.08, (v) =>
    tone(v, { type: "sine", freq: 700, to: 1250, decay: 0.06, gain: 0.045 }),
  ),
  scrollCrane: sfx(1, 1, 0.5, (v) => {
    for (const [at, freq] of [
      [0, 760],
      [0.24, 880],
      [0.44, 820],
    ]) {
      tone(v, {
        type: "sawtooth",
        freq,
        to: freq * 1.16,
        at,
        attack: 0.03,
        decay: 0.17,
        gain: 0.045,
        lowpass: 2600,
      });
      noise(v, { filter: "bandpass", freq: 1900, q: 3, at, attack: 0.03, decay: 0.12, gain: 0.03 });
    }
  }),
  scrollDragon: sfx(1.8, 1, 0.8, (v) => {
    noise(v, { filter: "bandpass", freq: 260, to: 1200, q: 1, attack: 0.35, decay: 1, gain: 0.18 });
    tone(v, { type: "sawtooth", freq: 73.4, to: 110, attack: 0.25, decay: 1.1, gain: 0.1, lowpass: 520 });
    [293.7, 440, 587.3].forEach((freq, k) => pluck(v, freq, 0.15 + k * 0.12, 0.09));
  }),
  scrollSun: sfx(2, 1, 1, (v) => {
    tone(v, { type: "sine", freq: 196, to: 193, attack: 0.01, decay: 1.7, gain: 0.2 });
    tone(v, { type: "sine", freq: 294, to: 290, attack: 0.01, decay: 1.3, gain: 0.1 });
    arpeggio(v, "sine", [784, 987.8, 1174.7, 1568], 0.09, 0.7, 0.05);
  }),
  scrollSeal: sfx(
    2.4,
    1,
    0.5,
    (v) => {
      // (The camera draws back first.)
      const at = 1.3;
      tone(v, { type: "sine", freq: 150, to: 52, at, decay: 0.2, gain: 0.5 });
      noise(v, { filter: "lowpass", freq: 1500, to: 200, at, decay: 0.07, gain: 0.3 });
      tone(v, { type: "triangle", freq: 640, to: 420, at, decay: 0.05, gain: 0.12 });
      pluck(v, 293.7, at + 0.16, 0.1);
      pluck(v, 587.3, at + 0.3, 0.08);
    },
    0,
  ),

  // 彈珠台: bells, wood and bronze. A crossbow lets go; the rim; a drum with a bell in it, a lion's boss, a pin of
  // wood, a shield (these four climb as the row of hits grows); an arrow; a flipper; the gate wakes, and is gone
  // through; the wave; the shields are up again; down through the middle.
  pinTwang: sfx(0.6, 1, 0.2, (v) => {
    tone(v, { type: "sawtooth", freq: 98, to: 82, decay: 0.32, gain: 0.16, lowpass: 900 });
    noise(v, { filter: "bandpass", freq: 700, to: 3000, q: 0.9, decay: 0.24, gain: 0.16 });
    tone(v, { type: "triangle", freq: 320, to: 170, decay: 0.08, gain: 0.2 });
  }),
  pinRim: sfx(0.16, 2, 0.09, (v) => {
    tone(v, { type: "triangle", freq: 420, to: 360, decay: 0.07, gain: 0.07 });
    tone(v, { type: "sine", freq: 1720, decay: 0.09, gain: 0.02 });
  }),
  pinDrum: sfx(
    0.5,
    4,
    0.05,
    (v) => {
      tone(v, { type: "sine", freq: 136, to: 66, decay: 0.2, gain: 0.42 });
      noise(v, { filter: "lowpass", freq: 1300, to: 200, decay: 0.05, gain: 0.2 });
      tone(v, { type: "sine", freq: 587.3, decay: 0.34, gain: 0.07 });
      tone(v, { type: "sine", freq: 1174.7, decay: 0.2, gain: 0.025 });
    },
    0,
  ),
  pinLion: sfx(
    0.7,
    3,
    0.05,
    (v) => {
      for (const [k, f] of [293.7, 440, 811, 1188].entries())
        tone(v, { type: "sine", freq: f, decay: 0.5 - k * 0.1, gain: 0.13 / (k + 1) });
      tone(v, { type: "triangle", freq: 170, to: 120, decay: 0.08, gain: 0.2 });
    },
    0,
  ),
  pinWood: sfx(
    0.18,
    5,
    0.03,
    (v) => {
      tone(v, { type: "triangle", freq: 587.3, to: 560, decay: 0.09, gain: 0.13 });
      noise(v, { filter: "bandpass", freq: 1500, q: 1.6, decay: 0.03, gain: 0.12 });
    },
    0,
  ),
  pinShield: sfx(
    0.6,
    3,
    0.05,
    (v) => {
      for (const [k, f] of [587.3, 880, 1587, 2380].entries())
        tone(v, { type: "sine", freq: f, decay: 0.42 - k * 0.07, gain: 0.09 / (k * 0.7 + 1) });
      noise(v, { filter: "highpass", freq: 3200, decay: 0.03, gain: 0.08 });
    },
    0,
  ),
  pinRush: sfx(0.4, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 500, to: 3000, q: 1.2, attack: 0.03, decay: 0.26, gain: 0.12 });
    tone(v, { type: "sine", freq: 392, to: 1174.7, decay: 0.24, gain: 0.05 });
  }),
  pinSwing: sfx(0.22, 2, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 1900, to: 500, q: 1, decay: 0.1, gain: 0.16 });
    tone(v, { type: "triangle", freq: 250, to: 180, decay: 0.07, gain: 0.24 });
    tone(v, { type: "sine", freq: 1320, decay: 0.12, gain: 0.03 });
  }),
  pinWake: sfx(1, 1, 0.3, (v) => arpeggio(v, "sine", [587.3, 880, 1174.7], 0.1, 0.6, 0.08), 0),
  pinJackpot: sfx(
    1.8,
    1,
    0.3,
    (v) => {
      arpeggio(v, "triangle", [440, 587.3, 740, 880, 1174.7, 1480], 0.07, 0.5, 0.12);
      arpeggio(v, "sine", [1760, 2349, 1760, 2349, 1760], 0.1, 0.3, 0.03);
      tone(v, { type: "sine", freq: 146.8, to: 143, decay: 1.2, gain: 0.24 });
      noise(v, { filter: "highpass", freq: 4200, attack: 0.05, decay: 0.7, gain: 0.03 });
    },
    0,
  ),
  pinWave: sfx(
    1.4,
    1,
    0.4,
    (v) => {
      noise(v, { filter: "bandpass", freq: 300, to: 3600, q: 0.8, attack: 0.2, decay: 0.7, gain: 0.16 });
      arpeggio(v, "sine", [293.7, 440, 587.3, 740, 880, 1174.7, 1480, 1760], 0.08, 0.4, 0.07);
    },
    0,
  ),
  pinRise: sfx(0.4, 1, 0.3, (v) => {
    for (const k of [0, 1, 2])
      tone(v, { type: "triangle", freq: 300 + 60 * k, at: k * 0.06, decay: 0.05, gain: 0.12 });
  }),
  pinDrain: sfx(0.9, 1, 0.3, (v) => {
    tone(v, { type: "triangle", freq: 440, to: 98, decay: 0.5, gain: 0.16 });
    tone(v, { type: "sine", freq: 90, to: 55, at: 0.3, decay: 0.3, gain: 0.3 });
    noise(v, { filter: "lowpass", freq: 700, to: 150, at: 0.3, decay: 0.12, gain: 0.16 });
  }),

  // 萬軍化身: the army called together, the giant's coming, its blows, and its end.
  colossusCall: sfx(
    0.9,
    1,
    0.5,
    (v) => {
      for (const [k, f] of [293.7, 440, 587.3, 880].entries())
        tone(v, { type: "triangle", freq: f, at: k * 0.12, attack: 0.02, decay: 0.45, gain: 0.12 });
      noise(v, { filter: "bandpass", freq: 700, to: 3600, q: 1.4, attack: 0.3, decay: 0.45, gain: 0.12 });
    },
    0,
  ),
  colossusRise: sfx(1.1, 1, 0.5, (v) => {
    boom(v, 1.8, 0.8);
    noise(v, { filter: "lowpass", freq: 420, to: 60, attack: 0.02, decay: 0.6, gain: 0.26 });
    for (const f of [146.8, 220, 293.7])
      tone(v, { type: "sawtooth", freq: f, attack: 0.05, decay: 0.8, gain: 0.07, lowpass: 1400 });
  }),
  colossusSweep: sfx(
    0.22,
    2,
    0.2,
    (v) => {
      noise(v, { filter: "bandpass", freq: 300, to: 1100, q: 1.6, attack: 0.04, decay: 0.14, gain: 0.2 });
      tone(v, { type: "sine", freq: 130, to: 60, decay: 0.12, gain: 0.14 });
    },
    0.12,
  ),
  colossusGreat: sfx(0.8, 2, 0.3, (v) => {
    boom(v, 1.4, 0.6);
    noise(v, { filter: "bandpass", freq: 900, to: 200, q: 0.9, attack: 0.01, decay: 0.35, gain: 0.2 });
    tone(v, { type: "triangle", freq: 440, to: 587, attack: 0.01, decay: 0.5, gain: 0.1 });
  }),
  colossusFall: sfx(
    1.3,
    1,
    0.5,
    (v) => {
      for (const [k, f] of [1174.7, 880, 698.5, 587.3].entries())
        tone(v, { type: "sine", freq: f, at: k * 0.09, decay: 0.7, gain: 0.09 });
      noise(v, { filter: "highpass", freq: 3000, attack: 0.02, decay: 0.5, gain: 0.1 });
    },
    0,
  ),
  // 坐騎: a giant goes down, the horn of whoever mounts it, its feet, what it runs into, and its end.
  mountKneel: sfx(
    1.4,
    1,
    0.5,
    (v) => {
      boom(v, 1.2, 0.5);
      noise(v, { filter: "lowpass", freq: 300, to: 70, at: 0.05, decay: 0.6, gain: 0.2 });
      for (const [k, f] of [392, 493.9, 587.3].entries())
        tone(v, { type: "triangle", freq: f, at: 0.35 + k * 0.13, attack: 0.02, decay: 0.55, gain: 0.13 });
    },
    0,
  ),
  mountGone: sfx(0.9, 1, 0.5, (v) => {
    tone(v, { type: "triangle", freq: 330, to: 165, attack: 0.03, decay: 0.7, gain: 0.12 });
    noise(v, { filter: "lowpass", freq: 260, to: 60, decay: 0.5, gain: 0.16 });
  }),
  mountUp: sfx(
    1.2,
    1,
    0.5,
    (v) => {
      boom(v, 1.4, 0.6);
      for (const [k, f] of [294, 392, 587.3].entries()) {
        const at = k < 2 ? k * 0.13 : 0.28;
        const decay = k < 2 ? 0.18 : 0.7;
        tone(v, { type: "sawtooth", freq: f, at, attack: 0.02, decay, gain: 0.12, lowpass: 1900 });
        tone(v, { type: "triangle", freq: f, at, attack: 0.02, decay, gain: 0.1 });
      }
    },
    0,
  ),
  mountStep: sfx(
    0.2,
    2,
    0.14,
    (v) => {
      tone(v, { type: "sine", freq: 92, to: 44, decay: 0.13, gain: 0.26 });
      noise(v, { filter: "lowpass", freq: 340, to: 120, decay: 0.08, gain: 0.1 });
    },
    0.1,
  ),
  mountRam: sfx(0.4, 2, 0.2, (v) => {
    boom(v, 0.9, 0.5);
    noise(v, { filter: "bandpass", freq: 1900, to: 500, q: 1.2, decay: 0.16, gain: 0.22 });
  }),
  mountCharge: sfx(0.6, 1, 0.8, (v) => {
    noise(v, { filter: "bandpass", freq: 400, to: 2600, q: 1.3, attack: 0.22, decay: 0.3, gain: 0.18 });
    tone(v, { type: "sawtooth", freq: 147, to: 294, attack: 0.2, decay: 0.3, gain: 0.09, lowpass: 1500 });
  }),
  mountFall: sfx(1.2, 1, 0.5, (v) => {
    boom(v, 1.8, 0.8);
    noise(v, { filter: "lowpass", freq: 900, to: 90, attack: 0.01, decay: 0.8, gain: 0.26 });
    for (const [k, at] of [0.12, 0.22, 0.36, 0.5].entries())
      noise(v, { filter: "bandpass", freq: 700 - k * 110, q: 2, at, decay: 0.09, gain: 0.14 });
  }),
  // 降將: he lays down his blade, gives his word, and what his great moves sound like.
  generalKneel: sfx(
    1.5,
    1,
    0.5,
    (v) => {
      boom(v, 1.8, 0.7);
      noise(v, { filter: "bandpass", freq: 3200, to: 1500, q: 4, at: 0.12, decay: 0.18, gain: 0.16 });
      tone(v, { type: "triangle", freq: 1480, to: 1390, decay: 0.35, gain: 0.06 });
      for (const [k, f] of [293.7, 349.2, 440].entries())
        tone(v, { type: "triangle", freq: f, at: 0.35 + k * 0.16, attack: 0.03, decay: 0.8, gain: 0.11 });
    },
    0,
  ),
  // Drums that come nearer: two short, one long, four times.
  duelCall: sfx(
    4,
    1,
    4,
    (v) => {
      for (let k = 0; k < 4; k++)
        for (const [at, freq, gain] of [
          [0, 92, 0.32],
          [0.17, 92, 0.24],
          [0.42, 66, 0.5],
        ]) {
          const loud = gain * (0.45 + 0.18 * k);
          tone(v, { type: "sine", freq, to: freq * 0.55, at: k * 0.95 + at, decay: 0.3, gain: loud });
          noise(v, {
            filter: "lowpass",
            freq: 700,
            to: 120,
            at: k * 0.95 + at,
            decay: 0.1,
            gain: loud * 0.6,
          });
        }
    },
    0,
  ),
  // A horn over a heavy blow: the ring is closed.
  duelBegin: sfx(
    1.7,
    1,
    0.5,
    (v) => {
      boom(v, 1.6, 0.6);
      for (const [k, f] of [146.8, 220, 293.7].entries()) {
        tone(v, { type: "sawtooth", freq: f, at: 0.08, attack: 0.09, decay: 1.1, gain: 0.09, lowpass: 1300 });
        tone(v, {
          type: "triangle",
          freq: f * 1.003,
          at: 0.08 + k * 0.02,
          attack: 0.1,
          decay: 1,
          gain: 0.07,
        });
      }
    },
    0,
  ),
  /** 宿敵 takes up the fight: a growl, and a horn that means him. */
  rivalWakes: sfx(1.5, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 92, to: 58, attack: 0.04, decay: 0.7, gain: 0.2, lowpass: 420 });
    noise(v, { filter: "bandpass", freq: 240, q: 2, attack: 0.05, decay: 0.55, gain: 0.3 });
    for (const [k, freq] of [147, 156, 110].entries())
      tone(v, {
        type: "sawtooth",
        freq,
        at: 0.45 + k * 0.22,
        attack: 0.03,
        decay: 0.4,
        gain: 0.1,
        lowpass: 900,
      });
  }),
  /** He falls: a heavy blow, and three notes that settle the matter. */
  rivalFell: sfx(1.6, 1, 0.5, (v) => {
    boom(v, 1.1, 0.8);
    for (const [k, freq] of [392, 523, 784].entries())
      tone(v, { type: "triangle", freq, at: 0.12 + k * 0.14, attack: 0.01, decay: 0.55, gain: 0.12 });
  }),
  duelWon: sfx(1.7, 1, 0.5, (v) => {
    for (const [k, f] of [392, 523.3, 659.3, 784].entries()) {
      tone(v, { type: "triangle", freq: f, at: k * 0.09, attack: 0.02, decay: 0.8, gain: 0.09 });
      tone(v, { type: "sine", freq: f * 2, at: 0.36, attack: 0.12, decay: 0.9, gain: 0.02 });
    }
  }),
  duelEnd: sfx(1, 1, 0.4, (v) => {
    boom(v, 1.3, 0.5);
    noise(v, {
      filter: "bandpass",
      freq: 900,
      to: 2400,
      q: 1.2,
      at: 0.03,
      attack: 0.08,
      decay: 0.7,
      gain: 0.12,
    });
  }),
  generalGone: sfx(0.9, 1, 0.5, (v) => {
    tone(v, { type: "sine", freq: 440, to: 220, attack: 0.03, decay: 0.7, gain: 0.1 });
    noise(v, { filter: "highpass", freq: 2600, attack: 0.05, decay: 0.4, gain: 0.05 });
  }),
  generalJoin: sfx(
    1.6,
    1,
    0.5,
    (v) => {
      boom(v, 1.1, 0.4);
      noise(v, { filter: "bandpass", freq: 1800, to: 4200, q: 5, at: 0.02, decay: 0.3, gain: 0.16 });
      for (const [k, f] of [293.7, 440, 587.3].entries()) {
        const at = 0.08 + k * 0.12;
        tone(v, { type: "sawtooth", freq: f, at, attack: 0.02, decay: 0.75, gain: 0.08, lowpass: 2100 });
        tone(v, { type: "triangle", freq: f, at, attack: 0.02, decay: 0.8, gain: 0.1 });
      }
    },
    0,
  ),
  generalRift: sfx(0.7, 2, 0.3, (v) => {
    boom(v, 1.1, 0.5);
    noise(v, { filter: "bandpass", freq: 2600, to: 700, q: 2.4, attack: 0.01, decay: 0.3, gain: 0.18 });
    tone(v, { type: "sine", freq: 1320, to: 740, decay: 0.4, gain: 0.05 });
  }),
  generalAxe: sfx(0.7, 2, 0.3, (v) => {
    boom(v, 1.4, 0.65);
    noise(v, { filter: "bandpass", freq: 2400, to: 500, q: 1.4, decay: 0.2, gain: 0.24 });
  }),
  generalFeathers: sfx(0.45, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 4600, q: 2.6, attack: 0.05, decay: 0.3, gain: 0.17 });
    tone(v, { type: "triangle", freq: 660, to: 990, attack: 0.04, decay: 0.25, gain: 0.05 });
  }),
  generalSword: sfx(0.4, 3, 0.08, (v) => {
    noise(v, { filter: "highpass", freq: 3400, decay: 0.09, gain: 0.13 });
    tone(v, { type: "triangle", freq: 1174.7, to: 1108.7, decay: 0.3, gain: 0.07 });
    tone(v, { type: "sine", freq: 150, to: 60, decay: 0.14, gain: 0.2 });
  }),
  generalStamp: sfx(0.5, 3, 0.2, (v) => {
    boom(v, 1.1, 0.55);
    noise(v, { filter: "lowpass", freq: 500, to: 110, at: 0.03, decay: 0.3, gain: 0.16 });
  }),
  generalExecute: sfx(0.25, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 4200, to: 1300, q: 2.6, decay: 0.12, gain: 0.18 });
    tone(v, { type: "sine", freq: 210, to: 80, at: 0.03, decay: 0.12, gain: 0.16 });
  }),
  generalDown: sfx(0.9, 1, 0.5, (v) => {
    tone(v, { type: "triangle", freq: 294, to: 147, attack: 0.02, decay: 0.7, gain: 0.13 });
    noise(v, { filter: "lowpass", freq: 420, to: 80, decay: 0.4, gain: 0.18 });
  }),
  generalUp: sfx(0.8, 1, 0.5, (v) => {
    tone(v, { type: "triangle", freq: 293.7, attack: 0.02, decay: 0.3, gain: 0.1 });
    tone(v, { type: "triangle", freq: 440, at: 0.12, attack: 0.02, decay: 0.5, gain: 0.11 });
  }),
  omenGulp: sfx(0.2, 2, 0.12, (v) => {
    tone(v, { type: "sine", freq: 170, to: 330, attack: 0.02, decay: 0.12, gain: 0.2 });
  }),

  // 千年古森's crowd: wood that gives, a tree that stands up, thorns that close.
  woodCreak: sfx(1.2, 2, 0.4, (v) => {
    for (const [at, freq] of [
      [0, 96],
      [0.22, 128],
      [0.5, 88],
      [0.78, 150],
    ])
      tone(v, {
        type: "sawtooth",
        freq,
        to: freq * 1.35,
        at,
        attack: 0.05,
        decay: 0.16,
        gain: 0.1,
        lowpass: 620,
      });
    noise(v, { filter: "lowpass", freq: 420, to: 160, attack: 0.3, decay: 0.7, gain: 0.12 });
  }),
  treeStands: sfx(1, 2, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 380, q: 1.2, decay: 0.12, gain: 0.26 });
    tone(v, { type: "sine", freq: 104, to: 46, at: 0.05, decay: 0.32, gain: 0.34 });
    noise(v, { filter: "highpass", freq: 3200, at: 0.1, attack: 0.12, decay: 0.6, gain: 0.07 });
  }),
  thornRustle: sfx(0.35, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 2600, to: 1500, q: 2, attack: 0.03, decay: 0.12, gain: 0.08 });
    noise(v, {
      filter: "bandpass",
      freq: 3400,
      to: 1900,
      q: 2,
      at: 0.12,
      attack: 0.02,
      decay: 0.12,
      gain: 0.06,
    });
  }),
  // 潑墨揮毫. Hair drawn fast over paper; a flick of it; a bowl of ink thrown over the ground.
  inkEdge: sfx(0.42, 2, 0.34, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 3600, q: 1.1, attack: 0.05, decay: 0.3, gain: 0.09 });
    noise(v, { filter: "highpass", freq: 5200, attack: 0.08, decay: 0.22, gain: 0.03 });
  }),
  inkFlick: sfx(0.34, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 3800, q: 1.6, attack: 0.02, decay: 0.16, gain: 0.15 });
    tone(v, { type: "triangle", freq: 1240, to: 620, at: 0.05, decay: 0.16, gain: 0.05 });
  }),
  inkSplash: sfx(0.7, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 1500, to: 280, attack: 0.01, decay: 0.3, gain: 0.24 });
    tone(v, { type: "sine", freq: 210, to: 74, decay: 0.24, gain: 0.2 });
    for (const [k, at] of [0.12, 0.2, 0.31, 0.44].entries())
      tone(v, { type: "sine", freq: 620 + k * 130, to: 980 + k * 160, at, decay: 0.05, gain: 0.045 });
  }),
  /** 筆走龍蛇: a long breath, and a deep string under it. */
  inkDragon: sfx(1.4, 1, 0.6, (v) => {
    noise(v, { filter: "bandpass", freq: 300, to: 1500, q: 1.2, attack: 0.3, decay: 0.8, gain: 0.2 });
    tone(v, { type: "sawtooth", freq: 98, to: 147, attack: 0.2, decay: 0.9, gain: 0.08, lowpass: 700 });
    pluck(v, 392, 0.12, 0.09);
  }),
  // 沖天煙火. A rocket whistles up; its burst is a soft thump and a crackle after it.
  rocketUp: sfx(0.5, 2, 0.12, (v) => {
    tone(v, { type: "sine", freq: 820, to: 1900, attack: 0.03, decay: 0.38, gain: 0.035 });
    noise(v, { filter: "highpass", freq: 2200, to: 4600, attack: 0.03, decay: 0.34, gain: 0.05 });
  }),
  skyBurst: sfx(
    0.8,
    4,
    0.07,
    (v) => {
      tone(v, { type: "sine", freq: 150, to: 52, decay: 0.2, gain: 0.26 });
      noise(v, { filter: "lowpass", freq: 1900, to: 240, decay: 0.2, gain: 0.2 });
      crackle(v, 7, 0.12, 0.42, 0.07);
    },
    0.14,
  ),
  /** A long one that rains down: hardly a thump, all crackle. */
  skyRain: sfx(1.3, 2, 0.15, (v) => {
    tone(v, { type: "sine", freq: 130, to: 46, decay: 0.2, gain: 0.2 });
    crackle(v, 16, 0.08, 1, 0.075);
  }),
  skyPop: sfx(
    0.2,
    3,
    0.06,
    (v) => {
      noise(v, { filter: "bandpass", freq: 2600, to: 1200, q: 1.2, decay: 0.05, gain: 0.12 });
      tone(v, { type: "sine", freq: 260, to: 110, decay: 0.07, gain: 0.1 });
    },
    0.2,
  ),
  /** 火樹銀花: the hiss of a fountain, swelling and dying. */
  silverHiss: sfx(2.6, 1, 0.9, (v) => {
    noise(v, { filter: "highpass", freq: 3200, to: 5200, attack: 0.25, decay: 2.1, gain: 0.05 });
    crackle(v, 14, 0.2, 2, 0.045);
  }),
  /** 萬壽無疆: a small gong under a long crackle. */
  skyGlyph: sfx(1.9, 1, 0.5, (v) => {
    tone(v, { type: "triangle", freq: 196, to: 190, decay: 1.5, gain: 0.16 });
    tone(v, { type: "sine", freq: 523, at: 0.01, decay: 0.9, gain: 0.07 });
    tone(v, { type: "sine", freq: 787, at: 0.02, decay: 0.5, gain: 0.04 });
    crackle(v, 14, 0.1, 1.3, 0.06);
  }),
  /** A breath of wind through leaves, and the faint tone they keep. */
  leafWhisper: sfx(0.8, 2, 0.4, (v) => {
    noise(v, { filter: "highpass", freq: 2600, to: 4200, attack: 0.18, decay: 0.45, gain: 0.07 });
    tone(v, { type: "sine", freq: 784, to: 988, at: 0.12, attack: 0.1, decay: 0.4, gain: 0.05 });
  }),
  leafSnap: sfx(0.16, 3, 0.08, (v) => {
    noise(v, { filter: "bandpass", freq: 4200, to: 2400, q: 2.4, decay: 0.06, gain: 0.12 });
    tone(v, { type: "triangle", freq: 1175, to: 880, decay: 0.09, gain: 0.05 });
  }),
  /** Hooves that push off, and the rush of three bodies overhead. */
  stagLeap: sfx(0.7, 2, 0.3, (v) => {
    for (const at of [0, 0.06, 0.11])
      tone(v, { type: "sine", freq: 120, to: 60, at, decay: 0.08, gain: 0.22 });
    noise(v, {
      filter: "bandpass",
      freq: 500,
      to: 1300,
      q: 1,
      at: 0.1,
      attack: 0.18,
      decay: 0.3,
      gain: 0.14,
    });
  }),

  // Our own riders, diggers and players (game/army/ways): short, and softer than the enemy's.
  /** Hooves, or somebody thrown, come down on turf. */
  hoovesLand: sfx(0.35, 2, 0.12, (v) => {
    for (const [k, at] of [0, 0.035, 0.075].entries())
      tone(v, { type: "sine", freq: 118 - k * 12, to: 48, at, decay: 0.09, gain: 0.2 - k * 0.04 });
    noise(v, { filter: "lowpass", freq: 1100, to: 260, decay: 0.16, gain: 0.13 });
  }),
  tuskGallop: sfx(0.75, 2, 0.3, (v) => {
    tone(v, {
      type: "sawtooth",
      freq: 260,
      to: 390,
      attack: 0.04,
      decay: 0.2,
      gain: 0.06,
      lowpass: 1500,
    });
    for (let k = 0; k < 6; k++)
      tone(v, { type: "sine", freq: 102, to: 50, at: 0.05 + k * 0.1, decay: 0.07, gain: 0.16 });
  }),
  /** Horn on helmet, and the ringing after it. */
  hornButt: sfx(0.4, 3, 0.1, (v) => {
    tone(v, { type: "square", freq: 210, to: 120, decay: 0.07, gain: 0.12, lowpass: 1200 });
    tone(v, { type: "triangle", freq: 1480, to: 1390, at: 0.02, decay: 0.26, gain: 0.05 });
    noise(v, { filter: "bandpass", freq: 900, q: 1.4, decay: 0.05, gain: 0.18 });
  }),
  /** Earth thrown up, and stones that ring. */
  veinFound: sfx(0.9, 1, 0.4, (v) => {
    noise(v, { filter: "lowpass", freq: 500, to: 2400, attack: 0.05, decay: 0.24, gain: 0.22 });
    [1319, 1568, 1976, 2637].forEach((freq, k) =>
      tone(v, { type: "triangle", freq, at: 0.08 + k * 0.06, decay: 0.24, gain: 0.07 }),
    );
  }),
  /** Two fists on the ground. */
  furySlam: sfx(0.55, 2, 0.2, (v) => {
    for (const at of [0, 0.05]) tone(v, { type: "sine", freq: 98, to: 38, at, decay: 0.22, gain: 0.28 });
    noise(v, { filter: "lowpass", freq: 700, to: 160, decay: 0.28, gain: 0.24 });
  }),
  /** A heavy arrow goes into wood and stays there, humming. */
  antlerPins: sfx(0.3, 3, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 600, q: 1.6, decay: 0.05, gain: 0.2 });
    tone(v, { type: "triangle", freq: 190, to: 150, at: 0.01, decay: 0.16, gain: 0.16 });
  }),
  /** Three strings, and the wind they send off. */
  windMelody: sfx(0.8, 3, 0.2, (v) => {
    [587, 740, 880].forEach((freq, k) =>
      tone(v, { type: "triangle", freq, at: k * 0.05, decay: 0.3, gain: 0.07 }),
    );
    noise(v, {
      filter: "bandpass",
      freq: 700,
      to: 2000,
      q: 1,
      at: 0.08,
      attack: 0.16,
      decay: 0.36,
      gain: 0.09,
    });
  }),

  // 步步生花: a step is a soft pluck (its note goes up with the chain), the figure a blade being drawn.
  // 五音: a string is plucked, once softly when its weapon goes off and once full in the chord (its note comes
  // from audio/harpKey.ts); the wind goes with the chord, and comes back.
  harpNote: sfx(1, 5, 0.05, (v) => pluck(v, 440, 0, 0.065), 0),
  harpRing: sfx(
    1,
    8,
    0.03,
    (v) => {
      pluck(v, 440, 0, 0.12);
      tone(v, { type: "sine", freq: 220, decay: 0.5, gain: 0.05 });
    },
    0,
  ),
  harpWind: sfx(0.5, 2, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 420, to: 1500, q: 0.9, attack: 0.08, decay: 0.34, gain: 0.11 });
  }),
  harpBack: sfx(0.6, 2, 0.4, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 380, q: 0.9, attack: 0.2, decay: 0.3, gain: 0.1 });
  }),
  harpHush: sfx(0.2, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 2400, to: 900, q: 1.4, decay: 0.13, gain: 0.07 });
  }),
  danceStep: sfx(
    0.35,
    3,
    0.05,
    (v) => {
      tone(v, { type: "triangle", freq: 392, decay: 0.2, gain: 0.05, lowpass: 2400 });
      tone(v, { type: "sine", freq: 784, decay: 0.1, gain: 0.02 });
    },
    0,
  ),
  danceLost: sfx(0.4, 1, 0.3, (v) => {
    arpeggio(v, "triangle", [587.3, 493.9, 392], 0.05, 0.14, 0.05);
  }),
  danceClosed: sfx(
    0.7,
    1,
    0.3,
    (v) => {
      tone(v, { type: "sine", freq: 1174.7, decay: 0.3, gain: 0.05 });
      tone(v, { type: "sine", freq: 1760, at: 0.06, decay: 0.45, gain: 0.05 });
    },
    0,
  ),
  // --- The schools (流派) ---
  guardBlocks: sfx(0.35, 1, 0.25, (v) => {
    noise(v, { filter: "bandpass", freq: 2600, q: 5, decay: 0.05, gain: 0.3 });
    tone(v, { type: "square", freq: 620, to: 540, decay: 0.12, gain: 0.05, lowpass: 2600 });
    tone(v, { type: "triangle", freq: 1480, at: 0.01, decay: 0.22, gain: 0.05 });
  }),
  oathOpens: sfx(
    1.4,
    1,
    0.4,
    (v) => {
      for (const [k, freq] of [293.7, 440, 587.3].entries())
        tone(v, { type: "sine", freq, at: k * 0.05, attack: 0.12, decay: 0.9, gain: 0.07 });
      noise(v, { filter: "highpass", freq: 6200, attack: 0.2, decay: 0.7, gain: 0.02 });
    },
    0,
  ),
  swordReady: sfx(
    0.5,
    1,
    0.2,
    (v) => {
      noise(v, { filter: "highpass", freq: 6800, decay: 0.05, gain: 0.07 });
      tone(v, { type: "sine", freq: 1318.5, decay: 0.34, gain: 0.05 });
      tone(v, { type: "sine", freq: 2637, at: 0.02, decay: 0.16, gain: 0.02 });
    },
    0,
  ),
  swordDrawn: sfx(0.7, 1, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 7600, q: 1.4, attack: 0.03, decay: 0.2, gain: 0.34 });
    tone(v, { type: "triangle", freq: 1760, to: 2349, attack: 0.02, decay: 0.42, gain: 0.07 });
    noise(v, { filter: "highpass", freq: 5600, at: 0.16, decay: 0.24, gain: 0.08 });
    tone(v, { type: "sine", freq: 130, to: 60, at: 0.03, decay: 0.16, gain: 0.3 });
  }),
  aleBarrel: sfx(0.7, 1, 0.3, (v) => {
    tone(v, { type: "sine", freq: 170, to: 88, decay: 0.16, gain: 0.4 });
    noise(v, { filter: "bandpass", freq: 520, q: 3, decay: 0.07, gain: 0.3 });
    // It sloshes, and is still.
    for (const at of [0.16, 0.32])
      noise(v, {
        filter: "bandpass",
        freq: 700,
        to: 1500,
        q: 2.4,
        at,
        attack: 0.05,
        decay: 0.12,
        gain: 0.08,
      });
  }),
  aleCheer: sfx(1.3, 1, 0.5, (v) => {
    // Two mugs, and everybody who is thirsty.
    for (const [k, freq] of [1244.5, 1661.2].entries())
      tone(v, { type: "triangle", freq, at: k * 0.03, decay: 0.24, gain: 0.07 });
    noise(v, { filter: "bandpass", freq: 3100, q: 3, decay: 0.05, gain: 0.16 });
    throng(v, 196, 247, 0.16, 0.55, 0.035);
    arpeggio(v, "triangle", [293.7, 370, 440, 587.3], 0.07, 0.2, 0.06);
  }),
  aleLash: sfx(0.6, 1, 0.4, (v) => {
    boom(v, 0.7, 0.5);
    tone(v, { type: "sawtooth", freq: 150, to: 96, decay: 0.24, gain: 0.14, lowpass: 900 });
  }),
  flagPlanted: sfx(
    0.45,
    2,
    0.2,
    (v) => {
      tone(v, { type: "sine", freq: 210, to: 120, decay: 0.09, gain: 0.26 });
      noise(v, {
        filter: "bandpass",
        freq: 900,
        to: 420,
        q: 1.2,
        at: 0.05,
        attack: 0.02,
        decay: 0.16,
        gain: 0.12,
      });
      tone(v, { type: "triangle", freq: 587.3, at: 0.03, decay: 0.26, gain: 0.045 });
    },
    0,
  ),
  flagsClosed: sfx(
    1.2,
    1,
    0.6,
    (v) => {
      for (const [k, freq] of [293.7, 440, 587.3, 880].entries())
        tone(v, {
          type: "sawtooth",
          freq,
          at: k * 0.045,
          attack: 0.03,
          decay: 0.55,
          gain: 0.035,
          lowpass: 2200,
        });
      noise(v, { filter: "highpass", freq: 5200, at: 0.12, decay: 0.4, gain: 0.035 });
    },
    0,
  ),
  boneJoins: sfx(
    0.2,
    2,
    0.1,
    (v) => {
      noise(v, { filter: "bandpass", freq: 1700, q: 7, decay: 0.035, gain: 0.32 });
      tone(v, { type: "triangle", freq: 520, to: 440, decay: 0.07, gain: 0.08 });
    },
    0.02,
  ),
  plateBurst: sfx(0.6, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 1200, to: 500, q: 1.2, decay: 0.12, gain: 0.4 });
    for (let k = 0; k < 6; k++)
      noise(v, {
        filter: "bandpass",
        freq: 1500 + k * 260,
        q: 8,
        at: 0.04 + k * 0.045,
        decay: 0.03,
        gain: 0.2,
      });
    tone(v, { type: "sine", freq: 140, to: 70, decay: 0.14, gain: 0.3 });
  }),
  boneSpear: sfx(0.4, 2, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 700, to: 3800, q: 1.6, attack: 0.02, decay: 0.16, gain: 0.2 });
    noise(v, { filter: "bandpass", freq: 1900, q: 7, at: 0.13, decay: 0.04, gain: 0.2 });
  }),
  cardTurn: sfx(0.2, 2, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 1400, to: 3600, q: 1.2, attack: 0.02, decay: 0.07, gain: 0.2 });
    noise(v, { filter: "highpass", freq: 4200, at: 0.07, decay: 0.025, gain: 0.16 });
  }),
  jokerLaughs: sfx(1.2, 1, 0.5, (v) => {
    // A laugh that runs down the stairs.
    for (const [k, freq] of [622, 587, 523, 466, 392].entries())
      tone(v, {
        type: "square",
        freq,
        to: freq * 0.92,
        at: k * 0.12,
        decay: 0.09,
        gain: 0.05,
        lowpass: 2400,
      });
    tone(v, { type: "sawtooth", freq: 196, to: 82, at: 0.62, decay: 0.42, gain: 0.1, lowpass: 900 });
  }),
  cardThrown: sfx(0.2, 3, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 3400, to: 1900, q: 2.6, attack: 0.01, decay: 0.09, gain: 0.16 });
  }),
  dreamBreaks: sfx(0.3, 2, 0.14, (v) => {
    tone(v, { type: "sine", freq: 1568, to: 2093, decay: 0.14, gain: 0.035 });
    noise(v, { filter: "highpass", freq: 5200, decay: 0.04, gain: 0.04 });
  }),
  mineLaid: sfx(0.2, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 1100, q: 5, decay: 0.03, gain: 0.16 });
    tone(v, { type: "square", freq: 880, at: 0.07, decay: 0.04, gain: 0.02 });
  }),
  mineBlast: sfx(0.8, 4, 0.06, (v) => {
    boom(v, 1.1, 0.6);
    crackle(v, 5, 0.08, 0.24, 0.1);
  }),
  wedgeCharge: sfx(
    1,
    1,
    0.6,
    (v) => {
      // A short call, and hooves under it.
      for (const [k, freq] of [293.7, 440].entries())
        tone(v, {
          type: "sawtooth",
          freq,
          at: k * 0.12,
          attack: 0.03,
          decay: 0.4,
          gain: 0.07,
          lowpass: 1500,
        });
      for (let k = 0; k < 6; k++)
        noise(v, { filter: "lowpass", freq: 260, at: 0.1 + k * 0.1, decay: 0.05, gain: 0.24 });
    },
    0,
  ),
  painShines: sfx(1, 1, 0.3, (v) => {
    for (const [k, freq] of [523.3, 659.3, 784, 1046.5].entries())
      tone(v, { type: "triangle", freq, at: k * 0.02, attack: 0.02, decay: 0.6, gain: 0.05 });
    noise(v, { filter: "bandpass", freq: 900, to: 3600, q: 0.8, attack: 0.02, decay: 0.3, gain: 0.2 });
    tone(v, { type: "sine", freq: 160, to: 70, decay: 0.2, gain: 0.3 });
  }),
  bloodBoils: sfx(0.7, 1, 0.4, (v) => {
    for (const at of [0, 0.17]) tone(v, { type: "sine", freq: 86, to: 46, at, decay: 0.14, gain: 0.5 });
    tone(v, { type: "sawtooth", freq: 146.8, to: 220, attack: 0.12, decay: 0.3, gain: 0.05, lowpass: 900 });
  }),
  bloodCuts: sfx(0.3, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 2600, to: 900, q: 1.4, attack: 0.01, decay: 0.13, gain: 0.2 });
    noise(v, { filter: "lowpass", freq: 520, at: 0.05, decay: 0.07, gain: 0.16 });
  }),
  ingotTaken: sfx(
    0.3,
    2,
    0.05,
    (v) => {
      tone(v, { type: "triangle", freq: 1174.7, decay: 0.16, gain: 0.09 });
      tone(v, { type: "sine", freq: 2960, decay: 0.09, gain: 0.03 });
      noise(v, { filter: "highpass", freq: 4200, decay: 0.02, gain: 0.12 });
    },
    0,
  ),
  anvilRings: sfx(
    0.8,
    3,
    0.08,
    (v) => {
      noise(v, { filter: "bandpass", freq: 2400, q: 1.4, decay: 0.03, gain: 0.4 });
      tone(v, { type: "triangle", freq: 659.3, decay: 0.42, gain: 0.12 });
      tone(v, { type: "sine", freq: 1787, decay: 0.5, gain: 0.05 });
      tone(v, { type: "sine", freq: 2874, decay: 0.3, gain: 0.03 });
      tone(v, { type: "sine", freq: 120, to: 60, decay: 0.12, gain: 0.3 });
    },
    0,
  ),
  swordFalls: sfx(1.2, 1, 0.5, (v) => {
    noise(v, { filter: "bandpass", freq: 3200, to: 700, q: 1, attack: 0.05, decay: 0.16, gain: 0.26 });
    tone(v, { type: "triangle", freq: 587.3, at: 0.1, decay: 0.7, gain: 0.07 });
    tone(v, { type: "triangle", freq: 880, at: 0.11, decay: 0.6, gain: 0.05 });
    tone(v, { type: "sine", freq: 130, to: 48, at: 0.12, decay: 0.3, gain: 0.5 });
  }),
  stitchGrows: sfx(0.5, 1, 0.3, (v) => {
    // Thread through skin, and something groans.
    for (let k = 0; k < 4; k++)
      noise(v, { filter: "bandpass", freq: 900 + k * 180, q: 5, at: k * 0.06, decay: 0.04, gain: 0.18 });
    tone(v, { type: "sawtooth", freq: 98, to: 73, attack: 0.06, decay: 0.3, gain: 0.1, lowpass: 520 });
  }),
  stitchStrikes: sfx(0.4, 2, 0.2, (v) => {
    tone(v, { type: "sine", freq: 118, to: 52, decay: 0.16, gain: 0.44 });
    noise(v, { filter: "lowpass", freq: 640, decay: 0.09, gain: 0.3 });
  }),
  stitchBursts: sfx(0.9, 1, 0.4, (v) => {
    boom(v, 0.8, 0.4);
    noise(v, { filter: "lowpass", freq: 900, to: 260, q: 2, attack: 0.02, decay: 0.34, gain: 0.34 });
    splinters(v, 6, 0.3, 0.14);
  }),
  wheelTicks: sfx(
    0.1,
    2,
    0.05,
    (v) => {
      noise(v, { filter: "bandpass", freq: 2500, q: 6, decay: 0.02, gain: 0.12 });
      tone(v, { type: "square", freq: 1318, decay: 0.02, gain: 0.012 });
    },
    0,
  ),
  wheelStops: sfx(
    0.8,
    1,
    0.4,
    (v) => {
      for (const [k, freq] of [784, 987.8, 1174.7].entries())
        tone(v, { type: "triangle", freq, at: k * 0.05, decay: 0.42, gain: 0.07 });
      noise(v, { filter: "bandpass", freq: 1900, q: 5, decay: 0.04, gain: 0.2 });
    },
    0,
  ),
  shadeCuts: sfx(0.3, 2, 0.12, (v) => {
    noise(v, { filter: "bandpass", freq: 900, to: 3000, q: 2, attack: 0.04, decay: 0.14, gain: 0.13 });
    tone(v, { type: "sine", freq: 466, to: 349, attack: 0.02, decay: 0.18, gain: 0.04 });
  }),
  danceBlade: sfx(0.5, 2, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 7200, q: 1.6, attack: 0.05, decay: 0.2, gain: 0.2 });
    tone(v, { type: "triangle", freq: 1568, to: 2093, attack: 0.03, decay: 0.3, gain: 0.05 });
    noise(v, { filter: "highpass", freq: 5200, at: 0.2, decay: 0.12, gain: 0.07 });
  }),
  danceBeat: sfx(
    0.4,
    1,
    0.3,
    (v) => tone(v, { type: "sine", freq: 1174.7, at: 0.12, decay: 0.28, gain: 0.05 }),
    0,
  ),
  danceRound: sfx(
    1.6,
    1,
    0.2,
    (v) => {
      for (const [k, freq] of [392, 493.9, 587.3, 784].entries()) pluck(v, freq, k * 0.018, 0.085);
      noise(v, { filter: "bandpass", freq: 6000, to: 2400, q: 1.2, decay: 0.28, gain: 0.1 });
    },
    0,
  ),

  // Interface.
  uiMove: {
    ...sfx(0.05, 2, 0.03, (v) => tone(v, { type: "sine", freq: 1200, decay: 0.03, gain: 0.05 }), 0),
    bus: "ui",
  },
  uiPick: {
    ...sfx(
      0.15,
      2,
      0.05,
      (v) => tone(v, { type: "triangle", freq: 880, to: 1320, decay: 0.1, gain: 0.1 }),
      0,
    ),
    bus: "ui",
  },
  /** 懸賞: the stamp comes down on the paper, and the coins ring. */
  bounty: {
    ...sfx(
      1,
      1,
      0.2,
      (v) => {
        noise(v, { filter: "lowpass", freq: 700, q: 1, decay: 0.09, gain: 0.3 });
        tone(v, { type: "sine", freq: 130, decay: 0.12, gain: 0.22 });
        for (const [k, freq] of [1568, 1976, 2349].entries())
          tone(v, { type: "triangle", freq, at: 0.16 + k * 0.07, decay: 0.16, gain: 0.07 });
      },
      0,
    ),
    bus: "ui",
  },
  /** 工匠: two strikes on the anvil, and the piece rings. */
  forge: {
    ...sfx(
      1,
      1,
      0.2,
      (v) => {
        for (const at of [0, 0.17]) {
          noise(v, { filter: "bandpass", freq: 3200, q: 2, at, decay: 0.05, gain: 0.2 });
          tone(v, { type: "triangle", freq: 1244, at, decay: 0.18, gain: 0.1 });
          tone(v, { type: "sine", freq: 2960, at, decay: 0.35, gain: 0.04 });
        }
        tone(v, { type: "sine", freq: 2093, at: 0.36, attack: 0.02, decay: 0.5, gain: 0.06 });
      },
      0,
    ),
    bus: "ui",
  },
  // 千年古森's bosses: a harp whose strings climb one after the other, and a phrase for each season.
  harpBegins: sfx(0.9, 2, 0.4, (v) => {
    for (const [k, f] of [587.3, 880].entries()) pluck(v, f, k * 0.09, 0.09);
  }),
  harpString: sfx(1, 5, 0.03, (v) => pluck(v, HARP[harpNote++ % HARP.length], 0, 0.16), 0),
  harpSnaps: sfx(0.7, 1, 0.3, (v) => {
    tone(v, { type: "sawtooth", freq: 1400, to: 180, decay: 0.3, gain: 0.09, lowpass: 3000 });
    noise(v, { filter: "highpass", freq: 3000, decay: 0.12, gain: 0.14 });
  }),
  seasonSpring: phrase([392, 493.9, 587.3, 784, 987.8], 0.13),
  seasonSummer: phrase([587.3, 784, 987.8, 1174.7, 1174.7], 0.1),
  seasonAutumn: phrase([784, 659.3, 587.3, 493.9, 440], 0.17),
  seasonWinter: phrase([440, 523.3, 440, 329.6, 293.7], 0.24),
  groveNoon: sfx(2, 1, 0.5, (v) => {
    for (const f of [293.7, 440, 587.3])
      tone(v, { type: "sine", freq: f, attack: 1.2, decay: 0.7, gain: 0.05 });
  }),
  groveGust: sfx(1.4, 2, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 380, to: 1900, q: 0.7, attack: 0.5, decay: 0.8, gain: 0.2 });
  }),
  groveRoot: sfx(0.7, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 220, to: 700, attack: 0.3, decay: 0.35, gain: 0.26 });
    tone(v, { type: "triangle", freq: 1568, to: 1244, at: 0.1, decay: 0.3, gain: 0.03 });
  }),
  saplingTrodden: sfx(0.3, 3, 0.05, (v) => {
    noise(v, { filter: "bandpass", freq: 1900, to: 700, q: 1.2, decay: 0.12, gain: 0.2 });
    tone(v, { type: "triangle", freq: 330, to: 170, decay: 0.12, gain: 0.08 });
  }),
  uiPause: {
    ...sfx(0.2, 1, 0.1, (v) => tone(v, { type: "sine", freq: 660, to: 440, decay: 0.15, gain: 0.08 }), 0),
    bus: "ui",
  },
  // 千年古森: a trunk that creaks and stretches; roots through the earth; twigs; hooves; and five voices.
  treeWake: sfx(2.2, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 58, to: 92, attack: 0.3, decay: 1.1, gain: 0.16, lowpass: 420 });
    for (const [k, freq] of [196, 293.7, 392, 587.3].entries())
      tone(v, { type: "triangle", freq, at: 0.25 + k * 0.12, attack: 0.05, decay: 1, gain: 0.08 });
    noise(v, {
      filter: "bandpass",
      freq: 2600,
      to: 4200,
      q: 0.6,
      at: 0.2,
      attack: 0.4,
      decay: 1,
      gain: 0.07,
    });
  }),
  treeRoots: sfx(0.5, 2, 0.3, (v) => {
    noise(v, { filter: "lowpass", freq: 520, to: 160, decay: 0.3, gain: 0.22 });
    tone(v, { type: "sine", freq: 92, to: 54, decay: 0.24, gain: 0.16 });
    noise(v, { filter: "bandpass", freq: 1500, q: 3, at: 0.03, decay: 0.05, gain: 0.08 });
  }),
  brambleCut: sfx(0.3, 2, 0.16, (v) => {
    for (const at of [0, 0.05, 0.11])
      noise(v, { filter: "highpass", freq: 2400, at, decay: 0.04, gain: 0.1 });
  }),
  stagRun: sfx(1.7, 1, 1, (v) => {
    for (let k = 0; k < 8; k++)
      tone(v, { type: "sine", freq: 150, to: 70, at: k * 0.17 + (k % 2) * 0.05, decay: 0.09, gain: 0.2 });
    tone(v, { type: "triangle", freq: 587.3, to: 784, attack: 0.08, decay: 0.7, gain: 0.08 });
  }),
  cryOwl: sfx(1, 1, 0.3, (v) => {
    for (const [at, decay] of [
      [0, 0.16],
      [0.3, 0.42],
    ])
      tone(v, { type: "sine", freq: 392, to: 349, at, attack: 0.04, decay, gain: 0.2 });
  }),
  cryDeer: sfx(1, 1, 0.3, (v) => {
    tone(v, {
      type: "sawtooth",
      freq: 220,
      to: 330,
      attack: 0.1,
      decay: 0.7,
      gain: 0.13,
      lowpass: 1100,
    });
  }),
  cryWolf: sfx(1.3, 1, 0.3, (v) => {
    tone(v, { type: "triangle", freq: 294, to: 587, attack: 0.16, decay: 0.3, gain: 0.13 });
    tone(v, { type: "triangle", freq: 587, to: 466, at: 0.42, attack: 0.04, decay: 0.7, gain: 0.14 });
  }),
  cryFrog: sfx(0.7, 1, 0.3, (v) => {
    for (const at of [0, 0.13, 0.26])
      tone(v, { type: "square", freq: 130, to: 175, at, decay: 0.08, gain: 0.13, lowpass: 900 });
  }),
  cryCrow: sfx(0.9, 1, 0.3, (v) => {
    for (const at of [0, 0.27]) {
      tone(v, { type: "sawtooth", freq: 620, to: 480, at, decay: 0.17, gain: 0.08, lowpass: 2400 });
      noise(v, { filter: "bandpass", freq: 1500, q: 2, at, decay: 0.16, gain: 0.16 });
    }
  }),
  // 霜嶺雪原's crowd.
  /** A war horn that breaks off. */
  wedgeBreaks: sfx(0.8, 2, 0.25, (v) => {
    tone(v, { type: "sawtooth", freq: 196, to: 131, attack: 0.04, decay: 0.42, gain: 0.13, lowpass: 900 });
    tone(v, { type: "triangle", freq: 294, to: 175, attack: 0.05, decay: 0.36, gain: 0.08 });
    noise(v, { filter: "lowpass", freq: 700, to: 200, at: 0.18, decay: 0.22, gain: 0.14 });
  }),
  /** Iron over ice, one long stroke. */
  axerGlides: sfx(0.5, 2, 0.18, (v) => {
    noise(v, { filter: "bandpass", freq: 3400, to: 1700, q: 2.4, attack: 0.07, decay: 0.32, gain: 0.07 });
  }),
  /** Iron set down on the ice, and away over it. */
  axeSlides: sfx(0.75, 2, 0.14, (v) => {
    tone(v, { type: "triangle", freq: 1240, to: 960, decay: 0.09, gain: 0.07 });
    noise(v, {
      filter: "bandpass",
      freq: 2100,
      to: 3600,
      q: 3,
      at: 0.03,
      attack: 0.05,
      decay: 0.5,
      gain: 0.09,
    });
  }),
  /** It comes off the ice, and rings. */
  axeBounce: sfx(0.6, 2, 0.1, (v) => {
    for (const [k, f] of [1480, 2217, 3110].entries())
      tone(v, { type: "triangle", freq: f, at: k * 0.012, decay: 0.3 - k * 0.07, gain: 0.07 - k * 0.015 });
    noise(v, { filter: "highpass", freq: 3800, decay: 0.12, gain: 0.12 });
  }),
  /** A pick into frozen snow, and the snow that falls after him. */
  minerDigs: sfx(0.5, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 1900, to: 700, q: 1.4, decay: 0.08, gain: 0.2 });
    noise(v, { filter: "lowpass", freq: 900, to: 260, at: 0.07, attack: 0.05, decay: 0.3, gain: 0.2 });
  }),
  /** Snow pushed aside, close under the feet. */
  minerTunnels: sfx(0.2, 2, 0.16, (v) => {
    noise(v, { filter: "bandpass", freq: 620, to: 380, q: 1.6, attack: 0.04, decay: 0.11, gain: 0.08 });
  }),
  minerUp: sfx(0.6, 2, 0.12, (v) => {
    noise(v, { filter: "lowpass", freq: 500, to: 2400, attack: 0.05, decay: 0.24, gain: 0.26 });
    tone(v, { type: "sine", freq: 95, to: 48, decay: 0.2, gain: 0.3 });
    tone(v, { type: "square", freq: 1180, at: 0.06, decay: 0.07, gain: 0.05, lowpass: 3000 });
  }),
  /** A long cold breath; the next begins before the last is over. */
  frostBreath: sfx(0.9, 2, 0.42, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 2600, q: 1.2, attack: 0.22, decay: 0.55, gain: 0.13 });
    noise(v, { filter: "highpass", freq: 5200, attack: 0.3, decay: 0.4, gain: 0.03 });
  }),
  /** The ground cracks, and ice comes up through it, block after block. */
  iceWall: sfx(0.7, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 1100, to: 160, decay: 0.3, gain: 0.32 });
    [659, 880, 740, 988, 1175].forEach((freq, k) =>
      tone(v, { type: "triangle", freq, to: freq * 1.4, at: 0.03 + k * 0.035, decay: 0.16, gain: 0.06 }),
    );
  }),
  /** Not as bright as `shatter`: this is thick. */
  iceBreak: sfx(0.45, 2, 0.08, (v) => {
    for (const f of [1319, 1760, 2349]) tone(v, { type: "triangle", freq: f, decay: 0.14, gain: 0.06 });
    noise(v, { filter: "bandpass", freq: 3200, to: 1100, q: 0.9, decay: 0.22, gain: 0.22 });
    tone(v, { type: "sine", freq: 150, to: 70, decay: 0.14, gain: 0.24 });
  }),
  iceMelt: sfx(0.4, 1, 0.4, (v) => {
    for (const [at, freq] of [
      [0, 880],
      [0.11, 1175],
      [0.19, 988],
    ])
      tone(v, { type: "sine", freq, to: freq * 0.7, at, decay: 0.08, gain: 0.05 });
  }),
  /** A hoof scrapes the frozen ground, and it snorts. */
  boarPaws: sfx(0.45, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 700, to: 1500, q: 1.5, attack: 0.04, decay: 0.1, gain: 0.16 });
    noise(v, { filter: "lowpass", freq: 520, to: 240, at: 0.16, attack: 0.03, decay: 0.18, gain: 0.2 });
  }),
  /** A squeal, and hooves that come on. */
  boarRuns: sfx(1.3, 2, 0.3, (v) => {
    tone(v, {
      type: "sawtooth",
      freq: 330,
      to: 520,
      attack: 0.05,
      decay: 0.3,
      gain: 0.12,
      lowpass: 1700,
    });
    for (let k = 0; k < 9; k++)
      tone(v, { type: "sine", freq: 105, to: 52, at: 0.06 + k * 0.115, decay: 0.08, gain: 0.24 });
    noise(v, { filter: "lowpass", freq: 420, to: 900, attack: 0.5, decay: 0.5, gain: 0.12 });
  }),
  /** Hooves push off, and wind. */
  ramHop: sfx(0.6, 2, 0.14, (v) => {
    tone(v, { type: "sine", freq: 150, to: 78, decay: 0.1, gain: 0.24 });
    noise(v, {
      filter: "bandpass",
      freq: 700,
      to: 2200,
      q: 1.2,
      at: 0.03,
      attack: 0.14,
      decay: 0.3,
      gain: 0.1,
    });
  }),
  /** Four hooves on frozen ground, close together. */
  ramLands: sfx(0.4, 2, 0.1, (v) => {
    for (const [k, at] of [0, 0.03, 0.07, 0.1].entries())
      tone(v, { type: "sine", freq: 132 - k * 14, to: 50, at, decay: 0.1, gain: 0.26 - k * 0.04 });
    noise(v, { filter: "lowpass", freq: 1500, to: 300, decay: 0.2, gain: 0.2 });
  }),
  /** Snow pressed together, turn after turn. */
  ballForms: sfx(1.3, 1, 0.5, (v) => {
    for (let k = 0; k < 4; k++)
      noise(v, {
        filter: "bandpass",
        freq: 520 - k * 60,
        to: 300,
        q: 1.4,
        at: k * 0.3,
        attack: 0.12,
        decay: 0.18,
        gain: 0.12 + k * 0.03,
      });
  }),
  /** It comes nearer, and it is heavy. */
  ballRolls: sfx(2.2, 2, 0.5, (v) => {
    noise(v, { filter: "lowpass", freq: 180, to: 340, attack: 0.7, decay: 1.4, gain: 0.34 });
    for (let k = 0; k < 7; k++)
      tone(v, { type: "sine", freq: 62, to: 44, at: 0.1 + k * 0.28, decay: 0.2, gain: 0.2 + k * 0.02 });
  }),
  ballSwallows: sfx(0.3, 3, 0.08, (v) => {
    noise(v, { filter: "lowpass", freq: 800, to: 220, decay: 0.14, gain: 0.24 });
    tone(v, { type: "sine", freq: 240, to: 90, decay: 0.12, gain: 0.16 });
  }),
  ballBursts: sfx(0.9, 2, 0.15, (v) => {
    boom(v, 1.4, 0.8);
    for (const [k, f] of [1047, 1397, 1865, 2489].entries())
      tone(v, { type: "triangle", freq: f, at: 0.03 + k * 0.03, decay: 0.18, gain: 0.045 });
    noise(v, { filter: "highpass", freq: 3000, at: 0.05, decay: 0.35, gain: 0.08 });
  }),
  /** Two fists into frozen ground. */
  bruteBeats: sfx(0.7, 2, 0.2, (v) => {
    boom(v, 1.1, 0.75);
    tone(v, { type: "sine", freq: 74, to: 36, at: 0.05, decay: 0.32, gain: 0.4 });
    noise(v, { filter: "bandpass", freq: 1600, to: 500, q: 1, at: 0.04, decay: 0.2, gain: 0.1 });
  }),
  /** Head first into the snow. */
  boarStuck: sfx(0.8, 2, 0.2, (v) => {
    noise(v, { filter: "lowpass", freq: 1500, to: 180, decay: 0.4, gain: 0.36 });
    tone(v, { type: "sine", freq: 88, to: 40, decay: 0.26, gain: 0.4 });
    tone(v, { type: "sawtooth", freq: 300, to: 150, at: 0.24, decay: 0.3, gain: 0.07, lowpass: 900 });
  }),
  // 霜嶺雪原: a brazier catches, and goes out with a hiss; the wind rises, howls, goes over in gusts, and falls.
  brazierLit: sfx(1.6, 1, 0.3, (v) => {
    noise(v, { filter: "bandpass", freq: 340, to: 900, q: 0.7, attack: 0.12, decay: 0.5, gain: 0.26 });
    noise(v, { filter: "lowpass", freq: 520, to: 260, at: 0.2, attack: 0.2, decay: 1.1, gain: 0.12 });
    for (const [k, at] of [0.18, 0.31, 0.38, 0.6, 0.86, 1.04].entries())
      noise(v, { filter: "highpass", freq: 2400 + k * 180, at, decay: 0.02, gain: 0.15 });
    tone(v, { type: "triangle", freq: 196, to: 294, at: 0.06, attack: 0.1, decay: 0.7, gain: 0.07 });
  }),
  brazierOut: sfx(0.9, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 3800, to: 1500, attack: 0.02, decay: 0.7, gain: 0.08 });
    tone(v, { type: "triangle", freq: 220, to: 130, decay: 0.4, gain: 0.05 });
  }),
  windRises: sfx(3.8, 1, 2, (v) => {
    noise(v, { filter: "bandpass", freq: 210, to: 620, q: 1.6, attack: 1.7, decay: 1.9, gain: 0.3 });
    noise(v, { filter: "bandpass", freq: 900, to: 1350, q: 7, at: 0.6, attack: 1.3, decay: 1.6, gain: 0.1 });
    // A horn far off, that somebody blows to call the others in.
    tone(v, { type: "sawtooth", freq: 147, at: 0.1, attack: 0.25, decay: 1.3, gain: 0.08, lowpass: 520 });
    tone(v, { type: "sawtooth", freq: 220, at: 0.8, attack: 0.25, decay: 1.4, gain: 0.07, lowpass: 640 });
  }),
  windHowls: sfx(3, 1, 2, (v) => {
    noise(v, { filter: "bandpass", freq: 520, to: 260, q: 1.4, attack: 0.5, decay: 2.2, gain: 0.32 });
    noise(v, { filter: "bandpass", freq: 1250, to: 760, q: 8, at: 0.1, attack: 0.6, decay: 1.9, gain: 0.13 });
    noise(v, { filter: "highpass", freq: 4600, attack: 0.4, decay: 1.6, gain: 0.03 });
  }),
  windGust: sfx(
    1.7,
    1,
    0.9,
    (v) => {
      noise(v, { filter: "bandpass", freq: 330, to: 540, q: 1.3, attack: 0.55, decay: 0.95, gain: 0.17 });
      noise(v, {
        filter: "bandpass",
        freq: 1050,
        to: 820,
        q: 8,
        at: 0.1,
        attack: 0.5,
        decay: 0.8,
        gain: 0.06,
      });
    },
    0.18,
  ),
  windFalls: sfx(2.4, 1, 2, (v) => {
    noise(v, { filter: "bandpass", freq: 460, to: 150, q: 1.2, attack: 0.15, decay: 2, gain: 0.18 });
    for (const [k, freq] of [1174.7, 880, 1318.5].entries())
      tone(v, { type: "sine", freq, at: 0.7 + k * 0.28, attack: 0.02, decay: 0.6, gain: 0.035 });
  }),
  coldBite: sfx(
    0.4,
    1,
    0.8,
    (v) => {
      noise(v, { filter: "highpass", freq: 5200, to: 3200, attack: 0.01, decay: 0.18, gain: 0.07 });
      for (const [k, freq] of [2093, 1661].entries())
        tone(v, { type: "triangle", freq, at: k * 0.05, decay: 0.2, gain: 0.03 });
    },
    0.1,
  ),
  iceSlip: sfx(
    0.34,
    3,
    0.07,
    (v) => {
      noise(v, { filter: "bandpass", freq: 2900, to: 1300, q: 2.2, attack: 0.02, decay: 0.16, gain: 0.12 });
      tone(v, { type: "sine", freq: 170, to: 80, at: 0.15, decay: 0.12, gain: 0.16 });
    },
    0.15,
  ),
  // 霜嶺雪原's bosses. 爆破大師: wood in the snow, a fuse that catches and is stamped out, powder going up.
  kegLands: sfx(0.4, 3, 0.07, (v) => {
    noise(v, { filter: "bandpass", freq: 1500, to: 600, q: 0.8, decay: 0.1, gain: 0.12 });
    tone(v, { type: "triangle", freq: 210, to: 120, at: 0.02, decay: 0.12, gain: 0.2 });
    tone(v, { type: "triangle", freq: 330, at: 0.05, decay: 0.07, gain: 0.07 });
  }),
  fuseCatches: sfx(1.3, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 2200, decay: 0.09, gain: 0.16 });
    noise(v, {
      filter: "bandpass",
      freq: 5200,
      to: 6800,
      q: 1.2,
      at: 0.08,
      attack: 0.05,
      decay: 1,
      gain: 0.1,
    });
    for (const at of [0.2, 0.31, 0.47, 0.6, 0.78])
      noise(v, { filter: "highpass", freq: 4200, at, decay: 0.025, gain: 0.1 });
  }),
  fuseOut: sfx(1.1, 1, 0.2, (v) => {
    noise(v, { filter: "highpass", freq: 5200, to: 900, decay: 0.22, gain: 0.16 });
    tone(v, { type: "sine", freq: 120, to: 70, decay: 0.1, gain: 0.2 });
    for (const [k, f] of [587.3, 880].entries()) pluck(v, f, 0.1 + k * 0.08, 0.1);
  }),
  kegHisses: sfx(0.95, 3, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 2400, to: 7800, q: 1.6, attack: 0.7, decay: 0.14, gain: 0.12 });
  }),
  barrelBlast: sfx(0.9, 3, 0.07, (v) => {
    boom(v, 2, 0.8);
    noise(v, { filter: "bandpass", freq: 1900, to: 700, q: 1.2, at: 0.02, decay: 0.12, gain: 0.2 });
    for (const [at, freq] of [
      [0.16, 520],
      [0.24, 410],
      [0.35, 610],
    ])
      tone(v, { type: "triangle", freq, to: freq * 0.7, at, decay: 0.05, gain: 0.05 });
  }),
  kegKicked: sfx(0.9, 2, 0.1, (v) => {
    tone(v, { type: "triangle", freq: 260, to: 130, decay: 0.12, gain: 0.26 });
    noise(v, { filter: "bandpass", freq: 900, q: 2, decay: 0.05, gain: 0.18 });
    for (let k = 0; k < 6; k++)
      tone(v, { type: "sine", freq: 104 + (k % 2) * 18, at: 0.12 + k * 0.1, decay: 0.07, gain: 0.14 });
  }),
  kegBackfires: sfx(1.4, 1, 0.3, (v) => {
    boom(v, 2.6, 1);
    for (const [k, f] of [392, 587.3, 784].entries()) pluck(v, f, 0.18 + k * 0.09, 0.12);
  }),
  kegRide: sfx(1.5, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 220, to: 440, attack: 0.06, decay: 0.34, gain: 0.07, lowpass: 1600 });
    for (let k = 0; k < 9; k++)
      tone(v, { type: "sine", freq: 92 + (k % 3) * 14, at: 0.3 + k * 0.11, decay: 0.09, gain: 0.17 });
    noise(v, { filter: "lowpass", freq: 260, attack: 0.3, decay: 1, gain: 0.16 });
  }),
  flareUp: sfx(1.1, 1, 0.3, (v) => {
    tone(v, { type: "sine", freq: 700, to: 2300, attack: 0.03, decay: 0.34, gain: 0.06 });
    noise(v, { filter: "bandpass", freq: 3200, q: 1.4, at: 0.34, decay: 0.09, gain: 0.16 });
    tone(v, { type: "triangle", freq: 1174.7, at: 0.36, decay: 0.6, gain: 0.05 });
  }),
  // 雷霆守望者: thunder far off and near, iron, a hum that climbs, and a hammer that whirls away and back.
  thunderFar: sfx(3.4, 1, 1, (v) => {
    noise(v, { filter: "lowpass", freq: 260, to: 70, attack: 0.35, decay: 2.6, gain: 0.42 });
    for (const [at, gain] of [
      [0.2, 0.26],
      [0.75, 0.2],
      [1.4, 0.13],
    ])
      noise(v, { filter: "lowpass", freq: 180, to: 60, at, attack: 0.08, decay: 0.7, gain });
    noise(v, { filter: "bandpass", freq: 500, to: 1300, q: 0.7, attack: 1.2, decay: 1.4, gain: 0.08 });
  }),
  thunderNear: sfx(1.6, 2, 0.12, (v) => {
    noise(v, { filter: "highpass", freq: 3000, decay: 0.05, gain: 0.22 });
    noise(v, { filter: "bandpass", freq: 1500, to: 260, q: 0.7, at: 0.03, decay: 0.24, gain: 0.32 });
    noise(v, { filter: "lowpass", freq: 340, to: 60, at: 0.1, attack: 0.04, decay: 1.2, gain: 0.34 });
    tone(v, { type: "sine", freq: 82, to: 34, at: 0.05, decay: 0.5, gain: 0.3 });
  }),
  rodLands: sfx(0.9, 3, 0.09, (v) => {
    noise(v, { filter: "lowpass", freq: 900, to: 160, decay: 0.14, gain: 0.26 });
    for (const [freq, gain] of [
      [311, 0.12],
      [823, 0.07],
      [1561, 0.04],
    ])
      tone(v, { type: "triangle", freq, decay: 0.6, gain });
  }),
  linesHum: sfx(1.5, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 58, to: 116, attack: 1.1, decay: 0.28, gain: 0.1, lowpass: 900 });
    tone(v, { type: "square", freq: 466, to: 932, attack: 1.25, decay: 0.12, gain: 0.018, lowpass: 2600 });
    tone(v, { type: "square", freq: 470, to: 948, attack: 1.25, decay: 0.12, gain: 0.018, lowpass: 2600 });
  }),
  arcRuns: sfx(0.5, 2, 0.05, (v) => {
    for (const at of [0, 0.035, 0.09])
      noise(v, { filter: "highpass", freq: 3600, at, decay: 0.03, gain: 0.16 });
    tone(v, { type: "sawtooth", freq: 1300, to: 110, decay: 0.16, gain: 0.07, lowpass: 3800 });
    noise(v, { filter: "lowpass", freq: 480, to: 90, at: 0.04, decay: 0.34, gain: 0.2 });
  }),
  rodFalls: sfx(1.1, 1, 0.2, (v) => {
    tone(v, { type: "triangle", freq: 220, to: 160, attack: 0.05, decay: 0.3, gain: 0.08 });
    noise(v, { filter: "lowpass", freq: 700, to: 140, at: 0.42, decay: 0.16, gain: 0.26 });
    tone(v, { type: "triangle", freq: 294, at: 0.42, decay: 0.4, gain: 0.12 });
    for (const [k, f] of [587.3, 880].entries()) pluck(v, f, 0.02 + k * 0.08, 0.09);
  }),
  hammerFlies: sfx(1, 1, 0.3, (v) => {
    for (let k = 0; k < 5; k++)
      noise(v, {
        filter: "bandpass",
        freq: 420,
        to: 900,
        q: 2.4,
        at: k * 0.14,
        attack: 0.06,
        decay: 0.07,
        gain: 0.3,
      });
    tone(v, { type: "sawtooth", freq: 880, to: 220, decay: 0.2, gain: 0.05, lowpass: 3000 });
  }),
  hammerTurns: sfx(0.8, 1, 0.3, (v) => {
    for (const f of [659.3, 988]) tone(v, { type: "sine", freq: f, attack: 0.05, decay: 0.6, gain: 0.07 });
  }),
  hammerCaught: sfx(0.6, 1, 0.3, (v) => {
    noise(v, { filter: "lowpass", freq: 1200, to: 300, decay: 0.07, gain: 0.26 });
    for (const f of [311, 830]) tone(v, { type: "triangle", freq: f, decay: 0.42, gain: 0.09 });
  }),
  // The storm is over: nothing for a moment, then a light that slowly swells.
  stormOver: sfx(
    4.6,
    1,
    1,
    (v) => {
      for (const [k, f] of [293.7, 440, 587.3, 740].entries())
        tone(v, { type: "sine", freq: f, at: 0.7 + k * 0.28, attack: 1.1, decay: 1.8, gain: 0.06 });
    },
    0,
  ),
  // 獸人先知: a horn of the mountains, snow that begins to run, and the whole slope.
  mountainCall: sfx(2.6, 1, 0.5, (v) => {
    tone(v, { type: "sawtooth", freq: 87.3, to: 98, attack: 0.5, decay: 1.9, gain: 0.17, lowpass: 480 });
    tone(v, { type: "sawtooth", freq: 131, to: 147, attack: 0.7, decay: 1.6, gain: 0.09, lowpass: 620 });
    noise(v, { filter: "lowpass", freq: 90, to: 240, attack: 1.8, decay: 0.7, gain: 0.3 });
  }),
  snowTrickles: sfx(0.3, 3, 0.1, (v) => {
    noise(v, { filter: "bandpass", freq: 3200, to: 1800, q: 1.1, attack: 0.02, decay: 0.16, gain: 0.05 });
  }),
  snowFront: sfx(1, 3, 0.22, (v) => {
    noise(v, { filter: "lowpass", freq: 420, to: 110, attack: 0.1, decay: 0.8, gain: 0.34 });
    noise(v, { filter: "bandpass", freq: 1500, to: 700, q: 0.6, attack: 0.08, decay: 0.4, gain: 0.1 });
  }),
  threadLost: sfx(1.2, 1, 0.3, (v) => {
    tone(v, { type: "sawtooth", freq: 147, to: 62, decay: 0.45, gain: 0.12, lowpass: 700 });
    noise(v, { filter: "highpass", freq: 5000, decay: 0.12, gain: 0.08 });
    for (const [k, f] of [587.3, 880, 1174.7].entries()) pluck(v, f, 0.06 + k * 0.07, 0.09);
  }),
  // 連環引信: wood comes down on the ground (after its hop), a boot against it, two that meet, a fuse, and
  // the bursts, which their cue tunes deeper from link to link.
  kegDrop: sfx(0.8, 2, 0.09, (v) => {
    for (const [at, loud] of [
      [0.43, 1],
      [0.55, 0.4],
    ]) {
      tone(v, { type: "triangle", freq: 205, to: 118, at, decay: 0.08, gain: 0.26 * loud });
      noise(v, { filter: "bandpass", freq: 880, q: 2.6, at, decay: 0.035, gain: 0.22 * loud });
    }
  }),
  kegKick: sfx(0.6, 2, 0.08, (v) => {
    tone(v, { type: "sine", freq: 155, to: 60, decay: 0.13, gain: 0.5 });
    noise(v, { filter: "bandpass", freq: 740, q: 2, decay: 0.05, gain: 0.32 });
    // It rumbles off over the stones.
    for (let k = 0; k < 5; k++)
      tone(v, {
        type: "triangle",
        freq: 132 - k * 9,
        to: 82,
        at: 0.1 + k * 0.085,
        decay: 0.05,
        gain: 0.15 - k * 0.024,
      });
  }),
  kegKnock: sfx(0.25, 3, 0.05, (v) => {
    tone(v, { type: "triangle", freq: 345, to: 190, decay: 0.07, gain: 0.3 });
    noise(v, { filter: "bandpass", freq: 1350, q: 3, decay: 0.03, gain: 0.26 });
  }),
  kegFuse: sfx(0.5, 2, 0.12, (v) => {
    noise(v, { filter: "highpass", freq: 4300, attack: 0.02, decay: 0.36, gain: 0.11 });
    noise(v, { filter: "bandpass", freq: 6800, to: 5200, q: 1.5, decay: 0.2, gain: 0.07 });
  }),
  kegBlast: sfx(
    1.1,
    4,
    0.04,
    (v) => {
      boom(v, 1.6, 0.9);
      // The staves crack over it, and the earth comes down again.
      noise(v, { filter: "bandpass", freq: 2000, to: 700, q: 1.2, decay: 0.07, gain: 0.3 });
      noise(v, { filter: "lowpass", freq: 640, to: 180, at: 0.24, attack: 0.05, decay: 0.42, gain: 0.12 });
    },
    0.02,
  ),
  kegBomblet: sfx(0.35, 3, 0.05, (v) => boom(v, 0.7, 0.38)),
  kegFizzle: sfx(0.6, 1, 0.3, (v) => {
    noise(v, { filter: "highpass", freq: 3000, to: 900, attack: 0.03, decay: 0.42, gain: 0.07 });
  }),
  // The last of them rolls away over the hills.
  kegEcho: sfx(2.4, 1, 0.6, (v) => {
    for (const [at, loud] of [
      [0, 1],
      [0.34, 0.6],
      [0.78, 0.34],
    ]) {
      noise(v, {
        filter: "lowpass",
        freq: 420,
        to: 70,
        at,
        attack: 0.06,
        decay: 0.8,
        gain: 0.26 * loud,
      });
      tone(v, { type: "sine", freq: 58, to: 34, at, attack: 0.04, decay: 0.7, gain: 0.3 * loud });
    }
  }),
  // 震天雷: powder shut up in iron, so the bang rings; at the last the iron itself flies whistling.
  shellBlast: sfx(0.9, 3, 0.05, (v) => {
    boom(v, 1.1, 0.6);
    for (const [freq, loud] of [
      [1180, 1],
      [1790, 0.55],
    ])
      tone(v, { type: "triangle", freq, to: freq * 0.96, decay: 0.24, gain: 0.07 * loud });
  }),
  shellBreak: sfx(1, 2, 0.2, (v) => {
    noise(v, { filter: "bandpass", freq: 3400, to: 1500, q: 1.6, decay: 0.11, gain: 0.3 });
    for (let k = 0; k < 5; k++) {
      const freq = 2100 + ((k * 7) % 5) * 330;
      const at = 0.03 + k * 0.045;
      tone(v, { type: "triangle", freq, to: freq * 0.55, at, decay: 0.2, gain: 0.05 });
      noise(v, { filter: "bandpass", freq: freq * 1.5, q: 6, at: at + 0.12, decay: 0.03, gain: 0.08 });
    }
  }),
} as const satisfies Record<string, SoundDef>;

export type SoundId = keyof typeof SOUNDS;
