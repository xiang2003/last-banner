import {
  DEFEAT,
  VICTORY,
  songFor,
  type DrumId,
  type Heat,
  type Part,
  type Song,
  type VoiceId,
} from "../../content/music";
import type { HeroId } from "../../content/heroes";
import { heroLine } from "../../content/songs/heroes";
import { BARS_PER_PHRASE, compileSong, type CompiledSong } from "./compile";
import { Kit, drumFilter, playDrum, playVoice, type Sounding } from "./instruments";
import type { Track } from "./mood";
import { Sequencer, type NoteSink, type Reading } from "./Sequencer";

const dbToGain = (db: number): number => Math.pow(10, db / 20);

/**
 * The whole music bus, against the effects (−4) and the interface (−8). At the default slider the
 * music then sits around −40 dBFS, under a busy fight's effects (−38 mid-run, −30 at the boss).
 */
const MUSIC_DB = -13;
/** Notes are handed to the audio clock this many seconds ahead: a frame may stall that long unheard. */
const LOOKAHEAD = 0.4;
/** Notes sounding at once; past it new ones are dropped. */
export const MAX_VOICES = 40;
/** A song gives way to the next over this many seconds, from a beat on. */
const FADE = 0.9;
/** Under the pause menu and the drafts: a muffled, quieter version. */
const OPEN_HZ = 18000;
const DUCK_HZ = 650;
const DUCK_GAIN = 0.55;

/** One song playing: its channels (one per part), an echo, and the notes sounding on them. */
class Deck implements NoteSink {
  readonly seq: Sequencer;
  readonly sounding: Sounding[] = [];
  /** Set while it gives way: when it is silent for good. */
  silentAt = Infinity;
  dropped = 0;
  private readonly out: GainNode;
  private readonly channels: AudioNode[] = [];
  private readonly crash: AudioNode;
  /** Everything that lives as long as the deck. */
  readonly fixed: AudioNode[] = [];

  constructor(
    private readonly kit: Kit,
    to: AudioNode,
    readonly compiled: CompiledSong,
    start: number,
    heat: Heat,
    bar: number,
  ) {
    const { ctx } = kit;
    const { song } = compiled;
    this.out = this.keep(ctx.createGain());
    this.out.connect(to);
    // The music's randomness is its own (Math.random): a run's seeded streams never notice it.
    this.seq = new Sequencer(compiled, start, heat, Math.random, bar);

    // A dark echo, three quarters of a beat behind.
    const delay = this.keep(ctx.createDelay(2));
    delay.delayTime.value = (60 / song.bpm) * 0.75;
    const tone = this.keep(ctx.createBiquadFilter());
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    const again = this.keep(ctx.createGain());
    again.gain.value = 0.38;
    delay.connect(tone);
    tone.connect(again);
    again.connect(delay);
    tone.connect(this.out);

    for (const part of song.parts) {
      this.channels.push(
        this.channel(part.voice, part.kind === "drum", part.level, part.pan, part.echo, delay),
      );
    }
    this.crash = this.channel("crash", true, -20, 0, 0.2, delay);
  }

  note(index: number, midi: number, time: number, seconds: number, velocity: number): void {
    const { part } = this.compiled.parts[index];
    const to = this.channels[index];
    if (this.full(time)) return;
    this.track(
      part.kind === "drum"
        ? playDrum(this.kit, part.voice as DrumId, time, velocity, to)
        : playVoice(this.kit, part.voice as VoiceId, midi, time, seconds, velocity, to),
    );
  }

  impact(time: number): void {
    if (!this.full(time)) this.track(playDrum(this.kit, "crash", time, 1, this.crash));
  }

  /** Give way from `at` on. */
  fade(at: number): void {
    this.silentAt = at + FADE;
    this.out.gain.setValueAtTime(1, at);
    this.out.gain.linearRampToValueAtTime(0, this.silentAt);
    for (const s of this.sounding) {
      if (s.end > this.silentAt) for (const source of s.sources) source.stop(this.silentAt + 0.02);
    }
  }

  dispose(): void {
    for (const s of this.sounding) s.out.disconnect();
    this.sounding.length = 0;
    for (const node of this.fixed) node.disconnect();
  }

