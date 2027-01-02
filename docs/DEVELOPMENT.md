# 開發指南

## 環境

- Node.js 18 以上（開發時使用 24）
- 任一支援 WebGL2 的瀏覽器

```powershell
npm install
npm run dev
```

## 指令

| 指令                   | 作用                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`          | 同步素材 → 開發伺服器 http://127.0.0.1:5173                                                       |
| `npm run build`        | 同步素材 → 型別檢查 → 打包到 `dist/`                                                              |
| `npm run preview`      | 預覽 `dist/` 的正式版                                                                             |
| `npm run check`        | **提交前必跑**：型別檢查 + lint + 格式檢查 + 測試                                                 |
| `npm run test`         | 跑一次所有測試                                                                                    |
| `npm run test:watch`   | 監看模式                                                                                          |
| `npm run sim`          | 平衡模擬：機器人整局玩完，回報勝率與存活時間（改數值後跑）                                        |
| `npm run lint`         | oxlint，警告也視為失敗                                                                            |
| `npm run format`       | Prettier 自動排版                                                                                 |
| `npm run sync-units`   | 依 `src/content/units.json` 從素材包同步模型並驗證雜湊                                            |
| `npm run deploy:pages` | 用本機的素材包建置，推到 `gh-pages` 分支發佈到 GitHub Pages（見下方「發佈」）                     |
| `npm run sync-pixelfx` | 依 `src/render/fxLibrary.ts` 的 import 從 `vendor/pixelfx` 複製用到的特效到 `third_party/pixelfx` |

## 開發流程

1. **先看設計**：功能對應 [GAME_DESIGN.md](GAME_DESIGN.md) 的里程碑；設計有變就先改文件。
2. **開分支**：`git switch -c feat/m2-auto-attack`。
3. **小步提交**：每個提交只做一件事、能獨立通過 `npm run check`。
4. **寫測試**：遊戲邏輯與純函式都要有測試（見下方）。
5. **實際玩過**：`npm run dev` 在瀏覽器確認；建置成功不等於能玩。
6. **更新文件**：架構變了改 [ARCHITECTURE.md](ARCHITECTURE.md)；做了取捨就在 [DECISIONS.md](DECISIONS.md) 記一筆；使用者看得到的變更寫進 [CHANGELOG.md](../CHANGELOG.md)。
7. **合併**：`npm run check` 全綠才合併回 `main`。

### 完成的定義

- [ ] `npm run check` 通過
- [ ] 新邏輯有測試；修 bug 先寫重現它的測試
- [ ] 在瀏覽器實際操作過，主控台沒有錯誤
- [ ] 400 敵人時幀率沒有退步（按 `H` 看數據）
- [ ] 文件與 CHANGELOG 已更新

## 程式規範

**原則**

- **單一職責**：一個檔案一個概念。`main.ts` 只負責組裝，不寫遊戲規則。
- **資料與程式分離**：兵種、戰鬥數值、武器每級數值放 `src/content/`，技術參數放 `config.ts`，不要寫死在邏輯裡。
- **亂數可注入**：需要亂數的類別接受 `Rng` 參數（預設 `Math.random`），測試用 `seededRng` 讓結果可重現。
- **新的隨機來源要用自己的一條亂數**：在 `Session` 裡加一個 `RUN_STREAMS` 名稱（或用 `deriveSeed(this.runSeed, "名稱")`），不要借用別的。借用的話，那條亂數的順序會跟著變，平衡模擬的結果會無關地重洗。
- **單向相依**：`game` 可以用 `render`，`render` 不可以用 `game`（見 ARCHITECTURE）。
- **每幀不配置**：熱路徑（每幀、每隻敵人）不建立新物件、陣列或閉包；用 typed array 與預先配置的暫存向量。
- **失敗要大聲**：缺少必要資料（例如動畫片段）就丟出寫清楚的錯誤；只有「素材包不存在」這種預期情況才靜默退回替代品。
- **不做用不到的功能**：先滿足目前里程碑，擴充點等真的需要再加。

**風格**

- TypeScript strict；不使用 `any`，必要時用明確的型別斷言並說明原因。
- 命名：類別 `PascalCase`、函式與變數 `camelCase`、常數 `UPPER_SNAKE_CASE`、檔名與主要匯出同名。
- 註解寫「為什麼」，不寫「做什麼」。程式碼與註解用英文；文件用繁體中文。
- 格式交給 Prettier（行寬 110），不手動調整。
- 單位：長度公尺、角度弧度（色相例外，用度）、時間秒。座標：+Y 向上，模型面向 −Z。

## 測試

測試檔與被測檔放在一起：`Foo.ts` ↔ `Foo.test.ts`。Vitest 在 Node 環境跑，不需要瀏覽器或 WebGL。

| 測什麼                                                  | 例子                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 純函式                                                  | `angles`、`remapTeamTexel`、`planSync`、`xpToNext`                                                                                                                                                                                                                          |
| 純邏輯                                                  | 經驗升級、升級卡不重複且不超過滿級、生成速率與上限                                                                                                                                                                                                                          |
| 模擬行為（以結果斷言）                                  | 敵群會靠近英雄、不會擠成一團；武器只打到範圍內；屍體移除後其他敵人狀態不變                                                                                                                                                                                                  |
| 整局規則（`Session`）                                   | 接觸傷害與無敵時間、升級時世界凍結、連續升級、寶箱、時間表事件、Boss 血條、陣亡、勝利、重來會清空                                                                                                                                                                           |
| 軍隊（`game/army/`）                                    | 合成與連鎖、滿員只接受合成、陣形位置、近戰與射擊擊殺、擋住敵人、依敵人種類扣血、脫戰才回血、殘旗扶起與冷卻復活、軍隊被動、四個陣營的羈絆、治療、光環、減速                                                                                                                  |
| 敵人（`game/enemies/`、`Hazards`）                      | 射手先瞄準再射、衝鋒、召喚復活（召喚者叫出自己的 `summons`）、死亡騎士連斬、巫妖王三階段、深淵處刑者劈砍與重擊、灰燼公爵三階段、熔岩裂口的位置與噴發；危險區域的形狀判定、預告後才傷害                                                                                      |
| 與 three.js 的資料轉換                                  | VAT 烘焙結果等於 SkinnedMesh 當下的頂點位置                                                                                                                                                                                                                                 |
| 場上特效（`render/spectacles`、`Effects`）              | 範圍照實際大小畫、只有敵人的攻擊用深紅、每個外觀在各種大小與方向都沒有壞數字；時鐘跟著遊戲凍結、長短痕跡互不擠掉、光環淡出、省電模式少撒粒子、重開清空                                                                                                                      |
| 手感（`feel/`、`FxPool`）                               | 停頓與冷卻、震動整數像素且會停、聲音上限、特效上限與預算（用真的 pixelfx）、cue 對照表、傷害數字加總、寶石音階                                                                                                                                                              |
| 發出的 cue（`Session`）                                 | 擊殺、精英死亡、升級、寶箱掉落與開啟會發出對應的 cue                                                                                                                                                                                                                        |
| 武器進化（`weapons/evolved/`、`Session`）               | 每把武器 3 種型態且行為不同；每種型態的招牌行為（刀環範圍、貫穿劍氣、回血與嗜血、隕石與燃燒、子母彈、扇形火焰、落雷、電球、電爆、光環、碎冰連鎖、暴風雪、分裂、光束、吸引、十字、聖域、打大隻）；魂晶只為滿級武器掉落、精英必掉、保底、撿到出進化卡、選定後換武器、重來清空 |
| 設定（`ui/Settings`）                                   | 預設值、壞掉的存檔回到預設、音量夾在 0–1                                                                                                                                                                                                                                    |
| 配樂（`audio/music/`、`content/music`）                 | 每首的記譜合法、和弦協和、音都在調內；升溫落在下一小節、降溫等樂句結束、卡頓後不補播；旋律沒有超過八度的大跳；曲譜的每一頁與實際奏出的音一致；戰況的門檻與遲滯；舊設定檔補上音樂音量                                                                                        |
| 英雄外傳（`game/tale/`、`meta/tales`）                  | 十段各自的規則（車被咬幾下會毀、燈何時燒人、破綻何時開、鎚打到多遠、翻倍與賠錢、火星何時熄、拍子與順序）；每段電腦都演得完；不掉東西、不算戰績；勳章與戰功只給一次；舊存檔讀成空的                                                                                          |
| 戰書（`meta/letter`、`meta/Letterbox`）                 | 寫進連結再讀出來完全相同、夠短；第一版寄出的信永遠讀得回來；改掉任何一個字都讀不出來；哪些局能寄、誰比較好；戰功只給一次；借來的戰場什麼都不解鎖                                                                                                                            |
| 夜襲營地（`game/raid/`、`meta/raid`）                   | 誰從哪裡進來、先看得到記號；八處崗位各自真的有用、倒下與扶起；英雄倒下被抬回火旁；火熄與天亮；頭目倒下之後；守夜的英雄去該去的地方；離開後不留下任何東西；重演每一步都一樣；戰功一天只算更好的部分                                                                          |
| 殘旗演義（`meta/novel`、`render/woodcut`、`ui/novel/`） | 每一種時刻都有說法；任何英雄、戰場、結局、大事都湊得出等長的回目；詩是四句七言；只說最大的事、照順序；滿 120 回換卷；版畫的墨與顏色；唸書的順序、停下以後不再出聲                                                                                                           |
| 沙盤推演（`game/sand/`、`meta/sand`）                   | 買賣、合成、搬動與格子；十陣都在沙盤上、誰先動；每條計策與每位英雄的特性真的有用；重擺、糧盡、單次傷害上限；離開後不留下任何東西；重演每一步都一樣；戰功一天只算多破的部分                                                                                                  |
| 練武場（`game/yard/`）                                  | 架上什麼都有、只少了別人專屬的；每樣都走得完每一步再放回去；手上滿了拿不了；木人打不倒、會走回原位；會動手的一直來；魔王只有一個；離開後英雄會倒下、什麼都不留                                                                                                              |

共用的測試建構函式在 `src/test-support/fixtures.ts`（替代單位、共用 VAT、`makeSwarm`／`makeGameSwarm`／`makeHero`／`makeGems`、`place`）。

注意：敵群血量是 `Float32Array`，測試要「打不死」的敵人用 `1e6` 血就好；`1e9` 減掉小傷害在 32 位元浮點數下不會變。

需要 DOM、WebGL 或 Web Audio 的部分（canvas 重新上色、實際渲染、著色器、UI、特效疊加層、音效）在瀏覽器手動驗證。

技能特效用 `/fx-preview.html`（技能特效圖鑑）看：每一格都是用遊戲同一份程式在跑的小戰場，清單取自遊戲資料，加了新武器或新型態會自己出現。可以暫停、放慢到 ¼ 速，點一格看更大的範圍。這頁會一起部署。

音效可用 `OfflineAudioContext` 離線渲染，檢查沒有錯誤、峰值不破音、長度不超過宣告的時間。配樂用 `/music-preview.html` 試聽與量測（見 ARCHITECTURE.md 的「配樂」）。

**平衡模擬**（`*.sim.test.ts`，一共 22 個檔案，每個模式或系統一個）不在 `npm test` 裡，用 `npm run sim` 執行，每一局分給幾個執行緒同時玩（`src/game/sim/pool.ts`）。全部跑一次，4 個執行緒大約一個半小時，所以平常只跑改到的那一個，例如 `npm run sim -- src/game/throne.sim.test.ts --silent=false`；想把電腦留給別的事，就用 `SIM_WORKERS` 少開幾個。

主要的一個是 `balance.sim.test.ts`：約 1200 局（指揮官的軍隊組 80 個種子、其他墓園組 20、熔岩深淵 60、毒沼與天穹之門 120）。斷言保留兵種的機器人勝率在 30%～90%、存活中位數 ≥ 8 分鐘、比解散的長、兵種擊殺佔 12% 以上；每位英雄的勝率也在帶內；熔岩深淵在軍備全滿時勝率在帶內、沒有軍備時比墓園低；專挑惡魔軍團的打法在墓園勝率在帶內、兩個戰場都不比自由選兵多贏 3 局以上。數值改壞會失敗。

調數值時可用環境變數只跑一部分（只回報、不斷言）：

```powershell
$env:SIM_ONLY = "army"; $env:SIM_SEEDS = "1,2,3"; $env:SIM_TRACE = "1"; npm run sim -- --silent=false
```

- `SIM_ONLY=army|solo|maxed|heroes|abyss|swamp|heaven|citadel|demon|lizard|celestial|ranks|endless`：只跑一種玩法、只跑英雄、只跑某個戰場，或只跑某個陣營那組。
- `SIM_FACTION=horde`：「惡魔」那組改成專挑這個陣營，用來和其他陣營比較。
- `SIM_SEEDS=1,2,3`：只跑這些種子。
- `SIM_TRACE=1`：Boss 在場時每 20 秒印出 Boss 血量、無敵狀態、與英雄的距離、場上敵人數。搭配 `SIM_WORKERS=0` 比較好讀，不然好幾局的輸出會交錯。
- `SIM_WORKERS=n`：用幾個執行緒（預設核心數 − 1）；`0` 表示全部在測試自己的執行緒裡跑。
- `SIM_OMENS=none`（或 `SIM_OMENS=twins,gold`：只來這幾種）、`SIM_COLOSSUS=none`、`SIM_MOUNTS=none`：關掉異象、化身或坐騎，看它們各自值多少。
- `SIM_GENERALS=all`、`SIM_RIFTS=all`：打開叫陣與降將、異界裂縫（模擬裡預設沒有）。
- `SIM_CARD=mob`：換你當魔王整夜只發同一張牌，用來量每張牌值多少（`GRADE`、`PLAYER`、`LAND`、`HERO`、`N` 挑要玩哪些）。
- `SIM_TRY='{"ARMY":{"respawnStep":6}}'`：不改檔案就試別的數值。可以改的表列在 `src/game/sim/tuning.ts`，名稱和 `src/content` 裡的常數相同；寫錯名稱會直接報錯。

## Git 慣例

- 主分支 `main` 永遠可建置、可玩。
- 分支命名：`feat/…`、`fix/…`、`docs/…`、`refactor/…`、`perf/…`。
- 提交訊息用 [Conventional Commits](https://www.conventionalcommits.org/)：`feat(swarm): add death animation`。
- **絕不提交** `vendor/`、`public/units/`（授權禁止散布原始檔），已在 `.gitignore`。
- `third_party/pixelfx/` 要提交（MIT，附 LICENSE 與 NOTICE），但不要手改：改 `fxLibrary.ts` 的 import 後跑 `npm run sync-pixelfx` 重新產生。

## 發佈（GitHub Pages）

網址：https://xiang2003.github.io/last-banner/

```powershell
npm run deploy:pages
```

- 改版本號時，在 `src/ui/updates.ts` 最上面加一筆給玩家看的更新重點；版本號和 `package.json` 不同，測試就不會過。
- 在**本機**建置，因為素材包不在 Git 裡，GitHub Actions 只拿得到替代單位。授權允許把模型包在遊戲裡發佈（見 [ASSETS.md](ASSETS.md)）。
- 腳本會檢查 `vendor/rts-units` 存在、`dist/units` 有模型，否則中止，不會發佈只有替代單位的版本。
- 工作樹有未提交的變更時會中止（`-- --allow-dirty` 可略過，部署紀錄會標 `+dirty`）；`-- --dry-run` 只建置不推送。
- 以 `/<repo>/` 為 `base` 建置（Vite 的 `BASE_PATH` 環境變數），程式裡的資源路徑都要跟著 `import.meta.env.BASE_URL`，不要寫死 `/`。
- `gh-pages` 每次都換成一個全新的 commit（強制推送），舊版本與舊的模型檔不會累積在 repo 歷史裡。
- 本機預覽子路徑版本：建置後執行 `npx vite preview --base /last-banner/`。

## 除錯工具

- 按 `H`：FPS、CPU 毫秒（以及分段：sim 模擬、feel 手感、world 場景更新、render 送出繪製、fx 像素特效、ui 介面）、繪製呼叫、三角面、解析度、模型來源（`glb` 或 `placeholder`）。
- 主控台的 `window.__game`：
  - `__game.stats()` 取得數據
  - `__game.spawn(200)` 立刻在外圈生成 200 隻（血量依目前時間）
  - `__game.session` 目前這局：`state`、`elapsed`、`kills`、`xp.level`、`bossBar()`、`restart()`、`choose(i)`
    - 測 Boss 戰：`__game.session.elapsed = 597` 直接跳到最終 Boss 前（中間的事件會一次全部觸發）
    - 換戰場：`__game.session.restart(undefined, undefined, "abyss")`（只換規則；地面與裝飾要從戰場選擇畫面開局才會換），或 `await __game.bench({ stage: "abyss", at: 615 })`
  - `__game.swarm` 敵群
  - `__game.army` 軍隊：`list`（每個兵種的位置、生命、星級）、`formation`、`synergies()`、`kills`
  - `__game.cues` 手動播一個時刻（特效、音效、震動、停頓）：`__game.cues.emit("eliteDeath", x, z, 大小, 數值)`。名稱與兩個數字的意思在 `src/game/cues.ts`，英雄位置在 `__game.session.hero.position`
  - `__game.step(10)` 立刻推進並畫 10 幀，適合一幀一幀看特效（分頁在背景時也有效）
  - `__game.fx` 像素特效池：`count`、`cost`、`scale`（這台電腦實際每單位幾毫秒）、`clear()`
  - **效能測試**：`await __game.bench({ at: 480, frames: 600 })` 開一局，讓機器人無敵快轉到第 480 秒，再以固定 60 Hz 推進 600 幀，回傳每段 CPU 的平均／p95／最大值、敵人數、繪製呼叫、三角面與 GPU 時間。要測更重的場面，先 `__game.spawn(n)` 再 `bench({ keep: true })`（不重開，量目前這一局）。用正式建置量（`npm run build` 後 `npm run preview`），開發模式較慢。
  - `__game.gpuProbe()`：目前畫面畫一次要幾毫秒 GPU（離屏繪製 60 次再讀回一個像素）。比較設定時隱藏 `__game.scene.children[i]` 前後各量一次
  - 重演：`__game.watch(__game.recorder.film)` 從頭看這一局到目前為止的部分；`__game.shows` 是播放器（`go(秒)`、`astray`、`stops`）
  - `__game.autoplay(true, true)` 讓機器人接手（第二個參數：英雄不會死）；`__game.skip(60)` 不畫面地快轉 60 秒
  - 測武器進化：`__game.session.loadout.weapons.set("whirl", 5)` 讓武器滿級，之後擊殺會掉魂晶；或直接 `loadout.evolved.set("whirl", "bladeStorm")` 再 `__game.session["syncLoadout"]()` 換上型態
- 網址參數：`?enemies=N`（開局額外生成）、`?px=H`（內部解析度高度）、`?hud=1`（開啟效能數據）、`?fx=B`（像素特效每幀毫秒預算，0 = 關閉）、`?bot=1`（機器人自動玩每一局）、`?day=2027-02-06`（把這一天當成今天，看節日用；只影響營地與標題畫面）。
