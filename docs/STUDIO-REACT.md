# 畫室 React 版（2026-12-08）

市集頁販賣機取物口展開的手作工坊 Santa's Little Art Workshop，改寫成 React 元件。照使用者看過的預覽版面實作，另外把貼紙紙卡移到右邊中間。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `src/components/Studio/Studio.jsx` | 畫室本體：狀態全部用 `useState`，市集透過 `useImperativeHandle` 拿到 `open / item / close / focus` |
| `src/components/Studio/mountStudio.jsx` | 給 `js/vending.js` 用的橋：`mountStudio(host, { sound, onBack })`，用 `flushSync` 立刻畫好，回傳 `{ open, item, close, focus, destroy }` |
| `src/pages/Vending.jsx` | 同時載入市集模組與 `mountStudio`，呼叫 `market.mount({ studio: mountStudio })` |
| `css/vending-studio.css` | 新版面（`src/pages/pages.json` 的 vending 樣式表之一，離開頁面就移除） |
| `css/vending.css` | 只留工坊外框、進出動畫，以及作品集、完成卡、存圖畫面的樣式 |
| `js/components/vending-coloring.js` | 只剩販賣機圓鈕的小圖（`drawingSvg`）與預先算好線稿（`prepareSheet`） |

紙板圖片仍由 `paper-art.js` 畫（`src/components/PaperArt.jsx`）；文字框的紙張由 `cabin-paper.js` 依 class 名稱畫，所以 `shop-note`、`color-tool`、`shop-card`、`shop-preset` 這些名稱沿用，不改成 CSS Module。

## 操作

- **先圈再塗**：沒拿蠟筆時點一塊，它會被紅色虛線圈起來（只圈看得到的部分，被前面的東西蓋住的地方不圈；虛線慢慢繞著跑），再點一支蠟筆就塗上。換一支就換顏色。同一塊再點一次取消。
- **先拿蠟筆**：蠟筆從盒子裡站起來，點哪一塊就直接塗哪一塊（圈選跟著移過去）。再點同一支蠟筆就放回去。
- 點桌面、牆或畫紙留白處，取消圈選；手上的蠟筆不變。
- 貼紙：拿起後點畫紙貼上，可以連續貼；點已貼的貼紙撕下；Esc 或再按一次放下。拿貼紙時會放下蠟筆。
- 配色卡整張換色、復原／重做、重新上色、完成（收起工具、蓋章、撒小星星，再出現完成卡）、我的作品（作品集）都跟舊版一樣，作品一樣存在 `holy-merry:vending:works:v2`。
- 鍵盤：每一塊都能 Tab 到並按 Enter；蠟筆盒用方向鍵換色；Esc 依序關作品集、放下貼紙、取消圈選，最後才回到市集。

## 版面

- 手機直拿：上排門牌、招牌、我的作品；畫紙在中間；復原／重做在左、重新上色／完成在右；下方三個紙分頁（蠟筆、配色卡、貼紙）。完成卡出現在分頁的位置。
- 桌機（≥ 900px）：左邊蠟筆盒與配色卡、右邊工具與貼紙，兩邊各自排在畫紙高度的正中間（上面那樣貼著中線、下面那樣掛在中線下），貼紙不再壓在右下角、也不會碰到音樂鈕。
- 手機橫拿：畫紙在左，其他東西排成右邊一欄。
