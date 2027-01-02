import { inWords, type Ending, type MomentId } from "./chronicle";
import type { HeroId } from "./heroes";
import type { StageId } from "./stages";

/**
 * 殘旗演義: how the storyteller writes a run down, as one 回 of a novel of the old kind. Only words live here, all
 * written for this game; meta/novel.ts puts them together from what the chronicle has seen.
 */
export const NOVEL_NAME = "殘旗演義";

/** So many 回 make a volume, and as many are kept. */
export const VOLUME = 120;

/** 第十二回, and the volume it stands in. */
export const chapterName = (n: number): string => `第${inWords(n)}回`;
export const volumeName = (n: number): string => `卷${inWords(Math.floor((n - 1) / VOLUME) + 1)}`;

/** What is told of: which moment, whom or what it was about, and when (s). */
export interface Deed {
  id: MomentId;
  who: string;
  at: number;
}

/** What a run was, where it was none of a battlefield's own. */
export type NovelWay = "march" | "arena" | "throne" | "tale" | "sand" | "raid";

/** 詩曰: four lines for every land, and for every other way. */
export const VERSES: Readonly<Record<StageId | NovelWay, readonly [string, string, string, string]>> = {
  graveyard: ["月冷荒碑草不生", "夜深猶有舊兵行", "一旗插在無人處", "喚得千魂起姓名"],
  abyss: ["地裂千尋火作河", "腳邊俱是舊干戈", "英雄莫道前程熱", "燒盡浮名剩幾何"],
  swamp: ["瘴雨連天蘆葦黃", "一泥一步一思量", "誰家鼓笛霧中起", "不是迎人是送殤"],
  heaven: ["雲階萬級到天門", "羽翼光中不見人", "若問人間公道事", "旗桿長短自平均"],
  citadel: ["舊日王城燈火稀", "石階猶記馬蹄飛", "故人盡在牆陰立", "只認旌旗不認衣"],
  forest: ["春去秋來一夜間", "樹移人影過空山", "林深莫問歸時路", "花落旗頭已四番"],
  frost: ["風雪封關不見關", "長城萬里白漫漫", "爐邊一夜思春信", "寄在旗尖不肯還"],
  march: ["一程山水一程塵", "路上相逢盡路人", "識得此旗休問姓", "明朝又是別家春"],
  arena: ["鏡裡相逢是故人", "一招一式總非真", "勝他容易勝伊難", "伊是當年未老身"],
  throne: ["高座寒時燭影長", "一生閱盡少年郎", "今宵又有敲門者", "且試他家旗幾張"],
  tale: ["舊事從來說不完", "燈花落處夜將殘", "英雄也有無名日", "一頁翻時一度寒"],
  sand: ["一盤沙上定山河", "落子無聲勝負多", "莫笑先生唯動口", "十年兵法此中磨"],
  raid: ["營火三更照鐵衣", "誰人踏月叩柴扉", "家中自有家中將", "不許烽煙過此籬"],
};

/** 話說: where it begins. */
export const OPENINGS: Readonly<Record<StageId | NovelWay, string>> = {
  graveyard: "話說那亡者墓園，月色如水，碑石成行，土裡的人卻一個也不曾睡著。",
  abyss: "話說地底深淵，熔岩作河，黑煙蔽日，尋常人走到洞口，鬍鬚先就捲了。",
  swamp: "話說毒沼一帶，瘴雨終年不絕，路是軟的，水是綠的，蘆葦叢中時時有人吹笛。",
  heaven: "話說天穹之門懸在雲上，階長萬級，守門的生著翅膀，卻從不放人過去。",
  citadel: "話說這座舊王城，當年何等繁華，如今城頭的火把還亮著，點火的早已不是活人。",
  forest: "話說有一座林子，四季只在一夜之間輪轉，樹走得比人還快。",
  frost: "話說北地有一道雪關，風從早颳到晚，守關的凍成了冰，兀自不肯下崗。",
  march: "話說天下未定，一支人馬扛著半面舊旗，離了營地，迤邐往前路去。",
  arena: "話說鏡中有座擂台，四面看客坐得滿滿當當，台上只有一條規矩：站著的說話。",
  throne: "話說魔王高坐寶座，燭火忽明忽暗，門外腳步聲響，又是一個不怕死的來了。",
  tale: "看官聽說，這一回不表今日，單表許多年前的一樁舊事。",
  sand: "話說營中閒來無事，說書先生搬出一張沙盤，笑道：「小將軍，可敢擺上一陣？」",
  raid: "話說這一夜營中早早安歇，唯有營火未熄。忽聽圍牆外人聲鼎沸，當日的手下敗將，竟一齊尋上門來。",
};

