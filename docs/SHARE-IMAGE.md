# 分享預覽圖（2026-12-11）

在 LINE、Facebook 等地方貼上網站連結時顯示的圖片與文字。

- 圖片：`images/share.jpg`（1200 × 630，約 80 KB）。紙雕花圈裡的聖誕老人頭，蝴蝶結在花圈上方、飄帶藏在帽子後；兩側垂掛彩球、紙雪花、金色小星星；米色紙背景；不放字。構圖置中，LINE 裁成正方形時花圈和聖誕老人仍完整。
- 畫法：`js/components/share-art.js`（`SHARE_LAYERS`，每層用網站的紙雕濾鏡）。沿用 Game 頁的花圈（`game-wreath.js` 的 `wreathLeaves`、`wreathBow`、`wreathTails`，分享圖用柔和的磚紅）與頭像的聖誕老人臉（`north-pole-art.js` 的 `santaFace`）。
- 產生：先 `npm run dev`，再 `node scripts/build-share-image.mjs`（預設連 http://127.0.0.1:5173，可傳網址）。改了畫法就重新產生。
- `index.html` 的 `og:*` 與 `twitter:card`：網站是單一文件，所有頁面共用這一張圖與同一段說明。`og:image` 必須是完整網址。
- LINE 會快取預覽：之前傳過的連結可能還是舊的樣子，新傳的連結才會讀新的。

使用者看過三版：全身揮手的聖誕老人＋標題（「好醜」）→ 花圈裡的頭、不放標題、旁邊加裝飾 → 蝴蝶結移到頭後面、紅色改柔和，採用。
