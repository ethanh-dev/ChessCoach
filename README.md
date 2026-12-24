# 西洋棋弱點分析

輸入 chess.com 使用者名稱，在瀏覽器裡用 Stockfish 找出自己的失誤，產生弱點報告與複習題。不用登入。

## 放上 GitHub Pages（建議用電腦操作，只要做一次）
1. 登入或註冊 https://github.com
2. 右上角 + → New repository，名稱例如 `chess-coach`，選 **Public** → Create repository
3. 點 `uploading an existing file`，把解壓縮後資料夾**裡面的所有檔案和 engine 資料夾**一起拖進去 → Commit changes
4. Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾 `/ (root)` → Save
5. 等幾分鐘，同一頁會出現網址：`https://你的帳號.github.io/chess-coach/`

`index.html` 要在最上層，不能多包一層資料夾。不能直接雙擊 index.html 開啟，引擎無法載入。

## 使用
- 輸入名字 → 分析。第一次最久，之後只分析新對局。分析中保持網頁開著。
- 換裝置：「匯出備份」→ 在另一台「匯入備份」。建議偶爾備份。
- 手機：瀏覽器選單 →「加到主畫面」。

## 授權
引擎為 Stockfish.js（GPL-3.0，見 engine/LICENSE.txt，原始碼 https://github.com/nmrugg/stockfish.js ）。
棋規使用 chess.js（BSD-2-Clause）。