/** Who comes, after that. */
export const ENTRANCES: Readonly<Record<HeroId, string>> = {
  commander: "為首一將，披甲按劍，身後一聲令下，步伍齊整，鴉雀無聲。",
  paladin: "來的是一位聖騎士，銀甲未卸，錘頭還帶著昨日的泥。",
  blademaster: "只見一人緩步而來，刀未出鞘，路旁的草先就低了一低。",
  thane: "只聽得雷聲隱隱，卻是一條大漢，提著打鐵的錘子，當先大步而來。",
  banner: "來人手裡沒有長兵，只扛著一面殘旗，旗到之處，人人都往前走。",
  lich: "寒氣一至，地上先結了一層薄霜，霜上走來一人，衣角不動，腳下無聲。",
  gambler: "來人手裡拋著兩顆骰子，笑嘻嘻道：「諸位，今日且看誰的手氣好。」",
  sapper: "一股硝煙先到，人卻在後頭，腰間叮叮噹噹掛滿了火藥，走得不慌不忙。",
  dancer: "但見劍光一轉，花瓣落了一地，眾人揉眼看時，那人已到了陣前。",
  harpist: "先聞得幾聲弦響，清清冷冷，而後才見一人抱琴而來，也不通名姓。",
};

type Said = (who: string, hero: string) => string;