  private keep<T extends AudioNode>(node: T): T {
    this.fixed.push(node);
    return node;
  }

  private channel(
    voice: string,
    drum: boolean,
    level: number,
    pan: number | undefined,
    echo: number | undefined,
    delay: AudioNode,
  ): AudioNode {
    const { ctx } = this.kit;
    const gain = this.keep(ctx.createGain());
    gain.gain.value = dbToGain(level + this.compiled.song.trim);
    let end: AudioNode = gain;
    if (pan) {
      const panner = this.keep(ctx.createStereoPanner());
      panner.pan.value = pan;
      gain.connect(panner);
      end = panner;
    }
    end.connect(this.out);
    if (echo) {
      const send = this.keep(ctx.createGain());
      send.gain.value = echo;
      gain.connect(send);
      send.connect(delay);
    }
    const filter = drum ? drumFilter(ctx, voice as DrumId) : null;
    if (!filter) return gain;
    this.keep(filter).connect(gain);
    return filter;
  }

  private full(time: number): boolean {
    let n = 0;
    for (const s of this.sounding) if (s.end > time) n++;
    if (n < MAX_VOICES) return false;
    this.dropped++;
    return true;
  }

  private track(s: Sounding): void {
    this.sounding.push(s);
    s.sources[0].addEventListener("ended", () => {
      s.out.disconnect();
      const k = this.sounding.indexOf(s);
      if (k < 0) return;
      this.sounding[k] = this.sounding[this.sounding.length - 1];
      this.sounding.pop();
    });
  }
}

const compiledSongs = new Map<string, CompiledSong>();

/** The fanfare as it sounds for `hero`: the brass calls, and the answer is the first line of their theme. */
const fanfareOf = (hero: HeroId): Part[] => [
  ...VICTORY.parts.map((part): Part => (part.voice === "brass" ? { ...part, play: [1, 0] } : part)),
  heroLine(hero),
];

/**
 * The compiled song of a track. The endings borrow the key of `place`, where it was fought; and in the middle of
 * the fanfare comes the first line of `hero`'s theme.
 */
export function trackSong(track: Track, place: string, hero: HeroId | null = null): CompiledSong {
  const key =
    track === "victory" ? `${track}:${place}:${hero}` : track === "defeat" ? `${track}:${place}` : place;
  let compiled = compiledSongs.get(key);
  if (!compiled) {
    const home = songFor(place);
    const song: Song =
      track === "victory"
        ? { ...VICTORY, root: home.root, parts: hero ? fanfareOf(hero) : VICTORY.parts }
        : track === "defeat"
          ? { ...DEFEAT, root: home.root }
          : home;
    compiledSongs.set(key, (compiled = compileSong(song)));
  }
  return compiled;
}

/**
 * The background music: plays the song of what is going on (`update`, every frame) and follows its
 * heat. Songs change on a beat with a short crossfade; heat changes on a bar (Sequencer).
 *
 * It runs from the frame loop, not a timer of its own: most calls only compare two numbers, and
 * about ten times a second one hands the next step's notes to the audio clock.
 */
export class Music {
  private kit?: Kit;
  private input?: BiquadFilterNode;
  private duckGain?: GainNode;
  private level?: GainNode;
  private deck?: Deck;
  private readonly leaving: Deck[] = [];
  private track: Track = "camp";
  private place = "";
  /** Whose victory it would be (null: nobody's who has a theme). */
  hero: HeroId | null = null;
  /** In which bar the songs of this fight were left: coming back from another world, one goes on there. */
  private readonly left = new Map<CompiledSong, number>();
  private ducked = false;
  private hushed = false;
  private volume = 0.7;
  /** False while nothing could be heard anyway: no notes are made. */
  private audible = true;
  private resumed = true;

  /** Start on an audio context, playing into `out`. */
  connect(ctx: BaseAudioContext, out: AudioNode): void {
    this.kit = new Kit(ctx);
    this.level = ctx.createGain();
    this.level.gain.value = this.levelGain();
    this.level.connect(out);
    this.duckGain = ctx.createGain();
    this.duckGain.connect(this.level);
    this.input = ctx.createBiquadFilter();
    this.input.type = "lowpass";
    this.input.Q.value = 0.3;
    this.input.frequency.value = OPEN_HZ;
    this.input.connect(this.duckGain);
    this.ducked = false;
  }

