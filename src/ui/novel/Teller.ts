/** The best voice on this device for reading Chinese out; none that would have to send the words elsewhere. */
export function voiceOf(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const own = voices.filter(({ lang, localService }) => localService && /^(?:zh|cmn)\b/i.test(lang));
  const liked = [/tw|hant/i, /cn|hans|sg/i, /./];
  return liked.map((kind) => own.find(({ lang }) => kind.test(lang))).find(Boolean) ?? null;
}

/** 唸: reads a chapter out, sentence by sentence, with the device's own voice. */
export class Teller {
  /** Told of every sentence as it begins (-1: it is over, or was stopped). */
  onLine: ((k: number) => void) | null = null;
  private turn = 0;

  constructor(
    /** How loud the game is (0–1). */
    private readonly loudness: () => number,
    private readonly synth: SpeechSynthesis | undefined = globalThis.speechSynthesis,
  ) {
    // (Some browsers only now go and look which voices there are.)
    this.synth?.getVoices();
  }

  get able(): boolean {
    return this.synth !== undefined && voiceOf(this.synth.getVoices()) !== null;
  }

  read(lines: readonly string[]): void {
    this.stop();
    const { synth } = this;
    const voice = synth && voiceOf(synth.getVoices());
    if (!synth || !voice) return;
    const turn = ++this.turn;
    lines.forEach((line, k) => {
      const said = new SpeechSynthesisUtterance(line);
      Object.assign(said, { voice, lang: voice.lang, rate: 0.95, volume: this.loudness() });
      said.addEventListener("start", () => this.turn === turn && this.onLine?.(k));
      if (k === lines.length - 1) said.addEventListener("end", () => this.turn === turn && this.onLine?.(-1));
      synth.speak(said);
    });
  }

  stop(): void {
    this.turn++;
    this.synth?.cancel();
    this.onLine?.(-1);
  }
}
