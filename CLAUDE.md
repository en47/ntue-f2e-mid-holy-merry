# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

本專案文件、UI 文案與測試名稱皆為繁體中文；請沿用相同語言撰寫新文案與文件。

## 專案性質

原生 HTML / CSS / ES modules 的聖誕主題網站（Home / Intro / Game / Wish / Vending / Santa 六頁＋`admin.html`），**沒有建置步驟與打包工具**。Three.js、model-viewer 與兩個外部遊戲原作都以原樣副本放在 `vendor/`。Node.js 只用於測試，不是執行網站的前提。

## 常用指令

```sh
# 預覽（React 單頁網站：/intro、/santa 這類網址要靠 Vite，python http.server 打不開）
npm run dev                                       # 開發伺服器 http://127.0.0.1:5173（沒有 Service Worker）
npm run build && npm run preview                  # 打包版 http://127.0.0.1:4173；scripts/check-*.mjs 預設連這個

npm ci                      # 僅測試需要（Node.js 22+）
npm test                    # tests/smoke.mjs ＋ package.json 列出的所有 node:test 檔
npm run test:firebase       # Firestore 規則與整合測試，需 Java 21 與 firebase-tools emulator

# 單獨執行
node --experimental-vm-modules tests/smoke.mjs                 # 全部通過才結束；本身無法篩選單一組
node --experimental-vm-modules --test tests/intro.test.mjs     # 需要這個旗標，否則會出現 SourceTextModule 錯誤
node scripts/check-firebase-e2e.mjs                           # 瀏覽器實測 Firebase，需先啟動模擬器與 npm run dev；會清空模擬器資料
node --test --test-name-pattern 'waypoints' tests/elf.test.mjs  # node:test 檔可依名稱過濾（名稱為英文）
```

`tests/*.html`（`game-viewport.html`、`wish-drag.html`、`elf-clips-preview.html` …）是人工瀏覽器量測／預覽台，要透過 `npm run dev` 開啟（打包版不含 `tests/`），不在 `npm test` 內。

## 架構重點

### 頁面與進入點
每頁自行列出 `<link>` / `<script type="module">`，沒有共用 layout：

| 頁面 | 進入模組 |
| --- | --- |
| `index.html` | `js/shared.js`、`js/home-scene.js`、`js/home.js`、`js/santa-model.js` |
| `intro.html` | `js/shared.js`、`js/intro.js` |
| `game.html` | `js/shared.js`、`js/game.js`、`js/game-hero.js` |
| `wish.html` | `js/shared.js`、`js/wish.js` |
| `vending.html` | `js/shared.js`、`js/vending.js` |
| `santa.html` | `js/shared.js`、`js/santa.js`（動態載入 `js/components/cabin-scene.js`） |
| `games/christmas-matching.html` | `js/games/game2-embed.js`（iframe 內獨立文件） |

`js/site-loader.js` 是 body 開頭的傳統 script，動畫全部內嵌 SVG（不可依賴下載），各頁主題由 `data-loader` 決定，頁面就緒才淡出，動畫由 `css/loader.css` 暫停到結束。`js/shared.js` 在六頁都載入（導覽選單與燈串吊牌 `js/components/nav-lights.js`、資訊對話框、音樂選單 `js/components/music-player.js`），不得啟動任何單頁的遊戲或計時器。需要 3D 的頁面在 HTML 內放 `<script type="importmap">` 把 `three` 指向 `./vendor/three/build/three.module.js`。

導覽與 Footer 標記在六個 HTML 各有一份；修改時必須同步六頁，`tests/smoke.mjs` 第一組會檢查六個互連連結、唯一一個 `aria-current="page"`、所有本機 `src`/`href` 真的存在、以及頁內 ID 不重複。

改動 CSS / JS 後執行 `node scripts/stamp-modules.mjs`（六頁、`admin.html`、兩個遊戲 iframe 內的頁面，以及 `game.html` 裡的 iframe `src`）：它依檔案內容更新 HTML 的 `?v=` 與 importmap（內部模組沒有寫在 HTML，版本只能靠 importmap 傳下去），`npm test` 會在忘記執行時失敗。