/** 卻說: every deed, in as many ways as it is told of at most in one 回: none of them is used twice. */
export const TELLINGS: Readonly<Partial<Record<MomentId, readonly Said[]>>> = {
  boss: [
    (who) => `忽聽得一聲怪嘯，塵土開處，${who}攔在當路。`,
    (who) => `正殺之間，只見${who}撥開眾人，大步而來。`,
    (who) => `說時遲，那時快，${who}已到面前。`,
  ],
  slain: [
    (who, h) => `${h}更不打話，搶將進去，只一個照面，便將${who}斬於旗下。`,
    (who, h) => `兩下裡鬥了數十回合，${who}氣力不加，被${h}覷個破綻，一擊了帳。`,
    (who) => `${who}大叫一聲，倒地不起，眾軍齊聲吶喊，聲震四野。`,
  ],
  duel: [
    (who, h) => `${who}喝道：「敢與我單挑麼？」${h}笑道：「有何不敢！」兩邊軍士都退開一箭之地。`,
    (who, h) => `${who}不服，定要一個對一個。${h}把旗往地上一插，挺身便上。`,
  ],
  beaten: [
    (who) => `鬥到分際，${who}兵器脫手，長嘆一聲：「罷了！」`,
    (who) => `不上三十合，${who}敗下陣來，心服口服。`,
  ],
  joined: [
    (who, h) => `${h}親手扶起，${who}納頭便拜，帳下自此又添一員降將。`,
    (who) => `${who}拾回兵器，一言不發，站到了旗後。`,
  ],
  ride: [
    (who, h) => `路旁伏著一頭${who}，見人不去。${h}翻身跨上，正是如虎添翼。`,
    (who, h) => `${h}一躍上了${who}的背，來去如風，眾軍都看得呆了。`,
  ],
  steed: [(who) => `危急之間，只聽蹄聲大作，${who}從斜刺裡衝來，馱起主人便走。`],
  colossus: [
    (who, h) => `${h}舉旗一招，眾軍齊聲應和，合作一處，化成頂天立地一尊${who}！`,
    (who) => `霎時金光萬道，千軍萬馬都不見了，只見一尊${who}立在當中。`,
  ],
  rift: [
    (who, h) => `路邊忽然裂開一道縫。${h}探頭一望，腳下一空，竟到了「${who}」。`,
    (who, h) => `也是合當有事，${h}一步踏錯，走進「${who}」裡去，另有一番天地，此處不表。`,
  ],
  painted: [(who, h) => `${h}提起筆來，把一片白紙畫成了${who}江山，擲筆大笑。`],
  omen: [
    (who) => `但見天色驟變，竟降下「${who}」之兆，敵我皆驚。`,
    (who) => `掌書的老卒抬頭一看，失聲道：「此乃${who}也！」話猶未了，異象已成。`,
  ],
  ploy: [
    (who, h) => `原來敵陣中有個軍師，布下「${who}」之計，卻被${h}一眼識破，將計就計。`,
    (who, h) => `敵陣中使出一條「${who}」。${h}哈哈大笑：「此計瞞得過誰？」`,
  ],
  fusion: [
    (who, h) => `${h}福至心靈，把兩般武藝合作一路，名喚「${who}」。`,
    (who) => `打到酣處，忽然悟出一招，正是「${who}」，當者披靡。`,
  ],
  evolve: [() => "手中兵器錚然一響，通體生光，已非舊時模樣。", () => "那兵器飲足了戰塵，到此方顯出真形。"],
  rival: [
    () => "真個是冤家路窄，前番的宿敵又攔在路上。",
    (_, h) => `只見一人立在當路，正是上回取過${h}性命的那一個。`,
  ],
  avenged: [
    (_, h) => `仇人相見，分外眼紅。這一回${h}再不容情，把舊恨一筆勾銷。`,
    (_, h) => `宿敵伏誅，${h}仰天長嘯，胸中一口惡氣方才出了。`,
  ],
  legacy: [
    (who, h) => `半途見一面舊旗倒在塵埃，正是${who}當日所遺。${h}扶將起來，迎風一展。`,
    (who, h) => `${h}拾起${who}的殘旗，默立半晌，扛在肩上一同前行。`,
  ],
  secret: [
    (_, h) => `眾人只顧廝殺，${h}卻看出地上機關，依次解開，取得一件奇物。`,
    () => "你道那石頭為何發光？原來底下藏著前人的東西，至此方見天日。",
  ],
  tower: [(_, h) => `抬頭見一座高塔，直入雲霄，名曰通天塔。${h}道：「來都來了。」拾級而上。`],
  feat: [
    (who, h) => `${h}一招使出，敵軍應聲倒了${who}人，旁人看得舌頭也縮不回去。`,
    (who) => `只聽一片聲響，一霎眼間，${who}人盡皆倒地。`,
  ],
  chain: [(who) => `火藥桶一個引著一個，足足響了${who}聲，半邊天都紅了。`],
  chord: [(who, h) => `${h}${who}弦齊撥，聲如裂帛，當先的幾個先就站不住了。`],
  crowd: [
    () => "場邊看客轟然喝采，鞋帽丟了一地。",
    () => "看台上的人都站到了凳子上，一時采聲如雷。",
    () => "滿場看客齊聲叫好，連賣酒的也忘了收錢。",
  ],
  mirror: [(_, h) => `最後一面鏡子裡走出一個人來，眉眼兵器，與${h}一般無二。`],
  master: [
    (who) => `魔王見手下不濟，推開寶座，${who}親自出馬。`,
    (who) => `殿後一聲長吼，${who}撞破大門，直撲來人。`,
    (who) => `座上的影子忽然立起身來，化作${who}，一步跨到階下。`,
  ],
  art: [
    (who) => `魔王念動真言，使出「${who}」，地動山搖。`,
    (who) => `座上一聲冷笑，「${who}」應手而來。`,
    (who) => `魔王把袖一拂，殿中風起，正是一招「${who}」。`,
  ],
  snared: [
    () => "來人一腳踩空，跌進陷坑，魔王在座上撫掌大笑。",
    () => "地板一響，來人連人帶兵翻落坑中，半晌爬不上來。",
  ],
  bitten: [
    () => "來人喜孜孜去開寶箱，那箱子卻張開口來，一口咬住。",
    () => "也是貪心作怪，來人伸手去掀箱蓋，早被咬得連退數步。",
  ],
  brink: [
    (_, h) => `${h}渾身是血，只剩一口氣在，兀自死死攥住旗桿。`,
    (_, h) => `此時性命只在呼吸之間，${h}咬緊牙關，硬是撐了過來。`,
  ],
  chance: [
    (who) => `行到半路，遇著一樁奇事，喚作「${who}」，各位看官若問究竟，容後再表。`,
    (who) => `又走一程，恰逢「${who}」，少不得耽擱了些時候。`,
  ],
  broken: [
    (who, h) => `${h}依圖擺布，一聲鼓響，把${who}破得七零八落。`,
    (who) => `先生布下${who}，鼓聲未歇，已被殺得首尾不能相顧。`,
    (who, h) => `${who}擺將開來，${h}看了半晌，只挪動一枚木子，那陣便從中間斷作兩截。`,
    (who) => `輪到${who}，先生捻鬚道：「此陣當年困住過十萬人。」話猶未了，陣腳已自亂了。`,
    (who, h) => `${h}指著${who}道：「破綻在此。」一通鼓過，沙上果然只剩自家的旗。`,
    (who) => `${who}原是先生得意之作，不料幾聲鼓罷，片甲不留。`,
  ],
  starred: [
    (who) => `${who}練成三星精銳，往陣中一站，對面先自氣餒。`,
    (who) => `${who}歷了許多陣仗，至此身掛三星，一個當得十個。`,
    (who) => `眾人看時，${who}已是三星打扮，盔甲鮮明，與從前大不相同。`,
  ],
  ruin: [
    (who) => `一聲呼喊，${who}已被踏平，火光裡只剩半截木樁。`,
    (who) => `顧得東來顧不得西，${who}也教人推倒了。`,
    (who) => `牆上一聲驚呼，回頭看時，${who}已塌了半邊。`,
    (who) => `火光沖天處，原來是${who}失守，守的人邊打邊退。`,
  ],
  routed: [
    (_, h) => `${h}直取中軍，頭目應聲而倒，餘眾發一聲喊，各自逃命。`,
    (_, h) => `${h}一擊放倒為首的，其餘的你看我、我看你，掉頭便走。`,
  ],
  carried: [
    (_, h) => `${h}力竭倒地，眾人搶上前來，抬到營火旁邊。火光一照，那雙眼又睜開了。`,
    (_, h) => `眼看${h}倒了下去，幾雙手一齊拖回火邊，灌下半碗熱湯，這才緩過一口氣來。`,
  ],
};

