# 架構

## 技術堆疊

| 層       | 選擇                  | 理由                                                 |
| -------- | --------------------- | ---------------------------------------------------- |
| 語言     | TypeScript（strict）  | 型別在編譯期擋錯                                     |
| 渲染     | three.js（WebGL2）    | 素材包原生支援 glTF；生態成熟                        |
| 打包     | Vite                  | 開發伺服器快；Draco 解碼器自動打包                   |
| 測試     | Vitest                | 與 Vite 共用轉譯設定                                 |
| 靜態檢查 | oxlint、Prettier、tsc | TypeScript 7 沒有 JS API，typescript-eslint 無法使用 |

不使用遊戲引擎或物理引擎：Survivor 類型的需求（大量簡單單位、平面移動）用陣列加空間網格比通用物理更快、更可控。

## 目錄結構

```
src/
  main.ts              組裝場景與每幀迴圈（唯一知道所有模組的地方）
  config.ts            技術參數（解析度、鏡頭、容量）與網址參數
  content/             遊戲內容資料——資料與程式分離
    units.json         用哪些兵種
    balance.ts         全域數值：英雄、敵人血量成長、生成速率、寶箱、經驗曲線
    enemies.ts         每種敵人（不死、惡魔）：模型、行為、倍率、攻擊參數（陣列順序 = 敵群的 kind 編號）
    stages.ts          戰場表（亡者墓園、熔岩深淵）：時間表（波次權重、定時事件）、最終 Boss、
                       敵人生命與戰功倍率、開啟條件、外觀（天空、光、地面、石頭）、裝飾、熔岩裂口
    scenery.ts         各戰場的自然裝飾：哪些模型、多密、多高、怎麼調色
    upgrades.ts        武器與被動的每級數值、升級卡片文字
    army.ts            兵種、星級、陣形、陣營羈絆的數值
    armory.ts          局外成長：戰功計算的數值、軍備（永久加成）、解鎖、RunBoosts
    heroes.ts          英雄：模型、陣營標記、起手武器、生命與速度、被動特性
    schools.ts         流派：每一種是哪位英雄的、改掉英雄的哪些設定、所有數值；schoolIcons.ts 是二十個徽記
    affixes.ts         裝備詞墜：每一種的數值與文字、抽取、讀回存檔、整套加總（bonusOf）；
                       affixIcons.ts 是它們的圖示
    stageEnemies.ts    一局會遇到哪些敵人（波次、事件、召喚），決定要載入哪些模型
    tutorial.ts        新手教學每一步的文字與時間
    den.ts             賭坊：押注、獎品換算、骰盅的賠率；pachinko.ts 是小鋼珠的盤面，racers.ts 是跑者與怪癖，
                       claw.ts 是娃娃與爪子，pusher.ts 是推金山，
                       denIcons.ts 與 digits.ts 是圖示和 3×5 的數字
  assets/              模型載入（GameAssets：何時載入什麼；LoadQueue：優先序佇列）、替代單位、
                       兵種外觀（soldierKit：依星級換色）、敵人模型與 VAT 烘焙（enemyKit）
  game/                遊戲邏輯（不碰 DOM）
    Session.ts         一局遊戲的規則與每幀順序（狀態機：playing ⇄ levelup → dead／won）
    cues.ts            遊戲對外發出的「時刻」（擊殺、命中、受傷、升級…）的名稱與介面
    Director.ts        照戰場時間表生成敵人與觸發事件
    EnemySwarm.ts      敵群（多種敵人）：移動模式、受傷、死亡、復活、範圍查詢
    enemies/           kinds（敵人資料 → 敵群種類）、EnemyAI（射手、衝鋒、召喚）、
                       bosses（死亡騎士、巫妖王、深淵處刑者、灰燼公爵、羽冠酋長、太陽女祭司、
                       復仇者、大天使的腳本）
    Eruptions.ts       熔岩裂口：固定位置（每局相同的抖動網格），定時讓英雄附近的裂口預告後噴發
    Pools.ts           毒池：固定位置（同一種抖動網格），Hazards 用它減速並讓站在裡面的英雄與兵種中毒
    Pillars.ts         光柱：固定位置（同一種抖動網格），定時點亮英雄附近幾根，光裡的小兵得到護盾（ward）
    Hazards.ts         預告後才生效的攻擊區域、持續區域、擴散的環、敵方彈道（純模擬）
    Chests.ts          寶箱：掉落、開啟
    Hero.ts            英雄：移動、生命、受傷無敵時間
    Gems.ts            經驗寶石：掉落、吸附、拾取
    progression.ts     等級、裝備欄、升級選項（純邏輯）
    Tutorial.ts        新手教學：只讀遊戲狀態，決定現在該顯示哪一步
    Pad.ts             手把：搖桿推哪邊、哪些按鈕剛按下（純邏輯；ui/PadControl 決定按鈕做什麼，
                       ui/padNav 在選單裡找那個方向最近的按鈕）
    Bot.ts             簡單的玩家：平衡模擬、瀏覽器的自動遊玩（?bot=1）與效能測試共用
    weapons/           每把武器一個檔案，實作 Weapon 介面；evolved/ 是 42 種進化型態（每把武器一個檔案）
    HonedSkill.ts      帶著裝備詞墜的一招：包在武器外面，改它的數值、染色、施放節奏與分身；
                       turns.ts 是十種質變各自做的事
    SoulCrystals.ts    魂晶：綁定一把滿級武器的掉落物，撿到開啟進化抽卡
    Relics.ts          稀有掉落物（將星）：掉落、吸取、撿到什麼；openSpot 找敵人最少的方向
    den/               賭坊的五張檯子（純邏輯、可指定種子）：dice、pachinko（彈跳與輪盤）、race（賽跑與莊家的賠率）、
                       claw（軟布娃娃與爪子）、pusher（堆疊的錢幣）；clawBot 是量回報率的機器人
    army/              軍隊：Roster（誰在隊上，純邏輯）、Army（陣形、戰鬥、殘旗、羈絆）、
                       Soldier（單一兵種的模型與動畫）、Projectiles（箭與飛斧）
  render/              渲染：像素視窗、鏡頭、材質、VAT、隊伍顏色、陰影、
                       精英與 Boss 的骨骼模型（EnemyModels）、危險區域外觀（HazardView）、
                       熔岩裂口（VentView）、毒池（PoolView）、光柱（PillarView）、
                       場上特效（spectacles 是 cue → 畫面的對照表，Effects 是積木，vfx/ 是 GPU 實例池）、
                       質變的顏色（turnTones：把一招的特效整組換色）、
                       像素特效（fxLibrary 清單、FxPool 預算、PixelFxLayer 疊加層）、
                       單位肖像（Portraits）與選單的鏡頭（MenuCamera）
  feel/                手感：Feel 把 cue 轉成特效、音效、震動、停頓；responses.ts 是對照表；
                       Shake（鏡頭震動，不累加）、HitStop（停頓）
  audio/               程式合成音效：Sfx（混音匯流排）、sounds（每種聲音的合成）、VoiceLimiter；
                       music/ 是隨戰況變化的配樂（樂譜在 content/music.ts）
  meta/                局外成長：Progress（存檔的讀寫、版本遷移、戰功、軍備與解鎖的購買、
                       紀錄與圖鑑、匯出／匯入），純邏輯，Node 可測
  ui/                  DOM 介面：血條、經驗條、升級卡片（含重抽／放逐）、結算畫面（含戰功）、
                       暫停選單（PauseMenu；右邊的懸賞、裝備、配方是 pauseLeaves 的一頁頁）、
                       設定（localStorage）、標題畫面（TitleScreen）、營地（CampScreen 與 camp/）、
                       英雄選擇（HeroSelect）、戰場選擇（StageSelect）；dom.ts 的 watchTouch 在觸控時
                       給 <html> 加 `touch`，按鍵提示（`key` 類別）隱藏、觸控提示（`touch-only`）顯示
  world/               場景：Ground（依戰場換色的地面與石頭）、Scenery（自然裝飾的擺放、調色，合成一個 BatchedMesh）
  util/                與遊戲無關的小工具（可指定種子的亂數）
  debug/               效能面板（Hud）、每幀分段計時（FrameProfile）
  fxPreview/           技能特效圖鑑（fx-preview.html）：清單取自遊戲資料，用遊戲同一份程式播放
  test-support/        測試用的共用建構函式（只給 *.test.ts 用）
scripts/               建置前工具（同步素材包、同步 pixelfx、轉換自然場景模型）
third_party/pixelfx/   pixelfx 用到的部分（核心 + 用到的特效 + 授權），MIT，進版控
vendor/rts-units/      完整素材包（不進版控）
vendor/pixelfx/        pixelfx（git submodule，指向上游 repo，sync-pixelfx 的來源）
vendor/nature/         CC0 自然素材包原始 OBJ（進版控，build-scenery 的來源）
public/scenery/        build-scenery 產生的 nature.glb（進版控）
public/icons/          build-icons 逐點畫出的主畫面圖示（進版控）；manifest.webmanifest 指向它們
public/units/          同步後實際提供給遊戲的模型（不進版控）
docs/                  文件
```

**相依方向**：`main` → `ui` → `meta` → `game` → `render` / `assets` → `content`、`config`、`util`；`main` → `feel` → `render`、`audio`。

- `game` 不知道存檔存在：`Session.restart(boosts, heroId)` 接收營地給的 `RunBoosts` 與選的英雄，一局結束時呼叫 `onEnd(RunReport)`。`main` 把報告交給 `meta/Progress` 記帳，再把結果（戰功明細、新紀錄）交給結算畫面。
- 英雄由 `HEROES` 表決定：`restart` 依英雄設定生命、速度、起手武器、陣營標記（`Army.setHeroEmblem`）與特性；聖騎士的光環是 `Army.heroGuard`，狂暴與山岳之軀在 `Session.update` 套到移速、冷卻與減速上。`Hero.setModel` 換模型（模型何時載入見「載入」）。
- 畫面模式在 `main`：`title`／`camp`／`heroes`／`stages`／`loading` 時世界凍結（`simDt = 0`、不能暫停），`run` 時才正常推進。輸入只有 `run` 與 `camp`（在營地裡走動）會讀。離開一局時 `Session.disband()` 收掉坐騎與降將，選單後面的英雄才會站在地上。

- `game` 不知道 `feel` 與 `render/spectacles` 存在：它只對 `Cues` 介面（`game/cues.ts`）呼叫 `emit(名稱, x, z, 大小, 數值)`，由 `main` 把 `Feel` 與 `Spectacles` 都接上。測試可以接 `CueLog` 記錄發出了哪些 cue，或什麼都不接。

- `game` 只依賴 `render` 的介面（例如 `createVatMaterial`、`Effects`），`render` 不依賴 `game`。
- `ui` 只讀取 `Session` 的公開狀態並呼叫 `choose()`／`restart()`，不直接改遊戲物件。
- `Session` 是唯一知道英雄、軍隊、敵群、寶石、武器彼此存在的地方；它們之間不互相引用（敵人死亡用 `swarm.onDeath` 回呼通知）。例外：`Army` 的方法接收敵群與英雄當參數（要查詢、攻擊、跟隨），但不持有它們。
- `game/army` 透過 `SoldierKit` 介面取得兵種模型；實作在 `assets/soldierKit.ts`，測試用替代單位的版本，所以軍隊邏輯能在 Node 裡測。

新增模組請維持單向相依。

## 每幀流程

```
renderer.setAnimationLoop
 ├─ 計時：realDt（真實時間，給效能面板）與 dt = min(realDt, 50ms)（模擬步長，避免分頁卡住後瞬移）
 ├─ simDt = 暫停中 ? 0 : hitStop.step(dt)   停頓中回傳 0：世界與特效凍結，鏡頭與震動照真實時間
 ├─ session.update(simDt, input)  升級選擇中直接返回（整個世界凍結，VAT 時鐘也停）
 │   │                            過程中各零件對 cues 發出時刻（命中、擊殺、受傷、升級…）
 │   ├─ time += dt                VAT 與危險區域共用的時鐘
 │   ├─ hero.update               先套用危險區域的減速；位移、轉向、動畫；每秒回血
 │   ├─ director.update           依時間表的波次權重生成雜兵；到點觸發事件（精英、Boss、公告）
 │   ├─ enemyAI.update            射手瞄準、衝鋒、召喚：攻擊一律先在 hazards 放預告
 │   ├─ bosses[].update           各戰場小頭目與 Boss 的招式腳本與階段
 │   ├─ eruptions.update          熔岩深淵：定時讓英雄附近的裂口在 hazards 放預告
 │   ├─ swarm.update              建空間網格 → 依移動模式移動 + 分離 + 鬆弛 → 被兵種擋住 → 屍體處理
 │   │                            回傳碰到英雄的最大接觸傷害，並寫入每個兵種被幾隻敵人碰到
 │   ├─ army.applyContacts        兵種依貼身敵人的接觸傷害扣血 → 生命歸零留下殘旗、排定復活
 │   ├─ hero.takeDamage           英雄接觸傷害（無敵時間、護盾、護甲）→ 致命時先問捨身護主 → dead
 │   ├─ hazards.update            預告到期的攻擊結算、持續區域、敵方彈道（打英雄與兵種）
 │   ├─ weapons[].update          依冷卻攻擊（範圍與冷卻吃被動加成）
 │   ├─ army.update               羈絆計時 → 扶起／復活 → 陣形 → 回血 → 兵種走位、索敵、攻擊、治療、光環 → 投射物
 │   ├─ gems.update / chests.update 拾取 → 經驗；開寶箱 → 吸走全場寶石、回血、排入寶箱抽卡
 │   ├─ 抽卡佇列                   升級、招募關、寶箱依序開啟；戰場的最終 Boss 倒下 → won
 │   └─ effects.update            場上特效的時鐘、跟著英雄的光環、飛行中的投射物；把新的實例送上 GPU
 ├─ feel.update                   累積的傷害數字送出；音效以英雄為聽者計算聲像與音量
 ├─ fxPool.update                 像素特效前進（停頓或暫停時不動）；播完的移除
 ├─ enemyModels.update            精英與 Boss 的骨骼模型跟著敵群位置（依 uid）
 ├─ hazardView.update             預告區域、安全圈、敵方彈道的外觀
 ├─ shadows.set / commit          英雄 + 兵種 + 每隻敵人的圓形陰影（大小依種類半徑）
 ├─ shake.update → follow.setShake 創傷值衰減，換算成整數像素的鏡頭偏移
 ├─ follow.update(hero)           鏡頭平滑跟隨、對齊像素格，再加上震動偏移
 ├─ renderer.render
 ├─ fxLayer.render                像素特效畫到疊在 WebGL 上的 2D canvas（每幀重新投影地面錨點）
 ├─ ui.update                     只在數值改變時寫入 DOM（含 Boss 血條、公告、倒數）
 └─ hud.frame                     每 0.5 秒更新一次數據
```