### 目錄分工
- `js/components/` — DOM 與 Three.js 行為單元（角色場景、精靈、信封、世界地圖、Intro 故事書）。
- Intro 故事書在 700px 以下把跨頁轉 90 度：上頁紙雕、下頁文字同尺寸，書脊橫在中間（`rotateX`），手指上下滑動翻頁、文字捲到底才翻，最後一頁的滑動交還網頁捲動；超過 700px 維持左右翻書（`rotateY`），兩種版型共用同一批章節節點。手機封面是獨立的橫式圖 `coverWide`。
- Santa 頁是紙雕聖誕村：`js/components/cabin-art.js` 畫小屋每片紙板並定義位置（單位：聖誕老人坐高 = 1），`cabin-world.js` 畫四周的許願角、遊樂場、海岸、滑雪場，`cabin-scene.js` 把紙板畫成貼圖立進 Three.js。屋外站在原地左右各 90° 環視，點小屋沿固定路徑推開門走進去，屋內 360° 環顧；門關上後屋外整組隱藏。夾住坐姿模型 `santa-seated-web.glb`（`scripts/build-cabin-models.mjs` 產生），屋外放首頁的麋鹿。Wish 院子的小屋就是同一棟（平安夜），本頁是聖誕節早晨。頭部轉動上限刻意很小，超過會壓到鬍子與帽沿，見 `docs/SANTA-CABIN.md`。
- `js/components/paper-art.js`、`paper-props.js` — SVG 紙雕工法與道具。每片紙只轉成圖片一次，會動的部位拆成獨立圖層以 CSS 移動，不要動畫 SVG 內部（濾鏡重算成本很高）。
- `js/data/` — 純資料表。檔頭寫明由哪支 `scripts/` 腳本產生的就是產出檔（例如 `cabin-cuts.js` 由 `build-cabin-boards.mjs`、`envelope-shapes.js` 由 `build-wish-art.mjs`、各 `*-glyphs.js` 由 `build-title-glyphs.mjs`）；`assets/animations/elf-actions.json`（`build-elf-actions.mjs`）與 `images/storybook/masks/`（`build-storybook-masks.py`）也是產出檔。**不要手改產出檔**，改腳本後重新產生。
- `js/services/` — 儲存與 Firebase。
- `js/games/` — 配對遊戲適配層；`js/games/matching.js` 是保留的舊單關原型，已不載入。
- 全站只用三種字型（`--font-body`、`--font-display`、`--font-hand`）與三級字級（`--fs-title`、`--fs-body`、`--fs-small`），新樣式不可寫死字級；`css/game2-*.css` 是遊戲原作樣式，不在此限。
- 手寫字型（`--font-hand`）是芫荽 Iansui 的子集，由 `scripts/build-hand-font.py` 產生（需要 fonttools、brotli），會改寫 `css/shared.css` 標記之間的 `@font-face` 與 `docs/HAND-FONT.json`；頁面新增了子集沒有的字時 `npm test` 會失敗並列出缺字，重建即可（見 `docs/HAND-FONT.md`）。舊的 `wish-handwritten.woff` 保留但不再使用。
- 只有每頁的大標題用 `js/components/title-art.js` 畫成逐字紙片，區塊小標維持文字（字形由 `scripts/build-title-glyphs.mjs` 產生），HTML 保留文字；新增標題要加進該腳本。
- 圖片放根目錄 `images/`，模型、音樂、字型放 `assets/`。
- `css/tokens.css` 設計變數 → `css/shared.css` 導覽／按鈕／Footer／音樂 → 各頁 CSS。

### core 注入模式
`firebase-client.js` / `wish-repository.js` 只是五行的薄包裝，所有邏輯在 `*-core.js`，由外部注入 `sdk` 與 `client`，讓 Node 測試能換成 emulator 或替身。新增 Firebase 相關邏輯請放進 `-core` 檔，保持包裝層無邏輯。`js/services/firebase-sdk.js` 是唯一的 CDN import 處，所有 Firebase 模組固定同一版本號。

