# 手機底部分頁列（2026-12-09）

手機直拿（寬 700px 以下、直向）時，螢幕最下面固定一條米色紙分頁列，取代右上角的「選單」鈕。電腦、平板、手機橫拿都維持原本的選單。

## 內容

- 六頁全放：Home、Intro、Game、Wish、Vending、Santa（英文，跟電腦版吊牌一致），圖示是手機選單同一組紙雕小圖（`js/components/north-pole-art.js` 的 `ICONS`）。
- 目前這一頁：圖示浮起放大、字變紅、頭上夾一枚紅色紙書籤；換頁時書籤滑到新的一格（Framer Motion `layoutId`）。
- 每格約 65px 寬、至少 48px 高。

## 收起的時機

| 情況 | 怎麼判斷 | 頁面 |
| --- | --- | --- |
| Vending 進畫室 | `.vending[data-mode="workshop"]` | 分頁列滑走，頁面高度拿回它的空間（`body[data-tabbar="away"]` 讓 `--tabbar` 變 0） |
| Santa 走進屋 | `#cabin-stage[data-view]` 不是 `outside` | 同上 |
| 打字（鍵盤跳出） | 焦點在輸入框、文字區 | 只滑走，不改頁面高度（避免打字時版面跳動） |

結局立體書等全頁對話框本來就蓋在最上層，不用另外收。`/admin` 不顯示。

## 檔案

- `src/components/TabBar/TabBar.jsx`、`TabBar.module.css`
- `css/shared.css`：`--tabbar`（直拿手機是 `64px + env(safe-area-inset-bottom)`，其他是 0）；`body` 底部留白；音樂鈕與回到頂端鈕往上移。
- 各頁的滿版高度（首頁、Intro、Game、Wish、Vending、畫室、Santa）都扣掉 `var(--tabbar, 0px)`。
- `src/components/SiteHeader/SiteHeader.module.css`：直拿手機藏起選單鈕。

## 驗證

開發伺服器、iPhone 13 模擬：六頁各自標出目前頁；Wish 輸入暱稱時收起、離開輸入框回來；Vending 進畫室收起、回到市集出現；Santa 進屋收起；市集與首頁整個畫面都在分頁列上方。電腦 1440、平板 768、手機橫拿都沒有分頁列，選單照舊。

## 手機沒有頁尾（12/9）

手機（寬 700px 以下，或高 500px 以下的橫向畫面）不顯示頁尾。Site Accessibility、FAQ、Contact us 三個連結移到右上角頭像點開的帳號紙卡最下面（每個 44px 高，點了先收起紙卡再打開說明對話框），下面一行 © 2026 Holy Merry!；手機橫拿畫面太矮，年份不放。電腦與平板維持頁尾那一行，紙卡裡不重複出現。符合老師 12/6 回饋第 2 點「手機刪 Footer」。