每幀不配置新物件（敵群狀態全在 typed array 裡，危險區域物件有物件池），避免 GC 造成卡頓。

大的實例緩衝（敵群 3000 名、影子、經驗晶石）每幀只上傳用到的那一段，一律走 `util/upload.ts` 的 `uploadUsed`；一個都沒畫的就不上傳。直接設 `needsUpdate` 而不給範圍，three.js 會把整條緩衝送出去。

## 載入（`assets/GameAssets.ts`）

模型一共約 29 MB，只在需要時載入，前面的先到：

1. **標題前**：程式、場景檔、這位玩家的英雄與步兵（畫面上看得到的）。
2. **標題後，背景下載**：上次選的戰場的敵人 → 能招募的兵種 → 已解鎖的英雄。在選單選了別的英雄或戰場，那些就插隊。敵人的 VAT 趁選單時一次烘焙一種。
3. **開局前**：`needsOf` 列出的模型（英雄、起手兵種、`content/stageEnemies.ts` 算出的敵人）必須全部就緒，否則顯示載入畫面與進度；結束前先編譯著色器、上傳貼圖。所以戰鬥中不會烘焙，也不會看到替代模型。
4. **招募卡**：抽卡時把卡上的兵種插隊；選了還沒到的兵種，卡片顯示「集結中…」，到了才加入（抽卡時世界本來就暫停）。

- 會召喚的 Boss 必須在 `BOSS_SUMMONS` 登記召喚誰：漏了整筆編譯不會過，內容不符測試會失敗。
- 下載遇到網路錯誤會重試兩次；檔案不存在（沒有素材包）才用替代模型。
- 在主控台用 `__game.skip()` 快轉時不等招募的模型，剛開頁面就快轉可能看到替代兵種。

### 離線（`scripts/lib/offline.mjs`、`src/offline.ts`）

`vite build` 的最後由 `vite.config.ts` 的 `offline` 外掛產生 `sw.js`，把這一版的程式檔名與全部模型的清單寫進去；只有正式建置會註冊它。

| 要的是                  | 怎麼給                                           | 存在                             |
| ----------------------- | ------------------------------------------------ | -------------------------------- |
| 頁面                    | 先問網路；4 秒沒回答、斷線或伺服器出錯就用上次的 | `last-banner-<雜湊>`（每版一個） |
| `assets/`（檔名有雜湊） | 存著的，沒有才下載                               | 同上；安裝時就全部存好           |
| 模型、圖示              | 存著的先用，背景問有沒有新的；沒有就下載         | `last-banner-models`（各版共用） |

存不下（空間滿了）不影響遊戲。新版的 service worker 等舊頁面都關掉才接手，並刪掉舊版那一份。內建瀏覽器面板不支援 service worker，要用一般瀏覽器試。

## 渲染管線

1. **像素視窗**（`render/PixelView.ts`）：canvas 以約 270px 高（16:9 時）的內部解析度渲染，CSS 以整數倍、`image-rendering: pixelated` 放大。寬度隨視窗比例變化；比 16:9 窄的視窗高度跟著可視公尺數變大，每公尺的遊戲像素數不變。
2. **鏡頭**（`render/FollowCamera.ts`）：正交投影、俯角 55°、垂直可視公尺數由 `render/viewFit.ts` 依螢幕形狀決定：16:9 與更寬是 12 公尺；其他形狀看得到和 16:9 一樣遠的角落（生成圈 13.5 公尺之內），但上下至少 12 公尺，所以直拿手機不會只剩一條窄縫。鏡頭位置對齊像素格，捲動時靜態場景不閃爍。對齊時捨去的零頭（`subPixel`）交給 `PixelView.shift`，把放大後的畫面（連同像素特效層）以裝置像素平移；畫面四周多畫 1 個遊戲像素當邊界。沒有這一步時，畫面一次跳一整個遊戲像素，斜走時左右與上下（後者是速度 × sin 55°）跳的節奏不同，看起來一頓一頓。
3. **材質**（`render/materials.ts`）：所有兵種換成三階 toon 材質，貼圖一律最近鄰取樣，保留素材包的像素圖集。
4. **隊伍顏色**（`render/teamColor.ts`）：素材包把隊伍色畫在圖集裡（飽和藍，色相約 205°–260°）。載入時把這些像素換成其他色相、保留明度，敵人顯示為深紅。
5. **敵群：頂點動畫貼圖 VAT**（`render/vat.ts`）：
   - 載入時把骨骼動畫逐幀取樣（每秒 15 格），每個頂點的位置與法線寫入兩張 RGBA32F 貼圖。
   - 敵人是一個 `InstancedMesh`，頂點著色器用 `gl_VertexID` 與每隻敵人的屬性讀出當下姿勢：
     - `aAnim`：起始格、格數、開始時間、播放速度。
     - `aFx`：是否循環（死亡動畫播一次後停在最後一格）、受擊閃白到何時。
   - 切換動畫只要改這兩個屬性，著色器用共用時鐘 `uTime` 算出格數；一種敵人 = 一次繪製呼叫，CPU 不需更新任何骨架。
   - 每種雜兵有自己的 VAT 與 `InstancedMesh`（幾何複製一份，屬性各自獨立），只烘焙用得到的動畫：Walk、Death1，射手與衝鋒加 Attack1，召喚者加 Cast1。
   - 精英與 Boss 數量少，改用一般骨骼模型（`render/EnemyModels.ts`），每幀依 `uid` 對到敵群裡的位置與動畫槽，腳下有深紅精英圈、頭頂有上下浮動的深紅倒三角，無敵時發光。Boss 另加金色外圈，倒三角上方再戴金冠。頭頂標記是 `render/markers.ts` 的像素圖（字元陣列 → CanvasTexture，最近鄰取樣）做成的 Sprite：永遠面向鏡頭、不做深度測試，每個圖素約 2 個遊戲像素，並除以模型自己的縮放，所以大小固定；`Session.bossBar()` 也回傳位置，`GameUi` 在它不在畫面內時於邊緣畫出指向它的箭頭。
6. **英雄**：一般 `SkinnedMesh` + `AnimationMixer`（只有一個，成本可忽略）。

**丟掉有骨架的模型**：用 `SkeletonUtils.clone` 複製出來的模型，每一份骨架都有自己的姿勢貼圖。從場景移除不會把它還給顯示卡，幾十局下來會多出幾百張。這種模型不用了，一律呼叫 `dropBones(model)`（`src/render/bones.ts`）；形狀與材質是大家共用的，不要丟。

## 敵群模擬（`game/EnemySwarm.ts`）

- 狀態以結構陣列（SoA）存放：位置、血量、種類 `kind`、穩定編號 `uid`、移動模式、計時器、動畫槽等。
- **多種敵人**：`EnemyKind`（由 `enemies/kinds.ts` 從 `content/enemies.ts` 產生）決定半徑、速度、大小、接觸傷害、擊退倍率、能否被復活、用哪張 VAT。精英與 Boss 沒有 VAT，由 EnemyModels 畫。
- **移動模式**：`chase`（追英雄）、`hold`（站定，例如瞄準、施法）、`dash`（沿方向高速衝刺，不會被重新放到外圈）、`goal`（走向指定點，例如和英雄保持距離）。行為邏輯在 `EnemyAI` 與 `bosses`，敵群只負責移動。
- **動畫槽**：walk／attack／cast／death，`act(i, 槽, 秒數)` 播一次後回到走路。
- **空間雜湊**（`game/SpatialHash.ts`）：格子大小 = 最寬半徑 × 2，每幀重建，只查 3×3 鄰格；範圍查詢以身體邊緣計算，大體型的 Boss 也打得到。
- **力**：朝目標的期望速度 + 與鄰居重疊產生的分離速度；速度以指數平滑趨近。
- **位置鬆弛**：每幀直接移除 50% 的重疊量。只用速度時，整群往英雄擠會壓過分離力，模型會陷進彼此（測試抓到過：200 隻有 224 對重疊）。
- **英雄禁區**：敵人不會進入英雄半徑內，會圍成一圈。
- **擠開**（`game/squeeze.ts`）：英雄與士兵各有一個 `Body`（位置、這一步走了多遠、重量）。`makeWay` 決定誰讓路：普通敵人只往走動方向的兩旁讓開，不會被帶著往前；站位（`Stand`）不低於身體重量的精英與首領不動，改由 `backX`／`backZ` 把身體擋回去並帶它繞過去；身體沒有走動時，敵人一律停在圓外。`pressed` 是擠過多少人，英雄依它放慢。
- **擊退遞減**：`damage()` 與 `shove()` 都經過 `push()`，累積的推力越多，下一次越弱（`BALANCE.enemy.brace`）；死掉的敵人不受影響。
- 離英雄太遠的敵人（衝刺中除外，Boss 也一樣）重新放到外圈，避免 Boss 落在畫面外追不上。
- **受傷與死亡**：`damage()` 扣血、擊退（乘上種類倍率）、閃白；`invulnerable` 時只閃白不扣血，也不會被選為目標。致死時播死亡動畫，屍體保留一段時間後下沉，再以「與最後一隻交換」移除，陣列保持緊密（`uid` 不變，用 `indexOf(uid)` 找回）。
- **其他**：`chill()` 減速、`raise()` 把附近可復活的屍體救回來（死靈法師）、`crumble()` 讓雜兵直接倒下、不算擊殺（巫妖王出場與倒下時）。
- **範圍查詢**：`forEachAliveInRadius`（回呼在走訪完網格後才執行，所以回呼裡殺敵是安全的；回呼引發的另一次查詢把結果寫在後面，也不會互相蓋掉）、`anyAliveInRadius`、`nearestAlive`。都不配置記憶體。

## 危險區域與 Boss（`game/Hazards.ts`、`game/enemies/`）

- **招式**：`content/enemyArts.ts` 的 `ENEMY_ARTS` 決定誰會哪一招；`EnemyAI` 決定何時出招（`swarm.turns` 輪流），`enemies/arts.ts` 的 `begin` 鋪上預告、`release` 放出飛刃與環。危險區塊帶 `look`（陣營的樣子）與 `thrown`（飛過來的東西），只有畫面會讀。首領的標記不必一一指定：`Session.updateBosses` 依 `BOSS_LOOKS` 設好 `hazards.mood`，沒有自帶樣子的標記就用它（終極招式與風暴除外）。同時出招的上限在 `ARTS_AT_ONCE` 與 `BALANCE.enemy.thrusts`。
- **畫面**：`render/HazardView` 畫標記，`render/EnemyShots` 畫飛行物、擴散的環與標記長滿的部分，`render/vfx/landings.ts` 畫落地。

- **原則：先預告，再傷害。** 所有敵方攻擊都經過 `Hazards`：
  - `strike`：預告一段時間後結算一次（圓形、直線、扇形、留缺口的冰環、只有安全圈不受傷的冰風暴）。熔岩裂口的噴發也是圓形 `strike`。
  - `zone`：持續存在的區域（哀悼者的減速霧）。`fire` 是會燃燒的 `zone`：英雄踏進去立刻點火，之後每秒再加層數；兵種每 0.5 秒受到固定的燃燒傷害（不疊層數）。
  - `warning`：純提示（施法圈、瞄準線）。
  - `shoot`：敵方彈道，碰到英雄或兵種結算。
  - **燃燒**：`strike` 與彈道可帶 `burn`（打到英雄就加幾層，即使英雄在受傷後的無敵時間內、傷害沒有成立），`burnLethal` 標記 Boss 的火可以燒死人。層數與結算在 `Hero`（`ignite`、`updateBurn`、`extinguish`）：每 0.5 秒依層數扣血、離開火源每 1.5 秒掉一層、燃燒中回血減半；護盾會擋，護甲與無敵時間不擋；一般的火最多燒到 `BALANCE.burn.floor`（一半生命）就停。數字在 `BALANCE.burn`。Session 只在局進行中結算燃燒，結束時熄滅。
- `Hazards` 是純模擬（Node 可測）；外觀在 `render/HazardView.ts`：預告是半透明填色加上閃爍的深紅邊框（`HOSTILE_FX`，不論填色），結算瞬間變亮，安全圈畫成綠色，燃燒地面會閃爍（和靜止的減速霧區分）；敵方投射物外面套一層深紅光暈。我方的效果不使用這個顏色，敵我一眼可分。
- **EnemyAI**：骨弓手與棘刺投手進入射程停下瞄準後射擊；骨騎兵、夢魘騎士、骨魔像與熔岩巨像蓄力後衝鋒（巨型的落點再重擊）；死靈法師與邪教召喚師保持距離、施法復活屍體，屍體不夠時從地面叫出新的（各自的 `summons`：骷髏或小鬼）。
- **Boss 腳本**（`BossBrain`）：Session 在事件生成 Boss 時建立，依 `uid` 每幀驅動，並提供 Boss 血條的狀態文字（例如「無敵：剩 3 名死靈法師」）。
  - 死亡騎士：靠近時三段扇形連斬；定時召喚骷髏。
  - 巫妖王：三階段——冰環與冰彈 → 無敵並召喚 4 名原地施法的死靈法師 → 冰風暴。
  - 深淵處刑者：靠近時兩次直線劈砍、接著繞身重擊（先側閃、再退開）；每第三輪召喚小鬼。
  - 灰燼公爵：三階段——火球與隕石（一顆落在英雄身上） → 60% 熔岩湧動：走向英雄、附近所有裂口輪流噴發、身邊爆炎 → 30% 灰燼審判：十字火線（每次轉 45°）與更密的隕石。
