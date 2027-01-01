import { createMixer } from "../audio/Sfx";
import { SOUNDS, type SoundId } from "../audio/sounds";
import type { Track } from "../audio/music/mood";
import { Music } from "../audio/music/Music";
import type { HeroId } from "../content/heroes";
import type { Heat } from "../content/music";

/** Objective checks of the music: the real engine, driven like the frame loop, rendered offline. */

export interface Cue {
  at: number;
  track?: Track;
  place?: string;
  /** Whose victory it is. */
  hero?: HeroId | null;
  heat?: Heat;
  duck?: boolean;
}

const RATE = 44100;
const db = (x: number): number => Math.round(200 * Math.log10(Math.max(x, 1e-9))) / 10;

/**
 * Render `seconds` of music following `cues`, through the game's mixer at volume 80% and the music's
 * default slider (the player's defaults), `frame` seconds between updates.
 */
export async function render(
  cues: readonly Cue[],
  seconds: number,
  { frame = 0.05, effects = false, volume = 0.8, musicVolume = 0.7 } = {},
) {
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * RATE), RATE);
  const { master, buses } = createMixer(ctx);
  master.gain.value = volume * volume;
  const music = new Music();
  music.connect(ctx, master);
  music.setVolume(musicVolume);
  const now = {
    track: "battle" as Track,
    place: "graveyard",
    hero: null as HeroId | null,
    heat: 0 as Heat,
    duck: false,
  };
  let next = 0;
  let cpu = 0;
  let worst = 0;
  let updates = 0;
  let peakNodes = 0;
  let peakVoices = 0;
  let dropped = 0;
  const heats: [number, number][] = [];
  const update = (t: number): void => {
    while (next < cues.length && cues[next].at <= t) Object.assign(now, cues[next++]);
    const t0 = performance.now();
    music.hero = now.hero;
    music.update(now.track, now.place, now.heat, now.duck);
    const ms = performance.now() - t0;
    cpu += ms;
    if (updates++ > 0) worst = Math.max(worst, ms);
    const s = music.stats();
    if (heats.at(-1)?.[1] !== s.heat) heats.push([t, s.heat]);
    peakNodes = Math.max(peakNodes, s.nodes);
    peakVoices = Math.max(peakVoices, s.voices);
    dropped = s.dropped;
  };
  update(0);
  for (let t = frame; t < seconds; t += frame) {
    void ctx.suspend(t).then(() => {
      update(t);
      void ctx.resume();
    });
  }
  if (effects) busyFight(ctx, buses, seconds);
  const buffer = await ctx.startRendering();
  return {
    ...analyse(buffer),
    heats,
    peakNodes,
    peakVoices,
    dropped,
    cpuMsPerSecond: cpu / seconds,
    worstUpdateMs: worst,
    buffer,
  };
}

/** A thick fight's worth of effects: hits, deaths and gems all the time, a big one now and then. */
function busyFight(ctx: BaseAudioContext, buses: ReadonlyMap<string, GainNode>, seconds: number): void {
  const noise = noiseBuffer(ctx);
  const play = (id: SoundId, t: number): void =>
    SOUNDS[id].play({ ctx, out: buses.get(SOUNDS[id].bus)!, t, pitch: 1, gain: 1, noise });
  const ids = Object.keys(SOUNDS) as SoundId[];
  for (let t = 0.1, k = 0; t < seconds - 1; t += 0.12, k++) play(ids[k % ids.length], t);
}

