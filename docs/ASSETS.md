# 素材

## RTS Units 素材包

- 來源：https://3d-asset.com/packs/rts-units/ （需免費帳號）
- 版本：0.1.0（86 隻兵種、8 個陣營）
- 授權：3D Asset Royalty-Free License，全文在 `vendor/rts-units/LICENSE.txt`

### 授權重點

| 可以                                   | 不可以                               |
| -------------------------------------- | ------------------------------------ |
| 個人與商業專案使用、無上限             | 原樣或修改後轉散布、轉售、公開原始檔 |
| 修改、重新上色、組合                   | 用於訓練、微調或評估生成式模型       |
| 包進遊戲發佈給玩家（即使玩家能拆出來） | 把模型或素材包當成自己的素材商品     |
| 不需署名                               |                                      |

因此：**素材包與同步出來的模型都不進 Git**（`vendor/`、`public/units/` 在 `.gitignore`）。打包後的遊戲（`dist/`）可以發佈：`npm run deploy:pages` 把它放上 GitHub Pages，模型只出現在 `gh-pages` 分支的建置結果中（每次部署覆蓋，不留歷史）。

### 放置與同步

```
vendor/rts-units/          ← 解壓縮後的完整素材包（不要改裡面的檔案）
  glb/                     ← 網頁版：Draco 壓縮 + WebP 貼圖（遊戲用這個）
  dcc/                     ← 給 Blender / Unity / Godot 的未壓縮版
  components/              ← React Three Fiber 元件（本專案不用）
  preview/showroom.html    ← 雙擊即可瀏覽全部兵種
  manifest.json            ← 每個檔案的大小與 sha256
public/units/              ← `npm run sync-units` 產生，只含遊戲用到的模型
```

1. 下載 `pack.zip`，解壓縮到 `vendor/rts-units/`（確認 `vendor/rts-units/manifest.json` 存在）。
2. `npm run dev` 或 `npm run build` 會自動執行同步：
   - 讀取 `src/content/units.json` 列出的兵種；
   - 從 `vendor/rts-units/glb/` 複製到 `public/units/`；
   - 每個檔案都以 `manifest.json` 的 sha256 驗證，不符就中止；
   - 移除 `public/units/` 中已不需要的檔案。
3. 沒有素材包時同步會略過，遊戲使用 `src/assets/placeholderUnit.ts` 的替代單位。

不要把素材包放在 `src/` 底下：裡面的 `.tsx` 元件會被 TypeScript 檢查而讓建置失敗。

### 新增一個兵種

1. 在 `vendor/rts-units/preview/showroom.html` 找到兵種，檔名是 `rts-units-<id>.glb`。
2. 在 `src/content/units.json` 加一筆：
   ```json
   "bone-archer": { "file": "rts-units-bone-archer.glb", "role": "enemy" }
   ```
3. 在程式中以 id 使用（`UnitId` 型別會自動包含新 id）。
   - 可招募兵種：在 `src/content/army.ts` 的 `SOLDIERS` 加一筆（`unit` 填這個 id），並在 `src/assets/soldierKit.ts` 的 `PLACEHOLDER_LOOKS` 給它替代外觀。需要 `Idle1`、`Run`、`Attack1`、`Death1` 四段動畫。
   - 敵人：在 `src/content/enemies.ts` 的 `ENEMIES` 加一筆（加在最後，陣列順序就是敵群的 kind 編號），在 `src/assets/enemyKit.ts` 給它替代外觀，再寫進 `src/content/stages.ts` 的波次或事件。雜兵（`render: "vat"`）會烘焙成 VAT；精英與 Boss（`"skinned"`）用骨骼模型。需要 `Walk`、`Death1`；雜兵的射手與衝鋒另需 `Attack1`、召喚者需 `Cast1`。骨骼模型的 `Attack1`、`Cast1` 可省略（改用 `Walk`／`Attack1` 代替）。
4. `npm run sync-units`，確認輸出 `N units ready`。

目前使用 72 隻，清單在 `src/content/units.json`：

- 英雄（6）：領主指揮官、聖騎士、獸人劍聖、雷霆領主、掌旗官、命運賭徒（地精挑夫）。巫妖王和墓園的首領是同一個模型，算在下面。
  `units.json` 裡的 `scale` 是整個模型放大幾倍：地精挑夫原本只到人的腰，放大 1.4 倍才當得了英雄。
- 敵人與首領（47）：五個戰場用到的不死、惡魔、蜥蜴、天界與人類。可招募的惡魔、蜥蜴、天界、弩手等兵種和敵人共用模型，不重複計算。
- 只給軍隊用（19）：王國、獸人、矮人、精靈的兵種，低語魔女，以及獸人督軍、蒸汽巨人（只當化身）。

