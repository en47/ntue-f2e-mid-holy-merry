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

## 2026-12-11 iPhone 實測慢很多：Home 外框、手機輕量模型、?timing 計時表

使用者 12/11 用 iPhone 無痕模式錄影（第一次來、沒有快取）：Home 約 11 秒、Santa 約 13 秒、Market 約 18 秒才離開 Loading。
電腦模擬（`scripts/check-load-speed.mjs`，CPU 慢 4 倍、4G）只要 2.6～4.2 秒；CPU 調到慢 12 倍時 Home 和手機相近，
Santa、Market 仍比手機快很多，表示這兩頁多出來的時間在顯示卡那一側（貼圖送進 3D、畫第一格），電腦上模擬不出來。

### 已做

1. **Home 角色外框事先算好**：原本開頁前把兩個角色整段舞蹈取 41 個姿勢、每個頂點重算一次，量最大外框（模擬手機 1.2 秒）。
   外框只跟模型與舞步有關，改由 `scripts/build-home-bounds.mjs` 算好寫進 `js/data/home-bounds.js`；換模型或舞步後重跑，
   `tests/home-motion.test.mjs` 會比對檔案是否過期。畫面完全不變（手機、電腦截圖比對過）。
   模擬手機：Loading 3.3 → 2.3 秒；CPU 慢 12 倍：9.8 → 5.2 秒。
2. **手機輕量模型**：`scripts/build-phone-models.mjs` 用和網頁版同一條做法、只把貼圖縮小，產生 `*-phone.glb`（雜湊記在同名 `.json`）。
   手機（直拿 700px 以下，或橫拿高度 500px 以下的觸控螢幕，`js/components/phone-models.js`）在 Home、Game、Wish、Santa 改讀輕量版：

   | 模型 | 網頁版 | 手機版 |
   | --- | --- | --- |
   | 麋鹿 | 1.69 MB | 0.94 MB |
   | 跳舞聖誕老人 | 1.56 MB | 0.98 MB |
   | Game 聖誕老人 | 1.17 MB | 0.73 MB |
   | 聖誕樹 | 2.25 MB | 1.92 MB |
   | Wish 小精靈 | 1.22 MB | 0.85 MB |

   使用者看過手機上的前後對照圖後同意更換。
3. **Santa 的麋鹿在手機上開頁後才載入**：牠站在手機第一個畫面的邊上，原本有時會讓整個村莊多等一個模型。

### ?timing 計時表

網址加上 `?timing`（例如 `https://holymerry-final.web.app/?timing`），左上角出現計時表，同一個分頁之後換頁都留著；`?timing=off` 關掉。
每次換頁從 Loading 蓋上開始計時，列出：

- 各步驟：Home 角色登場；Santa 煙、紙板、第一格開始畫／畫完、麋鹿、屋內聖誕老人；Market 畫室、街景、降臨曆、販賣機建好與狀態；
  Loading 結束（若是等到 12 秒上限才放行會註明）。標記寫法是 `performance.mark('hm:…')`，沒有開計時表時不顯示、幾乎不花時間。
- 卡住：畫面卡住超過 0.25 秒的時間點與長度（iPhone 沒有 longtask 可量，用計時器延遲量）。
- 檔案：總下載量，以及最花時間的 8 個檔案（大小、花多久、下載／快取／SW）。經 Service Worker 轉手的檔案瀏覽器量不到大小，標成 SW、不算進下載量。

量第一次來的速度要用無痕／私密分頁，否則檔案都已在快取裡。

### 使用者第二次實測（09:41，Safari 私密瀏覽）

計時表：Home 2.30 秒、Santa 0.86 秒、Market 5.52 秒（前一晚錄影 11、13、18 秒）。Market 的計時表顯示「街景建好 0.90 → 降臨曆建好 3.23」，
同時卡住 2.30 秒：降臨曆小屋一建立就同步把四十幾片紙（含 24 扇門）的圖組好。