/** Each sound effect alone at the same settings: its peak and the RMS of its loudest 100 ms. */
export async function soundLevels(volume = 0.8) {
  const measured = (Object.keys(SOUNDS) as SoundId[]).map(async (id) => {
    const def = SOUNDS[id];
    const ctx = new OfflineAudioContext(2, Math.ceil((def.duration + 0.2) * RATE), RATE);
    const { master, buses } = createMixer(ctx);
    master.gain.value = volume * volume;
    def.play({ ctx, out: buses.get(def.bus)!, t: 0.01, pitch: 1, gain: 1, noise: noiseBuffer(ctx) });
    const a = analyse(await ctx.startRendering());
    return [id, { peak: a.peak, loudest: a.loudest }] as const;
  });
  return Object.fromEntries(await Promise.all(measured));
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const noise = ctx.createBuffer(1, RATE * 2, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** Levels in dBFS, the longest silence, the largest jump between samples, and the spectrum's shape. */
export function analyse(buffer: AudioBuffer) {
  const l = buffer.getChannelData(0);
  const r = buffer.getChannelData(1);
  let peak = 0;
  let sum = 0;
  let jump = 0;
  let jumpAt = 0;
  for (let i = 0; i < l.length; i++) {
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    sum += (l[i] * l[i] + r[i] * r[i]) / 2;
    const d = i > 0 ? Math.max(Math.abs(l[i] - l[i - 1]), Math.abs(r[i] - r[i - 1])) : 0;
    if (d > jump) {
      jump = d;
      jumpAt = i / buffer.sampleRate;
    }
  }
  const win = Math.round(buffer.sampleRate / 10);
  let loudest = 0;
  let quiet = 0;
  let longestSilence = 0;
  for (let i = 0; i + win <= l.length; i += win) {
    let s = 0;
    for (let k = i; k < i + win; k++) s += (l[k] * l[k] + r[k] * r[k]) / 2;
    const level = Math.sqrt(s / win);
    loudest = Math.max(loudest, level);
    quiet = level < 0.001 ? quiet + 0.1 : 0;
    longestSilence = Math.max(longestSilence, quiet);
  }
  const rms = db(Math.sqrt(sum / l.length));
  const { heard, ...shape } = spectrum(l, buffer.sampleRate);
  return {
    peak: db(peak),
    rms,
    /** RMS as the ear weighs it (A curve), to balance songs by. */
    loudness: Math.round((rms + heard) * 10) / 10,
    loudest: db(loudest),
    longestSilence: Math.round(longestSilence * 10) / 10,
    jump: Math.round(jump * 1000) / 1000,
    jumpAt: Math.round(jumpAt * 100) / 100,
    ...shape,
  };
}

/** Pitch classes (share of energy, C first) and octave bands from 62 Hz up (dB), by Goertzel per semitone. */
function spectrum(x: Float32Array, rate: number) {
  const chroma = Array.from({ length: 12 }, () => 0);
  const bands = Array.from({ length: 7 }, () => 0);
  let weighed = 0;
  const size = 8192;
  const hops = Math.min(60, Math.floor(x.length / size));
  for (let midi = 35; midi < 119; midi++) {
    const c = 2 * Math.cos((2 * Math.PI * 440 * Math.pow(2, (midi - 69) / 12)) / rate);
    let power = 0;
    for (let h = 0; h < hops; h++) {
      const from = Math.floor((h * (x.length - size)) / Math.max(1, hops - 1));
      let a = 0;
      let b = 0;
      for (let i = 0; i < size; i++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
        const s = x[from + i] * w + c * a - b;
        b = a;
        a = s;
      }
      power += a * a + b * b - c * a * b;
    }
    chroma[midi % 12] += power;
    bands[Math.floor((midi - 35) / 12)] += power;
    weighed += power * aWeight(440 * Math.pow(2, (midi - 69) / 12));
  }
  const total = chroma.reduce((s, v) => s + v, 0) || 1;
  return {
    /** dB the A curve takes off the whole. */
    heard: 10 * Math.log10(weighed / total + 1e-9),
    chroma: chroma.map((v) => Math.round((v / total) * 100)),
    bands: bands.map((v) => Math.round(10 * Math.log10(v / total + 1e-9))),
  };
}

/** The A curve as a power factor (1 at 1 kHz). */
function aWeight(f: number): number {
  const f2 = f * f;
  const a =
    (12194 ** 2 * f2 * f2) /
    ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return 1.585 * a * a;
}

/**
 * Clicks near a moment: the largest second difference within `span` of `at`, over the 99.9th
 * percentile of the second before it. A cut waveform stands far above the music around it.
 */
export function clickRatio(buffer: AudioBuffer, at: number, span = 0.05): number {
  const x = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const bend = (i: number): number => Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]);
  const before: number[] = [];
  for (let i = Math.max(1, Math.floor((at - 1.05) * rate)); i < (at - span) * rate; i++) before.push(bend(i));
  before.sort((a, b) => a - b);
  let worst = 0;
  const end = Math.min(x.length - 1, (at + span) * rate);
  for (let i = Math.max(1, Math.floor((at - span) * rate)); i < end; i++) worst = Math.max(worst, bend(i));
  return Math.round((worst / (before[Math.floor(before.length * 0.999)] || 1e-6)) * 10) / 10;
}
