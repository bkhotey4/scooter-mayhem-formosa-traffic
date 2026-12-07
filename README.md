# 違停大作戰：福爾摩沙機車狂潮

Scooter Mayhem Formosa Traffic：用 Three.js 做的台灣外送機車網頁遊戲。

## GitHub 專案位置

- 專案頁面：https://github.com/bkhotey4/scooter-mayhem-formosa-traffic
- Git 網址：`https://github.com/bkhotey4/scooter-mayhem-formosa-traffic.git`
- 主要分支：`main`

## 在新電腦上執行

需要先安裝：
- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/)（18 版以上，建議用 LTS 版）

**1. 下載專案（第一次）**

```powershell
git clone https://github.com/bkhotey4/scooter-mayhem-formosa-traffic.git
```

```powershell
cd scooter-mayhem-formosa-traffic/web-prototype
```

**已經下載過的話，取得最新版本：**

```powershell
git pull
```

**2. 安裝套件**（第一次，或 `package.json` 有變動時）

```powershell
npm install
```

**3. 啟動遊戲**

```powershell
npm run dev
```

接著用瀏覽器打開 http://localhost:3000。如果 3000 port 已經被別的程式占用，可以改用其他 port：

```powershell
npx vite --host --port 3017
```

## 其他指令（在 `web-prototype` 資料夾內）

| 指令 | 用途 |
| --- | --- |
| `npm test` | 跑單元測試 |
| `npm run build` | 打包正式版，輸出到 `dist/` |
| `npm run preview` | 預覽打包後的版本 |

## 注意事項

- **不需要任何 API key 或 `.env` 設定檔**，下載後就能執行。
- 以下內容不在 git 裡，換電腦時要自己重建，或本來就不會帶過去：
  - `node_modules/`：執行 `npm install` 會重新產生。
  - `dist/`：執行 `npm run build` 會重新產生。
  - 試玩錄影檔（`.mp4`、`.webm`）。
- 遊戲存檔（等級、錢包、改裝、每日挑戰）存在瀏覽器的 localStorage 裡，**不會**跟著 git 走，所以新電腦會從 Lv.1 開始。

## 資料夾結構

| 路徑 | 內容 |
| --- | --- |
| `web-prototype/` | 網頁版遊戲本體（Vite + Three.js） |
| `web-prototype/src/` | 遊戲程式碼 |
| `web-prototype/scripts/` | 測試與自動試玩腳本 |
| `docs/` | 遊戲設計文件、交接文件、截圖 |
| `unity-scooter-mayhem/` | Unity 版原型 |
| `backups/` | 備份 |