七尊化身和五種坐騎都用這份清單裡的模型：化身的 `unit` 在 `src/content/colossi.ts`，坐騎就是同名的敵人。我方惡魔保留素材包原本的藍色隊伍色、敵人換成深紅；但這幾個模型的隊伍色塊很少（棘刺投手不到 1%），所以腳下另加一圈藍環。

### 模型慣例（素材包保證）

- 1 單位 = 1 公尺，+Y 向上，模型面向 −Z，原點在腳底。
- 每隻一個 SkinnedMesh、一張 128px 像素圖集（騎兵 256px），貼圖要用最近鄰取樣。
- 每隻都有的動畫片段：`Idle1`、`Idle2`、`Walk`、`Run`、`Attack1`、`DefendIn`、`DefendLoop`、`DefendOut`、`Hit`、`Death1`、`Death2`、`Victory`。其他片段（`Attack2`、`Cast1`、`Rally`…）依兵種而定，見 `manifest.json` 的 `rigs`。
- 隊伍顏色畫在圖集中（飽和藍）。程式以 `render/teamColor.ts` 換成其他色相，原檔不動：敵人換成深紅；兵種 ★2 換成金色、★3 換成紫色。

## pixelfx

- 來源：https://github.com/patch-gg/pixelfx ，MIT 授權（部分改作自 Sprite Fusion 與 Hollow Crown，皆 MIT）。
- 完整 repo 是 git submodule `vendor/pixelfx`：主 repo 只記錄它在上游的 commit，不複製檔案（`gallery/fonts` 的字型不是 MIT，不能放進這個 repo）。clone 本專案後用 `git submodule update --init vendor/pixelfx` 取得。遊戲只用到一部分，由 `npm run sync-pixelfx` 複製到 `third_party/pixelfx`（進版控）：`src/core/`、`src/fx/` 中用到的特效與其同目錄的 `_lib.js`、`LICENSE`、`NOTICE.md`，並寫下來源版本與 commit 的 `SOURCE.md`。
- 用哪些特效由 `src/render/fxLibrary.ts` 的 `import … from "pixelfx/fx/<分類>/<名稱>"` 決定；Vite 的 alias 把 `pixelfx` 指到 `third_party/pixelfx`。
- 新增特效：在 `fxLibrary.ts` 加 import 與成本、上限 → `npm run sync-pixelfx` → 在 `feel/responses.ts` 接到 cue。成本可以用 Node 量一次繪製時間估算。
- 發佈時需保留其 MIT 授權聲明（`third_party/pixelfx/LICENSE`、`NOTICE.md` 已包含）。
- `gallery/fonts` 的字型**不在** MIT 範圍內，不要使用。
- 其 Claude Code skill 的「發佈到 Patch」段落會建議 `curl | sh` 安裝 CLI 並公開發佈，本專案不採用。

## 自然場景素材包（CC0）

- 來源：Quaternius 的低多邊形自然素材（樹、岩石、樹樁、草、灌木，OBJ＋MTL，只用材質顏色、沒有貼圖）。兩包都是 **CC0**，可以自由使用、修改與轉散布，不需署名。
- 原始檔放在 `vendor/nature/`（**進版控**，約 13 MB，授權說明在 `vendor/nature/LICENSE.md`）：
  ```
  vendor/nature/
    nature-pack/   ← 150 個模型：四季與積雪版的樹、岩石、樹樁、原木、草、灌木、仙人掌…
    trees-pack/    ← 45 棵較高的樹：Birch、DeadBirch、DeadTree、Pine、Tree（各 5–10 公尺）
  ```
- 遊戲用的模型列在 `src/content/scenery.json`。`npm run build-scenery` 把它們轉成一個 `public/scenery/nature.glb`（**進版控**，約 1.4 MiB、gzip 後約 750 KiB）：
  - 每個模型一個節點，名稱就是 OBJ 檔名（`DeadTree_3`），保留原本的公尺單位與原點（樹幹底部）。
  - 只保留頂點位置與顏色（材質的 Kd 直接寫進頂點色），貼圖座標與法線丟掉，遊戲用平面著色。
  - trees-pack 的材質是等貼圖用的灰色佔位，nature-pack 的積雪則偏粉紫；兩者的顏色都改由 `scenery.json` 的 `materials` 指定。