/** What joins one deed to the next: before a name, and before anything else, where one goes along and where not. */
export const NAMED_LINKS = ["卻說", "且說", "只見"] as const;
export const ROAD_LINKS = [
  "不多時，",
  "行不數里，",
  "又鬥了一陣，",
  "轉過一處山坳，",
  "如此又殺了一程，",
] as const;
export const ROOM_LINKS = ["不多時，", "又鬥了一陣，", "只一盞茶的工夫，", "燭花爆了一爆，"] as const;

/** How it ends; `time` and `kills` in words. */
export const CLOSINGS: Readonly<
  Record<Ending, readonly ((hero: string, time: string, kills: string) => string)[]>
> = {
  won: [
    (_, time, kills) => `這一場廝殺，足足${time}，斬敵${kills}人。殘旗插處，四下裡再無一個敢應聲。`,
    (h, time, kills) => `${time}之間，斬敵${kills}人。${h}把旗往高處一插，風過處，獵獵有聲。`,
  ],
  lost: [
    (h, time, kills) => `可惜${h}苦戰${time}，斬敵${kills}人，終究寡不敵眾，旗倒處猶自不肯鬆手。`,
    (h, time, kills) => `正是好漢難敵四手。${time}過去，斬了${kills}人，${h}到底倒在旗下。`,
  ],
  home: [
    (h, time, kills) => `${h}看看天色，道：「今日且到此處。」算來不過${time}，斬敵${kills}人，鳴金收兵。`,
  ],
};

/** 正是: two lines to shut the book with. */
export const COUPLETS: Readonly<Record<Ending, readonly (readonly [string, string])[]>> = {
  won: [
    ["千軍散盡煙塵裡", "一面殘旗向晚風"],
    ["不是英雄偏得勝", "只緣旗下有同袍"],
    ["今朝且把刀兵歇", "明日山河又一程"],
    ["莫道旗殘無顏色", "幾回紅過夕陽天"],
  ],
  lost: [
    ["旗倒猶聞風獵獵", "人歸還見月彎彎"],
    ["莫將成敗論高下", "再拾殘旗問九天"],
    ["一寸丹心埋不得", "春來又長舊旗邊"],
  ],
  home: [
    ["留得青山旗在手", "他年再會未為遲"],
    ["見好便收真本事", "歸來營火正溫時"],
  ],
};

/** And what one is to wonder about till next time. */
export const WONDERS: Readonly<Record<Ending, readonly ((hero: string) => string)[]>> = {
  won: [() => "畢竟前頭又有何人攔路", () => "畢竟這面旗還要插到何處"],
  lost: [(h) => `畢竟${h}性命如何`, () => "畢竟何人來拾這面旗"],
  home: [(h) => `畢竟${h}幾時再出營門`],
};
export const NEXT_TIME = "，且聽下回分解。";

/** One half of a 回目. */
export type Half = (who: string, hero: string) => string;

