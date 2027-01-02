import { afterEach, describe, expect, it, vi } from "vitest";
import { Teller, voiceOf } from "./Teller";

const voice = (lang: string, localService = true) =>
  ({ lang, localService, name: lang }) as SpeechSynthesisVoice;

class Words extends EventTarget {
  volume = 1;
  constructor(readonly text: string) {
    super();
  }
}

/** A device that reads only when it is told to. */
function device(voices: readonly SpeechSynthesisVoice[]) {
  const queue: Words[] = [];
  const synth = {
    getVoices: () => [...voices],
    speak: (words: Words) => void queue.push(words),
    cancel: vi.fn<() => void>(() => void (queue.length = 0)),
  };
  return { queue, synth: synth as unknown as SpeechSynthesis, cancel: synth.cancel };
}

describe("唸", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes a voice of this device that speaks Chinese, the nearest first, and none from elsewhere", () => {
    const own = [voice("en-US"), voice("zh-HK"), voice("zh-CN"), voice("zh-TW")];
    expect(voiceOf(own)?.lang).toBe("zh-TW");
    expect(voiceOf(own.slice(0, 3))?.lang).toBe("zh-CN");
    expect(voiceOf([voice("en-US"), voice("zh-TW", false)])).toBeNull();
    expect(new Teller(() => 1, device([voice("zh-TW", false)]).synth).able).toBe(false);
  });

  it("reads sentence by sentence, as loud as the game is, and says where it is", () => {
    vi.stubGlobal("SpeechSynthesisUtterance", Words);
    const { queue, synth } = device([voice("zh-TW")]);
    const teller = new Teller(() => 0.4, synth);
    const heard: number[] = [];
    teller.onLine = (k) => heard.push(k);
    teller.read(["話說", "卻說"]);
    expect(queue.map(({ text, volume }) => [text, volume])).toEqual([
      ["話說", 0.4],
      ["卻說", 0.4],
    ]);
    for (const words of queue) words.dispatchEvent(new Event("start"));
    queue[1].dispatchEvent(new Event("end"));
    expect(heard).toEqual([-1, 0, 1, -1]);
  });

  it("is silent once it has been stopped, whatever the device still says", () => {
    vi.stubGlobal("SpeechSynthesisUtterance", Words);
    const { queue, synth, cancel } = device([voice("zh-TW")]);
    const teller = new Teller(() => 1, synth);
    teller.read(["話說", "卻說"]);
    const [first] = queue;
    const heard: number[] = [];
    teller.onLine = (k) => heard.push(k);
    teller.stop();
    first.dispatchEvent(new Event("start"));
    expect(heard).toEqual([-1]);
    expect(cancel).toHaveBeenCalledTimes(2);
  });
});
