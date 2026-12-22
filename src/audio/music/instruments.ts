import type { DrumId, VoiceId } from "../../content/music";
import { midiToHz } from "./compile";

/**
 * The band. Tuned voices are one or two oscillators playing a PeriodicWave (the timbre is in its
 * harmonics, so a note needs no filter of its own); drums are one swept oscillator or a slice of
 * noise. A note costs two or three nodes, which is what keeps this affordable on a phone.
 *
 * Every envelope starts and ends at exactly 0, so neither a start nor a stop can click.
 */

interface VoiceSpec {
  /** Strength of harmonics 1, 2, 3… */
  harmonics: readonly number[];
  attack: number;
  /** Held voices: fade-out after the note. Struck voices: seconds until silent, however long the note. */
  release: number;
  struck?: boolean;
  /** Cents between two oscillators (absent: one). */
  detune?: number;
  level: number;
}

const falling = (n: number, power: number): number[] =>
  Array.from({ length: n }, (_, k) => 1 / Math.pow(k + 1, power));

export const VOICES: Readonly<Record<VoiceId, VoiceSpec>> = {
  organ: {
    harmonics: [1, 0.6, 0.3, 0.3, 0, 0.12, 0, 0.1],
    attack: 0.18,
    release: 0.35,
    detune: 7,
    level: 0.5,
  },
  choir: {
    harmonics: [1, 0.55, 0.5, 0.25, 0.1, 0.06, 0.03],
    attack: 0.3,
    release: 0.5,
    detune: 12,
    level: 0.5,
  },
  strings: { harmonics: falling(12, 1.35), attack: 0.09, release: 0.25, detune: 10, level: 0.5 },
  brass: {
    harmonics: [0.8, 1, 0.8, 0.55, 0.4, 0.26, 0.17, 0.1, 0.06],
    attack: 0.06,
    release: 0.16,
    detune: 6,
    level: 0.45,
  },
  reed: { harmonics: [1, 0.2, 0.6, 0.15, 0.32, 0.1, 0.16, 0.05], attack: 0.06, release: 0.18, level: 0.6 },
  flute: { harmonics: [1, 0.28, 0.1, 0.04], attack: 0.07, release: 0.2, level: 0.75 },
  bell: {
    harmonics: [1, 0.1, 0.06, 0.4, 0, 0.12, 0, 0, 0.08],
    attack: 0.004,
    release: 2.2,
    struck: true,
    level: 0.8,
  },
  glass: { harmonics: [1, 0, 0.3, 0, 0.12], attack: 0.006, release: 1.6, struck: true, level: 0.8 },
  harp: {
    harmonics: [1, 0.5, 0.3, 0.18, 0.1, 0.06],
    attack: 0.004,
    release: 1.1,
    struck: true,
    level: 0.8,
  },
  marimba: {
    harmonics: [1, 0.04, 0, 0.3, 0, 0, 0, 0, 0, 0.06],
    attack: 0.003,
    release: 0.45,
    struck: true,
    level: 1,
  },
  lute: { harmonics: falling(12, 1.1), attack: 0.003, release: 0.55, struck: true, level: 0.7 },
  bass: { harmonics: [0.7, 0.7, 0.42, 0.22, 0.1, 0.05], attack: 0.012, release: 0.09, level: 0.8 },
  growl: { harmonics: falling(14, 0.95), attack: 0.01, release: 0.07, level: 0.7 },
};

interface ToneDrum {
  wave: OscillatorType;
  from: number;
  to: number;
  decay: number;
  level: number;
}
interface NoiseDrum {
  filter: BiquadFilterType;
  freq: number;
  q: number;
  decay: number;
  level: number;
}

export const DRUMS: Readonly<Record<DrumId, ToneDrum | NoiseDrum>> = {
  kick: { wave: "sine", from: 120, to: 45, decay: 0.28, level: 1 },
  taiko: { wave: "triangle", from: 150, to: 62, decay: 0.42, level: 1 },
  tom: { wave: "triangle", from: 210, to: 110, decay: 0.26, level: 0.9 },
  wood: { wave: "triangle", from: 900, to: 720, decay: 0.07, level: 1 },
  anvil: { wave: "square", from: 1480, to: 1470, decay: 0.3, level: 0.7 },
  snare: { filter: "bandpass", freq: 1900, q: 0.6, decay: 0.16, level: 1.6 },
  hat: { filter: "highpass", freq: 6500, q: 0.7, decay: 0.05, level: 1.4 },
  shaker: { filter: "bandpass", freq: 4600, q: 0.9, decay: 0.08, level: 1.6 },
  crash: { filter: "highpass", freq: 3200, q: 0.5, decay: 1.5, level: 1 },
};