/** 回目, the first half where a battlefield was fought over: who, and what about `place`. */
export const FIRST_HALVES: readonly ((hero: string, place: string) => string)[] = [
  (h, p) => `${h}大鬧${p}`,
  (h, p) => `${h}獨闖${p}`,
  (h, p) => `${h}夜走${p}`,
  (h, p) => `${h}扛旗入${p}`,
  (h, p) => `${h}單騎闖${p}`,
  (h, p) => `${h}提兵夜襲${p}`,
  (h, p) => `${h}笑談間過${p}`,
];
/** …and where no such half fits the other. */
export const BARE_HALVES: readonly ((hero: string) => string)[] = [
  (h) => `${h}出馬`,
  (h) => `${h}扛大旗`,
  (h) => `${h}再舉殘旗`,
  (h) => `${h}一怒動刀兵`,
  (h) => `${h}旗到處誰敢擋`,
  (h) => `${h}帶一隊好漢出營`,
];

/**
 * …and the second half: by the best that was done there. Both halves of a 回目 are of one length, so there are
 * several for everything.
 */
export const SECOND_HALVES: Readonly<Partial<Record<MomentId, readonly Half[]>>> = {
  slain: [
    (who) => `${who}授首`,
    (who) => `一戰斬${who}`,
    (who) => `萬軍中斬${who}`,
    (who) => `${who}命喪旗下`,
    (who) => `陣前取${who}首級`,
    (who) => `三通鼓罷斬了${who}`,
    (who) => `眾目睽睽之下斬${who}`,
  ],
  colossus: [
    (who) => `萬軍化身${who}`,
    (who) => `眾軍合體作${who}`,
    (who) => `千人同心化${who}`,
    (who) => `一聲號令化作${who}`,
    (who) => `千軍萬馬合成一${who}`,
  ],
  avenged: [
    () => "了卻前番恩怨",
    () => "舊恨今朝一筆勾",
    () => "仇人相見分外眼紅",
    () => "宿敵當前一劍了恩仇",
    () => "冤家路窄報了一箭之仇",
    () => "殘旗之下把舊帳算得分明",
  ],
  legacy: [
    (who) => `重舉${who}遺旗`,
    (who) => `扶起${who}舊時旗`,
    (who) => `道旁拾得${who}殘旗`,
    (who) => `替${who}把殘旗再扛起`,
  ],
  joined: [
    (who) => `義釋${who}`,
    (who) => `旗下收${who}`,
    (who) => `${who}拜服歸降`,
    (who) => `${who}解甲投旗下`,
    (who) => `不打不相識收${who}`,
  ],
  ride: [
    (who) => `翻身上${who}`,
    (who) => `降得${who}作馬`,
    (who) => `${who}背上逞威風`,
    (who) => `騎著${who}踏破敵營`,
  ],
  ploy: [
    (who) => `識破${who}`,
    (who) => `一眼看穿${who}`,
    (who) => `將計就計破${who}`,
    (who) => `笑軍師空使${who}計`,
    (who) => `哈哈一笑破了${who}計`,
  ],
  rift: [
    (who) => `誤入${who}`,
    (who) => `夢裡到${who}`,
    (who) => `一步踏進${who}`,
    (who) => `腳下一空到${who}`,
    (who) => `一跤跌進${who}中去`,
  ],
  tower: [
    () => "夜登通天塔",
    () => "通天塔上摘星辰",
    () => "一座高塔直入雲霄",
    () => "登上高塔回頭看天下",
    () => "一層一層登上青天高處",
    () => "通天塔上看盡了萬里江山",
  ],
  omen: [
    (who) => `天降${who}`,
    (who) => `老卒驚呼${who}`,
    (who) => `半空裡忽見${who}`,
    (who) => `眾人抬頭但見${who}`,
  ],
  feat: [
    (who) => `一招倒${who}人`,
    (who) => `彈指間${who}人倒`,
    (who) => `一霎眼掃落${who}人`,
    (who) => `說話間放倒了${who}人`,
  ],
  mirror: [
    () => "自家打了自家人",
    () => "末一場原來是自己",
    () => "打到末了對手是自己",
    () => "鏡中走出一個一般的人",
    () => "末一場贏的是鏡外那一個",
  ],
  crowd: [
    () => "滿堂喝采聲如雷",
    () => "看客鞋帽丟了滿地",
    () => "滿場看客站起一大半",
    () => "看客喝采喝得啞了喉嚨",
    () => "滿堂看客忘了手中那杯茶",
  ],
  felled: [
    () => "座上人只笑不言",
    () => "階前空留半截斷劍",
    () => "燭影搖紅處葬了英雄",
    () => "一步只差便到寶座前頭",
    () => "萬級石階空把英雄誤盡了",
  ],
  dawn: [
    () => "天光照破魔王膽",
    () => "硬生生撐到了天明",
    () => "五更雞唱散了滿殿妖",
    () => "把一夜熬到了東方發白",
    () => "曙光裡寶座上空空如也了",
  ],
  risen: [
    () => "寶座空空燭火殘",
    () => "撲了個空只見冷燭",
    () => "座上人不知去了何方",
    () => "寶座空空魔王不知去向",
    () => "殿上只剩一盞半明的殘燈",
  ],
  swept: [
    () => "十面埋伏也枉然",
    () => "說書人收了驚堂木",
    () => "把古來名陣破個乾淨",
    () => "十個陣法破得一個不剩",
    () => "說書人翻爛兵書也沒了招",
  ],
  broken: [
    (who) => `大破${who}`,
    (who) => `鼓聲裡破${who}`,
    (who) => `一通鼓罷破${who}`,
    (who) => `撥動三軍破了${who}`,
  ],
  routed: [
    () => "五更天擒王退敵",
    () => "一擊退了滿營賊寇",
    () => "擒了賊王散了眾小鬼",
    () => "五更天裡把賊首打翻地",
    () => "賊首一倒群魔各自逃生去",
  ],
  daybreak: [
    () => "營火一夜到天明",
    () => "眾好漢守到天光亮",
    () => "一堆營火燒到了天明",
    () => "眾好漢齊心保住一堆火",
    () => "一堆營火照著眾人到天明",
  ],
  firedead: [
    () => "營火三更忽熄滅",
    () => "一陣狂風吹滅營火",
    () => "火熄處只剩半截殘旗",
    () => "滿營好漢守不住一堆火",
    () => "一堆營火終究熬不到天明",
  ],
  told: [
    (who) => `說盡當年${who}`,
    (who) => `一回書說完${who}`,
    (who) => `一壺酒說到${who}處`,
    (who) => `才曉得什麼叫做${who}`,
    (who) => `說到${who}滿座不作一聲`,
    (who) => `一段${who}聽得滿座都落淚`,
  ],
  untold: [
    () => "說到一半燈先滅",
    () => "話到嘴邊又嚥回去",
    () => "說不下去只把酒來斟",
    () => "故事說了一半天色已明",
    () => "說到要緊處偏又不肯再說",
  ],
};

