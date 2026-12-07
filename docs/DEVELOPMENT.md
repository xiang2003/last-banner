# 開發指南

## 環境

- Node.js 18 以上（開發時使用 24）
- 任一支援 WebGL2 的瀏覽器

```powershell
npm install
npm run dev
```

## 指令

| 指令                 | 作用                                                   |
| -------------------- | ------------------------------------------------------ |
| `npm run dev`        | 同步素材 → 開發伺服器 http://127.0.0.1:5173            |
| `npm run build`      | 同步素材 → 型別檢查 → 打包到 `dist/`                   |
| `npm run preview`    | 預覽 `dist/` 的正式版                                  |
| `npm run check`      | **提交前必跑**：型別檢查 + lint + 格式檢查 + 測試      |
| `npm run test`       | 跑一次所有測試                                         |
| `npm run test:watch` | 監看模式                                               |
| `npm run sim`        | 平衡模擬：機器人整局玩完，回報存活時間（改數值後跑）   |
| `npm run lint`       | oxlint，警告也視為失敗                                 |
| `npm run format`     | Prettier 自動排版                                      |
| `npm run sync-units` | 依 `src/content/units.json` 從素材包同步模型並驗證雜湊 |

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

| 測什麼                 | 例子                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------ |
| 純函式                 | `angles`、`remapTeamTexel`、`planSync`、`xpToNext`                                   |
| 純邏輯                 | 經驗升級、升級卡不重複且不超過滿級、生成速率與上限                                   |
| 模擬行為（以結果斷言） | 敵群會靠近英雄、不會擠成一團；武器只打到範圍內；屍體移除後其他敵人狀態不變           |
| 整局規則（`Session`）  | 接觸傷害與無敵時間、升級時世界凍結、連續升級、陣亡、重來會清空                       |
| 軍隊（`game/army/`）   | 合成與連鎖、滿員只接受合成、陣形位置、近戰與射擊擊殺、擋住敵人、殘旗復活與遺失、羈絆 |
| 與 three.js 的資料轉換 | VAT 烘焙結果等於 SkinnedMesh 當下的頂點位置                                          |

共用的測試建構函式在 `src/test-support/fixtures.ts`（替代單位、共用 VAT、`makeSwarm`／`makeHero`／`makeGems`、`place`）。

需要 DOM 或 WebGL 的部分（canvas 重新上色、實際渲染、UI）在瀏覽器手動驗證。

**平衡模擬**（`*.sim.test.ts`）不在 `npm test` 裡，用 `npm run sim` 執行。它比較保留兵種與招募後立刻解散兩種玩法，斷言保留兵種的機器人存活中位數約 3 分鐘、比解散的長 30% 以上、兵種擊殺佔 15% 以上；數值改壞會失敗。

## Git 慣例

- 主分支 `main` 永遠可建置、可玩。
- 分支命名：`feat/…`、`fix/…`、`docs/…`、`refactor/…`、`perf/…`。
- 提交訊息用 [Conventional Commits](https://www.conventionalcommits.org/)：`feat(swarm): add death animation`。
- **絕不提交** `vendor/`、`public/units/`（授權禁止散布原始檔），已在 `.gitignore`。

## 除錯工具

- 按 `H`：FPS、CPU 毫秒、繪製呼叫、三角面、解析度、模型來源（`glb` 或 `placeholder`）。
- 主控台的 `window.__game`：
  - `__game.stats()` 取得數據
  - `__game.spawn(200)` 立刻在外圈生成 200 隻（血量依目前時間）
  - `__game.session` 目前這局：`state`、`elapsed`、`kills`、`xp.level`、`hero.hp`、`restart()`、`choose(i)`
  - `__game.swarm` 敵群
  - `__game.army` 軍隊：`list`（每個兵種的位置、生命、星級）、`formation`、`synergies()`、`kills`
- 網址參數：`?enemies=N`（開局額外生成）、`?px=H`（內部解析度高度）、`?hud=1`（開啟效能數據）。