/** A sounding note: what to stop and disconnect, and when it is silent. */
export interface Sounding {
  end: number;
  sources: AudioScheduledSourceNode[];
  out: GainNode;
}

/** Shared material for one audio context: the waves, made on first use, and a second of noise. */
export class Kit {
  readonly noise: AudioBuffer;
  private readonly waves = new Map<VoiceId, PeriodicWave>();

  constructor(readonly ctx: BaseAudioContext) {
    const length = Math.floor(ctx.sampleRate);
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  wave(id: VoiceId): PeriodicWave {
    let wave = this.waves.get(id);
    if (!wave) {
      const sine = Float32Array.from([0, ...VOICES[id].harmonics]);
      wave = this.ctx.createPeriodicWave(new Float32Array(sine.length), sine);
      this.waves.set(id, wave);
    }
    return wave;
  }
}

/** Envelope of a struck sound: up in `attack`, down to nothing over `decay`. */
function strike(gain: AudioParam, t: number, attack: number, decay: number, peak: number): number {
  const end = t + attack + decay;
  gain.setValueAtTime(0, t);
  gain.linearRampToValueAtTime(peak, t + attack);
  gain.exponentialRampToValueAtTime(peak * 0.002, end);
  gain.linearRampToValueAtTime(0, end + 0.01);
  return end + 0.01;
}

export function playVoice(
  kit: Kit,
  id: VoiceId,
  midi: number,
  t: number,
  seconds: number,
  velocity: number,
  to: AudioNode,
): Sounding {
  const { ctx } = kit;
  const spec = VOICES[id];
  const out = ctx.createGain();
  const peak = spec.level * velocity * (spec.detune ? 0.6 : 1);
  let end: number;
  if (spec.struck) {
    // High strings and bars die away sooner.
    end = strike(out.gain, t, spec.attack, spec.release * Math.pow(2, (69 - midi) / 24), peak);
  } else {
    const attack = Math.min(spec.attack, seconds * 0.5);
    const release = t + seconds;
    end = release + spec.release;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(peak, t + attack);
    // Sag a little while held, so long notes breathe.
    out.gain.linearRampToValueAtTime(peak * 0.75, release);
    out.gain.linearRampToValueAtTime(0, end);
  }
  const sources: OscillatorNode[] = [];
  for (let k = 0; k < (spec.detune ? 2 : 1); k++) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(kit.wave(id));
    osc.frequency.value = midiToHz(midi);
    if (spec.detune) osc.detune.value = (k - 0.5) * spec.detune;
    osc.connect(out);
    osc.start(t);
    osc.stop(end + 0.01);
    sources.push(osc);
  }
  out.connect(to);
  return { end: end + 0.01, sources, out };
}

export function playDrum(kit: Kit, id: DrumId, t: number, velocity: number, to: AudioNode): Sounding {
  const { ctx } = kit;
  const spec = DRUMS[id];
  const out = ctx.createGain();
  const end = strike(out.gain, t, 0.003, spec.decay, spec.level * velocity);
  let source: AudioScheduledSourceNode;
  if ("wave" in spec) {
    const osc = ctx.createOscillator();
    osc.type = spec.wave;
    osc.frequency.setValueAtTime(spec.from, t);
    osc.frequency.exponentialRampToValueAtTime(spec.to, t + spec.decay * 0.5);
    osc.start(t);
    source = osc;
  } else {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    src.start(t, Math.random() * 0.9);
    source = src;
  }
  source.stop(end + 0.01);
  source.connect(out);
  out.connect(to);
  return { end: end + 0.01, sources: [source], out };
}

/** The filter a noise drum's channel needs (shared by all its hits), if it is one. */
export function drumFilter(ctx: BaseAudioContext, id: DrumId): BiquadFilterNode | null {
  const spec = DRUMS[id];
  if ("wave" in spec) return null;
  const f = ctx.createBiquadFilter();
  f.type = spec.filter;
  f.frequency.value = spec.freq;
  f.Q.value = spec.q;
  return f;
}