  /** `volume`: the music's own slider (0–1). `heard`: false while everything is muted. */
  setVolume(volume: number, heard = true): void {
    this.volume = volume;
    const audible = heard && volume > 0;
    if (audible && !this.audible) this.resumed = true;
    this.audible = audible;
    if (this.kit) this.level!.gain.setTargetAtTime(this.levelGain(), this.kit.ctx.currentTime, 0.03);
  }

  /**
   * What should be playing now: the song of `place`, this hot; or an ending, in its key. `duck` muffles the music
   * (pause, drafts), `hush` silences it (a world with a beat of its own).
   */
  update(track: Track, place: string, heat: Heat, duck: boolean, hush = false): void {
    const { kit } = this;
    if (!kit) return;
    const now = kit.ctx.currentTime;
    if (duck !== this.ducked || hush !== this.hushed) {
      this.hushed = hush;
      this.setDuck(duck, now);
    }
    if (this.leaving.length > 0) this.dropSilent(now);
    if (!this.deck || track !== this.track || place !== this.place) this.change(kit, track, place, heat, now);
    if (!this.audible) return;
    const { seq } = this.deck!;
    if (this.resumed) {
      this.resumed = false;
      if (seq.time < now) seq.resumeAt(now + 0.05);
    }
    seq.ask(heat);
    if (seq.time < now + LOOKAHEAD) seq.advance(now, now + LOOKAHEAD, this.deck!);
  }

  /** Where in the song one is, for a page of its score (null: nothing plays). */
  reading(): Reading | null {
    return this.kit && this.deck ? this.deck.seq.reading(this.kit.ctx.currentTime) : null;
  }

  /** What is playing, for the debug handle, the preview page and measurements. */
  stats() {
    let nodes = this.kit ? 3 : 0;
    let voices = 0;
    let dropped = 0;
    for (const d of this.deck ? [this.deck, ...this.leaving] : this.leaving) {
      nodes += d.fixed.length;
      voices += d.sounding.length;
      dropped += d.dropped;
      for (const s of d.sounding) nodes += s.sources.length + 1;
    }
    return {
      track: this.track,
      place: this.place,
      heat: this.deck?.seq.heat ?? 0,
      bar: this.deck?.seq.bar ?? 0,
      voices,
      nodes,
      dropped,
    };
  }

  private change(kit: Kit, track: Track, place: string, heat: Heat, now: number): void {
    const next = trackSong(track, place, this.hero);
    const fights = track === "battle" && this.track === "battle";
    this.track = track;
    this.place = place;
    if (!fights) this.left.clear();
    // (The land one has just looked at on the map: its song goes on.)
    if (this.deck?.compiled === next) return;
    let start = now + 0.1;
    if (this.deck) {
      if (fights) this.left.set(this.deck.compiled, this.deck.seq.bar);
      // Muted or stalled, the old song's grid is behind the clock; beatAfter still lands on it.
      start = this.deck.seq.beatAfter(start);
      this.deck.fade(start);
      this.leaving.push(this.deck);
    }
    const bar = Math.ceil((this.left.get(next) ?? 0) / BARS_PER_PHRASE) * BARS_PER_PHRASE;
    this.deck = new Deck(kit, this.input!, next, start, heat, bar);
  }

  private dropSilent(now: number): void {
    for (let k = this.leaving.length - 1; k >= 0; k--) {
      if (now < this.leaving[k].silentAt + 0.05) continue;
      this.leaving[k].dispose();
      this.leaving.splice(k, 1);
    }
  }

  private setDuck(duck: boolean, now: number): void {
    this.ducked = duck;
    this.input!.frequency.setTargetAtTime(duck ? DUCK_HZ : OPEN_HZ, now, 0.12);
    this.duckGain!.gain.setTargetAtTime(this.hushed ? 0 : duck ? DUCK_GAIN : 1, now, 0.12);
  }

  private levelGain(): number {
    // Squared like the main volume, for a natural slider.
    return dbToGain(MUSIC_DB) * this.volume * this.volume;
  }
}