/** …or, when nothing of it fits: by how it ended, one for every length. */
export const PLAIN_HALVES: Readonly<Record<Ending, readonly string[]>> = {
  won: [
    "殘旗高掛",
    "一旗定乾坤",
    "殘旗立到天明",
    "一面殘旗立晚風",
    "萬馬千軍不敢應聲",
    "殘旗插在千軍萬馬中",
    "手把殘旗直上最高處來",
    "眾好漢齊心保得一面殘旗",
    "說什麼千軍萬馬不過一陣風",
    "一面殘旗立在千軍萬馬當中央",
  ],
  lost: [
    "旗倒塵埃",
    "英雄折半旗",
    "旗倒處猶有聲",
    "一陣狂風折大旗",
    "可憐旗倒夕陽斜時",
    "一桿殘旗倒在風沙裡",
    "可嘆英雄倒在殘旗之下",
    "風沙起處不見了那一面旗",
    "眾弟兄含淚收起了半截殘旗",
    "只剩半截殘旗還插在風沙裡頭",
  ],
  home: [
    "鳴金收兵",
    "見好便回營",
    "趁月色好回營",
    "營火邊且歇刀兵",
    "留得殘旗來日再舉",
    "一聲鑼響各自回營去",
    "且把殘旗收起明日再來",
    "眾弟兄說說笑笑回了營地",
    "夕陽西下一隊人馬慢慢回營",
    "一隊人馬趁著月色說笑著回營",
  ],
};

/** What begins like this goes on by itself: nothing is put before it. */
export const UNJOINED =
  /^(?:說時遲|正殺|危急|行到|又走|半途|此時|不上|鬥到|霎時|打到|最後|抬頭|你道|眾人看時|也是|忽|真個|但見|原來)/;

/** 眉批: what a reader of long ago wrote in red beside the best of it. */
export const REMARKS = [
  "妙！",
  "寫得有聲。",
  "讀至此，當浮一大白。",
  "快人快事。",
  "真好漢。",
  "此處最險。",
  "一字不可少。",
  "令人拍案。",
  "先生莫不是親見？",
  "筆下有風雷。",
  "痛快，痛快！",
  "看官且住，再讀一遍。",
] as const;
