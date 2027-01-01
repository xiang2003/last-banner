import type { DrumId, VoiceId } from "../../content/music";
import { pageAt, pageOf, type Page } from "../../audio/music/page";
import type { Reading } from "../../audio/music/Sequencer";
import { el } from "../dom";

/** The roll in its own pixels: one for every semitone above the lowest bass note, and the drums beneath. */
const WIDE = 128;
const HIGH = 74;
const LOWEST = 36;
const GROUND = HIGH - 13;

const COLOURS: Readonly<Record<VoiceId, string>> = {
  organ: "#9a7ad8",
  choir: "#a8c4f0",
  strings: "#e09a58",
  brass: "#f0b848",
  reed: "#8cc474",
  flute: "#a0ecc4",
  bell: "#f2f4fa",
  glass: "#78dcec",
  harp: "#f6e48c",
  marimba: "#d09468",
  lute: "#dca844",
  bass: "#6c7cb0",
  growl: "#94648c",
};
/** From the deep ones up to the bright. */
const DRUMS: readonly DrumId[] = ["kick", "taiko", "tom", "wood", "anvil", "snare", "shaker", "hat", "crash"];
const SKIN = "#a89cb8";
const BRIGHTNESS = { ahead: 0.38, now: 1, past: 0.66 };

/** 會動的譜: four bars on a page, a colour for every instrument; each note lights up when it is played. */
export function scoreRoll(parent: HTMLElement, read: () => Reading | null): void {
  const canvas = el(parent, "canvas", "camp-score");
  canvas.width = WIDE;
  canvas.height = HIGH;
  canvas.title = "每種顏色是一種樂器";
  const g = canvas.getContext("2d");
  if (!g) return;
  // (On a phone there is hardly room for it.)
  requestAnimationFrame(() => canvas.scrollIntoView({ block: "nearest" }));
  let key = "";
  let page: Page = { steps: 1, marks: [] };
  let drawn = -1;
  const frame = () => {
    // (Turned to something else: that was it.)
    if (!canvas.isConnected) return;
    requestAnimationFrame(frame);
    const reading = read();
    if (!reading) return;
    const { no, step } = pageAt(reading);
    const { song, heat, harmony } = reading;
    const next = `${song.song.root} ${song.song.bpm} ${harmony === song.final} ${heat} ${no}`;
    if (next !== key) {
      key = next;
      page = pageOf(reading, no);
      drawn = -1;
    }
    const head = Math.floor((step / page.steps) * WIDE);
    if (head === drawn) return;
    drawn = head;
    draw(g, page, step, song.stepsPerBar);
  };
  frame();
}

function draw(g: CanvasRenderingContext2D, { steps, marks }: Page, now: number, bar: number): void {
  const x = (step: number) => Math.round((step / steps) * WIDE);
  g.globalAlpha = 1;
  g.fillStyle = "#120e1c";
  g.fillRect(0, 0, WIDE, HIGH);
  g.fillStyle = "#2c2440";
  for (let at = bar; at < steps; at += bar) g.fillRect(x(at), 0, 1, HIGH);
  g.fillRect(0, GROUND + 2, WIDE, 1);
  for (const { voice, kind, midi, at, length } of marks) {
    const lit = at > now ? "ahead" : now < at + Math.max(1, length) ? "now" : "past";
    // (The chords are the ground everybody else stands on.)
    g.globalAlpha = BRIGHTNESS[lit] * (kind === "chord" ? 0.5 : 1);
    if (kind === "drum") {
      g.fillStyle = lit === "now" ? "#fff6e0" : SKIN;
      g.fillRect(x(at), HIGH - 1 - DRUMS.indexOf(voice as DrumId), 1, 1);
      continue;
    }
    g.fillStyle = COLOURS[voice as VoiceId];
    const wide = Math.max(1, x(at + length) - x(at) - 1);
    g.fillRect(x(at), GROUND - (midi - LOWEST), wide, kind === "chord" ? 1 : 2);
    if (lit !== "now" || kind === "chord") continue;
    g.fillStyle = "#ffffff";
    g.fillRect(x(at), GROUND - (midi - LOWEST), 1, 2);
  }
  g.globalAlpha = 0.5;
  g.fillStyle = "#ffe0a0";
  g.fillRect(x(now), 0, 1, HIGH);
}
