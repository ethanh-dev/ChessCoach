# 刻意練棋 Rechess

**把你下錯的棋，變成每天的練習。**

[打開網站](https://ethanh-dev.github.io/Rechess/)：填上 chess.com 或 lichess 的名稱就能開始。免費，不用安裝。

![複習一題自己的失誤：顯示正解、當時的走法和勝率變化](docs/drill-v55.png)

## 為什麼做這個

一般的題庫考的是別人的棋。這裡的複習題來自你自己下錯的局面：Stockfish 找出失誤，網站歸類原因，隔幾天再考你一次，直到你記住。

## 功能

- **自動抓對局**：讀取 chess.com 和 lichess 的公開對局，下了新棋會自動補上。
- **最新失誤**：下了新棋，首頁會先挑一盤給你看：輸的優先，再比哪盤一步掉最多勝率，先讓你自己再走一次，走完才看說明。這批新棋常犯同一種失誤時也會提醒。看過就回到平常的複習，對局列表裡沒看過的會標「新」。
- **弱點報告**：把失誤分類，告訴你先改哪三件事。
- **練習有沒有用**：比較開始練之前和之後，同一種失誤在實戰中有沒有變少。差距太小就直說看不出來。
- **複習失誤**：跟 Anki 一樣的間隔複習。到期的先考，沒做過的新題接在後面；答錯的隔幾題再考，一直到答對。答對就隔更久再考（例如 2、4、9、20 天），間隔拉到 14 天之後，還要做對一題沒看過的同類題才算熟練，免得只是把答案背起來。複習滿 30 次後，會依你到期時的答對率，自動把間隔整體拉長或縮短。走了另一步同樣好的棋也算對，棋盤會停在你走的那一步，想看正解再自己點。
- **弱點特訓**：挑你最近最常錯的三種失誤，錯越多的出越多。常丟子就練防守：站在快要走錯的那一方，找出不會丟子的走法；常漏吃就練進攻。每種題型各自算程度，答對越多越難，答錯就降一點，答錯的隔幾題再考。沒有題數限制，題庫放在網站裡，用過的題型沒網路也能練。
- **看懂每一題**：有箭頭提示，也能一步一步看正解的後續走法；看完答案可以自己在棋盤上接著走，對手會自動回應。
- **對局回顧**：先看總結（雙方精準度、各種走法的次數），點數字可以只看那一類；回顧會從第一步播到每個重點，一路走到終局。每一步都有評價和中文說明，可以看最佳走法和後續變化，也能在棋盤上自己試走，引擎馬上評價。手機上左右滑動棋譜，滑到中間的那一步就會顯示在棋盤上。
- **雙方時鐘**：跟真人下的對局，會顯示每一步的剩餘時間和想了幾秒。舊對局會自動補上。
- **評價與箭頭**：十一級評價，每一級都有明確意思。綠箭頭是比較好的走法，紅箭頭是這步會被怎麼懲罰，橘箭頭是這步的用意。看不懂棋步代號時，「符號說明」裡有讀法。
- **自己畫箭頭**：電腦上按住滑鼠右鍵拖曳就能畫，右鍵點一下標記格子，再做一次取消，左鍵點棋盤全部清掉。按住 Shift、Ctrl、Alt 可以換成綠、紅、藍色。
- **開局與名詞解釋**：認得 3,000 多個開局變化，點名稱就能看中文說明、示範棋盤和每一步的用意。牽制、前哨站、皮爾斯伯里馬等術語也一樣。
- **音效**：真的木棋盤錄音，走棋、吃子、將軍、答對答錯各有聲音，手機走棋、按按鈕時還會震動（iPhone 只能是輕輕一下）。iPhone 開著靜音模式也聽得到聲音。都可以在「設定」調整。

![弱點報告：最常見的失誤類型與改善建議](docs/report-v56.png)

![對局回顧：勝率條、說明、棋譜和勝率圖](docs/game-v55.png)

![今天的訓練：最新失誤、複習失誤、弱點特訓](docs/today-v61.png)

## 手機

可以加到主畫面，像 App 一樣全螢幕使用。棋盤滿版，按鈕都在拇指構得到的地方。沒有網路時，也能練習已經分析好的對局。

![手機畫面：今天的訓練、解題後的說明、對局回顧](docs/phone-v61.png)

- **iPhone**：用 Safari 打開，按「分享」，選「加入主畫面」。
- **Android**：用 Chrome 打開，從選單選「安裝應用程式」或「加到主畫面」。
- **更新**：切回網站時會自動檢查，有新版就換上，不會打斷正在做的題目。
- **移除圖示前**：iPhone 刪掉主畫面圖示時，沒同步的進度可能一起消失。先登入同步，或到「設定」匯出備份。

## 你的資料

- 分析在你的瀏覽器裡執行。沒有登入時，對局分析和進度只存在那台裝置。
- 登入是選用的，用途是讓手機和電腦的進度同步。登入後，雲端會存 Google 的 Email 或 lichess 名稱、對局分析、練習進度和設定。
- 想刪除的話，可以在「設定」刪除雲端資料。
- 完整內容見[隱私權說明](https://ethanh-dev.github.io/Rechess/#privacy)。
- Google 登入目前只開放給受邀的帳號，其他人可以用 lichess 登入。

## 維護筆記

作者自己維護用的紀錄，不代表授權他人架站。

網站是純靜態檔案，不需要編譯。在專案資料夾執行 `python3 -m http.server 8000`，再打開 `http://localhost:8000` 就能預覽。推上 `main` 後，GitHub Pages 會自動更新。

- **改版號**：每次上線把 `index.html` 裡的 `?v=` 全部加一，使用者的瀏覽器才會換新檔，自動更新也靠它判斷。
- **新增模組**：要同時加進 `index.html` 的 importmap 和 `sw.js` 的檔案清單。
- **改失誤的判斷或說明**：把 `analysis.js` 的 `RULES` 加一，舊對局會用存好的走法重寫說明，不用重新分析。
- **改回顧的細算規則**：把 `app.js` 的 `FINE` 加一，看過的對局下次打開會重算。

| 檔案 | 內容 |
|---|---|
| `app.js` | 畫面、練習、對局回顧、設定 |
| `analysis.js` | 失誤分類、每一步的說明、整盤分析 |
| `grade.js` | 十一級評價和箭頭 |
| `extra.js` | 複習間隔、個人步調、練習成效 |
| `bank.js`、`bank/` | 弱點特訓的題庫，一種失誤一個檔 |
| `tools/` | 產生題庫和模擬複習間隔的程式，網站不會用到 |
| `openings.js`、`openinfo.js` | 開局譜、中文名稱和說明 |
| `glossary.js` | 名詞解釋 |
| `sources.js`、`cloud.js` | 抓對局、雲端同步 |

<details>
<summary>雲端同步的設定</summary>

後端是一個 Cloudflare Worker 加 D1 資料庫。

1. 建立 D1 資料庫和 Worker，把 [`cloud/worker.js`](cloud/worker.js) 貼進 Worker。
2. 在 Worker 新增 D1 繫結，名稱為 `DB`。資料表會自動建立。
3. 新增變數 `APP_URL`，填你的網站網址。
4. 要用 Google 登入，就在 Google Cloud 建立「網頁應用程式」用戶端，重新導向 URI 填 `https://你的 Worker 網址/callback/google`，再把用戶端 ID 和密鑰存成 `GOOGLE_CLIENT_ID` 與 `GOOGLE_CLIENT_SECRET`。密鑰要存成 Secret，不要放進程式碼。
5. 把 Worker 網址填進 [`config.js`](config.js)。留空就不使用雲端。

預設最多 20 人註冊，可以用變數 `MAX_USERS` 調整。

</details>

## 授權

© 2026 Ethan，保留所有權利。歡迎使用網站，但未經書面同意，請勿複製、修改、重新發布或另外架站。完整內容見 [LICENSE](LICENSE)。

下列開源元件不在此限，各依原本的授權。

## 使用的開源專案

| 用途 | 專案 | 授權 |
|---|---|---|
| 棋局分析 | [Stockfish.js](https://github.com/nmrugg/stockfish.js) | GPL-3.0，見 [GPL-3.0.txt](licenses/GPL-3.0.txt) |
| 棋規 | [chess.js](https://github.com/jhlywa/chess.js) | BSD-2-Clause，見 [授權全文](licenses/chess.js-BSD-2-Clause.txt) |
| 棋子圖案 | cburnett，Colin M.L. Burnett，取自 [chessground](https://github.com/lichess-org/chessground) | GPLv2+，已改色，見 [GPL-3.0.txt](licenses/GPL-3.0.txt) |
| 棋子落盤聲 | [Chess Pieces Move (Close)](https://freesound.org/people/JJTaynos/sounds/733927/)，JJTaynos，經 [Patzer](https://github.com/SikamikanikoBG/patzer) 剪輯 | CC0，已調音 |
| 標題字型 | [霞鶩文楷 TC](https://github.com/lxgw/LxgwWenkaiTC)，只收錄用到的字 | OFL 1.1，見 [fonts/OFL.txt](fonts/OFL.txt) |
| 開局名稱 | [lichess chess-openings](https://github.com/lichess-org/chess-openings) | CC0 |
| 弱點特訓 | [lichess 公開題庫和對局](https://database.lichess.org/)，經 [entrenador-ajedrez](https://github.com/Ajedrez-FFyL/entrenador-ajedrez) 和 [TidyTuesday](https://github.com/rfordatascience/tidytuesday/tree/main/data/2024/2024-10-01) 整理，防守題再用引擎逐題核對 | CC0 |

這個網站與 chess.com、lichess 沒有隸屬關係。截圖使用示範資料。
