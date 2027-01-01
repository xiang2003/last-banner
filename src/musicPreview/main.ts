import { createMixer } from "../audio/Sfx";
import type { Track } from "../audio/music/mood";
import { Music } from "../audio/music/Music";
import type { Heat, SongId } from "../content/music";
import { CHAPTERS, SHEETS } from "../content/songs/book";
import { clickRatio, render, soundLevels } from "./measure";

/**
 * A page to listen to every song at every heat, with the game's own engine. Dev and review only: the
 * game does not load it and the build leaves it out. The console's `musicLab` measures renders.
 */

declare global {
  interface Window {
    musicLab: {
      render: typeof render;
      soundLevels: typeof soundLevels;
      clickRatio: typeof clickRatio;
      music: Music;
    };
  }
}

let track: Track = "battle";
let place: SongId = "graveyard";
let heat: Heat = 0;
let duck = false;
let ctx: AudioContext | undefined;
const music = new Music();
window.musicLab = { render, soundLevels, clickRatio, music };

const controls = document.getElementById("controls")!;
const status = document.getElementById("status")!;

/** Every row shows what is chosen (songs stand in several). */
const shows: (() => void)[] = [];

function row<T>(
  label: string,
  choices: readonly (readonly [string, T])[],
  get: () => T,
  set: (v: T) => void,
) {
  const line = controls.appendChild(document.createElement("div"));
  line.className = "row";
  line.appendChild(document.createElement("span")).textContent = label;
  const buttons = choices.map(([text, value]) => {
    const b = line.appendChild(document.createElement("button"));
    b.textContent = text;
    b.addEventListener("click", () => {
      set(value);
      start();
      for (const show of shows) show();
    });
    return b;
  });
  const show = () =>
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(choices[k][1] === get())));
  shows.push(show);
  show();
}

function start(): void {
  if (ctx) return;
  ctx = new AudioContext();
  const { master } = createMixer(ctx);
  master.gain.value = 0.64;
  music.connect(ctx, master);
  setInterval(() => {
    music.update(track, place, heat, duck);
    const s = music.stats();
    status.textContent = `戰況 ${s.heat}　第 ${s.bar + 1} 小節　同時 ${s.voices} 個音　${s.nodes} 個節點`;
  }, 50);
}

row<Track>(
  "場合",
  [
    ["平常", "battle"],
    ["勝利", "victory"],
    ["戰敗", "defeat"],
  ],
  () => track,
  (v) => (track = v),
);
for (const { name, songs } of CHAPTERS)
  row(
    name,
    songs.map((id) => [`${SHEETS[id].name}（${SHEETS[id].at}）`, id] as const),
    () => place,
    (v) => (place = v),
  );
row<Heat>(
  "戰況",
  [
    ["平靜 0", 0],
    ["1", 1],
    ["升溫 2", 2],
    ["高漲 3", 3],
    ["精英 4", 4],
    ["最終首領 5", 5],
  ],
  () => heat,
  (v) => (heat = v),
);
row(
  "壓低",
  [
    ["關", false],
    ["開（暫停／選卡）", true],
  ],
  () => duck,
  (v) => (duck = v),
);