- **戰場**：`Session.restart(boosts, hero, stage)` 換戰場的時間表、熔岩裂口與最終 Boss；`main.ts` 的 `dressStage` 換天空、光、地面與裝飾（裝飾在第一次用到時才建）。敵人只載入、烘焙這個戰場用得到的（見「載入」）。

## 戰鬥（`game/Session.ts` 與 `game/weapons/`）

- **Session** 擁有規則與順序；英雄、敵群、寶石、特效只是被它驅動的零件。
- **武器**：實作 `Weapon` 介面（`update(dt, ctx)`、`level`、`clear()`），數值全部從 `content/upgrades.ts` 依等級讀取。新增武器 = 新增一個檔案 + 在 `upgrades.ts` 加數值 + 在 `weapons/index.ts` 註冊。
  - 旋風劍斬：冷卻到就傷害半徑內所有敵人。
  - 火球投擲：每顆火球飛向不同的最近敵人，碰到敵人或抵達時爆炸、範圍傷害。
  - 連鎖閃電：打最近的敵人，再跳到附近未被打過的敵人。
  - 冰霜新星：周圍範圍傷害並減速。
  - 奧術飛彈：追蹤飛彈，依 `uid` 追同一個目標，目標死了就換最近的。
  - 聖光審判：在附近敵人身上預告光柱，延遲後落下範圍傷害。
