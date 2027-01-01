import { defaultRng, type Rng } from "../util/rng";
import { SOUNDS, type Bus, type SoundId } from "./sounds";
import { VoiceLimiter } from "./VoiceLimiter";

/** Decibels to a gain factor. */
export const dbToGain = (db: number): number => Math.pow(10, db / 20);

/** Bus levels (dB): sounds go through their bus, both into the master. */
const BUS_DB: Record<Bus, number> = { sfx: -4, ui: -8 };

/** Buses → master → compressor → the context's output. */
export function createMixer(ctx: BaseAudioContext): { master: GainNode; buses: Map<Bus, GainNode> } {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.connect(comp);
  const buses = new Map<Bus, GainNode>();
  for (const bus of Object.keys(BUS_DB) as Bus[]) {
    const g = ctx.createGain();
    g.gain.value = dbToGain(BUS_DB[bus]);
    g.connect(master);
    buses.set(bus, g);
  }
  return { master, buses };
}

export interface PlayOptions {
  /** -1 (left) … 1 (right). */
  pan?: number;
  /** Extra level factor (distance falloff). */
  gain?: number;
  /** Semitones up (pitch ladders); random variation is added on top. */
  semitones?: number;
}

/**
 * The sound engine: one AudioContext, two buses (effects, interface) into a master gain and a
 * compressor that keeps big moments from clipping. Browsers only allow audio after a user gesture,
 * so the context is created by `unlock()` from the first key press or tap; before that, `play`
 * does nothing.
 */
export class Sfx {
  private ctx?: AudioContext;
  private master?: GainNode;
  private buses: ReadonlyMap<Bus, GainNode> = new Map();
  private noise?: AudioBuffer;
  private tap?: MediaStreamAudioDestinationNode;
  private readonly limiter = new VoiceLimiter();
  private volume = 0.8;
  private muted = false;
  /** Called once with the new context and the master bus: the music joins there (one volume, one mute). */
  onReady?: (ctx: AudioContext, master: AudioNode) => void;

  constructor(private readonly rng: Rng = defaultRng) {}

  /** Create or resume the audio context; call from a user gesture. */
  unlock(): void {
    if (typeof AudioContext === "undefined") return;
    if (!this.ctx) this.build(new AudioContext());
    else if (this.ctx.state !== "running") void this.ctx.resume();
  }

  /** Stop the audio clock while the page is hidden (nothing plays, nothing is computed), and go on after. */
  setHidden(hidden: boolean): void {
    if (hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  play(id: SoundId, opts: PlayOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== "running" || !this.noise) return;
    const def = SOUNDS[id];
    const now = ctx.currentTime;
    if (!this.limiter.tryStart(id, now, def.duration, def.maxVoices, def.minGap)) return;
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, opts.pan ?? 0));
    panner.connect(this.buses.get(def.bus)!);
    const vary = 1 + (this.rng() * 2 - 1) * def.vary;
    def.play({
      ctx,
      out: panner,
      t: now + 0.005,
      pitch: vary * Math.pow(2, (opts.semitones ?? 0) / 12),
      gain: opts.gain ?? 1,
      noise: this.noise,
    });
    // Let the panner go once the voice is over.
    setTimeout(() => panner.disconnect(), (def.duration + 0.3) * 1000);
  }

  /** All that is heard, for a film (null: there is no sound yet). */
  listen(): MediaStream | null {
    if (!this.ctx || !this.master) return null;
    this.tap ??= this.ctx.createMediaStreamDestination();
    this.master.connect(this.tap);
    return this.tap.stream;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyVolume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get level(): number {
    return this.volume;
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    const mixer = createMixer(ctx);
    this.master = mixer.master;
    this.buses = mixer.buses;
    const length = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = this.rng() * 2 - 1;
    this.applyVolume();
    this.onReady?.(ctx, this.master);
  }

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    // Volume is perceived logarithmically: square the slider for a natural feel.
    const target = this.muted ? 0 : this.volume * this.volume;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }
}
