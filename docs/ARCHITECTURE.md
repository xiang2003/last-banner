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
    balance.ts         戰鬥數值：生命、傷害、生成速率、經驗曲線
    upgrades.ts        武器與被動的每級數值、升級卡片文字
  assets/              模型載入、替代單位
  game/                遊戲邏輯（不碰 DOM）
    Session.ts         一局遊戲的規則與每幀順序（狀態機：playing → levelup → dead）
    Director.ts        何時生成敵人
    EnemySwarm.ts      敵群：移動、受傷、死亡、範圍查詢
    Hero.ts            英雄：移動、生命、受傷無敵時間
    Gems.ts            經驗寶石：掉落、吸附、拾取
    progression.ts     等級、裝備欄、升級選項（純邏輯）
    weapons/           每把武器一個檔案，實作 Weapon 介面
  render/              渲染：像素視窗、鏡頭、材質、VAT、隊伍顏色、陰影、特效
  ui/                  DOM 介面：血條、經驗條、升級卡片、結算畫面
  world/               場景地形與裝飾
  util/                與遊戲無關的小工具（可指定種子的亂數）
  debug/               效能面板
  test-support/        測試用的共用建構函式（只給 *.test.ts 用）
scripts/               建置前工具（同步素材包）
vendor/rts-units/      完整素材包（不進版控）
public/units/          同步後實際提供給遊戲的模型（不進版控）
docs/                  文件
```

**相依方向**：`main` → `ui` → `game` → `render` / `assets` → `content`、`config`、`util`。

- `game` 只依賴 `render` 的介面（例如 `createVatMaterial`、`Effects`），`render` 不依賴 `game`。
- `ui` 只讀取 `Session` 的公開狀態並呼叫 `choose()`／`restart()`，不直接改遊戲物件。
- `Session` 是唯一知道英雄、敵群、寶石、武器彼此存在的地方；它們之間不互相引用（敵人死亡用 `swarm.onDeath` 回呼通知）。

新增模組請維持單向相依。

## 每幀流程

```
renderer.setAnimationLoop
 ├─ 計時：realDt（真實時間，給效能面板）與 dt = min(realDt, 50ms)（模擬步長，避免分頁卡住後瞬移）
 ├─ session.update(dt, input)     升級選擇中直接返回（整個世界凍結，VAT 時鐘也停）
 │   ├─ time += dt                VAT 共用時鐘
 │   ├─ hero.update               位移、轉向、Idle1/Run 交叉淡入；死亡後播 Death1
 │   ├─ director.update           依存活時間決定生成數量（不超過上限）
 │   ├─ swarm.update              建空間網格 → 追擊 + 分離 + 位置鬆弛 → 屍體滑行下沉 → 移除過期屍體
 │   │                            回傳碰到英雄的數量 → 接觸傷害（有無敵時間）→ 生命歸零即 dead
 │   ├─ weapons[].update          依冷卻攻擊；查詢敵群、造成傷害、產生特效
 │   ├─ gems.update               吸附 → 拾取 → 經驗 → 升級則進入 levelup
 │   └─ effects.update            光環、爆炸、火球的淡出
 ├─ shadows.set / commit          英雄 + 每隻敵人的圓形陰影
 ├─ follow.update(hero)           鏡頭平滑跟隨、對齊像素格
 ├─ renderer.render
 ├─ ui.update                     只在數值改變時寫入 DOM
 └─ hud.frame                     每 0.5 秒更新一次數據