### Wish 資料流
- 訪客＝匿名登入（可升級成 Google）；`users/{uid}/wishes/{id}` 存私人原件，核准後的公開副本在 `publicWishes/{id}`。管理員＝Email/Password 或 Google ＋ `admin: true` custom claim（session persistence；沒有標記的 Google 帳號不能管理）。
- `firestore.rules` 會強制查詢上限（`bounded()`）與公開副本必須對應私人原件（`matchesSource()`）；改資料形狀時規則與 `tests/firestore.rules.test.mjs` 要同步。
- 讀信介面在 `js/components/wish-reader.js`，基本狀態就是完整信紙，動畫只寫在 `prefers-reduced-motion: no-preference` 內。
- `js/services/wish-selection.js` 決定樹上顯示哪 10 封（自己最新一封＋9 封他人已核准）。
- `js/services/wish-storage.js` 的 `holy-merry:wishes:v1` 是**舊版本機收藏**，頁面已不顯示，也不刪除瀏覽器內的資料。
- Wish 載入 `wish-tree-web.glb`、`wish-elf-web.glb`（`scripts/build-wish-models.mjs` 產生）；測試的錨點驗證仍比對原始 `wish-tree.glb`。
- 主機名稱完全等於 `localhost` 或 `127.0.0.1` 時，網站自動改連本機模擬器與 `demo-holy-merry` 專案（`localEmulatorTarget`），所以本機預覽 Wish／Admin 要先啟動模擬器：`npx firebase emulators:start --only auth,firestore --project demo-holy-merry`；正式帳號不能在本機登入，用 `npm run admin:local` 建立測試管理員（模擬器重開後要重跑）。
- 首頁載入 `santa-dance-web.glb`、`reindeer-web.glb`（`scripts/build-home-models.mjs` 產生，需 MeshoptDecoder），原檔保留供測試比對。
- `js/config/firebase-config.js` 是公開的 Web App 設定；`tools/firebase-admin/*.mjs` 只用 ADC，拒絕 emulator 環境變數，絕不可被網頁 import。

### 遊戲整合（iframe 隔離）
`game.html` 以兩個 iframe 載入**本機獨立文件**：`vendor/game1-frameless/index.html` 與 `games/christmas-matching.html`。`js/game.js` 只量測外層文字與高度、設定 CSS 變數（例如 `--fly-reserved-height`，依 `vendor/game1-frameless/README.txt` 的 `寬度 × 510/1100 + 142px`），**不要改寫或重新載入 iframe 的 `src`**。配對遊戲的 DOM 寫在 `games/christmas-matching.html`、圖片直接引用 `vendor/game2/images/`，邏輯在 `js/games/game2-matching.js`，對外發出 `matching:level-start` / `pair-match` / `level-complete` / `timeout` / `complete` 事件供擴充，不要改動原作副本或配對判定。飛行遊戲的難度與禮物規則在 `vendor/game1-frameless/rules.js`（純函式，`tests/flying-rules.test.mjs` 以 `vm` 載入），這份副本已刻意與線上原版不同。

### 素材完整性清單
`docs/GAME2-UPSTREAM.json`、`docs/STORYBOOK-ASSETS.json`、`docs/STORYBOOK-CLEAN-ASSETS.json`、`docs/WISH-ASSETS.json`、`docs/AUDIO-ASSETS.json`、`docs/CABIN-BOARDS.json`、`vendor/three/UPSTREAM.json`、`assets/models/*.json` 都記錄逐檔 SHA-256，`tests/smoke.mjs` 會逐一比對。動到任何 `vendor/` 副本、PNG 或 GLB 都會讓測試失敗；若是刻意更換素材，必須同時更新對應清單的雜湊。測試也會用 `vendor/three` 的 GLTFLoader 真的解析 GLB（見 `tests/helpers/elf-model.mjs`）。

## 既有慣例

- 漸進增強：JS 或 IntersectionObserver 失效時內容仍須可見（見 `js/game.js` 的 `revealAll()`）。
- 所有動畫遵守 `prefers-reduced-motion`；優先使用 opacity / transform。
- 每個會持有資源的模組都處理 bfcache：`pagehide` 釋放（計時器、observer、Three.js geometry/material/texture dispose），`pageshow` 且 `event.persisted` 時重建或維持暫停。
- 使用者內容一律 `textContent`，不用 `innerHTML`。
- 較新的模組（`wish.js`、`services/`、測試）刻意採用緊湊的單行寫法；請比照鄰近檔案的密度與命名，不要改寫既有格式。
- 新功能通常附一份 `docs/<FEATURE>.md` 加一份驗證 JSON，並在 `TESTING.md` 追加當日紀錄；沿用這個習慣。
- `tests/smoke.mjs` 會走遍 `js/` 下所有 `.js` 做語法檢查，新模組自動納入。