- **被動**：`PassiveStats` 每一項都是加法或乘法（名稱以 `Mul` 結尾的相乘），`passiveStats()` 依等級合併；Session 把結果寫進英雄（移速、生命、拾取、護甲、回血）與 `CombatContext`（範圍、冷卻倍率）。
- **抽卡佇列**：升級、招募關、寶箱、魂晶都排進同一個佇列，依序開啟，所以一次升多級又開寶箱也不會漏。
- **武器進化**（`content/evolutions.ts`、`weapons/evolved/`）：
  - `Loadout.evolvable()` 列出滿級且未進化的武器。Session 在擊殺時（`maybeDropSoul`）為其中第一把「還沒有魂晶在路上」的武器擲骰：精英與 Boss 必掉、一般敵人 0.4%、250 次擊殺保底。
  - 魂晶（`SoulCrystals`）記得綁定的武器；撿到時排入 `evolve` 抽卡，卡片是該武器的 3 種型態（`Offer` 的 `evolve` 種類）。
  - 選單與卡片：
    - `src/render/Portraits.ts`：頭像。介面只認得 `PortraitSource.paint(img, 誰)`，模型載入後才畫，一幀最多一張。模型由 `GameAssets.unitOf` 取得，`LoadQueue.arrival` 等它載入。
    - `src/render/MenuCamera.ts`：選單後面的鏡頭。`menuPose` 決定英雄在每個畫面站哪裡，`strollPose` 是在營地走動時的取景；要出現在選單背景的物件得打開 `MENU_LAYER`（`main.ts` 的 `inMenus`）。
    - 營地（標題畫面也在這裡）：
      - `src/content/campGround.ts`：每個地方的位置、說的話、布景。營地在世界的另一頭（z = 6000），看不到任何戰場。
      - `src/game/camp/`：純邏輯，Node 可測。`growth.ts` 從存檔算出營地長到哪裡；`CampWalk.ts` 走動、碰撞、走近誰、點擊後自己走過去（被擋住就換另一邊繞，到了說話的一定是點的那一位）；`talk.ts` 誰說哪一句；`calendar.ts` 今天是哪個節日（農曆由 `Intl` 的中國曆換算）。
      - `src/content/festivals.ts`：九個節日的日期、台詞與佈置的顏色。`src/render/camp/festive.ts` 蓋出火邊、角落、牆上與營門的東西（併進營地的網格，發亮的另成一個），`airs.ts` 是空中飄的；`solids.ts` 是兩邊共用的積木，朝上的面在這裡塗上雪或花。
      - `src/render/camp/`：`Campground` 把走動、說話、鏡頭與畫面接起來，`main` 只跟它說話；`CampView` 決定擺什麼、誰在場；`props.ts` 把帳篷、工坊、木牆合成一個網格；`fires.ts` 火、火星、煙與地上的光；`Person.ts` 住在營地的人。
      - `src/ui/CampScreen.ts` 有兩種樣子：走動時只有上方的列、牌子與對話；打開分頁時才是整片面板。
    - `src/ui/art.ts`：圖示、頭像、小格、標籤四個積木。`src/ui/draftCard.ts`：一張抽卡。`src/ui/camp/`：`Showcase`（圖示格加說明欄）與五個分頁的內容。
    - `src/content/menuIcons.ts`、`cardIcons.ts`：選單與卡片的圖示；`mainColour` 取一張圖的主色當底色。
    - 樣式分三個檔：`src/style.css`（戰鬥畫面與共用外框）、`src/menus.css`（選單）、`src/cards.css`（抽卡）。每個檔案最後依序是窄螢幕（寬 600 以下）與矮螢幕（高 520 以下）的排法。
  - 萬軍化身：
    - `src/content/colossi.ts`：所有數值、七尊的名稱與說明。`src/game/colossus/Colossus.ts`：軍勢、呼叫、走位、出手、結束；`greatMoves.ts`：七個大招，各是一個小函式；`colossusCues.ts`：提示名稱。
    - `src/game/army/Army.ts` 的 `gather`／`release`：士兵進入與離開巨像。`Session` 只轉交傷害、更新與重置。
    - 外觀：`src/content/colossi.ts` 的 `unit` 是素材包的模型；`src/render/colossusLooks.ts` 列出每尊的光色與每一招用哪個動畫片段的哪一段（`lands` 是打中的那一刻，`shareAt` 讓它落在規則算傷害的時間）；`ColossusView.ts` 放大模型、把飾色換成陣營的光、描邊，擋到英雄時變半透明（深度分身避免看見內部），腳下的圈是剩餘時間。`src/render/groundLight.ts` 的圈與弧和坐騎共用。
    - 化身的模型在軍隊有了士兵之後就先載入並編譯（`main.ts` 的 `foreseeColossus`），第一次合體才不會卡住。
    - `colossusSpectacles.ts`、`src/feel/colossusResponses.ts` 是特效與音效；`src/ui/ColossusButton.ts` 是按鈕兼量表。
  - 坐騎：
    - `src/content/mounts.ts`：所有數值、五種巨獸的特性與文字。`src/game/mounts/Mounts.ts`：跪下、騎上、踩踏、承受傷害、散架；`mountCues.ts`：提示名稱。
    - 掛鉤：`Session` 在精英倒下時問 `mounts.fell()`，是巨獸就不留屍體；`Hero.guard` 把傷害轉給坐騎；`Mounts.pace` 改變英雄的速度；`Director` 在騎乘時讓敵人從前方更快出現（`MOUNT.rush`），之後補回來；`Army` 讓士兵離遠一點；`EnemySwarm.fling` 讓被踩死的身體飛出去。
    - `src/render/MountView.ts`、`mountSpectacles.ts`、`src/feel/mountResponses.ts` 是外觀、特效與音效；畫面外的箭頭用 `markers.ts` 的馬蹄鐵；騎過哪幾種存在 `SaveData.mounts`，舊存檔讀成空的。
    - 模擬：`SIM_MOUNTS=none` 不讓巨獸跪下；`src/game/mounts.sim.test.ts` 比較騎與不騎。
  - 降將與叫陣：
    - `src/content/generals.ts`：所有數值與文字；`generalIcons.ts` 是五種特性的圖示。`src/game/generals/Generals.ts`：跪下、選擇、跟隨、出手、倒下；`generalMoves.ts`：五個大招；`Challenge.ts`：叫陣的圈子；`standOff.ts`：把人群趕出一個圓；`generalCues.ts`：提示名稱。
    - 掛鉤：`Session` 在小頭目倒下時問 `generals.fell()`，不留屍體；`Hazards.guest` 與 `Army.comrade` 讓敵人的招式與人群也碰得到他；`Hazards.might` 是出手的首領的威力（叫陣時打折）；`Director.rush` 小於 1 時少來一些敵人；`EnemyAI.update` 的 `watching` 讓圍觀的敵人不出手。
    - 外觀：`src/render/GeneralView.ts`（放大的小頭目模型、描邊、腳下的光圈）、`generalLooks.ts`（每一擊用哪個動畫片段的哪一段，`lands` 是打中的那一刻）、`ChallengeView.ts`（圈、戰旗、光幕、鼓聲的波紋）、`generalSpectacles.ts`、`src/feel/generalResponses.ts`。
    - 介面：`src/ui/GeneralCard.ts` 是靠近時的小卡；軍隊清單第一格是將領；畫面外的箭頭用 `WHITE_FLAG`。收過哪幾名存在 `SaveData.generals`，舊存檔讀成空的。
    - 叫陣者來自別的戰場，模型不在這一局的清單裡：`main.ts` 在 0:45 之後才載入（`CHALLENGER_FROM`），載好以前 `challenge.ready` 是 false，他就不來。
    - 模擬：預設不放叫陣與降將，`generals: true` 才放（`SIM_GENERALS=all` 全部打開）；`src/game/generals.sim.test.ts` 比較有與沒有。`RunResult.duel` 與 `RunResult.generals` 記下經過。
  - 天降異象：
    - 規則：`src/content/omens.ts`（時間、文字、數值）、`src/game/omens/`（`OmenSchedule` 決定何時和哪一種，`Omens` 負責預告、進行、在塔裡暫停和還原，每種異象一個檔案）。`Session` 只問它四件事：`steer`（移動）、`pace`（敵人的時間）、`silent`（武器）、`died`（有人倒下）；`RunMode.calm` 是不放異象的一局。
    - 敵群的鉤子：`EnemySwarm` 的 `mark`（每個敵人一格備註）、`heading`（追擊方向）、`blind`（看不見英雄的距離）、`lookOf`（借用模型）；`Army.fury`（兵種攻速）。見過的異象存在 `SaveData.omens`，舊存檔讀成空的。
    - 畫面和聲音：`src/render/OmenView.ts`（天色、薄幕、浮塵、圓環、眼睛、光線、金塊）、`GhostCrowd.ts`（鬼魂）、`omenSpectacles.ts`、`src/feel/omenResponses.ts`、`src/ui/OmenHud.ts`（預告和標籤）、`src/fxPreview/OmenShow.ts`（圖鑑）。
    - 模擬：`SIM_OMENS=none` 不放異象，`SIM_OMENS=twins` 每次都放那一種；`RunResult.omens` 記下每次異象期間失去的生命、擊殺數、長度和是否陣亡。
    - 鏡中之我：`omens/mirror.ts` 每步把倒影放到鏡子該映出英雄的位置。倒影是敵群裡的一員（`reflection`），`bodiless` 讓 `EnemySwarm` 不移動、不擠開他；招式借用 `enemies/arts.ts`，每把武器對應哪一招寫在 `MIRROR_ARTS`。`Hazards.crossfire` 指定誰的攻擊也會打中敵人。
    - 時光殘影：`omens/echo.ts` 記下英雄兩秒內走過的路、打出的傷害（`guard`）和武器發出的提示（`Omen.heard`，由 `Session` 給武器的 `ctx.cues` 轉來），時間到就重播。
    - 兩者都用 `src/render/HeroDouble.ts` 複製英雄的模型，再由 `MirrorView.ts`、`EchoView.ts` 決定顏色與標記。`Omen.over` 讓異象可以提早結束。
    - 眾神的遊戲（木頭人、岩漿地板、蹴鞠）的畫面在 `src/render/GamesView.ts`：地上的眼睛和岩漿各是一個著色器平面，島的位置每幀以 uniform 傳入；`EnemySwarm.meek` 讓天眼底下誰也不咬人。
    - 萬物有形（骨牌、陰陽、泡影）的畫面在 `src/render/ShapesView.ts`：立著和倒下的石牌是同一批 instance，點數寫在屬性裡；太極是一個著色器平面，和 `Yinyang.at()` 用同一條算式分陰陽；泡泡是面向鏡頭的圓片。`EnemySwarm.stony` 把小兵畫成石頭；`afloat` 是被舉在半空的高度，和 `away`（退出戰鬥）一起用，就看得到卻打不到。
  - 三十六計（敵方軍師）：
    - 規則：`src/content/ploys.ts`（文字、時間、數值）、`src/game/ploys/`：`Ploys` 負責排程、預告、進行與結局，每條計一個檔案（`Ploy` 介面：`start`、`update` 回傳識破／上當／沒理他，可選的 `guard` 決定打在誰身上只剩幾成、`shadows` 影子幾個、`straw` 是不是草人）；`Bags` 是錦囊。排程和天降異象共用 `src/game/Schedule.ts`。
    - 演戲的人：`PloyContext.troupe` 記著誰在演（`Ploys.acts`），`EnemyAI` 不讓他們出手；`castOf` 從戰場的兵種表挑出步兵、騎兵、重甲與精英，每個戰場用自己的人。`trap()` 是上當時的一擊，扣的比例固定，不受護甲與戰場影響，也殺不死人。
    - 只演戲、誰也碰不到的人（揹寶箱的、兩隊互打的）用 `aside()` 請到一旁，`loose()` 放回場上；`inView()` 挑橫放與直立畫面都看得見的方位。地上的圈由 `PloyView.drawBait` 畫，半徑直接讀規則的數值。
    - `answerTo(rule, …)`：識破的人此刻該往哪裡走。機器人（`Bot.wits`）和圖鑑的示範都問它，所以「破綻說得通」有測試與模擬把關。
    - 畫面和聲音：`src/render/PloyView.ts`（旗、鳥、會呼吸的寶箱、城門與彈琴的人、鐵鍊、火）、`ploySpectacles.ts`、`src/feel/ployResponses.ts`、`src/ui/PloyHud.ts`（卷軸、倒數、錦囊）、`src/fxPreview/PloyShow.ts`（圖鑑）。`BlobShadows.crowd` 照 `Ploys.shadows` 畫影子，`EnemyModels.update` 的 `plain` 藏起演戲者的精英標記。
    - 遇過、識破與開過的錦囊存在 `SaveData.ploys`（`src/meta/ploys.ts`），舊存檔讀成空的。
    - 模擬：`SIM_PLOYS=none|fool|sage`（不來、完全看不懂、全都看得懂；預設一半一半），`src/game/ploys.sim.test.ts` 比較四種。
  - 遠征：
    - 規則：`src/content/march.ts`（站的種類、強度、文字）、`src/game/march/Route.ts`（由種子畫出疆土、落點與不交叉的道路）、`March.ts`（一站的開始、等待、收場與下一站）。`Session` 只負責把這一局搬到那個戰場（`layField`）與出題：地圖是一種抽卡（`draft === "road"`），紮營是另一種（`draft === "rest"`），所以鍵盤、手把、機器人與測試都走 `session.choose`。
    - `March.stage` 是「這一站當下的戰場」：借用原戰場的兵種表，時間換成一站的長度，強度照走到第幾站。`enemiesAt(stop)` 列出可能出現的敵人，讓模型在走路的時候先載入。
    - 輿圖：`src/render/mapPaint.ts` 算出紙、疆土的水彩、地形筆觸與道路，全部是像素點，不用圖檔；地形會避開落點、道路與地名。`src/ui/MarchMap.ts` 放上可以點的落點、英雄與說明，直立的手機上地圖由下往上走。繪卷用同一套畫法（`paintChart`）。
    - 畫面與聲音：`src/ui/MarchHud.ts`（倒數旁的圖示與九個小點）、`src/ui/marchTrail.ts`（結算的一排站）、`src/render/marchSpectacles.ts`、`src/feel/marchResponses.ts`，樣式在 `src/march.css`。
    - 奇遇：`src/content/fates.ts` 是十八段場景的文字、做法與後果（`Boon` 立刻給，`VowDef` 之後到期）；`src/game/march/Fates.ts` 記著遇到誰、答應過什麼、敵人因此變成怎樣，`riddle.ts` 出三尊石像的題。`March.hold` 在每一站開打前問 `fates.fallen()` 有什麼到期；給的東西走 `Session.decide`，都是原本的抽卡（`draft === "chance"`）。
    - 奇遇的畫面：`src/render/fateScenes.ts` 用低多邊形零件描述每個場景，`FateView.ts` 合成網格並放上人物（用 `camp/Person`），`FollowCamera.closeIn` 拉近鏡頭；卡片在 `src/ui/fateCard.ts` 與 `src/fates.css`，圖示在 `src/content/fateIcons.ts`。做過的事存在 `SaveData.fates`（「場景/做法」），圖鑑在 `src/ui/camp/fateShelf.ts`。
    - 存檔：`SaveData.march`（`src/meta/march.ts`）記出征、完成、最遠與累計站數，以及上次是不是選遠征。
    - 模擬：`PlayJob.march`（走哪些戰場、偏好哪種站），`src/game/march.sim.test.ts`。
  - 鏡中擂台：
    - 規則：`src/content/arena.ts`（回合、彩頭、自縛、喝采、禮物、擂主的文字與數值，以及由種子排出對手的 `Lineup`）、`src/game/arena/`：`Arena` 是一局的流程（休息、關口、對戰、結束），`Crowd` 是觀眾，`ChampionBrain` 是最後的倒影（用 `STOLEN_ARTS` 出招，和宿敵同一套）。通天塔與擂台共用 `src/game/BossRing.ts`：誰站在台上、誰算首領、血條、英雄不能走出去。
    - `Session` 只問 `ring`（通天塔或擂台，誰在進行就是誰），所以首領的行為、預警、血條不分場合。`RunMode.arena` 帶著自縛與擂主進來，`RunReport.arena` 帶著結果出去。
    - 自動玩的走法在 `arenaBot.ts`；模擬是 `src/game/arena.sim.test.ts`。
    - 畫面：`src/render/ArenaView.ts` 與 `src/render/arena/`（鏡面、看台、關口、禮物、倒影）。`mirrorPass.ts` 把攝影機翻到鏡面底下再畫一次，只畫角色與站在台上的東西（`signLayer.ts` 的招牌不進倒影）；台上只有幾個人，所以省電模式也照畫，只是看台少畫後排的影子。擂台有自己的鏡頭（`RING_SHOT`），`FollowCamera.sight` 讓首領指標照實際的鏡頭算。
    - 特效與聲音：`arenaSpectacles.ts`、`arenaResponses.ts`；介面：`src/ui/arenaMode.ts`（選單卡片）、`ArenaHud.ts`（喝采、回合、關口）、`arenaUi.ts`（結算與營地），樣式在 `src/arena.css`。
    - 存檔：`SaveData.arena`（`src/meta/arena.ts`）記場數、勝場、每位英雄的最佳、上次立下的與守過的自縛，以及擂主。
  - 換你當魔王：
    - 規則：`src/content/throne.ts`（一夜的長度、魔氣、牌、絕活、魔令、來頭、七張寶座的文字與數值）、`throneLines.ts`（英雄的台詞與第一夜的提示）、`src/game/throne/`：`Throne` 是一夜的流程（魔氣、鑽出來的部下、陷阱、魔令、親自上場），`Hand` 是牌組與手牌，`Aim` 是「拿著哪張牌、指著哪裡」，`arts.ts` 是七種絕活。
    - 英雄由 `Bot`（和平衡模擬同一個）操作：`Throne` 每一步問它往哪裡走、升級選什麼；玩家的方向鍵只帶著魔王本人。`RunMode.throne` 帶著來頭進來，`RunReport.throne` 帶著結果出去。
    - **署名**：夜裡每一道預警與投射物都寫著是誰放的（`EnemyAI.signs`、`Hazards.actor`；不是敵人放的用負數）。`Hero.weigh` 在挨打的那一刻問 `Throne`：這一下是哪張牌的、值多少。結算的「誰傷了他」與每張牌的力道都從這裡來。
    - 模擬：`PlayJob.throne`（來頭與哪一種玩家）、`throneBot.ts`（什麼都不做、亂放、會算三種玩家）、`src/game/throne.sim.test.ts`。`SIM_CARD=mob` 讓整夜只有同一張牌，用來量每張牌值多少。
    - 畫面：`src/render/ThroneView.ts`（跟著英雄的鏡頭 `THRONE_SHOT`、地上的黑池、只有玩家看得見的陷阱、荊棘籠、瞄準的圈線與落點）、`throneSpectacles.ts`（絕活留在地上的火、沼、冰也在這裡，落地時由 `arts.ts` 通知）、`src/feel/throneResponses.ts`；介面：`src/ui/throneMode.ts`（選單卡片）、`src/ui/throne/`（`PreyBar` 上方的獵物、`Court` 下方的手牌、`ThroneHud` 把滑鼠、手指、鍵盤與手把接到 `Aim`、`nightLeaves` 暫停選單的牌組與魔令）、`throneUi.ts`（結算與營地），樣式在 `src/throne.css`。圖鑑用 `src/fxPreview/ThroneShow.ts` 直接跑這個模式的規則，卡片列在 `throneShows.ts`。
    - 存檔：`SaveData.throne`（`src/meta/throne.ts`）記場數、勝場、每位英雄的最佳、上次選的來頭與寶座，以及今天領過哪幾種戰功。`Progress.recordNight` 只記這些，不動英雄的任何戰績。
  - 夜襲營地（[決策 145](DECISIONS.md)）：
    - 規則：`src/content/raid.ts`（五更、三種夜晚、八處崗位、進來的路）、`src/game/raid/`：`night.ts` 事先排好整夜誰從哪裡來、去哪裡，`Place` 是一處崗位或營火，`Guards` 是守夜的英雄（去哪裡、打誰、倒下與起身），`arts.ts` 是他們的成名技，`Raid` 把這些串起來。
    - 敵人要去哪裡由 `EnemySwarm.heading` 給（沒有這一局時是 `undefined`，走原本的路）；崗位與英雄用 `Hazards.hosts` 挨首領的招式、用 `Blockers` 擋路並承受近身的傷害；英雄倒下時 `Hero.onLast` 把他抬回火旁。三者在 `Raid.reset(null)` 都會還原。
    - 畫面：營地本來就有自己的場景，所以 `Campground.besiege()` 把它擺到原點、讓大家站起來，`arrive()` 再放回去；`src/render/RaidView.ts` 與 `src/render/raid/`（腳下的環、守夜的英雄、入侵記號）、`raidSpectacles.ts`、`src/feel/raidResponses.ts`。天色是 `SKIES.camp`，照一夜的時辰走。
    - 介面：`src/ui/raidMode.ts`（選單卡片）、`src/ui/raid/`（`RaidHud` 更次、營火、崗位與畫面邊緣的箭頭，`raidLeaf` 暫停頁的營地）、`raidUi.ts`（結算與營地），樣式在 `src/raid.css`。
    - 存檔：`SaveData.raid`（`src/meta/raid.ts`）；`layCard` 照存檔決定誰上陣、每處崗位幾級。傷害表裡守夜的英雄記成 `guard:<英雄>`，因為旗手與旗架同名。
    - 模擬：`src/game/sim/raid.ts`、`src/game/raid.sim.test.ts`（`N`、`GRADE`、`CAMP=young|grown|full`、`HERO`、`LANDS`、`STILL`）。
  - 沙盤推演（[決策 144](DECISIONS.md)）：
    - 規則：`src/content/sand.ts`（格子、軍餉、三種沙盤、十陣的名字、計策、`SEATS` 英雄在沙盤上的特性、`SAND_LANDS` 各戰場的修正）、`src/game/sand/`：`Board` 只管誰在哪一格、軍餉與市集，`SandTable` 是一局的流程（擺、打、重擺、計策），`arrays.ts` 排出十陣，`sandBot.ts` 是會擺與亂擺的電腦（展示、模擬與 `__game.skip` 都用它）。
    - 擺的時候是一種抽卡（`draft === "plan"`），所以時間停住、暫停與重演都照舊。玩家做的每件事走 `SandTable.act(order, a, b)`，重演記的就是這些（`src/game/replay/orders.ts` 的 `sand`）；`Theatre` 播放時每一步停 0.2 秒。
    - `Session` 在沙盤上不掉東西、不升級、不出事件；兵站在自己的格子、不跟隨英雄（`Army.stations`），單次傷害上限是 `Army.mostAtOnce`，`heroDef` 換成 `SEAT_DEFS`。
    - 畫面：`src/render/SandView.ts`（桌子、沙、格子與每個人腳下的圓座，第一次用到才建）、`src/render/sand/tableSet.ts`（桌上的東西）、`sandSpectacles.ts`、`src/feel/sandResponses.ts`。原戰場的裝飾收起來，地面換成那個戰場顏色的沙。
    - 介面：`src/ui/sandMode.ts`（選單卡片）、`src/ui/sand/`（`SandHud` 市集與格子、`PieceCard` 看一個人、`arrayArt` 從規則畫出陣圖、`sandLeaves` 暫停頁的十陣圖與計策）、`sandUi.ts`（結算與營地），樣式在 `src/sand.css`。
    - 存檔：`SaveData.sand`（`src/meta/sand.ts`）記場數、勝場、每位英雄在每種沙盤的最遠、上次選的難度，以及今天已經領過幾陣的戰功。
    - 模擬：`src/game/sim/sand.ts`、`src/game/sand.sim.test.ts`（`N`、`GRADE`、`HERO`、`PLAYER=hasty`、`LANDS`）。每位英雄各抽自己的戰場，所以比的是英雄而不是戰場。
  - 英雄外傳：
    - 規則：`src/content/tales.ts`（十段的文字、數值、勳章門檻、會用到的敵人與兵種）、`src/game/tale/`：`Tale` 是一段的流程（開頭、進行、收場、勳章），`stories/` 一段一個檔案，都實作 `story.ts` 的 `Story`（`start`、`step`、`tally`、`score`，電腦往哪走的 `lure`，時間到的 `late`）。共用的有 `Tide`（一波波走出來的敵人）與 `around`（從哪裡冒出來）。
    - `RunMode.tale` 帶進來，`RunReport.tale` 帶出去。`Session` 在外傳裡不掉東西、不升級、不出事件；`Colossus.reset(true)` 讓萬軍化身叫不出來，陣形鍵只有帶兵的段落有用。
    - 畫面：`src/render/TaleView.ts` 換場景，`src/render/tale/` 一段一個 `TaleScene`（固定鏡頭的 `shot`、天色、佈景），`kit.ts` 是共用積木（圈、大批同形零件、英雄的替身）。丟掉場景前先呼叫它的 `drop()`。外傳進行中，原戰場的裝飾與石頭會收起來（`Ground.clear`）。特效在 `taleSpectacles.ts`，聲音與手感在 `src/feel/taleResponses.ts`，cue 的名字在 `taleCues.ts`。
    - 介面：`src/ui/taleMode.ts`（選單卡片）、`TaleHud.ts`（上方的數字、勳章、時間）、`taleUi.ts`（結局那一頁、暫停選單那一頁），樣式在 `src/tale.css`；圖鑑在 `src/ui/camp/taleShelf.ts`。
    - 存檔：`SaveData.tales`（`src/meta/tales.ts`）記每位英雄的最佳與勳章數；`Progress.recordTale` 只記這些與戰功，不動英雄的任何戰績。
    - 模擬：`src/game/sim/tale.ts`、`src/game/tales.sim.test.ts`（`HERO=banner,harpist` 挑幾段，`N` 是各幾次）。
  - 戰書（[決策 141](DECISIONS.md)）：
    - `src/meta/letter.ts`（沒有 DOM）：`Letter` 的內容、`sealLetter`／`openLetter`（位元組加驗算，轉成網址能用的字）、`letterOf`（哪些局能寄）、`against`（誰比較好）、存檔裡的 `LetterBook`。**新英雄與新戰場要加在 `LETTER_HEROES`、`LETTER_LANDS` 的最後面**，寄出去的信才讀得回來；有測試擋著。
    - `src/meta/Letterbox.ts`：讀網址的 `#d=`，把還沒勝過的那一封留在 `localStorage` 的 `lastBanner.letter`（在存檔之外）。
    - 介面：`src/ui/LetterSheet.ts`（標題畫面上的信紙）、`LetterHud.ts`（應戰時的差距，也替下一封記下每分鐘的擊倒數）、`letterUi.ts`（文字與結算那一行），樣式在 `src/letter.css`。
    - `main.ts` 的 `answer(letter)` 用信裡的種子開局，`duel` 是正在應戰的那一封；`Progress.recordRun` 的第三個參數是它，戰場走 `recordDuel`，不動任何戰績。
  - 留影（[決策 143](DECISIONS.md)）：`src/ui/PhotoMode.ts`（取景與按鍵；`#app.posing` 時其他介面全部隱藏）、`FollowCamera.hold()`（停住的鏡頭，`SIGN_LAYER` 上的記號不畫）、`src/render/Film.ts` 的 `snapshot()`（和錄影用同一套合成）。只在時間停住時能用，所以不影響對局與重演。
  - 練武場（[決策 142](DECISIONS.md)）：
    - 規則：`src/game/yard/racks.ts`（架上有什麼、每樣有幾步、`put` 拿起或放回）與 `Yard.ts`（木人或會動手的對手）。`RunMode.yard` 開啟，`Session.outfit(piece, step)` 只在這裡有用；數值在 `src/content/yard.ts`。
    - 介面：`src/ui/YardPanel.ts` 與 `src/yard.css`；傷害表 `src/ui/meterTable.ts` 和暫停畫面共用。`main.ts` 的 `startRun(…, { yard: true })` 進場，離開時回到選英雄。
    - 展示頁的十封戰書：`src/fxPreview/letters.ts`。
  - 賭坊：
    - 規則：`src/content/den.ts`（押注、獎品換算、骰盅的賠率）、`pachinko.ts`（盤面）、`racers.ts`（跑者與怪癖）；`src/game/den/`：`dice.ts` 擲骰，`Pachinko` 用固定步長算每一顆球（圓對圓、圓對線）與輪盤，`Race` 跑一場，`Bookmaker` 試跑之後定賠率。都能指定種子；畫面與聲音只讀它們的 `news`。
    - 夾娃娃機（`game/den/claw.ts`）：每隻娃娃是幾顆用形狀匹配綁在一起的球，爪子是九顆不動的球。抓得多牢由爪子下方的重量占比決定，回程會打折，低於門檻就滑掉。推金山（`pusher.ts`）：每枚錢幣是一片有高度的圓，沒有自己的速度，只會被推、被底下的帶著走、或掉下去；新的一堆先跑幾個來回壓實，每個影格做一點。
    - 娃娃（`src/render/den/Plush.ts`）：把真模型的待機姿勢烘成靜態網格，頭放大、武器縮小，外面加一圈描邊；`PlushShop` 每種只做一次，兩張檯子共用。
    - 存檔：`SaveData.den`（`src/meta/den.ts`）記擺了幾張檯子、寶箱、零頭、各桌玩過幾把、最大一把與請客的日期。押注先扣（`Progress.stakeDen`），結果出來才付（`payDen`）；玩到一半離開，由那張檯子的 `leave()` 結清。
    - 畫面：`src/render/den/`：`DenView` 管鏡頭與站在檯子旁的兩個人，每張檯子是一個 `DenSet`（自己的模型，加上 `shot`：要看到多大一塊），第一次走到才建。`kit.ts`、`Figure`（真模型的人）、`Bits`（碎屑）、`Pops`（頭上的圖示）、`Coins` 是共用的積木。鏡頭依介面沒遮到的範圍取景，手機直放時改用 `must`。
    - 介面：`src/ui/den/`：`DenScreen` 是外框（檯子、獎品、押注、寶箱），每張檯子一個 `Play`（`begin`、`push`、`update`、`key`、`touch`、`leave`）。加一張檯子：一個 `Play`、一個 `DenSet`、`TABLES` 一筆。樣式在 `src/den.css`。
    - 模擬：`npm run sim -- den` 量長期回報率。
  - 亡者大軍（巫妖王的特性）：
    - 規則：`src/content/risen.ts`（數值）、`src/game/Risen.ts`（誰站起來、何時炸開、傷害記成 `risen`）。`src/game/Pack.ts` 是一群「站在英雄這邊、長得像小兵」的人形：追擊、出手、彼此隔開，異象「亡者倒戈」也用它。
    - 掛鉤：`HeroDef.raises` 打開；`Session` 在有人倒下時呼叫 `risen.fell()`；`EnemySwarm.lure` 讓附近的敵人改追亡者（只在場上有亡者時才掛上）。
    - 畫面：`src/render/RisenView.ts` 用 `GhostCrowd` 畫，每種兵一次繪製，場上出現新的兵種時先編譯好著色器；`risenSpectacles.ts` 是爬起來與炸開的特效。圖鑑的「英雄」一區直接跑同一份規則。
    - 模擬：`RunResult.risenShare` 是亡者佔的傷害。
  - 命運賭徒：
    - 骰子：`src/game/weapons/FateDice.ts`。點數在擲出的那一刻就決定，`DiceTray` 管飛行、落地與躺著的時間，`blast` 把點數換成傷害與範圍；三種型態在 `evolved/dice.ts`，融合技在 `fused/Windfall.ts`。
    - 畫面：`src/render/vfx/dieFaces.ts` 算出「讓這一面朝上」的旋轉，飛行時由翻滾慢慢轉到那一面；地上的點數是 `Marks.ts` 的 `MARK.pips`；時刻與特效的對照在 `src/render/diceSpectacles.ts`。
    - 蓋牌：`HeroDef.gambles` 打開，`Loadout.withGamble` 在一般升級的後面多放一張 `gamble`，內容抽牌時就決定。亂數只在賭徒的局裡多抽，其他英雄同一個種子的抽卡不變。`GameUi.turnOver` 翻牌、停 1.1 秒再收下。
  - 異界裂縫：
    - 規則：`src/content/rifts.ts`（時間、每個世界的文字、星數門檻、光線、地面與景物）、`src/game/rift/Rift.ts`（何時裂開、進出、計分、獎勵）、`world.ts`（每個世界要有的東西與共用的小工具）、`worlds.ts`（小人國、獵場、夢境，以及 `createWorld`）、`Snowball.ts`、`Chess.ts`、`Maze.ts`、`Overlord.ts`、`Gates.ts`、`Puppets.ts`、`Drums.ts`、`Ink.ts`、`Pinball.ts`（每個世界一個類別：`start`、`update`，可選的 `heading` 決定小兵往哪走、`press` 是英雄的那顆按鈕、`body` 是英雄在裡面有多寬，`lure` 是玩家此刻會去的地方，給機器人與圖鑑用）、`riftCues.ts`。
    - 收起戰場：`src/game/aside.ts` 的 `putFieldAside` 把敵人、寶石、寶箱、掉落物整組收走，回來時照原樣放回，所有計時往後延；通天塔也用它。士兵用 `Army.gather`／`release` 收放，不會因此復活。
    - 掛鉤：`Session` 在英雄移動之後呼叫 `rift.step()`，之後才讀英雄的位置，因為他可能已經在別的地方（`RIFT.place`，離戰場 6 公里）。`rift.inside` 時，武器、士兵、導演、異象、首領與關卡機關都不跑，危險區只畫不傷人。`EnemySwarm.girth` 讓小人站得更密。
    - 畫面和聲音：`src/render/RiftView.ts`（裂縫、心火、金幣）、`SnowballView.ts`（雪球、黏在上面的人、營火；人用 `GhostCrowd` 的實心模式畫，每種兵一次繪製）、`ChessView.ts`（棋盤、發亮的格子、四周的巨大棋子）、`MazeView.ts`（牆與霓虹邊、光點、鬼魂；鬼魂用 `GhostCrowd` 畫，不在敵群裡）、`PuppetView.ts`（戲台、布幕、幕、燈籠、操縱桿與看戲的人；布幕上的剪影由 `shadowCloth.ts` 逐點畫成一張可以接成一圈的圖）、`DrumsView.ts`（鼓、光圈、火把、字）與 `CampDrummers.ts`（四名戰鼓手，鼓棒在拍子上落下）、`InkView.ts`（紙、墨、花、鶴、龍與印）、`PinballView.ts`（台子、燈、撥桿、床弩、籠子與金浪）、`riftSpectacles.ts`、`src/feel/riftResponses.ts`、`src/ui/RiftHud.ts`；`main.ts` 的 `rift.onMove` 換掉天色、地面與景物，並藏起戰場的地標。世界可以有自己的鏡頭（`RiftDef.shot`：俯角、上下至少幾公尺、左右至少幾公尺、畫面中心離地多高），`FollowCamera.frame` 換上去，離開時換回來；從側面看的世界沒有地面。雪球和被丟出去的英雄都靠 `Hero.seat` 墊高，和坐騎一樣。`StageLook.stones` 可以是 null（棋盤上不能有碎石）。圖鑑用 `src/fxPreview/RiftShow.ts` 直接跑世界的規則。
    - 去過的世界與最佳成績存在 `SaveData.rifts`，舊存檔讀成空的。
    - 鼓陣的曲子由 `src/game/rift/drumChart.ts` 從種子編出來，拍子由規則決定，聲音只跟著 `drumBeat`、`drumTone` 等提示播放；`RiftDef.hush` 讓原本的音樂在裡面停下來。
    - 水墨江山：`src/game/rift/inkSheet.ts` 是紙的算術（54×38 格、從外圍灌水找出被圍住的格子），`inkPlan.ts` 替機器人挑下一筆。三幅畫由 `src/render/inkPictures.ts` 用 Canvas 2D 畫成，進裂縫之前一次準備一幅（`RiftView.prepare`）；`InkView` 的著色器用一張 54×38 的遮罩（墨、濕、水）決定每一點看到草稿、墨還是畫。`src/ui/InkSheet.ts` 是 HUD 上的小畫卷。世界可以在結尾留一段時間（`World.epilogue`）並讓鏡頭拉遠（`World.panorama`、`FollowCamera.drawBack`）；提示 `scrollSeal` 讓 `Chronicle` 把整幅畫拍下來，`Scene.drawn` 讓繪卷原樣裱上去，不再轉成水墨。
    - 彈珠台：`src/game/rift/pinTable.ts` 是兩張台子的擺設（全部以台子中央為原點，單位公尺），`roll.ts` 是滾動的算術（圓與線段的碰撞、限速），`Pinball.ts` 每 1/120 秒走一步，所以快到每秒 15 公尺也穿不過 0.4 公尺的邊。方向鍵的意思由「英雄這一步自己走了多遠」倒推，因此規則不必認得輸入裝置。台子用 `World.eye` 把鏡頭停在中央、用 `World.panorama` 一進場就拉遠到整張入鏡；`RiftHud` 看到世界一開始就有 `panorama`，就把說明與計分讓到旁邊。畫面的零件在 `src/render/pinballParts.ts`（併成一個網格）與 `pinballFloor.ts`（Canvas 2D 畫的檯面），燈是一個 `InstancedMesh`。
    - 模擬：預設不裂開，`rifts: true` 才有（`SIM_RIFTS=all` 全部打開）；`src/game/rifts.sim.test.ts` 比較有與沒有，並統計每個世界的星數。
  - 殘旗遺志：
    - `src/content/legacy.ts`：所有數值、殘旗的資料格式、旗色與圖示。`src/game/Legacy.ts`：場上的規則（位置、升旗、亡魂、代數、留下什麼）。`src/game/inheritance.ts`：一局最好的東西、繼承的卡片、效果與文字。
    - `src/render/LegacyView.ts` 畫旗、武器、圈與光柱，並藏起擋住它的樹石；`src/render/legacySpectacles.ts` 是三個時刻的特效；亡魂的顏色在 `vat.ts`（人群）與 `EnemyModels.ts`（精英）。
    - `src/ui/legacyUi.ts`：標題、卡片下半、戰場選擇與陣亡畫面的文字。`src/meta/fallenBanners.ts`：存檔欄位 `legacies`（每個戰場一面，預設空物件，舊存檔可直接讀）。
    - 模擬器：`play(…, banner)` 可以放一面殘旗；`src/game/legacy.sim.test.ts` 量第 1 代與第 3 代的價值（`npx vitest run --mode sim src/game/legacy.sim.test.ts`，4 個行程約一分半）。
  - 繪卷：
    - `src/content/chronicle.ts`：每種時刻的分量、多久之後最好看、題字，以及數字的中文讀法與跋語。`src/game/Chronicle.ts`：聽提示、排隊拍照、挑出八幕（泛型，不知道圖片是什麼）。
    - `src/render/ink.ts`：把一張戰場畫面畫成設色紙本（純函式）。`src/render/scrollPaint.ts`：取景（`sceneFrame`）、紙、綾、遠山、題字、印章，組成一幅手卷。`src/render/scrollFile.ts`：圖片與檔案互轉。
    - `src/ui/ScrollView.ts`：攤開、自己展開、拖曳與存圖。`src/meta/ScrollShelf.ts`：藏卷，存在 IndexedDB（資料庫 `lastBanner.scrolls`），`src/ui/camp/scrolls.ts` 把它們排在戰績頁。樣式在 `src/scroll.css`。
    - 戰史牆：`src/meta/history.ts` 在每局結束時記一行（`localStorage` 的 `last-banner-history`，在存檔之外，最多 400 行，`tally` 與 `epic` 從這些行算出統計和那句話），`src/ui/camp/wall.ts` 與 `src/wall.css` 畫成牆，小人在 `src/content/wallArt.ts`。
    - `main.ts` 的 `portray` 在畫完一幀的同一刻，從 WebGL 畫布與特效層各抄一塊；除錯用 `__game.chronicle.story`。
    - 殘旗演義（[決策 146](DECISIONS.md)）：`Chronicle.deeds` 記下每個時刻和它的主角。`src/content/novel.ts` 是所有的話（`TELLINGS`、`VERSES`、回目的上下聯），`novelWays.ts` 是六種玩法各自的說法；`src/meta/novel.ts` 的 `tellRun`、`titleOf`、`toldOf` 把它們排成一回（純函式），`NovelShelf` 存在 IndexedDB（資料庫 `lastBanner.novel`）。`src/render/woodcut.ts` 刻版畫（`engrave`、`tintOf`）；`src/render/bookPaint.ts` 把一回畫成一張圖（`columnsOf` 排直行）。介面在 `src/ui/novel/`：`novelRun` 從 `Session` 收集素材，`NovelView` 是書，`Teller` 唸書（只用 `localService` 的語音），`cover` 是書架上的那本。樣式在 `src/novel.css`。
  - 戰局重演（[決策 138](DECISIONS.md)）：
    - `src/game/replay/`：`tape.ts` 是格式（`TICKS` 為每秒 1440 格，搖桿以長度編碼），`orders.ts` 是玩家能下的每一種命令，`Recorder.ts` 把一幀切成整格、餵給 `Session` 並寫下來，`Player.ts` 照著再餵一次並核對檢查數（`astray`）。
    - 規則要問「模型載好了沒」之類的外面事時，答案也寫進錄影（`Recorder.answer`、`Player.answer`）。**新系統如果讓玩家直接下命令（按鈕、點場地），要呼叫 `host.orders?.note(…)`，並在 `orders.ts` 加上怎麼重做**；新系統的狀態都要在重新開局時歸零。
    - `vite.config.ts` 的 `rulesMark()`：把 `src/game`（營地 `game/camp` 除外）與它以值匯入的所有檔案算成指紋（`RULES_MARK`）。指紋變了、但和上一版比對過每一步都相同時，把舊指紋記在 `TapeShelf.ts` 的 `ONCE`，舊的重演才不會被丟掉。
    - `src/ui/replay/Theatre.ts`：播放的邏輯（沒有 DOM）；`ReplayBar.ts` 與 `src/replay.css`：時間軸與按鈕。`src/meta/TapeShelf.ts`：IndexedDB `lastBanner.tapes`，和藏卷共用 `Shelf.ts`。
    - `src/render/Film.ts`：把兩張畫布放大整數倍疊在一起，加上題字，交給瀏覽器的 `MediaRecorder`；聲音來自 `Sfx.listen()`。
    - 測試：`src/game/replay/replay.test.ts`（每次都跑）與 `replay.sim.test.ts`（整局一場接一場，`npx vitest run --mode sim src/game/replay`，約一分鐘）。動到 `src/game` 的版本都要跑後者。
  - 通天塔：
    - `src/content/tower.ts`：數值、塔律、恩賜，以及由種子排出樓層的 `FloorPlan`。
    - `src/game/tower/Tower.ts`：塔的流程（升起、進出、開戰、休息、獎勵）。`src/game/tower/laws.ts`：每條塔律一個類別。`Session` 只留掛鉤。
    - `src/render/TowerView.ts`：塔、場地和塔律的畫面。`src/ui/TowerHud.ts`：登塔按鈕、樓層與塔律、第二條首領血條。
    - `src/test-support/towerRun.ts`：測試用的開局。`balance.sim.test.ts` 的 tower 組量每名英雄能爬多高。
  - 技能融合：
    - `src/content/fusions.ts`：配方、文字、數值與融合之核的掉落率。`src/content/fusionIcons.ts`：圖示。
    - `src/game/fusion.ts`：規則（純函式）：哪些配方達成、消耗什麼、卡片提示、抽卡權重、融合之核何時掉。`Session.ts` 只負責公告、掉落與開啟選單。
    - `src/game/weapons/fused/`：每種融合技一個檔案，由 `createFused(id)` 建立；`Weapon.fusion` 標明它是融合技。
    - 殘響：`Loadout.remnants` 記下每一格留下的型態（`fuse()` 填入，魂晶的 `evolve` 選項帶著 `into` 時補上）。`Session.syncRemnants` 為每一種造一把真的進化武器，`wield` 讓它和融合技一起出手，只是傷害與治療乘上 `REMNANT.power`。
    - `src/render/fusionSpectacles.ts`：融合技的畫面，併入 `SPECTACLES`。`src/ui/RecipeList.ts`：暫停選單的配方表。
    - `src/game/fusion.sim.test.ts` 與 `src/test-support/powerArena.ts`：威力測量，屬於 `npm run sim`。
  - 選定後 `Loadout.evolved` 記下型態，`syncLoadout` 發現 `weapon.form` 不同就 `clear()` 舊武器、用 `createEvolved(form)` 換上新的。進化後的武器仍實作同一個 `Weapon` 介面，Session 不需要分辨。
  - 型態的共用工具在 `evolved/targeting.ts`：`densest`（敵群最密處，給隕石、暴風雪、黑洞）、`toughest`（精英與 Boss 優先，給審判之錘）、`segmentDistance`（光束）、`turnToward`（會轉向的噴火與光束）。
  - 需要回血的型態（血之迴旋、聖域）透過 `CombatContext.heal` 回呼，不直接持有英雄。
