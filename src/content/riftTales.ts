import type { RiftId } from "./rifts";

/** What is told of the worlds behind the rifts, for the codex (one that nobody tells of has none). */
export const RIFT_TALES: Readonly<Partial<Record<RiftId, string>>> = {
  lilliput: "他們的史書上寫著：那一天，有兩座山從天上踩了下來。",
  hunt: "獵物記得每一個獵人的臉。只有在這裡，是獵人記得牠們的背影。",
  dream: "他以為自己醒著。心火每少一簇，他在夢裡就老了一歲。",
  snowball: "雪停的時候營地都不見了，只剩一道很寬的痕跡。",
  chess: "下棋的人早就走了。棋子不知道，還在等下一步。",
  maze: "燈是迷路的人點的。鬼也是。",
  overlord: "坐上去才知道，每天都有人舉著一面破旗，走到王座前面來。",
  gates: "江邊亂石八陣。進去過的人都說，那些門是會走路的。",
  puppets: "燈一亮，影子就活了；燈一滅，誰也不記得自己演過誰。",
  ink: "畫到一半的江山不算江山。最後一筆是你自己走進去的。",
  pinball: "沒有人見過打這張台子的人。只聽說他手氣一直很差，因為彈珠會自己跑。",
  drums: "北羽、東角、南徵、西商，居中為宮。五鼓齊鳴，十萬人同時抬起了腳。",
};