```

每幀不配置新物件（敵群狀態全在 typed array 裡），避免 GC 造成卡頓。

## 渲染管線

1. **像素視窗**（`render/PixelView.ts`）：canvas 以約 270px 高的內部解析度渲染，CSS 以整數倍、`image-rendering: pixelated` 放大。寬度隨視窗比例變化。
2. **鏡頭**（`render/FollowCamera.ts`）：正交投影、俯角 55°、垂直可視 12 公尺。鏡頭位置對齊像素格，捲動時靜態場景不閃爍。
3. **材質**（`render/materials.ts`）：所有兵種換成三階 toon 材質，貼圖一律最近鄰取樣，保留素材包的像素圖集。
4. **隊伍顏色**（`render/teamColor.ts`）：素材包把隊伍色畫在圖集裡（飽和藍，色相約 205°–260°）。載入時把這些像素換成其他色相、保留明度，敵人顯示為深紅。
5. **敵群：頂點動畫貼圖 VAT**（`render/vat.ts`）：
   - 載入時把骨骼動畫逐幀取樣（每秒 15 格），每個頂點的位置與法線寫入兩張 RGBA32F 貼圖。
   - 敵人是一個 `InstancedMesh`，頂點著色器用 `gl_VertexID` 與每隻敵人的屬性讀出當下姿勢：
     - `aAnim`：起始格、格數、開始時間、播放速度。
     - `aFx`：是否循環（死亡動畫播一次後停在最後一格）、受擊閃白到何時。
   - 切換動畫只要改這兩個屬性，著色器用共用時鐘 `uTime` 算出格數；一種敵人 = 一次繪製呼叫，CPU 不需更新任何骨架。
6. **英雄**：一般 `SkinnedMesh` + `AnimationMixer`（只有一個，成本可忽略）。

## 敵群模擬（`game/EnemySwarm.ts`）

- 狀態以結構陣列（SoA）存放：`x, z, vx, vz, yaw, speed, scale`。
- **空間雜湊**（`game/SpatialHash.ts`）：格子大小 = 半徑 × 2.5，每幀重建，只查 3×3 鄰格。
- **力**：朝英雄的期望速度 + 與鄰居重疊產生的分離速度；速度以指數平滑趨近。
- **位置鬆弛**：每幀直接移除 50% 的重疊量。只用速度時，整群往英雄擠會壓過分離力，模型會陷進彼此（測試抓到過：200 隻有 224 對重疊）。
- **英雄禁區**：敵人不會進入英雄半徑內，會圍成一圈。
- 離英雄超過 30 公尺的敵人重新生成在外圈。
- **受傷與死亡**：`damage()` 扣血、擊退、閃白；致死時改播 Death1（不循環），屍體保留一段時間後下沉，再以「與最後一隻交換」移除，陣列保持緊密。
- **範圍查詢**：`forEachAliveInRadius`（回呼在走訪完網格後才執行，所以回呼裡殺敵是安全的）、`anyAliveInRadius`、`nearestAlive`。都不配置記憶體。

## 戰鬥（`game/Session.ts` 與 `game/weapons/`）

- **Session** 擁有規則與順序；英雄、敵群、寶石、特效只是被它驅動的零件。
- **武器**：實作 `Weapon` 介面（`update(dt, ctx)`、`level`、`clear()`），數值全部從 `content/upgrades.ts` 依等級讀取。新增武器 = 新增一個檔案 + 在 `upgrades.ts` 加數值 + 在 `weapons/index.ts` 註冊。
  - 旋風劍斬：冷卻到就傷害半徑內所有敵人。
  - 火球投擲：每顆火球飛向不同的最近敵人，碰到敵人或抵達時爆炸、範圍傷害。
- **成長**：`progression.ts` 是純邏輯（不碰 three.js）。`Experience` 管經驗與等級（一次拿到多級會依序跳出多次選擇），`Loadout` 管已有的武器與被動、抽三張不重複的升級卡；全部滿級時給回血卡。
- **亂數**：需要亂數的地方都接受 `Rng` 參數，測試與平衡模擬用固定種子，結果可重現。

## 平衡模擬（`game/balance.sim.test.ts`）

用機器人整局玩完，回報存活時間。兩種機器人：站著不動、在敵群邊緣遊走（只躲開 1.8 公尺內的敵人，讓敵人停在劍斬範圍）。`npm run sim` 執行，不在 `npm test` 裡。

M2 調整後的結果（5 個種子）：站著不動約 20–40 秒陣亡；遊走機器人中位數約 170 秒（目標「約 3 分鐘死亡」）。改 `balance.ts` 或 `upgrades.ts` 後請重跑。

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

注意：Claude 桌面版內建瀏覽器在背景時會節流畫面更新，那時的 FPS 不代表遊戲效能，以 CPU 毫秒數為準。

## 已知限制

- 敵人只有 Walk 與 Death1 兩段動畫；攻擊動畫（Attack1）等有遠程或近戰攻擊的敵人時再加。
- 戰鬥只有接觸傷害；`Session` 每幀把整群交給武器查詢，武器多到十幾把時可能需要共用查詢結果。
- 敵群的 `frustumCulled` 關閉（實例散佈全場，包圍盒每幀都會過期）；畫面外的敵人仍會被畫。400 隻時不是瓶頸。
- Vite 會把 three.js 內建的三組 Draco 解碼器都打包進 `dist`（約 1.2 MB），執行時只下載用到的那組。
