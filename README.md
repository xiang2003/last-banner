# 殘旗：萬軍突圍 Last Banner

瀏覽器上的 Survivor-like 遊戲：低多邊形 RTS 兵種 × 像素渲染，數百敵軍同屏。

目前進度：**M1 骨架**完成（移動、鏡頭、像素渲染、真模型、400 敵人壓力測試）。

## 快速開始

需要 Node.js 18 以上。

```powershell
npm install
npm run dev
```

開啟 http://127.0.0.1:5173 。沒有素材包也能跑，會使用程式產生的替代單位；要放入真模型請看 [docs/ASSETS.md](docs/ASSETS.md)。

| 操作          | 按鍵                           |
| ------------- | ------------------------------ |
| 移動          | WASD／方向鍵，或在畫面左側拖曳 |
| 敵人數量 ±100 | `+`／`-`                       |
| 切換效能數據  | `H`                            |

網址參數：`?enemies=1000` 起始敵人數、`?px=360` 內部解析度高度、`?hud=0` 隱藏數據。

## 文件

| 文件                                    | 內容                                       |
| --------------------------------------- | ------------------------------------------ |
| [GAME_DESIGN.md](docs/GAME_DESIGN.md)   | 遊戲設計提案：玩法、內容、里程碑           |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 程式架構、每幀流程、渲染管線、效能預算     |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md)   | 開發流程、指令、程式規範、測試、Git 慣例   |
| [ASSETS.md](docs/ASSETS.md)             | 素材包放置、同步、授權限制、新增兵種的步驟 |
| [DECISIONS.md](docs/DECISIONS.md)       | 架構決策紀錄（為什麼這樣做）               |
| [CHANGELOG.md](CHANGELOG.md)            | 版本變更紀錄                               |
