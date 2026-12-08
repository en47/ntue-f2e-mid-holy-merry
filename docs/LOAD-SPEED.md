# 載入速度（2026-12-06 老師回饋：載入快一點）

目標：每一頁在手機上 10 秒內出現畫面。

## 怎麼量

`scripts/check-load-speed.mjs` 用真的顯示卡、模擬手機（390×844、CPU 慢 4 倍、4G 約 9 Mbps、不用快取），從開頁量到載入畫面淡出，超過 10 秒就失敗。正式站有 Brotli 壓縮，本機要用會壓縮的伺服器量才準（VS Code Live Server 不壓縮，下載量會多一倍）。

```sh
BASE=http://127.0.0.1:5512 node scripts/check-load-speed.mjs            # 六頁
PROFILE=vending node scripts/check-load-speed.mjs vending               # 印出最花時間的函式
```

沒有顯示卡加速（例如無頭瀏覽器的軟體繪圖）時 Vending 要 19 秒，原因是市集紙板送進顯示卡；真的顯示卡下約 5 秒。

## 改了什麼

| 頁面 | 改法 | 前 → 後 |
| --- | --- | --- |
| Game | 兩個遊戲的圖片改用 WebP（`scripts/build-game-images.py`，畫質 88、透明度無損，放大兩倍看不出差別）：飛行遊戲四張在原資料夾旁、配對遊戲在 `images/game2/`（原作副本與雜湊不動）；首頁預先下載清單一起改 | 8.5 秒、8.7 MB → 4.5 秒、3.0 MB |
| Game | 載入畫面不等下面兩個遊戲的 iframe（`site-loader.js` 的 `later`），只等最上面的聖誕老人模型 | — |
| 全部 | `firebase.hosting.json` 排除 `bug/`（沒進 git 的錄影資料夾） | — |

## 2026-12-06 實測（模擬手機，本機壓縮伺服器）

| 頁面 | 時間 | 下載 |
| --- | --- | --- |
| Home | 6.3 秒 | 3.6 MB |
| Intro | 1.9 秒 | 0.2 MB |
| Game | 4.5 秒 | 3.0 MB |
| Wish | 6.2 秒 | 5.8 MB |
| Vending | 5.3 秒 | 4.1 MB |
| Santa | 4.8 秒 | 3.2 MB |

## 2026-12-08 換頁 Loading 在手機上不見（快取）

錄影（iPhone、LINE 內建瀏覽器）裡換到 Santa、Vending 時沒有紙雕 Loading，直接看到頁面自己的半成品（Santa 只有天空和聖誕老人頭的佔位圖約 8 秒、Vending 只有底色再一塊塊畫出地板約 9 秒），看起來像當掉。

- 原因：`/js/site-loader.js` 是打包外的傳統 script，網址沒有版本號，Firebase 預設快取 1 小時；手機留著上一次部署、還沒有換頁 Loading（`window.holyLoader`）的舊版，所以換頁時什麼都不蓋。頁面網址（`/`、`/santa`…）的 HTML 也是快取 1 小時，部署後可能拿舊 HTML 去要已經不存在的檔案。
- 修正：`vite.config.js` 打包時在 `site-loader.js` 後面加這次建置的 `?v=`；`firebase.final.json` 讓沒有副檔名的頁面網址一律 `no-cache`（`/_app/` 維持長期快取）；`src/main.jsx` 遇到舊分頁要不到新檔案（`vite:preloadError`）時重新整理一次。
- 同時修：從 Wish 換頁時信下雪地塗鴉的 ResizeObserver 在頁面拔掉後還量一次，丟出 `offsetTop` 錯誤（`snow-doodle.js` 先看房間還在不在）。