- **成長**：`progression.ts` 是純邏輯（不碰 three.js）。`Experience` 管經驗與等級（一次拿到多級會依序跳出多次選擇），`Loadout` 管已有的武器、被動與軍隊名單，並抽卡：`draftKindAt(level)` 決定該級是一般升級（武器與被動 3 選 1，全部滿級時給回血卡）還是招募關（每 3 級，兵種 4 選 1，能合成時保證有合成卡）。連續升多級時，每次選擇依序對應各自的等級。
- **亂數**：需要亂數的地方都接受 `Rng` 參數，測試與平衡模擬用固定種子，結果可重現。
- **亂數分流**：`Session` 建立時從傳入的 `Rng` 取一個種子，之後每一局（`restart`）用「種子 + 第幾局」以 `deriveSeed` 推出各自的亂數：生成（Director）、環境危害、戰鬥（武器）、掉落、詛咒、敵群（生成位置）、暴擊、倒地、軍隊各一條；每次抽卡也各用一條（「第幾次抽卡」）。某一條多抽或少抽幾次，其他條不受影響；同一個種子的第 k 次抽卡永遠是同一組卡。（決策 53）

## 軍隊（`game/army/`）

- **Roster**（純邏輯）：誰在隊上。招募時同兵種同星級湊滿 3 名就合成高一星，可連鎖；滿 12 名時只接受會合成的招募。每名兵種有固定的 `uid`。
- **Army**：依 Roster 增刪 `Soldier`（以 `uid` 對應；合成出的兵種出現在被合併者的位置）。每幀：
  - **陣形**：近戰排內圈、遠程排外圈；每圈 6、12…個位置，外圈交錯。盾牆圈小、受傷少；散開圈大、射程與攻速高。
  - **讓路**：每名兵種移動後若在英雄 0.95 公尺內（英雄半徑 + 兵種半徑，小於盾牆圈），就沿英雄中心向外推到圈上。要繞過英雄的兵種因此沿圈滑過去，英雄走進隊伍時兵種被推開；英雄的位置只由輸入決定，從不被兵種影響。
  - **索敵**：近戰兵從自己的陣形位置找最近敵人，在「走出去的距離」內就上前攻擊；遠程兵原地射擊射程內最近的敵人。
  - **攻擊**：近戰直接傷害（有順劈範圍的打一圈）；遠程由 `Projectiles` 發射，碰到敵人或落地時結算。攻擊動畫依冷卻加速，保證在下一擊前播完。
  - **阻擋與受傷**：存活兵種寫進 `Blockers`（位置、半徑），依 `squeeze.ts` 的規則互相讓路，並記錄每個兵種被幾隻敵人碰到（`touching`）與這些敵人的接觸傷害總和（`pressure`）。兵種每秒受到 `pressure × 1.5`，超過 3 隻時按比例只算 3 隻，所以大隻的敵人更痛。傷害再乘上陣形、王國羈絆、兵種自身護甲（盾衛）、符文光環。
  - **回血**：最後一次受傷 3 秒後才每秒回 4%；精靈 6 名羈絆讓兵種戰鬥中也回血。
  - **殘旗與復活**：兵種倒下時 `Soldier.falls` 加一並記下 `respawnAt`（`Army.respawnTime(falls)`：12 秒起，每多倒一次加 6 秒，最多 60 秒，再乘戰地醫官與矮人羈絆，最短 3 秒），時間到就在英雄身旁以 40% 生命站起；冷卻中英雄走上旗子（倒下 1 秒後、0.8 公尺內）可立刻以一半生命扶起。兵種不再因倒下而離開 Roster。
  - **支援兵種**：牧師治療範圍內最殘血的隊友（含英雄）；德魯伊一次回復範圍內所有隊友與英雄；光環（戰鼓手攻速、符文祭司減傷）同種取最強、不疊加。獸人薩滿的攻擊是連鎖閃電，林地守衛打中的敵人會被減速。
  - **羈絆**：陣營（`FACTIONS`）與職業（`CLASSES`）是同一種資料形狀，合稱 `SynergyId`。`Army.synergyCount` 計算人數（陣營另加英雄紋章 `HERO_EMBLEM`），`tierFor` 換算層級；職業的效果在 `classFx` 疊到 `Soldier.fx`（`mergeFx`，數值取大者），其餘在 `damageTakenMul`、`attackSpeed`、`supportRange` 等處讀層級。介面在 `ui/SynergyPanel.ts`，圖示是 `content/icons.ts` 的像素圖，經 `drawPixelArt` 畫成圖片。
  - **升星特性**：`STAR_TRAITS`（content/army.ts）定義每種兵種 ★2／★3 的特性，`traitsAt` 合併成 `TraitFx` 存在 `Soldier.fx`。Army 的 `hitEnemy` 統一套用減速、定身、易傷、擊退與對精英加傷；投射物把命中與落地交回 Army（`ShotHooks`），由 Army 處理彈跳、集束爆炸與燃燒地面（Army 內的 zone 陣列）。EnemySwarm 提供 `root`、`expose`、`shove`。
  - **自成一格的兵種**（`army/ways/`）：`wayOf(type)` 給需要的兵種一個 `Way`，每名兵種一份，記著自己正在做什麼。`step` 回傳 true 表示這一幀它自己走、自己打；其餘鉤子都可省略：`aims`（射誰）、`strikes`、`tends`（輔助）、`pierces` 與 `spent`（自己的箭穿過誰、飛到哪裡）、`power`／`haste`、`suffers`、`mourns`、`forget`。它看得到的只有 `Field`：Army 借出的敵群、英雄、全軍，以及出手的方法（`blow`、`hit`、`splash`、`ground`、`shoot`），所以傷害照樣算進羈絆、軍隊被動與協同打擊。`Soldier.aloof`（在空中）與 `under`（在地底）時，碰撞、敵箭與陣形都當它不在；倒下、集結、換陣形時 `settle()` 把它收回地面。數字在 `content/soldierWays.ts`，時刻在 `ways/wayCues.ts`，畫面與聲音在 `render/waySpectacles.ts`、`feel/wayResponses.ts`；葉子由 `render/LeafView.ts` 和敵人的一起畫。
  - **羈絆**：依 Roster 中的陣營人數（七個陣營，2／4／6 名）。王國：減傷、護盾、捨身護主；部落：攻速、狂暴、吸血；矮人：生命 +15%、復活冷卻 −40%、倒下時爆炸；精靈：遠程射程、機率多射一發、戰鬥中回血；惡魔：全隊傷害（`factionDamage`）、擊殺爆出獄火（`credit` 記下擊殺位置排進佇列，`updateBursts` 在同一幀結算，爆炸殺死的不再連鎖）、英雄殘血時的契約（`pact`，攻速與傷害）。低語魔女是光環型支援，`pulse` 依 `SoldierDef.curse` 讓範圍內敵人易傷。蜥蜴：`hitEnemy` 打完沒殺死就下毒（`EnemySwarm.envenom`，每個敵人存一劑：每秒傷害、到期時間、哪種兵種下的），變色龍薩滿的 `pulse` 依 `SoldierDef.venom` 下毒；`updateVenom` 每 0.5 秒對中毒的敵人結算一跳（傷害記在下毒的兵種上），沒有任何毒在場時不掃敵群。瘟疫用 `EnemySwarm.onVenomDeath`：中毒的敵人倒下時排進佇列，同一幀把那一劑傳給周圍的敵人。天界：`hitEnemy` 對精英與首領加傷；`updateSmite` 計時，到點挑英雄附近的敵人（精英與首領優先）用 `splashAt` 結算天罰，傷害記在最強的天界兵種上；`fell` 在復生冷卻好時把 `respawnAt` 設成現在，下一幀由 `updateBanners` 在英雄身邊重生。聖光使者的 `pulse` 依 `SoldierDef.ward` 給範圍內兵種護盾。
  - **陣營開啟**：`FactionDef.opensAfter` 標記通關哪個戰場才加入招募。`Progress.boosts()` 依存檔的 `cleared` 算出 `RunBoosts.factions`（`openedFactions`），`Session.restart` 把 `BASE_FACTIONS` 加上它們寫進 `Loadout.factions`，`recruitCandidates` 只提供這些陣營的兵種。模擬用的加成沒有額外陣營，所以既有的模擬結果不受新陣營影響。
  - **軍隊被動**：Session 把被動的 `soldierHpMul`、`soldierDamageMul`、`respawnMul` 透過 `army.setUpgrades` 傳進來；Soldier 以 `baseMaxHp`／`baseDamage` 乘上倍率（生命維持原本的比例）。
