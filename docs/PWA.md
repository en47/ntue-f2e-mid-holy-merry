# PWA：加到主畫面、斷網也能開（2026-12-09）

用 `vite-plugin-pwa`（Workbox 的 generateSW）把期末站做成可安裝的 App。只在打包後的網站生效，`npm run dev` 沒有 Service Worker。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `vite.config.js` 的 `pwa()` | manifest 與快取規則 |
| `src/pwa.js` | 頁面 `load` 後註冊 `/sw.js`（只在打包版）；新版自己接手，不會在使用中重新整理頁面 |
| `scripts/build-app-icons.mjs` | 產生 `public/icons/`：首頁左上角的紅色紙雕「h」、米色紙底、一小枝冬青（192、512、maskable 512、iPhone 180） |
| `index.html` | iPhone 用的 `apple-touch-icon` 與標題；manifest 連結由打包加上 |
| `firebase.final.json` | `/sw.js`、`/manifest.webmanifest` 一律 `no-cache`，新版部署後手機會拿到新的 Service Worker |

圖示放在 `public/`（Vite 一開始就複製進去，Service Worker 才列得到）；網站其他圖片照舊放 `images/`。

## 快取規則

| 內容 | 方式 |
| --- | --- |
| 網頁本身、Vite 打包的程式與樣式、圖示 | 預先存（約 3.9 MB，傳輸時壓縮過） |
| 任何網址（`/vending`、`/santa`…） | 斷網時用存好的網頁開，React 再依網址顯示 |
| Vite 打包的模型、字型、精靈動作（`_app/` 裡帶雜湊的檔案） | 用過一次就存（CacheFirst），檔名跟著內容變，所以不會過期 |
| `js/`、`css/`、`assets/`、`images/`、`vendor/`、`games/` | 先拿存的、背景再更新（StaleWhileRevalidate），30 天 |
| Firebase SDK（gstatic，固定版本號） | 用過一次就存 |
| 音樂（mp3） | 不存：手機播放時是一段一段要的 |
| 登入、Firestore 的信 | 不存（不在任何規則裡，直接走網路） |
| 舊 `.html` 網址、遊戲 iframe 的文件 | 不拿網頁頂替（有副檔名的網址都排除），舊網址照樣由伺服器 301 轉到新網址 |

注意：`runtimeCaching` 的比對函式會被原樣寫進 `sw.js`，不能用到外面定義的變數（`tests/smoke.mjs` 會檢查）。

## 驗證

`npm run preview` 的打包版，模擬 iPhone 13：
- Service Worker 註冊並接手頁面；manifest 三個圖示都在。
- 看過首頁後斷網重開，首頁的聖誕老人與麋鹿模型從快取載入；`/intro` 斷網也打得開。
- Chrome 的 `Page.getInstallabilityErrors` 沒有錯誤（可以安裝）。

尚未做：沒網路時寫信、信箱、登入會失敗，目前沒有額外的離線提示。
