# 效能優化與外圍街區填滿 — 2026-12-09

## 效能
出發點（0, -140）每格繪製呼叫 6,747 → 約 2,700（含新增建築），全場模型物件 9,911 → 約 6,200。量測方式：headless Chromium（SwiftShader）讀 `renderer.info.render.calls`，數值是相對比較用，不代表實機 FPS。

- `src/game/DistanceCuller.js`：霧濃度決定的距離外（約 2/density 公尺，最少 90 公尺）整個物件關掉 render layer 0。刻意不碰 `visible`，因為遊戲邏輯把 `visible` 當狀態用。每 2 秒自動收錄新加入場景的物件。
- `src/city/StreetLife.js` `batchStaticStreet()`：靜態場景改用「材質外觀簽章」合併，底色烘進頂點色，96 公尺分塊。`factory.materials` 裡會被天氣／霓虹改動的材質不合併，保留原物件。
- `src/city/TextureAtlas.js`：近 500 張招牌小貼圖打包成 2048 圖集，招牌也能合併。
- `src/models/Flatten.js` `flattenRigid()`：交通車輛把不會動的零件依材質合併。具名零件（`getObjectByName` 用的）、`userData` 或交通資料引用的零件、隱藏零件保留獨立；物件身上有自己的動畫函式就整個跳過。通勤機車只移動根節點，用 `wholeBody` 全部合併。

## 外圍街區
`src/city/OuterDistricts.js`：中央街區（|x|≤125、|z|≤420）以外原本大多是空柏油。現在在交通道具生成後，用 2 公尺佔用網格避開既有物件、地標（18 m）、外送點（12 m）、淡水河，再填入街屋、東側商辦大樓與公園，共約 520 棟、11 座公園，皆有碰撞。完全空的街廓加人行道鋪面，讓道路輪廓清楚。外圍七區（三重蘆洲、大稻埕河岸、南港、信義、松山、士林北投、木柵文山）會顯示在左上區名。

驗證：77 項回歸測試通過；模擬 120 秒交通，無任何車輛穿過新建築；前後截圖比對中央街區畫面無差異。