- **Soldier**：一般 SkinnedMesh + 自己的 AnimationMixer（最多 12 個，成本可忽略），Idle1／Run／Attack1／Death1。每個兵種有自己的材質，受擊閃紅不會連帶別人。頭上的血條是兩個 Sprite（底與填色，填色以左端為錨點縮放），只在受傷時顯示，並抵銷兵種轉向讓它保持水平。用敵人模型的陣營（惡魔、蜥蜴）腳下多一圈我方藍的環（`RINGED`）：那些模型幾乎沒有可換色的隊伍色塊。

## 手感與特效（`game/cues.ts` → `feel/`、`render/spectacles.ts`）

遊戲邏輯只發出「時刻」，不決定看起來、聽起來如何：

```
Hero／Army／Hazards／Chests／weapons／bosses／Session
  └─ cues.emit("eliteDeath", x, z, 大小, 數值)
       ├─ Spectacles（render/spectacles.ts）查 SPECTACLES 對照表
       │    └─ Effects            場上特效：地面痕跡、火花、閃電、刀光、冰晶（GPU，數量幾乎不影響 CPU）
       └─ Feel（feel/Feel.ts）查 responses.ts 的對照表
            ├─ FxPool.spawn       像素特效：稀有時刻、文字與數字（CPU，有預算）
            ├─ Sfx.play           程式合成音效（依與英雄的距離算聲像與音量）
            ├─ Shake.add          晃一下就停，休息中只有更強的能打斷
            └─ HitStop.trigger    停頓（冷卻中忽略，一大群同時死只停一次）
```