4. **手機直拿時降臨曆小屋在 Loading 結束後才建**（`js/vending.js` 的 `putUpAdvent`）：手機直拿時市集分兩段，小屋在第二段、一開始看不到。
   同一時段模擬手機比較（電腦同時在跑其他程式，絕對值偏高）：CPU 慢 4 倍 7.6～8.1 → 5.4～5.7 秒，慢 12 倍 23.2 → 13.0～17.3 秒。
   點箭頭走到小屋，小屋完整。電腦與平板照舊一開始就建。
   試過把每片紙的組圖也排進每格 10ms 的佇列，反而更慢（原本各片可以同時解碼，排隊後變成一片一片），已撤回。

### 待查

- Market 販賣機建好時卡 1.4 秒的原因還沒找到。試過四個商品的手機版（顏色貼圖 2048 → 1024，和手機現在載入後自己縮的一樣）：只小一成（3.62 → 3.24 MB，重量在形狀），同一時段各量三次 4.06 對 4.20 秒，在誤差內，沒有採用。
- 第一次來訪時 Service Worker 會在背景預先下載全站程式（約 4 MB 未壓縮），可能和下一頁搶網路；計時表的檔案清單可以看出影響。

### Market：販賣機的四個模型提早下載（2026-12-11）

- 計時表與量測顯示，Market 的 Loading 最後等的是販賣機四個商品模型（共 3.6 MB）：原本販賣機建好才開始下載。現在進到 Market 就開始下載（`vending-machine.js` 的 `fetchModels`，存進同一個快取），和建畫室、街景同時進行。
- 模擬手機第一次來（CPU 慢 4 倍、4G、擋掉 Service Worker）：販賣機亮起 6.5 → 5.1 秒，Loading 結束 6.5～6.6 → 5.2 秒。
- **量測要擋掉 Service Worker**：頁面載入後 PWA 的 Service Worker 接手下載，它不受模擬網速限制，檔案下載得不可能地快（3.6 MB 0.46 秒），之前量到的 Market 3.8～4.2 秒、Wish 2.9 秒都偏樂觀。`check-load-speed.mjs` 現在建立瀏覽器時加 `serviceWorkers: 'block'`。真的第一次來的人還沒有 Service Worker，這樣量才準。
- 擋掉後六頁（同一時段）：Home 3.9、Intro 1.8、Game 3.3、Wish 6.1、Market 5.3、Santa 3.2 秒。Wish 是目前最慢的一頁（開頁前下載 5.6 MB），之後可查。

### Wish：小精靈動作資料只留四位小數（2026-12-11）

- 正式網站量 Wish（4G、擋 Service Worker）：Loading 6.4～7.0 秒、下載 4.6 MB；最後下載完的是 `assets/animations/elf-actions.json`（小精靈四段動作，壓縮後還有 1 MB），小精靈要等它才算載入完成。
- 數字原本寫到小數點後 16 位。`scripts/build-elf-actions.mjs` 改成時間與數值都只留 4 位（誤差最多萬分之 0.5 弧度／秒，看不出來），重新產生：3.45 → 1.33 MB，gzip 1.27 MB → 274 KB。`tests/elf.test.mjs` 原本要求和原始動作逐一相同，改成誤差在 0.000051 以內。
- 本機（不壓縮）Wish 6.1 → 5.2～5.3 秒；現在最後等的是聖誕樹模型（手機版 1.9 MB）。

### Wish：聖誕樹、小精靈、動作資料在頁面一開始就下載（2026-12-11）

- 正式網站時間線（4G、擋 Service Worker）：Firebase 程式 1.1 秒開始、匿名登入 2.96 秒完成、信 3.43 秒讀回；聖誕樹模型 2.10 秒才開始、4.38 秒到，是最後到的。**瓶頸是聖誕樹，不是讀信**（先前猜是讀信，量過後更正）。
- `js/wish.js` 的 `prefetchScene` 在 `mount()` 一開始就抓三個檔案，交給 `mountWishScene(room, { early })`；場景拿到就直接解析，提早下載失敗時自己照舊下載。
- 本機（打包版、4G、擋 Service Worker，各兩次）：模型開始下載 2.2 → 1.6 秒，Loading 結束 5.20～5.28 → 4.97～5.13 秒。三個檔案和 Firebase 搶同一條頻寬，所以只快約 0.2 秒；正式網站動作資料有壓縮，預期好一些。
- 剩下的瓶頸是頻寬：開頁前共約 3.6 MB（樹 1.9、小精靈 0.8、Firebase 0.6、動作 0.27）。

