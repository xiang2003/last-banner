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
  config.ts            可調參數與網址參數
  content/             遊戲內容資料（用哪些兵種）——資料與程式分離
  assets/              模型載入、替代單位
  game/                遊戲邏輯：英雄、敵群、輸入、空間網格（不碰 DOM 以外的渲染細節）
  render/              渲染：像素視窗、鏡頭、材質、VAT、隊伍顏色、陰影
  world/               場景地形與裝飾
  debug/               效能面板
scripts/               建置前工具（同步素材包）
vendor/rts-units/      完整素材包（不進版控）
public/units/          同步後實際提供給遊戲的模型（不進版控）
docs/                  文件
```

**相依方向**：`main` → `game` / `render` / `world` / `assets` → `content`、`config`。`game` 只依賴 `render` 的介面（例如 `createVatMaterial`），`render` 不依賴 `game`。新增模組請維持單向相依。

## 每幀流程

```
renderer.setAnimationLoop
 ├─ 計時：realDt（真實時間，給效能面板）與 dt = min(realDt, 50ms)（模擬步長，避免分頁卡住後瞬移）
 ├─ hero.update(dt, input)        位移、轉向、Idle1/Run 交叉淡入
 ├─ swarm.update(dt, hero)        建空間網格 → 追擊 + 分離 + 位置鬆弛 → 寫入 instanceMatrix
 ├─ shadows.set / commit          英雄 + 每隻敵人的圓形陰影
 ├─ follow.update(hero)           鏡頭平滑跟隨、對齊像素格
 ├─ renderer.render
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
   - 敵人是一個 `InstancedMesh`，頂點著色器用 `gl_VertexID` 與每隻敵人的 `aAnim`（起始格、格數、相位、播放速度）讀出當下姿勢。
   - 一種敵人 = 一次繪製呼叫，CPU 不需更新任何骨架。
6. **英雄**：一般 `SkinnedMesh` + `AnimationMixer`（只有一個，成本可忽略）。

## 敵群模擬（`game/EnemySwarm.ts`）

- 狀態以結構陣列（SoA）存放：`x, z, vx, vz, yaw, speed, scale`。
- **空間雜湊**（`game/SpatialHash.ts`）：格子大小 = 半徑 × 2.5，每幀重建，只查 3×3 鄰格。
- **力**：朝英雄的期望速度 + 與鄰居重疊產生的分離速度；速度以指數平滑趨近。
- **位置鬆弛**：每幀直接移除 50% 的重疊量。只用速度時，整群往英雄擠會壓過分離力，模型會陷進彼此（測試抓到過：200 隻有 224 對重疊）。
- **英雄禁區**：敵人不會進入英雄半徑內，會圍成一圈。
- 離英雄超過 38 公尺的敵人重新生成在外圈。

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

- VAT 目前只烘焙循環動畫；死亡、攻擊等一次性動畫在 M2 加入（`aAnim` 需要起始時間欄位）。
- 敵群的 `frustumCulled` 關閉（實例散佈全場，包圍盒每幀都會過期）；畫面外的敵人仍會被畫。400 隻時不是瓶頸。
- Vite 會把 three.js 內建的三組 Draco 解碼器都打包進 `dist`（約 1.2 MB），執行時只下載用到的那組。