- **兩張對照表**：場上看到什麼改 `render/spectacles.ts`；像素特效、音效、震動、停頓與 `minValue`（例如英雄受傷 25 以下不停頓）改 `feel/responses.ts`。兩邊聽同一個 cue，互不知道對方存在。
- **節流**：`every` 讓密集的 cue 每隔一段時間才出一次；`SPECTACLES` 另有 `most`：一次打中一大群時，同一刻（0.1 秒）最多畫幾個。聲音另外由 `VoiceLimiter` 限制同時播放數與最小間隔。
- **傷害數字**：只顯示精英與 Boss 受到的傷害（雜兵太多，數字會蓋滿畫面）。同一目標 0.3 秒內的傷害加總成一個數字。
- **寶石拾取**：0.5 秒內連續撿到時音高每次升一個半音（最多 12），停下來就從頭開始。

### 場上特效（`render/Effects.ts`、`render/vfx/`）

技能在場上的樣子都由五種積木拼成。積木放在實例池裡，一個池一次繪製，不管裡面有多少個（[決策 69](DECISIONS.md)）：

| 積木   | 檔案                     | 畫什麼                                                                             |
| ------ | ------------------------ | ---------------------------------------------------------------------------------- |
| 痕跡   | `Marks.ts`               | 平貼地面的圖樣（`MARK`）：震波、火光、符文陣、冰霜、裂紋、火海、毒沼、漩渦、預告圈 |
| 火花   | `Sparks.ts`              | 粒子（`SPARK`）：火花、煙塵、氣泡、雪、花瓣、碎石、火舌、十字、火球                |
| 光帶   | `Streaks.ts`             | 閃電、刀光、突刺、光束、光柱、地裂、噴流                                           |
| 尖柱   | `Shards.ts`              | 從地面竄出的立體冰晶與岩柱                                                         |
| 飛行物 | `Shots.ts`、`Ribbons.ts` | 火球、飛彈、黑洞、毒瓶、飛斧、盾牌、箭，加上拖尾；物件重複使用                     |

- **寫一次，GPU 播完**：實例出現時寫入一筆 16 個浮點數的紀錄（位置、出生時間、壽命、顏色…），之後的移動、放大、淡出都在著色器裡用共用時鐘 `uTime` 算，所以一千顆火花在空中，CPU 也不用逐顆更新。紀錄排成環狀（`InstanceRing`）：滿了就由最舊的讓位；只上傳新寫的那幾段，全部播完就不畫。
- **時鐘跟著遊戲**：`uTime` 只在 `Effects.update` 前進，暫停、升級選卡、停頓時特效一起凍結。
- **跟著英雄的東西**（光環、環繞的刀刃）用 `follow`：紀錄存的是相對英雄的位置，著色器再加上 `uHero`。
- **長短分開放**：停留 1 秒以上的痕跡（毒霧、火痕）放在另一個池，連續的短特效不會把它們擠掉。
- **繪製順序**：地面痕跡在敵方預告（`HazardView`，順序 1–3）之下，火花與光帶在上面；預告的外緣與敵人的飛行物（`HOSTILE_ORDER`，8 起）在所有自己的特效之上，永遠看得到。
- **混合**（[決策 113](DECISIONS.md)）：顏色先乘好透明度。每個片段著色器最後都經過 `shown(light, cover)`：照多亮就遮多少，疊再多層也只會更接近自己的顏色，不會加成白色。測試檢查沒有漏掉的。
- **太滿時自動變薄**：`uCrowd` 是最近半秒空中光帶的面積（40 平方公尺以下不變，200 平方公尺最薄），`uFloor` 是視野裡有多少地面在燒或冒泡（用 13×9 個點量），火海與毒沼依它裂開縫隙；縫隙由世界座標的雜訊決定，疊在一起的火開在同一處。
- **英雄身邊**：`keepClear` 每幀把英雄在畫面上的位置交給著色器，橢圓裡的空中特效只剩兩成。`strength`（「技能特效」設定）則是全部一起調。
- **省電模式**：`density` 0.5，少撒一半的粒子；痕跡、閃電與刀光照舊，範圍仍然看得清楚。
- **顏色**（`vfx/palette.ts`）：每種屬性四個色階（暗、基、亮、熾）。深紅（`HOSTILE_FX`）只有敵人的攻擊能用，測試會檢查；進化型態的色調配合它的圖示。
- **範圍畫真的**：事件帶著實際半徑，測試逐一確認畫出來的就是這麼大。

加一個新特效：在 `SPECTACLES` 加一筆，用上面的積木拼；`npm run dev` 後開 `/fx-preview.html` 看成果。

### 天色與影子（`render/skies.ts`、`render/SkyView.ts`、`render/castShadow.ts`）

[決策 114](DECISIONS.md)。只在戰場上生效；選單、營地、裂縫、通天塔由 `main.ts` 的 `dress(look)` 決定光線，它會先叫 `SkyView.rest()`。

- **時刻表**：`SKIES` 每個戰場 3～4 個 `Hour`（天空、上光、反光、日月光的顏色與方向、亮度、影子濃度、遠處多暗、雲影）加一個黎明；`at` 是到首領登場為止的比例。`lightAt(stage, hour)` 是純函式，兩個時刻之間直線過渡。
- **天降異象在它之上**：`OmenView` 從 `skyView.light` 混到自己的光，再混回來。
- **天氣**：`MoteCloud`（`render/motes.ts`，天降異象也用）一次繪製，位置在 GPU 算，跟著英雄循環；雨另外有一次繪製的水花圈。
- **影子**：`castShadows(x, y, z, shade)` 一次轉動全部。會站著的東西用 `castMaterial` 再畫一次，頂點著色器把它沿光線壓到地面；人物用 `BlobShadows` 的橢圓。兩種材質都用模板緩衝，同一個像素只暗一次。
- **附近的樹石**：`world/Scenery.ts` 的 `Nearby` 把樹石分成 12 公尺一格，鏡頭移動 2 公尺才重挑，`BatchedMesh` 只逐件檢查這些格子。

### 像素特效（`render/FxPool.ts`、`render/PixelFxLayer.ts`）

pixelfx 是側面視角、畫在所有東西上面，所以只留給稀有時刻（首領登場與換階段、升級、開寶箱、治療…）、文字與數字；技能打在場上的樣子由場上特效負責。英雄武器的命中一秒好幾次，一律不用像素特效，有測試守著。

- pixelfx 是軟體繪製：每個特效每幀把像素寫進 `Frame`（color／light 兩個 `Uint32Array`），再合成成 `ImageData`。合成用 `PixelFxLayer.compositeOver`，不用 pixelfx 的 `composite`：結果逐像素相同（有測試比對），但先把整個 color 平面一次複製（在小端序機器上就是 canvas 的 RGBA），只重算有光的像素，約快 5 倍（約 20 萬像素從 1.4 降到 0.26 ms）。
- `PixelFxLayer` 建立一個與 WebGL canvas 同解析度、同 CSS 大小的 2D canvas 疊在上面（`pointer-events: none`）。特效錨在地面座標，每幀用鏡頭重新投影，所以鏡頭移動時特效留在原地。沒有特效時只清一次畫面，之後不再繪製。
- **預算**：繪製成本差很多（hit-spark 約 0.03 ms，揚起的塵土約 1.6 ms），所以 `fxLibrary.ts` 為每種特效標了成本與同時上限。`FxPool` 讓總成本不超過預算（`?fx=`，預設 3）：滿了的時候，優先度高的（升級）擠掉優先度低的，低的（又一次治療）直接略過。
- 不接受非有限數的座標：pixelfx 在 NaN 位置繪製會進入無窮迴圈，整個分頁卡死。
- **沒有替身人物**：pixelfx 的狀態特效（治療、升級、狂怒…）是畫在一個角色身上的，沒給角色就會畫出圖庫的示範人物。`FxPool` 一律給 `NO_FIGURE`：大小與位置照舊（特效靠它排版），但一個像素都不畫。

### 音效（`audio/`）

- 沒有音檔，全部用 Web Audio 即時合成（振盪器、雜訊、包絡），每次播放隨機微調音高。
- 匯流排：sfx（−4 dB）、ui（−8 dB）→ master（音量）→ 壓縮器 → 輸出。
- 瀏覽器規定要使用者互動後才能出聲：第一次按鍵或點擊時 `unlock()`。
- 設定（音量、音樂音量、靜音、技能特效濃淡、鏡頭震動……）存在 localStorage（`ui/Settings.ts`），`Esc` 暫停選單可改，`M` 靜音全部。
- 分頁隱藏時暫停整個 AudioContext（`Sfx.setHidden`）。

### 配樂（`audio/music/`、`content/music.ts`）

```
content/music.ts   樂譜（資料）：每個戰場一首 Song，加上擂台、營地與勝利、戰敗；SONGS 收齊所有的曲子
content/songs/     worlds.ts 異界、places.ts 寶座／通天塔／賭坊／奇遇、heroes.ts 英雄主題；book.ts 是曲譜的曲名與說明
compile.ts         把文字記譜轉成查表（和弦、音高、每一步的起音）；格式錯誤會丟例外，測試抓得到
mood.ts            Mood：經過時間、敵人數、精英／首領 → 戰況 0–5（有遲滯）；trackFor：畫面與狀態 → 哪一首
Sequencer.ts       在音訊時鐘上一步一步走；升溫在下一小節、降溫在樂句結尾。純邏輯，不碰 Web Audio
page.ts            樂譜的一頁：現在這四小節、這個戰況下會奏的所有音（和 Sequencer 用同一個 strikes）
instruments.ts     樂器：每個音 1–2 個振盪器（音色在 PeriodicWave 裡）加一個包絡，頭尾都從 0 開始
Music.ts           把音符變成節點：每首一個 Deck（聲道、回音），換曲淡接、壓低、同時發聲上限
```

- **新戰場的曲子**：在 `SONGS` 加一筆（鍵是 `SongId`：戰場、異界、英雄的 id，或 `throne`、`tower`、`den`、`fate`、`arena`、`camp`），記譜法寫在檔頭；再到 `songs/book.ts` 寫曲名。新的異界或英雄少了曲子，型別檢查就會擋下來。
- **哪一首、多熱**由 `main.ts` 的 `songOfRun`（一局之內）與 `songOfMenu`（選單與營地）決定；`Music` 只管把它放出來。戰鬥中從一首換到另一首時記得離開的小節，回來從下一個樂句接上；同一首在選單與戰鬥之間不重來。
- **樂譜不在規則的指紋裡**：`src/game` 不可以匯入 `content/music.ts`，否則每加一首曲子，玩家留著的重演就會作廢。
- **排程**：由遊戲迴圈每幀呼叫 `music.update()`，把 0.4 秒內要開始的音交給音訊時鐘；大多數的幀只比較兩個數字。卡頓超過這個長度時跳過漏掉的音，不會一次補播。
- **亂數**只用 `Math.random`，不碰一局的亂數串流。
- **匯流排**：music（−13 dB × 音樂音量）→ 與音效共用的 master → 壓縮器。
- **試聽與量測**：開發伺服器的 `/music-preview.html` 可以逐一試聽每首、每個戰況；該頁主控台的 `musicLab.render([{ at: 0, place: "swamp", heat: 5 }], 30)` 用同一個引擎離線渲染，回傳峰值、RMS、靜音長度、最大取樣跳動、頻譜與節點數。這頁不進正式建置。

## 新的土地（`content/lands/`、`content/coming.ts`）

王城之後的戰場各自一個資料夾，例如 `content/lands/forest/`：

- `land.ts` 是戰場本身（倍率、地形、天色、地面、輿圖與繪卷的樣子），`crowd.ts` 是五種敵人與巨獸，`bosses.ts` 是三位首領，`ways.ts`、`dance.ts`、`seasons.ts` 是牠們各自的數值。
- 每張表都展開（spread）進共用的表：`ENEMIES`、`ENEMY_ARTS`、`STAGES`、`SECRETS`…。所以這些檔案只能從共用的表匯入**型別**，否則會循環匯入。
- 規則在 `game/forest/`（`Eldertrees` 古樹、`Brambles` 荊棘、`ForestFriend` 白鹿）、`game/enemies/forest/`（`ForestCrowd` 由 `EnemyAI` 呼叫，每種敵人一個檔案）與 `game/enemies/bosses/`（`grove`、`dancer`、`harpist`；`figures` 是舞步的幾何）。
- 畫面在 `render/forest/`。地面由 `world/groundPaint.ts` 畫成一張 512 px 的磚（苔、土、落葉床），`render/seeThrough.ts` 讓擋住英雄的樹冠與枝幹露出後面的打鬥：用網點，不用半透明，所以不必排序。

霜嶺雪原（`content/lands/frost/`）照同樣的分法，另外：

