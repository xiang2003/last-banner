import { heroDef, HERO_IDS, type HeroId } from "../heroes";
import { SONGS, type ModeId, type SongId } from "../music";
import { RIFTS, type RiftId } from "../rifts";
import { STAGE_IDS, STAGES, type StageId } from "../stages";
import { WORLD_SONGS } from "./worlds";

/** 曲譜: every song has a name, a place where it is heard, and something to listen for. */
export interface Sheet {
  name: string;
  /** Where it is played. */
  at: string;
  note: string;
}

const land = (id: StageId, name: string, note: string): Sheet => ({ name, at: STAGES[id].name, note });
const world = (id: RiftId, name: string, note: string): Sheet => ({
  name,
  at: `異界・${RIFTS[id].name}`,
  note,
});
const theme = (id: HeroId, name: string, note: string): Sheet => ({ name, at: heroDef(id).name, note });

export const SHEETS: Readonly<Record<SongId, Sheet>> = {
  graveyard: land("graveyard", "無名碑", "鐘一聲一聲，在數沒有名字的碑。"),
  abyss: land("abyss", "地火", "低音從腳底燒上來，鐵砧替它打拍子。"),
  swamp: land("swamp", "瘴雨", "蘆笛躲在霧裡，雨沒有停過。"),
  heaven: land("heaven", "天秤", "三拍子，一左一右，誰也不肯先落下。"),
  citadel: land("citadel", "舊王城", "銅管記得這座城還亮著燈的時候。"),
  forest: land("forest", "四季", "一小節五拍：樹比人多走一步。"),
  frost: land("frost", "封關雪", "風在兩個音之間很遠的地方。"),
  arena: { name: "照影", at: "鏡中擂台", note: "倒著彈也是同一首。" },
  throne: { name: "夜王", at: "換你當魔王", note: "〈無名碑〉倒過來，就是他聽見的樣子。" },
  tower: { name: "登天", at: "通天塔", note: "鐘聲往上走四步，再從頭走起。" },
  sand: { name: "落子", at: "沙盤推演", note: "擂鼓以前是落子聲，擂鼓以後換銅管來吹。" },
  raid: { name: "長夜", at: "夜襲營地", note: "還是〈營火〉，今晚換戰鼓來打。" },
  camp: { name: "營火", at: "營地", note: "沒有人在打仗的時候，是這樣的。" },
  den: { name: "鴉面", at: "賭坊", note: "黑管早就知道這把會怎麼收場。" },
  fate: { name: "路邊", at: "遠征途中", note: "有人坐在路旁。不急。" },
  lilliput: world("lilliput", "大腳印", "巨人走得很慢，他們跑得很快。"),
  hunt: world("hunt", "反過來追", "獵人的號角，這次在你手上。"),
  dream: world("dream", "他的搖籃曲", "音樂盒、踮著的腳尖，和打呼的魔王。"),
  snowball: world("snowball", "越滾越大", "一路滾下去，音符越黏越多。"),
  chess: world("chess", "將軍", "對面那一把，永遠慢你半小節。"),
  maze: world("maze", "霓虹", "機器彈的，它不會累。"),
  overlord: world("overlord", "我才是王", "他們每次出場都有這種音樂，現在輪到你。"),
  gates: world("gates", "霧中八門", "七條弦，和別人家的戰鼓。"),
  puppets: world("puppets", "燈影", "布幕後面的樂班，每個人都在趕場。"),
  ink: world("ink", "潑墨", "這一筆還沒畫完，笛子不換氣。"),
  pinball: world("pinball", "叮叮噹噹", "走路的低音，和會發亮的玻璃。"),
  commander: theme("commander", "號角", "集合。"),
  paladin: theme("paladin", "守夜", "唱到天亮，一句也不能少。"),
  blademaster: theme("blademaster", "一閃", "弦還在響，人已經不在那裡。"),
  thane: theme("thane", "爐火", "鐵砧比誰都準。"),
  banner: theme("banner", "向前", "後面的人看不見路，只看得見旗。"),
  lich: theme("lich", "不眠", "玻璃做的曲子，最好別碰。"),
  gambler: theme("gambler", "再一把", "拍子老是早到一點。"),
  sapper: theme("sapper", "引信", "燒得很急，走得不急。"),
  dancer: theme("dancer", "花步", "落腳的地方都比你想的高半步。"),
  harpist: theme("harpist", "五弦", "五個音，夠說完一生。"),
};

/** The songbook's chapters. */
export const CHAPTERS: readonly { name: string; songs: readonly SongId[] }[] = [
  { name: "戰場", songs: [...STAGE_IDS, "arena", "throne", "tower", "sand", "raid"] },
  { name: "異界", songs: Object.keys(WORLD_SONGS) as SongId[] },
  { name: "英雄", songs: HERO_IDS },
  { name: "營地與路上", songs: ["camp", "den", "fate"] },
];

const NOTES = ["C", "升 C", "D", "降 E", "E", "F", "升 F", "G", "降 A", "A", "降 B", "B"];
const MODES: Readonly<Record<ModeId, string>> = {
  major: "大調",
  minor: "小調",
  dorian: "多利安",
  phrygian: "弗里吉安",
  lydian: "利底安",
  mixolydian: "米索利地安",
};
/** 「D 小調」 */
export const keyText = (id: SongId): string => `${NOTES[SONGS[id].root % 12]} ${MODES[SONGS[id].mode]}`;