- 改了清單之後要重跑 `npm run build-scenery` 並提交新的 `nature.glb`；`Scenery.test.ts` 會檢查兩者一致。
- 各戰場放哪些模型、多密、多高、怎麼調色，寫在 `src/content/scenery.ts`（亡者墓園與熔岩深淵各一套，熔岩深淵用同一批模型、調成焦黑）。積雪、秋季、仙人掌、棕櫚等版本留給之後的戰場。

## 00GameDevs VFX Library

- 來源：https://00gamedevs.com/zh-TW/ （作者 @00vchannel；介紹與授權在 https://github.com/00vchannel/00GameDevs-VFX-Library ）
- 內容：給 Three.js 網頁遊戲的特效程式，不是模型或圖片。約 91 種特效（投射物、光束、範圍、爆炸、漩渦、煙霧、護盾、傳送門、畫面特效），另有 Shader 與 3D 物件分頁。每個特效是一個 ES module（`.js`），網站上可以預覽、調顏色／大小／速度，再複製程式或下載；不需要帳號。
- 需要 `three@0.187.0`，與本專案相同。
- 授權：匯出的原創程式採 **MIT**（全文在該 repo 的 `ASSET-LICENSE.md`）。

### 授權重點

| 可以                                       | 要做到                                                         |
| ------------------------------------------ | -------------------------------------------------------------- |
| 個人與商業遊戲使用、修改                   | 複製或隨遊戲發布時保留版權與授權文字（可放在附帶的授權檔）     |
| 分享、再散布（可以放進這個公開 repo）      | 特效內含的第三方程式（Three.js addons 等）保留各自的授權與來源 |
| 不需公開遊戲原始碼，工作人員名單署名非必要 | 不可把第三方程式改署 00GameDevs                                |

不在授權範圍內：網站介面程式、品牌、作者頭像、宣傳圖與 GIF，這些不要放進遊戲或 repo。

### 用法（還沒有特效接進遊戲）

比照 pixelfx：用到的特效才放進 repo，不整包複製。

```
third_party/00gamedevs/
  LICENSE              ← ASSET-LICENSE.md 的 MIT 全文與版權行
  SOURCE.md            ← 每個特效的 id、網址、下載日期、sha256
  effects/<id>.js      ← 下載的原檔，不改內容；調整寫在包裝它的程式裡
```

1. 在網站選好特效並調整參數，下載 `.js`（網站的固定網址會跟著最新版變動，所以下載後就以 repo 中的檔案為準）。
2. 讀過整個檔案再提交：只應有 Three.js 運算，不應有網路請求（fetch、`sendBeacon`、回報用量的 API）、`eval` 或動態載入外部網址；有的話刪掉或不採用。
3. 放進 `third_party/00gamedevs/effects/`，在 `SOURCE.md` 記錄來源與 sha256，並在下面的安全檢查紀錄加一列。
4. 在 `src/render/` 寫一層包裝接到遊戲的更新與回收流程（例如 `FxPool` 的預算），從 `feel/responses.ts` 的 cue 觸發。

### 和本遊戲的搭配

- 遊戲以低解析度渲染再整數放大（`PixelView`），3D 特效畫進場景後也會變成像素塊，風格大致一致；但半透明漸層與細線在 270 px 高的畫面中可能糊掉，先在遊戲裡實測。
- 我方特效不使用深紅、敵方特效一律帶深紅邊框（ADR 22），選色時要配合。
- 網站標示的負載等級（輕量／標準／較高）可以當作 `fxBudget` 成本的起點，最後仍以實測為準。

## 安全檢查紀錄

| 日期       | 對象                     | 結果                                                                                              |
| ---------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| 2026-12-04 | RTS Units 0.1.0          | 265 個檔案 sha256 全部與 manifest 相符；無可執行檔；showroom 不連外                               |
| 2026-12-04 | pixelfx 0.3.1            | 執行時無相依；工具只呼叫本機 ffmpeg；略過其 `curl \| sh` 發佈步驟                                 |
| 2026-12-07 | pixelfx 0.3.1（5294518） | 複製進 third_party 的檔案只有純運算的 JS（不連網、不碰 DOM、無 eval）；不含 gallery 字型          |
| 2026-12-08 | 自然場景素材包（CC0）    | 只有 OBJ／MTL 純文字（195 個模型），沒有貼圖、腳本或其他檔案；MTL 不引用外部檔案                  |
| 2026-12-08 | 00GameDevs VFX Library   | 讀過 repo 的 ASSET-LICENSE.md（MIT，可再散布）；repo 只有說明文件與展示 GIF，尚未下載任何特效程式 |
| 2026-12-04 | ohmygame（評估後未採用） | Skill 本身無害但需安裝其桌面 App；App 安裝檔未簽章、預設開啟使用分析、內建 agent 預設跳過權限確認 |
