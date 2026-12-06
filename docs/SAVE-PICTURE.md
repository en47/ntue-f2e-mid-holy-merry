# 存成圖片（2026-12-06 老師回饋：下載圖片要真的可以下載）

畫室完成卡的「存成圖片」依裝置分三種（`js/services/save-picture.js`，測試 `tests/save-picture.test.mjs`）：

| 裝置 | 結果 |
| --- | --- |
| LINE、Instagram、Facebook、WeChat 的內建瀏覽器 | 這些瀏覽器會擋下載：跳出一張大圖卡「長按圖片，選「加入照片」就能存到手機」 |
| 能分享檔案的手機（iPhone Safari、Android Chrome） | 系統分享選單，選「儲存影像」直接進相簿 |
| 不能分享的 iPhone | 同 LINE，長按存圖（直接下載會跑到「檔案」App，不在照片裡） |
| 電腦 | 直接下載 `holy-merry-<東西>.png` |

- 分享選單只能在「剛按下按鈕」時打開（iPhone 很嚴格），所以完成卡出現時就先把圖做好（`ready()`），按下時直接分享。
- 長按大圖卡掛在 `.vending` 頁面上而不在畫室裡（畫室進場時會移動，fixed 的遮罩會跟著跑）；圖片允許長按選單（`-webkit-touch-callout: default`）。
- 驗證：桌機 Chrome 下載 PNG；模擬 LINE（iPhone UA）出現大圖卡、置中、按鈕 48px、按「好了」關上；沒有頁面錯誤。iPhone 實機的分享選單還要用真的手機試。
