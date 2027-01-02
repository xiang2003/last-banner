import { TURN_ICONS } from "../content/affixIcons";
import { ARENA_ICON, CROWD_ICON, CROWN_OF_LAUREL } from "../content/arenaIcons";
import { BANNER_ICONS } from "../content/bannerIcons";
import { DIE_FACES } from "../content/cardIcons";
import { BLOOM } from "../content/dancer";
import { BELL_ICON, DEN_ICON, TABLE_ICONS } from "../content/denIcons";
import { FESTIVAL_ICONS, GIFT_ICON } from "../content/festivalIcons";
import { FUSION_ICONS } from "../content/fusionIcons";
import { HARP_ICON } from "../content/harpist";
import { GEAR_ICONS, MATERIAL_ICONS } from "../content/gearIcons";
import { HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "../content/icons";
import { LETTER_ICON } from "../content/letterIcons";
import { YARD_ICON } from "../content/yardIcons";
import { CAMERA_ICON } from "../content/photoIcons";
import { BEAST_ART } from "../content/lands/forest/beasts";
import { SEASON_TREE } from "../content/lands/forest/icon";
import { BRAZIER, SNOW_PEAK } from "../content/lands/frost/icon";
import { PASSIVE_ICONS, WEAPON_ICONS } from "../content/loadoutIcons";
import { TORN_FLAG } from "../content/legacy";
import { SCENE_ICONS } from "../content/fateIcons";
import { CHANCE_ICON, MARCH_ICON, SWORDS_ICON } from "../content/marchIcons";
import { BLACK_FLAG, GUARD_SHIELD, MENU_ICONS, recoloured } from "../content/menuIcons";
import { BOOK_ICON, VOICE_ICON } from "../content/novelIcons";
import { RAID_ICON } from "../content/raidIcons";
import { HORSESHOE } from "../content/mounts";
import { OMEN_ICONS } from "../content/omenIcons";
import { BAG_ICON, FAN_ICON, PLOY_ICONS } from "../content/ployIcons";
import { CRANE_UP, DRAGON_HEAD, LIFE_SIGN, RIFT_ICON, RIFT_ICONS, TURNED_SIGN } from "../content/riftIcons";
import { REPLAY_ICONS } from "../content/replayIcons";
import { RIVAL_ICON } from "../content/rivals";
import { KEG_ICON } from "../content/sapper";
import { COIN_ICON, DRUM_ICON, LINEUP_ICON, SAND_ICON } from "../content/sandIcons";
import { SCHOOL_ICONS } from "../content/schoolIcons";
import { CARD_ICONS, SUN_ICON, THRONE_ICON } from "../content/throneIcons";
import { TALE_ICONS, TALES_ICON } from "../content/taleIcons";
import { LIES, STANDS } from "../content/wallArt";
import { CHEST_ICON } from "../render/markers";

/** One released version, as its players are told of it: a line and a picture for each thing worth a look. */
export interface Update {
  version: string;
  date: string;
  name: string;
  news: readonly { art: PixelArt; text: string }[];
}

/**
 * 更新日誌, newest first. The first one is the version being shipped (a test holds it to package.json), so
 * every release writes its own; CHANGELOG.md has the details.
 */
export const UPDATES: readonly Update[] = [
  {
    version: "2.20.4",
    date: "2027-01-02",
    name: "行首無標點",
    news: [{ art: MENU_ICONS.install, text: "存成圖的書頁，標點不再跑到行首" }],
  },
  {
    version: "2.20.3",
    date: "2027-01-02",
    name: "話不說兩遍",
    news: [{ art: BOOK_ICON, text: "演義裡同一種說法，一回只用一次" }],
  },
  {
    version: "2.20.2",
    date: "2027-01-02",
    name: "少年舊事",
    news: [{ art: BOOK_ICON, text: "外傳寫進書裡，每位英雄各有一段自己的舊事" }],
  },
  {
    version: "2.20.1",
    date: "2027-01-02",
    name: "一回歸一回",
    news: [{ art: BOOK_ICON, text: "夜襲與外傳也有自己的一回，不再蓋掉上一回" }],
  },
  {
    version: "2.20.0",
    date: "2027-01-02",
    name: "書頁",
    news: [
      { art: MENU_ICONS.install, text: "演義的每一回都能存成一張圖" },
      { art: BOOK_ICON, text: "戰史牆點一局，翻開它那一回" },
    ],
  },
  {
    version: "2.19.0",
    date: "2027-01-02",
    name: "殘旗演義",
    news: [
      { art: BOOK_ICON, text: "每打完一局，說書人就寫成一回" },
      { art: MENU_ICONS.painting, text: "最好的一幕刻成版畫插在書裡" },
      { art: VOICE_ICON, text: "按一下，讓它唸給你聽" },
      { art: MENU_ICONS.flag, text: "整本書收在營地的戰績頁" },
    ],
  },
  {
    version: "2.18.0",
    date: "2027-01-02",
    name: "夜襲營地",
    news: [
      { art: RAID_ICON, text: "新玩法：把自己的營地守到天亮" },
      { art: MENU_ICONS.campfire, text: "營火旁的英雄全部一起上陣" },
      { art: MENU_ICONS.anvil, text: "八處崗位各有幫手，營地越好越有用" },
      { art: HUD_ICONS.crown, text: "五更天打倒頭目，他們就亂了陣腳" },
    ],
  },
  {
    version: "2.17.0",
    date: "2027-01-02",
    name: "沙盤推演",
    news: [
      { art: SAND_ICON, text: "新玩法：買兵、擺位置，看他們自己打" },
      { art: DRUM_ICON, text: "說書人的十個陣法，開戰前就看得到" },
      { art: LINEUP_ICON, text: "三名合一名 ★2，同族同職業湊羈絆" },
      { art: COIN_ICON, text: "擋不住可以重擺；每破兩陣選一條計策" },
    ],
  },
  {
    version: "2.16.1",
    date: "2027-01-02",
    name: "輕裝",
    news: [
      { art: HUD_ICONS.heart, text: "逛過所有戰場後，每格繪圖的計算少了四成" },
      { art: CAMERA_ICON, text: "畫面完全一樣，只是更省力" },
    ],
  },
  {
    version: "2.16.0",
    date: "2027-01-02",
    name: "留影",
    news: [
      { art: CAMERA_ICON, text: "暫停時按「留影」，時間停住、自己取景" },
      { art: MENU_ICONS.scroll, text: "拍下來是一張大圖，血條和按鈕不入鏡" },
      { art: REPLAY_ICONS.reel, text: "看重演時也能拍，挑最華麗的一刻" },
    ],
  },
  {
    version: "2.15.0",
    date: "2027-01-02",
    name: "練武場",
    news: [
      { art: YARD_ICON, text: "選英雄時按「試招」，任何技能都能先試" },
      { art: HUD_ICONS.skull, text: "木人隨你打，也能叫真的敵人和魔王" },
      { art: MENU_ICONS.scroll, text: "傷害就在旁邊看，還沒加入的英雄也能借" },
    ],
  },
  {
    version: "2.14.0",
    date: "2027-01-02",
    name: "戰書",
    news: [
      { art: LETTER_ICON, text: "結算時按「下戰書」，這一局就變成一條連結" },
      { art: HUD_ICONS.skull, text: "朋友點開就打同一局，每分鐘看得到差距" },
      { art: MENU_ICONS.medal, text: "英雄和營地都借他用，勝過還有戰功" },
    ],
  },
  {
    version: "2.13.0",
    date: "2027-01-02",
    name: "英雄外傳",
    news: [
      { art: TALES_ICON, text: "十位英雄各有一段短故事，十種只用移動的玩法" },
      { art: TALE_ICONS.blademaster, text: "用他贏過一局，選戰場的最後一格就會打開" },
      { art: MENU_ICONS.medal, text: "每段三枚勳章，結局收進圖鑑的「奇聞」" },
    ],
  },
  {
    version: "2.12.0",
    date: "2027-01-02",
    name: "曲譜",
    news: [
      { art: RIFT_ICON, text: "每個異界、通天塔、寶座和賭坊都有自己的曲子了" },
      { art: MENU_ICONS.trophy, text: "十位英雄各有主題，打贏時會響起自己的那一句" },
      { art: HARP_ICON, text: "圖鑑裡的「曲譜」：聽過的歌隨時重聽，譜會跟著亮" },
    ],
  },
  {
    version: "2.11.0",
    date: "2027-01-02",
    name: "戰局重演",
    news: [
      { art: REPLAY_ICONS.reel, text: "打過的仗可以整局重看：結算畫面和戰績牆上按「重演」" },
      { art: REPLAY_ICONS.next, text: "時間軸上標著大時刻，點一下就到；可以倒回去、放慢、加速" },
      { art: REPLAY_ICONS.film, text: "按紅點錄一段，存成影片傳給朋友" },
    ],
  },
  {
    version: "2.10.0",
    date: "2026-12-31",
    name: "戰史牆",
    news: [
      { art: STANDS, text: "營地的「戰績」多了一面牆：每打一場，牆上就多一個小人" },
      { art: LIES, text: "贏了的站著，輸了的倒在斷旗旁邊；點一個，看那一場怎麼打的" },
      { art: MENU_ICONS.trophy, text: "牆下看得到每位英雄出征與獲勝的場數，和最常打倒你的敵人" },
    ],
  },
  {
    version: "2.9.1",
    date: "2026-12-31",
    name: "奇遇圖鑑",
    news: [{ art: CHANCE_ICON, text: "特效圖鑑多了「路上奇遇」：十八個場景不用走遠征也看得到" }],
  },
  {
    version: "2.9.0",
    date: "2026-12-31",
    name: "奇遇",
    news: [
      { art: CHANCE_ICON, text: "遠征的輿圖上多了問號：走過去沒有敵人，有人在路邊等你" },
      { art: SCENE_ICONS.lantern, text: "十八段奇遇、四十一種做法，會得到什麼、要付出什麼，先寫在卡上" },
      { art: SCENE_ICONS.grave, text: "有些帳幾站之後才算：借走的劍有人來討，種下的樹會長大" },
    ],
  },
  {
    version: "2.8.0",
    date: "2026-12-31",
    name: "彈珠台",
    news: [
      { art: RIFT_ICONS.pinball, text: "第十二個異界：你就是那顆彈珠，推著籠子在戰鼓之間彈來彈去" },
      { art: RIFT_ICONS.drums, text: "連撞五下點亮牌樓，鑽過去拿大獎，還會多一顆金球幫你撞" },
      { art: WEAPON_ICONS.shield, text: "撞倒每一面盾牌，掀起一道金浪掃平整張台子" },
    ],
  },
  {
    version: "2.7.1",
    date: "2026-12-31",
    name: "流派校準",
    news: [
      { art: SCHOOL_ICONS.flags, text: "掌旗官加強：兵種傷害 +35%，自己的武器只少 25%" },
      { art: SCHOOL_ICONS.guards, text: "「親衛」替你擋下的傷害改成一成" },
      { art: SCHOOL_ICONS.wheel, text: "「輪盤」改成每 11 秒停一次，每一格的效果不變" },
    ],
  },
  {
    version: "2.7.0",
    date: "2026-12-31",
    name: "沉得住氣",
    news: [
      { art: PLOY_ICONS.lure, text: "「調虎離山」：揹寶箱的人在招手，追出營地就中計" },
      { art: PLOY_ICONS.snake, text: "「打草驚蛇」：站著別動，草叢裡的蛇自己會露出來" },
      { art: PLOY_ICONS.passage, text: "「暗度陳倉」：站到裂縫停下的地方，出來一個打一個" },
      { art: PLOY_ICONS.shore, text: "「隔岸觀火」：等兩隊人打完，再去拿寶箱" },
    ],
  },
  {
    version: "2.6.0",
    date: "2026-12-31",
    name: "萬物有形",
    news: [
      { art: OMEN_ICONS.dominoes, text: "異象「骨牌」：打倒一列的第一塊，整列一塊壓一塊地倒" },
      { art: OMEN_ICONS.yinyang, text: "異象「陰陽」：陽面出手重、挨打也重，陰面全軍療傷" },
      { art: OMEN_ICONS.bubbles, text: "異象「泡影」：打中的小兵裝進泡泡，撞破它，把人射進敵群" },
    ],
  },
  {
    version: "2.5.0",
    date: "2026-12-31",
    name: "水墨江山",
    news: [
      { art: RIFT_ICONS.ink, text: "第十一個異界：你就是筆，繞一圈回來，圈住的整片畫滿" },
      { art: DRAGON_HEAD, text: "畫得夠多，白鶴、墨龍和紅日都會來幫忙" },
      { art: CRANE_UP, text: "畫好的江山會原樣裱進這一局的繪卷" },
    ],
  },
  {
    version: "2.4.0",
    date: "2026-12-31",
    name: "流派（下）",
    news: [
      { art: SCHOOL_ICONS.vanguard, text: "每位英雄的第二種流派：用第一種獲勝一次就學會" },
      { art: SCHOOL_ICONS.stitched, text: "巫妖王縫一隻越長越大的怪物，爆破師拖著越滾越大的炸彈" },
      { art: SCHOOL_ICONS.wheel, text: "賭徒的輪盤繞著你轉：快停時往想要的那一格走" },
    ],
  },
  {
    version: "2.3.0",
    date: "2026-12-31",
    name: "流派",
    news: [
      { art: SCHOOL_ICONS.draw, text: "十位英雄各多一種打法，用他獲勝一次就學會" },
      { art: SCHOOL_ICONS.oath, text: "聖騎士守住腳下、劍聖蓄勢拔刀、掌旗官走到哪插旗到哪" },
      { art: SCHOOL_ICONS.stakes, text: "賭徒「加注」：收下桌上全部，還是再翻一張？" },
    ],
  },
  {
    version: "2.2.0",
    date: "2026-12-31",
    name: "娃娃與金山",
    news: [
      { art: TABLE_ICONS.claw, text: "賭坊新檯子「夾娃娃機」：櫃子裡全是你打過的人" },
      { art: TABLE_ICONS.pusher, text: "「推金山」：兩個食人魔幫你把金幣推下來" },
      { art: BELL_ICON, text: "42 種娃娃擺上娃娃架，第一次得到有戰功" },
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-31",
    name: "鴉面人的賭坊",
    news: [
      { art: DEN_ICON, text: "營地來了賭坊：押戰功，贏什麼自己選" },
      { art: TABLE_ICONS.pachinko, text: "骰盅、小鋼珠，還有你打過的怪物賽跑" },
      { art: MENU_ICONS.medal, text: "戰功加成改成相加：開頭不變，後期變少" },
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-31",
    name: "換你當魔王",
    news: [
      { art: THRONE_ICON, text: "新模式「換你當魔王」：電腦當英雄，你坐寶座" },
      { art: CARD_ICONS.mimic, text: "花魔氣出牌：派部隊、挖陷坑、放假寶箱" },
      { art: SUN_ICON, text: "天亮以前打倒他；四更起可以親自上場" },
    ],
  },
  {
    version: "1.46.0",
    date: "2026-12-30",
    name: "鏡中擂台",
    news: [
      { art: ARENA_ICON, text: "新模式「鏡中擂台」：十個回合，一次一位對手" },
      { art: CROWD_ICON, text: "打得漂亮，觀眾丟禮物；躲太久，他們放猛獸" },
      { art: CROWN_OF_LAUREL, text: "最後走出鏡子的是上次獲勝的你" },
    ],
  },
  {
    version: "1.45.0",
    date: "2026-12-30",
    name: "筆墨煙花",
    news: [
      { art: WEAPON_ICONS.fireworks, text: "古森獲勝後，多一把武器：沖天煙火" },
      { art: WEAPON_ICONS.brush, text: "霜嶺獲勝後，多一把武器：潑墨揮毫" },
      { art: recoloured(WEAPON_ICONS.brush, { a: 0xf2c84a }), text: "走過的路就是一筆墨，繞一圈就潑滿" },
    ],
  },
  {
    version: "1.44.0",
    date: "2026-12-30",
    name: "山林來客",
    news: [
      { art: BEAST_ART.deer, text: "古森獲勝後，精靈多四種兵；牡鹿騎兵會躍進敵群" },
      { art: SYNERGY_ICONS.horde, text: "霜嶺獲勝後，獸人多了蠻兵與野豬騎兵" },
      { art: SYNERGY_ICONS.dwarf, text: "矮人多了山羊騎兵，和從地底破土而出的礦工" },
    ],
  },
  {
    version: "1.43.0",
    date: "2026-12-30",
    name: "五音",
    news: [
      { art: HARP_ICON, text: "新英雄撥弦者：每把武器是一根弦，全響就成和弦" },
      { art: WEAPON_ICONS.frost, text: "武器的種類越多，和弦越響；冰會減速，雷會定身" },
      { art: MARCH_ICON, text: "走完 3 次遠征，她就願意出山" },
    ],
  },
  {
    version: "1.42.0",
    date: "2026-12-30",
    name: "霜嶺雪原",
    news: [
      { art: SNOW_PEAK, text: "古森獲勝後，第七戰場「霜嶺雪原」開啟" },
      { art: BRAZIER, text: "暴風雪要來了：點燃火盆，躲進火光裡" },
      { art: KEG_ICON, text: "新英雄爆破師：把火藥桶踢進敵群" },
      { art: FUSION_ICONS.thunderShell, text: "新融合技震天雷：火球投擲＋鐵甲" },
    ],
  },
  {
    version: "1.41.1",
    date: "2026-12-30",
    name: "倍速",
    news: [
      { art: MENU_ICONS.hurry, text: "營地解鎖頁可以買 1.5 倍速" },
      { art: MENU_ICONS.gallop, text: "還有 2 倍速：戰場右上角或按 X" },
      { art: MENU_ICONS.key, text: "修好解鎖頁缺圖，誤買的英雄退還戰功" },
    ],
  },
  {
    version: "1.41.0",
    date: "2026-12-25",
    name: "千年古森",
    news: [
      { art: SEASON_TREE, text: "收復王城後，第六戰場「千年古森」開啟" },
      { art: SYNERGY_ICONS.sylvan, text: "繞著古樹走一圈，樹根就替你掃敵人" },
      { art: BLOOM, text: "新英雄劍舞者：走過的路就是她的劍" },
      { art: BEAST_ART.owl, text: "林中的石環會學鳥獸叫，先後有玄機" },
    ],
  },
  {
    version: "1.40.0",
    date: "2026-12-25",
    name: "旗與鼓",
    news: [
      { art: BANNER_ICONS.banner, text: "營地來了旗匠：自己縫一面軍旗" },
      { art: BANNER_ICONS.dye, text: "旗形、繡紋、染料、旗徽，隨你搭配" },
      { art: TORN_FLAG, text: "旗背在身上，也插在你倒下的地方" },
      { art: RIFT_ICONS.drums, text: "第十個異界「鼓陣」：踩著拍子打鼓" },
    ],
  },
  {
    version: "1.39.0",
    date: "2026-12-24",
    name: "遠征",
    news: [
      { art: MARCH_ICON, text: "選戰場多了第六格：攤開輿圖，自己挑路" },
      { art: SWORDS_ICON, text: "八站一站換一個戰場，等著什麼先看得到" },
      { art: MENU_ICONS.campfire, text: "半路可以紮營：圍爐、操練或點兵" },
      { art: MENU_ICONS.painting, text: "繪卷第一幅，就是你走過的輿圖" },
    ],
  },
  {
    version: "1.38.0",
    date: "2026-12-24",
    name: "三十六計",
    news: [
      { art: FAN_ICON, text: "敵方來了一位軍師，一局用兩三條計" },
      { art: PLOY_ICONS.feint, text: "每條計都有破綻，卷軸上那一句就是線索" },
      { art: BAG_ICON, text: "識破得到錦囊，危急時會自己打開" },
      { art: MENU_ICONS.eye, text: "圖鑑記下你識破過的計與開過的錦囊" },
    ],
  },
  {
    version: "1.37.0",
    date: "2026-12-24",
    name: "命運賭徒",
    news: [
      { art: WEAPON_ICONS.dice, text: "新英雄命運賭徒：點數多大，打得就多痛" },
      { art: DIE_FACES[5], text: "擲出 6 再擲一次，擲出 1 下一顆補償" },
      { art: MENU_ICONS.unknown, text: "每次升級多一張蓋著的牌，選了才翻開" },
      { art: FUSION_ICONS.windfall, text: "融合技天降橫財：骰子雨，滿 100 點開獎" },
    ],
  },
  {
    version: "1.36.0",
    date: "2026-12-24",
    name: "天色",
    news: [
      { art: MENU_ICONS.moon, text: "從黃昏打到深夜，打倒首領天就亮" },
      { art: WEAPON_ICONS.frost, text: "每個戰場有自己的雨、雪、灰與螢火" },
      { art: MENU_ICONS.campfire, text: "枯樹與墓碑的影子跟著日月轉動" },
      { art: MENU_ICONS.painting, text: "特效圖鑑多了「天色」，半分鐘看完一夜" },
    ],
  },
  {
    version: "1.35.0",
    date: "2026-12-24",
    name: "看得清",
    news: [
      { art: MENU_ICONS.eye, text: "招式放得再滿，畫面也不會燒成一片白" },
      { art: HUD_ICONS.heart, text: "英雄身邊留一塊清楚的地方，找得到自己" },
      { art: MENU_ICONS.flag, text: "敵人的警示線永遠蓋在你的招式上面" },
      { art: WEAPON_ICONS.fireball, text: "暫停選單可以調「技能特效」的濃淡" },
    ],
  },
  {
    version: "1.34.0",
    date: "2026-12-24",
    name: "裝備詞墜",
    news: [
      { art: GEAR_ICONS.unyielding, text: "裝備有了隨機詞墜，品質越高越多條" },
      { art: TURN_ICONS.frost, text: "傳說裝備會讓一個技能質變、換色" },
      { art: MENU_ICONS.anvil, text: "點一條詞墜，工匠就能重鑄成別的" },
      { art: MENU_ICONS.tick, text: "以前打造的裝備也自動補上詞墜" },
    ],
  },
  {
    version: "1.33.0",
    date: "2026-12-24",
    name: "繪卷",
    news: [
      { art: MENU_ICONS.painting, text: "每一局畫成一幅手卷，結算時攤開看" },
      { art: MENU_ICONS.flag, text: "營地的戰績收著最近十二卷" },
      { art: MENU_ICONS.install, text: "喜歡的可以存成圖片" },
    ],
  },
  {
    version: "1.32.0",
    date: "2026-12-24",
    name: "隨身帶著走",
    news: [
      { art: MENU_ICONS.pad, text: "插上手把就能玩：搖桿走動，A 選取" },
      { art: MENU_ICONS.install, text: "按「安裝」放到主畫面，全螢幕開" },
      { art: MENU_ICONS.tent, text: "沒有網路也能玩：裝好後全部存著" },
    ],
  },
  {
    version: "1.31.0",
    date: "2026-12-24",
    name: "皮影戲",
    news: [
      { art: RIFT_ICONS.puppets, text: "第九個異界：你成了戲台上的皮影" },
      { art: HUD_ICONS.skull, text: "往上推就跳，踩到頭會再彈起來" },
      { art: FESTIVAL_ICONS.lanterns, text: "連著踩一個比一個值錢，燈籠也算" },
    ],
  },
  {
    version: "1.30.0",
    date: "2026-12-24",
    name: "時節",
    news: [
      { art: FESTIVAL_ICONS.spring, text: "營地會過節：一年有九個節日" },
      { art: FESTIVAL_ICONS.snow, text: "冬至到新年是歲末雪夜，下雪了" },
      { art: GIFT_ICON, text: "每個節日火邊有一份禮物，記得領" },
      { art: FESTIVAL_ICONS.moon, text: "看過的佈置，平常也能擺出來" },
    ],
  },
  {
    version: "1.29.0",
    date: "2026-12-24",
    name: "走進營地",
    news: [
      { art: MENU_ICONS.campfire, text: "營地可以走進去了：想找誰就走過去" },
      { art: MENU_ICONS.anvil, text: "買下的、贏來的，營地裡都看得到" },
      { art: recoloured(MENU_ICONS.figure, { f: 0xf0c060 }), text: "請來的英雄圍著營火，各有話說" },
      { art: MENU_ICONS.unknown, text: "聽仔細：有人知道戰場秘密的下落" },
    ],
  },
  {
    version: "1.28.0",
    date: "2026-12-24",
    name: "巫妖王",
    news: [
      { art: HUD_ICONS.crown, text: "新英雄巫妖王：贏 5 場後在營地解鎖" },
      { art: HUD_ICONS.skull, text: "倒在他身邊的敵人，會站起來替他打" },
      { art: OMEN_ICONS.ghosts, text: "亡者拖住敵人，時間到就炸開" },
      { art: FUSION_ICONS.hungrySerpent, text: "融合技貪食冥蛇：毒霧瓶＋堅韌" },
    ],
  },
  {
    version: "1.27.0",
    date: "2026-12-24",
    name: "眾神的遊戲",
    news: [
      { art: OMEN_ICONS.statues, text: "木頭人：天眼數到三，誰動就劈誰" },
      { art: OMEN_ICONS.lava, text: "岩漿地板：只有浮島能站，沉了就跳" },
      { art: OMEN_ICONS.ball, text: "蹴鞠：把大鞠球踢進敵群，像打彈珠" },
    ],
  },
  {
    version: "1.26.0",
    date: "2026-12-24",
    name: "八陣圖",
    news: [
      { art: RIFT_ICONS.gates, text: "第八個異界：八座門，只有一座是生門" },
      { art: TURNED_SIGN, text: "門牌翻面、繞圈換位，看你盯不盯得住" },
      { art: LIFE_SIGN, text: "衝過生門，圍住你的陰兵一路倒下" },
      { art: MENU_ICONS.flag, text: "營地的戰績看得到每個異界拿了幾星" },
    ],
  },
  {
    version: "1.25.0",
    date: "2026-12-24",
    name: "黑旗",
    news: [
      { art: BLACK_FLAG, text: "通過五階之後，還有六到十階的黑旗" },
      { art: GUARD_SHIELD, text: "每一階多一條規則：精英帶著護衛來" },
      { art: HUD_ICONS.crown, text: "十階：首領到場，精英全部回來" },
    ],
  },
  {
    version: "1.24.0",
    date: "2026-12-24",
    name: "馴獸師",
    news: [
      { art: HORSESHOE, text: "營地多了獸欄：馴服你騎過的巨獸" },
      { art: HUD_ICONS.heart, text: "快倒下時，牠會衝進來把你載走" },
      { art: MENU_ICONS.trophy, text: "兩個新成就：過命的交情、獸王" },
    ],
  },
  {
    version: "1.23.0",
    date: "2026-12-24",
    name: "披掛上陣",
    news: [
      { art: GEAR_ICONS.charge, text: "工匠打造的裝備，穿上就看得到" },
      { art: GEAR_ICONS.bulwark, text: "裝備發動的時候，身上那件會發亮" },
      { art: GEAR_ICONS.echo, text: "武器連發時，不再跳出擋住英雄的大字" },
    ],
  },
  {
    version: "1.22.0",
    date: "2026-12-24",
    name: "換你當王",
    news: [
      { art: RIFT_ICONS.overlord, text: "第七個異界：這次你就是這個戰場的首領" },
      { art: TORN_FLAG, text: "來討伐你的是一群你，追上去把他們打飛" },
    ],
  },
  {
    version: "1.21.0",
    date: "2026-12-24",
    name: "宿敵",
    news: [
      { art: RIVAL_ICON, text: "打倒你的敵人會成名，在同一個戰場等你" },
      { art: WEAPON_ICONS.fireball, text: "他用從你那裡搶走的武器，每贏一次更強" },
      { art: MATERIAL_ICONS.iron, text: "打倒他：一件裝備、天鐵與戰功" },
    ],
  },
  {
    version: "1.20.0",
    date: "2026-12-24",
    name: "懸賞榜",
    news: [
      { art: MENU_ICONS.wanted, text: "右上角多了懸賞榜，一次三張，難度不同" },
      { art: MATERIAL_ICONS.iron, text: "一局內做到就發天鐵、塔心與戰功" },
      { art: MENU_ICONS.dice, text: "不想做的花 30 戰功換一張" },
    ],
  },
  {
    version: "1.19.0",
    date: "2026-12-24",
    name: "營地工匠",
    news: [
      { art: MATERIAL_ICONS.hammer, text: "營地來了工匠：打造裝備，旗甲符各穿一件" },
      { art: MATERIAL_ICONS.iron, text: "通天塔每層都有天鐵，每 5 層還有裝備" },
      { art: GEAR_ICONS.phoenix, text: "工匠越厲害，越容易打出傳說品質" },
    ],
  },
  {
    version: "1.18.0",
    date: "2026-12-24",
    name: "開局多送",
    news: [
      { art: MENU_ICONS.tent, text: "開局選的兵種和技能是多送的，之後一次都不少" },
      { art: MENU_ICONS.flag, text: "後面的戰場和戰旗跟著變難" },
    ],
  },
  {
    version: "1.17.1",
    date: "2026-12-24",
    name: "裂縫裡不再誤觸",
    news: [{ art: RIFT_ICON, text: "裂縫裡用不到的 F 和空白鍵會停用，軍勢不再白花" }],
  },
  {
    version: "1.17.0",
    date: "2026-12-24",
    name: "寶箱大升級",
    news: [
      { art: CHEST_ICON, text: "寶箱直接升級你已有的技能，一次 1～3 項" },
      { art: MENU_ICONS.scroll, text: "首頁新增更新日誌，有新版本時會自動打開" },
    ],
  },
  {
    version: "1.16.0",
    date: "2026-12-24",
    name: "插旗闖無盡",
    news: [
      { art: MENU_ICONS.flag, text: "戰旗和無盡可以同時開" },
      { art: MENU_ICONS.trophy, text: "在無盡裡打倒首領，也算通過那一階" },
    ],
  },
  {
    version: "1.15.0",
    date: "2026-12-24",
    name: "鬼影迷宮",
    news: [{ art: RIFT_ICONS.maze, text: "第六個異界：吃光點、躲鬼魂，吃到大光球就換你追" }],
  },
  {
    version: "1.14.0",
    date: "2026-12-24",
    name: "雪球與棋盤",
    news: [
      { art: RIFT_ICONS.snowball, text: "踩著雪球滾，把敵人黏在球上" },
      { art: RIFT_ICONS.chess, text: "走上棋盤，敵人照西洋棋的走法移動" },
    ],
  },
  {
    version: "1.13.0",
    date: "2026-12-24",
    name: "異界裂縫",
    news: [{ art: RIFT_ICON, text: "戰鬥中途空氣裂開，走進去用另一套規則玩半分鐘" }],
  },
  {
    version: "1.12.0",
    date: "2026-12-24",
    name: "另一個你",
    news: [{ art: OMEN_ICONS.mirror, text: "兩種新天象：鏡子裡的倒影，和兩秒前的你" }],
  },
  {
    version: "1.11.0",
    date: "2026-12-24",
    name: "叫陣與降將",
    news: [{ art: HUD_ICONS.crown, text: "小頭目前來單挑；打倒之後可以收他為將" }],
  },
  {
    version: "1.10.0",
    date: "2026-12-23",
    name: "百般招式",
    news: [{ art: HUD_ICONS.skull, text: "十四種敵人和所有首領都有了自己的招式" }],
  },
  {
    version: "1.9.0",
    date: "2026-12-23",
    name: "駕馭巨獸",
    news: [{ art: PASSIVE_ICONS.haste, text: "打倒會衝鋒的巨獸，就能騎上去橫衝直撞" }],
  },
];