- `game/frost/Frost.ts` 管火盆、暴風雪與冰面，三者各一個檔案；誰站在火光裡、誰在風裡、誰在冰上，都只問它。`Hazards.frost` 是首領放在場上的東西（火藥桶與引信、避雷針與雷雲、雪崩與圖騰），由 `render/FrostWorksView.ts` 畫；一開局就先編好著色器，第一桶落地時才不會頓一下。
- `game/enemies/ways.ts` 是兩塊土地共用的底：一種敵人一個檔案，各自說「怎麼走、什麼時候出手、同時最多幾名」。
- 爆破師的桶在 `game/heroes/sapper.ts`（`Kegs`）。他聽得到自己武器的爆炸，靠的是包在武器提示外面的一層，所以沒有畫面的模擬也一樣會引爆。
- 撥弦者的弦在 `game/heroes/harpist.ts`（`Harp`）。武器有沒有出手，看的是 `WeaponContext.casts`：每把武器出手時都會呼叫 `nextCooldown`，由它計數，`Session.wield` 比較前後就知道是哪一格響了。新武器只要照常呼叫 `nextCooldown`，就自動是她的弦；音色要在 `STRING_VOICES` 補一行（少了編譯不過）。
- **流派**在 `game/schools/`：一種一個檔案，都實作 `SchoolRule`（`school.ts`：每步更新、有人倒下、挨打、武器出手、移速、冷卻、武器傷害與治療的倍率、哪裡的兵種受激勵、機器人該去哪裡），`index.ts` 是對照表，`Session.heroDef` 給的是「換上流派後的英雄」。不選流派時 `Session.school` 是 `null`，每個掛鉤都是 `?.`，所以原本的打法一個亂數都不會多抽。
  - 整局的畫面由 `render/SchoolView.ts` 依規則的類別挑一個場景（`render/schools/`），爆發的瞬間在 `render/schoolSpectacles.ts`，聲音在 `feel/schoolResponses.ts`；圖鑑的卡片是 `fxPreview/SchoolShow.ts`，用同一套規則。
  - 改到別處的只有五個：親衛是 `Roster.picked`（一種只收一名、再招就升星），加注是 `Loadout.raiseStake` 與 `Session.staked`（桌上的牌），安魂曲是 `EnemySwarm.lull`（睡著的敵人不動、不傷人，貼圖染藍），先鋒是 `Army.wedge`（兵種往楔形的位置跑），行軍曲是 `Army.rouse`（聽見的兵種立刻出手）。
  - 影子、縫屍怪用的是真正的模型：`SchoolView.wear` 換上這一局的英雄；`SchoolView.prepare` 在怪物站起來以前就把那個模型的著色器編好，才不會頓一下。
  - GLSL 裡自己寫的函式不能和內建的同名（例如 `round`）：著色器不會編譯，那樣東西就直接看不見，單元測試也不知道。`render/glsl.test.ts` 會掃過所有原始碼擋下來。
  - 量強弱：`npm run sim -- src/game/schools.sim.test.ts --silent=false`，`SIM_SCHOOL`、`SIM_SEEDS`、`SIM_RANK` 選流派、局數與戰旗階級；`SIM_TRY` 不改檔案就能試別的數值（`sim/tuning.ts`）。
- `game/heroes/dues.ts`（`Dues`）記「一道走動的波什麼時候碰到誰」，劍舞者與撥弦者共用；敵人在名單裡換了位置也找得到。
- 圖鑑的首領卡是 `fxPreview/BossShow.ts`：把首領自己的腦袋接到空的場地上跑，只看不打人。

**還沒開放的內容**放在 `content/coming.ts` 的 `COMING`：戰場、英雄、降將、坐騎、旗徽、成就各一個集合。`STAGE_IDS`、`HERO_IDS` 等清單都由 `readyIds()` 產生，會自動略過它們；選單、營地、圖鑑、骰子、機器人與特效圖鑑都走這些清單，所以同一份程式可以先帶著做到一半的東西發佈。要開放時把名字從集合拿掉即可。模擬可以用 `SIM_LAND=frost` 單獨量還沒開放的戰場。

## 平衡模擬（`game/balance.sim.test.ts`）

用機器人整局玩完（最多 15 分鐘），回報存活時間、死因、接觸／危險區域傷害、最後的裝備與兵種。機器人：

- **走位**：在敵群邊緣遊走、去撿寶石；看到 2.5 秒內會落下的攻擊或瞄準線，就在 64 個候選點中找安全的位置閃避；Boss 在場時靠近 Boss（巫妖王無敵時改找最近的死靈法師）。
- **選卡**：合成 > 招募 > 受傷時選防禦 > 裝備有詞墜的武器 > 升級已有武器 > 武器少於 4 把時拿新武器 > 防禦 > 其他武器 > 被動。
- **兩種軍隊**：保留招募的兵種（army）、招募後立刻解散（solo，其餘升級相同）。

`npm run sim` 執行，不在 `npm test` 裡。一局的程式在 `game/sim/run.ts`；`game/sim/pool.ts` 開一組 worker thread，每個用 Vite 的 `runnerImport` 載入 `run.ts`（遊戲是 TypeScript，又要 Vite 的模組解析），測試把所有局一起丟進去，完全相同的局只跑一次。每局由種子決定，換哪個執行緒跑結果都一樣。完整執行時會檢查：army 勝率在 30%～90%、存活中位數 ≥ 480 秒、比 solo 長、兵種擊殺至少 12%。

`affixes.sim.test.ts` 量詞墜的價值：最強的營地加三件傳說裝備，分別沒有詞墜、隨機詞墜、全部重鑄成同一把武器，在兩個戰場、五階與十階戰旗下比勝率。

`mixed.sim.test.ts` 不看勝負，只看會不會壞：戰旗的階級、英雄、裝備（含隨機詞墜）、坐騎、宿敵、降將、異界、無盡與通天塔隨機混搭，每秒由 `game/sim/sound.ts` 檢查一次（數值是不是數字、活著的有沒有生命、時鐘有沒有卡住）。任何一組模擬設 `SIM_STRICT=1` 也會這樣檢查。

M4 調整後的結果（10 個種子）：army 勝 6／10、中位數約 660 秒、兵種擊殺約 30%；solo 中位數約 205 秒、0 勝。改 `content/` 的數值後請重跑。

## 效能預算與實測

目標：中階筆電內顯，400 敵人 60fps。

| 項目                       | 實測（M1，真模型）                       |
| -------------------------- | ---------------------------------------- |
| 繪製呼叫                   | 6（地面、墓碑、岩石、英雄、敵群、陰影）  |
| 400 敵人三角面             | 約 46.5 萬（骷髏兵每隻 1,090 面）        |
| 幀率（前景、144Hz 螢幕）   | 144 fps（達螢幕上限）                    |
| 敵群模擬 CPU               | 400 隻 0.14 ms、3,000 隻 0.93 ms（線性） |
| 整幀 CPU（模擬＋送出繪製） | 約 0.3–0.6 ms                            |
| VAT 貼圖                   | 骷髏兵 Walk：約 4 萬 texel（約 1.3 MB）  |

M4 實測（瀏覽器窗格在背景、開發模式）：315 隻敵人、9 次繪製呼叫、約 37 萬三角面，整幀 CPU 約 0.3 ms。所有敵人的 VAT 共約 118 萬 texel（位置與法線兩張 RGBA32F，約 38 MB 顯示記憶體），M6 可考慮改半精度。

M5 實測：機器人快轉 180 秒的實戰中，同時最多 14 個像素特效、預算使用峰值 2.18／3。刻意堆出的重場面（精英爆炸、旋風斬、火球、連鎖閃電、雜兵死亡）實際繪製約 3 ms／幀，比成本表估的 1.93 高約 1.5 倍（瀏覽器窗格節流下量測），仍在 16.6 ms 內。Feel 本身每幀約 0.02 ms。

M6 實測（正式建置、`__game.bench()`，第 8 分鐘補到約 400 隻敵人，600 幀，[決策 28](DECISIONS.md)）：

| 每幀                  | 改善前                    | 改善後      |
| --------------------- | ------------------------- | ----------- |
| CPU 合計（平均／p95） | 6.3／8.7 ms               | 4.3／6.1 ms |
| 像素特效層            | 3.4 ms（超出 3 ms 預算）  | 3.1 ms      |
| 送出繪製              | 2.2 ms                    | 0.6 ms      |
| GPU（離屏量測）       | 約 0.3 ms（危險區域除外） | 0.27 ms     |
| VAT 顯示記憶體        | 約 38 MB                  | 約 14 MB    |

- 同一個畫面上，64 個危險區域圖形從雙面改成單面：1.64 → 0.33 ms。
- 補到 1,000 隻（平均 784 隻在場、77 萬三角面）：CPU 4.9／6.9 ms，GPU 0.26 ms；敵群模擬從 0.38 增加到 0.68 ms，其他幾乎不變。
- 剩下最大的是像素特效，由預算控制在約 3 ms；在較慢的電腦上，預算會自動少播一些特效。
- 每次量測的場面不同（機器人與敵人生成有亂數），比較兩種設定時用 `bench({ keep: true })` 在同一個場面上量。

M13 手機效能實測（開發模式、第 8 分鐘、300 幀，[決策 41](DECISIONS.md)），每幀 CPU 平均：

| 戰場 | 改善前 | 一般模式 | 省電模式（特效預算 1.5 ms） |
| ---- | ------ | -------- | --------------------------- |
| 墓園 | 6.05   | 5.2      | 4.75                        |
| 毒沼 | 6.9    | 5.8      | 3.9                         |

- 手機 CPU 大約比筆電慢 3–4 倍，所以大部分時間花在特效與送出繪製。特效池學習機器速度的上限從 4 倍放寬到 8 倍，很慢的手機也能把特效實際繪製時間控制在預算內。
- 省電模式另外把畫面更新限制在每秒 60 幀（`render/framePacer.ts`）。90／120 Hz 的手機原本會以螢幕的更新率執行整個遊戲。
- 地面的預警形狀（`render/HazardView.ts`）原本每個形狀是一個網格，毒沼後期約 100 次繪製，約佔 0.7 ms。現在依繪製順序（填色、安全區、安全區框、敵意邊框）合併成 4 個網格（`FlatBatch`）。形狀生成後不會移動，所以只在形狀出現或消失時重排頂點與三角形，每幀只改頂點的透明度。毒沼後期整個畫面從 98–221 次繪製降到約 45 次，顯示與隱藏預警形狀的渲染時間幾乎相同。
- 毒霧與火痕原本是一個 `InstancedMesh` 的地面色塊（[決策 48](DECISIONS.md)），1.1 起改由場上特效的痕跡池畫。掌旗官的光環：兵種腳下的小圈也是一個 `InstancedMesh`。

1.1 特效改版前後（[決策 69](DECISIONS.md)）。兩版都用正式建置、同一台桌機，從第 8 分鐘起量 600 幀，每格是種子 11、22、33 三場的平均。種子相同，所以兩版的敵人數與擊殺數逐場相同。每幀 CPU 毫秒，括號內是 p95：

| 場面                 | 1.0：合計  | 1.1：合計  | 1.0：像素特效 | 1.1：像素特效 |
| -------------------- | ---------- | ---------- | ------------- | ------------- |
| 桌機，6 把基本武器   | 5.1（7.3） | 2.6（3.4） | 3.1           | 0.6           |
| 桌機，進化組合一     | 4.7（6.8） | 2.5（3.2） | 2.8           | 0.5           |
| 桌機，進化組合二     | 5.2（8.0） | 2.6（3.6） | 3.2           | 0.6           |
| 手機尺寸，基本武器   | 3.7（5.5） | 2.5（3.2） | 1.7           | 0.5           |
| 手機尺寸，進化組合一 | 3.1（4.5） | 2.3（3.0） | 1.2           | 0.4           |
| 手機尺寸，進化組合二 | 3.6（4.9） | 2.5（3.5） | 1.6           | 0.5           |

- 進化組合一：劍刃風暴、隕石、雷暴、暴風雪、聖光十字、瘟疫；組合二：狂刃亂舞、斧刃風暴、虛空奇點、火龍捲、聖盾環、龍槍。
- 畫面上的東西變多，CPU 反而變少，因為技能特效從 CPU 逐像素繪製搬到 GPU。GPU 時間沒有增加（各場面平均 0.34–0.41 ms，1.0 為 0.38–0.43 ms）。
- 首領倒下原本用 pixelfx 的大爆炸，第一秒每幀約 7 ms；慢的手機則因為預算直接略過它。改成場上特效後尖峰消失，手機也看得到。
- 手機尺寸（375×812，省電模式）是在桌機上模擬的，不是真手機。
- 重現方法：設定 `__game.session.seed` 並把 `session.runs` 歸零，再呼叫 `__game.bench()`。

注意：Claude 桌面版內建瀏覽器在背景時會節流畫面更新（甚至完全不畫），那時的 FPS 不代表遊戲效能。`bench()` 自己推進每一幀，數字不受影響。瀏覽器的 GPU 計時查詢會把等待畫面的時間算進去（量到 11 ms，實際只有 0.3 ms），所以 GPU 一律用 `gpuProbe()` 離屏量測。

2.16.1：看不見的東西不算位置（`src/render/placeShown.ts`）。three.js 每畫一格就把整個場景的世界矩陣走一遍，隱藏的也算；逛過七個戰場後場景裡有 4500 個物件，看得見的只有幾百個。現在 `renderer.render` 進行中會整組跳過隱藏的物件（骨頭除外，它們還牽著皮膚），重新出現時整組補算；在繪圖以外呼叫 `updateMatrixWorld` 和以前一樣。桌機、開發模式、無盡模式中，每格繪圖的 CPU 時間從 0.87 降到 0.50 毫秒。驗證方法是同一格畫兩次（跳過、全算）再逐像素比對：21 場對局 481 格完全相同。

## 已知限制

- 戰場地面跟著英雄移動（以貼圖格為單位），所以走多遠都有地面；墓碑與自然裝飾只散布在中央約 360 公尺見方內，走出去之後是空地。
- `Session` 每幀把整群交給武器查詢，武器多到十幾把時可能需要共用查詢結果。
- 敵人只追英雄，不會主動瞄準兵種；兵種受傷來自擋在路上被碰到，以及剛好落在攻擊區域或彈道上。
- 像素特效的程式（約 170 kB，gzip 後 69 kB）仍和主程式一起在標題畫面前載入。
- 陣形位置固定在世界座標（不隨英雄面向旋轉）。
- 每個兵種一次繪製呼叫（12 名 = 12 次），還在預算內；兵種多到幾十名時要改成實例化。
- 敵群的 `frustumCulled` 關閉（實例散佈全場，包圍盒每幀都會過期）；畫面外的敵人仍會被畫。400 隻時不是瓶頸。
- Vite 會把 three.js 內建的三組 Draco 解碼器都打包進 `dist`（約 1.2 MB），執行時只下載用到的那組。
